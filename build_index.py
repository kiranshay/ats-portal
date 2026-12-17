# Builds index.html by composing: HTML shell + embed.js data + app.jsx React code
import os, re, base64
shell_head = r'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SAT Student Portal — Affordable Tutoring Solutions</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='18' fill='%231C2033'/%3E%3Ctext x='50' y='68' font-family='Georgia,serif' font-size='58' font-style='italic' font-weight='700' text-anchor='middle' fill='%23FAF7F2'%3EP%3C/text%3E%3C/svg%3E" />

<!-- Fonts: Fraunces (editorial display serif, variable) + IBM Plex Sans/Mono -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..900,0..100;1,9..144,300..900,0..100&family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,500&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">

<!-- Session 18C v31: crossorigin="anonymous" on EVERY CDN script. Without
     it, any error thrown through one of these (especially the Firebase
     SDK, whose async onSnapshot callbacks bypass React error boundaries)
     is reported to window.onerror as a detail-less "Script error." with
     no message or stack — exactly what the v30 trap showed. unpkg,
     cdnjs, and gstatic all send Access-Control-Allow-Origin:*, so adding
     crossorigin makes the browser expose the real message + stack. -->
<!-- Session 18C v34: PIN React to an exact version. "react@18" floats to
     the latest 18.x on unpkg; an unattended CDN bump is exactly what took
     the whole site down via Babel. Exact pins make the portal reproducible
     and immune to surprise upstream changes. -->
<script crossorigin="anonymous" src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
<script crossorigin="anonymous" src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<!-- Session 18C v32: PINNED to @babel/standalone 7.26.4. Previously this
     loaded the unversioned `latest`, which unpkg promoted to 8.0.0.
     Babel 8 flipped the @babel/preset-react default `runtime` from
     "classic" to "automatic", so JSX compiled to
       import { jsx } from "react/jsx-runtime"
     — a bare module specifier the browser can't resolve with no bundler
     / import map. The module failed to load and the whole portal went
     blank ("Failed to resolve module specifier react/jsx-runtime").
     Pinning to 7.x restores the classic runtime (React.createElement),
     and the registerPreset below forces classic explicitly regardless
     of version. -->
