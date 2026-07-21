/* READ-ONLY data-loss investigation. Run in Cloud Shell:
 *   cd ~/ats-portal/functions && npm install && node investigate.js
 * Writes NOTHING. Dumps the full state of the affected students + any
 * orphaned/duplicate docs + their submission subcollections so we can
 * see what was lost and what's recoverable.
 */
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "psm-generator" });
const db = admin.firestore();

// Names to match (case-insensitive substring on the student `name`).
const TARGETS = ["freedland", "schaffer", "sydney", "nathan"];

function ts(v) {
  try {
    if (!v) return "";
    if (typeof v === "string") return v;
    if (v.toDate) return v.toDate().toISOString();
    return String(v);
  } catch { return String(v); }
}

async function subcolReport(studentRef) {
  const out = { legacySubmissions: [], perWs: [] };
  // Legacy whole-PSM submissions
  const subs = await studentRef.collection("submissions").get();
  subs.forEach((d) => {
    const s = d.data() || {};
    out.legacySubmissions.push({
      id: d.id,
      assignmentId: s.assignmentId || null,
      status: s.status || null,
      responses: Array.isArray(s.responses) ? s.responses.length : 0,
      scoreCorrect: s.scoreCorrect,
      scoreTotal: s.scoreTotal,
      submittedAt: ts(s.submittedAt),
    });
  });
  // Per-worksheet submissions under assignments/*/worksheetSubmissions/*
  const asgCol = await studentRef.collection("assignments").get();
  for (const asg of asgCol.docs) {
    const wsCol = await asg.ref.collection("worksheetSubmissions").get();
    wsCol.forEach((d) => {
      const w = d.data() || {};
      const answered = (Array.isArray(w.responses) ? w.responses : [])
        .filter((r) => r && typeof r.studentAnswer === "string" && r.studentAnswer.trim() !== "").length;
      out.perWs.push({
        assignmentId: asg.id,
        worksheetId: d.id,
        status: w.status || null,
        answeredCount: answered,
        scoreCorrect: w.scoreCorrect,
        scoreTotal: w.scoreTotal,
        submittedAt: ts(w.submittedAt),
        updatedAt: ts(w.updatedAt),
      });
    });
  }
  return out;
}

(async () => {
  console.log("=== DATABASE / PITR ===");
  try {
    const dbInfo = await db.listCollections();
    console.log("top-level collections:", dbInfo.map((c) => c.id).join(", "));
  } catch (e) { console.log("listCollections error:", e.message); }

  console.log("\n=== STUDENT DOCS MATCHING TARGETS ===");
  const snap = await db.collection("students").get();
  const matches = [];
  snap.forEach((d) => {
    const s = d.data() || {};
    const name = String(s.name || "").toLowerCase();
    if (TARGETS.some((t) => name.includes(t) || d.id.toLowerCase().includes(t))) {
      matches.push({ id: d.id, ref: d.ref, data: s });
    }
  });
  console.log(`Found ${matches.length} matching student doc(s). Total students: ${snap.size}\n`);

  for (const m of matches) {
    const s = m.data;
    const asg = Array.isArray(s.assignments) ? s.assignments : [];
    console.log("──────────────────────────────────────────────");
    console.log(`STUDENT DOC id=${m.id}`);
    console.log(`  name=${JSON.stringify(s.name)}  deleted=${!!s.deleted}${s.deletedReason ? " reason=" + s.deletedReason : ""}`);
    console.log(`  meta.email=${(s.meta && s.meta.email) || ""}  wiseUserId=${s.wiseUserId || (s.meta && s.meta.wiseUserId) || ""}  source=${(s.meta && s.meta.source) || ""}`);
    console.log(`  dateAdded=${s.dateAdded || ""}  lastSyncedFromWise=${(s.meta && s.meta.lastSyncedFromWise) || ""}`);
    console.log(`  assignments array: ${asg.length}`);
    asg.forEach((a) => {
      const ws = (a.worksheets || []).length, we = (a.welledDomain || []).length, ex = (a.practiceExams || []).length;
      console.log(`     - aid=${a.id} date=${a.date || a.dateAssigned || "?"} preAssigned=${!!a.preAssigned} worksheets=${ws} welled=${we} exams=${ex} deleted=${!!a.deleted}`);
    });
    // Subcollections — the real work, may outlive the assignments array
    const sub = await subcolReport(m.ref);
    console.log(`  SUBCOLLECTION legacy submissions: ${sub.legacySubmissions.length}`);
    sub.legacySubmissions.forEach((x) => console.log(`     - subId=${x.id} aid=${x.assignmentId} status=${x.status} responses=${x.responses} score=${x.scoreCorrect}/${x.scoreTotal} submittedAt=${x.submittedAt}`));
    console.log(`  SUBCOLLECTION per-worksheet submissions: ${sub.perWs.length}`);
    sub.perWs.forEach((x) => console.log(`     - aid=${x.assignmentId} wsId=${x.worksheetId} status=${x.status} answered=${x.answeredCount} score=${x.scoreCorrect}/${x.scoreTotal} submittedAt=${x.submittedAt} updatedAt=${x.updatedAt}`));
    // Flag orphaned work: submission subcollections whose aid is NOT in the assignments array
    const aidSet = new Set(asg.map((a) => a.id));
    const orphanAids = new Set();
    sub.perWs.forEach((x) => { if (!aidSet.has(x.assignmentId)) orphanAids.add(x.assignmentId); });
    sub.legacySubmissions.forEach((x) => { if (x.assignmentId && !aidSet.has(x.assignmentId)) orphanAids.add(x.assignmentId); });
    if (orphanAids.size > 0) {
      console.log(`  ⚠️  ORPHANED WORK — submissions exist for assignment ids NOT in the assignments array: ${[...orphanAids].join(", ")}`);
      console.log(`      (the student's answers survived; the assignment metadata was wiped from the array)`);
    }
  }

  console.log("\n=== ALLOWLIST ENTRIES (role + studentIds link) ===");
  const al = await db.collection("allowlist").get();
  al.forEach((d) => {
    const a = d.data() || {};
    const email = d.id.toLowerCase();
    const ids = Array.isArray(a.studentIds) ? a.studentIds : [];
    const matchName = TARGETS.some((t) => email.includes(t));
    const matchLinked = ids.some((id) => matches.some((m) => m.id === id));
    if (matchName || matchLinked) {
      console.log(`  ${d.id}  role=${a.role} active=${a.active} source=${a.source || ""} studentIds=${JSON.stringify(ids)}`);
    }
  });

  console.log("\n=== DONE (read-only, nothing written) ===");
  process.exit(0);
})().catch((e) => { console.error("INVESTIGATE ERROR:", e); process.exit(1); });
