/* READ-ONLY deep dump of ALL of Sydney's stored worksheet answers, across
 * every assignment id (existing or detached), so we can see definitively
 * whether ANY 7/15 work was ever saved. Run:
 *   cd ~/ats-portal/functions && node verify_sydney.js
 */
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "psm-generator" });
const db = admin.firestore();

const SID = "wise_69eaa0c300512973d708812b"; // Sydney Freeland
const JUL15_TITLES = ["CompSEC-Hard", "NonLinearFns - Hard", "NonLinEQs&SOEs - Hard", "EquivolentExpressions - Hard", "CompGeo&Trig - Medium"];

(async () => {
  const ref = db.collection("students").doc(SID);
  const asgRefs = await ref.collection("assignments").listDocuments();
  console.log(`Assignment-id subcollections found: ${asgRefs.length}\n`);
  let anyJul15 = false;
  for (const asgRef of asgRefs) {
    const ws = await asgRef.collection("worksheetSubmissions").get();
    if (ws.empty) { console.log(`aid=${asgRef.id}: (no worksheetSubmissions)`); continue; }
    console.log(`aid=${asgRef.id}: ${ws.size} worksheet doc(s)`);
    ws.forEach((d) => {
      const w = d.data() || {};
      const answers = (Array.isArray(w.responses) ? w.responses : []).map((r) => (r && r.studentAnswer) ? r.studentAnswer : "").join(",");
      const isJul15 = JUL15_TITLES.some((t) => d.id.includes(t));
      if (isJul15) anyJul15 = true;
      console.log(`   ${isJul15 ? "★7/15★ " : ""}wsId=${d.id}`);
      console.log(`        status=${w.status} answers=[${answers}]`);
    });
  }
  console.log(`\n7/15 worksheet answers found in Firestore: ${anyJul15 ? "YES" : "NO"}`);
  console.log("=== DONE (read-only) ===");
  process.exit(0);
})().catch((e) => { console.error("ERROR:", e); process.exit(1); });
