// Onboarding Center — server side (Session 19).
//
// Replaces the standalone local "ATS Email Center" Next.js app. The portal's
// Onboarding area (admin-only) previews templates in the browser, but every
// email is rendered and SENT here, from the Cloud Function, through the Gmail
// API of the connected Google account (support@affordabletutoringsolutions.org).
//
// Gmail connection model:
//   - OAuth client id/secret: Secret Manager (GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET).
//     These belong to the existing "Web application" OAuth client the Email
//     Center already used; this function's URL must be added to that
//     client's Authorized redirect URIs (the Onboarding UI shows it too):
//         https://us-central1-psm-generator.cloudfunctions.net/gmailOAuthCallback
//     Direct function URL rather than a hosting rewrite, so a hosting deploy
//     never depends on this function already existing.
//   - Refresh token: Firestore serverOnly/gmailAuth. The serverOnly collection
//     is deny-all in firestore.rules, so no browser can ever read it; only the
//     Admin SDK here touches it.
//   - Connect flow: admin clicks "Connect Gmail" → gmailConnectStart (callable,
//     admin-checked) stores a one-time nonce and returns Google's consent URL →
//     Google redirects to gmailOAuthCallback (HTTP) → nonce verified, code
//     exchanged, refresh token stored → redirect back to /?area=onboarding.
//   - If Google revokes/expires the refresh token (e.g. OAuth app in "Testing"
//     mode = 7-day tokens), sends fail with a clear "reconnect" error and the
//     UI shows a Reconnect button. Nothing else breaks.
//
// No googleapis dependency: plain fetch() against Google's REST endpoints
// keeps the functions bundle small and the cold start fast.
//
// Data written:
//   onboardingEmailLog/{id}  one doc per send attempt (ok or failed). Append
//                            only; never deleted (data-retention rule).

const crypto = require("crypto");
const admin = require("firebase-admin");
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { logger } = require("firebase-functions/v2");
const { APP_BASE_URL } = require("./config");
const { verifyCallerIsAdmin } = require("./auth");
const { TEMPLATES, renderTemplate } = require("./email_templates");

const GMAIL_CLIENT_ID = defineSecret("GMAIL_CLIENT_ID");
const GMAIL_CLIENT_SECRET = defineSecret("GMAIL_CLIENT_SECRET");
const GMAIL_SECRETS = [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET];

const SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/gmail.send",
];
const AUTH_DOC = () => admin.firestore().collection("serverOnly").doc("gmailAuth");
const STATE_DOC = () => admin.firestore().collection("serverOnly").doc("gmailOAuthState");
const LOG_COL = () => admin.firestore().collection("onboardingEmailLog");
const STATE_TTL_MS = 15 * 60 * 1000;
const SENDER_DISPLAY_NAME = "Affordable Tutoring Solutions";
const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const MAX_JOBS = 8;
const MAX_RECIPIENTS = 10;

function projectId() {
  return process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || admin.app().options.projectId || "psm-generator";
}
function redirectUri() {
  return `https://us-central1-${projectId()}.cloudfunctions.net/gmailOAuthCallback`;
}
function portalUrl() {
  return String(APP_BASE_URL.value() || "").replace(/\/+$/, "");
}

class GmailAuthError extends Error {}

