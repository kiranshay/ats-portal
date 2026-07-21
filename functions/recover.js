/* Recover PSMs that were clobbered out of a student's assignments array.
 * The student's ANSWERS (if any) survive in subcollections; this rebuilds
 * the missing assignment ENTRY (worksheet list) from its titles so the PSM
 * shows in the portal again. Worksheet ids are reconstructed in the exact
 * `subject|domain|subdomain|difficulty|title` format the app uses, so any
 * existing worksheetSubmissions line up.
 *
 * DRY RUN by default — prints what it would do. To actually write:
 *   cd ~/ats-portal/functions && node recover.js --commit
 */
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "psm-generator" });
const db = admin.firestore();
const fs = require("fs");

const COMMIT = process.argv.includes("--commit");

// Resolve worksheet titles -> full entries via embed.js WS_RAW.
const embed = fs.readFileSync(__dirname + "/../embed.js", "utf8");
const WS_RAW = JSON.parse(embed.match(/const WS_RAW\s*=\s*(\[[\s\S]*?\]);/)[1]);
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const byNorm = new Map();
for (const row of WS_RAW) {
  const [subject, domain, subdomain, difficulty, qs, title] = row;
  byNorm.set(norm(title), { subject, domain, subdomain, difficulty, qs, title, id: `${subject}|${domain}|${subdomain}|${difficulty}|${title}` });
}
const resolveTitle = (t) => byNorm.get(norm(t)) || null;
const uid = () => Math.random().toString(36).slice(2, 10);

// ── WHAT TO RESTORE (add more objects here if other PSMs are missing) ──
const RESTORE = [
  {
    studentId: "wise_69eaa0c300512973d708812b", // Sydney Freeland
    date: "2026-07-15",
    examType: "SAT",
    titles: [
      "CompSEC-Hard (3Qs)",
      "NonLinearFns - Hard (10Qs)",
      "NonLinEQs&SOEs - Hard (10Qs)",
      "EquivolentExpressions - Hard (10Qs)",
      "CompGeo&Trig - Medium (15Qs)",
    ],
  },
];

(async () => {
  console.log(COMMIT ? "*** COMMIT MODE — will write ***\n" : "--- DRY RUN (no writes). Re-run with --commit to apply. ---\n");
  for (const r of RESTORE) {
    const worksheets = [];
    const missing = [];
    for (const t of r.titles) {
      const w = resolveTitle(t);
      if (!w) { missing.push(t); continue; }
      worksheets.push({ id: w.id, title: w.title, subject: w.subject, domain: w.domain, subdomain: w.subdomain, difficulty: w.difficulty, qs: w.qs, evenOdd: null, timeLimit: null });
    }
    console.log(`Student ${r.studentId}  date=${r.date}`);
    worksheets.forEach((w) => console.log(`   ✓ ${w.title}  [${w.subject} / ${w.domain} / ${w.subdomain} / ${w.difficulty}]`));
    if (missing.length) console.log(`   ⚠️  UNRESOLVED titles (fix spelling before commit): ${missing.join(" | ")}`);
    if (worksheets.length === 0) { console.log("   nothing to restore, skipping\n"); continue; }

    if (!COMMIT) { console.log(`   → would append an assignment with ${worksheets.length} worksheets\n`); continue; }

    const ref = db.collection("students").doc(r.studentId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { skipped: "student not found" };
      const s = snap.data() || {};
      const assignments = Array.isArray(s.assignments) ? s.assignments.slice() : [];
      const wsKey = worksheets.map((w) => w.id).sort().join("~");
      const dup = assignments.some((a) => a && a.date === r.date && (a.worksheets || []).map((w) => w.id).sort().join("~") === wsKey);
      if (dup) return { skipped: "already present (same date + worksheets)" };
      const entry = {
        id: uid(), date: r.date, preAssigned: false, examType: r.examType || "SAT",
        worksheets, welledDomain: [], vocab: [], practiceExams: [], timeDrill: false, oneNote: false,
        _restored: true, _restoredAt: new Date().toISOString(),
      };
      assignments.push(entry);
      assignments.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      tx.update(ref, { assignments });
      return { aid: entry.id, name: s.name };
    });
    if (result.skipped) console.log(`   → SKIPPED: ${result.skipped}\n`);
    else console.log(`   ✅ RESTORED for ${result.name} (aid=${result.aid})\n`);
  }
  console.log("DONE");
  process.exit(0);
})().catch((e) => { console.error("RECOVER ERROR:", e); process.exit(1); });