<script crossorigin="anonymous" src="https://unpkg.com/@babel/standalone@7.26.4/babel.min.js"></script>
<script crossorigin="anonymous" src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
<script crossorigin="anonymous" src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script crossorigin="anonymous" src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
<script crossorigin="anonymous" src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>
<script crossorigin="anonymous" src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
<script crossorigin="anonymous" src="https://www.gstatic.com/firebasejs/10.12.2/firebase-functions-compat.js"></script>
<script>
if(window['pdfjsLib']){window['pdfjsLib'].GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';}
// Session 18C v32: force the CLASSIC JSX runtime no matter which Babel
// version is loaded. Registers a react preset variant with
// runtime:"classic" (emits React.createElement, never a react/jsx-runtime
// import) and the babel module below uses data-presets="env,react-classic".
// This runs during parse, before @babel/standalone auto-transforms the
// text/babel script on DOMContentLoaded, so the preset is ready in time.
if(window.Babel && Babel.registerPreset && Babel.availablePresets && Babel.availablePresets['react']){
  Babel.registerPreset('react-classic', {
    presets: [[Babel.availablePresets['react'], { runtime: 'classic' }]]
  });
}
// Initialize Firebase
window.firebaseConfig = {
  apiKey: "AIzaSyAr4Gbc3nCV6zbJKSg1_xWUqsMVqFnhmjg",
  authDomain: "psm-generator.firebaseapp.com",
  projectId: "psm-generator",
  storageBucket: "psm-generator.firebasestorage.app",
  messagingSenderId: "456789704122",
  appId: "1:456789704122:web:b08189d7f6472c6206b183"
};
firebase.initializeApp(window.firebaseConfig);
window.db = firebase.firestore();
window.auth = firebase.auth();
// Keep tutors signed in across tabs / reloads until explicit sign-out.
window.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});
</script>
<style>
  /* =========================================================
     PSM GENERATOR — Editorial design system
     Fraunces (display serif) + IBM Plex Sans (UI) + Plex Mono
     Palette: warm paper, deep ink, ATS-blue accent, sienna highlight
     ========================================================= */
  :root{
    /* Surfaces — warm paper, cool ink (editorial house style) */
    --paper: #FAF7F2;          /* warm off-white background */
    --paper-alt: #F3EEE4;      /* aged-paper surface for panels */
    --card: #FFFFFF;           /* card / input surface */

    /* Ink — cooled toward ATS navy family */
    --ink: #0F1A2E;            /* primary text, deep navy-black */
    --ink-soft: #2E3A57;       /* secondary text */
    --ink-mute: #66708A;       /* tertiary / captions */
    --rule: rgba(15,26,46,.12);/* border / hairline rules */
    --rule-strong: rgba(15,26,46,.22);

    /* ATS brand navies — sampled from the official logo */
    --brand: #004A79;          /* ATS primary navy */
    --brand-dark: #003258;     /* ATS deep navy / hover */
    --brand-light: #0066A6;    /* ATS lighter accent */
    --brand-soft: #E1ECF4;     /* brand-tinted surface */
    --accent: #9A5B1F;         /* burnt sienna editorial counterpoint */
    --accent-soft: #F5E9DA;

    /* Semantic */
    --ok: #2D6A4F;
    --warn: #B8860B;
    --danger: #8C2E2E;

    /* Typography */
    --font-display: 'Fraunces', 'Source Serif 4', Georgia, serif;
    --font-body: 'IBM Plex Sans', system-ui, -apple-system, sans-serif;
    --font-mono: 'IBM Plex Mono', 'SF Mono', Menlo, monospace;

    /* Elevation — restrained, editorial */
    --shadow-sm: 0 1px 2px rgba(28,32,51,.06), 0 0 0 1px rgba(28,32,51,.04);
    --shadow-md: 0 4px 14px -6px rgba(28,32,51,.14), 0 0 0 1px rgba(28,32,51,.05);
    --shadow-lg: 0 20px 40px -20px rgba(28,32,51,.22), 0 0 0 1px rgba(28,32,51,.06);
  }

  *{box-sizing:border-box;}
  html,body,#root{margin:0;padding:0;height:100%;}

  body{
    font-family: var(--font-body);
    font-feature-settings: "ss01","ss02","cv11";
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    background: var(--paper);
    color: var(--ink);
    /* Subtle paper grain */
    background-image:
      radial-gradient(circle at 20% 10%, rgba(47,107,154,.04), transparent 40%),
      radial-gradient(circle at 80% 60%, rgba(154,91,31,.035), transparent 45%);
  }

  /* Typographic defaults — Fraunces display with optical sizing */
  h1,h2,h3,h4,.display{
    font-family: var(--font-display);
    font-optical-sizing: auto;
    font-variation-settings: "opsz" 96, "SOFT" 30;
    letter-spacing: -0.015em;
    color: var(--ink);
  }

  /* Selection — brand-tinted, no blue OS default */
  ::selection{ background: var(--brand); color: var(--paper); }

  /* Scrollbars — thin, paper-toned */
  *::-webkit-scrollbar{ width:10px; height:10px; }
  *::-webkit-scrollbar-track{ background: transparent; }
  *::-webkit-scrollbar-thumb{
    background: rgba(28,32,51,.16);
    border-radius: 10px;
    border: 2px solid var(--paper);
  }
  *::-webkit-scrollbar-thumb:hover{ background: rgba(28,32,51,.28); }

  /* Focus ring — sienna, editorial not electric */
  *:focus-visible{
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 3px;
  }

  /* Button polish — inherits whatever inline styles set, adds transitions */
  button{ font-family: var(--font-body); transition: transform .12s ease, box-shadow .2s ease, background .2s ease, color .2s ease, border-color .2s ease; }
  button:not(:disabled):hover{ transform: translateY(-1px); }
  button:not(:disabled):active{ transform: translateY(0); }
  input,select,textarea{ font-family: var(--font-body); color: var(--ink); }
  input::placeholder,textarea::placeholder{ color: var(--ink-mute); font-style: italic; }
  input:focus,select:focus,textarea:focus{ outline: 2px solid var(--brand); outline-offset: 1px; border-color: var(--brand) !important; }
  input[type="checkbox"]{ accent-color: var(--brand); cursor: pointer; }

  /* Select — thin ink arrow, paper surface */
  select{
    appearance: none; -webkit-appearance: none;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='7' viewBox='0 0 10 7'><path d='M1 1l4 4 4-4' stroke='%230F1A2E' stroke-width='1.5' fill='none' stroke-linecap='round'/></svg>");
    background-repeat: no-repeat;
    background-position: right 10px center;
    padding-right: 28px !important;
  }

  /* Number inputs — no spinners on specific inputs, cleaner look */
  input[type="number"]{ font-variant-numeric: tabular-nums; }

  /* Labels on click rows in the WellEd/Vocab pickers get a hover lift */
  label:hover input[type="checkbox"]{ transform: scale(1.05); }

  /* Loading pulse */
  .pl{ animation: pl 1.2s ease-in-out infinite; }
  @keyframes pl{ 0%,100%{opacity:.35;} 50%{opacity:1;} }

  /* App reveal on mount */
  #root > div{ animation: rise .6s cubic-bezier(.2,.7,.2,1) both; }
  @keyframes rise{ from{ opacity:0; transform: translateY(6px); } to{ opacity:1; transform:none; } }

  /* Editorial header — overrides the old blue gradient bar via data-attr */
  [data-psm-header]{
    background: var(--paper) !important;
    color: var(--ink) !important;
    border-bottom: 1px solid var(--rule) !important;
    height: auto !important;
    padding: 24px 36px 22px !important;
    position: relative;
  }
  [data-psm-header]::after{
    content: "";
    position: absolute; left: 36px; right: 36px; bottom: -1px; height: 2px;
    background: linear-gradient(90deg, var(--brand) 0, var(--brand) 72px, transparent 72px);
  }
  [data-psm-logo]{
    width: 52px; height: 52px;
    border-radius: 12px;
    object-fit: cover;
    box-shadow: 0 1px 0 rgba(255,255,255,.6) inset, 0 0 0 1px var(--rule-strong), 0 6px 16px -8px rgba(0,74,121,.45);
    flex-shrink: 0;
  }
  [data-psm-header] [data-psm-title]{
    font-family: var(--font-display) !important;
    font-variation-settings: "opsz" 144, "SOFT" 20 !important;
    font-weight: 600 !important;
    font-size: 26px !important;
    letter-spacing: -0.02em !important;
    color: var(--ink) !important;
    line-height: 1.1 !important;
  }
  [data-psm-header] [data-psm-title] em{
    font-style: italic; color: var(--brand); font-weight: 500;
  }
  [data-psm-header] [data-psm-eyebrow]{
    font-family: var(--font-body) !important;
    font-size: 10px !important;
    font-weight: 600 !important;
    letter-spacing: 0.18em !important;
    text-transform: uppercase !important;
    color: var(--ink-mute) !important;
    opacity: 1 !important;
    margin-bottom: 6px;
  }
  [data-psm-header] [data-psm-actions]{
    color: var(--ink-soft) !important;
    gap: 8px !important;
  }
  [data-psm-header] [data-psm-actions] button,
  [data-psm-header] [data-psm-actions] label,
  [data-psm-header] [data-psm-actions] a{
    background: transparent !important;
    color: var(--ink-soft) !important;
    border: 1px solid var(--rule) !important;
    border-radius: 999px !important;
    padding: 6px 12px !important;
    font-size: 11px !important;
    font-weight: 500 !important;
    letter-spacing: 0.02em !important;
  }
  [data-psm-header] [data-psm-actions] button:hover,
  [data-psm-header] [data-psm-actions] label:hover,
  [data-psm-header] [data-psm-actions] a:hover{
    border-color: var(--ink) !important;
    color: var(--ink) !important;
    background: var(--paper-alt) !important;
  }
  [data-psm-header] [data-psm-exam] button[data-active="true"]{
    background: var(--brand) !important;
    color: var(--paper) !important;
    border-color: var(--brand) !important;
    box-shadow: 0 2px 8px -4px rgba(0,74,121,.6);
  }

  /* Editorial tab bar */
  [data-psm-tabs]{
    background: var(--paper) !important;
    border-bottom: 1px solid var(--rule) !important;
    padding: 0 36px !important;
    gap: 28px !important;
  }
  [data-psm-tabs] button{
    font-family: var(--font-display) !important;
    font-variation-settings: "opsz" 48 !important;
    font-size: 17px !important;
    font-weight: 500 !important;
    letter-spacing: -0.01em !important;
    padding: 18px 2px !important;
    color: var(--ink-mute) !important;
    border-bottom: 2px solid transparent !important;
    position: relative;
  }
  [data-psm-tabs] button:hover{ color: var(--ink) !important; }
  [data-psm-tabs] button[data-active="true"]{
    color: var(--ink) !important;
    border-bottom-color: var(--ink) !important;
    font-weight: 600 !important;
  }
  [data-psm-tabs] button[data-active="true"]::after{
    content:"";
    position:absolute; left:50%; bottom:-2px; width:6px; height:6px;
    transform: translate(-50%, 50%) rotate(45deg);
    background: var(--accent);
  }
  [data-psm-tabs] button span:first-child{ display:none !important; }  /* hide emoji icons */

  /* Body canvas */
  [data-psm-body]{
    background: var(--paper) !important;
    padding: 32px 36px !important;
  }

  /* Cloud / count chips in header */
  [data-psm-chip]{
    font-family: var(--font-mono) !important;
    font-size: 10px !important;
    letter-spacing: 0.04em !important;
    font-weight: 500 !important;
  }

  /* Signed-in user chip — override the global pill-button styling for the
     inline sign-out icon so it sits cleanly inside the chip container. */
  [data-psm-header] [data-psm-actions] [data-psm-user]{
    padding: 4px 4px 4px 12px !important;
  }
  [data-psm-header] [data-psm-actions] [data-psm-user] button{
    background: transparent !important;
    border: none !important;
    padding: 4px 6px 4px 2px !important;
    color: var(--ink-mute) !important;
    border-radius: 999px !important;
  }
  [data-psm-header] [data-psm-actions] [data-psm-user] button:hover{
    color: var(--danger) !important;
    background: transparent !important;
  }
  [data-psm-header] [data-psm-actions] [data-psm-user]:hover{
    border-color: var(--ink) !important;
  }

  /* Student portal responsive rules (Phase 2 Session 3). Scoped under
     [data-portal="student"] so no tutor-app selectors are affected. */
  @media (max-width: 768px){
    [data-portal="student"]{
      padding: 20px 16px 60px !important;
    }
    [data-portal="student"] table{
      font-size: 11px !important;
    }
    [data-portal="student"] table th,
    [data-portal="student"] table td{
      padding: 8px 6px !important;
    }
  }
  @media (max-width: 480px){
    [data-portal="student"]{
      padding: 16px 12px 48px !important;
    }
  }