// Exchange the stored refresh token for a short-lived access token.
// Throws GmailAuthError when there is no connection or Google rejects it.
async function getAccessToken() {
  const snap = await AUTH_DOC().get();
  const data = snap.exists ? snap.data() : null;
  if (!data || !data.refreshToken) {
    throw new GmailAuthError("Gmail is not connected. Click “Connect Gmail” in the Onboarding area.");
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GMAIL_CLIENT_ID.value(),
      client_secret: GMAIL_CLIENT_SECRET.value(),
      refresh_token: data.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const reason = body.error_description || body.error || `HTTP ${res.status}`;
    if (body.error === "invalid_grant") {
      await AUTH_DOC().set({
        status: "expired",
        lastError: reason,
        lastErrorAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
      throw new GmailAuthError("Gmail connection expired or was revoked. Click “Reconnect Gmail”.");
    }
    throw new Error("Google token refresh failed: " + reason);
  }
  if (data.status !== "connected") {
    await AUTH_DOC().set({ status: "connected", lastError: null }, { merge: true });
  }
  return { accessToken: body.access_token, email: data.email || null };
}

function b64(s) {
  return Buffer.from(s, "utf-8").toString("base64");
}
function b64url(s) {
  return b64(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function wrap76(s) {
  return s.replace(/.{1,76}/g, "$&\r\n").trimEnd();
}
function htmlToText(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|tr|h1|h2|h3|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&bull;/g, "•").replace(/&mdash;/g, "—")
    .replace(/&rarr;/g, "→").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&quot;/g, "\"")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildMime({ from, to, cc, subject, html }) {
  const boundary = "ats_" + crypto.randomBytes(9).toString("hex");
  const headers = [
    `From: ${from}`,
    `To: ${to.join(", ")}`,
    ...(cc.length ? [`Cc: ${cc.join(", ")}`] : []),
    `Subject: =?utf-8?B?${b64(subject)}?=`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(b64(htmlToText(html))),
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(b64(html)),
    "",
    `--${boundary}--`,
  ];
  return headers.join("\r\n") + "\r\n\r\n" + body.join("\r\n");
}

function cleanList(v) {
  const arr = Array.isArray(v) ? v : String(v || "").split(",");
  const out = [];
  for (const raw of arr) {
    const e = String(raw || "").trim();
    if (!e) continue;
    if (!EMAIL_RE.test(e)) throw new HttpsError("invalid-argument", `“${e}” is not a valid email address.`);
    if (!out.some((x) => x.toLowerCase() === e.toLowerCase())) out.push(e);
  }
  return out;
}

function cleanText(v, max) {
  return v == null ? "" : String(v).slice(0, max);
}

// ── Callables ───────────────────────────────────────────────────────────

// Status for the Onboarding header. With {verify:true} it also proves the
// stored token still works (one token refresh), so an expired connection is
// surfaced before the admin composes an email.
exports.gmailStatus = onCall({ secrets: GMAIL_SECRETS }, async (request) => {
  await verifyCallerIsAdmin(request);
  const snap = await AUTH_DOC().get();
  const d = snap.exists ? snap.data() : {};
  if (!d.refreshToken) {
    return { connected: false, email: null, redirectUri: redirectUri() };
  }
  if (request.data && request.data.verify) {
    try {
      await getAccessToken();
    } catch (e) {
      return { connected: false, expired: true, email: d.email || null, error: e.message, redirectUri: redirectUri() };
    }
  }
  return {
    connected: d.status !== "expired",
    expired: d.status === "expired",
    email: d.email || null,
    connectedBy: d.connectedBy || null,
    connectedAt: d.connectedAt ? d.connectedAt.toDate().toISOString() : null,
    redirectUri: redirectUri(),
  };
});

exports.gmailConnectStart = onCall({ secrets: GMAIL_SECRETS }, async (request) => {
  const caller = await verifyCallerIsAdmin(request);
  const nonce = crypto.randomBytes(24).toString("hex");
  await STATE_DOC().set({ nonce, by: caller.email, createdAt: Date.now() });
  const params = new URLSearchParams({
    client_id: GMAIL_CLIENT_ID.value(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: nonce,
  });
  const hint = request.data && request.data.loginHint;
  if (hint && EMAIL_RE.test(String(hint))) params.set("login_hint", String(hint));
  return { url: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString() };
});

exports.gmailDisconnect = onCall(async (request) => {
  const caller = await verifyCallerIsAdmin(request);
  const snap = await AUTH_DOC().get();
  if (snap.exists && snap.data().refreshToken) {
    // Best-effort revoke so the token is dead at Google too.
    try {
      await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(snap.data().refreshToken), { method: "POST" });
    } catch (e) { /* non-fatal */ }
  }
  await AUTH_DOC().delete();
  logger.info("gmailDisconnect", { by: caller.email });
  return { ok: true };
});

// OAuth redirect target (HTTP; Google redirects here directly).
// Never trusts the browser: the state nonce must
// match the one gmailConnectStart stored for an admin, and is single-use.
exports.gmailOAuthCallback = onRequest({ secrets: GMAIL_SECRETS }, async (req, res) => {
  const back = (qs) => res.redirect(302, portalUrl() + "/?area=onboarding&" + qs);
  try {
    const { code, state, error } = req.query || {};
    if (error) return back("gmail=error&reason=" + encodeURIComponent(String(error)));
    if (!code || !state) return back("gmail=error&reason=missing_code");

    const stateRef = STATE_DOC();
    const st = await stateRef.get();
    const sd = st.exists ? st.data() : null;
    await stateRef.delete().catch(() => {});
    if (!sd || sd.nonce !== state || Date.now() - (sd.createdAt || 0) > STATE_TTL_MS) {
      return back("gmail=error&reason=state_mismatch");
    }

    const tokRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code),
        client_id: GMAIL_CLIENT_ID.value(),
        client_secret: GMAIL_CLIENT_SECRET.value(),
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
      }),
    });
    const tok = await tokRes.json().catch(() => ({}));
    if (!tokRes.ok || !tok.access_token) {
      logger.warn("gmailOAuthCallback token exchange failed", { status: tokRes.status, error: tok.error });
      return back("gmail=error&reason=" + encodeURIComponent(tok.error || "token_exchange_failed"));
    }

    let email = null;
    try {
      const me = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: "Bearer " + tok.access_token },
      });
      email = (await me.json()).email || null;
    } catch (e) { /* non-fatal */ }

    const existing = (await AUTH_DOC().get()).data() || {};
    const refreshToken = tok.refresh_token || existing.refreshToken;
    if (!refreshToken) return back("gmail=error&reason=no_refresh_token");

    await AUTH_DOC().set({
      refreshToken,
      email,
      scope: tok.scope || null,
      status: "connected",
      lastError: null,
      connectedBy: sd.by || null,
      connectedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    logger.info("gmailOAuthCallback connected", { email, by: sd.by });
    return back("gmail=connected&email=" + encodeURIComponent(email || ""));
  } catch (e) {
    logger.error("gmailOAuthCallback failed", e);
    return back("gmail=error&reason=server_error");
  }
});

