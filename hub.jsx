/* ============================================================================
   TUTOR HUB + ONBOARDING CENTER  (Session 19)
   ----------------------------------------------------------------------------
   Tutors/admins now land on a hub that lists the programs they can open:
     • SAT Curriculum  → the existing tutor app (AppInner), unchanged
     • Onboarding      → new-client email center (admin-only). Replaces the
                         standalone local "ATS Email Center" Next.js app.
   More programs (ACT, AP, …) slot in as extra entries in HUB_AREAS.

   The active area lives in the URL (?area=sat|onboarding) so refresh, back /
   forward and bookmarks work. Once an area has been opened it stays MOUNTED
   (hidden with display:none) when you switch away — AppInner keeps its
   Firestore listeners, unsaved edits, debounced writes and filter state.

   Onboarding emails are rendered + sent server-side (functions/onboarding.js)
   from the shared template module functions/email_templates.js, which
   build_index.py also inlines here as window.ATS_EMAIL_TEMPLATES so the
   preview is byte-identical to what is sent.

   Lives in its own file; build_index.py concatenates it into the same
   <script type="text/babel"> as app.jsx, so it shares React hooks, CARD,
   mkBtn, ATS_LOGO etc. with no module system.
   ========================================================================== */

const HUB_AREAS = [
  {
    id: "sat",
    eyebrow: "Curriculum",
    title: "SAT",
    desc: "PSM generator, student portal, worksheets, auto-grading, score tracking and pass trackers.",
    adminOnly: false,
  },
  {
    id: "onboarding",
    eyebrow: "Operations",
    title: "Onboarding",
    desc: "Branded new-client emails — consultation follow-up, SAT & ACT diagnostic instructions, welcome & policies.",
    adminOnly: true,
  },
];

function getAreaFromUrl(){
  try { return new URLSearchParams(window.location.search || "").get("area") || ""; }
  catch { return ""; }
}

// Writes ?area= (or removes it for the hub) while preserving every other
// query param (dev bypass flags, etc.).
function setAreaInUrl(area, {replace=false, drop=[]}={}){
  try{
    const u = new URL(window.location.href);
    if(area) u.searchParams.set("area", area); else u.searchParams.delete("area");
    drop.forEach(k=>u.searchParams.delete(k));
    const next = u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : "") + u.hash;
    if(replace) window.history.replaceState({area}, "", next);
    else window.history.pushState({area}, "", next);
  }catch{ /* non-fatal */ }
}

function TutorShell({authUser, onSignOut, currentUserEntry}){
  const isAdmin = !!(currentUserEntry && currentUserEntry.role === "admin" && currentUserEntry.active);
  const areas = HUB_AREAS.filter(a => !a.adminOnly || isAdmin);
  const valid = (a) => areas.some(x => x.id === a);
  // With a single available program the hub would be a pointless extra
  // click — go straight to it (non-admin tutors today: SAT only).
  const singleArea = areas.length === 1 ? areas[0].id : null;

  const [area, setAreaState] = useState(()=>{
    const fromUrl = getAreaFromUrl();
    if(valid(fromUrl)) return fromUrl;
    return singleArea || "";
  });
  const [mounted, setMounted] = useState(()=> area ? {[area]: true} : {});

  useEffect(()=>{
    const onPop = ()=>{
      const a = getAreaFromUrl();
      const next = valid(a) ? a : (singleArea || "");
      setAreaState(next);
      if(next) setMounted(m => m[next] ? m : {...m, [next]: true});
    };
    window.addEventListener("popstate", onPop);
    return ()=> window.removeEventListener("popstate", onPop);
  }, [isAdmin]);

  // Normalise an invalid ?area= (e.g. tutor following an admin link).
  useEffect(()=>{
    const fromUrl = getAreaFromUrl();
    if(fromUrl && !valid(fromUrl)) setAreaInUrl(area, {replace:true});
  }, []);

  const open = (a)=>{
    setAreaInUrl(a);
    setAreaState(a);
    if(a) setMounted(m => m[a] ? m : {...m, [a]: true});
    try{ window.scrollTo(0,0); }catch{ /**/ }
  };
  const goHome = singleArea ? null : ()=> open("");

  return (
    <>
      {!area && <TutorHub authUser={authUser} onSignOut={onSignOut} areas={areas} onOpen={open} currentUserEntry={currentUserEntry}/>}
      {mounted.sat && (
        <div style={{display: area === "sat" ? "block" : "none"}}>
          <AppInner authUser={authUser} onSignOut={onSignOut} currentUserEntry={currentUserEntry} onHome={goHome} active={area === "sat"}/>
        </div>
      )}
      {mounted.onboarding && isAdmin && (
        <div style={{display: area === "onboarding" ? "block" : "none"}}>
          <PortalErrorBoundary>
            <OnboardingCenter authUser={authUser} onSignOut={onSignOut} onHome={goHome} active={area === "onboarding"}/>
          </PortalErrorBoundary>
        </div>
      )}
    </>
  );
}

/* ── shared chrome ───────────────────────────────────────────────────────── */

const HUB_MONO = {fontFamily:"var(--font-mono)",fontSize:10,fontWeight:600,letterSpacing:1.4,textTransform:"uppercase"};