</style>
</head>
<body>
<div id="root"></div>
<!-- Session 18C v30: pre-React error trap. The main app is an in-browser
     Babel module (<script type="text/babel" data-type="module">). If that
     module throws at COMPILE time (syntax error) or at top-level EVAL time
     (before ReactDOM.render runs), React never mounts and the React-level
     RootErrorBoundary can't help — the page is just blank white. This
     plain script installs window 'error' + 'unhandledrejection' listeners
     BEFORE the babel module, and paints the actual error into #root so a
     blank screen becomes a readable, screenshot-able diagnostic. A normal
     successful mount clears #root and replaces this, so it only ever shows
     when something genuinely broke before React took over. -->
<script>
(function(){
  var shown = false;
  function paint(label, msg, stack){
    if(shown) return; shown = true;
    var root = document.getElementById('root');
    if(!root) return;
    // If React already mounted something, don't clobber it.
    if(root.children && root.children.length > 0) return;
    root.innerHTML =
      '<div style="min-height:100vh;background:#FAF7F2;display:flex;align-items:flex-start;justify-content:center;padding:40px 20px;box-sizing:border-box;font-family:monospace">'
      + '<div style="background:#fff;border:1px solid rgba(140,46,46,.4);border-radius:8px;padding:24px;max-width:680px;width:100%">'
      + '<div style="font-size:10px;font-weight:700;letter-spacing:1.4px;color:#8C2E2E;text-transform:uppercase;margin-bottom:8px">Portal failed to load ('+label+')</div>'
      + '<div style="font-family:Georgia,serif;font-size:20px;color:#0F1A2E;margin-bottom:14px">The app could not start.</div>'
      + '<div style="font-size:13px;color:#66708A;line-height:1.6;margin-bottom:14px">Send this to your tutor / support@affordabletutoringsolutions.org. Then try Reload.</div>'
      + '<div style="font-size:11px;color:#7A2020;background:#FAF7F2;padding:12px;border-radius:4px;border:1px solid rgba(140,46,46,.25);white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto">'
      + String(msg||'Unknown error') + (stack ? '\n\n' + String(stack).split('\n').slice(0,10).join('\n') : '')
      + '</div>'
      + '<button onclick="location.reload()" style="margin-top:14px;background:#0F1A2E;color:#FAF7F2;border:none;padding:10px 20px;border-radius:4px;font-size:11px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;cursor:pointer">Reload portal</button>'
      + '</div></div>';
  }
  window.addEventListener('error', function(e){
    // Resource load errors (img/script 404) have no e.error; still useful.
    var msg = (e && e.message) || (e && e.error && e.error.message) || 'Script error';
    var stack = (e && e.error && e.error.stack) || ((e && e.filename) ? (e.filename + ':' + e.lineno + ':' + e.colno) : '');
    paint('runtime', msg, stack);
  }, true);
  window.addEventListener('unhandledrejection', function(e){
    var r = e && e.reason;
    paint('promise', (r && r.message) || String(r), (r && r.stack) || '');
  });
  // Safety net: if nothing has rendered after 25s, surface a timeout notice
  // (covers a hung babel compile / stuck top-level await).
  setTimeout(function(){
    var root = document.getElementById('root');
    if(root && (!root.children || root.children.length === 0)){
      paint('timeout', 'The app did not finish loading within 25 seconds. This usually means the in-browser compiler stalled or a top-level error was swallowed. Check the browser console for details.', '');
    }
  }, 25000);
})();
</script>
<script type="text/babel" data-type="module" data-presets="env,react-classic">
const { useState, useEffect, useMemo, useRef } = React;
'''

embed = open('embed.js',encoding='utf-8').read()

# Inline the pure diagnostic-parser module. The file is valid ESM on disk
# (tests import it via `node --test`), but the browser bundle is a plain
# <script type="text/babel"> with no module system. We strip the ESM-only
# `export { ... }` block (marked by /* @module-only-start */ ... end */)
# before concatenating so the browser script stays plain-script-compatible.
diagnostic = open('lib/diagnostic.mjs',encoding='utf-8').read()
diagnostic = re.sub(
    r'/\*\s*@module-only-start\s*\*/.*?/\*\s*@module-only-end\s*\*/',
    '',
    diagnostic,
    flags=re.DOTALL,
)

app = open('app.jsx',encoding='utf-8').read()

# Session 19: tutor hub + onboarding center live in hub.jsx (same script
# scope as app.jsx). The onboarding email templates are the SAME file the
# Cloud Function renders from, inlined so previews match sent mail exactly.
hub = open('hub.jsx',encoding='utf-8').read()
email_templates = open('functions/email_templates.js',encoding='utf-8').read()

# Embed ATS logo as base64 so PDF export has no network dependency.
logo_b64 = base64.b64encode(open('ats_logo.png','rb').read()).decode('ascii')
logo_js = f'window.ATS_LOGO_PNG = "data:image/png;base64,{logo_b64}";\n'

shell_tail = r'''
// Session 18C v31: same-context try/catch around the mount. This runs
// INSIDE the Babel module, so a synchronous throw here (or anywhere the
// module reached before this point) is fully visible — message + stack,
// not the cross-origin "Script error." mask. We re-paint the real error
// into #root via the same trap UI. Async throws (onSnapshot etc.) still
// go through window.onerror, now unmasked by the crossorigin attrs.
try {
  ReactDOM.createRoot(document.getElementById("root")).render(<RootErrorBoundary><App /></RootErrorBoundary>);
} catch (e) {
  try {
    var root = document.getElementById("root");
    if (root && (!root.children || root.children.length === 0)) {
      root.innerHTML =
        '<div style="min-height:100vh;background:#FAF7F2;display:flex;align-items:flex-start;justify-content:center;padding:40px 20px;box-sizing:border-box;font-family:monospace">'
        + '<div style="background:#fff;border:1px solid rgba(140,46,46,.4);border-radius:8px;padding:24px;max-width:680px;width:100%">'
        + '<div style="font-size:10px;font-weight:700;letter-spacing:1.4px;color:#8C2E2E;text-transform:uppercase;margin-bottom:8px">Portal failed to load (mount)</div>'
        + '<div style="font-family:Georgia,serif;font-size:20px;color:#0F1A2E;margin-bottom:14px">The app could not start.</div>'
        + '<div style="font-size:13px;color:#66708A;line-height:1.6;margin-bottom:14px">Send this to support@affordabletutoringsolutions.org, then Reload.</div>'
        + '<div style="font-size:11px;color:#7A2020;background:#FAF7F2;padding:12px;border-radius:4px;border:1px solid rgba(140,46,46,.25);white-space:pre-wrap;word-break:break-word;max-height:300px;overflow:auto">'
        + String((e && e.message) || e) + (e && e.stack ? '\n\n' + String(e.stack).split('\n').slice(0,12).join('\n') : '')
        + '</div>'
        + '<button onclick="location.reload()" style="margin-top:14px;background:#0F1A2E;color:#FAF7F2;border:none;padding:10px 20px;border-radius:4px;font-size:11px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;cursor:pointer">Reload portal</button>'
        + '</div></div>';
    }
  } catch (e2) { /* last resort — nothing else we can do */ }
  throw e;
}
</script>
</body>
</html>
'''

full = shell_head + logo_js + embed + '\n' + diagnostic + '\n' + email_templates + '\n' + app + '\n' + hub + '\n' + shell_tail

# Session 18C v36: write the deployable artifacts into a dedicated `public/`
# directory and point Firebase Hosting at it. Previously hosting deployed
# the entire repo root ("public": "."), relying on a long ignore list. In
# practice that pushed thousands of stray files (e.g. a nested node_modules
# the ignore globs missed) — ~3,945 files — which made deploys slow and
# flaky and triggered a firebase-tools upload crash. With a dedicated
# folder, every deploy is exactly two files (index.html + the catalog),
# so it's fast and can't get stuck.
import shutil
os.makedirs('public', exist_ok=True)
with open('public/index.html','w',encoding='utf-8') as f:
    f.write(full)
shutil.copyfile('worksheets_catalog.json', 'public/worksheets_catalog.json')
# Keep a root copy too so existing tooling / the CI "up-to-date" check and
# any direct references still resolve. The deployed copy is public/.
with open('index.html','w',encoding='utf-8') as f:
    f.write(full)
print(f'public/index.html: {len(full)} bytes, {full.count(chr(10))+1} lines (+ public/worksheets_catalog.json)')