// Send one or more template emails to one recipient set. Each job is
// rendered server-side from the shared template module and logged
// (success or failure) to onboardingEmailLog.
exports.sendOnboardingEmails = onCall({ secrets: GMAIL_SECRETS, timeoutSeconds: 120 }, async (request) => {
  const caller = await verifyCallerIsAdmin(request);
  const jobs = (request.data && request.data.jobs) || [];
  if (!Array.isArray(jobs) || !jobs.length) throw new HttpsError("invalid-argument", "No emails to send.");
  if (jobs.length > MAX_JOBS) throw new HttpsError("invalid-argument", `At most ${MAX_JOBS} templates per send.`);

  // Validate everything before sending anything.
  const prepared = jobs.map((job) => {
    const meta = TEMPLATES[job && job.templateId];
    if (!meta) throw new HttpsError("invalid-argument", "Unknown template: " + (job && job.templateId));
    const to = cleanList(job.to);
    const cc = cleanList(job.cc).filter((e) => !to.some((t) => t.toLowerCase() === e.toLowerCase()));
    if (!to.length) throw new HttpsError("invalid-argument", "Each email needs at least one recipient.");
    if (to.length + cc.length > MAX_RECIPIENTS) throw new HttpsError("invalid-argument", `At most ${MAX_RECIPIENTS} recipients per email.`);
    const f = job.fields || {};
    const fields = {};
    for (const k of ["parentName", "studentName"]) fields[k] = cleanText(f[k], 200);
    for (const k of ["thankYouMsg", "regMsg", "closingMsg", "introMsg"]) if (f[k] != null) fields[k] = cleanText(f[k], 5000);
    const subject = cleanText(job.subject, 300).trim() || meta.subject;
    return { job, meta, to, cc, fields, subject };
  });

  let auth;
  try {
    auth = await getAccessToken();
  } catch (e) {
    throw new HttpsError("failed-precondition", e.message);
  }
  const from = auth.email ? `${SENDER_DISPLAY_NAME} <${auth.email}>` : "me";

  const results = [];
  for (const p of prepared) {
    const html = renderTemplate(p.meta.id, p.fields);
    const entry = {
      date: new Date().toISOString(),
      template_id: p.meta.id,
      template_name: p.meta.name,
      subject: p.subject,
      to_emails: p.to.join(", "),
      cc_emails: p.cc.length ? p.cc.join(", ") : null,
      parent_name: cleanText(p.job.parentName, 200) || null,
      parent_email: cleanText(p.job.parentEmail, 200) || null,
      student_name: cleanText(p.job.studentName, 200) || null,
      student_email: cleanText(p.job.studentEmail, 200) || null,
      sender: auth.email || null,
      sent_by: caller.email,
      source: "portal",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    try {
      const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: { Authorization: "Bearer " + auth.accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({ raw: b64url(buildMime({ from, to: p.to, cc: p.cc, subject: p.subject, html })) }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((body.error && body.error.message) || `Gmail HTTP ${r.status}`);
      await LOG_COL().add({ ...entry, gmail_message_id: body.id || null, ok: 1, error: null });
      results.push({ templateId: p.meta.id, ok: true, messageId: body.id || null });
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      logger.warn("sendOnboardingEmails job failed", { template: p.meta.id, error: msg });
      await LOG_COL().add({ ...entry, gmail_message_id: null, ok: 0, error: msg }).catch(() => {});
      results.push({ templateId: p.meta.id, ok: false, error: msg });
    }
  }
  return { results, sender: auth.email };
});