function HubUserChip({authUser, onSignOut}){
  const name = (authUser.displayName||authUser.email||"").split(" ")[0] || authUser.email;
  return (
    <div title={authUser.email} style={{display:"inline-flex",alignItems:"center",gap:8,padding:"4px 4px 4px 12px",border:"1px solid var(--rule)",borderRadius:999,background:"var(--card)"}}>
      <span style={{fontFamily:"var(--font-display)",fontSize:12,fontWeight:500,color:"var(--ink)",maxWidth:140,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{name}</span>
      {authUser.photoURL
        ? <img src={authUser.photoURL} alt="" referrerPolicy="no-referrer" style={{width:24,height:24,borderRadius:"50%",boxShadow:"0 0 0 1px var(--rule-strong)"}}/>
        : <span style={{width:24,height:24,borderRadius:"50%",background:"var(--brand-soft)",color:"var(--brand-dark)",display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:600}}>{(authUser.displayName||authUser.email||"?").charAt(0).toUpperCase()}</span>}
      <button onClick={onSignOut} title="Sign out" aria-label="Sign out" style={{border:"none",background:"transparent",padding:"4px 8px 4px 2px",cursor:"pointer",color:"var(--ink-mute)",display:"inline-flex",alignItems:"center"}}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          <path d="M10 5l3 3-3 3M13 8H6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
    </div>
  );
}

function HubBrand({title, onHome}){
  return (
    <div style={{display:"flex",alignItems:"center",gap:14,minWidth:0}}>
      <img src={window.ATS_LOGO_PNG || "ats_logo.png"} alt="ATS" style={{height:42,width:"auto",cursor:onHome?"pointer":"default"}} onClick={onHome||undefined}/>
      <div style={{display:"flex",flexDirection:"column",minWidth:0}}>
        {onHome
          ? <button onClick={onHome} style={{...HUB_MONO,color:"var(--brand)",background:"none",border:"none",padding:0,cursor:"pointer",textAlign:"left"}}>← ATS Hub</button>
          : <div style={{...HUB_MONO,color:"var(--ink-mute)"}}>Affordable Tutoring Solutions · Est. 2023</div>}
        <div style={{fontFamily:"var(--font-display)",fontSize:26,fontWeight:500,color:"var(--ink)",letterSpacing:-.4,lineHeight:1.15}}>{title}</div>
      </div>
    </div>
  );
}

/* ── Hub ─────────────────────────────────────────────────────────────────── */

function TutorHub({authUser, onSignOut, areas, onOpen}){
  const first = ((authUser.displayName||"").split(" ")[0]) || "";
  const h = new Date().getHours();
  const greet = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return (
    <div style={{minHeight:"100vh",background:"var(--paper)",display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:"22px 32px",borderBottom:"1px solid var(--rule)",flexWrap:"wrap"}}>
        <HubBrand title={<span>ATS <em style={{fontStyle:"italic",color:"var(--brand)"}}>Hub</em></span>}/>
        <HubUserChip authUser={authUser} onSignOut={onSignOut}/>
      </div>

      <div style={{flex:1,width:"100%",maxWidth:1040,margin:"0 auto",padding:"48px 32px 64px",boxSizing:"border-box"}}>
        <div style={{...HUB_MONO,color:"var(--accent)",marginBottom:10}}>Programs</div>
        <h1 style={{fontFamily:"var(--font-display)",fontSize:34,fontWeight:500,color:"var(--ink)",letterSpacing:-.6,margin:"0 0 8px"}}>
          {greet}{first ? `, ${first}` : ""}.
        </h1>
        <p style={{fontSize:14,color:"var(--ink-mute)",margin:"0 0 32px",maxWidth:560,lineHeight:1.6}}>
          Choose where to work. Each program keeps its place while you switch between them.
        </p>

        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(290px,1fr))",gap:18}}>
          {areas.map(a=>(
            <button key={a.id} data-hub-tile={a.id} onClick={()=>onOpen(a.id)}
              style={{textAlign:"left",cursor:"pointer",background:"var(--card)",border:"1px solid var(--rule)",borderRadius:8,padding:"24px 24px 20px",display:"flex",flexDirection:"column",gap:10,minHeight:200,boxShadow:"var(--shadow-sm)",transition:"box-shadow .15s, border-color .15s, transform .15s",font:"inherit",color:"inherit"}}
              onMouseEnter={e=>{e.currentTarget.style.boxShadow="var(--shadow-md)";e.currentTarget.style.borderColor="var(--brand)";e.currentTarget.style.transform="translateY(-1px)";}}
              onMouseLeave={e=>{e.currentTarget.style.boxShadow="var(--shadow-sm)";e.currentTarget.style.borderColor="var(--rule)";e.currentTarget.style.transform="none";}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <span style={{...HUB_MONO,color:"var(--ink-mute)"}}>{a.eyebrow}</span>
                {a.adminOnly && <span style={{...HUB_MONO,fontSize:9,color:"var(--accent)",background:"var(--accent-soft)",padding:"3px 8px",borderRadius:999}}>Admin</span>}
              </div>
              <div style={{fontFamily:"var(--font-display)",fontSize:30,fontWeight:500,color:"var(--brand)",letterSpacing:-.5}}>{a.title}</div>
              <div style={{fontSize:13,color:"var(--ink-soft)",lineHeight:1.6,flex:1}}>{a.desc}</div>
              <div style={{...HUB_MONO,color:"var(--brand)",marginTop:6}}>Open →</div>
            </button>
          ))}
          <div style={{border:"1px dashed var(--rule-strong)",borderRadius:8,padding:"24px",display:"flex",flexDirection:"column",gap:10,minHeight:200,justifyContent:"center",color:"var(--ink-mute)"}}>
            <span style={{...HUB_MONO}}>Coming soon</span>
            <div style={{fontFamily:"var(--font-display)",fontSize:20,fontWeight:500,color:"var(--ink-soft)"}}>More programs</div>
            <div style={{fontSize:13,lineHeight:1.6}}>New courses and curricula will appear here as they're added.</div>
          </div>
        </div>
      </div>

      <div style={{background:B1,color:"#64748b",padding:"10px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:11,flexWrap:"wrap",gap:8}}>
        <span style={{fontWeight:700,color:"#94a3b8"}}>Affordable Tutoring Solutions Inc.</span>
        <span>Support: Aidan Meyers · ameyers@affordabletutoringsolutions.org · (321) 341-9820</span>
      </div>
    </div>
  );
}

/* ── Onboarding Center ───────────────────────────────────────────────────── */

const OB_INPUT = {width:"100%",padding:"9px 12px",borderRadius:4,border:"1px solid var(--rule-strong)",fontSize:13,fontFamily:"var(--font-body)",color:"var(--ink)",background:"var(--card)",boxSizing:"border-box",outline:"none"};
const OB_TEXTAREA = {...OB_INPUT,minHeight:84,resize:"vertical",lineHeight:1.55};
const OB_LABEL = {...HUB_MONO,fontSize:9.5,color:"var(--ink-mute)",display:"block",marginBottom:5};
const OB_BTN_SECONDARY = {...mkBtn("transparent","var(--brand)"),border:"1px solid var(--brand)",padding:"6px 12px",fontSize:12,fontWeight:500};
const OB_BTN_PRIMARY = {...mkBtn("var(--brand)","var(--paper)"),border:"1px solid var(--brand)",padding:"9px 18px",fontSize:13,fontWeight:500};

function obCallable(name){
  return window.firebase.app().functions("us-central1").httpsCallable(name);
}
function obContactId(email){
  return String(email||"").trim().toLowerCase().replace(/\//g,"_");
}
function obSplitEmails(s){
  return String(s||"").split(",").map(x=>x.trim()).filter(Boolean);
}

// Learner-report column aliases — same mapping as the Email Center.
const OB_COLUMN_ALIASES = {
  name: ["Name","Full Name","Student Name","Parent Name"],
  email: ["Email","Email Address","E-mail"],
  phone: ["Phone Number","Phone","Mobile","Cell"],
  level: ["Level of Tutoring","Level","Tutoring Level"],
  subject: ["Specific Subject of Tutoring","Subject","Subjects"],
};
function obPick(row, aliases){
  for(const a of aliases){ if(row[a]!=null && String(row[a]).trim()!=="") return String(row[a]).trim(); }
  const lower = {};
  Object.keys(row).forEach(k=>{ lower[k.toLowerCase().trim()] = row[k]; });
  for(const a of aliases){ const v = lower[a.toLowerCase()]; if(v!=null && String(v).trim()!=="") return String(v).trim(); }
  return "";
}
function obRowsToContacts(rows){
  const seen = new Set(); const out = [];
  rows.forEach(r=>{
    const c = {};
    Object.keys(OB_COLUMN_ALIASES).forEach(k=>{ c[k] = obPick(r, OB_COLUMN_ALIASES[k]); });
    if(!c.name || !c.email) return;
    const key = c.email.toLowerCase();
    if(seen.has(key)) return; seen.add(key); out.push(c);
  });
  return out;
}
function obParseCsv(text){
  const split = (line)=>{
    const out=[]; let cur=""; let q=false;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(q){ if(ch==='"'&&line[i+1]==='"'){cur+='"';i++;} else if(ch==='"') q=false; else cur+=ch; }
      else if(ch===",") { out.push(cur); cur=""; }
      else if(ch==='"') q=true;
      else cur+=ch;
    }
    out.push(cur); return out.map(s=>s.trim());
  };
  const lines = text.replace(/^\uFEFF/,"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length < 2) return [];
  const headers = split(lines[0]);
  return obRowsToContacts(lines.slice(1).map(l=>{ const cols = split(l); const row = {}; headers.forEach((h,i)=>{ row[h] = cols[i]||""; }); return row; }));
}
// SheetJS is only needed for .xlsx uploads — lazy-load a pinned build.
let _obXlsxPromise = null;
function obLoadXlsx(){
  if(window.XLSX) return Promise.resolve(window.XLSX);
  if(_obXlsxPromise) return _obXlsxPromise;
  _obXlsxPromise = new Promise((resolve, reject)=>{
    const s = document.createElement("script");
    s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
    s.crossOrigin = "anonymous";
    s.onload = ()=> window.XLSX ? resolve(window.XLSX) : reject(new Error("XLSX library failed to initialise"));
    s.onerror = ()=>{ _obXlsxPromise = null; reject(new Error("Couldn't load the spreadsheet reader. Save the file as CSV and try again.")); };
    document.head.appendChild(s);
  });
  return _obXlsxPromise;
}

async function obUpsertContacts(list, source, byEmail){
  const db = window.db;
  let n = 0;
  for(let i=0;i<list.length;i+=400){
    const batch = db.batch();
    list.slice(i,i+400).forEach(c=>{
      const doc = {name:c.name, email:c.email, updatedAt:new Date().toISOString(), updatedBy:byEmail||null, source};
      ["phone","level","subject"].forEach(k=>{ if(c[k]) doc[k] = c[k]; });
      batch.set(db.collection("onboardingContacts").doc(obContactId(c.email)), doc, {merge:true});
      n++;
    });
    await batch.commit();
  }
  return n;
}

function ObCard({title, right, children}){
  return (
    <div style={{...CARD,padding:0,marginBottom:16,overflow:"hidden"}}>
      {title && (
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"13px 18px",borderBottom:"1px solid var(--rule)",flexWrap:"wrap"}}>
          <div style={{fontFamily:"var(--font-display)",fontSize:16,fontWeight:500,color:"var(--ink)"}}>{title}</div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}
function ObField({label, children, style}){
  return <div style={style}><label style={OB_LABEL}>{label}</label>{children}</div>;
}
// Portaled to <body>: the global `#root > div { animation: rise … both }`
// leaves a transform on the page wrapper, which would otherwise make
// position:fixed resolve against the (scrolled) page instead of the viewport.
function ObModal({onClose, children, width=560}){
  return ReactDOM.createPortal(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(15,26,46,.5)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20,boxSizing:"border-box"}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"var(--card)",borderRadius:8,width:"100%",maxWidth:width,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"var(--shadow-lg)",fontFamily:"var(--font-body)"}}>
        {children}
      </div>
    </div>,
    document.body
  );
}

function OnboardingCenter({authUser, onSignOut, onHome, active}){
  const T = window.ATS_EMAIL_TEMPLATES;
  const [tab, setTab] = useState("compose");
  const [gmail, setGmail] = useState({loading:true});
  const [connecting, setConnecting] = useState(false);
  const [flash, setFlash] = useState(null); // {kind:"ok"|"err", text}
  const [contacts, setContacts] = useState([]);
  const [log, setLog] = useState([]);
  const [dataErr, setDataErr] = useState("");
  const [search, setSearch] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const fileRef = useRef(null);
  const legacyRef = useRef(null);

  const [selContact, setSelContact] = useState(null);
  const [pName, setPName] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [sName, setSName] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [cc, setCc] = useState("");
  const [selT, setSelT] = useState([]);
  const [tF, setTF] = useState({});
  const [tSubject, setTSubject] = useState({});
  const [prevTid, setPrevTid] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const showFlash = (kind, text, ms=6000)=>{ setFlash({kind, text}); if(ms) setTimeout(()=>setFlash(f=> f && f.text===text ? null : f), ms); };

  const refreshGmail = async ()=>{
    setGmail(g=>({...g, loading:true}));
    try{
      const r = await obCallable("gmailStatus")({verify:true});
      setGmail({...(r.data||{}), loading:false});
    }catch(e){
      setGmail({loading:false, connected:false, unavailable:true, error:(e && e.message) || String(e)});
    }
  };

  // Gmail status + OAuth return (?gmail=connected|error).
  useEffect(()=>{
    const p = new URLSearchParams(window.location.search||"");
    const g = p.get("gmail");
    if(g === "connected") showFlash("ok", `Gmail connected${p.get("email") ? " as " + p.get("email") : ""}.`);
    else if(g === "error") showFlash("err", `Gmail connection failed: ${p.get("reason")||"unknown error"}.`, 12000);
    if(g) setAreaInUrl("onboarding", {replace:true, drop:["gmail","email","reason"]});
    refreshGmail();
  }, []);

  // Live contacts + sent log (admin-only collections).
  useEffect(()=>{
    const db = window.db;
    if(!db) { setDataErr("Database not available."); return; }
    const u1 = db.collection("onboardingContacts").onSnapshot(
      snap=> setContacts(snap.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||"")))),
      err=> setDataErr("Contacts: " + err.message)
    );
    const u2 = db.collection("onboardingEmailLog").orderBy("date","desc").limit(500).onSnapshot(
      snap=> setLog(snap.docs.map(d=>({id:d.id, ...d.data()}))),
      err=> setDataErr("Sent log: " + err.message)
    );
    return ()=>{ u1(); u2(); };
  }, []);

  if(!T){
    return <div style={{padding:40}}>Email templates failed to load — rebuild the portal (build_index.py).</div>;
  }

  const filtered = (()=>{
    const q = search.toLowerCase().trim();
    if(!q) return contacts;
    return contacts.filter(c=> String(c.name||"").toLowerCase().includes(q) || String(c.email||"").toLowerCase().includes(q));
  })();
  const hasStudent = selT.some(t=> T.TEMPLATES[t] && T.TEMPLATES[t].hasStudent);
  const buildFields = (tid)=>({
    parentName: pName || "Valued Client",
    studentName: sName || "Student",
    ...(T.DEFAULT_FIELDS[tid]||{}),
    ...(tF[tid]||{}),
  });
  const pickContact = (c)=>{ setSelContact(c); setPName(c.name||""); setPEmail(c.email||""); setShowPicker(false); };
  const toggleTemplate = (id)=>{
    setSelT(prev=>{
      if(prev.includes(id)) return prev.filter(x=>x!==id);
      setTF(f=> f[id] ? f : {...f, [id]: {...(T.DEFAULT_FIELDS[id]||{})}});
      return [...prev, id];
    });
  };
  const updField = (tid, key, value)=> setTF(f=>({...f, [tid]: {...(f[tid]||{}), [key]: value}}));
  const emailOk = (e)=> /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(e);
  const badEmails = [pEmail, ...(hasStudent && sEmail ? [sEmail] : []), ...obSplitEmails(cc)].filter(e=> e && !emailOk(e.trim()));
  const canSend = gmail.connected && selT.length > 0 && pEmail && badEmails.length === 0;

  const connectGmail = async ()=>{
    setConnecting(true);
    try{
      const r = await obCallable("gmailConnectStart")({loginHint: gmail.email || "support@affordabletutoringsolutions.org"});
      window.location.href = r.data.url;
    }catch(e){
      setConnecting(false);
      showFlash("err", "Couldn't start Gmail connection: " + ((e && e.message) || e), 12000);
    }
  };
  const disconnectGmail = async ()=>{
    if(!confirm("Disconnect Gmail? Onboarding emails can't be sent until you reconnect.")) return;
    try{ await obCallable("gmailDisconnect")({}); }catch(e){ showFlash("err", "Disconnect failed: " + ((e && e.message) || e)); }
    refreshGmail();
  };

  const handleUpload = async (e)=>{
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    setUploadMsg("Reading…");
    try{
      let list;
      if(/\.csv$/i.test(file.name)){
        list = obParseCsv(await file.text());
      } else {
        const XLSX = await obLoadXlsx();
        const wb = XLSX.read(await file.arrayBuffer(), {type:"array"});
        list = obRowsToContacts(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval:""}));
      }
      if(!list.length) throw new Error("No rows with both a Name and an Email column were found.");
      const n = await obUpsertContacts(list, "learner-report", authUser.email);
      setUploadMsg(`✓ ${n} contacts imported / updated`);
    }catch(err){
      setUploadMsg("Error: " + ((err && err.message) || err));
    }finally{
      setTimeout(()=>setUploadMsg(""), 7000);
      if(fileRef.current) fileRef.current.value = "";
    }
  };

  // One-time import of the old local Email Center data (data/contacts.json
  // and data/sent_log.json). Idempotent: existing log ids are skipped and
  // contacts upsert by email, so re-running never duplicates anything.
  const handleLegacyImport = async (e)=>{
    const files = Array.from((e.target.files)||[]);
    if(!files.length) return;
    setUploadMsg("Importing…");
    try{
      let nc = 0, nl = 0, skipped = 0;
      for(const f of files){
        const data = JSON.parse(await f.text());
        const arr = Array.isArray(data) ? data : (data.log || data.contacts || []);
        if(!arr.length) continue;
        if(arr[0] && arr[0].template_id){
          const existing = new Set((await window.db.collection("onboardingEmailLog").get()).docs.map(d=>d.id));
          for(const entry of arr){
            const id = String(entry.id || "").replace(/\//g,"_");
            if(!id || existing.has(id)){ skipped++; continue; }
            const {id:_drop, ...rest} = entry;
            await window.db.collection("onboardingEmailLog").doc(id).set({...rest, source:"legacy-import", importedBy:authUser.email, importedAt:new Date().toISOString()});
            nl++;
          }
        } else if(arr[0] && arr[0].email){
          nc += await obUpsertContacts(arr.filter(c=>c && c.email && c.name), "email-center-import", authUser.email);
        }
      }
      setUploadMsg(`✓ Imported ${nc} contacts and ${nl} sent-log entries${skipped ? ` (${skipped} already present)` : ""}`);
    }catch(err){
      setUploadMsg("Import error: " + ((err && err.message) || err));
    }finally{
      setTimeout(()=>setUploadMsg(""), 10000);
      if(legacyRef.current) legacyRef.current.value = "";
    }
  };

  const doSend = async ()=>{
    setSending(true);
    const ccList = obSplitEmails(cc);
    const jobs = selT.map(tid=>{
      const meta = T.TEMPLATES[tid];
      return {
        templateId: tid,
        fields: buildFields(tid),
        subject: tSubject[tid] || undefined,
        to: [pEmail.trim(), ...(sEmail && meta.hasStudent ? [sEmail.trim()] : [])].filter(Boolean),
        cc: ccList,
        parentName: pName, parentEmail: pEmail.trim(),
        studentName: sName || undefined, studentEmail: sEmail.trim() || undefined,
      };
    });
    try{
      const r = await obCallable("sendOnboardingEmails")({jobs});
      const results = (r.data && r.data.results) || [];
      setResult(results);
      // Remember new recipients for next time (never overwrites richer data).
      if(results.some(x=>x.ok) && pName && emailOk(pEmail.trim()) && !contacts.some(c=> String(c.email||"").toLowerCase() === pEmail.trim().toLowerCase())){
        obUpsertContacts([{name:pName, email:pEmail.trim()}], "sent-from-portal", authUser.email).catch(()=>{});
      }
    }catch(e){
      const msg = (e && e.message) || String(e);
      setResult(selT.map(tid=>({templateId:tid, ok:false, error:msg})));
      if(/expired|revoked|not connected/i.test(msg)) refreshGmail();
    }finally{
      setSending(false);
      setShowConfirm(false);
    }
  };
  const resetCompose = ()=>{ setResult(null); setSelT([]); setTF({}); setTSubject({}); };

  /* ── render ── */
  const gmailPill = (()=>{
    if(gmail.loading) return <span style={{...HUB_MONO,color:"var(--ink-mute)"}}>Checking Gmail…</span>;
    if(gmail.connected) return (
      <span style={{display:"inline-flex",alignItems:"center",gap:8,fontSize:12,color:"var(--ink-soft)"}}>
        <span style={{width:7,height:7,borderRadius:"50%",background:"var(--ok)"}}/>
        Sending as <strong style={{fontWeight:600,color:"var(--ink)"}}>{gmail.email || "connected account"}</strong>
        <button onClick={disconnectGmail} style={{background:"none",border:"none",padding:0,color:"var(--ink-mute)",textDecoration:"underline",cursor:"pointer",fontSize:11}}>disconnect</button>
      </span>
    );
    return (
      <button onClick={connectGmail} disabled={connecting || gmail.unavailable} style={{...OB_BTN_PRIMARY,padding:"7px 14px",fontSize:12,opacity:(connecting||gmail.unavailable)?.6:1}}>
        {connecting ? "Opening Google…" : gmail.expired ? "Reconnect Gmail →" : "Connect Gmail →"}
      </button>
    );
  })();

  const tabs = [["compose","Compose"],["log",`Sent Log${log.length?` (${log.length})`:""}`],["contacts",`Contacts${contacts.length?` (${contacts.length})`:""}`]];

  return (
    <div style={{minHeight:"100vh",background:"var(--paper)",display:"flex",flexDirection:"column",fontFamily:"var(--font-body)"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:"22px 32px 0",flexWrap:"wrap"}}>
        <HubBrand title={<span>Onboarding <em style={{fontStyle:"italic",color:"var(--brand)"}}>Center</em></span>} onHome={onHome}/>
        <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap",justifyContent:"flex-end"}}>
          {gmailPill}
          <HubUserChip authUser={authUser} onSignOut={onSignOut}/>
        </div>
      </div>
      <div style={{display:"flex",gap:4,padding:"18px 32px 0",borderBottom:"1px solid var(--rule)"}}>
        {tabs.map(([k,l])=>(
          <button key={k} onClick={()=>{ setTab(k); if(k!=="compose") setResult(null); }}
            style={{background:"none",border:"none",borderBottom:`2px solid ${tab===k?"var(--brand)":"transparent"}`,padding:"10px 14px",marginBottom:-1,cursor:"pointer",fontFamily:"var(--font-display)",fontSize:15,color:tab===k?"var(--ink)":"var(--ink-mute)",fontWeight:tab===k?500:400}}>
            {l}
          </button>
        ))}
      </div>

      <div style={{flex:1,width:"100%",maxWidth:940,margin:"0 auto",padding:"22px 24px 48px",boxSizing:"border-box"}}>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleUpload} style={{display:"none"}}/>
        <input ref={legacyRef} type="file" accept=".json,application/json" multiple onChange={handleLegacyImport} style={{display:"none"}}/>

        {flash && (
          <div style={{marginBottom:14,padding:"10px 14px",borderRadius:4,fontSize:13,border:`1px solid ${flash.kind==="ok"?"rgba(45,106,79,.35)":"rgba(140,46,46,.35)"}`,background:flash.kind==="ok"?"#EEF6F1":"#FBF0F0",color:flash.kind==="ok"?"var(--ok)":"var(--danger)"}}>{flash.text}</div>
        )}
        {dataErr && <div style={{marginBottom:14,padding:"10px 14px",borderRadius:4,fontSize:13,border:"1px solid rgba(140,46,46,.35)",background:"#FBF0F0",color:"var(--danger)"}}>{dataErr}</div>}
        {!gmail.loading && !gmail.connected && tab==="compose" && !result && (
          <div style={{marginBottom:16,padding:"12px 16px",borderRadius:4,fontSize:13,background:"var(--accent-soft)",border:"1px solid rgba(154,91,31,.3)",color:"#6E3F12",lineHeight:1.55}}>
            {gmail.unavailable
              ? <>Gmail sending isn't available yet: <span style={{fontFamily:"var(--font-mono)",fontSize:11}}>{gmail.error}</span>. You can still compose and preview.</>
              : gmail.expired
                ? <>The Gmail connection expired. Click <strong>Reconnect Gmail</strong> (top right) and approve with <strong>{gmail.email || "the support account"}</strong>.</>
                : <>Gmail isn't connected. Click <strong>Connect Gmail</strong> (top right) and sign in as <strong>support@affordabletutoringsolutions.org</strong> to enable sending.</>}
          </div>
        )}

        {tab==="contacts" && (
          <ObCard title={`Contact Directory (${contacts.length})`} right={
            <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
              {uploadMsg && <span style={{fontSize:12,color:uploadMsg.startsWith("✓")?"var(--ok)":"var(--danger)",fontWeight:500}}>{uploadMsg}</span>}
              <button onClick={()=>fileRef.current && fileRef.current.click()} style={OB_BTN_SECONDARY}>Upload Learner Report</button>
              <button onClick={()=>legacyRef.current && legacyRef.current.click()} title="Select data/contacts.json and/or data/sent_log.json from the old ATS Email Center folder" style={{...OB_BTN_SECONDARY,borderColor:"var(--rule-strong)",color:"var(--ink-soft)"}}>Import old Email Center data</button>
            </div>
          }>
            <div style={{padding:"12px 18px 6px"}}>
              <input style={OB_INPUT} placeholder="Search contacts…" value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
            <div style={{maxHeight:560,overflowY:"auto"}}>
              {filtered.map(c=>(
                <div key={c.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:"10px 18px",borderBottom:"1px solid var(--rule)"}}>
                  <div style={{minWidth:0}}>
                    <div style={{fontWeight:600,fontSize:13,color:"var(--ink)"}}>{c.name}</div>
                    <div style={{fontSize:12,color:"var(--ink-mute)"}}>{c.email}{c.phone ? ` · ${c.phone}` : ""}</div>
                  </div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}>
                    {c.level && <span style={{fontSize:11,fontWeight:500,padding:"2px 8px",borderRadius:3,background:"var(--accent-soft)",color:"#6E3F12"}}>{c.level}</span>}
                    {c.subject && <span style={{fontSize:11,fontWeight:500,padding:"2px 8px",borderRadius:3,background:"var(--brand-soft)",color:"var(--brand-dark)"}}>{c.subject}</span>}
                    <button onClick={()=>{ pickContact(c); setTab("compose"); setResult(null); }} style={{...OB_BTN_SECONDARY,padding:"2px 10px",fontSize:11}}>Compose</button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && <div style={{textAlign:"center",padding:"44px 18px",color:"var(--ink-mute)",fontSize:13}}>
                {contacts.length ? "No contacts match." : "No contacts yet — upload a Wise Learner Report, or import the old Email Center data."}
              </div>}
            </div>
          </ObCard>
        )}

        {tab==="log" && (
          <ObCard title={`Sent Email Log (${log.length})`} right={
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              {uploadMsg && <span style={{fontSize:12,color:uploadMsg.startsWith("✓")?"var(--ok)":"var(--danger)",fontWeight:500}}>{uploadMsg}</span>}
              <button onClick={()=>legacyRef.current && legacyRef.current.click()} style={{...OB_BTN_SECONDARY,borderColor:"var(--rule-strong)",color:"var(--ink-soft)"}}>Import old Email Center data</button>
            </div>
          }>
            {log.length === 0 ? (
              <div style={{textAlign:"center",padding:"44px 18px",color:"var(--ink-mute)",fontSize:13}}>No emails logged yet.</div>
            ) : (
              <div style={{maxHeight:640,overflowY:"auto"}}>
                {log.map(e=>(
                  <div key={e.id} style={{display:"flex",gap:12,alignItems:"flex-start",padding:"11px 18px",borderBottom:"1px solid var(--rule)"}}>
                    <span style={{marginTop:5,width:8,height:8,borderRadius:"50%",flexShrink:0,background:e.ok?"var(--ok)":"var(--danger)"}} title={e.ok?"Sent":"Failed"}/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",justifyContent:"space-between",gap:10,marginBottom:2}}>
                        <span style={{fontWeight:600,fontSize:13,color:"var(--ink)"}}>{e.template_name}</span>
                        <span style={{fontSize:11,color:"var(--ink-mute)",whiteSpace:"nowrap"}}>{e.date ? new Date(e.date).toLocaleString() : ""}</span>
                      </div>
                      <div style={{fontSize:12,color:"var(--ink-soft)",wordBreak:"break-word"}}>To: {e.to_emails}{e.cc_emails ? ` · CC: ${e.cc_emails}` : ""}</div>
                      {e.parent_name && <div style={{fontSize:12,color:"var(--ink-mute)"}}>Parent: {e.parent_name}{e.student_name ? ` · Student: ${e.student_name}` : ""}</div>}
                      <div style={{fontSize:11,color:"var(--ink-mute)",marginTop:2}}>
                        {e.source==="legacy-import" ? "Sent from local Email Center" : e.sent_by ? `Sent by ${e.sent_by}` : ""}
                      </div>
                      {!e.ok && e.error && <div style={{fontSize:12,color:"var(--danger)",marginTop:3}}>{e.error}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ObCard>
        )}

        {tab==="compose" && !result && (
          <>
            <ObCard title="Recipient" right={
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                {uploadMsg && <span style={{fontSize:12,color:uploadMsg.startsWith("✓")?"var(--ok)":"var(--danger)",fontWeight:500}}>{uploadMsg}</span>}
                <button onClick={()=>setShowPicker(!showPicker)} style={OB_BTN_SECONDARY}>{showPicker ? "Close" : `Contacts (${contacts.length})`}</button>
                <button onClick={()=>fileRef.current && fileRef.current.click()} style={OB_BTN_SECONDARY}>Upload</button>
              </div>
            }>
              {showPicker && (
                <div style={{borderBottom:"1px solid var(--rule)",maxHeight:300,overflowY:"auto"}}>
                  <div style={{position:"sticky",top:0,background:"var(--card)",padding:"10px 16px",zIndex:1}}>
                    <input autoFocus style={OB_INPUT} placeholder="Search…" value={search} onChange={e=>setSearch(e.target.value)}/>
                  </div>
                  {filtered.map(c=>(
                    <div key={c.id} onClick={()=>pickContact(c)}
                      onMouseEnter={e=>e.currentTarget.style.background="var(--paper)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}
                      style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 16px",cursor:"pointer",borderBottom:"1px solid var(--rule)"}}>
                      <div>
                        <div style={{fontWeight:600,fontSize:13,color:"var(--ink)"}}>{c.name}</div>
                        <div style={{fontSize:11,color:"var(--ink-mute)"}}>{c.email}</div>
                      </div>
                      {c.level && <span style={{fontSize:10,fontWeight:500,padding:"2px 8px",borderRadius:3,background:"var(--accent-soft)",color:"#6E3F12"}}>{c.level}</span>}
                    </div>
                  ))}
                  {filtered.length === 0 && <div style={{padding:"20px 16px",fontSize:12,color:"var(--ink-mute)"}}>No contacts found.</div>}
                </div>
              )}
              <div style={{padding:"16px 18px"}}>
                {selContact && (
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14,padding:"8px 12px",background:"var(--brand-soft)",borderRadius:4}}>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:600,color:"var(--brand-dark)",fontSize:13}}>{selContact.name}</div>
                      <div style={{fontSize:11,color:"var(--ink-soft)"}}>{selContact.email}</div>
                    </div>
                    <button onClick={()=>{ setSelContact(null); setPName(""); setPEmail(""); }} title="Clear" style={{background:"none",border:"none",cursor:"pointer",color:"var(--ink-mute)",fontSize:14}}>✕</button>
                  </div>
                )}
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                  <ObField label="Parent / Primary Name"><input style={OB_INPUT} value={pName} onChange={e=>setPName(e.target.value)} placeholder="Jane Smith"/></ObField>
                  <ObField label="Parent / Primary Email"><input style={OB_INPUT} value={pEmail} onChange={e=>setPEmail(e.target.value)} placeholder="parent@email.com"/></ObField>
                  {hasStudent && <>
                    <ObField label="Student Name"><input style={OB_INPUT} value={sName} onChange={e=>setSName(e.target.value)} placeholder="Student's first name"/></ObField>
                    <ObField label="Student Email (optional)"><input style={OB_INPUT} value={sEmail} onChange={e=>setSEmail(e.target.value)} placeholder="student@email.com"/></ObField>
                  </>}
                  <ObField label="CC Emails (comma-separated, optional)" style={{gridColumn:"1 / -1"}}>
                    <input style={OB_INPUT} value={cc} onChange={e=>setCc(e.target.value)} placeholder="other@email.com"/>
                  </ObField>
                </div>
                {badEmails.length > 0 && <div style={{marginTop:10,fontSize:12,color:"var(--danger)"}}>Check this address: {badEmails.join(", ")}</div>}
              </div>
            </ObCard>

            <ObCard title="Templates" right={<span style={{fontSize:11,color:"var(--ink-mute)"}}>Select several to batch-send</span>}>
              <div style={{padding:"14px 18px",display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:10}}>
                {Object.values(T.TEMPLATES).map(t=>{
                  const on = selT.includes(t.id);
                  return (
                    <div key={t.id} data-ob-template={t.id} onClick={()=>toggleTemplate(t.id)}
                      style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderRadius:6,cursor:"pointer",border:`1.5px solid ${on?"var(--brand)":"var(--rule-strong)"}`,background:on?"var(--brand-soft)":"var(--card)"}}>
                      <span style={{fontSize:22}}>{t.icon}</span>
                      <div style={{flex:1}}>
                        <div style={{fontWeight:600,fontSize:13,color:on?"var(--brand-dark)":"var(--ink)"}}>{t.name}</div>
                        <div style={{fontSize:11,color:"var(--ink-mute)"}}>{t.desc}</div>
                      </div>
                      {on && <span style={{width:20,height:20,borderRadius:"50%",background:"var(--brand)",color:"#fff",fontSize:11,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>✓</span>}
                    </div>
                  );
                })}
              </div>
            </ObCard>

            {selT.map(tid=>{
              const meta = T.TEMPLATES[tid];
              const editable = (T.EDITABLE_FIELDS && T.EDITABLE_FIELDS[tid]) || [];
              return (
                <ObCard key={tid} title={`${meta.icon} ${meta.name}`} right={<button onClick={()=>setPrevTid(tid)} style={OB_BTN_SECONDARY}>Preview</button>}>
                  <div style={{padding:"14px 18px",display:"flex",flexDirection:"column",gap:12}}>
                    <ObField label="Subject Line">
                      <input style={OB_INPUT} value={tSubject[tid] != null ? tSubject[tid] : meta.subject} onChange={e=>setTSubject(p=>({...p, [tid]: e.target.value}))}/>
                    </ObField>
                    {editable.map(fd=>(
                      <ObField key={fd.key} label={fd.label}>
                        <textarea style={OB_TEXTAREA} value={(tF[tid] && tF[tid][fd.key] != null) ? tF[tid][fd.key] : (T.DEFAULT_FIELDS[tid]||{})[fd.key]} onChange={e=>updField(tid, fd.key, e.target.value)}/>
                        {fd.note && <div style={{fontSize:11,color:"var(--ink-mute)",marginTop:5}}>{fd.note}</div>}
                      </ObField>
                    ))}
                    {editable.length === 0 && <div style={{fontSize:12,color:"var(--ink-mute)"}}>No editable fields — the full onboarding email is included automatically. Click <strong>Preview</strong> to review it.</div>}
                  </div>
                </ObCard>
              );
            })}

            {selT.length > 0 && pEmail && (
              <div style={{borderRadius:8,marginBottom:16,background:"linear-gradient(135deg,var(--brand),var(--brand-light))",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:"16px 20px",flexWrap:"wrap"}}>
                <div>
                  <div style={{color:"#fff",fontWeight:600,fontSize:14}}>{selT.length} email{selT.length>1?"s":""} → {pName || pEmail}</div>
                  <div style={{color:"rgba(255,255,255,.7)",fontSize:11,marginTop:2}}>{selT.map(t=>T.TEMPLATES[t].name).join(" · ")}</div>
                </div>
                <button onClick={()=>setShowConfirm(true)} disabled={!canSend}
                  style={{...mkBtn(canSend?"#fff":"rgba(255,255,255,.35)",canSend?"var(--brand)":"#fff"),padding:"10px 22px",fontSize:13,fontWeight:600,cursor:canSend?"pointer":"not-allowed"}}>
                  {gmail.connected ? (badEmails.length ? "Fix email address" : "Review & Send →") : "Connect Gmail first"}
                </button>
              </div>
            )}
          </>
        )}

        {tab==="compose" && result && (
          <ObCard>
            <div style={{textAlign:"center",padding:"36px 20px"}}>
              <div style={{fontFamily:"var(--font-display)",fontSize:22,fontWeight:500,color:"var(--brand)",marginBottom:18}}>
                {result.every(r=>r.ok) ? "Emails sent" : result.some(r=>r.ok) ? "Some emails failed" : "Emails not sent"}
              </div>
              {result.map(r=>(
                <div key={r.templateId} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,marginBottom:8,fontSize:13}}>
                  <span style={{width:8,height:8,borderRadius:"50%",background:r.ok?"var(--ok)":"var(--danger)"}}/>
                  <strong style={{color:"var(--ink)",fontWeight:600}}>{(T.TEMPLATES[r.templateId]||{}).name || r.templateId}</strong>
                  <span style={{color:r.ok?"var(--ink-mute)":"var(--danger)"}}>— {r.ok ? "sent" : r.error}</span>
                </div>
              ))}
              <div style={{fontSize:12,color:"var(--ink-mute)",marginTop:10}}>Every attempt is recorded in the Sent Log.</div>
              <div style={{display:"flex",gap:10,justifyContent:"center",marginTop:18}}>
                {!result.every(r=>r.ok) && <button onClick={()=>setResult(null)} style={OB_BTN_SECONDARY}>Back to draft</button>}
                <button onClick={resetCompose} style={OB_BTN_PRIMARY}>Compose another</button>
              </div>
            </div>
          </ObCard>
        )}
      </div>

      {prevTid && (
        <ObModal onClose={()=>setPrevTid(null)} width={760}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 18px",borderBottom:"1px solid var(--rule)"}}>
            <div>
              <div style={{fontWeight:600,color:"var(--brand)",fontSize:14}}>{T.TEMPLATES[prevTid].name} — preview</div>
              <div style={{fontSize:11,color:"var(--ink-mute)"}}>Subject: {tSubject[prevTid] || T.TEMPLATES[prevTid].subject} · To: {pEmail || "(none)"}{sEmail && T.TEMPLATES[prevTid].hasStudent ? `, ${sEmail}` : ""}</div>
            </div>
            <button onClick={()=>setPrevTid(null)} style={{background:"none",border:"none",fontSize:18,cursor:"pointer",color:"var(--ink-mute)"}}>✕</button>
          </div>
          <iframe title="Email preview" sandbox="" srcDoc={T.renderTemplate(prevTid, buildFields(prevTid))} style={{flex:"1 1 auto",border:0,height:"80vh",minHeight:0,width:"100%",background:"#f0f4f8"}}/>
        </ObModal>
      )}

      {showConfirm && (
        <ObModal onClose={()=>{ if(!sending) setShowConfirm(false); }}>
          <div style={{padding:"20px 24px",background:"linear-gradient(135deg,var(--brand),var(--brand-light))"}}>
            <div style={{color:"#fff",fontFamily:"var(--font-display)",fontSize:20,fontWeight:500}}>Confirm &amp; send</div>
            <div style={{color:"rgba(255,255,255,.75)",fontSize:12,marginTop:3}}>From {gmail.email || "the connected Gmail account"}</div>
          </div>
          <div style={{padding:"20px 24px",overflowY:"auto"}}>
            <div style={{...OB_LABEL}}>Recipient</div>
            <div style={{fontSize:14,color:"var(--ink)"}}><strong>{pName || "(no name)"}</strong> &lt;{pEmail}&gt;</div>
            {hasStudent && sName && <div style={{fontSize:13,color:"var(--ink-soft)"}}>Student: {sName}{sEmail ? ` <${sEmail}>` : ""}</div>}
            {cc && <div style={{fontSize:12,color:"var(--ink-mute)"}}>CC: {cc}</div>}
            <div style={{...OB_LABEL,marginTop:16}}>Emails to send ({selT.length})</div>
            {selT.map(tid=>(
              <div key={tid} style={{display:"flex",alignItems:"center",gap:10,padding:"5px 0"}}>
                <span style={{fontSize:18}}>{T.TEMPLATES[tid].icon}</span>
                <div>
                  <div style={{fontWeight:600,fontSize:13,color:"var(--ink)"}}>{T.TEMPLATES[tid].name}</div>
                  <div style={{fontSize:11,color:"var(--ink-mute)"}}>{tSubject[tid] || T.TEMPLATES[tid].subject}</div>
                </div>
              </div>
            ))}
            <div style={{display:"flex",gap:10,justifyContent:"flex-end",marginTop:20}}>
              <button onClick={()=>setShowConfirm(false)} disabled={sending} style={OB_BTN_SECONDARY}>Cancel</button>
              <button onClick={doSend} disabled={sending} style={{...OB_BTN_PRIMARY,opacity:sending?.65:1}}>{sending ? "Sending…" : "Confirm & send"}</button>
            </div>
          </div>
        </ObModal>
      )}
    </div>
  );
}
