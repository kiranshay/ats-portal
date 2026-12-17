// ATS onboarding email templates — SINGLE SOURCE OF TRUTH.
//
// Ported verbatim from the standalone "ATS Email Center" Next.js app
// (lib/templates.ts) so the portal's Onboarding area can preview and send
// the exact same branded emails without running a local server.
//
// This file is loaded in TWO places, so it must stay dependency-free,
// plain ES2019 and free of import/export statements:
//   1. Cloud Functions:  require("./email_templates")  (renders what is sent)
//   2. Portal browser:   inlined into public/index.html by build_index.py,
//                        exposed as window.ATS_EMAIL_TEMPLATES (preview only)
// Because the server renders the email that is actually sent, the preview
// and the delivered email can never drift apart.
//
// Free-text message fields are admin-authored and intentionally allow
// inline HTML (e.g. <strong>), matching the original app. Names are
// HTML-escaped since they often come from uploaded spreadsheets.
(function (root) {
"use strict";

function esc(v) {
  if (v == null) return "";
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const TEMPLATES = {
  postConsult: {
    id: "postConsult",
    name: "Post-Consultation Thank You",
    icon: "🤝",
    desc: "Thank you + registration link",
    subject: "Consultation Follow-Up — ATS",
    hasStudent: false,
  },
  satDiag: {
    id: "satDiag",
    name: "SAT Diagnostic Instructions",
    icon: "📝",
    desc: "ZipGrade links & instructions",
    subject: "SAT Diagnostic Exam Instructions — ATS",
    hasStudent: true,
  },
  actDiag: {
    id: "actDiag",
    name: "ACT Diagnostic Instructions",
    icon: "📋",
    desc: "WellEd Labs login & sections",
    subject: "ACT Diagnostic Exam Instructions — ATS",
    hasStudent: true,
  },
  welcome: {
    id: "welcome",
    name: "Welcome & Policies",
    icon: "🎓",
    desc: "Full onboarding with billing & booking",
    subject: "Welcome to ATS — Everything You Need to Get Started",
    hasStudent: true,
  },
};

const DEFAULT_FIELDS = {
  postConsult: {
    thankYouMsg:
      "Thank you for taking the time to meet with us today! We truly enjoyed learning about your student's goals, and we're confident that ATS can help make a meaningful difference in their academic journey.",
    regMsg:
      "To get started, please complete our quick client registration form using the button below. This helps us set up your student's account in our learning management system (Wise), customize their tutoring plan, and get your first session scheduled.",
    closingMsg:
      "If you have any questions before registering, don't hesitate to reach out. We're here to help!",
  },
  satDiag: {
    introMsg:
      "As part of your SAT prep program with ATS, the first step is completing a full-length diagnostic SAT exam. This is critical for us to establish a baseline, identify specific strengths and areas for improvement, and build a customized study plan tailored to your needs.",
  },
  actDiag: {
    introMsg:
      "As part of your ACT prep program with ATS, the first step is completing a full-length diagnostic ACT exam. This is critical for us to establish a baseline, identify specific strengths and areas for improvement, and build a customized study plan tailored to your needs.",
  },
  welcome: {},
};


const wrap = (body) =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><!--[if mso]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]--></head><body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background-color:#f0f4f8;"><table bgcolor="#f0f4f8" style="background-color:#f0f4f8;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:30px 15px;" align="center"><table bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,74,121,0.08);" border="0" width="640" cellspacing="0" cellpadding="0"><tbody><tr><td bgcolor="#004a79" style="background-color:#004a79;background:linear-gradient(135deg,#004a79 0%,#004a97 100%);padding:40px 48px;text-align:center;"><table border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td align="center"><img src="https://www.jotform.com/uploads/support612/form_files/ATS%20LightBulb%20Logo.680af91dac13c0.36321382.png" alt="ATS Logo" height="50" style="margin-bottom:12px;display:block;margin-left:auto;margin-right:auto;"><h1 style="margin:0 0 6px 0;font-size:26px;font-weight:bold;color:#ffffff;letter-spacing:1.5px;">AFFORDABLE TUTORING SOLUTIONS</h1><div style="width:60px;height:3px;background-color:rgba(255,255,255,0.5);margin:12px auto;line-height:3px;font-size:0;">&nbsp;</div><p style="margin:0;font-size:13px;color:rgba(255,255,255,0.85);letter-spacing:0.5px;">Melbourne, FL &bull; Winter Park, FL &bull; Baltimore, MD</p></td></tr></tbody></table></td></tr>${body}<tr><td bgcolor="#f6f9fc" style="background-color:#f6f9fc;padding:24px 48px;border-top:1px solid #e8edf2;text-align:center;"><p style="margin:0 0 4px 0;font-size:12px;color:#9aacbc;">Affordable Tutoring Solutions Inc.</p><p style="margin:0 0 4px 0;font-size:12px;color:#9aacbc;">Melbourne, FL &bull; Winter Park, FL &bull; Baltimore, MD</p><p style="margin:0;font-size:12px;color:#9aacbc;">(321) 341-9820 &bull; support@affordabletutoringsolutions.org</p></td></tr></tbody></table></td></tr></tbody></table></body></html>`;

const signOff = `<tr><td style="padding:0 48px 36px 48px;"><p style="margin:0 0 4px 0;font-size:14px;color:#3a4a5c;">Best regards,</p><p style="margin:0 0 2px 0;font-size:15px;font-weight:bold;color:#1a2b3c;">Aidan Meyers</p><p style="margin:0;font-size:13px;color:#7a8a9c;">Co-Founder &amp; Operational Manager<br/>Affordable Tutoring Solutions Inc.</p></td></tr>`;

const sectionHeader = (emoji, title) =>
  `<tr><td style="padding:0 48px 8px 48px;"><table border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="border-bottom:2px solid #004a79;padding-bottom:8px;"><h2 style="margin:0;font-size:18px;font-weight:bold;color:#004a79;letter-spacing:0.5px;">${emoji} ${title}</h2></td></tr></tbody></table></td></tr>`;

const callout = (
  label, text, color = "#004a79", bg = "#f0f6fb",
) =>
  `<tr><td style="padding:0 48px 28px 48px;"><table style="background-color:${bg};border-left:4px solid ${color};border-radius:0 8px 8px 0;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:22px 26px;"><p style="margin:0 0 8px 0;font-size:14px;font-weight:bold;color:${color};text-transform:uppercase;letter-spacing:1px;">${label}</p><p style="margin:0;font-size:14px;color:#3a4a5c;line-height:1.7;">${text}</p></td></tr></tbody></table></td></tr>`;

function renderPostConsult(f) {
  const d = DEFAULT_FIELDS.postConsult;
  return wrap(
    `<tr><td style="padding:40px 48px 24px 48px;"><p style="margin:0 0 16px 0;font-size:17px;color:#1a2b3c;line-height:1.6;">Hello <strong>${esc(f.parentName) || "Valued Client"}</strong>,</p><p style="margin:0 0 16px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">${f.thankYouMsg || d.thankYouMsg}</p></td></tr>${callout("Next Step: Complete Your Registration", f.regMsg || d.regMsg)}<tr><td style="padding:0 48px 28px 48px;text-align:center;"><table border="0" cellspacing="0" cellpadding="0" style="margin:0 auto;"><tbody><tr><td bgcolor="#004a79" style="background-color:#004a79;border-radius:6px;"><a href="https://ats.wise.live/client-registration" style="display:inline-block;padding:14px 32px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;letter-spacing:0.5px;">Complete Registration &rarr;</a></td></tr></tbody></table></td></tr>${callout(
      "★ IMPORTANT: LET US KNOW WHEN YOU'RE DONE",
      "Once you have completed the registration form, <strong>please respond to this email or text us at (321) 341-9820</strong> to let us know. We will then process your form as soon as possible to get your student's course and account set up in Wise. The registration form does not automatically create your course &mdash; we review each submission personally to ensure everything is tailored to your student's needs.",
      "#b07800",
      "#fff8e6",
    )}${sectionHeader("📌", "WHAT THE REGISTRATION COVERS")}<tr><td style="padding:16px 48px 28px 48px;font-size:14px;color:#3a4a5c;line-height:1.7;"><p style="margin:0 0 10px 0;">The registration form will collect the following to help us customize your experience:</p><table border="0" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:4px 0;">&bull; Student's grade level and subjects of interest</td></tr><tr><td style="padding:4px 0;">&bull; Parent/guardian contact information</td></tr><tr><td style="padding:4px 0;">&bull; Scheduling preferences and availability</td></tr><tr><td style="padding:4px 0;">&bull; Academic goals and any accommodations</td></tr><tr><td style="padding:4px 0;">&bull; Preferred pricing tier (sliding scale)</td></tr></tbody></table></td></tr>${callout(
      "★ SAT / ACT Students",
      "After registering, you'll receive a separate email with diagnostic exam instructions. Please complete the diagnostic <strong>before</strong> scheduling your first session.",
      "#b07800",
      "#fff8e6",
    )}<tr><td style="padding:0 48px 16px 48px;"><p style="margin:0 0 16px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">${f.closingMsg || d.closingMsg}</p></td></tr>${signOff}`,
  );
}

function renderSatDiag(f) {
  const d = DEFAULT_FIELDS.satDiag;
  return wrap(
    `<tr><td style="padding:40px 48px 24px 48px;"><p style="margin:0 0 16px 0;font-size:17px;color:#1a2b3c;line-height:1.6;">Hello <strong>${esc(f.parentName) || "Valued Client"}</strong> &amp; <strong>${esc(f.studentName) || "Student"}</strong>,</p><p style="margin:0 0 16px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">${f.introMsg || d.introMsg}</p></td></tr>${sectionHeader("📝", "SAT DIAGNOSTIC EXAM")}${callout(
      "IMPORTANT REQUIREMENTS",
      "&bull; Complete <strong>at least 12 hours before</strong> your first session<br/>&bull; Send your tutor a chat message on Wise or text <strong>(321) 341-9820</strong> when done<br/>&bull; Takes approximately <strong>3 hours</strong> total, but can be completed in sections<br/>&bull; <em>Do not schedule sessions until this exam will be completed 12 hours in advance</em>",
    )}${sectionHeader("🔗", "TESTING PLATFORM: ZIPGRADE")}<tr><td style="padding:16px 48px 20px 48px;font-size:14px;color:#3a4a5c;line-height:1.7;"><p style="margin:0 0 12px 0;">Each section has <strong>strict time limits</strong>. Only start a section if you have enough time to finish it. You can take each section at different times.</p><table style="width:100%;border-collapse:collapse;margin-top:8px;" border="0" cellspacing="0" cellpadding="0"><tr><td bgcolor="#004a79" style="padding:12px 16px;background-color:#004a79;color:#fff;font-weight:bold;font-size:14px;border-radius:6px 6px 0 0;" colspan="2">Required Sections</td></tr><tr style="background:#f6f9fc;"><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><strong>Math Module 1</strong> (40 min)</td><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><a href="https://www.zipgrade.com/s/V6QwCcf/" style="color:#004a79;font-weight:bold;">Open &rarr;</a></td></tr><tr><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><strong>Math Module 2</strong> (45 min)</td><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><a href="https://www.zipgrade.com/s/gVOBzft/" style="color:#004a79;font-weight:bold;">Open &rarr;</a></td></tr><tr style="background:#f6f9fc;"><td style="padding:12px 16px;font-size:14px;border-radius:0 0 6px 6px;"><strong>Reading &amp; Writing</strong> (75 min)</td><td style="padding:12px 16px;font-size:14px;"><a href="https://www.zipgrade.com/s/3QOhLBH/" style="color:#004a79;font-weight:bold;">Open &rarr;</a></td></tr></table></td></tr>${callout(
      "NEED HELP?",
      "If ZipGrade gives you any trouble, don't hesitate to reach out at <strong>(321) 987-2197</strong>. If you have <strong>extended time accommodations</strong>, please email us as soon as possible so we can create a personalized portal entrance.",
      "#b07800",
      "#fff8e6",
    )}${signOff}`,
  );
}

function renderActDiag(f) {
  const d = DEFAULT_FIELDS.actDiag;
  return wrap(
    `<tr><td style="padding:40px 48px 24px 48px;"><p style="margin:0 0 16px 0;font-size:17px;color:#1a2b3c;line-height:1.6;">Hello <strong>${esc(f.parentName) || "Valued Client"}</strong> &amp; <strong>${esc(f.studentName) || "Student"}</strong>,</p><p style="margin:0 0 16px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">${f.introMsg || d.introMsg}</p></td></tr>${sectionHeader("📋", "ACT DIAGNOSTIC EXAM")}${callout(
      "IMPORTANT REQUIREMENTS",
      "&bull; Complete <strong>at least 12 hours before</strong> your first session<br/>&bull; Send your tutor a chat message on Wise or text <strong>(321) 341-9820</strong> when done<br/>&bull; Can be completed in sections &mdash; only start a section if you have time to finish it<br/>&bull; <em>Do not schedule sessions until this exam will be completed 12 hours in advance</em>",
    )}${sectionHeader("🔗", "TESTING PLATFORM: WELLED LABS")}<tr><td style="padding:16px 48px 20px 48px;font-size:14px;color:#3a4a5c;line-height:1.7;"><table style="background:#f6f9fc;border-radius:8px;border:1px solid #e2eaf2;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:22px 26px;"><p style="margin:0 0 6px 0;font-size:14px;font-weight:bold;color:#004a79;">Login Credentials</p><p style="margin:0 0 4px 0;font-size:14px;color:#3a4a5c;">Platform: <a href="https://ats.practicetest.io/sign-in" style="color:#004a79;font-weight:bold;">ats.practicetest.io/sign-in</a></p><p style="margin:0 0 4px 0;font-size:14px;color:#3a4a5c;">Email: <strong>Your email linked to Wise</strong></p><p style="margin:0;font-size:14px;color:#3a4a5c;">Password: <strong>Ats2025!</strong></p></td></tr></tbody></table><table style="width:100%;border-collapse:collapse;margin-top:16px;" border="0" cellspacing="0" cellpadding="0"><tr><td bgcolor="#004a79" style="padding:12px 16px;background-color:#004a79;color:#fff;font-weight:bold;font-size:14px;border-radius:6px 6px 0 0;" colspan="2">Required Sections</td></tr><tr style="background:#f6f9fc;"><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><strong>English</strong></td><td style="padding:12px;font-size:14px;border-bottom:1px solid #e2eaf2;">50 Qs — 35 min</td></tr><tr><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><strong>Math</strong></td><td style="padding:12px;font-size:14px;border-bottom:1px solid #e2eaf2;">50 Qs — 45 min</td></tr><tr style="background:#f6f9fc;"><td style="padding:12px 16px;font-size:14px;border-bottom:1px solid #e2eaf2;"><strong>Reading</strong></td><td style="padding:12px;font-size:14px;border-bottom:1px solid #e2eaf2;">36 Qs — 40 min</td></tr><tr><td style="padding:12px 16px;font-size:14px;border-radius:0 0 6px 6px;"><strong>Science*</strong></td><td style="padding:12px;font-size:14px;">40 Qs — 40 min</td></tr></table><p style="margin:8px 0 0 0;font-size:13px;color:#7a8a9c;font-style:italic;">*Optional if not planning to take the science version</p></td></tr>${callout(
      "NEED HELP?",
      "If WellEd Labs gives you any trouble, don't hesitate to reach out at <strong>(321) 987-2197</strong>. If you have <strong>extended time accommodations</strong>, please email us as soon as possible so we can create a personalized portal entrance.",
      "#b07800",
      "#fff8e6",
    )}${signOff}`,
  );
}

function renderWelcome(f) {
  const nextSteps = [
    'Bookmark <strong>ats.wise.live</strong>',
    '<strong>SAT/ACT:</strong> Start your diagnostic exam',
    'Schedule your first session through Wise',
    'Download <strong>"My Online Classes"</strong> app',
    'First invoice arrives Friday after your first session',
  ];
  const stepRows = nextSteps
    .map(
      (s, i) =>
        `<tr><td style="padding:6px 0;" valign="top" width="36"><table border="0" cellspacing="0" cellpadding="0"><tbody><tr><td bgcolor="#004a79" style="background-color:#004a79;color:#ffffff;font-size:13px;font-weight:bold;width:26px;height:26px;text-align:center;line-height:26px;border-radius:50%;">${i + 1}</td></tr></tbody></table></td><td style="padding:7px 0 7px 10px;font-size:14px;color:#3a4a5c;line-height:1.6;">${s}</td></tr>`,
    )
    .join("");

  return wrap(
    `<tr><td style="padding:40px 48px 24px 48px;"><p style="margin:0 0 16px 0;font-size:17px;color:#1a2b3c;line-height:1.6;">Hello <strong>${esc(f.parentName) || "Valued Client"}</strong> &amp; <strong>${esc(f.studentName) || "Student"}</strong>,</p><p style="margin:0 0 16px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">Welcome to ATS! We're excited to support your academic journey. This email contains everything you need to get started.</p></td></tr>${callout(
      "★ SAT / ACT Students Only",
      "Your <strong>diagnostic exam</strong> is pre-loaded in your Wise course portal. You will also get an email with the instructions for the diagnostic. Please complete it as soon as possible, then send us a chat on Wise or text <strong>(321) 341-9820</strong> to let us know when it's done.<br/><br/>This full-length practice test is critical for customizing your study plan. It takes about <strong>3 hours</strong> but can be completed in sections. <em>Do not schedule any sessions until this exam will be completed at least 12 hours in advance.</em>",
      "#b07800",
      "#fff8e6",
    )}${sectionHeader("📚", "ACCESSING YOUR ACCOUNTS")}<tr><td style="padding:16px 48px 12px 48px;"><table style="background-color:#f6f9fc;border-radius:8px;border:1px solid #e2eaf2;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:22px 26px;"><h3 style="margin:0 0 12px 0;font-size:15px;font-weight:bold;color:#004a79;">WISE PLATFORM — ats.wise.live</h3><p style="margin:0 0 10px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">Your central hub for booking, billing, course materials, and Zoom sessions.</p><table border="0" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:3px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Login with the email or phone number you provided</td></tr><tr><td style="padding:3px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Download <strong>"My Online Classes"</strong> app (Blue &amp; White Logo)</td></tr><tr><td style="padding:3px 0;font-size:14px;color:#7a8a9c;line-height:1.7;">&nbsp;&nbsp;&nbsp;&nbsp;<em>Institutional Code: <strong>ats</strong></em></td></tr><tr><td style="padding:3px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Parents can log in to access bills and monitor progress</td></tr><tr><td style="padding:3px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Virtual sessions hosted through Zoom directly in Wise</td></tr></tbody></table></td></tr></tbody></table></td></tr><tr><td style="padding:4px 48px 28px 48px;"><table style="background-color:#f6f9fc;border-radius:8px;border:1px solid #e2eaf2;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:22px 26px;"><h3 style="margin:0 0 12px 0;font-size:15px;font-weight:bold;color:#004a79;">ONENOTE NOTEBOOK</h3><p style="margin:0 0 4px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Found under <strong>"Getting Started"</strong> in your course modules</p><p style="margin:0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Access anytime to review session work and track progress</p></td></tr></tbody></table></td></tr>${sectionHeader("📅", "BOOKING YOUR SESSIONS")}<tr><td style="padding:16px 48px 28px 48px;"><table border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Book through Wise (default 1-hour sessions)</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; <strong>Text us after booking to confirm</strong></td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Virtual is default; request in-person in advance</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Reminders: 24 hrs, 1 hr before, and at session start</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; <strong>24-hour cancellation policy</strong> — 50% charge for late cancellations</td></tr></tbody></table></td></tr>${sectionHeader("💳", "BILLING INFORMATION")}<tr><td style="padding:16px 48px 12px 48px;"><table border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Invoices every <strong>Friday/Saturday</strong></td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Payment due within one week</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; Pay via <strong>Stripe in Wise</strong> or <strong>Zelle</strong> (preferred — no fees)</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#7a8a9c;">&nbsp;&nbsp;&nbsp;&nbsp;<em>Zelle: support@affordabletutoringsolutions.org</em></td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; <strong>Overtime:</strong> billed in 0.25 hr increments (we ask first)</td></tr><tr><td style="padding:5px 0;font-size:14px;color:#3a4a5c;line-height:1.7;">&bull; <strong>Late fees:</strong> 5% after one month past due</td></tr></tbody></table></td></tr>${sectionHeader("✅", "NEXT STEPS")}<tr><td style="padding:16px 48px 28px 48px;"><table border="0" width="100%" cellspacing="0" cellpadding="0"><tbody>${stepRows}</tbody></table></td></tr><tr><td style="padding:4px 48px 36px 48px;"><table bgcolor="#004a79" style="background-color:#004a79;background:linear-gradient(135deg,#004a79,#004a97);border-radius:10px;" border="0" width="100%" cellspacing="0" cellpadding="0"><tbody><tr><td bgcolor="#004a79" style="background-color:#004a79;background:linear-gradient(135deg,#004a79,#004a97);padding:28px 32px;text-align:center;border-radius:10px;"><h3 style="margin:0 0 14px 0;font-size:17px;font-weight:bold;color:#ffffff;">Need Help?</h3><p style="margin:0 0 6px 0;font-size:14px;color:rgba(255,255,255,0.9);"><strong>Email:</strong> support@affordabletutoringsolutions.org</p><p style="margin:0 0 6px 0;font-size:14px;color:rgba(255,255,255,0.9);"><strong>Phone:</strong> (321) 341-9820</p><p style="margin:0;font-size:14px;color:rgba(255,255,255,0.9);"><strong>Wise Help:</strong> affordabletutoringsolutions.org/get-started/wise/</p></td></tr></tbody></table></td></tr><tr><td style="padding:0 48px 36px 48px;"><p style="margin:0 0 12px 0;font-size:15px;color:#3a4a5c;line-height:1.7;">Thank you for choosing ATS. We look forward to working with you!</p><p style="margin:0 0 4px 0;font-size:14px;color:#3a4a5c;">Best regards,</p><p style="margin:0 0 2px 0;font-size:15px;font-weight:bold;color:#1a2b3c;">Aidan Meyers</p><p style="margin:0;font-size:13px;color:#7a8a9c;">Co-Founder &amp; Operational Manager<br/>Affordable Tutoring Solutions Inc.</p></td></tr>`,
  );
}

function renderTemplate(id, fields) {
  switch (id) {
    case "postConsult":
      return renderPostConsult(fields);
    case "satDiag":
      return renderSatDiag(fields);
    case "actDiag":
      return renderActDiag(fields);
    case "welcome":
      return renderWelcome(fields);
    default:
      throw new Error("Unknown email template: " + id);
  }
}

// Editable fields per template, in display order (drives the compose UI).
const EDITABLE_FIELDS = {
  postConsult: [
    { key: "thankYouMsg", label: "Thank You Message" },
    { key: "regMsg", label: "Registration CTA Message" },
    { key: "closingMsg", label: "Closing Message" },
  ],
  satDiag: [{ key: "introMsg", label: "Intro Message", note: "ZipGrade links & instructions included automatically." }],
  actDiag: [{ key: "introMsg", label: "Intro Message", note: "WellEd Labs credentials & sections included automatically." }],
  welcome: [],
};

const api = { TEMPLATES, DEFAULT_FIELDS, EDITABLE_FIELDS, renderTemplate, esc };
if (typeof module !== "undefined" && module && module.exports) module.exports = api;
if (root) root.ATS_EMAIL_TEMPLATES = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null));
