/* READ-ONLY data-loss investigation v2. Run in Cloud Shell:
 *   cd ~/ats-portal/functions && node investigate.js
 * Writes NOTHING.
 *
 * v2 fixes the critical blind spot: the per-worksheet submissions live at
 * students/{id}/assignments/{aid}/worksheetSubmissions/{wsId}, but the
 * portal never creates the assignments/{aid} PARENT document — so a plain
 * collection .get() misses them entirely ("nonexistent parent docs").
 * We now use .listDocuments() which returns ALL doc refs including those,
 * so orphaned/surviving student work is actually found.
 *
 * Scans EVERY student, reports anyone whose submitted work sits under an
 * assignment id NOT in their assignments array (= array was clobbered but
 * the answers survived, and are recoverable).
 */
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "psm-generator" });
const db = admin.firestore();

const DETAIL_MATCH = ["freeland", "freedland", "schafer", "schaffer", "sydney", "nathan"];
const ts = (v) => { try { if (!v) return ""; if (typeof v === "string") return v; if (v.toDate) return v.toDate().toISOString(); return String(v); } catch { return String(v); } };

async function scanStudent(doc) {
  const s = doc.data() || {};
  const arrAids = new Set((Array.isArray(s.assignments) ? s.assignments : []).map((a) => a && a.id).filter(Boolean));

  // listDocuments() returns refs for ALL assignment subcollection paths,
  // including nonexistent parent docs (which .get() would skip).
  const asgRefs = await doc.ref.collection("assignments").listDocuments();
  const perWsByAid = {};
  let totalWs = 0, totalAnswered = 0;
  for (const asgRef of asgRefs) {
    const wsSnap = await asgRef.collection("worksheetSubmissions").get();
    if (wsSnap.empty) continue;
    const rows = [];
    wsSnap.forEach((d) => {
      const w = d.data() || {};
      const answered = (Array.isArray(w.responses) ? w.responses : []).filter((r) => r && typeof r.studentAnswer === "string" && r.studentAnswer.trim() !== "").length;
      totalWs++; totalAnswered += answered;
      rows.push({ wsId: d.id, status: w.status || null, answered, score: `${w.scoreCorrect ?? "?"}/${w.scoreTotal ?? "?"}`, submittedAt: ts(w.submittedAt), updatedAt: ts(w.updatedAt) });
    });
    perWsByAid[asgRef.id] = rows;
  }

  // Legacy whole-PSM submissions
  const legacy = [];
  const subs = await doc.ref.collection("submissions").get();
  subs.forEach((d) => {
    const x = d.data() || {};
    legacy.push({ id: d.id, aid: x.assignmentId || null, status: x.status || null, responses: Array.isArray(x.responses) ? x.responses.length : 0, score: `${x.scoreCorrect ?? "?"}/${x.scoreTotal ?? "?"}`, submittedAt: ts(x.submittedAt) });
  });

  // Orphans: work under an aid NOT in the current assignments array.
  const orphanAids = [];
  for (const aid of Object.keys(perWsByAid)) if (!arrAids.has(aid)) orphanAids.push(aid);
  for (const l of legacy) if (l.aid && !arrAids.has(l.aid) && !orphanAids.includes(l.aid)) orphanAids.push(l.aid);

  return { id: doc.id, name: s.name || "", email: (s.meta && s.meta.email) || "", deleted: !!s.deleted,
    lastSyncedFromWise: (s.meta && s.meta.lastSyncedFromWise) || "", arrAids: [...arrAids],
    perWsByAid, legacy, orphanAids, totalWs, totalAnswered };
}

(async () => {
  const snap = await db.collection("students").get();
  console.log(`Total students: ${snap.size}\n`);

  const withWork = [], withOrphans = [], detail = [];
  for (const doc of snap.docs) {
    const r = await scanStudent(doc);
    if (r.totalWs > 0) withWork.push(r);
    if (r.orphanAids.length > 0) withOrphans.push(r);
    if (DETAIL_MATCH.some((t) => r.name.toLowerCase().includes(t) || r.id.toLowerCase().includes(t))) detail.push(r);
  }

  console.log("========== STUDENTS WITH ORPHANED WORK (array clobbered, answers survived) ==========");
  if (withOrphans.length === 0) console.log("  (none)");
  for (const r of withOrphans) {
    console.log(`  ⚠️  ${r.name} [${r.id}] email=${r.email}`);
    console.log(`      assignments array aids: ${r.arrAids.join(", ") || "(empty)"}`);
    console.log(`      ORPHANED aids (have submissions, NOT in array): ${r.orphanAids.join(", ")}`);
    for (const aid of r.orphanAids) {
      (r.perWsByAid[aid] || []).forEach((w) => console.log(`         - aid=${aid} wsId=${w.wsId} status=${w.status} answered=${w.answered} score=${w.score} submittedAt=${w.submittedAt}`));
    }
  }

  console.log("\n========== ALL STUDENTS WITH ANY SUBMITTED WORK ==========");
  for (const r of withWork) {
    console.log(`  ${r.name} [${r.id}] — ${r.totalWs} worksheet-submission doc(s), ${r.totalAnswered} answered questions; orphanAids=${r.orphanAids.length}`);
  }

  console.log("\n========== DETAIL: AFFECTED STUDENTS ==========");
  for (const r of detail) {
    console.log("──────────────────────────────────────────────");
    console.log(`${r.name} [${r.id}] email=${r.email} deleted=${r.deleted} lastSyncedFromWise=${r.lastSyncedFromWise}`);
    console.log(`  assignments array aids (${r.arrAids.length}): ${r.arrAids.join(", ") || "(empty)"}`);
    const subAids = Object.keys(r.perWsByAid);
    console.log(`  assignment subcollections with work (${subAids.length}): ${subAids.join(", ") || "(none)"}`);
    for (const aid of subAids) {
      const inArray = r.arrAids.includes(aid);
      console.log(`     aid=${aid} ${inArray ? "(in array)" : "*** ORPHANED (not in array) ***"}`);
      (r.perWsByAid[aid] || []).forEach((w) => console.log(`        - wsId=${w.wsId} status=${w.status} answered=${w.answered} score=${w.score} submittedAt=${w.submittedAt} updatedAt=${w.updatedAt}`));
    }
    if (r.legacy.length) { console.log(`  legacy submissions (${r.legacy.length}):`); r.legacy.forEach((l) => console.log(`     - subId=${l.id} aid=${l.aid} status=${l.status} responses=${l.responses} score=${l.score}`)); }
  }

  console.log("\n=== DONE (read-only) ===");
  process.exit(0);
})().catch((e) => { console.error("INVESTIGATE ERROR:", e); process.exit(1); });
