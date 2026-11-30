/*
 * render.js — the Trip Planner dashboard renderer. Runs in Node (engine/build.js) AND in the browser
 * (Trip Studio live preview), so a trip renders identically everywhere.
 *   TripRender.render({ rawText, CFG, LANG, GAMES_DATA, assets:{gamesCss,gamesJs,calmCss,calmJs}, gate, tripName, shade }) -> HTML string
 * GENERATED once from the v1 builder; edit this file directly from now on.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TripRender = factory();
})(typeof self !== "undefined" ? self : this, function () {
"use strict";
function render(I) {
const RAW_TEXT = I.rawText;
const data = JSON.parse(RAW_TEXT);
const CFG = I.CFG, SP = CFG.storagePrefix, LANG = I.LANG, GAMES_DATA = I.GAMES_DATA;
const GAMES_CSS = I.assets.gamesCss, GAMES_JS = I.assets.gamesJs.replace(/__SP__/g, SP);
const CALM_CSS = I.assets.calmCss, CALM_JS = I.assets.calmJs.replace(/__SP__/g, SP);
const TRIP_NAME = I.tripName || CFG.slug;
const ASSET_BASE = I.assetBase || "";
const loadGate = () => I.gate || null;
/* Apply committed suggestion choices into the day-by-day plan (baked at build time). */
function applyChoices(d) {
  const ch = d.choices || {};
  const touched = new Set();
  const parseT = t => {
    const m = String(t || "").match(/(\d{1,2}):(\d{2})\s*([ap])/i);
    if (!m) return -1;
    let h = parseInt(m[1], 10) % 12; if (/p/i.test(m[3])) h += 12;
    return h * 60 + parseInt(m[2], 10);
  };
  (d.suggestions || []).forEach(s => {
    if (s.apply === false) return;
    const optId = ch[s.id];
    if (!optId || optId === "skip" || optId === "none") return;
    const opt = (s.options || []).find(o => o.id === optId);
    if (!opt) return;
    const day = (d.days || []).find(x => x.date === s.date);
    if (!day) return;
    const prefix = s.kind === "museum" ? "" : (/lunch/i.test(s.slot) ? "Lunch: " : (/dinner/i.test(s.slot) ? "Dinner: " : ""));
    const text = prefix + opt.label + (opt.desc ? " — " + opt.desc : "");
    const status = s.commitStatus || "book";
    const existing = day.items.find(i => i.time === s.time);
    if (existing) { existing.text = text; existing.status = status; }
    else { day.items.push({ time: s.time, text: text, status: status }); touched.add(day); }
  });
  touched.forEach(day => day.items.sort((a, b) => parseT(a.time) - parseT(b.time)));
}
applyChoices(data);

/* ----------------------------- shared helpers ----------------------------- */
const STATUS_LABEL = {
  booked: "Booked", to_book: "To book", walk_up: "Walk-in", later: "Later",
  optional: "Optional", open: "Open", payday: "Pay on day",
  upgrade: "Backup booked", dropped: "Dropped"
};
/* Settings the browser needs (no build-only fields). */
function clientCfg() {
  const o = {};
  Object.keys(CFG).forEach(k => { if (k.indexOf("__") !== 0) o[k] = CFG[k]; });
  o.games = GAMES_DATA;
  return o;
}
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TV = CFG.travelers, TA = TV[0], TB = TV[1] || null;
const REPO_NAME = CFG.github ? CFG.github.repo : "your-trip-repo";
const ACC_DOCX = CFG.theme.accent.replace("#", "").toUpperCase();
/* Recolor the Europe palette baked into the CSS to this trip's theme (identity for Europe). */
function applyTheme(html) {
  const rgb = h => { const c = I.shade(h, 0); const m = c.replace("#", "").match(/../g).map(x => parseInt(x, 16)); return m.join(","); };
  const T = CFG.theme;
  return html
    .split("#b11f4b").join(T.accent).split("#9a1a41").join(T.accentHover)
    .split("rgba(177,31,75,").join("rgba(" + rgb(T.accent) + ",")
    .split("#fd8ea1").join(T.accentDark).split("#fb7b91").join(T.accentDarkHover)
    .split("rgba(253,142,161,").join("rgba(" + rgb(T.accentDark) + ",")
    .split("#f7f4ef").join(T.background);
}
function packWhoOptions() {
  const o = [];
  if (TV.length > 1) o.push(`<option value="both">Everyone</option>`);
  CFG.groups.forEach(g => o.push(`<option value="${esc(g.id)}">👥 ${esc(g.name)} (each person)</option>`));
  TV.forEach(p => o.push(`<option value="${esc(p.id)}">${esc(p.name)} only</option>`));
  o.push(`<option value="shared">Shared by everyone (one)</option>`);
  CFG.groups.forEach(g => o.push(`<option value="shared:${esc(g.id)}">👥 ${esc(g.name)} shared (one)</option>`));
  return o.join("");
}
function spendCurOptions() {
  return CFG.currencies.map(c => c.code).concat([CFG.homeCurrency]).map(c => `<option>${esc(c)}</option>`).join("");
}
/* Spend log: "Paid by" (any person) and "Split" (everyone, or one group/person) when cost splitting is on. */
function splitSelectors() {
  const payers = TV.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.group && CFG.splitUnits === "groups" ? " (" + esc((CFG.groups.find(g => g.id === p.group) || {}).name || "") + ")" : ""}</option>`).join("");
  const units = CFG.splitUnits === "groups" ? CFG.groups.map(g => [g.id, "👥 " + g.name]).concat(TV.filter(p => !p.group).map(p => [p.id, p.name])) : TV.map(p => [p.id, p.name]);
  return `<div class="b-split"><span>Paid by</span><select id="lgPaidBy"><option value="">— not shared —</option>${payers}</select><span>for</span><select id="lgSplit"><option value="all">Everyone (equal per ${CFG.splitUnits === "groups" ? "group" : "person"})</option>${CFG.splitUnits === "groups" ? '<option value="perhead">Everyone (by headcount)</option>' : ""}${units.map(u => `<option value="${esc(u[0])}">${esc(u[1])} only</option>`).join("")}</select></div>`;
}
function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function countBy(arr, statuses) {
  return arr.filter(x => statuses.includes(x.status)).length;
}

/* ============================== HTML DASHBOARD ============================== */
function buildHtml() {
  const json = JSON.stringify(data);
  const rawText = RAW_TEXT;
  const gate = loadGate();
  const gateHead = `<meta name="robots" content="noindex,nofollow,noarchive">`;
  const gateStyle = `
#scoutGate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--cp-bg);}
#scoutGateForm{background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:16px;box-shadow:var(--cp-shadow);padding:32px 28px;max-width:360px;width:100%;text-align:center;}
#scoutGate .sg-emoji{font-size:2.4rem;margin-bottom:8px;}
#scoutGateForm h1{margin:0 0 6px;font-size:1.3rem;}
#scoutGateForm p{color:var(--cp-text-muted);font-size:.92rem;margin:0 0 18px;}
#scoutGateInput{width:100%;padding:12px 14px;font-size:1rem;border:1px solid var(--cp-border-strong);border-radius:10px;background:var(--cp-surface);color:var(--cp-text);margin-bottom:12px;}
#scoutGateInput:focus{outline:none;border-color:var(--cp-accent);box-shadow:0 0 0 3px var(--cp-accent-soft);}
#scoutGateForm button{width:100%;padding:12px 14px;font-size:1rem;font-weight:600;border:none;border-radius:10px;background:var(--cp-accent);color:var(--cp-accent-fg);cursor:pointer;}
#scoutGateForm button:hover{background:var(--cp-accent-hover);}
#scoutGateErr{color:var(--cp-danger);font-size:.85rem;margin-top:12px;min-height:1em;}`;
  const gateBody = gate ? `<div id="scoutGate" role="dialog" aria-label="Passcode required">
  <form id="scoutGateForm" autocomplete="off">
    <div class="sg-emoji">🔒</div>
    <h1>${data.meta.title}</h1>
    <p>This trip planner is private. Enter the passcode to continue.</p>
    <input type="password" id="scoutGateInput" placeholder="Passcode" autocomplete="off" autofocus>
    <button type="submit">Unlock</button>
    <div id="scoutGateErr"></div>
  </form>
</div>
<script>
(function(){
  var G={salt:"${gate.salt}",hash:"${gate.hash}"};
  var KEY="tripUnlock:"+G.hash;
  function sha(s){return crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ("0"+x.toString(16)).slice(-2)}).join("")});}
  function reveal(){var g=document.getElementById("scoutGate");if(g&&g.parentNode)g.parentNode.removeChild(g);document.documentElement.style.overflow="";}
  function init(){
    try{if(sessionStorage.getItem(KEY)==="1"||localStorage.getItem(KEY)==="1"){reveal();return;}}catch(e){}
    document.documentElement.style.overflow="hidden";
    var f=document.getElementById("scoutGateForm"),i=document.getElementById("scoutGateInput"),e=document.getElementById("scoutGateErr");
    f.addEventListener("submit",function(ev){ev.preventDefault();
      sha(G.salt+i.value).then(function(hx){
        if(hx===G.hash){try{sessionStorage.setItem(KEY,"1");localStorage.setItem(KEY,"1");}catch(e){}reveal();}
        else{e.textContent="Incorrect passcode — try again.";i.value="";i.focus();}
      });
    });
    i.focus();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
</script>
` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
${gateHead}
<title>${data.meta.title} — Trip Dashboard</title>
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#b11f4b">
<link rel="apple-touch-icon" href="${ASSET_BASE}apple-touch-icon.png">
<link rel="icon" type="image/png" href="${ASSET_BASE}icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${esc(CFG.appName)}">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<script>
  (() => {
    const param = new URLSearchParams(window.location.search).get("scoutTheme");
    let pref = "auto"; try { pref = localStorage.getItem("${SP}theme") || "auto"; } catch (e) {}
    const theme = param || (pref !== "auto" ? pref : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    document.documentElement.setAttribute("data-theme", theme);
  })();
</script>
<style>
:root{color-scheme:light;--cp-bg:#f7f4ef;--cp-bg-elevated:#fcfbf8;--cp-surface:#ffffff;--cp-surface-soft:#f5f5f5;--cp-border:#dedede;--cp-border-strong:#919191;--cp-text:#242424;--cp-text-muted:#5c5c5c;--cp-text-soft:#6f6f6f;--cp-accent:#b11f4b;--cp-accent-hover:#9a1a41;--cp-accent-soft:rgba(177,31,75,0.08);--cp-accent-fg:#ffffff;--cp-success:#16a34a;--cp-danger:#dc2626;--cp-warning:#f59e0b;--cp-link:#0078d4;--cp-shadow:0 18px 48px rgba(0,0,0,0.12);--cp-highlight:rgba(177,31,75,0.12);}
html[data-theme="dark"]{color-scheme:dark;--cp-bg:#3d3b3a;--cp-bg-elevated:#343231;--cp-surface:#292929;--cp-surface-soft:#2e2e2e;--cp-border:#474747;--cp-border-strong:#5f5f5f;--cp-text:#dedede;--cp-text-muted:#919191;--cp-text-soft:#b0b0b0;--cp-accent:#fd8ea1;--cp-accent-hover:#fb7b91;--cp-accent-soft:rgba(253,142,161,0.14);--cp-accent-fg:#1a1a1a;--cp-success:#4ade80;--cp-danger:#f87171;--cp-warning:#fbbf24;--cp-link:#4da6ff;--cp-shadow:0 18px 48px rgba(0,0,0,0.32);--cp-highlight:rgba(253,142,161,0.12);}
*{box-sizing:border-box;}
body{margin:0;background:var(--cp-bg);color:var(--cp-text);font-family:"Segoe UI",Aptos,Calibri,-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.45;}
.wrap{max-width:1880px;margin:0 auto;padding:20px clamp(14px,2vw,32px) 64px;}
@media(max-width:640px){.wrap{padding:14px 12px 56px;}html header.hero h1{font-size:1.35rem;margin:0;}html header.hero{padding:12px 14px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;}html header.hero .sub,html header.hero .meta,html header.hero .progressbars{display:none;}html header.hero{flex-wrap:nowrap;justify-content:space-between;} html header.hero h1{font-size:1.2rem;white-space:nowrap;} html header.hero .countdown{margin:0;font-size:.8rem;padding:5px 10px;white-space:nowrap;}}
header.hero{background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:16px;padding:22px 24px;box-shadow:0 0 2px rgba(0,0,0,0.12),0 1px 2px rgba(0,0,0,0.14);}
.hero h1{margin:0 0 4px;font-size:1.8rem;letter-spacing:-.5px;}
.hero .sub{color:var(--cp-text-muted);font-size:1.02rem;}
.hero .meta{margin-top:12px;display:flex;flex-wrap:wrap;gap:8px 18px;font-size:.9rem;color:var(--cp-text-soft);}
.hero .meta b{color:var(--cp-text);}
.countdown{margin-top:14px;display:inline-flex;align-items:center;gap:10px;background:var(--cp-accent-soft);color:var(--cp-accent);font-weight:600;padding:8px 14px;border-radius:10px;font-size:.95rem;}
.progressbars{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:16px;}
.pcard{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:10px;padding:10px 12px;}
.pcard .lbl{font-size:.78rem;color:var(--cp-text-muted);text-transform:uppercase;letter-spacing:.04em;}
.pcard .val{font-size:1.15rem;font-weight:700;margin:2px 0 6px;}
.bar{height:6px;background:var(--cp-surface-soft);border-radius:99px;overflow:hidden;}
.bar>i{display:block;height:100%;background:var(--cp-accent);border-radius:99px;}
nav.tabs{position:sticky;top:0;z-index:20;display:flex;gap:4px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:18px 0;padding:6px;background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.06);}
nav.tabs::-webkit-scrollbar{display:none;}
nav.tabs button{flex:0 0 auto;white-space:nowrap;border:0;background:transparent;color:var(--cp-text-muted);font:inherit;font-weight:600;padding:8px 13px;border-radius:8px;cursor:pointer;}
nav.tabs button.active{background:var(--cp-accent);color:var(--cp-accent-fg);}
nav.tabs .nav-more{margin-left:auto;border:1px solid var(--cp-border);}
.more-menu{position:fixed;z-index:60;min-width:210px;background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;box-shadow:var(--cp-shadow);padding:6px;display:flex;flex-direction:column;}
.more-menu[hidden]{display:none;}
.more-menu button{font:inherit;font-size:.95rem;font-weight:600;text-align:left;border:0;background:transparent;color:var(--cp-text);padding:10px 12px;border-radius:8px;cursor:pointer;}
.more-menu button:hover{background:var(--cp-surface-soft);} .more-menu button.active{background:var(--cp-accent-soft);color:var(--cp-accent);}
@media(max-width:640px){nav.tabs{margin:10px -12px 12px;border-radius:0;border-left:0;border-right:0;padding:5px 8px;} nav.tabs button{padding:7px 10px;font-size:.88rem;}}
section.panel{display:none;}
section.panel.active{display:block;animation:fade .2s ease;}
@keyframes fade{from{opacity:0;transform:translateY(4px);}to{opacity:1;transform:none;}}
h2.sec{font-size:1.15rem;margin:6px 0 12px;}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;}
.card{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:14px;box-shadow:0 0 2px rgba(0,0,0,0.10);}
.card h3{margin:0 0 2px;font-size:1.05rem;}
.card .role{color:var(--cp-accent);font-size:.82rem;font-weight:600;}
.card .dates{color:var(--cp-text-muted);font-size:.85rem;margin:4px 0;}
.card .blurb{font-size:.86rem;color:var(--cp-text-soft);}
.fx-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:.8rem;color:var(--cp-text-muted);margin:-4px 0 12px;}.fx-dot{width:9px;height:9px;border-radius:50%;background:#9a9a9a;display:inline-block;}.fx-dot.live{background:#2e9d5b;box-shadow:0 0 0 3px rgba(46,157,91,.18);} .fx-dot.cache{background:#d29a22;} .fx-dot.off{background:#c0473b;}.fx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;}.fx-card{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:14px 16px;}.fx-card .fx-cur{font-weight:700;font-size:.85rem;color:var(--cp-text-muted);letter-spacing:.04em;}.fx-card .fx-big{font-size:1.7rem;font-weight:800;margin:4px 0 2px;font-variant-numeric:tabular-nums;}.fx-card .fx-inv{font-size:.82rem;color:var(--cp-text-muted);font-variant-numeric:tabular-nums;}.fx-card .fx-tip{font-size:.8rem;margin-top:8px;padding-top:8px;border-top:1px dashed var(--cp-border);}.fx-cheat{margin-top:12px;} .fx-cheat td,.fx-cheat th{text-align:right;font-variant-numeric:tabular-nums;} .fx-cheat td:first-child,.fx-cheat th:first-child{text-align:left;}.fx-calc{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:16px;display:grid;gap:12px;max-width:640px;}.fx-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}.fx-calc input,.fx-calc select{font:inherit;font-size:1.15rem;padding:10px 12px;border-radius:10px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;}.fx-calc input{flex:1 1 160px;min-width:0;font-variant-numeric:tabular-nums;}.fx-swap{font:inherit;font-size:1.1rem;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:inherit;border-radius:10px;padding:8px 12px;cursor:pointer;}.fx-out{font-size:1.9rem;font-weight:800;font-variant-numeric:tabular-nums;}.fx-all{font-size:.88rem;color:var(--cp-text-muted);font-variant-numeric:tabular-nums;}.fx-chips{display:flex;gap:6px;flex-wrap:wrap;} .fx-chips button{font:inherit;font-size:.8rem;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:inherit;border-radius:99px;padding:4px 10px;cursor:pointer;}
.pill{display:inline-block;font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:99px;letter-spacing:.02em;}
.pill.booked{background:rgba(22,163,74,.14);color:var(--cp-success);}
.pill.to_book{background:rgba(245,158,11,.16);color:var(--cp-warning);}
.pill.walk_up{background:var(--cp-surface-soft);color:var(--cp-text-muted);}
.pill.later{background:var(--cp-surface-soft);color:var(--cp-text-muted);}
.pill.optional{background:var(--cp-accent-soft);color:var(--cp-accent);}
.pill.open{background:rgba(245,158,11,.16);color:var(--cp-warning);}
.pill.payday{background:rgba(13,148,136,.16);color:#0d9488;}
.pill.upgrade{background:rgba(13,148,136,.16);color:#0d9488;}
.pill.dropped{background:var(--cp-surface-soft);color:var(--cp-text-muted);text-decoration:line-through;}
.mc{display:inline-block;font-size:.72rem;font-weight:700;padding:2px 8px;border-radius:6px;margin:3px 4px 0 0;line-height:1.35;}
.mc.fee{background:rgba(220,38,38,.12);color:#b91c1c;border:1px solid rgba(220,38,38,.3);}
.mc.prepaid{background:rgba(234,88,12,.12);color:#c2410c;border:1px solid rgba(234,88,12,.3);}
.mc.unknown{background:rgba(245,158,11,.14);color:#a16207;border:1px dashed rgba(245,158,11,.55);}
.mc-row{display:grid;grid-template-columns:62px 1fr auto;gap:10px;align-items:start;padding:9px 12px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);margin-bottom:6px;cursor:pointer;}
.mc-row .mcd{font-weight:700;font-size:.82rem;color:var(--cp-text-muted);}
.mc-row .mcn{font-size:.86rem;} .mc-row .mcn small{display:block;color:var(--cp-text-muted);font-size:.78rem;margin-top:2px;}
.mc-intro{font-size:.84rem;color:var(--cp-text-muted);margin:-4px 0 10px;}
.train-options{margin-top:8px;color:var(--cp-text-muted);font-size:.82rem;line-height:1.35;}
.train-options b{color:var(--cp-text);}
.train-options div{margin-top:3px;}
table{width:100%;border-collapse:collapse;font-size:.88rem;background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;overflow:hidden;}
th,td{text-align:left;padding:9px 11px;border-bottom:1px solid var(--cp-border);vertical-align:top;}
th{background:var(--cp-surface-soft);font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;color:var(--cp-text-muted);}
tr:last-child td{border-bottom:0;}
.day{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:12px 14px;margin-bottom:10px;}
.day.travel{border-left:4px solid var(--cp-accent);}
.day .dhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;}
.day .dcity{font-weight:700;}
.day .ddate{color:var(--cp-text-muted);font-size:.85rem;}
.day ul{margin:8px 0 0;padding-left:18px;}
.day li{margin:3px 0;font-size:.88rem;}
.day li.star{color:var(--cp-accent);font-weight:600;list-style:none;margin-left:-14px;}
.wk{font-size:.8rem;font-weight:700;color:var(--cp-text-muted);text-transform:uppercase;letter-spacing:.06em;margin:16px 0 8px;}
.decision{background:var(--cp-surface);border:1px solid var(--cp-border);border-left:4px solid var(--cp-warning);border-radius:10px;padding:12px 14px;margin-bottom:10px;}
.decision b{display:block;margin-bottom:2px;}
.decision .opts{font-size:.88rem;color:var(--cp-text-soft);}
.filterbar{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;}
.filterbar button{border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text-muted);font:inherit;font-size:.82rem;padding:5px 11px;border-radius:99px;cursor:pointer;}
.filterbar button.active{border-color:var(--cp-accent);color:var(--cp-accent);background:var(--cp-accent-soft);}
.foot{margin-top:22px;text-align:center;color:var(--cp-text-soft);font-size:.8rem;}
.tier{font-size:.72rem;font-weight:700;color:var(--cp-text-muted);}
input.bnum{width:84px;font:inherit;font-size:.85rem;padding:4px 6px;border:1px solid var(--cp-border);border-radius:6px;background:var(--cp-bg-elevated);color:var(--cp-text);text-align:right;-moz-appearance:textfield;}
input.bnum::-webkit-outer-spin-button,input.bnum::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
input.bnum:focus{outline:none;border-color:var(--cp-accent);box-shadow:0 0 0 2px var(--cp-accent-soft);}
td.rt{text-align:right;white-space:nowrap;}
td.rt .cur{color:var(--cp-text-muted);font-size:.76rem;margin-left:3px;}
td.nowrap{white-space:nowrap;color:var(--cp-text-muted);}
th.sortable{cursor:pointer;user-select:none;white-space:nowrap;}
th.sortable:hover{color:var(--cp-accent);}
.budget-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;}
.btn-mini{border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);font:inherit;font-size:.8rem;font-weight:600;padding:6px 12px;border-radius:8px;cursor:pointer;}
.btn-mini:hover{border-color:var(--cp-accent);color:var(--cp-accent);}
.btn-mini.alt{color:var(--cp-danger);}
.btn-mini.alt:hover{border-color:var(--cp-danger);color:var(--cp-danger);}
.budget-toolbar .dirty{font-size:.78rem;color:var(--cp-text-muted);}
.budget-toolbar .dirty.on{color:var(--cp-warning);font-weight:600;}
.budget-toolbar .hint{font-size:.76rem;color:var(--cp-text-soft);margin-left:auto;}
.btoast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);background:var(--cp-accent);color:var(--cp-accent-fg);padding:10px 18px;border-radius:10px;font-size:.85rem;font-weight:600;box-shadow:var(--cp-shadow);opacity:0;pointer-events:none;transition:.25s ease;z-index:50;}
.btoast.show{opacity:1;transform:translateX(-50%) translateY(0);}
.b-fx{font-size:.8rem;color:var(--cp-text-muted);margin:8px 0 0;}
.bs{font-size:.76rem;font-weight:700;border-radius:6px;padding:2px 6px;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);}
select.bstat{font:inherit;font-size:.76rem;font-weight:600;padding:3px 4px;cursor:pointer;max-width:140px;}
.bs.paid{background:rgba(22,163,74,.12);color:var(--cp-success);border-color:rgba(22,163,74,.3);}
.bs.partial,.bs.property{background:rgba(13,148,136,.12);color:#0d9488;border-color:rgba(13,148,136,.3);}
.bs.atmeal,.bs.payday{background:rgba(245,158,11,.12);color:#a16207;border-color:rgba(245,158,11,.35);}
.bs.todo{background:rgba(220,38,38,.10);color:#b91c1c;border-color:rgba(220,38,38,.3);}
.bs.planned{background:var(--cp-surface-soft);color:var(--cp-text-muted);}
.bu-day{display:grid;grid-template-columns:96px 1fr;gap:10px;padding:8px 10px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);margin-bottom:6px;}
.b-grid{align-items:stretch;}
.b-upcol{display:flex;flex-direction:column;min-height:0;}
#bUpcoming{flex:1 1 auto;height:0;min-height:260px;overflow-y:auto;padding-right:4px;border-bottom:1px solid var(--cp-border);scrollbar-width:thin;}
@media(max-width:760px){#bUpcoming{height:auto;max-height:380px;}}
.bu-d{font-weight:700;font-size:.84rem;} .bu-d span{display:block;font-weight:600;color:var(--cp-accent);font-size:.8rem;margin-top:2px;}
.bu-list{display:flex;flex-direction:column;gap:3px;font-size:.82rem;}
.b-attn{margin:0;padding-left:18px;font-size:.85rem;} .b-attn li{margin:4px 0;}
.b-log{display:grid;grid-template-columns:110px 80px 1fr;gap:6px;}
.b-log input,.b-log select{font:inherit;font-size:.88rem;padding:7px 9px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;min-width:0;}
.b-log #lgLabel{grid-column:3;} .b-log #lgBucket{grid-column:1 / span 2;} .b-log #lgDate{grid-column:3;} .b-log #lgAdd{grid-column:1 / -1;padding:9px;}
.b-spends{display:flex;flex-direction:column;gap:4px;max-height:220px;overflow:auto;}
.who-chip{display:inline-block;font-size:.68rem;font-weight:700;padding:1px 7px;margin-right:6px;border-radius:999px;background:var(--cp-accent-soft);color:var(--cp-accent);vertical-align:1px;white-space:nowrap;}
.ev.not-me{opacity:.45;} .ev.not-me:hover{opacity:.8;}
.me-pick{display:inline-flex;align-items:center;gap:6px;font-size:.82rem;color:var(--cp-text-muted);} .me-pick select{font:inherit;font-size:.82rem;padding:3px 6px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-surface);color:var(--cp-text);}
.hc-rooms{display:flex;flex-direction:column;gap:3px;margin:6px 0;font-size:.82rem;} .hc-rooms span{color:var(--cp-text-muted);}
.b-split{grid-column:1 / -1;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:.82rem;color:var(--cp-text-muted);} .b-split select{flex:1 1 140px;}
.b-tbl{width:100%;border-collapse:collapse;font-size:.86rem;} .b-tbl th,.b-tbl td{padding:5px 8px;border-bottom:1px solid var(--cp-border);text-align:left;}
.b-settle{margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:.9rem;}
.b-sp{display:grid;grid-template-columns:52px 1fr auto auto;gap:8px;align-items:center;font-size:.82rem;padding:5px 8px;border:1px solid var(--cp-border);border-radius:8px;background:var(--cp-surface);}
.b-del{border:0;background:none;color:var(--cp-text-muted);cursor:pointer;font-size:.85rem;}
.b-sub{font-size:.74rem;color:var(--cp-text-muted);}
.b-spent{font-weight:600;}
.b-usd{color:var(--cp-text-muted);font-variant-numeric:tabular-nums;}
tr.b-need td{background:rgba(245,158,11,.07);}
.b-mark{font-size:.72rem;padding:4px 8px;white-space:nowrap;}
.dn-h{font-size:1.02rem;margin:18px 0 8px;display:flex;align-items:baseline;gap:8px;}
.dn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:12px;}
@media(max-width:640px){.dn-grid{grid-template-columns:1fr;}}
.dn-card{background:var(--cp-surface);border:1px solid var(--cp-border);border-left:5px solid var(--cp-border-strong);border-radius:14px;padding:12px 14px;}
.dn-card.bk{border-left-color:var(--cp-success);} .dn-card.tb{border-left-color:var(--cp-link);} .dn-card.tj{border-left-color:var(--cp-warning);} .dn-card.tj.tried{border-left-color:var(--cp-success);}
.dn-card .tc-route{font-size:1.08rem;}
.dn-why{font-size:.86rem;color:var(--cp-text-soft);margin-top:6px;line-height:1.45;} .dn-why a{color:var(--cp-link);}
.dn-bk{font-size:.8rem;color:var(--cp-text-muted);margin-top:6px;}
.dn-tj-top{display:flex;justify-content:space-between;align-items:center;gap:8px;}
.dn-tried{display:flex;align-items:center;gap:6px;font-size:.84rem;font-weight:700;cursor:pointer;} .dn-tried input{width:20px;height:20px;accent-color:var(--cp-success);}
.dn-card.tried .dn-tried span{color:var(--cp-success);}
.dn-rate{margin-top:8px;display:flex;gap:2px;} .dn-star{font-size:1.35rem;line-height:1;border:0;background:none;color:var(--cp-border-strong);cursor:pointer;padding:0 2px;} .dn-star.on{color:#f59e0b;}
.dn-note{width:100%;margin-top:6px;font:inherit;font-size:.86rem;padding:7px 9px;border-radius:8px;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:var(--cp-text);}
.b-scroll{overflow-x:auto;}
.pc-stats{display:grid;grid-template-columns:repeat(3,minmax(150px,220px)) 1fr;gap:10px;margin:4px 0 10px;}
.pc-stat{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:10px 12px;font-size:.92rem;}
.pc-stat span{color:var(--cp-text-muted);font-size:.8rem;margin-left:4px;} .pc-note{font-size:.78rem;color:var(--cp-text-muted);margin-top:4px;}
.pk-bar{height:6px;border-radius:6px;background:var(--cp-surface-soft);margin-top:6px;overflow:hidden;} .pk-bar i{display:block;height:100%;background:var(--cp-success);transition:width .3s;}
.pc-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;} .pc-act{border-color:var(--cp-accent);color:var(--cp-accent);}
.pk-buybox{background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.45);border-radius:12px;padding:8px 12px;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.88rem;}
.pc-chip{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:99px;padding:3px 4px 3px 10px;} .pc-chip button{border:0;background:var(--cp-success);color:#fff;border-radius:99px;width:22px;height:22px;cursor:pointer;margin-left:4px;}
.pc-wrap{columns:3 440px;column-gap:14px;}
.pc-sec{break-inside:avoid;background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:8px 8px 4px;margin:0 0 14px;display:inline-block;width:100%;}
.pc-h{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:1rem;padding:2px 4px;} .pc-h em{font-style:normal;font-size:.78rem;color:var(--cp-text-muted);font-weight:600;}
.pc-hint{font-size:.76rem;color:var(--cp-text-muted);padding:0 4px 4px;}
.td-bar{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;font-size:.78rem;color:var(--cp-text-muted);margin:0 0 10px;}
.td-bar select{max-width:100%;min-width:0;flex:0 1 260px;font:inherit;font-size:.84rem;padding:5px 8px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;}
.td-pv{background:var(--cp-accent-soft);color:var(--cp-accent);font-weight:700;border-radius:6px;padding:2px 8px;}
.td-hero{background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:16px;padding:18px 20px;margin-bottom:14px;}
.td-big{font-size:clamp(1.5rem,3.4vw,2.3rem);font-weight:800;line-height:1.15;}
.td-sub{color:var(--cp-text-muted);margin-top:4px;font-size:.95rem;}
.td-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:18px;}
@media(max-width:900px){.td-grid{grid-template-columns:1fr;}}
.td-h{font-size:1rem;margin:4px 0 8px;}
.td-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);margin-bottom:6px;cursor:pointer;}
.td-row:hover{border-color:var(--cp-accent);}
.td-ic{font-size:1.15rem;} .td-b{flex:1;min-width:0;} .td-b b{display:block;font-size:.92rem;} .td-b small{display:block;color:var(--cp-text-muted);font-size:.78rem;margin-top:1px;}
.td-next{background:var(--cp-accent);color:#fff;border-radius:14px;padding:14px 16px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.td-next span{font-size:.78rem;font-weight:800;letter-spacing:.05em;opacity:.9;width:100%;} .td-next b{font-size:1.15rem;flex:1;min-width:200px;}
.td-next .td-btn{background:#fff;color:var(--cp-accent);border-color:#fff;}
.td-tl{list-style:none;margin:0;padding:0;}
.td-tl li{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);margin-bottom:5px;}
.td-tl li.past{opacity:.45;} .td-tl li.nx{border-color:var(--cp-accent);box-shadow:0 0 0 2px var(--cp-accent-soft);}
.td-tl .tm{width:64px;flex-shrink:0;font-weight:700;font-size:.82rem;color:var(--cp-text-muted);} .td-tl .tt{flex:1;font-size:.9rem;min-width:0;}
.td-dir{text-decoration:none;font-size:1rem;}
.td-card{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:12px 14px;margin-bottom:10px;}
.td-card b{display:block;} .td-card small{display:block;color:var(--cp-text-muted);font-size:.8rem;margin-top:2px;} .td-card ul{margin:6px 0 0;padding-left:18px;font-size:.86rem;}
.td-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;}
.td-btn{display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:.82rem;font-weight:600;padding:7px 11px;border-radius:9px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:var(--cp-text);text-decoration:none;cursor:pointer;}
.td-btn:hover{border-color:var(--cp-accent);color:var(--cp-accent);} .td-btn.pri{background:var(--cp-accent);border-color:var(--cp-accent);color:#fff;}
.td-wx{display:flex;flex-direction:column;gap:5px;}
.td-wd{display:grid;grid-template-columns:90px 80px 1fr;gap:8px;align-items:center;font-size:.86rem;padding:7px 10px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);}
.td-wd span{color:var(--cp-text-muted);}
.wx{font-weight:600;} .wx small{color:var(--cp-text-muted);font-weight:400;} .wx.big{font-size:1rem;}
.td-mini{padding:9px 12px;border:1px solid var(--cp-border);border-radius:10px;background:var(--cp-surface);margin-bottom:6px;cursor:pointer;font-size:.88rem;} .td-mini ul{margin:4px 0 0;padding-left:18px;color:var(--cp-text-muted);font-size:.8rem;}
.tc-wrap{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:14px;}
@media(max-width:640px){.tc-wrap{grid-template-columns:1fr;}}
.tc,.hc{background:var(--cp-surface);border:1px solid var(--cp-border);border-left:5px solid var(--cp-border-strong);border-radius:14px;padding:14px 16px;}
.tc.bk{border-left-color:var(--cp-success);} .tc.now{box-shadow:0 0 0 3px var(--cp-accent-soft);border-left-color:var(--cp-accent);} .tc.past{opacity:.6;} .hc{border-left-color:#0d9488;}
.tc-top{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:.8rem;}
.tc-date{font-weight:800;text-transform:uppercase;letter-spacing:.03em;color:var(--cp-text-muted);margin-right:auto;}
.tc-chip{background:var(--cp-accent-soft);color:var(--cp-accent);font-weight:800;border-radius:6px;padding:2px 8px;}
.tc-route{font-size:1.2rem;font-weight:800;margin:8px 0 2px;line-height:1.25;}
.tc-time{font-size:1.05rem;font-weight:700;color:var(--cp-accent);} .tc-svc{font-size:.84rem;color:var(--cp-text-muted);}
.tc-seat{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;} .tc-seat span{background:var(--cp-bg-elevated);border:1px dashed var(--cp-border-strong);border-radius:8px;padding:5px 10px;font-size:.84rem;} .tc-seat b{font-size:1.05rem;}
.tc-qr{font-size:.76rem;color:var(--cp-text-muted);margin-top:6px;}
.tc-opts{margin:10px 0 0;padding-left:18px;font-size:.84rem;} .tc-opts li{margin:2px 0;} .tc-opts span{color:var(--cp-text-muted);}
.tc-det{margin-top:8px;font-size:.82rem;color:var(--cp-text-soft);} .tc-det summary{cursor:pointer;color:var(--cp-text-muted);font-weight:600;}
.tc-live{margin-top:8px;} .tc-tbl{font-size:.82rem;} .tc-tbl td,.tc-tbl th{padding:4px 6px;} .chg{color:var(--cp-danger);}
.hc-addr{font-size:.88rem;color:var(--cp-text-soft);margin-top:2px;}
.hc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;} .hc-grid div{background:var(--cp-bg-elevated);border-radius:8px;padding:6px 8px;} .hc-grid small{display:block;font-size:.7rem;color:var(--cp-text-muted);text-transform:uppercase;} .hc-grid b{font-size:.84rem;word-break:break-word;}
@media(max-width:640px){.hc-grid{grid-template-columns:1fr 1fr;}}
.hc-pay{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:.82rem;font-weight:700;} .hc-pay .ok{color:var(--cp-success);} .hc-pay .due{color:#a16207;}
.up-taxi .tx-say{font-size:1.2rem;opacity:.8;margin-bottom:14px;} .up-taxi .tx-addr{font-size:clamp(1.3rem,4.5vw,2.4rem);font-weight:700;margin-top:12px;line-height:1.3;}
.hp-sos{background:var(--cp-danger);color:#fff;border-radius:14px;padding:14px 18px;margin-bottom:14px;} .hp-sos a{color:#fff;} .hp-sos .b-sub{color:rgba(255,255,255,.85);}
.hp-big{font-size:1.4rem;font-weight:800;}
.hp-tbl{overflow-x:auto;margin-bottom:14px;}
.hp-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px;margin-bottom:14px;}
.hp-ol{font-size:.88rem;margin:0 0 14px;padding-left:20px;} .hp-ol li{margin:4px 0;}
.hp-priv{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:8px;margin-bottom:16px;}
.hp-priv label{display:flex;flex-direction:column;gap:3px;font-size:.78rem;color:var(--cp-text-muted);position:relative;}
.hp-priv input{font:inherit;font-size:.9rem;padding:8px 10px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:var(--cp-text);}
.hp-priv .td-btn{position:absolute;right:4px;bottom:4px;padding:4px 8px;}
.pc-colh,.pc-row{display:grid;grid-template-columns:minmax(150px,1fr) 32px repeat(var(--pcn,2),84px);gap:6px;align-items:center;}
.pc-scroll{overflow-x:auto;} .pc-colh span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pc-colh{font-size:.7rem;font-weight:700;color:var(--cp-text-muted);text-transform:uppercase;letter-spacing:.04em;padding:4px 4px 2px;} .pc-colh span:nth-child(n+3){text-align:center;}
.pc-row{border-top:1px solid var(--cp-border);padding:5px 4px;position:relative;}
.pc-row.done .pc-t{color:var(--cp-text-muted);text-decoration:line-through;} .pc-row.buy{background:rgba(245,158,11,.06);}
.pc-item{min-width:0;} .pc-t{font-size:.9rem;line-height:1.3;display:block;}
.pc-bag{display:inline-block;font-size:.68rem;font-weight:700;border-radius:99px;padding:1px 7px;margin:3px 4px 0 0;border:1px solid var(--cp-border);background:var(--cp-surface-soft);color:var(--cp-text-muted);white-space:nowrap;}
.pc-bag.b-wear{background:rgba(99,102,241,.10);color:#4f46e5;border-color:rgba(99,102,241,.35);} .pc-bag.b-sling{background:rgba(236,72,153,.10);color:#be185d;border-color:rgba(236,72,153,.35);}
.pc-bag.b-yeti{background:rgba(16,185,129,.10);color:#047857;border-color:rgba(16,185,129,.35);} .pc-bag.b-checked{background:rgba(245,158,11,.12);color:#a16207;border-color:rgba(245,158,11,.4);}
html[data-theme="dark"] .pc-bag.b-wear{color:#a5b4fc;} html[data-theme="dark"] .pc-bag.b-sling{color:#f9a8d4;} html[data-theme="dark"] .pc-bag.b-yeti{color:#6ee7b7;} html[data-theme="dark"] .pc-bag.b-checked{color:#fcd34d;}
.pk-plan{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;margin:0 0 12px;} .pk-plan>summary{cursor:pointer;font-weight:700;padding:10px 12px;}
.pk-plan-b{padding:0 12px 12px;font-size:.86rem;} .pk-plan-b p{margin:0 0 8px;}
.pk-rules{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin-bottom:10px;} .pk-rule{background:var(--cp-surface-soft);border-radius:10px;padding:8px 10px;} .pk-rule b{display:block;margin-bottom:2px;} .pk-rule span{color:var(--cp-text-muted);font-size:.82rem;line-height:1.35;}
.pk-tt{width:100%;border-collapse:collapse;font-size:.8rem;margin-bottom:8px;} .pk-tt th,.pk-tt td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--cp-border);vertical-align:top;} .pk-tt th{color:var(--cp-text-muted);font-weight:600;} .pk-tt td:first-child{white-space:nowrap;}
.pk-open{background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.4);border-radius:10px;padding:8px 10px;} .pk-open ul{margin:4px 0 0;padding-left:18px;}
.pk-bagf{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 12px;font-size:.84rem;} .pk-bagf>span{color:var(--cp-text-muted);} .pk-bagf button{font:inherit;font-size:.82rem;border:1px solid var(--cp-border-strong);background:var(--cp-surface);color:inherit;border-radius:99px;padding:4px 10px;cursor:pointer;min-height:32px;} .pk-bagf button.on{background:var(--cp-accent);border-color:var(--cp-accent);color:#fff;} .pk-bagf em{font-style:normal;opacity:.7;font-size:.75rem;} .pc-why{display:block;font-size:.72rem;color:var(--cp-text-muted);margin-top:1px;}
.pc-cell{display:flex;align-items:center;justify-content:center;gap:5px;border-radius:8px;padding:3px;}
.pc-cell.on{background:rgba(22,163,74,.10);}
.pc-cell input[type=checkbox]{width:22px;height:22px;accent-color:var(--cp-success);cursor:pointer;margin:0;}
.pc-q{width:40px;font:inherit;font-size:.85rem;font-weight:700;text-align:center;padding:3px 2px;border:1px solid var(--cp-border);border-radius:6px;background:var(--cp-bg-elevated);color:var(--cp-accent);}
.pc-q:focus{outline:none;border-color:var(--cp-accent);box-shadow:0 0 0 2px var(--cp-accent-soft);}
.pc-span{grid-column:3 / span var(--pcn,2);display:flex;align-items:center;justify-content:flex-start;padding-left:22px;gap:6px;font-size:.72rem;color:var(--cp-text-muted);}
.pc-na{text-align:center;color:var(--cp-border-strong);}
.pc-buy{border:0;background:none;font-size:.95rem;cursor:pointer;opacity:.25;padding:0;} .pc-buy.on{opacity:1;}
.pc-del{position:absolute;right:-4px;top:2px;border:0;background:none;color:var(--cp-text-muted);cursor:pointer;font-size:.75rem;}
.pk-add{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px;padding:10px 12px;border:1px dashed var(--cp-border-strong);border-radius:10px;font-size:.88rem;}
.pk-add input,.pk-add select{font:inherit;font-size:.86rem;padding:6px 9px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;}
.pk-add input#pkNew{flex:1 1 200px;}
@media(max-width:760px){.pc-stats{grid-template-columns:1fr 1fr;} .pc-colh,.pc-row{grid-template-columns:minmax(130px,1fr) 26px repeat(var(--pcn,2),74px);}}
.b-help{background:var(--cp-surface);border:1px solid var(--cp-warning);border-radius:12px;padding:12px 14px;margin:0 0 12px;font-size:.86rem;max-width:820px;}
.b-help ol{margin:8px 0 10px;padding-left:20px;} .b-help li{margin:3px 0;}
.sg-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;}
.sg-toolbar .dirty{font-size:.78rem;color:var(--cp-text-muted);}
.sg-toolbar .dirty.on{color:var(--cp-warning);font-weight:600;}
.sg-slot{border:1px solid var(--cp-border);background:var(--cp-bg-elevated);border-radius:14px;padding:14px 16px;margin-bottom:14px;box-shadow:0 0 2px rgba(0,0,0,0.10),0 1px 2px rgba(0,0,0,0.10);}
.sg-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:10px;}
.sg-head b{font-size:1.02rem;}
.sg-flag{font-size:1.05rem;}
.sg-meta{font-size:.8rem;color:var(--cp-text-soft);}
.sg-badge{font-size:.72rem;font-weight:700;padding:2px 8px;border-radius:999px;margin-left:8px;}
.sg-badge.ok{background:rgba(22,163,74,.14);color:var(--cp-success);}
.sg-badge.dirty{background:rgba(245,158,11,.16);color:var(--cp-warning);}
.sg-opts{display:grid;gap:8px;}
.sg-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--cp-border);border-radius:10px;padding:10px 12px;cursor:pointer;transition:.15s ease;background:var(--cp-surface);}
.sg-opt:hover{border-color:var(--cp-accent);}
.sg-opt.on{border-color:var(--cp-accent);background:var(--cp-accent-soft);box-shadow:inset 0 0 0 1px var(--cp-accent);}
.sg-opt input{margin-top:3px;accent-color:var(--cp-accent);flex:none;}
.sg-o-main{flex:1;min-width:0;}
.sg-o-h{display:flex;align-items:center;flex-wrap:wrap;gap:8px;}
.sg-tier{font-size:.66rem;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--cp-accent);background:var(--cp-accent-soft);padding:1px 7px;border-radius:999px;}
.sg-price{font-size:.76rem;color:var(--cp-text-soft);}
.sg-o-d{font-size:.84rem;color:var(--cp-text-muted);margin-top:3px;}
.sg-link{display:inline-block;margin-top:5px;font-size:.76rem;color:var(--cp-link);text-decoration:none;font-weight:600;}
.sg-link:hover{text-decoration:underline;}
.itin-h{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:12px;padding:4px 2px 16px;align-items:start;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;}
.itin-h .day.hcard{flex:0 0 430px;width:430px;min-width:430px;max-width:430px;scroll-snap-align:start;}
@media(min-width:1700px){.itin-h .day.hcard{flex-basis:460px;width:460px;min-width:460px;max-width:460px;}}
@media(max-width:640px){.itin-h .day.hcard{flex-basis:86vw;width:86vw;min-width:86vw;max-width:86vw;}}
.itin-h::-webkit-scrollbar{height:10px;}
.itin-h::-webkit-scrollbar-thumb{background:var(--cp-border-strong);border-radius:6px;}
.clickable{cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s;}
.clickable:hover{border-color:var(--cp-accent);box-shadow:0 8px 20px rgba(0,0,0,.12);transform:translateY(-2px);}
.ov-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:4px;}
@media(max-width:760px){.ov-grid{grid-template-columns:1fr;}}
.lg-today{background:var(--cp-accent-soft);border:1px solid var(--cp-border);border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:.9rem;}
.lg-bar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;}
.lg-bar button{font:inherit;font-size:.9rem;border:1px solid var(--cp-border);background:var(--cp-surface);color:inherit;border-radius:99px;padding:7px 14px;cursor:pointer;}
.lg-bar button.active{background:var(--cp-accent);color:#fff;border-color:var(--cp-accent);}
.lg-where{font-size:.8rem;color:var(--cp-text-muted);margin:-4px 0 12px;}
.lg-cat{margin:16px 0 6px;font-weight:700;font-size:.92rem;}
.lg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px;}
.lg-card{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:10px;padding:10px 12px;display:flex;gap:10px;align-items:flex-start;}
.lg-card .lgb{flex:1;min-width:0;}
.lg-card .lgl{font-weight:700;font-size:1rem;line-height:1.3;}
.lg-card .lgp{font-size:.8rem;color:var(--cp-accent);margin-top:2px;font-style:italic;}
.lg-card .lge{font-size:.8rem;color:var(--cp-text-muted);margin-top:3px;}
.lg-card .lgch{font-size:.78rem;margin-top:4px;color:var(--cp-text-soft);}
.lg-btns{display:flex;flex-direction:column;gap:4px;}
.lg-btns button{font:inherit;font-size:.95rem;width:36px;height:32px;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:inherit;border-radius:8px;cursor:pointer;padding:0;}
.lg-tips li{margin:5px 0;font-size:.88rem;}
.lg-menu td:last-child{white-space:nowrap;}
.lg-tag{font-size:.72rem;font-weight:700;padding:2px 7px;border-radius:6px;}
.lg-tag.ok{background:rgba(22,163,74,.14);color:var(--cp-success);} .lg-tag.meat{background:rgba(220,38,38,.12);color:#b91c1c;} .lg-tag.ask{background:rgba(245,158,11,.16);color:#a16207;} .lg-tag.info{background:var(--cp-surface-soft);color:var(--cp-text-muted);}
.lg-name{font:inherit;padding:6px 10px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;width:140px;}
.lc-box{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:14px;padding:14px;max-width:760px;display:grid;gap:10px;}
.lc-box textarea{font:inherit;font-size:1.05rem;min-height:84px;padding:10px 12px;border-radius:10px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;resize:vertical;}
.lc-box select,.lc-box input[type=text]{font:inherit;padding:8px 10px;border-radius:8px;border:1px solid var(--cp-border-strong);background:var(--cp-bg-elevated);color:inherit;}
.lc-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
.lc-row .lbl{font-size:.8rem;color:var(--cp-text-muted);margin-right:4px;}
.lc-chip{font:inherit;font-size:.8rem;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:inherit;border-radius:99px;padding:5px 11px;cursor:pointer;}
.lc-chip.on{background:var(--cp-accent);color:#fff;border-color:var(--cp-accent);}
.lc-go{font:inherit;font-weight:700;border:0;border-radius:10px;padding:11px 16px;cursor:pointer;background:var(--cp-accent);color:#fff;}
.lc-alt{font:inherit;border:1px solid var(--cp-border);border-radius:10px;padding:10px 14px;cursor:pointer;background:var(--cp-bg-elevated);color:inherit;}
.lc-note{font-size:.8rem;color:var(--cp-text-muted);}
.lc-save{border-top:1px dashed var(--cp-border);padding-top:10px;display:grid;gap:6px;}
.lg-del{font:inherit;font-size:.75rem;border:0;background:none;color:var(--cp-text-muted);cursor:pointer;padding:0;margin-top:4px;}
.lg-flash{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:14px;padding:22px 18px;text-align:center;max-width:560px;}
.lg-flash .q{font-size:1.15rem;font-weight:700;} .lg-flash .a{font-size:1.4rem;font-weight:800;margin-top:14px;} .lg-flash .p{color:var(--cp-accent);font-style:italic;margin-top:4px;}
.lg-flash .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px;}
.lg-flash button{font:inherit;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:inherit;border-radius:10px;padding:9px 16px;cursor:pointer;}
.lg-flash button.pri{background:var(--cp-accent);color:#fff;border-color:var(--cp-accent);}
.lg-big{position:fixed;inset:0;z-index:9999;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;cursor:pointer;}
.lg-big .bl{font-size:clamp(2rem,7vw,4.2rem);font-weight:800;line-height:1.2;} .lg-big .be{font-size:1.1rem;opacity:.7;margin-top:18px;} .lg-big .bx{position:absolute;top:14px;right:18px;font-size:.9rem;opacity:.6;}
.day-lang{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0 2px;font-size:.78rem;}
.day-lang .lgc{cursor:pointer;border:1px solid var(--cp-border);border-radius:99px;padding:3px 9px;background:var(--cp-surface);}
.day-lang .lgc:hover{border-color:var(--cp-accent);}
.act{display:flex;align-items:flex-start;gap:10px;padding:9px 12px;border:1px solid var(--cp-border);border-left:3px solid var(--cp-warning);border-radius:9px;background:var(--cp-surface);margin-bottom:8px;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s;}
.act:hover{border-color:var(--cp-accent);border-left-color:var(--cp-accent);box-shadow:0 6px 16px rgba(0,0,0,.10);transform:translateY(-1px);}
.act .ai{font-size:1.05rem;line-height:1.25;}
.act .abody{flex:1;}
.act .at{font-weight:600;font-size:.9rem;}
.act .as{font-size:.78rem;color:var(--cp-text-soft);margin-top:1px;}
.act .go,.ovrow .go{color:var(--cp-text-muted);align-self:center;font-size:1.05rem;}
.act.done{border-left-color:var(--cp-success);}
.ovrow{display:flex;align-items:center;gap:10px;padding:8px 12px;border:1px solid var(--cp-border);border-radius:9px;background:var(--cp-surface);margin-bottom:7px;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s;}
.ovrow:hover{border-color:var(--cp-accent);box-shadow:0 6px 16px rgba(0,0,0,.10);transform:translateY(-1px);}
.ovrow .oc{font-weight:700;font-size:.88rem;min-width:66px;}
.ovrow .om{font-size:.82rem;color:var(--cp-text-soft);flex:1;}
@keyframes flashpulse{0%{background:var(--cp-highlight);}100%{background:transparent;}}
.flash{animation:flashpulse 1.7s ease;}
tr.flash td{animation:flashpulse 1.7s ease;}
.itin-meta{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:-2px 0 12px;font-size:.8rem;color:var(--cp-text-soft);}
.leg{display:flex;gap:6px;flex-wrap:wrap;}
.leg .lg{font-size:.66rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:2px 8px;border-radius:99px;}
.leg .lg.booked,.ev.booked .st{background:rgba(22,163,74,.15);color:var(--cp-success);}
.leg .lg.confirmed,.ev.confirmed .st{background:var(--cp-accent-soft);color:var(--cp-accent);}
.leg .lg.tentative,.ev.tentative .st{background:rgba(245,158,11,.16);color:var(--cp-warning);}
.leg .lg.book,.ev.book .st{background:rgba(0,120,212,.14);color:var(--cp-link);}
.leg .lg.payday,.ev.payday .st{background:rgba(13,148,136,.16);color:#0d9488;}
.ev.payday{border-left-color:#0d9488;background:rgba(13,148,136,.05);}
ul.evs{list-style:none;margin:8px 0 0;padding:0;}
.ev{display:flex;gap:9px;align-items:baseline;margin:4px 0;padding:4px 8px;border-radius:7px;border-left:3px solid var(--cp-border);}
.ev.booked{border-left-color:var(--cp-success);background:rgba(22,163,74,.05);}
.ev.confirmed{border-left-color:var(--cp-accent);}
.ev.tentative{border-left-color:var(--cp-warning);}
.ev.book{border-left-color:var(--cp-link);background:rgba(0,120,212,.05);}
.ev.tentative .tx{color:var(--cp-text-soft);}
.ev .tm{min-width:48px;flex:0 0 auto;font-variant-numeric:tabular-nums;font-weight:700;font-size:.78rem;color:var(--cp-text-muted);text-align:right;}
.ev .tx{flex:1;font-size:.87rem;}
.ev .st{flex:0 0 auto;align-self:center;font-size:.6rem;font-weight:700;text-transform:uppercase;letter-spacing:.03em;padding:2px 7px;border-radius:99px;}
.ev.star .tx{color:var(--cp-accent);font-weight:600;}
.ev .ev-head{display:block;}
.ev.has-more{cursor:pointer;}
.ev.has-more .ev-head:hover{color:var(--cp-accent);}
.ev-caret{display:inline-block;margin-left:6px;color:var(--cp-text-muted);font-size:.7rem;transition:transform .15s ease;}
.ev.open .ev-caret{transform:rotate(90deg);}
.ev-sub{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:2px;}
.ev-sub li{margin:0;font-size:.78rem;line-height:1.35;color:var(--cp-text-soft);padding-left:12px;position:relative;}
.ev-sub li:before{content:"•";position:absolute;left:1px;color:var(--cp-accent);font-weight:700;}
.ev-more{display:none;margin-top:4px;font-size:.82rem;color:var(--cp-text-soft);line-height:1.5;cursor:text;}
.ev.open .ev-more{display:block;}
.itin-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;}
.itin-top .filterbar{margin-bottom:8px;}
.itin-mode{display:flex;gap:4px;background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:10px;padding:3px;}
.itin-mode button{font:inherit;font-size:.82rem;font-weight:700;border:0;background:transparent;color:var(--cp-text-muted);padding:6px 11px;border-radius:7px;cursor:pointer;}
.itin-mode button.active{background:var(--cp-accent);color:var(--cp-accent-fg);}
.day-strip{position:sticky;top:var(--navh,58px);z-index:15;display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;padding:6px 2px 8px;margin:0 0 6px;background:var(--cp-bg);-webkit-overflow-scrolling:touch;}
.day-strip::-webkit-scrollbar{display:none;}
.ds-chip{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;min-width:50px;padding:5px 6px;border-radius:10px;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);font:inherit;cursor:pointer;line-height:1.1;}
.ds-chip .ds-dow{font-size:.66rem;font-weight:700;color:var(--cp-text-muted);text-transform:uppercase;}
.ds-chip .ds-d{font-size:1.02rem;font-weight:800;}
.ds-chip .ds-wx{font-size:.66rem;color:var(--cp-text-muted);min-height:.8em;margin-top:1px;}
.ds-chip.tr{border-style:dashed;}
.ds-chip.is-today{border-color:var(--cp-accent);box-shadow:0 0 0 2px var(--cp-accent-soft);}
.ds-chip.on{background:var(--cp-accent);border-color:var(--cp-accent);color:var(--cp-accent-fg);} .ds-chip.on .ds-dow,.ds-chip.on .ds-wx{color:var(--cp-accent-fg);opacity:.9;}
.day{scroll-margin-top:calc(var(--navh,58px) + 76px);}
.day .dhead{cursor:default;}
.dwx .wx{font-weight:600;color:var(--cp-text);} .dwx .wx small{display:none;}
.dhotel{font-size:.8rem;color:var(--cp-text-soft);margin:6px 0 2px;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;}
.dhotel a{font-size:.76rem;font-weight:700;color:var(--cp-accent);text-decoration:none;border:1px solid var(--cp-border);border-radius:99px;padding:2px 8px;background:var(--cp-surface);}
.day-x{margin:6px 0 2px;} .day-x .day-lang{margin:0 0 4px;}
.dx-tog{font:inherit;font-size:.78rem;font-weight:700;color:var(--cp-text-muted);background:var(--cp-surface-soft);border:1px solid var(--cp-border);border-radius:99px;padding:4px 10px;cursor:pointer;}
.dx-body{display:none;} .day-x.open .dx-body{display:block;} .day-x.open .dx-tog .ev-caret{transform:rotate(90deg);}
.map-tog{display:none;font:inherit;font-size:.82rem;font-weight:700;margin:10px 0 2px;width:100%;padding:9px;border-radius:10px;border:1px dashed var(--cp-border-strong);background:var(--cp-bg-elevated);color:var(--cp-text);cursor:pointer;}
.ev-acts{flex:0 0 auto;display:flex;gap:2px;align-self:center;}
.ev-a{text-decoration:none;font-size:.95rem;padding:2px 4px;border-radius:6px;opacity:.75;} .ev-a:hover{opacity:1;background:var(--cp-surface-soft);}
.ev.past{opacity:.45;}
.ev.nx{box-shadow:0 0 0 2px var(--cp-accent);background:var(--cp-accent-soft);}
.ev.nx .tm:before{content:"NEXT ";color:var(--cp-accent);}
.day.is-today{border:2px solid var(--cp-accent);box-shadow:0 6px 20px var(--cp-accent-soft);}
.today-tag{background:var(--cp-accent);color:var(--cp-accent-fg);font-size:.66rem;font-weight:800;letter-spacing:.06em;border-radius:6px;padding:2px 7px;vertical-align:2px;}
.day.collapsed .dbody{display:none;} .day.past-day{opacity:.7;} .day.past-day .dhead{cursor:pointer;} .day.past-day.collapsed .dhead:after{content:"▸ show";font-size:.72rem;color:var(--cp-text-muted);margin-left:6px;}
.itin-one{max-width:none;}
.one-track{display:grid;grid-template-columns:14px minmax(0,1fr) 14px;gap:8px;align-items:start;margin:0 -8px;}
.one-cur{min-width:0;}
.one-side{min-width:0;overflow:hidden;cursor:pointer;opacity:.45;filter:saturate(.45);transition:opacity .15s,filter .15s;border-radius:16px;}
.one-side.empty{cursor:default;}
.one-side.far{display:none;}
.one-side-in{pointer-events:none;}
.one-side.prev .one-side-in{display:flex;justify-content:flex-end;}
.one-side .one-side-in>.day{flex:0 0 auto;}
@media(max-width:999px){ .one-track{align-items:stretch;} .one-side{position:relative;} .one-side-in{position:absolute;top:0;bottom:0;overflow:hidden;border-radius:16px;} .one-side.prev .one-side-in{right:0;} .one-side.next .one-side-in{left:0;} .one-side .one-side-in>.day{width:calc(100vw - 56px);} }
@media(min-width:1000px){
  section.panel[data-tab="itinerary"]:has(#itin.itin-one){max-width:none;}
  .one-track{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr);gap:16px;margin:0;}
  .one-side .one-side-in>.day{width:100%;}
  .one-side:hover,.one-side:focus-visible{opacity:.85;filter:none;}
  .one-cur>.day{box-shadow:0 0 0 2px var(--cp-accent-soft),var(--cp-shadow);}
  .itin-one .one-nav{max-width:560px;margin:0 auto 12px;}
}
@media(min-width:2200px){
  .one-track{grid-template-columns:minmax(0,.8fr) minmax(0,1fr) minmax(0,1.25fr) minmax(0,1fr) minmax(0,.8fr);}
  .one-side.far{display:block;opacity:.32;}
}
.one-nav{display:flex;align-items:center;gap:10px;margin:0 0 10px;}
.one-nav button{font:inherit;font-size:1.2rem;font-weight:800;width:52px;height:46px;border-radius:12px;border:1px solid var(--cp-border-strong);background:var(--cp-surface);color:var(--cp-text);cursor:pointer;}
.one-nav button:disabled{opacity:.3;cursor:default;}
.one-mid{flex:1;text-align:center;} .one-mid b{display:block;font-size:.95rem;} .one-mid span{font-size:.82rem;color:var(--cp-text-muted);}
@media(max-width:640px){
  .map-tog{display:block;}
  .day-map{display:none;margin:8px 0 2px;} .day.map-open .day-map{display:block;}
  .day{padding:10px 10px;}
  .ev{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"tm st acts" "tx tx tx";gap:3px 8px;align-items:center;padding:7px 9px;}
  .ev .tm{grid-area:tm;text-align:left;min-width:0;font-size:.8rem;}
  .ev .st{grid-area:st;justify-self:start;}
  .ev .ev-acts{grid-area:acts;}
  .ev .tx{grid-area:tx;font-size:.92rem;}
  .ev-a{font-size:1.1rem;padding:4px 6px;opacity:1;}
  .itin-mode{margin-left:auto;}
}
/* ---- final design polish ---- */
header.hero{transition:padding .15s;}
body:not([data-tab="overview"]) header.hero{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;padding:14px 22px;}
body:not([data-tab="overview"]) header.hero h1{font-size:1.45rem;margin:0;}
body:not([data-tab="overview"]) header.hero .sub{font-size:.92rem;}
body:not([data-tab="overview"]) header.hero .meta,body:not([data-tab="overview"]) header.hero .progressbars{display:none;}
body:not([data-tab="overview"]) header.hero .countdown{margin:0 0 0 auto;}
nav.tabs button{letter-spacing:.01em;}
section.panel[data-tab="itinerary"]{max-width:1180px;}
.ds-chip{flex:1 0 46px;min-width:46px;padding:5px 3px;} .day-strip{gap:4px;}
@media(min-width:1200px){ #itin:not(.itin-h):not(.itin-one) .day{padding:14px 20px 12px;} }/* ---- itinerary v3 polish ---- */
.sim-banner{position:sticky;top:0;z-index:30;background:#1f2937;color:#fff;font-size:.84rem;padding:7px 14px;text-align:center;}
.sim-banner a{color:#fde68a;margin-left:10px;font-weight:700;}
.map-tog{display:flex !important;align-items:center;justify-content:center;gap:6px;}
.map-tog small{color:var(--cp-text-muted);font-weight:600;}
.day-map{display:none;} .day.map-open .day-map{display:block;}
.day{padding:12px 14px 10px;border-radius:16px;box-shadow:0 1px 2px rgba(0,0,0,.04);}
.day .dhead{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding-bottom:10px;margin-bottom:6px;border-bottom:1px solid var(--cp-border);}
.dh-date{display:flex;flex-direction:column;align-items:center;justify-content:center;width:54px;padding:5px 0;border-radius:12px;background:var(--cp-accent-soft);color:var(--cp-accent);line-height:1.05;}
.dh-date span{font-size:.62rem;font-weight:800;letter-spacing:.06em;} .dh-date b{font-size:1.45rem;font-weight:800;}
.day.travel .dh-date{background:rgba(0,120,212,.10);color:var(--cp-link);}
.dh-main{min-width:0;} .dh-main .dcity{font-size:1.08rem;font-weight:800;line-height:1.25;}
.dh-tr{font-size:.7rem;font-weight:700;color:var(--cp-link);background:rgba(0,120,212,.10);border-radius:99px;padding:2px 7px;vertical-align:2px;white-space:nowrap;}
.dh-main .dhotel{margin:3px 0 0;font-size:.8rem;}
.dh-wx{display:flex;align-items:center;gap:8px;min-width:0;}
.dh-wx.has{background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:12px;padding:6px 10px;}
.dh-wx .wxi{font-size:1.7rem;line-height:1;} .dh-wx .wxt{display:flex;flex-direction:column;line-height:1.25;}
.dh-wx .wxt b{font-size:.95rem;} .dh-wx .wxt small{font-size:.72rem;color:var(--cp-text-muted);} .dh-wx .wx-tip{color:#a16207 !important;font-weight:700;}
.dh-wx-na{font-size:.74rem;color:var(--cp-text-muted);white-space:nowrap;}
.ds-chip .ds-c{font-size:.6rem;color:var(--cp-text-muted);max-width:52px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.ds-chip.on .ds-c{color:var(--cp-accent-fg);opacity:.9;}
.ev{background:transparent !important;border-left-width:3px;padding:6px 8px;margin:2px 0;border-radius:8px;}
.ev:hover{background:var(--cp-surface-soft) !important;}
.ev .st{font-size:.62rem;}
.ev .st-none{display:none;}
.ev.confirmed{border-left-color:var(--cp-border-strong);}
.evno{background:transparent;color:var(--cp-text-muted);border:1px solid var(--cp-border-strong);}
.lf{margin:8px 0 6px;}
.lf-h{font-size:.7rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--cp-text-muted);margin:0 0 6px;}
.lf-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;}
.lf-c{display:flex;flex-direction:column;gap:2px;padding:9px 11px;border-radius:12px;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);position:relative;}
.lf-c.taste{background:linear-gradient(135deg,rgba(245,158,11,.10),transparent 70%),var(--cp-bg-elevated);}
.lf-c.buy{background:linear-gradient(135deg,rgba(13,148,136,.10),transparent 70%),var(--cp-bg-elevated);}
.lf-c.hi{border-color:rgba(177,31,75,.45);}
.lf-k{font-size:.66rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--cp-text-muted);}
.lf-t{font-size:.95rem;line-height:1.2;} .lf-p{font-size:.78rem;color:var(--cp-text-soft);}
.lf-a{display:flex;align-items:center;justify-content:space-between;margin-top:5px;}
.lf-tick{font:inherit;font-size:.74rem;font-weight:700;border:1px solid var(--cp-border-strong);background:var(--cp-surface);color:var(--cp-text);border-radius:99px;padding:3px 10px;cursor:pointer;}
.lf-c.done{opacity:.75;} .lf-c.done .lf-tick{background:var(--cp-success);border-color:var(--cp-success);color:#fff;} .lf-c.done .lf-t{text-decoration:line-through;text-decoration-thickness:1px;}
.day-x .day-lang{margin:4px 0 2px;}
@media(max-width:640px){
  .day .dhead{grid-template-columns:auto 1fr;gap:10px;}
  .dh-wx{grid-column:1 / -1;}
  .dh-wx.has{justify-content:flex-start;}
  .lf-row{display:flex;overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:4px;scrollbar-width:none;}
  .lf-row::-webkit-scrollbar{display:none;}
  .lf-c{flex:0 0 72%;scroll-snap-align:start;}
}
.day-taste{display:flex;flex-wrap:wrap;align-items:center;gap:5px 6px;margin:8px 0 2px;padding:7px 9px;border:1px solid var(--cp-border);border-radius:9px;background:var(--cp-surface-soft);}
.day-taste b{font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:var(--cp-text-muted);margin-right:2px;}
.taste-chip{font-size:.74rem;line-height:1.25;color:var(--cp-text);background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:99px;padding:3px 8px;}
.taste-chip span{color:var(--cp-text-soft);}
.day-shop{display:flex;flex-wrap:wrap;align-items:center;gap:5px 6px;margin:6px 0 2px;padding:7px 9px;border:1px solid var(--cp-border);border-radius:9px;background:var(--cp-bg-elevated);}
.day-shop b{font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:var(--cp-text-muted);margin-right:2px;}
.shop-chip{font-size:.74rem;line-height:1.25;color:var(--cp-text);background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:99px;padding:3px 8px;}
.shop-chip.high{border-color:var(--cp-accent);background:var(--cp-accent-soft);}
.shop-chip span{color:var(--cp-text-soft);}
/* taste as you go */
.taste-city{margin:0 0 15px;}
.taste-cityname{font-weight:800;font-size:.95rem;color:var(--cp-text);margin:0 0 6px;display:flex;align-items:center;gap:8px;}
.taste-count{font-size:.7rem;font-weight:700;background:var(--cp-surface-soft);color:var(--cp-text-muted);border-radius:99px;padding:1px 8px;}
.taste-row{display:flex;gap:10px;align-items:flex-start;padding:7px 10px;border:1px solid var(--cp-border);border-radius:9px;margin:5px 0;cursor:pointer;background:var(--cp-surface);transition:.15s;}
.taste-row:hover{border-color:var(--cp-accent);}
.taste-row input{margin-top:2px;flex:0 0 auto;width:16px;height:16px;accent-color:var(--cp-accent);cursor:pointer;}
.taste-tx{font-size:.86rem;line-height:1.42;}
.taste-dish{color:var(--cp-accent);}
.taste-meta{color:var(--cp-text-muted);font-size:.78rem;}
.taste-row.done{opacity:.55;background:var(--cp-surface-soft);}
.taste-row.done .taste-tx{text-decoration:line-through;}
.shop-city{margin:0 0 15px;}
.shop-row{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid var(--cp-border);border-radius:9px;margin:6px 0;background:var(--cp-surface);}
.shop-row input{margin-top:3px;flex:0 0 auto;width:16px;height:16px;accent-color:var(--cp-accent);cursor:pointer;}
.shop-tx{font-size:.86rem;line-height:1.42;}
.shop-target{color:var(--cp-accent);}
.shop-meta{display:block;color:var(--cp-text-muted);font-size:.78rem;margin-top:2px;}
.shop-note{display:block;color:var(--cp-text-soft);font-size:.8rem;margin-top:3px;}
.shop-row.done{opacity:.55;background:var(--cp-surface-soft);}
.shop-row.done .shop-tx{text-decoration:line-through;}
/* decision-slot picks */
.pick-slot{margin:6px 0 4px;padding:8px 10px;border:1px dashed var(--cp-border-strong,var(--cp-border));border-radius:11px;background:var(--cp-surface-soft);}
.pick-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:700;font-size:.82rem;color:var(--cp-text);margin-bottom:5px;}
.pick-toggle{border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text-muted);font:inherit;font-size:.72rem;font-weight:700;padding:3px 8px;border-radius:99px;cursor:pointer;white-space:nowrap;}
.pick-toggle:hover{border-color:var(--cp-accent);color:var(--cp-accent);}
.pick-slot.open .pick-toggle{background:var(--cp-accent-soft);border-color:var(--cp-accent);color:var(--cp-accent);}
.pick-summary{font-size:.78rem;color:var(--cp-text-soft);margin:0 0 7px;line-height:1.35;}
.pick-summary b{color:var(--cp-accent);}
.pick-pills{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:0;}
.pick-pill{font:inherit;font-size:.74rem;font-weight:600;padding:4px 9px;border-radius:99px;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text-soft);cursor:pointer;transition:.15s;}
.pick-pill:hover{border-color:var(--cp-accent);}
.pick-pill.sel{background:var(--cp-accent);color:var(--cp-accent-fg);border-color:var(--cp-accent);}
.pick-pill.decide{font-style:italic;}
.pick-booked{font-size:.62rem;font-weight:800;text-transform:uppercase;background:rgba(22,163,74,.18);color:var(--cp-success);padding:1px 5px;border-radius:99px;margin-left:5px;}
.pick-pill.sel .pick-booked{background:rgba(255,255,255,.25);color:#fff;}
.pick-details{display:none;margin-top:7px;}
.pick-slot.open .pick-details{display:block;}
.pick-detail{font-size:.8rem;line-height:1.42;padding:8px 10px;border-radius:8px;background:var(--cp-surface);border:1px solid var(--cp-border);margin:5px 0;}
.pick-detail.hide{display:none;}
.pick-book{color:var(--cp-link);font-weight:600;font-size:.8rem;}
.pick-why{color:var(--cp-text-soft);margin-top:3px;}
.pick-hint{font-size:.72rem;color:var(--cp-text-soft);font-style:italic;margin:-2px 0 4px;}
.ed-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;}
.ed-gh{font-size:.85rem;}
.ed-gh a{color:var(--cp-link);font-weight:600;}
.ed-hint{font-size:.82rem;color:var(--cp-text-soft);background:var(--cp-accent-soft);border-radius:8px;padding:8px 12px;margin-bottom:14px;}
.ed-sec{border:1px solid var(--cp-border);border-radius:10px;margin-bottom:10px;background:var(--cp-bg-elevated);}
.ed-sec>summary{cursor:pointer;padding:10px 14px;font-weight:700;}
.ed-count{color:var(--cp-text-muted);font-weight:400;font-size:.85rem;}
.ed-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px;padding:0 12px 12px;}
.ed-card{border:1px solid var(--cp-border);border-radius:10px;padding:10px 12px;background:var(--cp-surface);}
.ed-card-h{display:flex;align-items:center;gap:8px;font-weight:600;font-size:.9rem;margin-bottom:8px;}
.ed-card-h .ed-status{margin-left:auto;}
.ed-fields{display:grid;gap:6px;}
.ed-fl{display:flex;flex-direction:column;gap:2px;font-size:.7rem;color:var(--cp-text-muted);text-transform:uppercase;letter-spacing:.03em;}
.ed-in,.ed-st{font:inherit;font-size:.83rem;padding:5px 7px;border:1px solid var(--cp-border);border-radius:6px;background:var(--cp-bg-elevated);color:var(--cp-text);width:100%;text-transform:none;letter-spacing:0;}
textarea.ed-in{resize:vertical;}
.ed-add,.ed-add-item{margin:0 12px 12px;}
.ed-day{border:1px solid var(--cp-border);border-radius:8px;margin:0 12px 8px;background:var(--cp-surface);}
.ed-day>summary{cursor:pointer;padding:8px 12px;font-size:.86rem;font-weight:600;}
.ed-items{padding:0 12px 8px;display:grid;gap:6px;}
.ed-item{display:flex;gap:6px;align-items:center;flex-wrap:wrap;}
.ed-item .ed-time{max-width:74px;}
.ed-item .ed-st{max-width:130px;}
.ed-item .ed-detail{flex:1 1 100%;font-size:.8rem;opacity:.9;}
.ed-connect{margin-bottom:12px;}
.ed-del{padding:3px 9px;}
.day-map{height:230px;margin:10px 12px 4px;border-radius:12px;overflow:hidden;border:1px solid var(--cp-border);position:relative;z-index:0;}
.itin-h .day-map{height:210px;}
.day-map .leaflet-container{height:100%;width:100%;background:var(--cp-surface-soft);font:inherit;}
.trip-mk span{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--cp-accent);color:var(--cp-accent-fg);font-size:.8rem;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);}
.trip-pick span{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#7c3aed;color:#fff;font-size:.9rem;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);}
.trip-hotel span{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#1f2937;color:#fff;font-size:.9rem;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.5);}
.leaflet-tooltip.trip-tt{font-weight:600;}
.evno{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;min-width:18px;border-radius:50%;background:var(--cp-accent);color:var(--cp-accent-fg);font-size:.72rem;font-weight:700;margin-right:6px;position:relative;top:-1px;}
.day-map{cursor:pointer;}
.map-expand{width:30px;height:30px;border:none;border-radius:6px;background:var(--cp-bg-elevated);color:var(--cp-text);font-size:1rem;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3);line-height:1;padding:0;}
.map-expand:hover{background:var(--cp-accent);color:var(--cp-accent-fg);}
.map-modal{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:3vh 3vw;}
.map-modal[hidden]{display:none;}
.map-modal-inner{position:relative;width:94vw;height:88vh;background:var(--cp-bg-elevated);border-radius:14px;overflow:hidden;box-shadow:var(--cp-shadow);}
#mapModalMap{width:100%;height:100%;}
.map-modal-x{position:absolute;top:10px;right:10px;z-index:100001;width:38px;height:38px;border:none;border-radius:8px;background:var(--cp-bg-elevated);color:var(--cp-text);font-size:1.1rem;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.4);}
.map-modal-x:hover{background:var(--cp-accent);color:var(--cp-accent-fg);}
/* ===== round 4: header tools, search, phone tab bar, wallet, phone tables ===== */
header.hero{position:relative;}
.hdr-tools{display:flex;align-items:center;gap:6px;margin-left:10px;flex:0 0 auto;}
body[data-tab="overview"] .hdr-tools{position:absolute;top:16px;right:18px;margin:0;}
.ht-btn{font:inherit;font-size:.84rem;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);border-radius:99px;padding:6px 12px;cursor:pointer;white-space:nowrap;line-height:1.2;}
.ht-btn:hover{border-color:var(--cp-accent);color:var(--cp-accent);}
.ht-btn kbd{font:inherit;font-size:.7rem;color:var(--cp-text-muted);border:1px solid var(--cp-border);border-radius:5px;padding:0 5px;}
.sync-chip.ok .d{color:var(--cp-success);} .sync-chip.busy .d{color:var(--cp-link);} .sync-chip.warn .d{color:var(--cp-warning);} .sync-chip.err .d{color:var(--cp-danger);}
#moreMenu button.arch{color:var(--cp-text-muted);font-size:.86em;border-top:1px solid var(--cp-border);margin-top:4px;}

/* search */
.srch,.r4-modal{position:fixed;inset:0;z-index:100050;background:rgba(0,0,0,.45);display:flex;justify-content:center;align-items:flex-start;padding:8vh 14px 14px;}
.srch[hidden],.r4-modal[hidden]{display:none;}
.srch-box,.r4-box{width:min(680px,100%);max-height:82vh;display:flex;flex-direction:column;background:var(--cp-bg-elevated);color:var(--cp-text);border:1px solid var(--cp-border);border-radius:16px;box-shadow:var(--cp-shadow);overflow:hidden;}
.srch-in{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--cp-border);}
.srch-in input{flex:1;font:inherit;font-size:1.05rem;border:0;background:transparent;color:var(--cp-text);outline:none;min-width:0;}
.srch-x{border:0;background:var(--cp-surface-soft);color:var(--cp-text);border-radius:8px;padding:6px 10px;font:inherit;font-size:.85rem;cursor:pointer;}
.srch-res{overflow:auto;padding:4px 6px 10px;}
.srch-g{font-size:.68rem;text-transform:uppercase;letter-spacing:.07em;color:var(--cp-text-muted);padding:12px 10px 4px;font-weight:700;}
.srch-r{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;font:inherit;border:0;background:none;color:var(--cp-text);padding:8px 10px;border-radius:10px;cursor:pointer;}
.srch-r:hover,.srch-r.sel{background:var(--cp-accent-soft);}
.srch-r .i{font-size:1.05rem;line-height:1.35;flex:0 0 22px;text-align:center;}
.srch-r b{display:block;font-weight:600;font-size:.93rem;line-height:1.3;}
.srch-r small{display:block;color:var(--cp-text-muted);font-size:.78rem;margin-top:1px;line-height:1.3;}
.srch-r mark{background:var(--cp-highlight);color:inherit;border-radius:3px;padding:0 1px;font-weight:700;}
.srch-empty{padding:16px 12px 6px;color:var(--cp-text-muted);font-size:.88rem;}
.srch-sug{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px 10px;}
.srch-sug button{font:inherit;font-size:.82rem;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);border-radius:99px;padding:5px 11px;cursor:pointer;}
.r4-box{padding:18px 18px 16px;gap:10px;}
.r4-box h3{margin:0;font-size:1.05rem;}
.r4-box p{margin:0;font-size:.88rem;color:var(--cp-text-muted);line-height:1.45;}
.r4-box .r4-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;}
.r4-stat{font-size:.92rem;font-weight:600;}

/* phone bottom tab bar + More sheet */
#bbar,#bsheet{display:none;}
@keyframes bsUp{from{transform:translateY(40px);opacity:.3}to{transform:none;opacity:1}}
.bs-grab{width:40px;height:4px;border-radius:4px;background:var(--cp-border-strong);margin:2px auto 12px;opacity:.5;}
.bs-search{display:flex;align-items:center;gap:8px;width:100%;font:inherit;font-size:.95rem;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text-muted);border-radius:12px;padding:11px 14px;margin-bottom:12px;cursor:pointer;text-align:left;}
.bs-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}
.bs-grid button{display:flex;flex-direction:column;align-items:center;gap:5px;font:inherit;font-size:.72rem;font-weight:600;border:1px solid var(--cp-border);background:var(--cp-surface);color:var(--cp-text);border-radius:14px;padding:12px 2px 10px;cursor:pointer;line-height:1.15;text-align:center;}
.bs-grid button .i{font-size:1.4rem;line-height:1;}
.bs-grid button.active{border-color:var(--cp-accent);color:var(--cp-accent);background:var(--cp-accent-soft);}
.bs-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:12px;border-top:1px solid var(--cp-border);font-size:.86rem;}
.bs-row .bs-sync{display:flex;flex-direction:column;min-width:0;} .bs-row .bs-sync small{color:var(--cp-text-muted);font-size:.76rem;}
.seg{display:inline-flex;border:1px solid var(--cp-border);border-radius:10px;overflow:hidden;flex:0 0 auto;}
.seg button{font:inherit;font-size:.8rem;border:0;background:var(--cp-surface);color:var(--cp-text);padding:6px 11px;cursor:pointer;}
.seg button.on{background:var(--cp-accent);color:var(--cp-accent-fg);}
.bs-arch{display:block;margin:12px auto 0;font:inherit;font-size:.78rem;border:0;background:none;color:var(--cp-text-muted);text-decoration:underline;cursor:pointer;}
@media(max-width:700px){
  nav.tabs{display:none !important;}
  #bbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:9000;background:var(--cp-bg-elevated);border-top:1px solid var(--cp-border);padding:4px 6px calc(4px + env(safe-area-inset-bottom));box-shadow:0 -4px 18px rgba(0,0,0,.08);}
  #bbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-size:.66rem;font-weight:600;border:0;background:none;color:var(--cp-text-muted);padding:6px 0 4px;border-radius:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;}
  #bbar button .i{font-size:1.3rem;line-height:1.15;filter:grayscale(.7);opacity:.8;}
  #bbar button.active{color:var(--cp-accent);background:var(--cp-accent-soft);} #bbar button.active .i{filter:none;opacity:1;}
  .wrap{padding-bottom:calc(86px + env(safe-area-inset-bottom)) !important;}
  #bsheet:not([hidden]){display:block;position:fixed;inset:0;z-index:8900;}
  .bs-back{position:absolute;inset:0;background:rgba(0,0,0,.42);}
  .bs-panel{position:absolute;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom));background:var(--cp-bg-elevated);border-radius:20px 20px 0 0;padding:10px 14px calc(18px + env(safe-area-inset-bottom));max-height:88vh;overflow:auto;box-shadow:var(--cp-shadow);animation:bsUp .18s ease-out;}
  body header.hero{flex-wrap:nowrap !important;gap:8px !important;} body header.hero h1{font-size:1.12rem !important;} body header.hero .countdown{font-size:.74rem !important;padding:5px 9px !important;margin-left:auto !important;min-width:0;overflow:hidden;text-overflow:ellipsis;}
  .hdr-tools{margin-left:0;}
  .hdr-tools .ht-sync,.hdr-tools .ht-theme{display:none;}
  .hdr-tools .ht-search{padding:6px 9px;} .hdr-tools .ht-search .t,.hdr-tools .ht-search kbd{display:none;}
  body[data-tab="overview"] .hdr-tools{position:static;margin-left:auto;}
  .srch,.r4-modal{padding:0;align-items:stretch;}
  .srch-box{max-height:none;height:100%;border-radius:0;border:0;}
  .srch-in{padding-top:calc(12px + env(safe-area-inset-top));}
  .r4-modal{align-items:flex-end;} .r4-box{border-radius:18px 18px 0 0;max-height:90vh;padding-bottom:calc(18px + env(safe-area-inset-bottom));}
  html,body{overflow-x:clip;}
  /* budget + tickets tables -> cards */
  #blTable,#blTable tbody,.tk-table,.tk-table tbody{display:block;width:100%;border:0;}
  #blTable tr:first-child,.tk-table tr:first-child{display:none;}
  .b-scroll{overflow:visible;}
  #blTable tr,.tk-table tr{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:12px;padding:11px 12px;margin-bottom:8px;}
  #blTable tr.b-need{border-color:rgba(245,158,11,.6);}
  #blTable td,.tk-table td{display:block;border:0 !important;padding:0 !important;text-align:left !important;min-width:0;background:none !important;}
  #blTable td[data-l]::before,.tk-table td[data-l]::before{content:attr(data-l);display:block;font-size:.64rem;text-transform:uppercase;letter-spacing:.06em;color:var(--cp-text-muted);font-weight:700;margin-bottom:2px;}
  #blTable td.bl-label,.tk-table td.bl-label{grid-column:1 / -1;order:-2;font-weight:700;font-size:.95rem;}
  #blTable td.bl-note,.tk-table td.bl-note{grid-column:1 / -1;font-size:.82rem;color:var(--cp-text-muted);}
  #blTable td.bl-note:empty,#blTable td.bl-act:empty{display:none;}
  #blTable td.bl-act{grid-column:1 / -1;}
  #blTable .bnum{width:96px;max-width:100%;}
  #blTable .bstat{max-width:100%;}
}

/* currency folded into budget */
.fx-fold{margin:14px 0 4px;border:1px solid var(--cp-border);border-radius:14px;background:var(--cp-bg-elevated);}
.fx-fold>summary{cursor:pointer;padding:12px 16px;font-weight:700;list-style:none;display:flex;align-items:center;gap:8px;}
.fx-fold>summary::-webkit-details-marker{display:none;}
.fx-fold>summary::after{content:"▾";margin-left:auto;color:var(--cp-text-muted);transition:transform .15s;}
.fx-fold[open]>summary::after{transform:rotate(180deg);}
.fx-fold>summary small{font-weight:400;color:var(--cp-text-muted);font-size:.82rem;}
.fx-fold .fx-in{padding:0 16px 14px;}

/* wallet */
.wl-top{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;background:var(--cp-bg-elevated);border:1px solid var(--cp-border);border-radius:14px;padding:12px 16px;margin-bottom:6px;}
.wl-top p{margin:0;font-size:.86rem;color:var(--cp-text-muted);max-width:720px;line-height:1.45;}
.wl-top .wl-n{font-size:1.15rem;font-weight:700;color:var(--cp-text);white-space:nowrap;}
.wl-top .wl-n small{font-size:.78rem;font-weight:400;color:var(--cp-text-muted);display:block;}
.wl-day{margin:18px 0 8px;font-size:.74rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--cp-text-muted);display:flex;gap:8px;align-items:center;scroll-margin-top:12px;}
.wl-day.today{color:var(--cp-accent);}
.wl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;}
.wl-c{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;}
.wl-c.miss{border-style:dashed;background:transparent;}
.wl-c.past{opacity:.6;}
.wl-h{display:flex;gap:10px;align-items:flex-start;}
.wl-h .i{font-size:1.25rem;line-height:1.25;}
.wl-h .tx{min-width:0;flex:1;}
.wl-h b{display:block;font-size:.94rem;line-height:1.3;}
.wl-h small{display:block;font-size:.78rem;color:var(--cp-text-muted);margin-top:2px;line-height:1.35;}
.wl-st{font-size:.7rem;font-weight:700;white-space:nowrap;padding:3px 8px;border-radius:99px;flex:0 0 auto;}
.wl-st.ok{background:rgba(22,163,74,.14);color:var(--cp-success);}
.wl-st.no{background:var(--cp-surface-soft);color:var(--cp-text-muted);}
.wl-th{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.wl-t{width:72px;height:72px;border-radius:10px;border:1px solid var(--cp-border);overflow:hidden;background:var(--cp-surface-soft);cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:2px;font:inherit;font-size:.62rem;color:var(--cp-text-muted);text-align:center;}
.wl-t img{width:100%;height:100%;object-fit:cover;}
.wl-t .pdf{font-size:1.5rem;line-height:1;}
.wl-t span.nm{max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.wl-add{display:inline-flex;align-items:center;justify-content:center;gap:6px;font:inherit;font-size:.84rem;font-weight:600;border:1px dashed var(--cp-border-strong);background:none;color:var(--cp-accent);border-radius:10px;padding:8px 12px;cursor:pointer;min-height:40px;}
.wl-t+.wl-add,.wl-th .wl-add.sm{width:72px;height:72px;padding:0;font-size:1.3rem;}
.wl-add input{display:none;}
.wl-hint{font-size:.76rem;color:var(--cp-text-muted);}
.wl-v{position:fixed;inset:0;z-index:100060;background:#fff;color:#111;display:flex;flex-direction:column;}
.wl-v[hidden]{display:none;}
.wl-vb{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:calc(10px + env(safe-area-inset-top));border-bottom:1px solid #e5e5e5;}
.wl-vb b{flex:1;font-size:.95rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.wl-vb button,.wl-vb a{font:inherit;font-size:.85rem;border:1px solid #d4d4d4;background:#fff;color:#111;border-radius:8px;padding:7px 11px;cursor:pointer;text-decoration:none;white-space:nowrap;}
.wl-vc{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px;}
.wl-vc img{max-width:100%;max-height:100%;object-fit:contain;}
.wl-vc iframe{width:100%;height:100%;border:0;}
.wl-vf{padding:8px 12px calc(12px + env(safe-area-inset-bottom));font-size:.8rem;color:#555;text-align:center;}
.wl-chip{display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:.72rem;font-weight:700;border:1px solid var(--cp-border);border-radius:99px;padding:2px 9px;margin-top:5px;color:var(--cp-text-muted);background:var(--cp-surface);cursor:pointer;}
.wl-chip.ok{color:var(--cp-success);border-color:rgba(22,163,74,.4);}
.wl-chip.miss{color:#a16207;border-color:rgba(245,158,11,.5);}
html[data-theme="dark"] .wl-chip.miss{color:var(--cp-warning);}
.wl-today{background:var(--cp-surface);border:1px solid var(--cp-border);border-radius:14px;padding:10px 12px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.wl-today>b{font-size:.86rem;margin-right:4px;}
.wl-tb{font:inherit;font-size:.84rem;border:1px solid var(--cp-border);background:var(--cp-bg-elevated);color:var(--cp-text);border-radius:10px;padding:8px 12px;cursor:pointer;}
.wl-tb.miss{border-style:dashed;color:var(--cp-text-muted);}
@media(max-width:700px){ .wl-grid{grid-template-columns:1fr;} }

/* dark-mode touch-ups for hard-coded colors */
html[data-theme="dark"] .mc.fee,html[data-theme="dark"] .bs.todo,html[data-theme="dark"] .lg-tag.meat{color:#fca5a5;}
html[data-theme="dark"] .mc.prepaid{color:#fdba74;}
html[data-theme="dark"] .mc.unknown,html[data-theme="dark"] .bs.atmeal,html[data-theme="dark"] .bs.payday,html[data-theme="dark"] .lg-tag.ask,html[data-theme="dark"] .hc-pay .due,html[data-theme="dark"] .dh-wx .wx-tip{color:#fcd34d !important;}
html[data-theme="dark"] .pill.payday,html[data-theme="dark"] .bs.partial,html[data-theme="dark"] .bs.property,html[data-theme="dark"] .leg .lg.payday,html[data-theme="dark"] .ev.payday .st{color:#5eead4;}
html[data-theme="dark"] .td-next .td-btn{background:var(--cp-accent-fg);color:var(--cp-accent);border-color:var(--cp-accent-fg);}
html[data-theme="dark"] .td-next{color:var(--cp-accent-fg);}
html[data-theme="dark"] .leaflet-tile-pane{filter:brightness(.85) contrast(1.05);}
${GAMES_CSS}
${CALM_CSS}
${gateStyle}
</style>
</head>
<body>
${gateBody}
<div class="wrap">
  <header class="hero">
    <h1>${data.meta.title}</h1>
    <div class="sub">${data.meta.subtitle}</div>
    <div class="meta">
      <span><b>${data.meta.nights} nights</b></span>
      <span>In: <b>${data.meta.flyIn}</b></span>
      <span>Out: <b>${data.meta.flyOut}</b></span>
      <span>${data.meta.travelers}</span>
    </div>
    <div class="countdown" id="countdown"></div>
    <div class="progressbars" id="progress"></div>
  </header>

  <nav class="tabs" id="tabs"></nav>

  <section class="panel active" data-tab="today"><div id="todayRoot"></div></section>
  <section class="panel" data-tab="wallet"><h2 class="sec">🎟 Ticket wallet</h2><div id="walletRoot"></div></section>
  <section class="panel" data-tab="help"><h2 class="sec">🆘 Help & emergencies</h2><div id="helpRoot"></div></section>
  <section class="panel" data-tab="overview"><h2 class="sec">Cities &amp; route</h2><div class="cards" id="cityCards"></div>
    <div class="ov-grid">
      <div><h2 class="sec" style="margin-top:18px">Needs attention</h2><div id="ovActions"></div></div>
      <div><h2 class="sec" style="margin-top:18px">Stays</h2><div id="ovHotels"></div></div>
    </div>
    <h2 class="sec" style="margin-top:20px">💸 Costs money if missed</h2><div class="mc-intro">Every booking where a no-show, late cancel or missed slot costs money. Red = card held / no-show fee · orange = already paid (lost if missed) · amber dashed = terms not confirmed, check the confirmation.</div><div id="ovMissCost"></div>
    <h2 class="sec" style="margin-top:20px">Confirmed reservations</h2><div id="ovBooked"></div>
    <h2 class="sec" style="margin-top:20px">Flights</h2><div id="flightList"></div></section>
  <section class="panel" data-tab="itinerary">
    <div class="itin-top"><div class="filterbar" id="itinFilter"></div><div class="itin-mode" id="itinMode"></div></div>
    <div class="day-strip" id="dayStrip"></div>
<div id="itin"></div></section>
  <section class="panel" data-tab="suggest"><h2 class="sec">Fill your open slots</h2>
    <div class="itin-meta"><span>Pick an option for each open slot, then <b>Commit</b> to write your choices into <b>trip-data.json</b>. Committed picks drop straight into your day-by-day plan on the next rebuild.</span></div>
    <div class="sg-toolbar">
      <button id="sgCommit" class="btn-mini" type="button" title="Write your selections into trip-data.json (grant file access once)">✓ Commit selections</button>
      <button id="sgReset" class="btn-mini alt" type="button" style="display:none">↺ Reset unsaved</button>
      <span id="sgDirty" class="dirty"></span>
    </div>
    <div id="suggestWrap"></div></section>
  <section class="panel" data-tab="hotels"><h2 class="sec">Lodging — ${data.hotels.length} stay${data.hotels.length === 1 ? "" : "s"}</h2><div id="hotelCards" class="tc-wrap"></div></section>
  <section class="panel" data-tab="trains"><h2 class="sec">Trains & transfers</h2><div id="trainCards" class="tc-wrap"></div></section>
  <section class="panel" data-tab="dining"><h2 class="sec">🍽 Dining</h2>
    <div class="filterbar" id="dineFilter"></div>
    <div id="dineRoot">
    <h3 class="dn-h">📅 Reservations &amp; to book</h3><div id="dineBooked" class="dn-grid"></div>
    <h3 class="dn-h">🍢 Taste journal <span class="b-sub" id="dineTasteCount"></span></h3><div class="itin-meta"><span>Walk-in local bites — no booking. Tick ✓ when you've had it, rate it ★ and add a note (shared between your phones once sync is on — ☁ in the header / More).</span></div><div id="dineTaste" class="dn-grid"></div>
    <h3 class="dn-h">💡 Other ideas &amp; optional splurges</h3><div id="dineIdeas" class="dn-grid"></div>
    </div></section>
  <section class="panel" data-tab="shopping"><h2 class="sec">🛍 Shopping targets</h2>
    <div class="itin-meta"><span>Things to notice, browse, or buy if they feel right — not obligations. Tap ✓ when covered. Gold note: ask karat, exact gram weight, retail price, and VAT refund before deciding.</span></div>
    <div id="shopStrip"></div></section>
  <section class="panel" data-tab="pack"><h2 class="sec">🧳 Packing checklist</h2>
    <div id="pkTop"></div>
    <div id="pkBody" class="pc-wrap"></div>
    <div class="pk-add"><b>＋ Add item</b>
      <input id="pkNew" type="text" placeholder="e.g. hair straightener">
      <input id="pkQty" type="text" inputmode="numeric" placeholder="qty" style="width:60px;flex:0 0 60px">
      <select id="pkAddWho">${packWhoOptions()}</select>
      <select id="pkSec"></select>
      <button class="btn-mini" id="pkAddBtn" type="button">Add</button></div>
    <div class="foot" style="margin-top:10px;text-align:left">☑ = packed · tap a number to change the quantity · 🛒 = need to buy. Ticks and quantities sync between your phones automatically once sync is on (☁ in the header / More); 💾 makes quantity changes the permanent default. <button class="btn-mini alt" id="pkReset" type="button">↺ Untick everything</button></div></section>
  <section class="panel" data-tab="fx"><h2 class="sec">💱 Currency</h2>
    <div class="fx-status"><span class="fx-dot" id="fxDot"></span><span id="fxStatus">Loading live rates…</span><button class="btn-mini alt" id="fxRefresh" type="button">↻ Refresh</button></div>
    <div class="fx-grid" id="fxCards"></div>
    <div id="fxCheat" class="fx-cheat"></div>
    <h2 class="sec" style="margin-top:22px">Calculator</h2>
    <div class="fx-calc">
      <div class="fx-row"><input id="fxAmt" type="text" inputmode="decimal" value="100" aria-label="Amount"><select id="fxFrom" aria-label="From currency"></select></div>
      <div class="fx-row"><button class="fx-swap" id="fxSwap" type="button" title="Swap">⇅ swap</button><span style="color:var(--cp-text-muted)">to</span><select id="fxTo" aria-label="To currency"></select></div>
      <div class="fx-out" id="fxOut">—</div>
      <div class="fx-all" id="fxAll"></div>
      <div class="fx-chips" id="fxChips"></div>
    </div>
    <div class="foot" style="margin-top:10px;text-align:left">Mid-market reference rates, pulled live in your browser each time this tab opens (and every 30 min while open). Your card or ATM rate will typically be ~0–3% worse — always choose to pay in the <b>local currency</b>, never "in USD", when a terminal asks.</div></section>
  <section class="panel" data-tab="lang"><h2 class="sec">🗣 Language</h2>
    <div class="lg-today" id="lgToday"></div>
    <div class="lg-bar" id="lgBar"></div>
    <div class="lg-where" id="lgWhere"></div>
    <div class="filterbar" id="lgMode"><button data-m="phrases" class="active">Phrasebook</button><button data-m="local">✨ Say it like a local</button><button data-m="resv">My reservation scripts</button><button data-m="menu">Menu decoder</button><button data-m="practice">Practice</button><button data-m="tips">Etiquette &amp; tools</button></div>
    <div id="lgBody"></div>
    <div class="foot" style="margin-top:12px;text-align:left">🔊 plays the phrase with your phone's built-in voice (🐢 = slow). ⤢ shows it full-screen to hand to a waiter or ticket agent. Pronunciations are simplified English spellings, with the stressed part in CAPS.</div></section>
  <section class="panel" data-tab="games"><h2 class="sec">🎲 Games</h2><div id="gamesRoot"></div></section>
  <section class="panel" data-tab="decisions"><h2 class="sec">Open decisions</h2><div id="decList"></div>
    <h2 class="sec" style="margin-top:20px">Timed tickets</h2><div id="ticketList"></div></section>
  <section class="panel" data-tab="budget"><h2 class="sec">Budget</h2>
    <div class="progressbars" id="budgetCards"></div>
    <div class="b-fx" id="bFx"></div>
    <div class="ov-grid b-grid">
      <div class="b-upcol"><h2 class="sec" style="margin-top:18px">📅 Still to pay, by date</h2><div id="bUpcoming"></div></div>
      <div><h2 class="sec" style="margin-top:18px">⚠️ Needs attention</h2><div id="bAttn"></div>
        <h2 class="sec" style="margin-top:18px">🧾 Log a spend</h2>
        <div class="b-log">
          <input id="lgAmt" type="text" inputmode="decimal" placeholder="Amount">
          <select id="lgCur">${spendCurOptions()}</select>
          <input id="lgLabel" type="text" placeholder="What (e.g. socca + rosé)">
          <select id="lgBucket"></select>
          <input id="lgDate" type="date">
          ${CFG.splitCosts ? splitSelectors() : ""}
          <button id="lgAdd" class="btn-mini" type="button">＋ Log it</button>
        </div>
        <div id="bSpendList"></div>${CFG.splitCosts ? '<h2 class="sec" style="margin-top:18px">🤝 Who owes whom</h2><div id="bSettle"></div>' : ""}</div>
    </div>
    <h2 class="sec" style="margin-top:20px">By category</h2>
    <div id="budgetCat"></div>
    <h2 class="sec" style="margin-top:20px">Line items</h2>
    <div class="filterbar" id="budgetFilter"></div>
    <div class="budget-toolbar">
      <button id="bExport" class="btn-mini" type="button" title="Sync your budget edits and logged spends to the live site">💾 Save to site</button>
      <button id="bReset" class="btn-mini alt" type="button" style="display:none">↺ Discard device changes</button>
      <span id="bDirty" class="dirty"></span>
      <span class="hint">Change a status from its dropdown · ✓ Paid locks Paid = Final cost · edits stay on this device until you Save</span>
    </div>
    <div id="bSaveHelp" class="b-help" hidden>
      <b>This device isn't connected to the site yet.</b> Your edits are safe: they're kept on this device and keep showing here. To push them to the live site (so your other devices see them), connect once:
      <ol><li>On GitHub: Settings → Developer settings → <b>Fine-grained tokens</b> → Generate new token.</li>
      <li>Repository access: <b>Only select repositories → ${esc(REPO_NAME)}</b>. Permissions: <b>Contents → Read and write</b>. Pick an expiry after the trip (e.g. Dec 31).</li>
      <li>Copy the token, then tap <b>Connect &amp; save</b> and paste it. It's stored only on this device.</li></ol>
      <div class="lc-row"><button id="bConnect" class="btn-mini" type="button">🔗 Connect &amp; save</button><button id="bHelpClose" class="btn-mini alt" type="button">Not now</button>
      <span class="b-sub">Or just tell Scout what changed and it'll update the site for you.</span></div>
    </div>
    <div id="budgetLines"></div>
    <div class="foot" id="budgetNote" style="margin-top:10px;text-align:left"></div></section>
  <section class="panel" data-tab="edit"><h2 class="sec">Edit &amp; sync</h2><div id="editRoot"></div></section>

  <div class="foot">Single source of truth: <b>trip-data.json</b> · last updated ${data.meta.lastUpdated} · rebuild with <code>node trip.js build ${esc(TRIP_NAME)}</code></div>
</div>

<div id="mapModal" class="map-modal" hidden><div class="map-modal-inner"><button id="mapModalClose" class="map-modal-x" title="Close (Esc)">✕</button><div id="mapModalMap"></div></div></div>

<script>
const SL = ${JSON.stringify(STATUS_LABEL)};
const BAKED_RAW = ${JSON.stringify(rawText)};
const CFG = ${JSON.stringify(clientCfg())};
const GH = { on:!!CFG.github, owner:CFG.github?CFG.github.owner:"", repo:CFG.github?CFG.github.repo:"", branch:CFG.github?CFG.github.branch:"main", path:CFG.github?CFG.github.path:"trip-data.json", rawBase:"https://raw.githubusercontent.com" };
/* People & groups helper (any number of travelers). The first two people keep the legacy storage keys m/n. */
const PPL=(function(){
  var P=CFG.people||[], G=CFG.groups||[];
  function byId(id){ return P.find(function(p){ return p.id===id; })||null; }
  function group(id){ return G.find(function(g){ return g.id===id; })||null; }
  function inGroup(gid){ return P.filter(function(p){ return p.group===gid; }); }
  function key(p){ var i=P.indexOf(p); return i===0?"m":i===1?"n":"p:"+p.id; }
  function resolve(who){
    if(who==null||who===""||who==="both"||who==="all"||who==="everyone") return P.slice();
    if(Array.isArray(who)){ var out=[]; who.forEach(function(w){ resolve(w).forEach(function(p){ if(out.indexOf(p)<0) out.push(p); }); }); return out; }
    var p=byId(who); if(p) return [p];
    if(group(who)) return inGroup(who);
    return P.slice();
  }
  function label(who){
    if(who==null||who===""||who==="both"||who==="all"||who==="everyone") return "";
    if(Array.isArray(who)) return who.map(label).join(" + ");
    var p=byId(who); if(p) return p.name; var g=group(who); if(g) return g.name; return String(who);
  }
  function me(){ try{ return localStorage.getItem("${SP}me")||""; }catch(e){ return ""; } }
  function setMe(id){ try{ if(id) localStorage.setItem("${SP}me",id); else localStorage.removeItem("${SP}me"); }catch(e){} }
  function involves(who,pid){ if(!pid) return true; return resolve(who).some(function(p){ return p.id===pid; }); }
  return {all:P, groups:G, byId:byId, group:group, inGroup:inGroup, key:key, resolve:resolve, label:label, me:me, setMe:setMe, involves:involves};
})();
/* "Viewing as" picker for trips with 3+ people: dims plans that don't involve you and defaults your packing list. */
document.addEventListener("app:booted",function(){
  if(PPL.all.length<3||document.getElementById("mePick")) return;
  var h=document.querySelector("header.hero .meta")||document.querySelector("header.hero"); if(!h) return;
  var me=PPL.me(), e=function(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"); };
  var l=document.createElement("label"); l.className="me-pick";
  l.innerHTML='👤 Viewing as <select id="mePick"><option value="">Everyone</option>'+PPL.groups.map(function(g){ return '<optgroup label="'+e(g.name)+'">'+PPL.inGroup(g.id).map(function(p){ return '<option value="'+e(p.id)+'"'+(p.id===me?' selected':'')+'>'+e(p.name)+'</option>'; }).join("")+'</optgroup>'; }).join("")+PPL.all.filter(function(p){ return !p.group; }).map(function(p){ return '<option value="'+e(p.id)+'"'+(p.id===me?' selected':'')+'>'+e(p.name)+'</option>'; }).join("")+'</select>';
  h.appendChild(l);
  l.querySelector("select").addEventListener("change",function(){ PPL.setMe(this.value); try{ localStorage.removeItem("${SP}pack_view"); }catch(x){} location.reload(); });
});
let RAWTEXT = BAKED_RAW;
let RAWDATA = JSON.parse(BAKED_RAW);
let DATA = null;
function __clone(o){ return JSON.parse(JSON.stringify(o)); }
function applyChoicesClient(d){
  const ch=d.choices||{};
  const parseT=t=>{ const m=String(t||"").match(/(\\d{1,2}):(\\d{2})\\s*([ap])/i); if(!m)return -1; let h=parseInt(m[1],10)%12; if(/p/i.test(m[3]))h+=12; return h*60+parseInt(m[2],10); };
  const touched=new Set();
  (d.suggestions||[]).forEach(s=>{
    if(s.apply===false) return;
    const optId=ch[s.id]; if(!optId||optId==="skip"||optId==="none") return;
    const opt=(s.options||[]).find(o=>o.id===optId); if(!opt) return;
    const day=(d.days||[]).find(x=>x.date===s.date); if(!day) return;
    const prefix=s.kind==="museum"?"":(/lunch/i.test(s.slot)?"Lunch: ":(/dinner/i.test(s.slot)?"Dinner: ":""));
    const text=prefix+opt.label+(opt.desc?" — "+opt.desc:"");
    const status=s.commitStatus||"book";
    const ex=day.items.find(i=>i.time===s.time);
    if(ex){ ex.text=text; ex.status=status; } else { day.items.push({time:s.time,text:text,status:status}); touched.add(day); }
  });
  touched.forEach(day=>day.items.sort((a,b)=>parseT(a.time)-parseT(b.time)));
  return d;
}
const pill = s => '<span class="pill '+s+'">'+(SL[s]||s)+'</span>';
function tripNow(){
  var a=null; try{ a=new URLSearchParams(location.search).get("asof"); }catch(e){}
  var d=a?new Date(a.length<=10?a+"T09:00:00":a):new Date(); if(isNaN(d)) d=new Date();
  var p=function(n){ return (n<10?"0":"")+n; };
  return {iso:d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()), min:d.getHours()*60+d.getMinutes(), simulated:!!a};
}
function duringTrip(iso){ return iso>=DATA.meta.startDate && iso<=DATA.meta.endDate; }
const MC_ICON = {fee:"💸",prepaid:"💳",unknown:"❓"};
const mcBadge = m => (m&&m.risk&&m.risk!=="none") ? '<span class="mc '+m.risk+'" title="'+String(m.note||"").replace(/"/g,"&quot;")+'">'+MC_ICON[m.risk]+' '+m.label+'</span>' : '';
const fmt = iso => new Date(iso+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});

function boot(){
/* countdown */
(function(){
  if(tripNow().simulated){
    const b=document.createElement("div"); b.className="sim-banner";
    const n=new Date((new URLSearchParams(location.search).get("asof")||"").length<=10?(new URLSearchParams(location.search).get("asof")+"T09:00"):new URLSearchParams(location.search).get("asof"));
    b.innerHTML='👀 Preview mode — the site is pretending it’s <b>'+n.toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+'</b> <a href="'+location.pathname+location.hash+'">Exit preview ✕</a>';
    document.body.prepend(b);
  }
})();
(function(){
  const T = tripNow().iso;
  const days = Math.round((new Date(DATA.meta.startDate+"T12:00:00") - new Date(T+"T12:00:00"))/86400000);
  const el = document.getElementById("countdown");
  const di = DATA.days.findIndex(d=>d.date===T);
  el.textContent = days > 0 ? "✈  " + days + " day" + (days===1?"":"s") + " to departure" : (days===0 ? "✈  Departure day!" : (di>=0 ? "🧭 Day " + (di+1) + " of " + DATA.days.length + " · " + DATA.days[di].city : "🏠 Welcome home"));
})();

/* progress bars */
(function(){
  const done = a => a.filter(x=>x.status==="booked").length;
  const need = a => a.filter(x=>["to_book","later","open"].includes(x.status)).length;
  const rows = [
    ["Flights", done(DATA.flights), DATA.flights.length],
    ["Hotels", DATA.hotels.filter(h=>h.status==="booked").length, DATA.hotels.length],
    ["Trains", DATA.trains.filter(t=>t.status==="booked").length, DATA.trains.filter(t=>["to_book","booked","later"].includes(t.status)).length],
    ["Reservations", DATA.dining.filter(d=>d.status==="booked").length, DATA.dining.filter(d=>["to_book","booked"].includes(d.status)).length],
    ["Decisions", DATA.decisions.filter(d=>d.status!=="open").length, DATA.decisions.length]
  ];
  document.getElementById("progress").innerHTML = rows.filter(r=>r[2]>0).map(([lbl,d,t])=>{
    const pct = t? Math.round(d/t*100):0;
    return '<div class="pcard"><div class="lbl">'+lbl+'</div><div class="val">'+d+' / '+t+'</div><div class="bar"><i style="width:'+pct+'%"></i></div></div>';
  }).join("");
})();

/* tabs — primary row + "More" menu (compact single row on phones) */
const __showTab = t => CFG.hideTabs.indexOf(t[0])<0;
const PRIMARY_TABS = [["today","Today"],["itinerary","Itinerary"],["trains","Trains"],["hotels","Hotels"],["dining","Dining"],["lang","Language"],["games","Games"],["help","Help"],["calm","🫶 Calm"]].filter(__showTab);
const MORE_TABS = [["wallet","Ticket wallet"],["overview","Overview"],["shopping","Shopping"],["pack","Packing"],["budget",CFG.currencies.length?"Budget & currency":"Budget"],["decisions","Decisions"],["edit","Edit"],["suggest","Suggestions (archived)"]].filter(__showTab);
const TABS = PRIMARY_TABS.concat(MORE_TABS);
const nav = document.getElementById("tabs");
nav.innerHTML = PRIMARY_TABS.map(([id,l],i)=>'<button data-t="'+id+'"'+(i===0?' class="active"':'')+'>'+l+'</button>').join("")+'<button class="nav-more" id="navMore" type="button" aria-haspopup="true">More ▾</button>';
const moreMenu = document.createElement("div");
moreMenu.className="more-menu"; moreMenu.id="moreMenu"; moreMenu.hidden=true;
moreMenu.innerHTML = MORE_TABS.map(([id,l])=>'<button data-t="'+id+'"'+(id==="suggest"?' class="arch"':'')+'>'+l+'</button>').join("");
document.body.appendChild(moreMenu);
function activateTab(id){
  if(id==="calm"){ if(window.__calmOpen) window.__calmOpen(); return; }
  document.querySelectorAll("nav.tabs button[data-t], #moreMenu button[data-t]").forEach(x=>x.classList.toggle("active",x.dataset.t===id));
  const mo=MORE_TABS.find(m=>m[0]===id), mb=document.getElementById("navMore");
  if(mb){ mb.classList.toggle("active",!!mo); mb.textContent=mo?mo[1]+" ▾":"More ▾"; }
  moreMenu.hidden=true;
  document.querySelectorAll("section.panel").forEach(p=>p.classList.toggle("active",p.dataset.tab===id));
  document.body.setAttribute("data-tab",id);
  location.hash = id;
  const ab=nav.querySelector("button.active"); if(ab&&ab.scrollIntoView){ try{ nav.scrollTo({left:ab.offsetLeft-nav.clientWidth/2+ab.offsetWidth/2,behavior:"smooth"}); }catch(e){} }
  if(id==="itinerary"&&window.__itinInvalidate){ setTimeout(window.__itinInvalidate,60); }
  if(id==="itinerary"&&window.__itinOnShow){ setTimeout(window.__itinOnShow,30); }
  if(id==="lang"&&window.__langRender){ window.__langRender(); }
  if(id==="pack"&&window.__packRender){ window.__packRender(); }
  if(id==="games"&&window.__gamesRender){ window.__gamesRender(); }
  try{ document.dispatchEvent(new CustomEvent("tab:shown",{detail:id})); }catch(e){}
}
window.__activateTab=function(id){ if(id==="calm"){ if(window.__calmOpen) window.__calmOpen(); return; } if(id==="fx"){ activateTab("budget"); setTimeout(function(){ var f=document.getElementById("fxFold"); if(f){ f.open=true; f.scrollIntoView({behavior:"smooth",block:"start"}); } },80); return; } activateTab(id); };
nav.addEventListener("click", e=>{
  const b = e.target.closest("button"); if(!b) return;
  if(b.id==="navMore"){
    if(!moreMenu.hidden){ moreMenu.hidden=true; return; }
    const r=b.getBoundingClientRect(); moreMenu.hidden=false;
    const w=moreMenu.offsetWidth||220, mh=moreMenu.offsetHeight||340;
    const below=window.innerHeight-r.bottom-8;
    moreMenu.style.top=Math.round(below>=mh+6?r.bottom+6:Math.max(8,r.top-mh-6))+"px";
    moreMenu.style.left=Math.round(Math.max(8,Math.min(r.right-w,window.innerWidth-w-8)))+"px";
    return;
  }
  activateTab(b.dataset.t);
});
moreMenu.addEventListener("click", e=>{ const b=e.target.closest("button[data-t]"); if(b){ activateTab(b.dataset.t); window.scrollTo({top:0,behavior:"smooth"}); } });
document.addEventListener("click", e=>{ if(!moreMenu.hidden && !e.target.closest("#moreMenu") && !e.target.closest("#navMore")) moreMenu.hidden=true; });
window.addEventListener("resize", ()=>{ moreMenu.hidden=true; });
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g,"");
function goTo(tab,id){
  activateTab(tab);
  if(id){ setTimeout(()=>{ const el=document.getElementById(id); if(el){ el.scrollIntoView({behavior:"smooth",block:"center"}); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); } }, 70); }
  window.scrollTo({top:0,behavior:"smooth"});
}
function goItin(city){
  activateTab("itinerary");
  if(window.__itin) window.__itin(city);
  window.scrollTo({top:0,behavior:"smooth"});
}

/* overview: deep-link delegation (data-goitin / data-nav-tab + data-nav-id) */
document.addEventListener("click", e=>{
  const gl=e.target.closest("[data-golang]"); if(gl){ if(window.__langSet) window.__langSet(gl.getAttribute("data-golang")); activateTab("lang"); window.scrollTo({top:0,behavior:"smooth"}); return; }
  const gi=e.target.closest("[data-goitin]"); if(gi){ goItin(gi.getAttribute("data-goitin")); return; }
  const el=e.target.closest("[data-nav-tab]"); if(el){ goTo(el.getAttribute("data-nav-tab"), el.getAttribute("data-nav-id")||null); }
});

/* overview: city cards (clickable → itinerary filtered) */
document.getElementById("cityCards").innerHTML = DATA.segments.map(s=>
  '<div class="card clickable" data-goitin="'+s.city+'"><h3>'+s.flag+' '+s.city+'</h3><div class="role">'+s.role+'</div>'+
  '<div class="dates">'+fmt(s.checkin)+' – '+fmt(s.checkout)+' · '+s.nights+'n</div>'+
  '<div class="blurb">'+s.blurb+'</div></div>').join("");

/* overview: needs attention (clickable deep-links) */
(function(){
  const acts=[];
  DATA.hotels.forEach(h=>{ if(h.status!=="booked") acts.push({icon:"🏨",t:"Book "+h.city+" hotel",s:h.dates+" · "+h.nights+"n",tab:"hotels",id:"hotel-"+slug(h.city)}); });
  DATA.tickets.forEach((t,i)=>{ if(t.status!=="booked") acts.push({icon:"🎟️",t:t.item,s:"Book — "+t.date,tab:"decisions",id:"ticket-"+i}); });
  const trBook=DATA.trains.filter(t=>t.status==="to_book").length;
  if(trBook) acts.push({icon:"🚆",t:"Book "+trBook+" train legs",s:"advance cross-border fares",tab:"trains",id:""});
  DATA.dining.forEach((d,i)=>{ if(d.tier==="ANNIV" && d.status!=="booked") acts.push({icon:"🥂",t:"Anniversary dinner — "+d.name,s:d.when+" · "+d.booking,tab:"dining",id:"dine-"+i}); });
  DATA.decisions.forEach(d=>{ if(d.status==="open") acts.push({icon:"❓",t:d.q,s:"Open decision",tab:"decisions",id:"decision-"+d.id}); });
  document.getElementById("ovActions").innerHTML = acts.length ? acts.map(a=>
    '<div class="act" data-nav-tab="'+a.tab+'"'+(a.id?' data-nav-id="'+a.id+'"':'')+'><span class="ai">'+a.icon+'</span><span class="abody"><span class="at">'+a.t+'</span><span class="as">'+a.s+'</span></span><span class="go">→</span></div>').join("")
    : '<div class="foot" style="text-align:left">All caught up — nothing outstanding. 🎉</div>';
})();

/* overview: stays quick list (clickable → hotels row) */
document.getElementById("ovHotels").innerHTML = DATA.hotels.map(h=>
  '<div class="ovrow" data-nav-tab="hotels" data-nav-id="hotel-'+slug(h.city)+'"><span class="oc">'+h.city+'</span><span class="om">'+(h.name||'— to book —')+'</span>'+pill(h.status)+'<span class="go">→</span></div>').join("");

/* overview: costs money if missed (clickable → source row) */
(function(){
  const el=document.getElementById("ovMissCost"); if(!el) return;
  const rows=[];
  const add=(arr,tab,idf,name,when)=>(arr||[]).forEach((x,i)=>{ const m=x.missCost; if(m&&m.risk&&m.risk!=="none") rows.push({m:m,tab:tab,id:idf(x,i),name:name(x),when:when(x),sort:m.sort||"9999"}); });
  add(DATA.dining,"dining",(x,i)=>"dine-"+i,x=>x.name+" — "+x.city,x=>x.when);
  add(DATA.hotels,"hotels",x=>"hotel-"+slug(x.city),x=>x.name+" — "+x.city,x=>x.dates);
  add(DATA.trains,"trains",x=>"train-"+x.n,x=>"🚆 "+x.route,x=>x.date);
  add(DATA.tickets,"decisions",(x,i)=>"ticket-"+i,x=>x.item,x=>x.date);
  add(DATA.flights,"overview",x=>"",x=>"✈ "+x.leg,x=>x.dates);
  rows.sort((a,b)=>String(a.sort).localeCompare(String(b.sort)));
  el.innerHTML = rows.length ? rows.map(r=>'<div class="mc-row" data-nav-tab="'+r.tab+'"'+(r.id?' data-nav-id="'+r.id+'"':'')+'><span class="mcd">'+r.when+'</span><span class="mcn"><b>'+r.name+'</b>'+(r.m.note?'<small>'+r.m.note+'</small>':'')+'</span>'+mcBadge(r.m)+'</div>').join("")
    : '<div class="foot" style="text-align:left">Nothing flagged.</div>';
})();

/* overview: confirmed reservations (clickable → dining row) */
(function(){
  const booked=[];
  DATA.dining.forEach((d,i)=>{ if(d.status==="booked") booked.push({t:d.name,s:d.city+" · "+d.when,tab:"dining",id:"dine-"+i}); });
  document.getElementById("ovBooked").innerHTML = booked.length ? booked.map(b=>
    '<div class="ovrow" data-nav-tab="'+b.tab+'" data-nav-id="'+b.id+'"><span class="oc">✅</span><span class="om"><b>'+b.t+'</b> — '+b.s+'</span><span class="go">→</span></div>').join("")
    : '<div class="foot" style="text-align:left">No confirmed dining reservations yet.</div>';
})();

/* overview: flights */
document.getElementById("flightList").innerHTML =
  '<table><tr><th>Leg</th><th>When</th><th>Carrier</th><th>Detail</th><th>Status</th></tr>'+
  DATA.flights.map(f=>'<tr><td><b>'+f.leg+'</b><br><span class="tier">'+f.dir+'</span>'+(f.who?' <span class="who-chip">👥 '+PPL.label(f.who)+'</span>':'')+'</td><td>'+f.dates+'</td><td>'+f.carrier+'</td><td>'+f.detail+'</td><td>'+pill(f.status)+'</td></tr>').join("")+'</table>';

/* itinerary — city filter + horizontal filtered view */
(function(){
  const cityOf=d=>d.cities||[d.base||d.city];
  const bases=[]; DATA.days.forEach(d=>{ cityOf(d).forEach(b=>{ if(bases.indexOf(b)<0) bases.push(b); }); });
  const fb=document.getElementById("itinFilter");
  fb.innerHTML='<button data-c="all" class="active">All days</button>'+bases.map(b=>'<button data-c="'+b+'">'+b+'</button>').join("");
  const wrap=document.getElementById("itin");
  // Derive each day's start hotel = previous day's sleep city (where you woke up).
  (function(){ var prev=null; DATA.days.forEach(function(d){ d.startSleepCity=prev; prev=d.sleepCity||prev; }); })();
  function splitEv(t){
    t=String(t||"");
    if(t.length<=70) return [t,""];
    var seps=[" — "," – ",": "];
    var at=-1, sl=0;
    for(var i=0;i<seps.length;i++){
      var idx=t.indexOf(seps[i]);
      if(idx>=8 && (at<0||idx<at)){ at=idx; sl=seps[i].length; }
    }
    if(at<0) return [t,""];
    var head=t.slice(0,at).trim(), more=t.slice(at+sl).trim();
    if(more.length<16 || head.length<6) return [t,""];
    return [head,more];
  }
  function plainText(s){
    return String(s||"")
      .replace(/<[^>]+>/g," ")
      .replace(/&nbsp;/g," ")
      .replace(/&amp;/g,"&")
      .replace(/\\s+/g," ")
      .trim();
  }
  function shortText(s,n){
    s=plainText(s);
    return s.length>n ? s.slice(0,n-1).trim()+"…" : s;
  }
  function titleCase(s){
    return String(s||"").toLowerCase().replace(/\\b\\w/g,function(c){ return c.toUpperCase(); });
  }
  function foodLabel(d){
    var why=String(d.why||"");
    var m=why.match(/^\\s*<b>(.*?)<\\/b>/i);
    if(m) return plainText(m[1]);
    var p=plainText(why);
    var found=p.match(/(bouillabaisse|pastis(?:\\s*\\+\\s*panisses)?|panisses|navettes|socca|pissaladière|pan-bagnat|barbagiuan|stocafi|panettone|negroni sbagliato|basler läckerli|läckerli|bratwurst|luxemburgerli|pizzoccheri|missoltino|baccalà mantecato|cicchetti|spritz|polpette|choucroute|tarte flambée|lange rote|zürcher geschnetzeltes|veal geschnetzeltes|felchen)/i);
    if(found) return titleCase(found[1]);
    var tier=String(d.tier||"");
    if(/^(PASTIS|NAVETTES|SOCCA|PAN-BAGNAT|GELATO|BARBAGIUAN|MONÉGASQUE|PANETTONE|APERITIVO|LÄCKERLI|BRATWURST|LUXEMBURGERLI|PIZZOCCHERI|MISSOLTINO|CICCHETTI|SPRITZ|POLPETTE)$/i.test(tier)) return titleCase(tier.replace(/-/g," "));
    return null;
  }
  function visibleBullets(it,more){
    if(it && Array.isArray(it.bullets)) return it.bullets.map(function(x){return shortText(x,120);}).filter(Boolean).slice(0,3);
    var txt=plainText(more||"").replace(/\\s*⚠️.*$/,"").trim();
    if(!txt || txt.length<28) return [];
    var chunks=txt
      .replace(/\\s+—\\s+/g,"; ")
      .replace(/\\s+–\\s+/g,"; ")
      .replace(/\\s+\\|\\s+/g,"; ")
      .split(/;\\s+|\\.\\s+|,\\s+then\\s+|\\s+then\\s+|\\s+plus\\s+/i)
      .map(function(x){ return shortText(x,120); })
      .filter(function(x){ return x.length>=12 && !/^backup:/i.test(x); });
    var out=[];
    chunks.forEach(function(x){
      if(out.length<3 && out.indexOf(x)<0) out.push(x);
    });
    return out;
  }
  function dayCode(date){
    var p=String(date||"").split("-");
    return p.length===3 ? (parseInt(p[1],10)+"/"+parseInt(p[2],10)) : "";
  }
  function timeRank(t){
    t=String(t||"").trim().toLowerCase();
    if(!t) return -1;
    if(t==="morning") return 8*60;
    if(t==="noon") return 12*60;
    if(t==="afternoon") return 14*60;
    if(t==="evening") return 18*60;
    var m=t.match(/(\\d{1,2}):(\\d{2})\\s*([ap])/i);
    if(!m) return 9999;
    var h=parseInt(m[1],10)%12; if(m[3].toLowerCase()==="p") h+=12;
    return h*60+parseInt(m[2],10);
  }
  function itemCorpus(d){
    return plainText((d.items||[]).map(function(it){
      return typeof it==="string" ? it : [it.text,it.detail,it.place].join(" ");
    }).join(" "));
  }
  function dayTastes(d){
    var md=dayCode(d.date), corpus=itemCorpus(d), cityLine=String(d.city||"");
    var cities=(d.cities||[]).concat([cityLine]);
    var out=[], seen={};
    (DATA.dining||[]).forEach(function(x){
      var cityHit=cities.some(function(c){ return String(c||"").indexOf(x.city)>=0; }) || cityLine.indexOf(x.city)>=0 || corpus.indexOf(x.name)>=0;
      if(!cityHit) return;
      var when=String(x.when||"");
      var dateHit=md && when.indexOf(md)>=0;
      var textHit=corpus.indexOf(x.name)>=0;
      if(!dateHit && !textHit) return;
      var dish=foodLabel(x);
      if(!dish) return;
      var key=dish+"|"+x.name;
      if(seen[key]) return;
      seen[key]=1;
      out.push({dish:dish,place:x.name,city:x.city,rec:x});
    });
    return out.slice(0,6);
  }
  function shoppingForDay(d){
    var md=dayCode(d.date), corpus=itemCorpus(d), cityLine=String(d.city||"");
    var cities=(d.cities||[]).concat([cityLine]);
    var out=[], seen={};
    (DATA.shopping||[]).forEach(function(x){
      var cityHit=cities.some(function(c){ return String(c||"").indexOf(x.city)>=0 || String(x.city||"").indexOf(c)>=0; }) || cityLine.indexOf(x.city)>=0 || corpus.indexOf(x.place)>=0 || corpus.indexOf(x.target)>=0;
      if(!cityHit) return;
      var when=String(x.when||"");
      var dateHit=md && when.indexOf(md)>=0;
      var textHit=corpus.indexOf(x.place)>=0 || corpus.indexOf(x.target)>=0 || corpus.indexOf(String(x.place||"").split(" / ")[0])>=0;
      if(!dateHit && !textHit) return;
      var key=x.target+"|"+x.place;
      if(seen[key]) return;
      seen[key]=1;
      out.push(x);
    });
    return out.slice(0,6);
  }
  function tasteHtml(d){
    var tastes=dayTastes(d);
    if(!tastes.length) return "";
    return '<div class="day-taste"><b>Taste targets</b>'+tastes.map(function(t){
      return '<span class="taste-chip">'+t.dish+' <span>· '+t.place+'</span></span>';
    }).join("")+'</div>';
  }
  function shoppingHtml(d){
    var shops=shoppingForDay(d);
    if(!shops.length) return "";
    return '<div class="day-shop"><b>Shopping targets</b>'+shops.map(function(s){
      return '<span class="shop-chip '+(s.priority==="high"?"high":"")+'">'+s.target+' <span>· '+s.place+'</span></span>';
    }).join("")+'</div>';
  }
  var NOW=tripNow();
  function PHONE(){ return !!(window.matchMedia&&window.matchMedia("(max-width:640px)").matches); }
  function esc2(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function phoneIn(s){ var m=String(s||"").match(/☎ ?([+0-9][0-9 ()./-]{6,}[0-9])/); return m?m[1].trim():""; }
  function dirHref(it,d){
    if(it.lat!=null&&it.lng!=null) return "https://www.google.com/maps/dir/?api=1&destination="+it.lat+","+it.lng;
    if(it.place) return "https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(it.place+", "+(d&&(d.sleepCity||d.city)||""));
    return "";
  }
  function evLine(it,n,d,cls){
    var badge=n?'<span class="evno">'+n+'</span>':'';
    if(typeof it==="string"){ return '<li class="ev'+(it.indexOf("★")===0?' star':'')+'"><span class="tm"></span><span class="tx"><span class="ev-head">'+badge+it+'</span></span></li>'; }
    const st=it.status||"confirmed";
    const LBL={booked:"✓ booked",book:"to book",to_book:"to book",payday:"pay on day",walk_up:"walk-in",optional:"optional",tentative:"flexible"};
    const lbl=LBL[st]||"";
    var head, more;
    if(it.detail){ head=it.text; more=it.detail; }
    else { var sp=splitEv(it.text); head=sp[0]; more=sp[1]; }
    var hasMore=!!more;
    var whoL=it.who?PPL.label(it.who):"", meId=PPL.me();
    if(whoL) badge+='<span class="who-chip" title="Who this is for">👥 '+esc2(whoL)+'</span>';
    if(it.who&&meId&&!PPL.involves(it.who,meId)) cls=(cls?cls+' ':'')+'not-me';
    var caret=hasMore?'<span class="ev-caret">▸</span>':'';
    var bullets=visibleBullets(it,more).slice(0,2);
    var bulletHtml=bullets.length?'<ul class="ev-sub">'+bullets.map(function(b){return '<li>'+b+'</li>';}).join("")+'</ul>':'';
    var moreHtml=hasMore?'<span class="ev-more">'+more+'</span>':'';
    var acts="", dh=dirHref(it,d), ph=phoneIn((it.text||"")+" "+(it.detail||""));
    if(dh) acts+='<a class="ev-a" target="_blank" rel="noopener" href="'+dh+'" title="Directions">🧭</a>';
    if(ph) acts+='<a class="ev-a" href="tel:'+ph.replace(/[^+0-9]/g,"")+'" title="Call '+esc2(ph)+'">📞</a>';
    return '<li class="ev '+st+(hasMore?' has-more':'')+(cls?' '+cls:'')+'"><span class="tm">'+(it.time||"")+'</span><span class="tx"><span class="ev-head">'+badge+head+caret+'</span>'+(it.missCost?'<div>'+mcBadge(it.missCost)+'</div>':'')+bulletHtml+moreHtml+'</span>'+(lbl?'<span class="st">'+lbl+'</span>':'<span class="st st-none"></span>')+(acts?'<span class="ev-acts">'+acts+'</span>':'')+'</li>';
  }
  function mapLabel(it){ var t=(it.place!=null?it.place:(it.text||"")); t=t.replace(/^★\s*/,""); t=t.split(" — ")[0].split(" – ")[0].split(" (")[0]; return t.slice(0,64); }
  function pickSel(slot){ try{ var m=JSON.parse(localStorage.getItem("${SP}picks")||"{}"); if(m[slot.id]!==undefined) return m[slot.id]; }catch(e){} return slot.selected!=null?slot.selected:null; }
  function pickHtml(slot){
    var sel=pickSel(slot), undecided=(sel==null);
    var selectedOpt=(slot.options||[]).filter(function(o){ return o.id===sel; })[0]||null;
    var summary=selectedOpt
      ? 'Selected: <b>'+selectedOpt.name+'</b>'+(selectedOpt.booking?' · '+shortText(selectedOpt.booking,72):'')
      : 'No pick locked — decide day-of.';
    var pills=slot.options.map(function(o){
      return '<button type="button" class="pick-pill'+(sel===o.id?' sel':'')+'" data-slot="'+slot.id+'" data-opt="'+o.id+'" data-name="'+o.name.replace(/"/g,"&quot;")+'" data-book="'+plainText(o.booking||"").replace(/"/g,"&quot;")+'">'+o.name+(o.booked?' <span class="pick-booked">booked</span>':'')+'</button>';
    }).join("");
    pills+='<button type="button" class="pick-pill decide'+(undecided?' sel':'')+'" data-slot="'+slot.id+'" data-opt="" data-name="Decide day-of" data-book="">Decide day-of</button>';
    var details=slot.options.map(function(o){
      var show=(sel===o.id);   // collapsed by default; only the chosen option expands
      return '<div class="pick-detail'+(show?'':' hide')+'" data-slot="'+slot.id+'" data-opt="'+o.id+'"><b>'+o.name+'</b>'+(o.booking?' · <span class="pick-book">'+o.booking+'</span>':'')+(o.detail?'<div class="pick-why">'+o.detail+'</div>':'')+'</div>';
    }).join("");
    var hint='<div class="pick-hint"'+(undecided?'':' style="display:none"')+'>Tap an option for details</div>';
    return '<div class="pick-slot" data-slot="'+slot.id+'"><div class="pick-head"><span>🔀 '+slot.label+'</span><button type="button" class="pick-toggle">Details</button></div><div class="pick-summary">'+summary+'</div><div class="pick-pills">'+pills+'</div>'+hint+'<div class="pick-details">'+details+'</div></div>';
  }
  function lfSlug(c,n){ return (c+"-"+n).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,""); }
  function lsGet(k){ try{ return JSON.parse(localStorage.getItem(k)||"{}"); }catch(e){ return {}; } }
  function findsHtml(d){
    var t=dayTastes(d), s=shoppingForDay(d); if(!t.length&&!s.length) return "";
    var tk=lsGet("${SP}taste"), sk=lsGet("${SP}shopping"), cards=[];
    t.forEach(function(x){ var id=lfSlug(x.city,x.place), on=!!tk[id];
      cards.push('<div class="lf-c taste'+(on?' done':'')+'"><span class="lf-k">🍴 Taste</span><b class="lf-t">'+esc2(x.dish)+'</b><span class="lf-p">'+esc2(x.place)+'</span><div class="lf-a"><button type="button" class="lf-tick" data-lf="${SP}taste" data-id="'+id+'" data-on="✓ Tried" data-off="Mark tried">'+(on?'✓ Tried':'Mark tried')+'</button><a class="ev-a" target="_blank" rel="noopener" title="Directions" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.place.split(" / ")[0]+" "+x.city)+'">🧭</a></div></div>'); });
    s.forEach(function(x){ var id=lfSlug(x.city,x.target+"-"+x.place), on=!!sk[id], pl=String(x.place||"").split(" / ")[0];
      cards.push('<div class="lf-c buy'+(on?' done':'')+(x.priority==="high"?' hi':'')+'"><span class="lf-k">🛍 Buy'+(x.priority==="high"?' · ★ priority':'')+'</span><b class="lf-t">'+esc2(x.target)+'</b><span class="lf-p">'+esc2(pl)+'</span><div class="lf-a"><button type="button" class="lf-tick" data-lf="${SP}shopping" data-id="'+id+'" data-on="✓ Got it" data-off="Mark bought">'+(on?'✓ Got it':'Mark bought')+'</button><a class="ev-a" target="_blank" rel="noopener" title="Directions" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(pl+" "+x.city)+'">🧭</a></div></div>'); });
    return '<div class="lf"><div class="lf-h">Local finds today</div><div class="lf-row">'+cards.join("")+'</div></div>';
  }
  function extrasHtml(d){
    var lang=window.__langDayHtml?window.__langDayHtml(d):"", i=DATA.days.indexOf(d), prev=i>0?DATA.days[i-1]:null;
    if(prev&&window.__langDayHtml&&window.__langDayHtml(prev)===lang) lang="";
    return (lang?'<div class="day-x">'+lang+'</div>':'')+findsHtml(d);
  }
  function dayBody(d){
    var picks=d.picks||[];
    var byPos={}, tail=[];
    picks.forEach(function(p){ if(typeof p.pos==="number"){ (byPos[p.pos]=byPos[p.pos]||[]).push(p); } else { tail.push(p); } });
    var gi=0, out=extrasHtml(d), ulOpen=false;
    function openUl(){ if(!ulOpen){ out+='<ul class="evs">'; ulOpen=true; } }
    function closeUl(){ if(ulOpen){ out+='</ul>'; ulOpen=false; } }
    function emit(arr){ if(!arr||!arr.length) return; closeUl(); out+=arr.map(pickHtml).join(""); }
    Object.keys(byPos).map(Number).filter(function(k){return k<0;}).sort(function(a,b){return a-b;}).forEach(function(k){ emit(byPos[k]); });
    var displayItems=(d.items||[]).map(function(it,idx){ return {it:it,idx:idx,rank:timeRank(it&&typeof it==="object"?it.time:"")}; })
      .sort(function(a,b){ return (a.rank-b.rank)||(a.idx-b.idx); });
    var live=(d.date===NOW.iso&&duringTrip(NOW.iso)), nxIdx=-1;
    if(live){ for(var q=0;q<displayItems.length;q++){ var r=displayItems[q].rank; if(r>=0&&r<9999&&r>=NOW.min-10){ nxIdx=q; break; } } }
    displayItems.forEach(function(w,q){
      var it=w.it, idx=w.idx, cls="";
      if(live&&w.rank>=0&&w.rank<9999){ if(q===nxIdx) cls="nx"; else if(w.rank<NOW.min-10) cls="past"; }
      openUl();
      var n=(it&&typeof it==="object"&&it.lat!=null&&it.lng!=null)?(++gi):0;
      out+=evLine(it,n,d,cls);
      if(byPos[idx]){ emit(byPos[idx]); }
    });
    closeUl();
    emit(tail);
    return out;
  }
  var __hotelByCity=null;
  function hotelByCity(){ if(__hotelByCity) return __hotelByCity; __hotelByCity={}; (DATA.hotels||[]).forEach(function(h){ if(h.lat!=null&&h.lng!=null) __hotelByCity[h.city]={lat:h.lat,lng:h.lng,name:h.name||h.city,city:h.city}; }); return __hotelByCity; }
  function near(a,b){ if(!a||!b) return false; var dLat=(a[0]-b[0]), dLng=(a[1]-b[1]); return (dLat*dLat+dLng*dLng) < 6e-7; } // ~ within ~80m
  function dayStops(d){ return (d.items||[]).filter(function(it){ return it&&typeof it==="object"&&it.lat!=null&&it.lng!=null; }).map(function(it){ return {lat:it.lat,lng:it.lng,label:mapLabel(it),kind:"stop"}; }); }
  function optSel(slot){ var s=pickSel(slot); if(s==null) return null; var m=(slot.options||[]).filter(function(o){return o.id===s;}); return m.length?m[0]:null; }
  function pickStops(d){
    var out=[];
    (d.picks||[]).forEach(function(p){
      var o=optSel(p);
      if(o&&o.lat!=null&&o.lng!=null){ out.push({lat:o.lat,lng:o.lng,label:(o.mapLabel||o.name||mapLabel(o)),kind:"pick",pos:(typeof p.pos==="number"?p.pos:999)}); }
    });
    return out;
  }
  function dayRoute(d){
    var items=dayStops(d);
    var pk=pickStops(d);
    var lead=pk.filter(function(p){return p.pos<0;}).sort(function(a,b){return a.pos-b.pos;});
    var trail=pk.filter(function(p){return p.pos>=0;}).sort(function(a,b){return a.pos-b.pos;});
    var stops=lead.concat(items,trail);
    if(!stops.length) return [];
    var hc=hotelByCity();
    var startCity=d.startSleepCity, endCity=d.sleepCity;
    var startH=startCity&&hc[startCity]?hc[startCity]:null;
    var endH=endCity&&hc[endCity]?hc[endCity]:null;
    var stopLLs=stops.map(function(s){return [s.lat,s.lng];});
    // Decide whether to render hotel markers (skip if a stop already sits on the hotel).
    var showStart=startH && !stopLLs.some(function(ll){return near(ll,[startH.lat,startH.lng]);});
    var showEnd=endH && !stopLLs.some(function(ll){return near(ll,[endH.lat,endH.lng]);}) && !(startH&&near([endH.lat,endH.lng],[startH.lat,startH.lng])&&showStart);
    var route=[];
    // Path order: start hotel (if any) -> stops -> end hotel (if any). Hotels always join the polyline; markers gated by show flags.
    if(startH) route.push({lat:startH.lat,lng:startH.lng,label:"Hotel: "+startH.name,kind:"hotel",marker:showStart,tag:"start"});
    stops.forEach(function(s){ route.push(s); });
    if(endH) route.push({lat:endH.lat,lng:endH.lng,label:"Hotel: "+endH.name,kind:"hotel",marker:showEnd,tag:"end"});
    return route;
  }
  function hotelLine(d){
    var h=(DATA.hotels||[]).find(function(x){ return x.city===d.sleepCity; }); if(!h) return "";
    return '<div class="dhotel">🏨 <b>'+esc2(h.name)+'</b> <a href="#" class="dh-taxi" data-taxi="'+esc2(h.city)+'">🚕 Show driver</a></div>';
  }
  var MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function wxPlaceholder(iso){
    var real=new Date(), p=function(n){ return (n<10?"0":"")+n; }, rIso=real.getFullYear()+"-"+p(real.getMonth()+1)+"-"+p(real.getDate());
    var diff=Math.round((new Date(iso+"T12:00:00")-new Date(rIso+"T12:00:00"))/86400000);
    if(diff>15){ var dd=new Date(iso+"T12:00:00"); dd.setDate(dd.getDate()-15); return '<span class="dh-wx-na">🌤 Forecast from '+dd.toLocaleDateString("en-US",{month:"short",day:"numeric"})+'</span>'; }
    if(diff<0) return "";
    return '<span class="dh-wx-na">…</span>';
  }
  function dayCard(d,h,single){
    var di=DATA.days.indexOf(d);
    var hasPick=(d.picks||[]).some(function(p){ return (p.options||[]).some(function(o){ return o.lat!=null&&o.lng!=null; }); });
    var route=dayRoute(d);
    var pts=route.map(function(p){ return [p.lat,p.lng,p.label,p.kind,(p.marker===false?0:1)]; });
    var mh="", mb="";
    if(pts.length||hasPick){
      var enc=JSON.stringify(pts).replace(/"/g,"&quot;");
      mh='<div class="day-map" data-di="'+di+'" title="Click to expand" data-pts="'+enc+'"'+(pts.length?"":' style="display:none"')+'></div>';
      var nStops=route.filter(function(p){ return p.kind!=="hotel"; }).length;
      if(pts.length) mb='<button type="button" class="map-tog" data-di="'+di+'">🗺 <span>Map of the day</span> <small>· '+nStops+' stop'+(nStops===1?'':'s')+'</small></button>';
    }
    var isToday=duringTrip(NOW.iso)&&d.date===NOW.iso, dt=new Date(d.date+"T12:00:00");
    return '<div class="day'+(d.travel?' travel':'')+(h?' hcard':'')+(isToday?' is-today':'')+'" id="day-'+d.date+'" data-date="'+d.date+'">'+
      '<div class="dhead"><div class="dh-date"><span>'+d.dow.toUpperCase()+'</span><b>'+dt.getDate()+'</b><span>'+MON[dt.getMonth()]+'</span></div>'+
      '<div class="dh-main"><div class="dcity">'+(isToday?'<span class="today-tag">TODAY</span> ':'')+esc2(d.city)+(d.travel?' <span class="dh-tr">✈ travel day</span>':'')+'</div>'+hotelLine(d)+'<span class="wl-slot" data-wl="'+d.date+'"></span></div>'+
      '<div class="dh-wx" data-wx="'+d.date+'">'+wxPlaceholder(d.date)+'</div></div>'+
      '<div class="dbody">'+dayBody(d)+mb+mh+'</div></div>';
  }
  var __maps=[];
  function __acc(){ return (getComputedStyle(document.documentElement).getPropertyValue("--cp-accent")||"#b11f4b").trim(); }
  function drawRoute(map,pts){
    var acc=__acc(), lls=[], stopN=0;
    pts.forEach(function(p){ var ll=[p[0],p[1]]; lls.push(ll);
      var kind=p[3]||"stop", showMk=(p[4]===undefined?1:p[4]);
      if(kind==="hotel"){
        if(!showMk) return;
        var hi=L.divIcon({className:"trip-hotel",html:"<span>\uD83C\uDFE8</span>",iconSize:[28,28],iconAnchor:[14,14]});
        L.marker(ll,{icon:hi,zIndexOffset:1000}).addTo(map).bindTooltip((p[2]||"Hotel"),{direction:"top",offset:[0,-13],className:"trip-tt"});
      } else if(kind==="pick"){
        var pic=L.divIcon({className:"trip-pick",html:"<span>\u25C6</span>",iconSize:[26,26],iconAnchor:[13,13]});
        L.marker(ll,{icon:pic,zIndexOffset:500}).addTo(map).bindTooltip((p[2]||"Your pick"),{direction:"top",offset:[0,-12],className:"trip-tt"});
      } else {
        stopN++;
        var ic=L.divIcon({className:"trip-mk",html:"<span>"+stopN+"</span>",iconSize:[26,26],iconAnchor:[13,13]});
        L.marker(ll,{icon:ic}).addTo(map).bindTooltip(stopN+". "+(p[2]||""),{direction:"top",offset:[0,-12],className:"trip-tt"});
      }
    });
    if(lls.length>1){ L.polyline(lls,{color:acc,weight:3,opacity:.85,dashArray:"6,6"}).addTo(map); }
    return lls.length? L.latLngBounds(lls):null;
  }
  function invalidateMaps(){ __maps.forEach(function(o){ try{ o.map.invalidateSize(); if(o.b){ o.map.fitBounds(o.b,{padding:[24,24]}); } }catch(e){} }); }
  window.__itinInvalidate=invalidateMaps;
  var __modalMap=null;
  function openMapModal(pts){
    var modal=document.getElementById("mapModal"); if(!modal) return;
    modal.hidden=false;
    if(!__modalMap){ __modalMap=L.map("mapModalMap",{scrollWheelZoom:true}); L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(__modalMap); }
    else { __modalMap.eachLayer(function(l){ if(!(l instanceof L.TileLayer)) __modalMap.removeLayer(l); }); }
    var b=drawRoute(__modalMap,pts);
    setTimeout(function(){ __modalMap.invalidateSize(); if(b) __modalMap.fitBounds(b,{padding:[40,40]}); },50);
  }
  function closeMapModal(){ var m=document.getElementById("mapModal"); if(m) m.hidden=true; }
  (function(){ var m=document.getElementById("mapModal"); if(m){ m.addEventListener("click",function(e){ if(e.target===m||e.target.id==="mapModalClose") closeMapModal(); }); } document.addEventListener("keydown",function(e){ if(e.key==="Escape") closeMapModal(); }); })();
  function buildOneMap(el){
    var pts; try{ pts=JSON.parse(el.getAttribute("data-pts")); }catch(e){ return; }
    if(!pts||!pts.length){ el.style.display="none"; return; }
    el.style.display="";
    var map=L.map(el,{scrollWheelZoom:false,zoomControl:true,attributionControl:true});
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map);
    var b=drawRoute(map,pts);
    if(pts.length===1){ map.setView([pts[0][0],pts[0][1]],14); } else if(b){ map.fitBounds(b,{padding:[24,24]}); }
    map.on("click",function(){ openMapModal(pts); });
    var xb=L.control({position:"topright"});
    xb.onAdd=function(){ var dbtn=L.DomUtil.create("button","map-expand"); dbtn.type="button"; dbtn.title="Expand map"; dbtn.innerHTML="⤢"; L.DomEvent.on(dbtn,"click",function(ev){ L.DomEvent.stop(ev); openMapModal(pts); }); return dbtn; };
    xb.addTo(map);
    __maps.push({el:el,map:map,b:b});
  }
  function initMaps(root){
    if(!window.L) return;
    __maps.forEach(function(o){ try{ o.map.remove(); }catch(e){} }); __maps=[];
    var phone=PHONE();
    root.querySelectorAll(".day-map").forEach(function(el){ var day=el.closest(".day"); if(!(day&&day.classList.contains("map-open"))) return; buildOneMap(el); });
    setTimeout(invalidateMaps,60);
  }
  function ensureMap(el){
    if(!el||!window.L) return;
    var o=__maps.filter(function(x){ return x.el===el; })[0];
    if(!o){ try{ el._leaflet_id=null; }catch(e){} el.innerHTML=""; buildOneMap(el); o=__maps.filter(function(x){ return x.el===el; })[0]; }
    setTimeout(function(){ if(o){ try{ o.map.invalidateSize(); if(o.b) o.map.fitBounds(o.b,{padding:[24,24]}); }catch(e){} } },60);
  }
  function refreshDayMap(di){
    if(!window.L) return;
    var el=document.querySelector('.day-map[data-di="'+di+'"]'); if(!el) return;
    var d=DATA.days[di]; if(!d) return;
    for(var i=0;i<__maps.length;i++){ if(__maps[i].el===el){ try{ __maps[i].map.remove(); }catch(e){} __maps.splice(i,1); break; } }
    try{ el._leaflet_id=null; }catch(e){}
    el.innerHTML="";
    var pts=dayRoute(d).map(function(p){ return [p.lat,p.lng,p.label,p.kind,(p.marker===false?0:1)]; });
    el.setAttribute("data-pts", JSON.stringify(pts));
    buildOneMap(el);
    setTimeout(function(){ var o=__maps.filter(function(x){return x.el===el;})[0]; if(o){ try{ o.map.invalidateSize(); if(o.b) o.map.fitBounds(o.b,{padding:[24,24]}); }catch(e){} } },70);
  }
  window.__refreshDayMap=refreshDayMap;
  var MODE_K="${SP}itin_mode", mode="list", curCity="all", curDay=null;
  try{ mode=localStorage.getItem(MODE_K)||((duringTrip(NOW.iso)&&window.innerWidth<=700)?"day":"list"); }catch(e){}
  function defaultDay(){ var t=NOW.iso; if(duringTrip(t)) return t; return t<DATA.meta.startDate?DATA.days[0].date:DATA.days[DATA.days.length-1].date; }
  function dayIdx(iso){ for(var i=0;i<DATA.days.length;i++){ if(DATA.days[i].date===iso) return i; } return 0; }
  function stripHtml(){
    return DATA.days.map(function(d){ var dt=new Date(d.date+"T12:00:00"); var isT=duringTrip(NOW.iso)&&d.date===NOW.iso; var c=String(d.sleepCity||(d.cities||[])[0]||d.city||""); var cs=c.length>7?c.slice(0,6)+".":c;
      return '<button type="button" class="ds-chip'+(isT?' is-today':'')+(d.travel?' tr':'')+'" data-date="'+d.date+'" title="'+esc2(d.city)+'"><span class="ds-dow">'+d.dow+'</span><span class="ds-d">'+dt.getDate()+'</span><span class="ds-c">'+esc2(cs)+'</span><span class="ds-wx" data-wxs="'+d.date+'"></span></button>'; }).join("");
  }
  var strip=document.getElementById("dayStrip"), modeBar=document.getElementById("itinMode");
  if(strip) strip.innerHTML=stripHtml();
  function renderModeBar(){ if(!modeBar) return; modeBar.innerHTML='<button type="button" data-m="list"'+(mode==="list"?' class="active"':'')+'>☰ List</button><button type="button" data-m="day"'+(mode==="day"?' class="active"':'')+'>▢ One day</button>'; }
  function markStrip(iso){ if(!strip) return; strip.querySelectorAll(".ds-chip").forEach(function(c){ c.classList.toggle("on",c.getAttribute("data-date")===iso); }); var on=strip.querySelector(".ds-chip.on"); if(on){ try{ strip.scrollTo({left:on.offsetLeft-strip.clientWidth/2+on.offsetWidth/2,behavior:"smooth"}); }catch(e){} } }
  function wxPanel(w){
    var ic=window.__wx.icon(w.code), tips=[];
    if(w.pp!=null&&w.pp>=50) tips.push("☔ Umbrella"); if(w.lo<=2) tips.push("🧤 Cold"); if((w.code>=71&&w.code<=77)||w.code===85||w.code===86) tips.push("❄️ Snow");
    var ss=w.ss?String(w.ss).slice(11,16):"", ssTxt="";
    if(ss){ var hh=+ss.slice(0,2), mm=ss.slice(3); ssTxt=(hh>12?hh-12:hh)+":"+mm+(hh>=12?"p":"a"); }
    var F=function(c){ return Math.round(c*9/5+32); };
    return '<span class="wxi">'+ic+'</span><span class="wxt"><b>'+Math.round(w.hi)+'° / '+Math.round(w.lo)+'°C</b><small>'+F(w.hi)+'° / '+F(w.lo)+'°F'+(w.pp!=null?' · 💧'+w.pp+'%':'')+'</small>'+(ssTxt?'<small>🌅 Sunset '+ssTxt+'</small>':'')+(tips.length?'<small class="wx-tip">'+tips.join(" · ")+'</small>':'')+'</span>';
  }
  function fillWeather(){
    if(!window.__wx) return;
    window.__wx.load(function(map){
      document.querySelectorAll("#itin .dh-wx[data-wx]").forEach(function(s){ var w=map[s.getAttribute("data-wx")]; if(w){ s.innerHTML=wxPanel(w); s.classList.add("has"); } else if(s.querySelector(".dh-wx-na")&&s.textContent.trim()==="…"){ s.innerHTML=""; } });
      if(strip) strip.querySelectorAll(".ds-wx[data-wxs]").forEach(function(s){ var w=map[s.getAttribute("data-wxs")]; if(w) s.textContent=window.__wx.icon(w.code)+Math.round(w.hi)+"°"; });
    });
  }
  function oneSide(j,cls){ var dd=DATA.days[j]; if(!dd) return '<div class="one-side '+cls+' empty" aria-hidden="true"></div>'; var dt=new Date(dd.date+"T12:00:00"); return '<div class="one-side '+cls+'" data-go="'+dd.date+'" role="button" tabindex="0" title="Focus '+esc2(dd.dow)+' '+dt.getDate()+' '+MON[dt.getMonth()]+'"><div class="one-side-in">'+dayCard(dd,false,true)+'</div></div>'; }
  function render(city){
    if(city!==undefined) curCity=city;
    renderModeBar();
    if(mode==="day"){
      if(!curDay) curDay=defaultDay();
      var i=dayIdx(curDay), d=DATA.days[i];
      wrap.className="itin-one";
      wrap.innerHTML='<div class="one-nav"><button type="button" class="one-prev" '+(i===0?'disabled':'')+'>◀</button><div class="one-mid"><b>Day '+(i+1)+' of '+DATA.days.length+'</b><span>'+esc2(new Date(d.date+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"}))+'</span></div><button type="button" class="one-next" '+(i===DATA.days.length-1?'disabled':'')+'>▶</button></div>'+
        '<div class="one-track">'+oneSide(i-2,"far prev")+oneSide(i-1,"prev")+'<div class="one-cur">'+dayCard(d,false,true)+'</div>'+oneSide(i+1,"next")+oneSide(i+2,"far next")+'</div>';
      markStrip(d.date);
    } else if(curCity==="all"){
      let html="",lastWk=null;
      DATA.days.forEach((d,i)=>{ const wk=Math.floor(i/7)+1; if(wk!==lastWk){html+='<div class="wk">Week '+wk+'</div>';lastWk=wk;} html+=dayCard(d,false); });
      wrap.className=""; wrap.innerHTML=html;
    } else {
      const days=DATA.days.filter(d=>cityOf(d).indexOf(curCity)>=0);
      wrap.className="itin-h";
      wrap.innerHTML=days.map(d=>dayCard(d,true)).join("");
    }
    initMaps(wrap);
    fillWeather();
  }
  window.__stripLock=0;
  function goDay(iso,smooth){
    window.__stripLock=Date.now()+1600;
    if(mode==="day"){ curDay=iso; render(); window.scrollTo({top:Math.max(0,(document.querySelector('section.panel[data-tab="itinerary"]').getBoundingClientRect().top+window.scrollY)-8),behavior:smooth?"smooth":"auto"}); return; }
    var el=document.getElementById("day-"+iso);
    if(!el||(curCity!=="all"&&!el)){ fb.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.c==="all")); render("all"); el=document.getElementById("day-"+iso); }
    if(el){ el.classList.remove("collapsed"); if(wrap.classList.contains("itin-h")){ try{ wrap.scrollTo({left:el.offsetLeft-8,behavior:smooth?"smooth":"auto"}); }catch(e){} } else { el.scrollIntoView({behavior:smooth?"smooth":"auto",block:"start"}); } el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
    markStrip(iso);
  }
  fb.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;fb.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));
    if(mode==="day"&&b.dataset.c!=="all"){ var fd=DATA.days.find(d=>cityOf(d).indexOf(b.dataset.c)>=0); if(fd){ curCity=b.dataset.c; curDay=fd.date; render(); return; } }
    render(b.dataset.c);});
  if(modeBar) modeBar.addEventListener("click",function(e){ var b=e.target.closest("button[data-m]"); if(!b) return; mode=b.getAttribute("data-m"); try{ localStorage.setItem(MODE_K,mode); }catch(x){} if(mode==="day"&&!curDay) curDay=defaultDay(); render(); if(mode==="list"&&curDay) setTimeout(function(){ goDay(curDay,false); },30); });
  if(strip) strip.addEventListener("click",function(e){ var c=e.target.closest(".ds-chip"); if(!c) return; goDay(c.getAttribute("data-date"),true); });
  (function(){
    var setH=function(){ var n=document.querySelector("nav.tabs"); if(n) document.documentElement.style.setProperty("--navh",Math.round(n.getBoundingClientRect().height)+"px"); };
    setH(); window.addEventListener("resize",setH);
    var ticking=false;
    window.addEventListener("scroll",function(){ if(ticking||mode==="day"||curCity!=="all"||Date.now()<window.__stripLock) return; ticking=true; requestAnimationFrame(function(){ ticking=false;
      var p=document.querySelector('section.panel.active[data-tab="itinerary"]'); if(!p) return;
      var off=(strip?strip.getBoundingClientRect().bottom:120)+14, best=null;
      wrap.querySelectorAll(".day[data-date]").forEach(function(d){ var r=d.getBoundingClientRect(); if(r.top<=off+40&&r.bottom>off+40) best=d.getAttribute("data-date"); });
      if(best&&strip){ var cur=strip.querySelector(".ds-chip.on"); if(!cur||cur.getAttribute("data-date")!==best) markStrip(best); }
    }); },{passive:true});
    var sx=null, sy=null;
    wrap.addEventListener("touchstart",function(e){ if(mode!=="day"||e.target.closest(".day-map,.pick-slot")) { sx=null; return; } sx=e.touches[0].clientX; sy=e.touches[0].clientY; },{passive:true});
    wrap.addEventListener("touchend",function(e){ if(sx==null||mode!=="day") return; var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; sx=null; if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6){ var i=dayIdx(curDay)+(dx<0?1:-1); if(i>=0&&i<DATA.days.length) goDay(DATA.days[i].date,true); } },{passive:true});
  })();
  render("all");
  var __shownOnce=false;
  window.__itinOnShow=function(){ if(__shownOnce) return; __shownOnce=true; if(duringTrip(NOW.iso)&&mode!=="day"){ goDay(NOW.iso,false); } else { markStrip(mode==="day"?curDay:(duringTrip(NOW.iso)?NOW.iso:"")); } };
  if(document.querySelector('section.panel.active[data-tab="itinerary"]')) setTimeout(window.__itinOnShow,60);
  wrap.addEventListener("click",function(e){
    var sd=e.target.closest(".one-side[data-go]"); if(sd&&mode==="day"){ goDay(sd.getAttribute("data-go"),false); return; }
    var nb=e.target.closest(".one-prev,.one-next"); if(nb){ var i=dayIdx(curDay)+(nb.classList.contains("one-next")?1:-1); if(i>=0&&i<DATA.days.length) goDay(DATA.days[i].date,true); return; }
    var mt=e.target.closest(".map-tog"); if(mt){ var day=mt.closest(".day"); day.classList.toggle("map-open"); var open=day.classList.contains("map-open"); mt.querySelector("span").textContent=open?"Hide map":"Map of the day"; if(open) ensureMap(day.querySelector(".day-map")); return; }
    var lt=e.target.closest(".lf-tick"); if(lt){ var k=lt.getAttribute("data-lf"), id=lt.getAttribute("data-id"), m={}; try{ m=JSON.parse(localStorage.getItem(k)||"{}"); }catch(x){} if(m[id]) delete m[id]; else m[id]=1; try{ localStorage.setItem(k,JSON.stringify(m)); }catch(x){} var on=!!m[id]; lt.textContent=on?lt.getAttribute("data-on"):lt.getAttribute("data-off"); lt.closest(".lf-c").classList.toggle("done",on); return; }

  });
  wrap.addEventListener("click",function(e){
    var t=e.target.closest(".pick-toggle");
    if(t){
      var s=t.closest(".pick-slot");
      if(s) s.classList.toggle("open");
      return;
    }
    var p=e.target.closest(".pick-pill"); if(!p) return;
    var slotId=p.getAttribute("data-slot"), opt=p.getAttribute("data-opt");
    var m={}; try{ m=JSON.parse(localStorage.getItem("${SP}picks")||"{}"); }catch(e2){}
    m[slotId]=(opt===""?null:opt); try{ localStorage.setItem("${SP}picks",JSON.stringify(m)); }catch(e2){}
    var slotEl=p.closest(".pick-slot"); if(!slotEl) return;
    slotEl.querySelectorAll(".pick-pill").forEach(function(b){ b.classList.toggle("sel", b.getAttribute("data-opt")===opt); });
    var undecided=(opt==="");
    slotEl.querySelectorAll(".pick-detail").forEach(function(dv){ dv.classList.toggle("hide", !(dv.getAttribute("data-opt")===opt)); });
    var sum=slotEl.querySelector(".pick-summary");
    if(sum){
      if(undecided) sum.innerHTML="No pick locked — decide day-of.";
      else {
        var nm=p.getAttribute("data-name")||"Selected";
        var bk=shortText(p.getAttribute("data-book")||"",72);
        sum.innerHTML='Selected: <b>'+nm+'</b>'+(bk?' · '+bk:'');
      }
    }
    var hintEl=slotEl.querySelector(".pick-hint"); if(hintEl) hintEl.style.display=undecided?"":"none";
    var dayEl=slotEl.closest(".day"); var mapEl=dayEl&&dayEl.querySelector(".day-map[data-di]");
    if(mapEl){ var di=parseInt(mapEl.getAttribute("data-di"),10); if(!isNaN(di)) refreshDayMap(di); }
  });
  wrap.addEventListener("click",function(e){
    if(e.target.closest(".pick-slot")||e.target.closest(".day-map")) return;
    if(e.target.closest("a")) return;
    if(e.target.closest(".ev-more")) return;
    try{ var sel=window.getSelection&&window.getSelection(); if(sel&&String(sel).length>0) return; }catch(e2){}
    var li=e.target.closest("li.ev.has-more"); if(!li) return;
    li.classList.toggle("open");
  });
  window.__itin=function(city){ const b=fb.querySelector('button[data-c="'+city+'"]'); fb.querySelectorAll("button").forEach(x=>x.classList.remove("active")); if(mode==="day"){ mode="list"; } if(b){ b.classList.add("active"); render(city); } else { const all=fb.querySelector('button[data-c="all"]'); if(all)all.classList.add("active"); render("all"); } };
  window.__itinRefresh=function(){ render(); };
  window.__itinGoDay=function(iso){ goDay(iso,true); };
})();

/* shopping targets — browse/buy awareness list, grouped by city, tickable */
(function(){
  const strip=document.getElementById("shopStrip"); if(!strip) return;
  const SK="${SP}shopping"; let ticks={}; try{ ticks=JSON.parse(localStorage.getItem(SK)||"{}"); }catch(e){ ticks={}; }
  const slugId=(c,n)=>(c+"-"+n).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"");
  const items=DATA.shopping||[];
  const byCity={}, order=[];
  items.forEach(s=>{ if(!byCity[s.city]){ byCity[s.city]=[]; order.push(s.city); } byCity[s.city].push(s); });
  function shopRender(){ try{ ticks=JSON.parse(localStorage.getItem(SK)||"{}"); }catch(e){ ticks={}; }
  strip.innerHTML=order.map(c=>{
    const rows=byCity[c].map(s=>{
      const id=slugId(s.city,s.target+"-"+s.place), on=!!ticks[id];
      const pri=s.priority==="high"?' <span class="sg-badge dirty">priority</span>':'';
      return '<label class="shop-row'+(on?' done':'')+'"><input type="checkbox" data-sid="'+id+'"'+(on?' checked':'')+'>'+
        '<span class="shop-tx"><b class="shop-target">'+s.target+'</b>'+pri+
        '<span class="shop-meta">'+s.place+' · '+s.when+' · '+s.type+'</span>'+
        '<span class="shop-note">'+s.notes+'</span></span></label>';
    }).join("");
    return '<div class="shop-city"><div class="taste-cityname">'+c+' <span class="taste-count">'+byCity[c].length+'</span></div>'+rows+'</div>';
  }).join("") || '<div class="foot" style="text-align:left">No shopping targets tagged yet.</div>';
  }
  shopRender(); window.__shopRender=shopRender;
  strip.addEventListener("change",e=>{ const cb=e.target.closest('input[type=checkbox]'); if(!cb) return; const id=cb.getAttribute("data-sid"); if(cb.checked) ticks[id]=1; else delete ticks[id]; try{ localStorage.setItem(SK,JSON.stringify(ticks)); }catch(e2){} const row=cb.closest(".shop-row"); if(row) row.classList.toggle("done",cb.checked); });
})();

/* 🍽 Dining v2 — booking cards + taste journal (tried / rating / note saved on this device) + other ideas */
(function(){
  var TK="${SP}taste", JK="${SP}taste_j", city="all";
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function ld(k){ try{ return JSON.parse(localStorage.getItem(k)||"{}"); }catch(e){ return {}; } }
  function sv(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
  function slugId(c,n){ return (c+"-"+n).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,""); }
  function pad(n){ return (n<10?"0":"")+n; }
  function isoOf(w){ var m=String(w||"").match(/([0-9]{1,2})[/]([0-9]{1,2})/); return m?DATA.meta.startDate.slice(0,4)+"-"+pad(+m[1])+"-"+pad(+m[2]):null; }
  function phoneIn(s){ var m=String(s||"").match(/☎ ?([+0-9][0-9 ()./-]{6,}[0-9])/); return m?m[1].trim():""; }
  function plain(s){ return String(s||"").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/ +/g," ").trim(); }
  function mapQ(d){ return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(d.name.split(" (")[0].split(" — ")[0]+" "+d.city); }
  function dishOf(d){ var w=String(d.why||""), b=w.indexOf("</b>"); if(w.indexOf("<b>")===0&&b>0){ var rest=w.slice(b+4); var k=0; while(k<rest.length&&" —–-".indexOf(rest[k])>=0) k++; return [w.slice(3,b), rest.slice(k), true]; } return [esc(d.name), w, false]; }
  function cityOk(d){ return city==="all"||d.city===city; }
  function chip(iso){ if(!iso) return ""; var t=tripNow().iso, n=Math.round((new Date(iso+"T12:00:00")-new Date(t+"T12:00:00"))/86400000); return n<0?"":'<span class="tc-chip">'+(n===0?"TODAY":n===1?"tomorrow":"in "+n+" days")+'</span>'; }
  function acts(d){
    var ph=phoneIn(d.why+" "+d.booking+" "+(d.when||"")), a='<a class="td-btn" target="_blank" rel="noopener" href="'+mapQ(d)+'">🧭 Directions</a>';
    if(ph) a='<a class="td-btn" href="tel:'+ph.replace(/[^+0-9]/g,"")+'">📞 '+esc(ph)+'</a>'+a;
    return '<div class="td-acts">'+a+'</div>';
  }
  function bookCard(d){
    var i=DATA.dining.indexOf(d), iso=isoOf(d.when), bk=d.status==="booked";
    return '<div class="dn-card'+(bk?" bk":" tb")+'" id="dine-'+i+'"><div class="tc-top"><span class="tc-date">'+esc(d.city)+(d.when?' · '+esc(d.when):'')+'</span>'+chip(iso)+pill(d.status)+(d.who?'<span class="who-chip">👥 '+esc(PPL.label(d.who))+'</span>':'')+'</div>'+
      '<div class="tc-route">'+esc(d.name)+'</div>'+(d.tier&&!/^booked$/i.test(d.tier)?'<div class="tc-svc">'+esc(d.tier)+(d.price?' · '+esc(d.price):'')+'</div>':'')+
      (d.missCost?'<div style="margin-top:6px">'+mcBadge(d.missCost)+'</div>':'')+
      '<div class="dn-why">'+(d.why||"")+'</div>'+(d.booking&&!/^CONFIRMED$/i.test(d.booking)?'<div class="dn-bk"><b>Booking:</b> '+esc(plain(d.booking))+'</div>':'')+acts(d)+'</div>';
  }
  function tasteCard(d,ticks,J){
    var i=DATA.dining.indexOf(d), id=slugId(d.city,d.name), on=!!ticks[id], j=J[id]||{}, dw=dishOf(d), r=j.r||0;
    var stars=[1,2,3,4,5].map(function(n){ return '<button type="button" class="dn-star'+(n<=r?' on':'')+'" data-star="'+n+'" data-id="'+id+'" aria-label="'+n+' stars">★</button>'; }).join("");
    return '<div class="dn-card tj'+(on?' tried':'')+'" id="dine-'+i+'"><div class="dn-tj-top"><label class="dn-tried"><input type="checkbox" data-tid="'+id+'"'+(on?' checked':'')+'> <span>'+(on?"Tried ✓":"Tried?")+'</span></label><span class="tc-date">'+esc(d.city)+'</span></div>'+
      '<div class="tc-route">'+dw[0]+'</div><div class="tc-svc">'+(dw[2]?esc(d.name):esc(d.tier||""))+(d.price?' · '+esc(d.price):'')+(d.when?' · '+esc(d.when):'')+'</div>'+
      '<div class="dn-why">'+dw[1]+'</div>'+
      '<div class="dn-rate">'+stars+'</div><input class="dn-note" type="text" data-note="'+id+'" placeholder="Your note (what you had, would you go back?)" value="'+esc(j.n||"")+'">'+acts(d)+'</div>';
  }
  function render(){
    var ticks=ld(TK), J=ld(JK);
    var booked=DATA.dining.filter(function(d){ return cityOk(d)&&(d.status==="booked"||d.status==="to_book"||d.status==="upgrade"); }).sort(function(a,b){ var x=isoOf(a.when)||"9", y=isoOf(b.when)||"9"; return x<y?-1:x>y?1:0; });
    var taste=DATA.dining.filter(function(d){ return cityOk(d)&&d.status==="walk_up"; });
    var ideas=DATA.dining.filter(function(d){ return cityOk(d)&&["booked","to_book","upgrade","walk_up"].indexOf(d.status)<0; });
    el("dineBooked").innerHTML=booked.length?booked.map(bookCard).join(""):'<div class="b-sub">No reservations here.</div>';
    var tried=taste.filter(function(d){ return ticks[slugId(d.city,d.name)]; }).length;
    el("dineTasteCount").textContent=taste.length?tried+" / "+taste.length+" tried":"";
    el("dineTaste").innerHTML=taste.length?taste.map(function(d){ return tasteCard(d,ticks,J); }).join(""):'<div class="b-sub">No walk-in bites tagged here.</div>';
    el("dineIdeas").innerHTML=ideas.length?ideas.map(bookCard).join(""):'<div class="b-sub">None.</div>';
  }
  var fb=el("dineFilter"); if(!fb) return;
  var cities=[]; DATA.dining.forEach(function(d){ if(cities.indexOf(d.city)<0) cities.push(d.city); });
  try{ var T0=tripNow().iso; if(duringTrip(T0)){ var dd=DATA.days.find(function(x){ return x.date===T0; }); var cs=String(dd&&dd.city||""), bi=1e9; cities.forEach(function(c){ var k=cs.indexOf(c); if(k>=0&&k<bi){ bi=k; city=c; } }); } }catch(e){}
  fb.innerHTML='<button data-c="all"'+(city==="all"?' class="active"':'')+'>All</button>'+cities.map(function(c){ return '<button data-c="'+esc(c)+'"'+(c===city?' class="active"':'')+'>'+esc(c)+'</button>'; }).join("");
  window.__dineRender=function(){ render(); };
  fb.addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b) return; fb.querySelectorAll("button").forEach(function(x){ x.classList.toggle("active",x===b); }); city=b.getAttribute("data-c"); render(); });
  var root=el("dineRoot");
  root.addEventListener("change",function(e){ var cb=e.target.closest("input[data-tid]"); if(cb){ var t=ld(TK), id=cb.getAttribute("data-tid"); if(cb.checked) t[id]=1; else delete t[id]; sv(TK,t); render(); return; }
    var nt=e.target.closest("input[data-note]"); if(nt){ var J=ld(JK), k=nt.getAttribute("data-note"); J[k]=J[k]||{}; J[k].n=nt.value.trim(); sv(JK,J); } });
  root.addEventListener("click",function(e){ var s=e.target.closest(".dn-star"); if(!s) return; var J=ld(JK), k=s.getAttribute("data-id"), n=+s.getAttribute("data-star"); J[k]=J[k]||{}; J[k].r=(J[k].r===n?0:n); sv(JK,J); var t=ld(TK); if(J[k].r) { t[k]=1; sv(TK,t); } render(); });
  root.addEventListener("keydown",function(e){ if(e.target.matches&&e.target.matches("input[data-note]")&&e.key==="Enter") e.target.blur(); });
  render();
})();

/* decisions + tickets */
document.getElementById("decList").innerHTML = DATA.decisions.map(d=>
  '<div class="decision" id="decision-'+d.id+'"><b>'+d.id+'. '+d.q+' '+pill(d.status)+'</b><div class="opts">'+d.options+'</div></div>').join("");
document.getElementById("ticketList").innerHTML =
  '<table class="tk-table"><tr><th>Item</th><th>Date</th><th>Provider</th><th>Status</th><th>Notes</th></tr>'+
  DATA.tickets.map((t,i)=>'<tr id="ticket-'+i+'"><td class="bl-label"><b>'+t.item+'</b></td><td data-l="Date">'+t.date+'</td><td data-l="Provider">'+t.provider+'</td><td data-l="Status">'+pill(t.status)+mcBadge(t.missCost)+'</td><td class="bl-note">'+t.notes+'</td></tr>').join("")+'</table>';

/* budget v2 — status-aware tracker: live FX, paid locking, upcoming payments, on-trip spend log */
(function(){
  const B=DATA.budget, base=B.baseCurrency||CFG.homeCurrency, sym=CFG.symbols;
  const R=Object.assign({USD:1},B.rates||{});
  let fxSrc="saved rates ("+(B.ratesDate||"file")+")";
  try{ const c=JSON.parse(localStorage.getItem("${SP}fx_cache")||"null"); if(c&&c.rates&&(!c.base||c.base===base)){ CFG.currencies.map(x=>x.code).forEach(k=>{ if(c.rates[k]) R[k]=1/c.rates[k]; }); fxSrc="live rates from the Currency tab ("+(c.date||"cached")+")"; } }catch(e){}
  const toB=(c,a)=>(a||0)*(R[c]||1);
  const bm=a=>(sym[base]||base+" ")+Math.round(a).toLocaleString();
  const cm=(c,a)=>(sym[c]||c+" ")+(Math.round(a*100)/100).toLocaleString(undefined,{maximumFractionDigits:2});
  const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const ST={paid:["✅","Paid"],partial:["◐","Part paid"],property:["🏨","Due at hotel"],atmeal:["🍽","Pay at meal"],payday:["🎫","Pay on the day"],todo:["📝","Not booked yet"],planned:["💭","Estimate"]};
  const LSKEY="${CFG.slug.replace(/-/g, "")}-budget-v2", LSSAVED="${CFG.slug.replace(/-/g, "")}-budget-v2-saved";
  let st={}; try{ st=JSON.parse(localStorage.getItem(LSKEY)||"{}"); }catch(e){ st={}; }
  const ov=st.ov||{}, localSpend=Array.isArray(st.spend)?st.spend:[];
  const LINES=B.lines.map((l,i)=>{ const o=(ov[i]&&ov[i].label===l.label)?ov[i]:{};
    return Object.assign({},l,{_i:i,
      est:(o.est!=null?o.est:(l.est||0)),
      actual:(o.actual!==undefined?o.actual:(l.actual!=null?l.actual:null)),
      paid:(o.paid!==undefined?o.paid:(l.paid!=null?l.paid:null)),
      status:(o.status||l.status||"planned")}); });
  const sk=s=>[s.date,s.label,s.cur,s.amt,s.bucket,s.paidBy||""].join("|"), savedKeys=new Set((B.spend||[]).map(sk));
  const SPEND=(B.spend||[]).map(s=>Object.assign({},s,{_saved:true})).concat(localSpend.filter(s=>!savedKeys.has(sk(s))));
  let curCat="All", sortKey=null, sortDir=1;

  const spentOn=l=>SPEND.filter(s=>s.bucket===l.label).reduce((a,s)=>a+toB(s.cur,s.amt)/(R[l.cur]||1),0);
  const paidOf=l=>(l.paid!=null?l.paid:0)+(l.bucket?spentOn(l):0);
  const finalOf=l=>{ const f=l.actual!=null?l.actual:(l.est||0); return l.bucket?Math.max(f,paidOf(l)):f; };
  const leftOf=l=>Math.max(0,finalOf(l)-paidOf(l));
  const needsPrice=l=>l.status==="paid"&&l.actual==null;

  function totals(){
    let estTot=0,finTot=0,paidTot=0; const cats={},order=[];
    LINES.forEach(l=>{ const e=toB(l.cur,l.est||0), f=toB(l.cur,finalOf(l)), p=toB(l.cur,paidOf(l));
      estTot+=e; finTot+=f; paidTot+=p;
      if(!cats[l.cat]){cats[l.cat]={est:0,fin:0,paid:0}; order.push(l.cat);} cats[l.cat].est+=e; cats[l.cat].fin+=f; cats[l.cat].paid+=p; });
    return {estTot,finTot,paidTot,cats,order};
  }
  const pct=(n,d)=>d?Math.min(100,Math.round(n/d*100)):0;
  function renderCards(){
    const t=totals(), owed=t.finTot-t.paidTot, np=LINES.filter(needsPrice).length;
    document.getElementById("budgetCards").innerHTML=
      '<div class="pcard"><div class="lbl">Estimated total</div><div class="val">'+bm(t.estTot)+'</div><div class="bar"><i style="width:100%"></i></div></div>'+
      '<div class="pcard"><div class="lbl">Final cost</div><div class="val">'+bm(t.finTot)+'</div><div class="bar"><i style="width:'+pct(t.finTot,t.estTot)+'%"></i></div></div>'+
      '<div class="pcard"><div class="lbl">Paid to date</div><div class="val">'+bm(t.paidTot)+'</div><div class="bar"><i style="width:'+pct(t.paidTot,t.finTot)+'%"></i></div></div>'+
      '<div class="pcard"><div class="lbl">Still to pay</div><div class="val">'+bm(owed)+'</div><div class="bar"><i style="width:'+pct(Math.max(0,owed),t.finTot)+'%"></i></div></div>';
    const fx=document.getElementById("bFx"); if(fx) fx.innerHTML='All totals in '+base+' at '+esc(fxSrc)+': '+CFG.currencies.map(x=>{ const u=R[x.code]||0, m=(u>0&&u<0.1)?Math.pow(10,Math.ceil(Math.log10(1/u))):1; return (sym[x.code]||x.code+" ")+m.toLocaleString("en-US")+" = "+(sym[base]||base+" ")+(u*m).toFixed(2); }).join(" · ")+(np?' · <b style="color:var(--cp-warning)">'+np+' paid item'+(np>1?'s':'')+' still need a price</b>':'');
  }
  function renderAttention(){
    const items=[];
    LINES.filter(needsPrice).forEach(l=>items.push('<li><b>'+esc(l.label)+'</b> — paid, but no price entered (using the '+cm(l.cur,l.est)+' estimate). Type it into <i>Final cost</i>.</li>'));
    LINES.filter(l=>/Placeholder/.test(l.note||"")).forEach(l=>items.push('<li><b>'+esc(l.label)+'</b> — '+esc(l.note)+'</li>'));
    LINES.filter(l=>l.status==="todo").forEach(l=>items.push('<li><b>'+esc(l.label)+'</b> — not booked yet ('+cm(l.cur,l.est)+' estimate).</li>'));
    document.getElementById("bAttn").innerHTML=items.length?'<ul class="b-attn">'+items.join("")+'</ul>':'<div class="foot" style="text-align:left">Nothing flagged — every paid item has a price.</div>';
  }
  function renderUpcoming(){
    const groups={}, flex=[];
    LINES.forEach(l=>{ if(l.status==="paid") return; const left=leftOf(l); if(left<=0.005) return;
      if(l.due) (groups[l.due]=groups[l.due]||[]).push(l); else flex.push(l); });
    const days=Object.keys(groups).sort();
    const row=l=>'<span class="bu-it"><span class="bs '+l.status+'">'+ST[l.status][0]+'</span> '+esc(l.label)+' <b>'+cm(l.cur,leftOf(l))+'</b></span>';
    let html=days.map(d=>{ const tot=groups[d].reduce((a,l)=>a+toB(l.cur,leftOf(l)),0);
      return '<div class="bu-day"><div class="bu-d">'+fmt(d)+'<span>'+bm(tot)+'</span></div><div class="bu-list">'+groups[d].map(row).join("")+'</div></div>'; }).join("");
    if(flex.length){ const tot=flex.reduce((a,l)=>a+toB(l.cur,leftOf(l)),0);
      html+='<div class="bu-day"><div class="bu-d">Pay as you go<span>'+bm(tot)+'</span></div><div class="bu-list">'+flex.map(row).join("")+'</div></div>'; }
    document.getElementById("bUpcoming").innerHTML=html||'<div class="foot" style="text-align:left">Nothing left to pay. 🎉</div>';
  }
  function renderCat(){
    const t=totals();
    document.getElementById("budgetCat").innerHTML=
      '<table><tr><th>Category</th><th>Estimate</th><th>Final cost</th><th>Paid</th><th style="width:22%">Paid vs final</th></tr>'+
      t.order.map(c=>{const o=t.cats[c];
        return '<tr><td><b>'+esc(c)+'</b></td><td>'+bm(o.est)+'</td><td>'+bm(o.fin)+'</td><td>'+bm(o.paid)+'</td><td><div class="bar"><i style="width:'+pct(o.paid,o.fin)+'%"></i></div></td></tr>';}).join("")+
      '<tr><td><b>TOTAL</b></td><td><b>'+bm(t.estTot)+'</b></td><td><b>'+bm(t.finTot)+'</b></td><td><b>'+bm(t.paidTot)+'</b></td><td></td></tr></table>';
  }
  const COLS=[
    {k:"cat",t:"Category",sort:l=>l.cat},{k:"date",t:"Date(s)",sort:l=>l.due||l.date||""},{k:"label",t:"Item",sort:l=>l.label},
    {k:"status",t:"Status",sort:l=>l.status},
    {k:"est",t:"Estimate",sort:l=>toB(l.cur,l.est||0),num:true},{k:"actual",t:"Final cost",sort:l=>toB(l.cur,finalOf(l)),num:true},
    {k:"paid",t:"Paid",sort:l=>toB(l.cur,paidOf(l)),num:true},{k:"usd",t:"≈ "+base,sort:l=>toB(l.cur,finalOf(l)),num:true},
    {k:"note",t:"Note",sort:l=>l.note||""}
  ];
  function rows(){ let arr=LINES.filter(l=>curCat==="All"||(curCat==="Unpaid"?l.status!=="paid"&&leftOf(l)>0:l.cat===curCat));
    if(sortKey){ const col=COLS.find(c=>c.k===sortKey); arr=arr.slice().sort((a,b)=>{const x=col.sort(a),y=col.sort(b); if(x<y)return -sortDir; if(x>y)return sortDir; return a._i-b._i;}); }
    return arr; }
  function inCell(l,f,v,ph){ return '<input class="bnum" type="number" step="0.01" inputmode="decimal" data-i="'+l._i+'" data-f="'+f+'" placeholder="'+(ph||"—")+'" value="'+(v!=null?v:'')+'"> <span class="cur">'+esc(sym[l.cur]||l.cur)+'</span>'; }
  function stSel(l){ return '<select class="bstat bs '+l.status+'" data-i="'+l._i+'">'+Object.keys(ST).map(k=>'<option value="'+k+'"'+(k===l.status?' selected':'')+'>'+ST[k][0]+' '+ST[k][1]+'</option>').join("")+'</select>'; }
  function renderLines(){
    const head='<tr>'+COLS.map(c=>{ const ar=sortKey===c.k?(sortDir>0?' ▲':' ▼'):''; return '<th class="sortable" data-k="'+c.k+'"'+(c.num?' style="text-align:right"':'')+'>'+esc(c.t)+ar+'</th>'; }).join("")+'<th></th></tr>';
    const body=rows().map(l=>{
      const spent=l.bucket?spentOn(l):0, paidCell=l.bucket?'<span class="b-spent">'+cm(l.cur,paidOf(l))+'</span>'+(l.paid?'':'<div class="b-sub">logged</div>'):inCell(l,"paid",l.paid);
      const canMark=!l.bucket&&l.status!=="paid";
      return '<tr class="'+(needsPrice(l)?'b-need':'')+'"><td data-l="Category">'+esc(l.cat)+'</td><td class="nowrap" data-l="Date">'+esc(l.date||"—")+'</td><td class="bl-label">'+esc(l.label)+(l.bucket?'<div class="b-sub">'+(spent?cm(l.cur,spent)+' logged of '+cm(l.cur,l.est):'budget bucket — log spends below')+'</div>':'')+'</td>'+
        '<td data-l="Status">'+stSel(l)+'</td>'+
        '<td class="rt" data-l="Estimate">'+inCell(l,"est",l.est)+'</td>'+
        '<td class="rt" data-l="Final cost">'+(l.bucket?'<span class="b-sub">'+cm(l.cur,finalOf(l))+'</span>':inCell(l,"actual",l.actual,needsPrice(l)?"enter":"—"))+'</td>'+
        '<td class="rt" data-l="Paid">'+paidCell+'</td>'+
        '<td class="rt b-usd" data-l="≈ USD">'+bm(toB(l.cur,finalOf(l)))+'</td>'+
        '<td class="bl-note">'+esc(l.note)+'</td>'+
        '<td class="bl-act">'+(canMark?'<button class="btn-mini b-mark" data-mark="'+l._i+'" title="Mark fully paid (Paid = Final cost)">✓ Paid</button>':'')+'</td></tr>';
    }).join("");
    document.getElementById("budgetLines").innerHTML='<div class="b-scroll"><table id="blTable">'+head+body+'</table></div>';
  }
  function renderFilter(){
    const cats=["All","Unpaid"].concat(LINES.map(l=>l.cat).filter((v,i,a)=>a.indexOf(v)===i));
    document.getElementById("budgetFilter").innerHTML=cats.map(c=>'<button data-c="'+esc(c)+'"'+(c===curCat?' class="active"':'')+'>'+esc(c)+'</button>').join("");
  }
  function renderLog(){
    const buckets=LINES.filter(l=>l.bucket);
    const sel=document.getElementById("lgBucket"); if(sel&&!sel.options.length) sel.innerHTML=buckets.map(l=>'<option value="'+esc(l.label)+'">'+esc(l.cat+" — "+l.label.split(" (")[0].split(" — ")[0])+'</option>').join("");
    const dt=document.getElementById("lgDate"); if(dt&&!dt.value){ const n=new Date(), iso=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0"); dt.value=(iso>=DATA.meta.startDate&&iso<=DATA.meta.endDate)?iso:DATA.meta.startDate; }
    const pbs=document.getElementById("lgPaidBy"); if(pbs&&!pbs.dataset.init){ pbs.dataset.init="1"; let v=""; try{ v=localStorage.getItem("${SP}paidby")||PPL.me()||""; }catch(e){} if(v&&pbs.querySelector('option[value="'+v+'"]')) pbs.value=v; }
    const list=SPEND.map((s,k)=>({s,k})).sort((a,b)=>(b.s.date||"").localeCompare(a.s.date||""));
    const tot=SPEND.reduce((a,s)=>a+toB(s.cur,s.amt),0);
    document.getElementById("bSpendList").innerHTML=list.length?('<div class="b-sub" style="margin:6px 0">'+list.length+' logged · '+bm(tot)+' total</div><div class="b-spends">'+list.map(o=>'<div class="b-sp"><span class="nowrap">'+(o.s.date?fmt(o.s.date):"")+'</span><span>'+esc(o.s.label||"—")+' <span class="b-sub">· '+esc((o.s.bucket||"").split(" (")[0].split(" — ")[0])+(SPLIT&&o.s.paidBy?' · paid by '+esc((UNITS.find(u=>u.id===unitOf(o.s.paidBy))||{name:o.s.paidBy}).name)+(o.s.split==="perhead"?' for everyone (by headcount)':o.s.split?' for '+esc([].concat(o.s.split).map(x=>(UNITS.find(u=>u.id===unitOf(x))||{name:x}).name).join(" + ")):''):'')+'</span></span><b>'+cm(o.s.cur,o.s.amt)+'</b>'+(o.s._saved?'':'<button class="b-del" data-del="'+o.k+'" title="Remove">✕</button>')+'</div>').join("")+'</div>'):'<div class="b-sub" style="margin-top:6px">Nothing logged yet.</div>';
  }
  function persist(){
    const o={}; LINES.forEach(l=>{ const b0=B.lines[l._i], d={};
      if((l.est||0)!==(b0.est||0)) d.est=l.est;
      const av=l.actual==null?null:l.actual, bav=b0.actual==null?null:b0.actual; if(av!==bav) d.actual=av;
      const pv=l.paid==null?null:l.paid, bpv=b0.paid==null?null:b0.paid; if(pv!==bpv) d.paid=pv;
      if(l.status!==(b0.status||"planned")) d.status=l.status;
      if(Object.keys(d).length){ d.label=b0.label; o[l._i]=d; } });
    const loc=SPEND.filter(s=>!s._saved);
    const s=JSON.stringify({ov:o,spend:loc}); try{ localStorage.setItem(LSKEY,s); }catch(e){}
    const n=Object.keys(o).length+loc.length; let saved=false; try{ saved=n>0&&localStorage.getItem(LSSAVED)===s; }catch(e){}
    const el=document.getElementById("bDirty");
    if(el){ if(!n){ el.textContent="✓ In sync with the trip file"; el.className="dirty"; }
      else if(saved){ el.textContent="✓ Saved"; el.className="dirty"; }
      else { el.textContent="● "+n+" change"+(n>1?"s":"")+" kept on this device — Save to sync"; el.className="dirty on"; } }
    const rb=document.getElementById("bReset"); if(rb) rb.style.display=n?"inline-block":"none";
  }
  /* Cost splitting: units are groups (2+ groups) or people. Each paid line / logged spend with a payer
     adds to the payer's "paid" and to each sharer's "owes"; balances are settled with the fewest transfers. */
  const SPLIT=!!CFG.splitCosts, UNITS=CFG.splitUnits==="groups"?CFG.groups.map(g=>({id:g.id,name:g.name})).concat(CFG.people.filter(p=>!p.group).map(p=>({id:p.id,name:p.name}))):CFG.people.map(p=>({id:p.id,name:p.name}));
  function unitOf(id){ if(!id) return null; if(UNITS.some(u=>u.id===id)) return id; const p=CFG.people.find(x=>x.id===id); if(p&&p.group&&UNITS.some(u=>u.id===p.group)) return p.group; return null; }
  function sharers(split){ if(!split||split==="all"||split==="everyone"||split==="perhead") return UNITS.map(u=>u.id); const arr=(Array.isArray(split)?split:[split]).map(unitOf).filter(Boolean); return arr.length?Array.from(new Set(arr)):UNITS.map(u=>u.id); }
  function balances(){
    const bal={}; UNITS.forEach(u=>{ bal[u.id]={paid:0,share:0}; });
    const heads=id=>{ const n=CFG.people.filter(p=>p.group===id).length; return n||1; }, totalHeads=UNITS.reduce((a,u)=>a+heads(u.id),0);
    const add=(payer,split,amt)=>{ const pu=unitOf(payer); if(!pu||!amt) return; bal[pu].paid+=amt;
      if(split==="perhead"){ UNITS.forEach(u=>{ bal[u.id].share+=amt*heads(u.id)/totalHeads; }); return; }
      const sh=sharers(split); sh.forEach(s=>{ bal[s].share+=amt/sh.length; }); };
    LINES.forEach(l=>{ if(l.paidBy) add(l.paidBy,l.split,toB(l.cur,paidOf(l))); });
    SPEND.forEach(s=>{ if(s.paidBy) add(s.paidBy,s.split,toB(s.cur,s.amt)); });
    return bal;
  }
  function settle(bal){
    const cr=[], db=[]; Object.keys(bal).forEach(k=>{ const v=bal[k].paid-bal[k].share; if(v>0.5) cr.push([k,v]); else if(v<-0.5) db.push([k,-v]); });
    cr.sort((a,b)=>b[1]-a[1]); db.sort((a,b)=>b[1]-a[1]); const out=[];
    while(cr.length&&db.length){ const c=cr[0], d=db[0], x=Math.min(c[1],d[1]); out.push([d[0],c[0],x]); c[1]-=x; d[1]-=x; if(c[1]<0.5) cr.shift(); if(d[1]<0.5) db.shift(); }
    return out;
  }
  function renderSettle(){
    const el=document.getElementById("bSettle"); if(!el||!SPLIT) return;
    const bal=balances(), nm=id=>esc((UNITS.find(u=>u.id===id)||{name:id}).name), tx=settle(bal);
    const any=Object.keys(bal).some(k=>bal[k].paid>0);
    el.innerHTML=!any?'<div class="b-sub">Pick <b>Paid by</b> when you log a spend (or set paidBy on a booking in Trip Studio) and the balances appear here.</div>':
      '<table class="b-tbl"><thead><tr><th>'+(CFG.splitUnits==="groups"?"Group":"Person")+'</th><th>Paid</th><th>Fair share</th><th>Balance</th></tr></thead><tbody>'+UNITS.map(u=>{ const b=bal[u.id], v=b.paid-b.share; return '<tr><td><b>'+esc(u.name)+'</b></td><td>'+bm(b.paid)+'</td><td>'+bm(b.share)+'</td><td style="color:'+(v>=0?'var(--cp-success)':'var(--cp-danger)')+'">'+(v>=0?'+':'−')+bm(Math.abs(v))+'</td></tr>'; }).join("")+'</tbody></table>'+
      (tx.length?'<div class="b-settle">'+tx.map(t=>'<div>💸 <b>'+nm(t[0])+'</b> pays <b>'+nm(t[1])+'</b> '+bm(t[2])+'</div>').join("")+'</div>':'<div class="b-sub" style="margin-top:6px">✅ All square.</div>');
  }
  function renderAll(){ renderCards(); renderAttention(); renderUpcoming(); renderCat(); renderLines(); renderLog(); renderSettle(); persist(); }
  let toastT; function toast(m){ let el=document.getElementById("bToast"); if(!el){el=document.createElement("div");el.id="bToast";el.className="btoast";document.body.appendChild(el);} el.textContent=m; el.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove("show"),2800); }
  function serialize(target){
    target.budget.lines=LINES.map(l=>{ const o={cat:l.cat,label:l.label,date:l.date||"",cur:l.cur,est:l.est||0,actual:(l.actual!=null?l.actual:null)}; if(l.paid!=null)o.paid=l.paid; o.status=l.status; if(l.due)o.due=l.due; if(l.bucket)o.bucket=true; o.note=l.note||""; return o; });
    target.budget.spend=SPEND.map(s=>{ const o={date:s.date,label:s.label,cur:s.cur,amt:s.amt,bucket:s.bucket}; if(s.paidBy)o.paidBy=s.paidBy; if(s.split)o.split=s.split; return o; });
    target.budget.lines.forEach((o,i)=>{ const l=LINES[i]; if(l&&l.paidBy)o.paidBy=l.paidBy; if(l&&l.split)o.split=l.split; });
  }
  document.getElementById("budgetFilter").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b)return; curCat=b.getAttribute("data-c"); renderFilter(); renderLines(); });
  document.getElementById("budgetLines").addEventListener("click",e=>{
    const mk=e.target.closest("[data-mark]"); if(mk){ const l=LINES.find(x=>x._i===+mk.getAttribute("data-mark")); if(l){ l.paid=finalOf(l); l.status="paid"; if(l.actual==null) l.actual=l.est; renderAll(); toast("✓ Marked paid — "+l.label); } return; }
    const th=e.target.closest("th.sortable"); if(!th)return; const k=th.getAttribute("data-k"); if(sortKey===k) sortDir=-sortDir; else {sortKey=k; sortDir=1;} renderLines(); });
  document.getElementById("budgetLines").addEventListener("change",e=>{ const s=e.target.closest("select.bstat"); if(!s)return; const l=LINES.find(x=>x._i===+s.getAttribute("data-i")); if(l){ l.status=s.value; renderAll(); } });
  document.getElementById("budgetLines").addEventListener("input",e=>{
    const inp=e.target.closest("input.bnum"); if(!inp)return; const l=LINES.find(x=>x._i===+inp.getAttribute("data-i")); if(!l)return;
    const f=inp.getAttribute("data-f"), raw=inp.value.trim();
    if(f==="est"){ l.est=raw===""?0:parseFloat(raw); if(isNaN(l.est))l.est=0; } else { l[f]=raw===""?null:parseFloat(raw); if(l[f]!=null&&isNaN(l[f]))l[f]=null; }
    renderCards(); renderAttention(); renderUpcoming(); renderCat(); persist(); });
  document.getElementById("lgAdd").addEventListener("click",()=>{
    const amt=parseFloat((document.getElementById("lgAmt").value||"").replace(",","."));
    if(!amt||isNaN(amt)){ toast("Enter an amount"); return; }
    const sp={date:document.getElementById("lgDate").value,label:document.getElementById("lgLabel").value.trim(),cur:document.getElementById("lgCur").value,amt:amt,bucket:document.getElementById("lgBucket").value};
    const pb=document.getElementById("lgPaidBy"), sl=document.getElementById("lgSplit");
    if(pb&&pb.value){ sp.paidBy=pb.value; try{ localStorage.setItem("${SP}paidby",pb.value); }catch(e){} }
    if(sl&&sl.value&&sl.value!=="all") sp.split=sl.value;
    SPEND.push(sp);
    document.getElementById("lgAmt").value=""; document.getElementById("lgLabel").value=""; renderAll(); toast("Logged "+cm(document.getElementById("lgCur").value,amt));
  });
  document.getElementById("bSpendList").addEventListener("click",e=>{ const b=e.target.closest("[data-del]"); if(!b)return; SPEND.splice(+b.getAttribute("data-del"),1); renderAll(); });
  function syncSave(){ serialize(window.RAWDATA); window.ghSave("Budget update via app "+new Date().toISOString()); }
  document.getElementById("bExport").addEventListener("click",function(){
    const help=document.getElementById("bSaveHelp");
    if(window.ghGetToken&&window.ghGetToken()&&window.RAWDATA&&window.RAWDATA.budget){ if(help) help.hidden=true; syncSave(); return; }
    if(help){ help.hidden=false; help.scrollIntoView({behavior:"smooth",block:"nearest"}); }
  });
  document.getElementById("bSaveHelp").addEventListener("click",function(e){
    if(e.target.closest("#bConnect")){ if(window.ghConnect&&window.ghConnect()){ this.hidden=true; syncSave(); } }
    else if(e.target.closest("#bHelpClose")){ this.hidden=true; }
  });
  document.getElementById("bReset").addEventListener("click",()=>{ if(!confirm("Discard the budget changes and logged spends kept on this device?")) return; try{ localStorage.removeItem(LSKEY); localStorage.removeItem(LSSAVED); }catch(e){} location.reload(); });
  const lc=document.getElementById("lgCur"); if(lc){ const t=new Date().toISOString().slice(0,10), day=(DATA.days||[]).find(x=>x.date===t), c=day?String(day.city):""; let v=CFG.currencies.length?CFG.currencies[0].code:CFG.homeCurrency; const cc=CFG.cityCurrency||{}; Object.keys(cc).some(k=>{ if(c.indexOf(k)>=0){ v=cc[k]; return true; } return false; }); lc.value=v; }
  renderFilter(); renderAll();
  document.getElementById("budgetNote").textContent=B.note||"";
})();

/* ===== Suggestions tab: pick options for open slots, commit to trip-data.json ===== */
(function(){
  const SUGG = DATA.suggestions || [];
  const wrap = document.getElementById("suggestWrap");
  if(!wrap) return;
  const LSSEL = "${SP}sugg_sel";
  const committed = Object.assign({}, DATA.choices||{});
  let sel = Object.assign({}, committed);
  try{ const s=JSON.parse(localStorage.getItem(LSSEL)||"{}"); if(s&&typeof s==="object") Object.assign(sel, s); }catch(e){}
  const KIND_ICON = {dining:"🍽️", museum:"🎨", activity:"📍"};

  function render(){
    if(!SUGG.length){ wrap.innerHTML='<div class="foot" style="text-align:left">No open suggestions right now — everything is decided. 🎉</div>'; return; }
    wrap.innerHTML = SUGG.map(function(s){
      const chosen = sel[s.id]||"";
      const opts = (s.options||[]).map(function(o){
        const on = chosen===o.id;
        return '<label class="sg-opt'+(on?' on':'')+'" data-slot="'+s.id+'" data-opt="'+o.id+'">'+
          '<input type="radio" name="sg-'+s.id+'"'+(on?' checked':'')+'>'+
          '<span class="sg-o-main"><span class="sg-o-h"><b>'+o.label+'</b>'+
          (o.tier&&o.tier!=="—"?'<span class="sg-tier">'+o.tier+'</span>':'')+
          (o.price&&o.price!=="—"?'<span class="sg-price">'+o.price+'</span>':'')+'</span>'+
          (o.desc?'<span class="sg-o-d">'+o.desc+'</span>':'')+
          (o.link?'<a class="sg-link" href="'+o.link+'" target="_blank" rel="noopener">book ↗</a>':'')+
          '</span></label>';
      }).join("");
      const isCommitted = sel[s.id] && committed[s.id]===sel[s.id];
      const dirty = (sel[s.id]||"")!==(committed[s.id]||"");
      const badge = isCommitted ? '<span class="sg-badge ok">✓ committed</span>' : ((dirty && sel[s.id]) ? '<span class="sg-badge dirty">● unsaved pick</span>' : '');
      return '<div class="sg-slot" id="sg-'+s.id+'"><div class="sg-head"><div><span class="sg-flag">'+(KIND_ICON[s.kind]||"📌")+'</span> <b>'+s.slot+'</b>'+badge+'</div>'+
        '<div class="sg-meta">'+(s.city?s.city+' · ':'')+fmt(s.date)+(s.time?' · '+s.time:'')+(s.apply===false?' · note only':'')+'</div></div>'+
        '<div class="sg-opts">'+opts+'</div></div>';
    }).join("");
  }

  wrap.addEventListener("click", function(e){
    const lab=e.target.closest(".sg-opt"); if(!lab) return;
    if(e.target.closest(".sg-link")) return;
    e.preventDefault();
    const slot=lab.getAttribute("data-slot"), opt=lab.getAttribute("data-opt");
    if(sel[slot]===opt){ delete sel[slot]; } else { sel[slot]=opt; }
    persistLocal(); render(); updateBar();
  });

  function persistLocal(){ try{ localStorage.setItem(LSSEL, JSON.stringify(sel)); }catch(e){} }
  function pending(){ return SUGG.filter(function(s){ return (sel[s.id]||"")!==(committed[s.id]||""); }).length; }
  function updateBar(){
    const n=pending(), el=document.getElementById("sgDirty");
    if(el){
      if(!n){ el.textContent="✓ In sync with trip-data.json"; el.className="dirty"; }
      else { el.textContent="● "+n+" pick"+(n>1?"s":"")+" not committed — click Commit"; el.className="dirty on"; }
    }
    const rb=document.getElementById("sgReset"); if(rb) rb.style.display=n?"inline-block":"none";
  }

  let toastT; function toast(m){ let el=document.getElementById("bToast"); if(!el){el=document.createElement("div");el.id="bToast";el.className="btoast";document.body.appendChild(el);} el.textContent=m; el.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(function(){el.classList.remove("show");},3200); }

  /* live-apply committed picks into the in-memory itinerary for instant feedback */
  function applyToItin(){
    const touched=new Set();
    const parseT=function(t){ const m=String(t||"").match(/(\\d{1,2}):(\\d{2})\\s*([ap])/i); if(!m) return -1; let h=parseInt(m[1],10)%12; if(/p/i.test(m[3])) h+=12; return h*60+parseInt(m[2],10); };
    SUGG.forEach(function(s){
      if(s.apply===false) return;
      const optId=committed[s.id]; if(!optId||optId==="skip"||optId==="none") return;
      const opt=(s.options||[]).find(function(o){return o.id===optId;}); if(!opt) return;
      const day=(DATA.days||[]).find(function(x){return x.date===s.date;}); if(!day) return;
      const prefix = s.kind==="museum" ? "" : (/lunch/i.test(s.slot)?"Lunch: ":(/dinner/i.test(s.slot)?"Dinner: ":""));
      const text = prefix+opt.label+(opt.desc?" — "+opt.desc:"");
      const status = s.commitStatus||"book";
      const ex=day.items.find(function(i){return i.time===s.time;});
      if(ex){ ex.text=text; ex.status=status; } else { day.items.push({time:s.time,text:text,status:status}); touched.add(day); }
    });
    touched.forEach(function(day){ day.items.sort(function(a,b){ return parseT(a.time)-parseT(b.time); }); });
    if(window.__itinRefresh) window.__itinRefresh();
  }

  /* ---- write choices back to trip-data.json (File System Access API) ---- */
  const IDB_DB="${CFG.slug.replace(/-/g, "")}", IDB_STORE="handles";
  function idbOpen(){ return new Promise(function(res,rej){ const r=indexedDB.open(IDB_DB,1); r.onupgradeneeded=function(){r.result.createObjectStore(IDB_STORE);}; r.onsuccess=function(){res(r.result);}; r.onerror=function(){rej(r.error);}; }); }
  function idbGet(k){ return idbOpen().then(function(db){ return new Promise(function(res,rej){ const t=db.transaction(IDB_STORE,"readonly").objectStore(IDB_STORE).get(k); t.onsuccess=function(){res(t.result);}; t.onerror=function(){rej(t.error);}; }); }).catch(function(){return null;}); }
  function idbSet(k,v){ return idbOpen().then(function(db){ return new Promise(function(res,rej){ const t=db.transaction(IDB_STORE,"readwrite"); t.objectStore(IDB_STORE).put(v,k); t.oncomplete=function(){res();}; t.onerror=function(){rej(t.error);}; }); }).catch(function(){}); }
  let fileHandle=null;
  idbGet("tripFile").then(function(h){ if(h&&h.queryPermission){ h.queryPermission({mode:"readwrite"}).then(function(p){ if(p==="granted") fileHandle=h; }); } });

  function replaceChoices(base){
    const body=JSON.stringify(sel);
    if(/("choices"\\s*:\\s*)\\{[^}]*\\}/.test(base)){ return base.replace(/("choices"\\s*:\\s*)\\{[^}]*\\}/, '$1'+body); }
    return null;
  }
  function fallbackDl(text){ const a=document.createElement("a"); a.href="data:application/json;charset=utf-8,"+encodeURIComponent(text); a.download="trip-data.json"; a.click(); toast("Downloaded trip-data.json — replace the file in the trip folder, then rebuild"); }

  async function commit(){
    let base=RAWTEXT;
    try{ if(fileHandle){ const perm=await fileHandle.queryPermission({mode:"readwrite"}); if(perm==="granted"){ const f=await fileHandle.getFile(); base=await f.text(); } } }catch(e){}
    let text=replaceChoices(base);
    if(text==null){ text=replaceChoices(RAWTEXT); }
    if(text==null){ toast("Couldn't find the choices block — run node build-trip.js once, then retry."); return; }
    if(!window.showOpenFilePicker){ fallbackDl(text); markCommitted(); return; }
    try{
      if(!fileHandle){
        const picked=await window.showOpenFilePicker({multiple:false,types:[{description:"Trip data",accept:{"application/json":[".json"]}}]});
        fileHandle=picked[0]; idbSet("tripFile",fileHandle);
      } else {
        let perm=await fileHandle.queryPermission({mode:"readwrite"});
        if(perm!=="granted"){ perm=await fileHandle.requestPermission({mode:"readwrite"}); if(perm!=="granted") throw new Error("perm"); }
      }
      try{ const f=await fileHandle.getFile(); const live=await f.text(); const t2=replaceChoices(live); if(t2!=null) text=t2; }catch(e){}
      const w=await fileHandle.createWritable(); await w.write(text); await w.close();
      markCommitted();
      toast("✓ Committed to trip-data.json — run node build-trip.js to refresh the Word doc");
    }catch(e){
      if(e&&e.name==="AbortError"){ toast("Commit cancelled"); return; }
      fallbackDl(text); markCommitted();
    }
  }
  function markCommitted(){
    Object.keys(committed).forEach(function(k){ delete committed[k]; });
    Object.assign(committed, sel);
    try{ localStorage.removeItem(LSSEL); }catch(e){}
    applyToItin();
    render(); updateBar();
  }

  document.getElementById("sgCommit").addEventListener("click", function(){
    if(window.ghGetToken && window.ghGetToken()){
      window.RAWDATA.choices = Object.assign({}, window.RAWDATA.choices||{}, sel);
      window.ghSave("Suggestions update via app "+new Date().toISOString());
    } else { commit(); }
  });
  document.getElementById("sgReset").addEventListener("click", function(){
    sel=Object.assign({}, committed);
    try{ localStorage.removeItem(LSSEL); }catch(e){}
    render(); updateBar();
  });

  render(); updateBar();
})();

/* deep-link tab via hash */
if(location.hash){const id=location.hash.slice(1); if(id==="fx") window.__activateTab("fx"); else if(document.querySelector('section.panel[data-tab="'+id+'"]')) activateTab(id);}
} /* end boot */

async function loadAndBoot(){
  RAWTEXT = BAKED_RAW; RAWDATA = JSON.parse(BAKED_RAW);
  let __tok="";
  try{
    const hm=(location.hash||"").match(/tok=([^&]+)/);
    if(hm){ localStorage.setItem("${SP}gh_token", decodeURIComponent(hm[1])); if(history.replaceState) history.replaceState(null,"",location.pathname+location.search); }
    __tok = localStorage.getItem("${SP}gh_token")||"";
  }catch(e){}
  let loaded=false;
  if(__tok&&GH.on){
    try{
      const api="https://api.github.com/repos/"+GH.owner+"/"+GH.repo+"/contents/"+GH.path.split("/").map(encodeURIComponent).join("/")+"?ref="+GH.branch;
      const r=await fetch(api, {cache:"no-store", headers:{Authorization:"Bearer "+__tok, Accept:"application/vnd.github+json", "X-GitHub-Api-Version":"2022-11-28"}});
      if(r.ok){ const j=await r.json(); const txt=decodeURIComponent(escape(atob(String(j.content||"").replace(/\\n/g,"")))); JSON.parse(txt); RAWTEXT=txt; RAWDATA=JSON.parse(txt); loaded=true; }
    }catch(e){}
  }
  if(!loaded&&GH.on){
    try{
      const u = GH.rawBase+"/"+GH.owner+"/"+GH.repo+"/"+GH.branch+"/"+GH.path+"?t="+Date.now();
      const r2 = await fetch(u, {cache:"no-store"});
      if(r2.ok){ const t2=await r2.text(); JSON.parse(t2); RAWTEXT=t2; RAWDATA=JSON.parse(t2); }
    }catch(e){}
  }
  try{
    const bakedData = JSON.parse(BAKED_RAW);
    if((!Array.isArray(RAWDATA.shopping) || !RAWDATA.shopping.length) && Array.isArray(bakedData.shopping) && bakedData.shopping.length){
      RAWDATA.shopping = bakedData.shopping;
    }
    Object.keys(bakedData).forEach(function(k){ if(RAWDATA[k]==null) RAWDATA[k]=bakedData[k]; });
  }catch(e){}
  DATA = applyChoicesClient(__clone(RAWDATA));
  window.RAWDATA = RAWDATA;
  try{ boot(); }catch(e){ console.error("boot error", e); }
  window.__booted = true;
  try{ document.dispatchEvent(new CustomEvent("app:booted")); }catch(e){}
}
loadAndBoot();
</script>
<script>
/* ============ Edit tab: in-app booking editor + GitHub write-back ============ */
(function(){
  var TK="${SP}gh_token", wired=false, dirty=false;
  try{ var __m=(location.hash||"").match(/tok=([^&]+)/); if(__m){ localStorage.setItem(TK, decodeURIComponent(__m[1])); if(history.replaceState) history.replaceState(null,"",location.pathname+location.search); } }catch(e){}
  var STAT=["booked","confirmed","to_book","book","upgrade","tentative","payday","walk_up","optional","open","later","action","closed","dropped"];
  var esc=function(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); };
  var getTok=function(){ try{ return localStorage.getItem(TK)||""; }catch(e){ return ""; } };
  var setTok=function(t){ try{ t?localStorage.setItem(TK,t):localStorage.removeItem(TK); }catch(e){} };
  var b64=function(s){ return btoa(unescape(encodeURIComponent(s))); };
  var unb64=function(s){ return decodeURIComponent(escape(atob(String(s).replace(/\\n/g,"")))); };
  var authH=function(t){ return {Authorization:"Bearer "+t, Accept:"application/vnd.github+json", "Content-Type":"application/json", "X-GitHub-Api-Version":"2022-11-28"}; };
  function toast(m){ var el=document.getElementById("bToast"); if(!el){ el=document.createElement("div"); el.id="bToast"; el.className="btoast"; document.body.appendChild(el); } el.textContent=m; el.classList.add("show"); setTimeout(function(){ el.classList.remove("show"); },3600); }
  function setDirty(v){ dirty=v; var s=document.getElementById("edDirty"); if(s){ s.textContent=v?"● unsaved edits":"✓ in sync"; s.className="dirty"+(v?" on":""); } var sv=document.getElementById("edSave"); if(sv) sv.disabled=!v; }

  var SPECS=[
    {key:"hotels",label:"Hotels",fields:["city","dates","nights","name","conf","address","price","notes"],tmpl:function(){ return {city:"",dates:"",nights:1,status:"to_book",name:"",conf:"",address:"",price:"",notes:""}; }},
    {key:"flights",label:"Flights",fields:["leg","dir","dates","carrier","detail","conf"],tmpl:function(){ return {leg:"",dir:"",dates:"",carrier:"",detail:"",status:"to_book",conf:""}; }},
    {key:"trains",label:"Trains",fields:["n","date","route","service","time","book"],tmpl:function(){ return {n:0,date:"",route:"",service:"",time:"",book:"",status:"to_book"}; }},
    {key:"tickets",label:"Tickets",fields:["item","date","provider","notes"],tmpl:function(){ return {item:"",date:"",provider:"",status:"to_book",notes:""}; }},
    {key:"dining",label:"Dining",fields:["city","name","tier","why","when","price","booking"],tmpl:function(){ return {city:"",name:"",tier:"",why:"",when:"",price:"",booking:"",status:"to_book"}; }},
    {key:"segments",label:"Cities",fields:["city","country","flag","checkin","checkout","nights","role","blurb"],tmpl:function(){ return {city:"",country:"",flag:"",checkin:"",checkout:"",nights:1,role:"",blurb:""}; }},
    {key:"decisions",label:"Decisions",fields:["id","q","options"],tmpl:function(){ return {id:0,q:"",options:"",status:"open"}; }}
  ];
  function statusSel(cur){ return '<select class="ed-st" data-f="status">'+STAT.map(function(s){ return '<option'+(s===cur?" selected":"")+">"+s+"</option>"; }).join("")+"</select>"; }
  function fieldRow(f,val){
    var long=["notes","blurb","why","detail","options","address","book"].indexOf(f)>=0;
    var inp = long ? '<textarea class="ed-in" rows="2" data-f="'+f+'">'+esc(val)+'</textarea>'
                   : '<input class="ed-in" data-f="'+f+'" value="'+esc(val)+'">';
    return '<label class="ed-fl"><span>'+f+'</span>'+inp+'</label>';
  }
  function itemCard(spec,obj,idx){
    var title=obj.name||obj.city||obj.item||obj.leg||obj.route||obj.q||("#"+(idx+1));
    return '<div class="ed-card" data-key="'+spec.key+'" data-idx="'+idx+'">'+
      '<div class="ed-card-h"><span>'+esc(title)+'</span>'+
      (spec.key!=="segments"?'<span class="ed-status">'+statusSel(obj.status||"to_book")+'</span>':'')+
      '<button class="ed-del btn-mini alt" data-role="del" title="Delete">✕</button></div>'+
      '<div class="ed-fields">'+spec.fields.map(function(f){ return fieldRow(f,obj[f]); }).join("")+'</div></div>';
  }
  function sectionHtml(spec){
    var arr=window.RAWDATA[spec.key]||[];
    return '<details class="ed-sec" open><summary>'+spec.label+' <span class="ed-count">('+arr.length+')</span></summary>'+
      '<div class="ed-list">'+arr.map(function(o,i){ return itemCard(spec,o,i); }).join("")+'</div>'+
      '<button class="btn-mini ed-add" data-key="'+spec.key+'">+ Add</button></details>';
  }
  function dayItemRow(di,ii,it){
    var s=(typeof it==="string")?{time:"",text:it,status:"confirmed"}:it;
    return '<div class="ed-item" data-di="'+di+'" data-ii="'+ii+'">'+
      '<input class="ed-in ed-time" data-f="time" value="'+esc(s.time)+'" placeholder="time">'+
      '<input class="ed-in ed-text" data-f="text" value="'+esc(s.text)+'" placeholder="text">'+
      statusSel(s.status||"confirmed")+
      '<button class="ed-del btn-mini alt" data-role="delitem" title="Delete">✕</button>'+
      '<input class="ed-in ed-detail" data-f="detail" value="'+esc(s.detail||"")+'" placeholder="detail (optional — shown when the row is expanded)"></div>';
  }
  function daysHtml(){
    var days=window.RAWDATA.days||[];
    return '<details class="ed-sec"><summary>Day-by-day items <span class="ed-count">('+days.length+' days)</span></summary>'+
      days.map(function(d,di){ return '<details class="ed-day"><summary>'+esc(d.dow)+' '+esc(d.date)+' · '+esc(d.city)+'</summary>'+
        '<div class="ed-items">'+(d.items||[]).map(function(it,ii){ return dayItemRow(di,ii,it); }).join("")+'</div>'+
        '<button class="btn-mini ed-add-item" data-di="'+di+'">+ Add item</button></details>'; }).join("")+'</details>';
  }
  function mountEditor(){
    var root=document.getElementById("editRoot"); if(!root) return;
    root.innerHTML =
      '<div class="ed-bar"><span id="ghState" class="ed-gh">…</span>'+
      '<button id="edSave" class="btn-mini" disabled>💾 Save to GitHub</button>'+
      '<button id="edReload" class="btn-mini">↻ Reload latest</button>'+
      '<span id="edDirty" class="dirty">✓ in sync</span></div>'+
      '<div class="ed-hint">Edit any booking below, then <b>Save to GitHub</b> — it writes <b>trip-data.json</b> in your repo, the one source of truth Scout also reads &amp; writes. After a save the page reloads with the latest.</div>'+
      SPECS.map(sectionHtml).join("")+daysHtml();
    wireOnce();
    renderGhState();
    setDirty(dirty);
  }
  function locate(el){
    var item=el.closest(".ed-item"); if(item) return {kind:"item", di:+item.getAttribute("data-di"), ii:+item.getAttribute("data-ii")};
    var card=el.closest(".ed-card"); if(card) return {kind:"card", key:card.getAttribute("data-key"), idx:+card.getAttribute("data-idx")};
    return null;
  }
  function coerce(f,v){ if(f==="nights"||f==="n"||f==="id"){ var n=parseInt(v,10); return isNaN(n)?v:n; } return v; }
  function setVal(loc,f,v){
    if(loc.kind==="item"){ var d=window.RAWDATA.days[loc.di]; var it=d.items[loc.ii]; if(typeof it==="string"){ it={time:"",text:it,status:"confirmed"}; d.items[loc.ii]=it; } it[f]=coerce(f,v); }
    else { var arr=window.RAWDATA[loc.key]; if(!arr||!arr[loc.idx]) return; arr[loc.idx][f]=coerce(f,v); }
    setDirty(true);
  }
  function onField(e){
    var t=e.target;
    if(t.classList && (t.classList.contains("ed-in")||t.classList.contains("ed-st"))){
      var loc=locate(t); if(loc) setVal(loc, t.getAttribute("data-f"), t.value);
    }
  }
  function onClick(e){
    var cl=function(sel){ return e.target.closest(sel); };
    if(cl("#edSave")){ saveGitHub(); return; }
    if(cl("#edReload")){ location.reload(); return; }
    if(cl("#ghConnectLink")){ e.preventDefault(); var t=prompt("Paste a GitHub fine-grained token with Contents: Read and write on the ${REPO_NAME} repo:"); if(t){ setTok(t.trim()); renderGhState(); } return; }
    if(cl("#ghDisc")){ e.preventDefault(); setTok(""); renderGhState(); return; }
    var del=cl('[data-role="del"]'); if(del){ var c=del.closest(".ed-card"); window.RAWDATA[c.getAttribute("data-key")].splice(+c.getAttribute("data-idx"),1); setDirty(true); mountEditor(); return; }
    var dit=cl('[data-role="delitem"]'); if(dit){ var it=dit.closest(".ed-item"); window.RAWDATA.days[+it.getAttribute("data-di")].items.splice(+it.getAttribute("data-ii"),1); setDirty(true); mountEditor(); return; }
    var add=cl(".ed-add"); if(add){ var key=add.getAttribute("data-key"); var spec=SPECS.filter(function(s){ return s.key===key; })[0]; window.RAWDATA[key]=window.RAWDATA[key]||[]; window.RAWDATA[key].push(spec.tmpl()); setDirty(true); mountEditor(); return; }
    var ai=cl(".ed-add-item"); if(ai){ var d=window.RAWDATA.days[+ai.getAttribute("data-di")]; d.items=d.items||[]; d.items.push({time:"",text:"",status:"book"}); setDirty(true); mountEditor(); return; }
  }
  function wireOnce(){
    if(wired) return; wired=true;
    var root=document.getElementById("editRoot");
    root.addEventListener("input", onField);
    root.addEventListener("change", onField);
    root.addEventListener("click", onClick);
  }
  function renderGhState(){
    var el=document.getElementById("ghState"); if(!el) return; var t=getTok();
    if(!t){ el.innerHTML='🔗 <a href="#" id="ghConnectLink">Connect GitHub to save</a>'; return; }
    el.textContent="GitHub: checking…";
    fetch("https://api.github.com/repos/"+GH.owner+"/"+GH.repo, {headers:authH(t)}).then(function(r){
      if(r.ok) el.innerHTML='✅ GitHub connected · <a href="#" id="ghDisc">disconnect</a>';
      else if(r.status===401||r.status===403) el.innerHTML='⚠️ token invalid · <a href="#" id="ghConnectLink">re-enter</a>';
      else el.textContent="GitHub: HTTP "+r.status;
    }).catch(function(){ el.textContent="GitHub: offline (view-only)"; });
  }
  function saveGitHub(msg){
    var t=getTok(); if(!t){ toast("Connect GitHub first"); renderGhState(); return; }
    var api="https://api.github.com/repos/"+GH.owner+"/"+GH.repo+"/contents/"+GH.path.split("/").map(encodeURIComponent).join("/");
    var sv=document.getElementById("edSave"); if(sv){ sv.disabled=true; sv.textContent="Saving…"; }
    fetch(api+"?ref="+GH.branch, {headers:authH(t), cache:"no-store"}).then(function(g){
      if(g.status===401||g.status===403){ toast("Token invalid or lacks Contents write"); return Promise.reject("auth"); }
      if(g.ok) return g.json();
      return {};
    }).then(function(j){
      var sha=j&&j.sha?j.sha:null;
      var serverText=(j&&j.content)?unb64(j.content):null;
      if(serverText!=null && RAWTEXT && serverText!==RAWTEXT){
        if(!confirm("The trip data on GitHub changed since you opened this page (Scout may have edited it). Overwrite with your changes? Cancel = reload the latest first.")){ location.reload(); return Promise.reject("reload"); }
      }
      window.RAWDATA.meta=window.RAWDATA.meta||{};
      window.RAWDATA.meta.lastAppEdit=new Date().toISOString().slice(0,16).replace("T"," ")+" (edited in app)";
      var content=JSON.stringify(window.RAWDATA,null,2);
      var body={message:(msg||("Edit via trip app "+new Date().toISOString())), content:b64(content), branch:GH.branch};
      if(sha) body.sha=sha;
      return fetch(api, {method:"PUT", headers:authH(t), body:JSON.stringify(body)}).then(function(p){
        if(p.ok){ RAWTEXT=content; setDirty(false); toast("✓ Saved to GitHub — reloading"); setTimeout(function(){ location.reload(); },1000); }
        else return p.json().then(function(ej){ toast("Save failed: "+p.status+" "+(ej.message||"")); }).catch(function(){ toast("Save failed: "+p.status); });
      });
    }).catch(function(e){ if(e!=="auth"&&e!=="reload") toast("Save error"); }).then(function(){
      var s2=document.getElementById("edSave"); if(s2){ s2.textContent="💾 Save to GitHub"; s2.disabled=!dirty; }
    });
  }
  window.ghSave=saveGitHub; window.ghGetToken=getTok; window.ghRenderState=renderGhState;
  window.ghConnect=function(){ var t=prompt("One-time setup for this device — paste a GitHub fine-grained token with Contents: Read and write on the ${REPO_NAME} repo:"); if(t&&t.trim()){ setTok(t.trim()); renderGhState(); return true; } return false; };
  if(window.__booted) mountEditor(); else document.addEventListener("app:booted", mountEditor);
})();
</script>
<script>
(function(){
  var HOME=CFG.homeCurrency, FOR=CFG.currencies.map(function(x){return x.code;});
  var CUR=[HOME].concat(FOR), SYM=CFG.symbols, NAME={}, WHERE={};
  NAME[HOME]=CFG.homeCurrencyName||HOME; CFG.currencies.forEach(function(x){ NAME[x.code]=x.name; WHERE[x.code]=x.where; });
  var KEY="${SP}fx_cache", rates=null, meta=null;
  var FALLBACK={rates:Object.assign({},CFG.fallbackRates),date:CFG.fallbackRatesDate||"build time",src:"built-in fallback"};
  function el(id){return document.getElementById(id);}
  function fmt(v,c){ if(!isFinite(v)) return "—"; var d=Math.abs(v)>=1000?0:2; return (SYM[c]||"")+v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}); }
  function usdPer(c){ return 1/rates[c]; }
  function scaleOf(c){ var u=usdPer(c); if(!isFinite(u)||u<=0||u>=0.2) return 1; return Math.pow(10,Math.round(Math.log(1/u)/Math.LN10)); }
  function convert(a,from,to){ return a/rates[from]*rates[to]; }
  function setStatus(kind,msg){ el("fxDot").className="fx-dot "+kind; el("fxStatus").textContent=msg; }
  function ago(t){ var m=Math.round((Date.now()-t)/60000); if(m<1) return "just now"; if(m<60) return m+" min ago"; var h=Math.round(m/60); return h<48?h+" h ago":Math.round(h/24)+" days ago"; }
  function tip(c){ var u=usdPer(c), s=(SYM[c]||c+" ");
    if(u>=0.5&&u<=2){ var p=Math.round((u-1)*100); return "Quick math: "+(p>=0?"add ~"+p:"take off ~"+(-p))+"% → "+s+"20 ≈ "+fmt(20*u,HOME)+", "+s+"50 ≈ "+fmt(50*u,HOME); }
    var m=scaleOf(c); return "Quick math: "+s+(20*m).toLocaleString("en-US")+" ≈ "+fmt(20*m*u,HOME)+", "+s+(50*m).toLocaleString("en-US")+" ≈ "+fmt(50*m*u,HOME); }
  function renderCards(){
    el("fxCards").innerHTML=FOR.map(function(c){ var u=usdPer(c);
      return '<div class="fx-card"><div class="fx-cur">'+c+' · '+NAME[c]+'</div><div class="fx-big">1 '+c+' = '+(SYM[HOME]||HOME+" ")+u.toFixed(u<0.1?5:3)+'</div><div class="fx-inv">'+(SYM[HOME]||HOME+" ")+'1 = '+fmt(rates[c],c)+(WHERE[c]?' · '+WHERE[c]:'')+'</div><div class="fx-tip">'+tip(c)+'</div></div>'; }).join("");
    var amts=[5,10,20,50,100,250,500], same=FOR.every(function(c){ return scaleOf(c)===scaleOf(FOR[0]); }), m0=FOR.length?scaleOf(FOR[0]):1;
    el("fxCheat").innerHTML=same
      ? '<table><tr><th>Local amount</th>'+FOR.map(function(c){ return '<th>'+String(SYM[c]||c).trim()+' → '+HOME+'</th>'; }).join("")+'</tr>'+amts.map(function(a){ return '<tr><td><b>'+(a*m0).toLocaleString("en-US")+'</b></td>'+FOR.map(function(c){ return '<td>'+fmt(a*m0*usdPer(c),HOME)+'</td>'; }).join("")+'</tr>'; }).join("")+'</table>'
      : '<table><tr>'+FOR.map(function(c){ return '<th>'+c+' → '+HOME+'</th>'; }).join("")+'</tr>'+amts.map(function(a){ return '<tr>'+FOR.map(function(c){ var m=scaleOf(c); return '<td><b>'+fmt(a*m,c)+'</b> = '+fmt(a*m*usdPer(c),HOME)+'</td>'; }).join("")+'</tr>'; }).join("")+'</table>';
  }
  function parseAmt(){ var v=parseFloat(String(el("fxAmt").value).replace(/,/g,"")); return isFinite(v)?v:0; }
  function calc(){ if(!rates) return; var a=parseAmt(), f=el("fxFrom").value, t=el("fxTo").value, out=convert(a,f,t);
    el("fxOut").textContent=fmt(a,f)+" = "+fmt(out,t);
    el("fxAll").textContent=CUR.filter(function(c){return c!==f&&c!==t;}).map(function(c){return fmt(convert(a,f,c),c);}).join("  ·  ");
    try{ localStorage.setItem("${SP}fx_sel",JSON.stringify({f:f,t:t})); }catch(e){} }
  function renderAll(){ renderCards(); calc(); }
  function apply(r,date,src,fetchedAt,kind){ rates=r; meta={date:date,src:src,at:fetchedAt}; renderAll();
    setStatus(kind,(kind==="live"?"Live":"Saved")+" · rates dated "+date+" · "+src+" · fetched "+ago(fetchedAt)); }
  function pick(src){ var o={}; o[HOME]=1; FOR.forEach(function(k){ if(src&&src[k]!=null) o[k]=src[k]; }); return o; }
  function fromFrankfurter(){ return fetch("https://api.frankfurter.app/latest?from="+HOME+"&to="+FOR.join(","),{cache:"no-store"}).then(function(r){if(!r.ok) throw 0; return r.json();}).then(function(j){ return {rates:pick(j.rates),date:j.date,src:"ECB via Frankfurter"}; }); }
  function fromErApi(){ return fetch("https://open.er-api.com/v6/latest/"+HOME,{cache:"no-store"}).then(function(r){if(!r.ok) throw 0; return r.json();}).then(function(j){ if(j.result!=="success") throw 0; return {rates:pick(j.rates),date:(j.time_last_update_utc||"").slice(5,16),src:"ExchangeRate-API"}; }); }
  function load(){ setStatus("", "Fetching live rates…");
    fromErApi().catch(function(){ return fromFrankfurter(); }).then(function(x){ var now=Date.now(); try{ localStorage.setItem(KEY,JSON.stringify({base:HOME,rates:x.rates,date:x.date,src:x.src,at:now})); }catch(e){} apply(x.rates,x.date,x.src,now,"live"); })
    .catch(function(){ var c=null; try{ c=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){}
      if(c&&c.rates){ apply(c.rates,c.date,c.src,c.at,"cache"); setStatus("cache","Offline — using last saved rates ("+c.date+", fetched "+ago(c.at)+")"); }
      else { apply(FALLBACK.rates,FALLBACK.date,FALLBACK.src,Date.now(),"off"); setStatus("off","Offline — using built-in fallback rates from "+FALLBACK.date); } }); }
  function init(){
    if(!FOR.length) return;
    var opts=CUR.map(function(c){return '<option value="'+c+'">'+c+' — '+NAME[c]+'</option>';}).join("");
    el("fxFrom").innerHTML=opts; el("fxTo").innerHTML=opts;
    var sel={f:FOR[0],t:HOME}; try{ var s2=JSON.parse(localStorage.getItem("${SP}fx_sel")||"null"); if(s2&&CUR.indexOf(s2.f)>=0&&CUR.indexOf(s2.t)>=0) sel=s2; }catch(e){}
    el("fxFrom").value=sel.f; el("fxTo").value=sel.t;
    var chips=FOR.map(function(c){ return c+"→"+HOME; }).concat(FOR.slice(0,2).map(function(c){ return HOME+"→"+c; })); if(FOR.length>1) chips.push(FOR[0]+"→"+FOR[1]);
    el("fxChips").innerHTML=chips.map(function(p){return '<button type="button" data-p="'+p+'">'+p+'</button>';}).join("");
    el("fxChips").addEventListener("click",function(e){ var b=e.target.closest("button"); if(!b) return; var p=b.getAttribute("data-p").split("→"); el("fxFrom").value=p[0]; el("fxTo").value=p[1]; calc(); });
    ["fxAmt","fxFrom","fxTo"].forEach(function(id){ el(id).addEventListener("input",calc); el(id).addEventListener("change",calc); });
    el("fxAmt").addEventListener("focus",function(){ this.select(); });
    el("fxSwap").addEventListener("click",function(){ var f=el("fxFrom").value; el("fxFrom").value=el("fxTo").value; el("fxTo").value=f; calc(); });
    el("fxRefresh").addEventListener("click",load);
    var c=null; try{ c=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){}
    if(c&&c.rates) apply(c.rates,c.date,c.src,c.at,"cache"); else apply(FALLBACK.rates,FALLBACK.date,FALLBACK.src,Date.now(),"off");
    load(); setInterval(load,30*60*1000);
    document.addEventListener("visibilitychange",function(){ if(!document.hidden && meta && Date.now()-meta.at>30*60*1000) load(); });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();

/* 🗣 Language tab + itinerary language chips */
(function(){
  var L = ${JSON.stringify(LANG)};
  var KNOWN_KEY="${SP}lang_known", SEL_KEY="${SP}lang_sel", NAME_KEY="${SP}resname";
  var cur=null, mode="phrases", ITEMS=[], deck=null, di=0, revealed=false;
  var RULES=CFG.langRules;
  var CITY_LANG=CFG.reservationLang;
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function ls(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
  function known(){ try{ return JSON.parse(ls(KNOWN_KEY)||"{}"); }catch(e){ return {}; } }
  function resName(){ return ls(NAME_KEY)||CFG.reservationName; }
  function main(p,lg){ return lg==="ch" ? (p.ch||p.de) : p[lg]; }
  function clean(t){ return String(t).split("(")[0].split("…").join("").split(" / ").join(", ").trim(); }
  function dayLangs(d){
    var t=(d.city||"")+" "+(d.cities||[]).join(" "), found={};
    RULES.forEach(function(r){ var i=t.indexOf(r[0]); if(i>=0 && (found[r[1]]==null || i<found[r[1]])) found[r[1]]=i; });
    return Object.keys(found).filter(function(k){ return !!L.langs[k]; }).sort(function(a,b){ return found[a]-found[b]; });
  }
  function isoToday(){ var n=new Date(), p=function(x){ return (x<10?"0":"")+x; }; return n.getFullYear()+"-"+p(n.getMonth()+1)+"-"+p(n.getDate()); }
  function todayInfo(){
    if(typeof DATA==="undefined"||!DATA||!DATA.days) return null;
    var iso=isoToday(), days=DATA.days;
    var d=days.find(function(x){ return x.date===iso; });
    if(d) return {kind:"today", day:d, langs:dayLangs(d)};
    if(iso<days[0].date){ var f=days.find(function(x){ return dayLangs(x).length; }); return f?{kind:"before", day:f, langs:dayLangs(f)}:null; }
    return null;
  }
  function speak(text,lg,slow){
    if(!("speechSynthesis" in window)){ alert("This browser can't play audio phrases — try Safari or Chrome on your phone."); return; }
    var tts=L.langs[lg].tts, u=new SpeechSynthesisUtterance(clean(text));
    u.lang=tts; u.rate=slow?0.6:0.92;
    var vs=speechSynthesis.getVoices()||[];
    var v=vs.find(function(x){ return x.lang.split("_").join("-")===tts; })||vs.find(function(x){ return x.lang.toLowerCase().indexOf(tts.slice(0,2))===0; });
    if(v) u.voice=v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  function big(it){
    var o=document.createElement("div"); o.className="lg-big";
    o.innerHTML='<span class="bx">tap to close ✕</span><div class="bl">'+esc(it.text)+'</div><div class="be">'+esc(it.en)+'</div>';
    o.addEventListener("click",function(){ o.remove(); }); document.body.appendChild(o);
  }
  function btns(i){ return '<div class="lg-btns"><button data-act="say" data-i="'+i+'" title="Play">🔊</button><button data-act="slow" data-i="'+i+'" title="Play slowly">🐢</button><button data-act="big" data-i="'+i+'" title="Show full-screen">⤢</button></div>'; }
  function card(text,pron,en,lg,extra){
    var i=ITEMS.push({text:text,en:en,lg:lg})-1;
    return '<div class="lg-card"><div class="lgb"><div class="lgl">'+esc(text)+'</div>'+(pron?'<div class="lgp">'+esc(pron)+'</div>':'')+'<div class="lge">'+esc(en)+'</div>'+(extra||'')+'</div>'+btns(i)+'</div>';
  }
  function renderToday(){
    var t=todayInfo(), box=el("lgToday"); if(!box) return;
    if(!t||!t.langs.length){ box.innerHTML="🗣 Pick a language below. Your itinerary days also show a language chip — tap it to jump here."; return; }
    var lg=t.langs[0], meta=L.langs[lg], hello=main(L.phrases[0],lg), thx=main(L.phrases.find(function(p){return p.id==="thanks";}),lg);
    var when = t.kind==="today" ? "Today ("+t.day.dow+" "+fmt(t.day.date)+") — "+esc(t.day.city) : "First stop that needs a local language: "+esc(t.day.city)+" on "+t.day.dow+" "+fmt(t.day.date);
    var i1=ITEMS.push({text:hello[0],en:"Hello",lg:lg})-1, i2=ITEMS.push({text:thx[0],en:"Thank you",lg:lg})-1;
    box.innerHTML='<b>📍 '+when+'</b> → '+meta.flag+' <b>'+meta.name+'</b>'+(t.langs.length>1?' (also '+t.langs.slice(1).map(function(x){return L.langs[x].flag+" "+L.langs[x].name;}).join(", ")+')':'')+
      '<div style="margin-top:6px">Start with <a href="#" data-act="say" data-i="'+i1+'"><b>'+esc(clean(hello[0]))+'</b> 🔊</a> and <a href="#" data-act="say" data-i="'+i2+'"><b>'+esc(clean(thx[0]))+'</b> 🔊</a>.</div>';
  }
  function renderBar(){
    el("lgBar").innerHTML=Object.keys(L.langs).map(function(k){ var m=L.langs[k]; return '<button data-lg="'+k+'"'+(k===cur?' class="active"':'')+'>'+m.flag+' '+m.name+'</button>'; }).join("");
    el("lgWhere").innerHTML="Used in: "+esc(L.langs[cur].where);
    document.querySelectorAll("#lgMode button").forEach(function(b){ b.classList.toggle("active",b.getAttribute("data-m")===mode); });
  }
  function phrasesHtml(){
    var mine=(myPhr()[cur]||[]), top="";
    if(mine.length){ top='<div class="lg-cat">⭐ My phrases</div><div class="lg-list">'+mine.map(function(m,k){ return card(m.t,"",m.en,cur,'<button class="lg-del" data-act="delmy" data-k="'+k+'">remove</button>'); }).join("")+'</div>'; }
    return top+L.cats.map(function(c){
      var rows=L.phrases.filter(function(p){ return p.cat===c[0]; });
      return '<div class="lg-cat">'+esc(c[1])+'</div><div class="lg-list">'+rows.map(function(p){
        var m=main(p,cur), extra="";
        if(cur==="ch"&&p.ch) extra='<div class="lgch">Standard German: '+esc(p.de[0])+'</div>';
        return card(m[0],m[1],p.en,cur,extra);
      }).join("")+'</div>';
    }).join("");
  }
  function parseTime(s){
    var m=String(s||"").match(/([0-9]{1,2})(:([0-9]{2}))? ?(am|pm|AM|PM)/); if(!m) return null;
    var h=parseInt(m[1],10)%12; if(/p/i.test(m[4])) h+=12; return {h:h,m:(m[3]&&m[3]!=="00")?m[3]:""};
  }
  function timeTxt(lg,t){
    if(lg==="fr") return "à "+t.h+" h"+(t.m?" "+t.m:"");
    if(lg==="it") return "alle "+t.h+(t.m?":"+t.m:"");
    return "um "+t.h+" Uhr"+(t.m?" "+t.m:"");
  }
  function resvHtml(){
    if(typeof DATA==="undefined"||!DATA) return "";
    var N=resName(), rows=[];
    DATA.dining.forEach(function(x){
      var lg=CITY_LANG[x.city]; if(x.status!=="booked"||!lg) return;
      var t=parseTime(x.when)||parseTime(x.booking)||parseTime(x.why); if(!t) return;
      var eve=t.h>=17, g, s;
      if(lg==="fr"){ g=eve?"Bonsoir":"Bonjour"; s=g+" ! Nous avons une réservation au nom de "+N+", pour deux personnes, "+timeTxt(lg,t)+"."; }
      else if(lg==="it"){ g=eve?"Buonasera":"Buongiorno"; s=g+"! Abbiamo una prenotazione a nome "+N+", per due persone, "+timeTxt(lg,t)+"."; }
      else { g="Grüezi"; s=g+"! Wir haben eine Reservierung auf den Namen "+N+", für zwei Personen, "+timeTxt(lg,t)+"."; }
      var en="Hello! We have a reservation under "+N+", for two, at "+t.h+":"+(t.m||"00")+".";
      var md=String(x.when).match(/([0-9]{1,2})[/]([0-9]{1,2})/), key=md?(("0"+md[1]).slice(-2)+("0"+md[2]).slice(-2)):"99";
      rows.push({k:key, lg:lg, label:L.langs[lg].flag+" "+x.name+" — "+x.city+" · "+x.when, html:null, s:s, en:en});
    });
    DATA.hotels.forEach(function(h){
      var lg=CITY_LANG[h.city]; if(h.status!=="booked"||!lg) return;
      var n=h.nights, s;
      if(lg==="fr") s="Bonjour ! Nous avons une réservation au nom de "+N+", pour "+n+" nuit"+(n>1?"s":"")+".";
      else if(lg==="it") s="Buongiorno! Abbiamo una prenotazione a nome "+N+", per "+n+" nott"+(n>1?"i":"e")+".";
      else s="Grüezi! Wir haben eine Reservierung auf den Namen "+N+", für "+n+" "+(n>1?"Nächte":"Nacht")+".";
      var md=String(h.dates).match(/([0-9]{1,2})[/]([0-9]{1,2})/), key=md?(("0"+md[1]).slice(-2)+("0"+md[2]).slice(-2)):"99";
      rows.push({k:key, lg:lg, label:L.langs[lg].flag+" 🏨 Check-in: "+h.name+" — "+h.city+" · "+h.dates, s:s, en:"Hello! We have a reservation under "+N+", for "+n+" night"+(n>1?"s":"")+"."});
    });
    rows.sort(function(a,b){ return a.k.localeCompare(b.k); });
    return '<div style="margin-bottom:10px;font-size:.88rem">Auto-built from your booked restaurants and hotels in the plan — the exact sentence to say when you walk in. Name on the bookings: <input class="lg-name" id="lgName" value="'+esc(N)+'"></div>'+
      '<div class="lg-list">'+rows.map(function(r){ return card(r.s,"",r.en,r.lg,'<div class="lgch">'+esc(r.label)+'</div>'); }).join("")+'</div>';
  }
  function menuHtml(){
    var rows=L.menu[cur]||[], lab={ok:"✓ "+(CFG.dietName?CFG.dietName+" OK":"OK"),meat:"Meat",ask:"Ask first",info:"Good to know"};
    var also = (L.menuNotes&&L.menuNotes[cur]) ? '<div class="foot" style="text-align:left;margin-top:8px">'+L.menuNotes[cur]+'</div>' : '';
    var dietCat=(L.cats||[]).find(function(c){ return c[0]==="diet"; });
    return '<table class="lg-menu"><tr><th>On the menu</th><th>What it is</th><th></th></tr>'+rows.map(function(r){ return '<tr><td><b>'+esc(r[0])+'</b></td><td>'+esc(r[1])+'</td><td><span class="lg-tag '+r[2]+'">'+lab[r[2]]+'</span></td></tr>'; }).join("")+'</table>'+also+
      '<div class="foot" style="text-align:left;margin-top:8px">'+(dietCat?'“Ask first” → use the <b>'+esc(dietCat[1])+'</b> phrases in the Phrasebook. ':'')+'For anything not listed, point the Translate app camera at the menu.</div>';
  }
  function buildDeck(){
    var k=known()[cur]||[];
    var all=L.phrases.map(function(p){ return p.id; });
    var todo=all.filter(function(id){ return k.indexOf(id)<0; });
    deck=(todo.length?todo:all).slice().sort(function(){ return Math.random()-0.5; }); di=0; revealed=false;
  }
  function practiceHtml(){
    if(!deck||deck.lang!==cur){ buildDeck(); deck.lang=cur; }
    var k=known()[cur]||[], total=L.phrases.length, id=deck[di%deck.length], p=L.phrases.find(function(x){ return x.id===id; }), m=main(p,cur);
    var i=ITEMS.push({text:m[0],en:p.en,lg:cur})-1;
    return '<div class="lg-flash"><div style="font-size:.8rem;color:var(--cp-text-muted);margin-bottom:10px">'+k.length+' / '+total+' learned in '+L.langs[cur].name+' · card '+((di%deck.length)+1)+' of '+deck.length+'</div>'+
      '<div class="q">How do you say: “'+esc(p.en)+'”</div>'+
      (revealed?'<div class="a">'+esc(m[0])+'</div><div class="p">'+esc(m[1])+'</div>':'<div class="a" style="opacity:.25">• • •</div>')+
      '<div class="row">'+(revealed?'<button data-act="say" data-i="'+i+'">🔊 Hear it</button><button data-act="slow" data-i="'+i+'">🐢 Slow</button><button data-act="again">↻ Again</button><button class="pri" data-act="got" data-id="'+id+'">✓ Got it</button>':'<button class="pri" data-act="reveal">Say it out loud, then reveal</button>')+'</div>'+
      '<div class="row"><button data-act="resetk" style="font-size:.78rem">Reset progress</button></div></div>';
  }
  var MY_KEY="${SP}myphr", lc={dir:"say", sit:0, city:null, text:"", saveT:"", saveE:""};
  var LC_CITIES=L.cities||(function(){ var o={}; Object.keys(CFG.cityLang).forEach(function(c){ var g=CFG.cityLang[c]; (o[g]=o[g]||[]).push(c); }); return o; })();
  var LC_SITS=[["🍽 Restaurant / waiter","a waiter at a sit-down restaurant"],["☕ Café or bar","the person behind the counter at a café or bar"],["🛍 Shop / market","a shopkeeper or market vendor"],["🚆 Train, bus, station","station staff, a ticket agent or a bus driver"],["🏨 Hotel desk","hotel front-desk staff"],["🧭 Asking for help","a stranger on the street"],["💬 Small talk","a friendly local I'm chatting with"]];
  function myPhr(){ try{ return JSON.parse(ls(MY_KEY)||"{}"); }catch(e){ return {}; } }
  function lcCity(){
    var list=LC_CITIES[cur]||[]; if(lc.city&&list.indexOf(lc.city)>=0) return lc.city;
    var t=todayInfo(); if(t&&t.day){ var txt=t.day.city||""; var hit=list.find(function(c){ return txt.indexOf(c)>=0; }); if(hit) return hit; }
    return list[0]||"";
  }
  function lcPrompt(){
    var NL=String.fromCharCode(10), Q=String.fromCharCode(34);
    var city=lcCity(), sit=LC_SITS[lc.sit], txt=(lc.text||"").trim();
    var lang=L.langs[cur].english||{fr:"French",it:"Italian",de:"German",ch:"German",es:"Spanish",pt:"Portuguese",nl:"Dutch",ja:"Japanese",ko:"Korean",zh:"Mandarin Chinese",el:"Greek",tr:"Turkish",th:"Thai",vi:"Vietnamese",hr:"Croatian",cs:"Czech",pl:"Polish",hu:"Hungarian",sv:"Swedish",da:"Danish",no:"Norwegian",is:"Icelandic",ar:"Arabic",he:"Hebrew"}[cur]||L.langs[cur].name;
    var level=(CFG.languageSkill&&CFG.languageSkill[cur])||("I'm a beginner in "+lang+", so keep it short and easy to pronounce");
    var region = cur==="ch" ? "People in "+city+" speak Swiss German dialect but everyone understands Standard German. Give me the Standard German line to actually say, plus the Swiss German words locals use for the small stuff (greeting, thanks, bye) so I can sprinkle them in." :
      "Use the everyday "+lang+" people in "+city+" actually speak — not stiff textbook phrasing, and not heavy slang or local dialect that would sound odd from a tourist.";
    var intro="You're my friend who grew up in "+city+". I'm "+CFG.aboutUs+" ("+level+"). I'm talking to "+sit[1];
    if(lc.dir==="heard"){
      return intro+" and they just said this to me in "+lang+" (typed from memory or dictation, so spelling may be off):"+NL+NL+Q+txt+Q+NL+NL+
        "Reply briefly:"+NL+"1. What it means in plain English, and the tone"+NL+
        "2. What I should say back — natural local phrasing, plus pronunciation in simple English letters with the stressed syllable in CAPS"+NL+
        "3. Anything else I should know";
    }
    return intro+". "+region+NL+NL+"What I want to say: "+Q+txt+Q+NL+NL+
      "Reply briefly:"+NL+"1. What to say — natural and polite-casual, the way a local would put it — plus pronunciation in simple English letters with the stressed syllable in CAPS"+NL+
      "2. A shorter or more casual version, if there is one"+NL+
      "3. What they'll probably say back, with a translation"+NL+
      "4. One local tip (a regional word, etiquette, or something to avoid)";
  }
  function localHtml(){
    var city=lcCity(), list=LC_CITIES[cur]||[];
    return '<div class="lc-box">'+
      '<div class="lc-row"><span class="lbl">I want to…</span><button class="lc-chip'+(lc.dir==="say"?" on":"")+'" data-act="lcdir" data-v="say">💬 Say something</button><button class="lc-chip'+(lc.dir==="heard"?" on":"")+'" data-act="lcdir" data-v="heard">👂 Understand what they said</button></div>'+
      '<textarea id="lcText" placeholder="'+(lc.dir==="say"?"In English — e.g. Could we get a table by the window? We don't have a booking.":"What they said, as best you can (tap the mic on your keyboard to dictate)")+'">'+esc(lc.text)+'</textarea>'+
      '<div class="lc-row"><span class="lbl">Where</span><select id="lcCity">'+list.map(function(c){ return '<option'+(c===city?" selected":"")+'>'+esc(c)+'</option>'; }).join("")+'</select><span class="lbl" style="margin-left:6px">'+L.langs[cur].flag+' '+L.langs[cur].name+' — switch language above</span></div>'+
      '<div class="lc-row"><span class="lbl">Talking to</span>'+LC_SITS.map(function(s,i){ return '<button class="lc-chip'+(i===lc.sit?" on":"")+'" data-act="lcsit" data-v="'+i+'">'+s[0]+'</button>'; }).join("")+'</div>'+
      '<div class="lc-row"><button class="lc-go" data-act="lcgpt">Ask ChatGPT ↗</button><button class="lc-alt" data-act="lccopy">📋 Copy for Copilot / another app</button></div>'+
      '<div class="lc-note">Opens ChatGPT with a ready-made prompt that asks for how a friend from '+esc(city)+' would really say it, plus pronunciation, a casual version, the likely reply and a local tip. It works in the ChatGPT app or browser, even logged out. Copilot doesn\u2019t accept pre-filled links, so use Copy and paste it there.</div>'+
      '<div class="lc-save"><b style="font-size:.88rem">⭐ Liked the answer? Save it to your phrasebook</b>'+
        '<input type="text" id="lcSaveT" placeholder="The '+L.langs[cur].name+' phrase" value="'+esc(lc.saveT)+'">'+
        '<input type="text" id="lcSaveE" placeholder="What it means in English" value="'+esc(lc.saveE)+'">'+
        '<div class="lc-row"><button class="lc-alt" data-act="lcsave">Save to ⭐ My phrases</button><span class="lc-note">Saved on this phone; shows at the top of the Phrasebook with 🔊 and ⤢.</span></div></div>'+
    '</div>';
  }
  function copyText(t){
    if(navigator.clipboard&&navigator.clipboard.writeText){ return navigator.clipboard.writeText(t); }
    var ta=document.createElement("textarea"); ta.value=t; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); }catch(e){} ta.remove(); return Promise.resolve();
  }
  function toast(msg){ var t=document.createElement("div"); t.textContent=msg; t.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:9999;font-size:.9rem;"; document.body.appendChild(t); setTimeout(function(){ t.remove(); },2600); }
  function tipsHtml(){
    var t=L.tips[cur]||[];
    return '<div class="lg-cat">'+L.langs[cur].flag+' Etiquette that helps</div><ul class="lg-tips">'+t.map(function(x){ return '<li>'+x+'</li>'; }).join("")+'</ul>'+
      '<div class="lg-cat">📱 Set up before you fly</div><ul class="lg-tips">'+L.tools.map(function(x){ return '<li>'+x+'</li>'; }).join("")+'</ul>';
  }
  function render(){
    if(!el("lgBody")||!Object.keys(L.langs).length) return;
    if(!cur){ var t=todayInfo(); cur=ls(SEL_KEY)||(t&&t.langs[0])||Object.keys(L.langs)[0]; }
    if(!L.langs[cur]) cur=Object.keys(L.langs)[0];
    ITEMS=[]; renderToday(); renderBar();
    el("lgBody").innerHTML = mode==="local"?localHtml():mode==="resv"?resvHtml():mode==="menu"?menuHtml():mode==="practice"?practiceHtml():mode==="tips"?tipsHtml():phrasesHtml();
  }
  function onClick(e){
    var b=e.target.closest("[data-act]"); if(!b) return; e.preventDefault();
    var a=b.getAttribute("data-act"), it=ITEMS[+b.getAttribute("data-i")];
    if(a==="say"&&it) speak(it.text,it.lg,false);
    else if(a==="slow"&&it) speak(it.text,it.lg,true);
    else if(a==="big"&&it) big(it);
    else if(a==="reveal"){ revealed=true; render(); var p=L.phrases.find(function(x){ return x.id===deck[di%deck.length]; }); speak(main(p,cur)[0],cur,false); }
    else if(a==="again"){ di++; revealed=false; render(); }
    else if(a==="got"){ var k=known(); k[cur]=k[cur]||[]; var id=b.getAttribute("data-id"); if(k[cur].indexOf(id)<0) k[cur].push(id); ls(KNOWN_KEY,JSON.stringify(k)); deck.splice(di%deck.length,1); if(!deck.length){ buildDeck(); deck.lang=cur; } revealed=false; render(); }
    else if(a==="resetk"){ var k2=known(); delete k2[cur]; ls(KNOWN_KEY,JSON.stringify(k2)); deck=null; revealed=false; render(); }
    else if(a==="lcdir"){ lc.dir=b.getAttribute("data-v"); render(); }
    else if(a==="lcsit"){ lc.sit=+b.getAttribute("data-v"); render(); }
    else if(a==="lcgpt"||a==="lccopy"){
      if(!(lc.text||"").trim()){ toast("Type what you want to say first"); var ta=el("lcText"); if(ta) ta.focus(); return; }
      var pr=lcPrompt();
      if(a==="lcgpt"){ window.open("https://chatgpt.com/?q="+encodeURIComponent(pr),"_blank"); }
      else { copyText(pr).then(function(){ toast("Copied — paste it into Copilot or any AI app"); }); }
    }
    else if(a==="lcsave"){
      var tt=(lc.saveT||"").trim(), ee=(lc.saveE||"").trim(); if(!tt){ toast("Paste the phrase first"); return; }
      var mp=myPhr(); mp[cur]=mp[cur]||[]; mp[cur].unshift({t:tt,en:ee||"(saved phrase)"}); ls(MY_KEY,JSON.stringify(mp));
      lc.saveT=""; lc.saveE=""; toast("Saved to ⭐ My phrases ("+L.langs[cur].name+")"); render();
    }
    else if(a==="delmy"){ var mp2=myPhr(); (mp2[cur]||[]).splice(+b.getAttribute("data-k"),1); ls(MY_KEY,JSON.stringify(mp2)); render(); }
  }
  function init(){
    if(!el("lgBody")) return;
    el("lgBar").addEventListener("click",function(e){ var b=e.target.closest("button[data-lg]"); if(!b) return; cur=b.getAttribute("data-lg"); ls(SEL_KEY,cur); deck=null; render(); });
    el("lgMode").addEventListener("click",function(e){ var b=e.target.closest("button[data-m]"); if(!b) return; mode=b.getAttribute("data-m"); render(); });
    el("lgBody").addEventListener("click",onClick); el("lgToday").addEventListener("click",onClick);
    el("lgBody").addEventListener("change",function(e){ if(e.target.id==="lgName"){ ls(NAME_KEY,e.target.value.trim()||CFG.reservationName); render(); } else if(e.target.id==="lcCity"){ lc.city=e.target.value; } });
    el("lgBody").addEventListener("input",function(e){ var id=e.target.id; if(id==="lcText") lc.text=e.target.value; else if(id==="lcSaveT") lc.saveT=e.target.value; else if(id==="lcSaveE") lc.saveE=e.target.value; });
    if("speechSynthesis" in window){ speechSynthesis.getVoices(); }
  }
  window.__langRender=render;
  window.__langSet=function(lg){ if(L.langs[lg]){ cur=lg; ls(SEL_KEY,lg); deck=null; mode="phrases"; } };
  window.__langDayHtml=function(d){
    var lgs=dayLangs(d); if(!lgs.length) return "";
    var hello=L.phrases.find(function(p){ return p.id==="hello"; }), thx=L.phrases.find(function(p){ return p.id==="thanks"; }), bill=L.phrases.find(function(p){ return p.id==="bill"; });
    return '<div class="day-lang">'+lgs.map(function(lg){ var m=L.langs[lg]; return '<span class="lgc" data-golang="'+lg+'" title="Open the '+m.name+' phrasebook">'+m.flag+' '+esc(clean(main(hello,lg)[0]))+' · '+esc(clean(main(thx,lg)[0]))+' · '+esc(clean(main(bill,lg)[0]))+'</span>'; }).join("")+'</div>';
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();

/* 🧳 Packing checklist v4 — any number of people/groups, per-person ticks, shared & group-shared items, editable quantities, need-to-buy flags */
(function(){
  var KEY="${SP}pack3", VK="${SP}pack_view", wired=false;
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function load(){ try{ var o=JSON.parse(localStorage.getItem(KEY)||"{}"); o.t=o.t||{}; o.q=o.q||{}; o.buy=o.buy||{}; o.custom=o.custom||[]; return o; }catch(e){ return {t:{},q:{},buy:{},custom:[]}; } }
  function save(o){ try{ localStorage.setItem(KEY,JSON.stringify(o)); }catch(e){} }
  function sharedKey(who){ var w=String(who||""); if(w==="shared") return "s"; if(w.indexOf("shared:")===0) return "s:"+w.slice(7); return null; }
  function cols(who){ var sk=sharedKey(who); if(sk) return [sk]; return PPL.resolve(who).map(PPL.key); }
  function view(){ var v=""; try{ v=localStorage.getItem(VK)||""; }catch(e){} if(!v){ var me=PPL.me(); v=me?"p:"+me:"all"; } return v; }
  function visible(){ var v=view(); if(v.indexOf("p:")===0){ var p=PPL.byId(v.slice(2)); if(p) return [p]; } if(v.indexOf("g:")===0){ var g=PPL.inGroup(v.slice(2)); if(g.length) return g; } return PPL.all.slice(); }
  function sharedLabel(k){ if(k==="s") return "shared"; var g=PPL.group(k.slice(2)); return (g?g.name:"group")+" shared"; }
  function sharedVisible(k,vis){ if(k==="s") return true; var gid=k.slice(2); return vis.some(function(p){ return p.group===gid; }); }
  function sections(o){
    var P=(typeof DATA!=="undefined"&&DATA&&DATA.packing)||null; if(!P) return [];
    return P.sections.map(function(s){
      var extra=o.custom.filter(function(c){ return c.sec===s.id; }).map(function(c){ return {id:c.id,t:c.t,who:c.who,qty:c.qty,custom:true}; });
      return {id:s.id,icon:s.icon,title:s.title,hint:s.hint,items:s.items.concat(extra)}; });
  }
  function qtyOf(o,it,k){ var key=it.id+":"+k; if(o.q[key]!==undefined) return o.q[key]; if(it.qtyBy&&it.qtyBy[k]!==undefined) return it.qtyBy[k]; return it.qty; }
  function hasQty(it){ return it.qty!==undefined&&it.qty!==null&&it.qty!==""; }
  function isPacked(o,id,k){ return !!(o.t[id]&&o.t[id][k]); }
  function itemDone(o,it){ return cols(it.who).every(function(k){ return isPacked(o,it.id,k); }); }
  function counts(o,secs){ var c={}; secs.forEach(function(s){ s.items.forEach(function(it){ cols(it.who).forEach(function(k){ c[k]=c[k]||[0,0]; c[k][1]++; if(isPacked(o,it.id,k)) c[k][0]++; }); }); }); return c; }
  function cell(o,it,k){
    var p=isPacked(o,it.id,k), q=hasQty(it)?qtyOf(o,it,k):null;
    return '<div class="pc-cell'+(p?' on':'')+'"><input type="checkbox" data-pk="'+esc(it.id)+'" data-k="'+esc(k)+'"'+(p?' checked':'')+' aria-label="packed">'+
      (q!==null?'<input class="pc-q" type="text" inputmode="numeric" data-q="'+esc(it.id)+'" data-k="'+esc(k)+'" value="'+esc(q)+'" aria-label="quantity">':'')+'</div>';
  }
  function gridStyle(n){ return ' style="--pcn:'+n+'"'; }
  function row(o,it,vis){
    var ks=cols(it.who), sk=sharedKey(it.who), c;
    if(sk){ if(!sharedVisible(sk,vis)) return ""; c='<div class="pc-span" style="grid-column:3 / span '+vis.length+'">'+cell(o,it,sk)+'<span>'+esc(sharedLabel(sk))+'</span></div>'; }
    else {
      if(!vis.some(function(p){ return ks.indexOf(PPL.key(p))>=0; })) return "";
      c=vis.map(function(p){ var k=PPL.key(p); return ks.indexOf(k)>=0?cell(o,it,k):'<div class="pc-na">—</div>'; }).join("");
    }
    var d=itemDone(o,it), b=!!o.buy[it.id];
    return '<div class="pc-row'+(d?' done':'')+(b?' buy':'')+'"'+gridStyle(vis.length)+'><div class="pc-item"><span class="pc-t">'+esc(it.t)+'</span>'+(sk&&sk!=="s"?'<span class="who-chip">👥 '+esc((PPL.group(sk.slice(2))||{name:"group"}).name)+'</span>':'')+bagBadges(it)+(it.why?'<span class="pc-why">'+esc(it.why)+'</span>':'')+'</div>'+
      '<button class="pc-buy'+(b?' on':'')+'" data-buy="'+esc(it.id)+'" title="'+(b?"On the shopping list":"Need to buy")+'">🛒</button>'+c+
      (it.custom?'<button class="pc-del" data-del="'+esc(it.id)+'" title="Remove">✕</button>':'')+'</div>';
  }
  var BAGF="${SP}pack_bagf";
  function bagDefs(){ return (DATA.packing&&DATA.packing.bags)||[]; }
  function bagsOf(it){ return String(it.bag||"").split("+").filter(Boolean); }
  function bagBadges(it){ var defs=bagDefs(); return bagsOf(it).map(function(b){ var d=defs.find(function(x){ return x.id===b; }); return d?'<span class="pc-bag b-'+esc(b)+'">'+d.icon+' '+esc(d.label)+'</span>':''; }).join(""); }
  function bagF(){ try{ return localStorage.getItem(BAGF)||""; }catch(e){ return ""; } }
  function planHtml(){
    var p=DATA.packing.plan; if(!p) return "";
    return '<details class="pk-plan" open><summary>🧳 '+esc(p.title)+'</summary><div class="pk-plan-b"><p>'+esc(p.setup)+'</p>'+
      '<div class="pk-rules">'+(p.rules||[]).map(function(r){ return '<div class="pk-rule"><b>'+esc(r.icon)+' '+esc(r.h)+'</b><span>'+esc(r.t)+'</span></div>'; }).join("")+'</div>'+
      ((p.trains||[]).length?'<div class="b-scroll"><table class="pk-tt"><thead><tr><th>Date</th><th>Leg</th><th>Bring</th><th>Note</th></tr></thead><tbody>'+p.trains.map(function(r){ return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td><td><b>'+esc(r[2])+'</b></td><td>'+esc(r[3])+'</td></tr>'; }).join("")+'</tbody></table></div>':'')+
      ((p.open||[]).length?'<div class="pk-open"><b>❓ Still to confirm</b><ul>'+p.open.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join("")+'</ul></div>':'')+
      '</div></details>';
  }
  function viewBar(){
    if(PPL.all.length<3) return "";
    var v=view(), b=function(val,lbl){ return '<button type="button" data-pkv="'+esc(val)+'"'+(v===val?' class="on"':'')+'>'+lbl+'</button>'; };
    return '<div class="pk-bagf" role="group" aria-label="Whose list"><span>Whose list:</span>'+b("all","Everyone")+PPL.groups.map(function(g){ return b("g:"+g.id,"👥 "+esc(g.name)); }).join("")+PPL.all.map(function(p){ return b("p:"+p.id,esc(p.name)); }).join("")+'</div>';
  }
  function render(){
    if(!el("pkBody")) return; var o=load(), all=sections(o), secs=all; if(!secs.length) return;
    var bf=bagF(); if(bf) secs=secs.map(function(s){ return {id:s.id,icon:s.icon,title:s.title,hint:s.hint,items:s.items.filter(function(it){ return bagsOf(it).indexOf(bf)>=0; })}; }).filter(function(s){ return s.items.length; });
    if(!wired) wire();
    var c=counts(o,all), hide=!!o.hide, vis=visible();
    var t0=new Date(); t0.setHours(0,0,0,0); var days=Math.round((new Date(DATA.meta.startDate+"T00:00:00")-t0)/86400000);
    var pc=function(lbl,a){ a=a||[0,0]; var p=a[1]?Math.round(a[0]/a[1]*100):0; return '<div class="pc-stat"><b>'+lbl+'</b> '+a[0]+'/'+a[1]+' <span>'+(a[1]-a[0]?(a[1]-a[0])+' left':'✓ done')+'</span><div class="pk-bar"><i style="width:'+p+'%"></i></div></div>'; };
    var sh=[0,0]; Object.keys(c).forEach(function(k){ if(k.charAt(0)==="s"&&sharedVisible(k,vis)){ sh[0]+=c[k][0]; sh[1]+=c[k][1]; } });
    var buys=[]; all.forEach(function(s){ s.items.forEach(function(it){ if(o.buy[it.id]) buys.push(it); }); });
    var bagBar=bagDefs().length?'<div class="pk-bagf" role="group" aria-label="Filter by bag"><span>Show:</span><button type="button" data-bagf=""'+(bf?'':' class="on"')+'>All</button>'+bagDefs().map(function(d){ var k=0; all.forEach(function(s){ s.items.forEach(function(it){ if(bagsOf(it).indexOf(d.id)>=0) k++; }); }); return '<button type="button" data-bagf="'+esc(d.id)+'"'+(bf===d.id?' class="on"':'')+'>'+d.icon+' '+esc(d.label)+' <em>'+k+'</em></button>'; }).join("")+'</div>':'';
    el("pkTop").innerHTML='<div class="pc-stats">'+vis.map(function(p){ return pc(esc(p.name),c[PPL.key(p)]); }).join("")+(sh[1]?pc("Shared",sh):"")+'<div class="pc-stat"><b>✈ '+(days>0?days+" days":"Travel")+'</b> to go<div class="pc-note">'+esc(DATA.packing.note||"")+'</div></div></div>'+
      '<div class="pc-bar"><button class="btn-mini'+(hide?' pc-act':'')+'" id="pkHide" type="button">'+(hide?"☑ Hiding packed items":"Hide packed items")+'</button>'+
      '<button class="btn-mini" id="pkSync" type="button" title="Save your quantity changes + added items to the live site">💾 Save quantities to site</button><span class="b-sub" id="pkSyncNote"></span></div>'+
      (buys.length?'<div class="pk-buybox"><b>🛒 To buy ('+buys.length+')</b> '+buys.map(function(it){ return '<span class="pc-chip">'+esc(it.t)+' <button data-buy="'+esc(it.id)+'" title="Bought">✓</button></span>'; }).join("")+'</div>':'')+
      planHtml()+viewBar()+bagBar;
    var pd=el("pkTop").querySelector(".pk-plan"); if(pd){ var ps=""; try{ ps=localStorage.getItem("${SP}pack_plan")||""; }catch(e){} if(ps==="0") pd.removeAttribute("open"); pd.addEventListener("toggle",function(){ try{ localStorage.setItem("${SP}pack_plan",pd.open?"1":"0"); }catch(e){} }); }
    el("pkBody").innerHTML=secs.map(function(s){
      var rows=s.items.filter(function(it){ return !hide||!itemDone(o,it); }).map(function(it){ return row(o,it,vis); }).filter(Boolean);
      var mine=s.items.filter(function(it){ return row(o,it,vis); });
      var left=mine.filter(function(it){ return !itemDone(o,it); }).length;
      if(!mine.length) return "";
      return '<div class="pc-sec"><div class="pc-h"><span>'+s.icon+' '+esc(s.title)+'</span><em>'+(left?left+" left":"✓ all packed")+'</em></div>'+(s.hint?'<div class="pc-hint">'+esc(s.hint)+'</div>':'')+
        '<div class="pc-scroll">'+(rows.length?'<div class="pc-colh"'+gridStyle(vis.length)+'><span></span><span></span>'+vis.map(function(p){ return '<span title="'+esc(p.name)+'">'+esc(p.name)+'</span>'; }).join("")+'</div>'+rows.join(""):'<div class="pc-hint" style="padding:6px 10px">All packed ✓</div>')+'</div></div>';
    }).join("");
    var n=Object.keys(o.q).length+o.custom.length; var sn=el("pkSyncNote"); if(sn) sn.textContent=n?n+" quantity/item change"+(n>1?"s":"")+" saved on this device":"";
    var sel=el("pkSec"); if(sel&&!sel.options.length) sel.innerHTML=DATA.packing.sections.map(function(s){ return '<option value="'+s.id+'">'+s.icon+' '+esc(s.title)+'</option>'; }).join("");
  }
  function syncToSite(){
    if(!(window.ghGetToken&&window.ghGetToken())){ if(!(window.ghConnect&&window.ghConnect())) return; }
    var o=load(), P=window.RAWDATA&&window.RAWDATA.packing; if(!P) return;
    P.sections.forEach(function(s){ s.items.forEach(function(it){ Object.keys(o.q).forEach(function(key){ var i=key.lastIndexOf(":"); if(key.slice(0,i)!==it.id&&key.indexOf(it.id+":")!==0) return; var k=key.slice(it.id.length+1); it.qtyBy=it.qtyBy||{}; it.qtyBy[k]=o.q[key]; }); }); });
    o.custom.forEach(function(c){ var s=P.sections.find(function(x){ return x.id===c.sec; }); if(s&&!s.items.some(function(i){ return i.id===c.id; })) s.items.push({id:c.id,t:c.t,who:c.who,qty:c.qty}); });
    o.q={}; o.custom=[]; save(o);
    window.ghSave("Packing quantities via app "+new Date().toISOString());
  }
  function wire(){
    wired=true;
    el("pkTop").addEventListener("click",function(e){
      var o=load();
      if(e.target.closest("#pkHide")){ o.hide=!o.hide; save(o); render(); return; }
      if(e.target.closest("#pkSync")){ syncToSite(); return; }
      var pv=e.target.closest("[data-pkv]"); if(pv){ try{ localStorage.setItem(VK,pv.getAttribute("data-pkv")); }catch(e2){} render(); return; }
      var bfb=e.target.closest("[data-bagf]"); if(bfb){ try{ localStorage.setItem(BAGF,bfb.getAttribute("data-bagf")); }catch(e2){} render(); return; }
      var b=e.target.closest("[data-buy]"); if(b){ delete o.buy[b.getAttribute("data-buy")]; save(o); render(); }
    });
    el("pkBody").addEventListener("change",function(e){
      var c=e.target, o=load();
      if(c.hasAttribute("data-pk")){ var id=c.getAttribute("data-pk"), k=c.getAttribute("data-k"); o.t[id]=o.t[id]||{}; o.t[id][k]=c.checked; if(c.checked&&cols((findItem(id)||{}).who).every(function(x){ return o.t[id][x]; })) delete o.buy[id]; save(o); setTimeout(render,o.hide&&c.checked?220:0); }
      else if(c.hasAttribute("data-q")){ var v=c.value.trim(), nv=/^[0-9]+$/.test(v)?parseInt(v,10):v; o.q[c.getAttribute("data-q")+":"+c.getAttribute("data-k")]=nv; save(o); render(); }
    });
    el("pkBody").addEventListener("focusin",function(e){ if(e.target.classList.contains("pc-q")) e.target.select(); });
    el("pkBody").addEventListener("keydown",function(e){ if(e.target.classList.contains("pc-q")&&e.key==="Enter") e.target.blur(); });
    el("pkBody").addEventListener("click",function(e){
      var o=load();
      var b=e.target.closest("[data-buy]"); if(b){ var id=b.getAttribute("data-buy"); if(o.buy[id]) delete o.buy[id]; else o.buy[id]=true; save(o); render(); return; }
      var d=e.target.closest("[data-del]"); if(d){ var did=d.getAttribute("data-del"); o.custom=o.custom.filter(function(x){ return x.id!==did; }); delete o.t[did]; save(o); render(); }
    });
    el("pkAddBtn").addEventListener("click",function(){ var t=(el("pkNew").value||"").trim(); if(!t) return; var o=load(); var qv=(el("pkQty").value||"").trim(); o.custom.push({id:"c-"+Date.now(),t:t,who:el("pkAddWho").value,qty:/^[0-9]+$/.test(qv)?parseInt(qv,10):qv,sec:el("pkSec").value}); save(o); el("pkNew").value=""; el("pkQty").value=""; render(); });
    el("pkNew").addEventListener("keydown",function(e){ if(e.key==="Enter") el("pkAddBtn").click(); });
    el("pkReset").addEventListener("click",function(){ if(!confirm("Untick every item on this device? (Quantities and added items stay.)")) return; var o=load(); o.t={}; save(o); render(); });
  }
  function findItem(id){ var o=load(), r=null; sections(o).forEach(function(s){ s.items.forEach(function(it){ if(it.id===id) r=it; }); }); return r; }
  window.__packRender=render;
})();
/* ===== Upgrades: Today · Train cards · Hotel cards · Help · offline app ===== */
(function(){
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function whenBooted(fn){ if(window.__booted) fn(); else document.addEventListener("app:booted",fn); }
  function pad(n){ return (n<10?"0":"")+n; }
  function isoOf(dt){ return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate()); }
  function todayIso(){ return (typeof tripNow==="function")?tripNow().iso:isoOf(new Date()); }
  function addDays(iso,n){ var d=new Date(iso+"T12:00:00"); d.setDate(d.getDate()+n); return isoOf(d); }
  function daysBetween(a,b){ return Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/86400000); }
  function mdToIso(md){ var m=String(md||"").match(/([0-9]{1,2})[/]([0-9]{1,2})/); if(!m) return null; return DATA.meta.startDate.slice(0,4)+"-"+pad(+m[1])+"-"+pad(+m[2]); }
  function dowLong(iso){ return new Date(iso+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"}); }
  function parseMin(t){ var m=String(t||"").match(/([0-9]{1,2}):([0-9]{2}) ?([ap])?/i); if(!m) return null; var h=+m[1]; if(m[3]){ h=h%12; if(/p/i.test(m[3])) h+=12; } return h*60+(+m[2]); }
  function headOf(t){ var s=String(t||""); var i=s.indexOf(" — "); return i>0&&i<90?s.slice(0,i):(s.length>110?s.slice(0,108)+"…":s); }
  function hotelFor(city){ return (DATA.hotels||[]).find(function(h){ return h.city===city; }); }
  function dayByIso(iso){ return (DATA.days||[]).find(function(d){ return d.date===iso; }); }
  function sleepCity(d){ return d.sleepCity||(d.cities||[])[(d.cities||[]).length-1]||d.city; }
  function phoneOf(h){ var m=String(h.address||"").match(/☎ ?([+0-9][0-9 ()-]{6,})/); return m?m[1].trim():""; }
  function addrOf(h){ return String(h.address||"").split(" · ☎")[0].trim(); }
  function mapsUrl(q){ return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q); }
  function dirUrl(q){ return "https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(q); }
  function mc(m){ return (typeof mcBadge==="function")?mcBadge(m):""; }
  function pl(s){ return (typeof pill==="function")?pill(s):esc(s); }

  /* ---------- full-screen taxi / show-the-driver card ---------- */
  var TAXI=CFG.taxi;
  var CITYLANG=CFG.taxiLang;
  function taxi(city){
    var h=hotelFor(city); if(!h) return; var lg=CITYLANG[city]||"en", t=TAXI[lg]||TAXI.en;
    var o=document.createElement("div"); o.className="lg-big up-taxi";
    o.innerHTML='<span class="bx">tap to close ✕</span><div class="tx-say">'+esc(t[0])+'</div><div class="bl">'+esc(h.name)+'</div><div class="tx-addr">'+esc(addrOf(h))+'</div>'+(t[1]?'<div class="be">'+esc(t[1])+'</div>':'')+(CFG.cityNotes[city]?'<div class="be">'+esc(CFG.cityNotes[city])+'</div>':'');
    o.addEventListener("click",function(){ o.remove(); }); document.body.appendChild(o);
  }
  window.__taxi=taxi;
  document.addEventListener("click",function(e){ var b=e.target.closest("[data-taxi]"); if(b){ e.preventDefault(); taxi(b.getAttribute("data-taxi")); } var c=e.target.closest("[data-copy]"); if(c){ e.preventDefault(); var v=c.getAttribute("data-copy"); (navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(function(){ c.textContent="✓ Copied"; setTimeout(function(){ c.textContent="📋 Copy"; },1500); }).catch(function(){ prompt("Copy:",v); }); } });

  /* ---------- weather (Open-Meteo, cached 3h) ---------- */
  var WXK="${SP}wx2", FALL=CFG.weatherFallback;
  function coords(city){ var h=hotelFor(city); if(h&&h.lat!=null) return [h.lat,h.lng]; return FALL[city]||null; }
  function wxIcon(c){ if(c==null) return "🌡"; if(c===0) return "☀️"; if(c<=2) return "🌤"; if(c===3) return "☁️"; if(c===45||c===48) return "🌫"; if(c>=51&&c<=67) return "🌧"; if(c>=71&&c<=77) return "🌨"; if(c>=80&&c<=82) return "🌦"; if(c>=85&&c<=86) return "🌨"; if(c>=95) return "⛈"; return "🌡"; }
  var WX=null, wxLoading=false, wxCbs=[];
  function loadWeather(cb){
    if(WX){ cb(WX); return; }
    try{ var c=JSON.parse(localStorage.getItem(WXK)||"null"); if(c&&Date.now()-c.at<3*3600000&&c.from===todayIso()){ WX=c.map; cb(WX); return; } }catch(e){}
    wxCbs.push(cb); if(wxLoading) return; wxLoading=true;
    var t=todayIso(), realT=isoOf(new Date()), lim=addDays(t,15), realLim=addDays(realT,15), byCity={}; if(realLim<lim) lim=realLim; if(realT>t) t=realT;
    DATA.days.forEach(function(d){ if(d.date<t||d.date>lim) return; var c=sleepCity(d); if(!coords(c)) return; (byCity[c]=byCity[c]||[]).push(d.date); });
    var cities=Object.keys(byCity), map={};
    Promise.all(cities.map(function(c){ var xy=coords(c), ds=byCity[c].sort();
      var u="https://api.open-meteo.com/v1/forecast?latitude="+xy[0]+"&longitude="+xy[1]+"&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&timezone=auto&start_date="+ds[0]+"&end_date="+ds[ds.length-1];
      return fetch(u).then(function(r){ return r.json(); }).then(function(j){ (j.daily&&j.daily.time||[]).forEach(function(dt,i){ if(byCity[c].indexOf(dt)>=0) map[dt]={city:c,code:j.daily.weather_code[i],hi:j.daily.temperature_2m_max[i],lo:j.daily.temperature_2m_min[i],pp:j.daily.precipitation_probability_max[i],ss:(j.daily.sunset||[])[i]}; }); }).catch(function(){});
    })).then(function(){ WX=map; try{ localStorage.setItem(WXK,JSON.stringify({at:Date.now(),from:todayIso(),map:map})); }catch(e){} wxLoading=false; var cbs=wxCbs; wxCbs=[]; cbs.forEach(function(f){ f(map); }); });
  }
  function f(c){ return Math.round(c*9/5+32); }
  window.__wx={load:function(cb){ loadWeather(cb); },chip:function(w){ return wxChip(w); },icon:wxIcon};
  function wxChip(w,big){ if(!w) return ""; return '<span class="wx'+(big?" big":"")+'">'+wxIcon(w.code)+' '+Math.round(w.hi)+'°/'+Math.round(w.lo)+'°C <small>('+f(w.hi)+'°/'+f(w.lo)+'°F)</small>'+(w.pp!=null?' · 💧'+w.pp+'%':'')+'</span>'; }

  /* ---------- packing progress (reads Packing tab storage) ---------- */
  function packProgress(){
    var P=DATA.packing; if(!P) return null; var o={}; try{ o=JSON.parse(localStorage.getItem("${SP}pack3")||"{}"); }catch(e){} var t=o.t||{}, c={};
    var cols=function(w){ w=w==null?"":w; if(w==="shared") return ["s"]; if(typeof w==="string"&&w.indexOf("shared:")===0) return ["s:"+w.slice(7)]; return PPL.resolve(w).map(PPL.key); };
    P.sections.forEach(function(s){ s.items.forEach(function(it){ cols(it.who).forEach(function(k){ c[k]=c[k]||[0,0]; c[k][1]++; if(t[it.id]&&t[it.id][k]) c[k][0]++; }); }); });
    return c;
  }

  /* ---------- ☀️ TODAY ---------- */
  var preview=null;
  function navRow(icon,title,sub,tab,id,extra){ return '<div class="td-row" data-nav-tab="'+tab+'"'+(id?' data-nav-id="'+id+'"':'')+'><span class="td-ic">'+icon+'</span><span class="td-b"><b>'+title+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>'+(extra||'')+'<span class="go">→</span></div>'; }
  function preTrip(t){
    var start=DATA.meta.startDate, n=daysBetween(t,start), out=[];
    var f1=(DATA.flights||[])[0]||{};
    out.push('<div class="td-hero"><div class="td-big">✈ '+n+' day'+(n===1?"":"s")+' to go</div><div class="td-sub">'+esc(dowLong(start))+' · '+esc(f1.leg||"")+' · '+esc(f1.detail||"")+'</div></div>');
    var tasks=[];
    var ck=addDays(start,-1); if(t<=ck) tasks.push({d:ck,h:navRow("🛫","BA online check-in opens","Thu Nov 5, 6:35 PM — 24 h before departure","overview","")});
    (DATA.dining||[]).forEach(function(x,i){ if(x.missCost&&x.missCost.risk==="fee"){ var m=String(x.missCost.label+" "+x.missCost.note).match(/until (Oct|Nov) ([0-9]{1,2})/); if(m){ var di=DATA.meta.startDate.slice(0,4)+"-"+(m[1]==="Oct"?"10":"11")+"-"+pad(+m[2]); if(di>=t) tasks.push({d:di,h:navRow("💸","Last free cancel/change: "+esc(x.name),esc(m[1]+" "+m[2])+" — after that the card can be charged","dining","dine-"+i)}); } } });
    DATA.days.forEach(function(d){ (d.items||[]).forEach(function(it){ if(typeof it==="object"&&(it.status==="book"||it.status==="to_book")) tasks.push({d:"9"+d.date,h:navRow("📞","Book: "+esc(headOf(it.text).split(" (")[0].split(" — ")[0]).replace(/^Dinner( in [A-Za-z]+)?: /,""),esc(d.dow)+" "+esc(fmt(d.date))+" · "+esc(it.time||"")+" · "+esc(d.city),"itinerary","")}); }); });
    (DATA.decisions||[]).forEach(function(x){ if(x.status==="open") tasks.push({d:"98",h:navRow("❓",esc(x.q),"Open decision","decisions","decision-"+x.id)}); });
    var pp=packProgress(); if(pp){ var left=0; Object.keys(pp).forEach(function(k){ left+=pp[k][1]-pp[k][0]; }); var me=PPL.me(), ppl=me?[PPL.byId(me)].filter(Boolean):PPL.all; var sh=[0,0]; Object.keys(pp).forEach(function(k){ if(k.charAt(0)==="s"){ sh[0]+=pp[k][0]; sh[1]+=pp[k][1]; } }); var parts=ppl.slice(0,4).map(function(p){ var a=pp[PPL.key(p)]||[0,0]; return p.name+" "+a[0]+"/"+a[1]; }); if(ppl.length>4) parts.push("+"+(ppl.length-4)+" more"); if(sh[1]) parts.push("Shared "+sh[0]+"/"+sh[1]); tasks.push({d:"97",h:navRow("🧳","Packing — "+(left?left+" items left":"all packed ✓"),parts.join(" · "),"pack","")}); }
    var np=((DATA.budget||{}).lines||[]).filter(function(l){ return l.status==="paid"&&l.actual==null; }).length; if(np) tasks.push({d:"99",h:navRow("💲",np+" paid item"+(np>1?"s":"")+" still need a price","Budget → Needs attention","budget","")});
    tasks.push({d:"96",h:navRow("📲","Install this site on both phones","Works offline on trains & with no signal — see 🆘 Help","help","")});
    tasks.sort(function(a,b){ return a.d<b.d?-1:a.d>b.d?1:0; });
    out.push('<div class="td-grid"><div><h3 class="td-h">Before you go</h3>'+tasks.map(function(x){ return x.h; }).join("")+'</div><div><h3 class="td-h">Forecast for the first days</h3><div id="tdWx" class="td-wx"><span class="b-sub">Loading forecast…</span></div>'+
      '<h3 class="td-h" style="margin-top:16px">First stops</h3>'+DATA.days.slice(0,4).map(function(d){ var bk=(d.items||[]).filter(function(i){ return i.status==="booked"; }).slice(0,3).map(function(i){ return '<li>'+esc(i.time||"")+' '+esc(headOf(i.text))+'</li>'; }).join(""); return '<div class="td-mini" data-goitin="'+esc((d.cities||[d.city])[0])+'"><b>'+esc(d.dow)+' '+esc(fmt(d.date))+' · '+esc(d.city)+'</b><ul>'+bk+'</ul></div>'; }).join("")+'</div></div>');
    return out.join("");
  }
  function tripDay(iso,isLive){
    var d=dayByIso(iso); if(!d) return "";
    var idx=DATA.days.indexOf(d)+1, tot=DATA.days.length, nowM=null;
    if(isLive){ nowM=(typeof tripNow==="function")?tripNow().min:(new Date().getHours()*60+new Date().getMinutes()); }
    var items=(d.items||[]).filter(function(i){ return typeof i==="object"; });
    var timed=items.map(function(i){ return {i:i,m:parseMin(i.time)}; });
    var next=null; timed.forEach(function(x){ if(next==null&&x.m!=null&&(nowM==null||x.m>=nowM-10)) next=x; });
    var sc=sleepCity(d), h=hotelFor(sc);
    var out=[];
    out.push('<div class="td-hero"><div class="td-big">'+esc(d.city)+'</div><div class="td-sub">Day '+idx+' of '+tot+' · '+esc(dowLong(iso))+' <span id="tdWxToday"></span></div>'+(window.__langDayHtml?window.__langDayHtml(d):'')+'</div>');
    if(next) out.push('<div class="td-next"><span>'+(isLive?"NEXT UP":"FIRST UP")+' · '+esc(next.i.time)+'</span><b>'+esc(headOf(next.i.text))+'</b>'+mc(next.i.missCost)+(next.i.place?' <a class="td-btn" target="_blank" rel="noopener" href="'+dirUrl(next.i.place+" "+sc)+'">🧭 Directions</a>':'')+'</div>');
    var tl=timed.map(function(x){ var past=isLive&&x.m!=null&&nowM!=null&&x.m<nowM-10&&x!==next; return '<li class="'+(past?"past":"")+(x===next?" nx":"")+'"><span class="tm">'+esc(x.i.time||"")+'</span><span class="tt">'+esc(headOf(x.i.text))+' '+mc(x.i.missCost)+'</span>'+pl(x.i.status||"")+(x.i.place?'<a class="td-dir" target="_blank" rel="noopener" title="Directions" href="'+dirUrl(x.i.place+" "+sc)+'">🧭</a>':'')+'</li>'; }).join("");
    var trains=(DATA.trains||[]).filter(function(t){ return mdToIso(t.date)===iso; });
    var tom=dayByIso(addDays(iso,1));
    var right=[];
    if(trains.length) right.push('<h3 class="td-h">🚆 Trains & transfers today</h3>'+trains.map(function(t){ return navRow("🚆",esc(t.route),esc(t.time)+" · "+esc(t.service),"trains","train-"+t.n); }).join(""));
    if(h) right.push('<h3 class="td-h">🏨 Tonight</h3><div class="td-card"><b>'+esc(h.name)+'</b><small>'+esc(addrOf(h))+'</small><div class="td-acts"><a href="#" class="td-btn" data-taxi="'+esc(h.city)+'">🚕 Show driver</a>'+(phoneOf(h)?'<a class="td-btn" href="tel:'+esc(phoneOf(h).replace(/[^+0-9]/g,""))+'">📞 Call</a>':'')+'<a class="td-btn" target="_blank" rel="noopener" href="'+dirUrl(h.name+", "+addrOf(h))+'">🧭 Directions</a></div></div>');
    if(tom){ var ti=(tom.items||[]).filter(function(i){ return typeof i==="object"&&parseMin(i.time)!=null; }).slice(0,3); right.push('<h3 class="td-h">Tomorrow · '+esc(tom.dow)+' '+esc(fmt(tom.date))+'</h3><div class="td-card"><b>'+esc(tom.city)+'</b><ul>'+ti.map(function(i){ return '<li>'+esc(i.time)+' '+esc(headOf(i.text))+'</li>'; }).join("")+'</ul></div>'); }
    out.push('<div class="td-grid"><div><h3 class="td-h">Today’s plan</h3><ul class="td-tl">'+tl+'</ul><div class="b-sub" style="margin-top:6px"><a href="#" data-goitin="'+esc((d.cities||[d.city])[0])+'">Open in Itinerary →</a></div></div><div>'+right.join("")+'</div></div>');
    return out.join("");
  }
  function renderToday(){
    var root=el("todayRoot"); if(!root||typeof DATA==="undefined"||!DATA) return;
    var t=todayIso(), real=t, iso=preview||t, start=DATA.meta.startDate, end=DATA.meta.endDate, body;
    if(iso<start) body=preTrip(iso); else if(iso<=end) body=tripDay(iso, !preview); else body='<div class="td-hero"><div class="td-big">🏠 Welcome home</div><div class="td-sub">Hope it was everything you planned. Your Dining tab has the food you tried.</div></div>';
    var opts='<option value="">Live — '+esc(dowLong(real))+'</option>'+DATA.days.map(function(d){ return '<option value="'+d.date+'"'+(preview===d.date?" selected":"")+'>'+esc(d.dow)+' '+esc(fmt(d.date))+' — '+esc(d.city)+'</option>'; }).join("");
    root.innerHTML='<div class="td-bar"><span>Preview a day</span><select id="tdPick">'+opts+'</select>'+(preview?'<span class="td-pv">Preview mode</span>':'')+'</div>'+body;
    loadWeather(function(map){
      var w=el("tdWx"); if(w){ var ds=DATA.days.filter(function(d){ return map[d.date]; }); w.innerHTML=ds.length?ds.map(function(d){ var x=map[d.date]; return '<div class="td-wd"><b>'+esc(d.dow)+' '+esc(fmt(d.date))+'</b><span>'+esc(x.city)+'</span>'+wxChip(x)+'</div>'; }).join(""):'<span class="b-sub">Forecasts appear about 16 days ahead.</span>'; }
      var wt=el("tdWxToday"); if(wt&&map[iso]) wt.innerHTML=' · '+wxChip(map[iso],true);
    });
  }
  whenBooted(function(){
    renderToday();
    var root=el("todayRoot"); if(root) root.addEventListener("change",function(e){ if(e.target.id==="tdPick"){ preview=e.target.value||null; renderToday(); } });
    setInterval(function(){ if(!preview&&document.querySelector('section.panel.active[data-tab="today"]')) renderToday(); }, 5*60000);
  });
  window.__todayRender=renderToday;

  /* ---------- 🚆 TRAIN CARDS ---------- */
  function opLinks(t){
    var s=(t.service+" "+t.route).toLowerCase(), L=[];
    (CFG.bookingLinks||[]).forEach(function(b){ try{ if(new RegExp(b.match,"i").test(s)) L.push([b.label,b.url]); }catch(e){} });
    return L;
  }
  function trainCard(t){
    var iso=mdToIso(t.date), today=todayIso(), dd=iso?daysBetween(today,iso):null;
    var chip=dd==null?"":dd>1?"in "+dd+" days":dd===1?"tomorrow":dd===0?"TODAY":"done";
    var txt=t.book||"", coach=(txt.match(/[Cc]oach ([0-9]+)/)||[])[1], seats=txt.match(/seats? ([0-9]+)[^0-9]+([0-9]+)/), code=(txt.match(/(?:code|PNR) ?([A-Z0-9]{6,})/)||[])[1];
    var st=t.route.split(/ (?:→|⇄) /)[0].replace(/ [(].*$/,"");
    var opts=(t.scheduleOptions||[]).map(function(o){ return '<li><b>'+esc(o.label)+':</b> '+esc(o.time)+(o.note?' <span>— '+esc(o.note)+'</span>':'')+'</li>'; }).join("");
    return '<div class="tc'+(t.status==="booked"?" bk":"")+(dd!=null&&dd<0?" past":"")+(dd===0?" now":"")+'" id="train-'+t.n+'">'+
      '<div class="tc-top"><span class="tc-date">'+esc(iso?new Date(iso+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}):t.date)+'</span>'+(chip?'<span class="tc-chip">'+chip+'</span>':'')+pl(t.status)+mc(t.missCost)+'</div>'+
      '<div class="tc-route">'+esc(t.route)+'</div><div class="tc-time">'+esc(t.time)+'</div><div class="tc-svc">'+esc(t.service)+'</div>'+
      ((coach||seats||code)?'<div class="tc-seat">'+(coach?'<span>Coach <b>'+coach+'</b></span>':'')+(seats?'<span>Seats <b>'+seats[1]+'</b> & <b>'+seats[2]+'</b></span>':'')+(code?'<span>Code <b>'+esc(code)+'</b></span>':'')+'</div>':'')+
      (t.status==="booked"?'<div class="tc-qr">'+(CFG.ticketNote||"🎫 Tickets / QR: keep them in the 🎟 Ticket wallet tab (stored on this device only, never on the public site)")+'</div>':'')+
      (opts?'<ul class="tc-opts">'+opts+'</ul>':'')+
      '<details class="tc-det"><summary>Booking details</summary><div>'+esc(txt)+'</div></details>'+
      '<div class="td-acts">'+(t.live?'<button class="td-btn" data-live="'+t.n+'">🚦 Live platforms & delays</button>':'')+'<a class="td-btn" target="_blank" rel="noopener" href="'+dirUrl(st+" station")+'">🧭 To '+esc(st)+'</a>'+opLinks(t).map(function(l){ return '<a class="td-btn" target="_blank" rel="noopener" href="'+l[1]+'">'+esc(l[0])+' ↗</a>'; }).join("")+'</div>'+
      '<div class="tc-live" id="live-'+t.n+'"></div></div>';
  }
  function liveFetch(t){
    var box=el("live-"+t.n); if(!box) return; var iso=mdToIso(t.date); box.innerHTML='<span class="b-sub">Checking Swiss rail…</span>';
    var u="https://transport.opendata.ch/v1/connections?from="+encodeURIComponent(t.live.from)+"&to="+encodeURIComponent(t.live.to)+"&date="+iso+"&time="+encodeURIComponent(t.live.time)+"&limit=4";
    fetch(u).then(function(r){ return r.json(); }).then(function(j){
      var cs=j.connections||[]; if(!cs.length){ box.innerHTML='<span class="b-sub">No connections returned — check the SBB app.</span>'; return; }
      var hm=function(s){ return s?String(s).slice(11,16):"—"; };
      box.innerHTML='<table class="tc-tbl"><tr><th>Departs</th><th>Plat.</th><th>Arrives</th><th>Plat.</th><th>Train</th></tr>'+cs.map(function(c){
        var pd=c.from.prognosis||{}, dl=c.from.delay; var plat=(pd.platform&&pd.platform!==c.from.platform)?'<b class="chg">'+esc(pd.platform)+'</b> <s>'+esc(c.from.platform||"")+'</s>':esc(c.from.platform||"—");
        return '<tr><td>'+hm(c.from.departure)+(dl?' <b class="chg">+'+dl+'′</b>':'')+'</td><td>'+plat+'</td><td>'+hm(c.to.arrival)+'</td><td>'+esc(c.to.platform||"—")+'</td><td>'+esc((c.products||[]).join(" + "))+'</td></tr>'; }).join("")+'</table><div class="b-sub">'+esc(t.live.from)+' → '+esc(t.live.to)+' · planned platforms now; delays & platform changes show on the day (transport.opendata.ch)</div>';
    }).catch(function(){ box.innerHTML='<span class="b-sub">Couldn’t reach Swiss rail (offline?). Try the SBB app.</span>'; });
  }
  function renderTrains(){ var r=el("trainCards"); if(!r) return; r.innerHTML=(DATA.trains||[]).map(trainCard).join(""); }
  whenBooted(function(){ renderTrains(); var r=el("trainCards"); if(r) r.addEventListener("click",function(e){ var b=e.target.closest("[data-live]"); if(!b) return; var t=DATA.trains.find(function(x){ return String(x.n)===b.getAttribute("data-live"); }); if(t) liveFetch(t); }); });

  /* ---------- 🏨 HOTEL CARDS ---------- */
  function budgetFor(city){ return ((DATA.budget||{}).lines||[]).find(function(l){ return l.cat==="Hotels"&&l.label.indexOf(city)===0; }); }
  var SYM=CFG.symbols;
  function money(c,a){ return (SYM[c]||c+" ")+(Math.round(a*100)/100).toLocaleString(undefined,{maximumFractionDigits:2}); }
  function hotelCard(h){
    var ph=phoneOf(h), ad=addrOf(h), b=budgetFor(h.city), pay="";
    if(b){ var tot=b.actual!=null?b.actual:b.est, pd=b.paid||0, due=Math.max(0,tot-pd); pay=(pd?'<span class="ok">Paid '+money(b.cur,pd)+'</span>':'')+(due>0.005?'<span class="due">Due at hotel '+money(b.cur,due)+'</span>':'<span class="ok">Fully paid</span>'); }
    var ds=String(h.dates||"").split(/[–-]/), ci=mdToIso(ds[0]), dd=ci?daysBetween(todayIso(),ci):null;
    return '<div class="hc" id="hotel-'+String(h.city).toLowerCase().replace(/[^a-z0-9]+/g,"")+'">'+
      '<div class="tc-top"><span class="tc-date">'+esc(h.city)+' · '+esc(h.dates)+' · '+h.nights+' night'+(h.nights>1?"s":"")+'</span>'+(dd!=null&&dd>=0?'<span class="tc-chip">'+(dd===0?"TONIGHT":dd===1?"tomorrow":"in "+dd+" days")+'</span>':'')+pl(h.status)+mc(h.missCost)+'</div>'+
      '<div class="tc-route">'+esc(h.name)+'</div>'+
      ((h.rooms&&h.rooms.length)?'<div class="hc-rooms">'+h.rooms.map(function(r){ return '<div>🛏 <b>'+esc(PPL.label(r.who)||"Room")+'</b>'+(r.type?' · '+esc(r.type):'')+(r.conf?' <span>· conf '+esc(r.conf)+'</span>':'')+'</div>'; }).join("")+'</div>':'')+
      '<div class="hc-addr">'+esc(ad)+'</div>'+
      '<div class="hc-grid"><div><small>Check-in</small><b>'+esc(h.checkin||"see confirmation")+'</b></div><div><small>Check-out</small><b>'+esc(h.checkout||"see confirmation")+'</b></div><div><small>Confirmation</small><b>'+esc(h.conf||"—")+'</b></div><div><small>Price</small><b>'+esc(h.price||"—")+'</b></div></div>'+
      (pay?'<div class="hc-pay">'+pay+'</div>':'')+
      '<div class="td-acts"><a href="#" class="td-btn pri" data-taxi="'+esc(h.city)+'">🚕 Show driver</a>'+(ph?'<a class="td-btn" href="tel:'+esc(ph.replace(/[^+0-9]/g,""))+'">📞 '+esc(ph)+'</a>':'')+'<a class="td-btn" target="_blank" rel="noopener" href="'+dirUrl(h.name+", "+ad)+'">🧭 Directions</a><a class="td-btn" target="_blank" rel="noopener" href="'+mapsUrl(h.name+", "+ad)+'">🗺 Map</a><a href="#" class="td-btn" data-copy="'+esc(h.name+", "+ad)+'">📋 Copy</a></div>'+
      '<details class="tc-det"><summary>Notes</summary><div>'+esc(h.notes||"")+'</div></details></div>';
  }
  function renderHotels(){ var r=el("hotelCards"); if(!r) return; r.innerHTML=(DATA.hotels||[]).map(hotelCard).join(""); }
  whenBooted(renderHotels);

  /* ---------- 🆘 HELP ---------- */
  var PK="${SP}private";
  var PF=[["ins","Travel insurance company"],["pol","Policy number"],["insph","Insurance 24/7 assistance phone"],["card1","Card 1 lost/stolen line (back of card)"],["card2","Card 2 lost/stolen line"],["ec","Emergency contact at home (name + phone)"],["med","Medical notes (allergies, meds, blood type)"]];
  var deferredInstall=null;
  window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); deferredInstall=e; var b=el("hpInstall"); if(b) b.hidden=false; });
  function telA(n){ var s=String(n); return '<a href="tel:'+esc(s.replace(/[^+0-9]/g,""))+'">'+esc(s)+'</a>'; }
  function renderHelp(){
    var r=el("helpRoot"); if(!r) return; var H=DATA.help||{}; var pv={}; try{ pv=JSON.parse(localStorage.getItem(PK)||"{}"); }catch(e){}
    var standalone=window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches;
    var sw=("serviceWorker" in navigator)&&navigator.serviceWorker.controller;
    var html=[];
    var SOS=H.sos||CFG.emergency; if(SOS&&SOS.number) html.push('<div class="hp-sos"><div class="hp-big">🚨 Emergency '+esc(SOS.where||"")+': '+telA(SOS.number)+'</div>'+(SOS.note?'<div class="b-sub">'+esc(SOS.note)+'</div>':'')+'</div>');
    if(H.emergency) html.push('<h3 class="td-h">Emergency numbers by country</h3><div class="hp-tbl"><table><tr><th>Country</th><th>General</th><th>Police</th><th>Ambulance</th><th>Fire</th><th>Note</th></tr>'+H.emergency.map(function(x){ return '<tr><td><b>'+esc(x.country)+'</b></td><td>'+telA(x.general)+'</td><td>'+(x.police?telA(x.police):"—")+'</td><td>'+(x.ambulance?telA(x.ambulance):"—")+'</td><td>'+(x.fire?telA(x.fire):"—")+'</td><td class="b-sub">'+esc(x.note||"")+'</td></tr>'; }).join("")+'</table></div>');
    if(H.basics&&H.basics.length) html.push('<h3 class="td-h">Country basics</h3><div class="hp-tbl"><table><tr><th>Country</th><th>Money</th><th>Plugs</th><th>Volts</th><th>Drive</th><th>Tap water</th><th>Tipping</th></tr>'+H.basics.map(function(x){ return '<tr><td><b>'+esc(x.country)+'</b></td><td>'+esc(x.currency||"")+'</td><td>'+esc(x.plugs||"")+'</td><td>'+esc(x.volts||"")+'</td><td>'+esc(x.drive||"")+'</td><td>'+esc(x.water||"")+'</td><td class="b-sub">'+esc(x.tipping||"")+'</td></tr>'; }).join("")+'</table></div>');
    if(H.consulates) html.push('<h3 class="td-h">'+esc(H.consulatesTitle||CFG.consulateTitle||"Embassies & consulates")+'</h3>'+(H.state?'<div class="b-sub" style="margin-bottom:6px">'+esc(H.state)+'</div>':'')+'<div class="hp-cards">'+H.consulates.map(function(c){ return '<div class="td-card"><b>'+esc(c.name)+'</b><small>Covers: '+esc(c.covers)+'</small><small>'+esc(c.address)+'</small>'+(c.tip?'<small>ℹ️ '+esc(c.tip)+'</small>':'')+'<div class="td-acts">'+(c.phone?'<a class="td-btn" href="tel:'+esc(c.phone.replace(/[^+0-9]/g,""))+'">📞 '+esc(c.phone)+'</a>':'')+(c.after?'<a class="td-btn" href="tel:'+esc(c.after.replace(/[^+0-9]/g,""))+'">🌙 After hours '+esc(c.after)+'</a>':'')+(c.url?'<a class="td-btn" target="_blank" rel="noopener" href="'+esc(c.url)+'">Site ↗</a>':'')+'</div></div>'; }).join("")+'</div>');
    if(H.passport) html.push('<h3 class="td-h">Lost or stolen passport</h3><ol class="hp-ol">'+H.passport.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join("")+'</ol>');
    html.push('<h3 class="td-h">Lost wallet or card</h3><ol class="hp-ol"><li>Lock the card in your bank app first, then call the number saved below.</li><li>Use the second card you packed separately.</li>'+(CFG.policeReport?'<li>For a police report (needed for insurance): '+CFG.policeReport+'</li>':'<li>File a police report at the nearest station (needed for insurance claims).</li>')+'</ol>');
    html.push('<h3 class="td-h">Our hotels — tap for the taxi card</h3><div class="hp-cards">'+(DATA.hotels||[]).map(function(h){ var ph=phoneOf(h); return '<div class="td-card"><b>'+esc(h.city)+' · '+esc(h.dates)+'</b><small>'+esc(h.name)+' — '+esc(addrOf(h))+'</small><div class="td-acts"><a href="#" class="td-btn" data-taxi="'+esc(h.city)+'">🚕 Show driver</a>'+(ph?'<a class="td-btn" href="tel:'+esc(ph.replace(/[^+0-9]/g,""))+'">📞 Call</a>':'')+'</div></div>'; }).join("")+'</div>');
    html.push('<h3 class="td-h">🔒 Private info — this device only</h3><div class="b-sub" style="margin-bottom:6px">Saved only in this phone’s browser, never uploaded to the site (the site’s data file is public). Fill it in on both phones.</div><div class="hp-priv">'+PF.map(function(p){ var v=pv[p[0]]||""; var isPh=/phone|line/.test(p[1]); return '<label><span>'+esc(p[1])+'</span><input data-pv="'+p[0]+'" value="'+esc(v)+'" placeholder="—">'+(isPh&&v?'<a class="td-btn" href="tel:'+esc(v.replace(/[^+0-9]/g,""))+'">📞</a>':'')+'</label>'; }).join("")+'</div>');
    html.push('<h3 class="td-h">📲 Use it like an app (works offline)</h3><div class="td-card"><div>Status: '+(standalone?'✅ running as an installed app':'🌐 running in the browser')+' · '+(sw?'✅ offline copy saved':'⏳ offline copy not active yet (open once on the live site over https)')+'</div>'+
      '<ul class="hp-ol"><li><b>iPhone (Safari):</b> tap Share ⎙ → <b>Add to Home Screen</b> → Add.</li><li><b>Android (Chrome):</b> ⋮ menu → <b>Install app</b> (or the button below).</li><li>Open it once with signal after each update so the offline copy refreshes. Maps and live train data still need a connection.</li></ul>'+
      '<button class="td-btn pri" id="hpInstall" '+(deferredInstall?'':'hidden')+'>📲 Install on this device</button></div>');
    r.innerHTML=html.join("");
  }
  whenBooted(function(){
    renderHelp(); var r=el("helpRoot"); if(!r) return;
    r.addEventListener("change",function(e){ var k=e.target.getAttribute&&e.target.getAttribute("data-pv"); if(!k) return; var pv={}; try{ pv=JSON.parse(localStorage.getItem(PK)||"{}"); }catch(x){} pv[k]=e.target.value.trim(); try{ localStorage.setItem(PK,JSON.stringify(pv)); }catch(x){} renderHelp(); });
    r.addEventListener("click",function(e){ if(e.target.closest("#hpInstall")&&deferredInstall){ deferredInstall.prompt(); deferredInstall=null; e.target.hidden=true; } });
  });

  /* ---------- offline app: register service worker ---------- */
  if("serviceWorker" in navigator && location.protocol==="https:"){ window.addEventListener("load",function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); }); }
})();
</script>
<script>
/* ===== Round 4: shared sync between phones, private ticket wallet, search, phone tab bar, theme ===== */
(function(){
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function plain(s){ return String(s||"").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").replace(/ +/g," ").trim(); }
  function pad(n){ return (n<10?"0":"")+n; }
  function eq(a,b){ return JSON.stringify(a)===JSON.stringify(b); }
  function isObj(x){ return !!x&&typeof x==="object"&&!Array.isArray(x); }
  function go(tab){ if(window.__activateTab) window.__activateTab(tab); }
  function isPhone(){ return window.matchMedia("(max-width:700px)").matches; }
  var MONS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], DOWS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  function fmtDate(iso){ if(!iso) return ""; var d=new Date(iso+"T12:00:00"); return DOWS[d.getDay()]+" "+d.getDate()+" "+MONS[d.getMonth()]; }
  function todayIso(){ return tripNow().iso; }
  var toastT=null;
  function toast(m){ var t=el("r4Toast"); if(!t){ t=document.createElement("div"); t.id="r4Toast"; t.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));z-index:100070;background:var(--cp-text);color:var(--cp-bg);padding:9px 16px;border-radius:99px;font-size:.86rem;box-shadow:var(--cp-shadow);max-width:90vw;text-align:center;transition:opacity .2s;"; document.body.appendChild(t); } t.textContent=m; t.style.opacity="1"; clearTimeout(toastT); toastT=setTimeout(function(){ t.style.opacity="0"; },2600); }
  function ago(ms){ if(!ms) return "never"; var s=Math.round((Date.now()-ms)/1000); if(s<45) return "just now"; var m=Math.round(s/60); if(m<60) return m+" min ago"; var h=Math.round(m/60); return h+" h ago"; }

  /* ---------- theme ---------- */
  var TH="${SP}theme";
  function themePref(){ try{ return localStorage.getItem(TH)||"auto"; }catch(e){ return "auto"; } }
  function applyTheme(){
    var p=themePref(), q=new URLSearchParams(location.search).get("scoutTheme");
    var t=q||(p==="auto"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p);
    document.documentElement.setAttribute("data-theme",t);
    var m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content",t==="dark"?"#292929":"#b11f4b");
    document.querySelectorAll("[data-theme-btn]").forEach(function(b){ b.classList.toggle("on",b.getAttribute("data-theme-btn")===p); });
    var hb=el("htTheme"); if(hb) hb.textContent=p==="dark"?"☾ Dark":p==="light"?"☀ Light":"◐ Auto";
  }
  function setTheme(p){ try{ localStorage.setItem(TH,p); }catch(e){} applyTheme(); }
  try{ var mq=window.matchMedia("(prefers-color-scheme: dark)"); if(mq.addEventListener) mq.addEventListener("change",applyTheme); else if(mq.addListener) mq.addListener(applyTheme); }catch(e){}

  /* ---------- shared sync (packing ticks, taste journal, shopping ticks, saved phrases, game scores) ---------- */
  var SYNC_KEYS=["${SP}pack3","${SP}taste","${SP}taste_j","${SP}shopping","${SP}myphr","${SP}games_log","${SP}games_stakes","${SP}games_cards","${SP}games_names","${SP}games_daily","${SP}games_bingo"];
  var SFILE=(CFG.github&&CFG.github.state)||"shared-state.json", BASEK="${SP}sync_base", METAK="${SP}sync_meta";
  var applying=false, pushT=null, pulling=false, pushing=false, dirty=false, lastErr="", lastSync=0, ready=false;
  try{ var mm=JSON.parse(localStorage.getItem(METAK)||"{}"); lastSync=mm.at||0; }catch(e){}
  function tok(){ try{ return (window.ghGetToken&&window.ghGetToken())||localStorage.getItem("${SP}gh_token")||""; }catch(e){ return ""; } }
  function H(t){ return {Authorization:"Bearer "+t, Accept:"application/vnd.github+json", "X-GitHub-Api-Version":"2022-11-28"}; }
  function b64e(s){ return btoa(unescape(encodeURIComponent(s))); }
  function b64d(s){ return decodeURIComponent(escape(atob(String(s||"").replace(/[^A-Za-z0-9+/=]/g,"")))); }
  function api(){ return "https://api.github.com/repos/"+GH.owner+"/"+GH.repo+"/contents/"+SFILE; }
  function getBase(){ try{ return JSON.parse(localStorage.getItem(BASEK)||"{}"); }catch(e){ return {}; } }
  function setBase(b){ applying=true; try{ localStorage.setItem(BASEK,JSON.stringify(b||{})); localStorage.setItem(METAK,JSON.stringify({at:lastSync})); }catch(e){} applying=false; }
  function strip(k,v){ if(k==="${SP}pack3"&&isObj(v)){ v=Object.assign({},v); delete v.hide; } return v; }
  function readLocal(){ var o={}; SYNC_KEYS.forEach(function(k){ var v=null; try{ v=JSON.parse(localStorage.getItem(k)||"null"); }catch(e){} if(v!=null) o[k]=strip(k,v); }); return o; }
  function merge3(l,b,r){
    if(isObj(l)&&isObj(r)&&(b===undefined||isObj(b))){
      var out={}, bb=b||{}, keys={};
      [l,bb,r].forEach(function(o){ Object.keys(o).forEach(function(k){ keys[k]=1; }); });
      Object.keys(keys).forEach(function(k){ var v=merge3(l[k],bb[k],r[k]); if(v!==undefined) out[k]=v; });
      return out;
    }
    if(eq(l,b)) return r;
    if(eq(r,b)) return l;
    return l;
  }
  function applyMerged(m){
    var changed=[]; applying=true;
    try{
      SYNC_KEYS.forEach(function(k){
        var cur=null; try{ cur=JSON.parse(localStorage.getItem(k)||"null"); }catch(e){}
        var curS=cur==null?undefined:strip(k,cur), nv=m[k];
        if(eq(nv,curS)) return;
        if(nv===undefined) localStorage.removeItem(k);
        else { if(k==="${SP}pack3"&&isObj(cur)&&cur.hide) nv=Object.assign({},nv,{hide:cur.hide}); localStorage.setItem(k,JSON.stringify(nv)); }
        changed.push(k);
      });
    } finally { applying=false; }
    if(changed.length) rerender();
    return changed;
  }
  function rerender(){
    ["__packRender","__dineRender","__shopRender","__todayRender","__gamesSync"].forEach(function(f){ try{ if(window[f]) window[f](); }catch(e){} });
    var a=document.querySelector("section.panel.active");
    try{ if(a&&a.dataset.tab==="lang"&&window.__langRender) window.__langRender(); }catch(e){}
    try{ if(!(a&&a.dataset.tab==="itinerary")&&window.__itinRefresh) window.__itinRefresh(); }catch(e){}
    toast("↻ Updated with changes from your other phone");
  }
  function fetchRemote(){
    var t=tok();
    if(t){
      return fetch(api()+"?ref="+GH.branch,{cache:"no-store",headers:H(t)}).then(function(r){
        if(r.status===404) return {sha:null,keys:{}};
        if(!r.ok) throw new Error("GitHub "+r.status);
        return r.json().then(function(j){ var d=JSON.parse(b64d(j.content)); return {sha:j.sha,keys:(d&&d.keys)||{}}; });
      });
    }
    return fetch(GH.rawBase+"/"+GH.owner+"/"+GH.repo+"/"+GH.branch+"/"+SFILE+"?t="+Date.now(),{cache:"no-store"}).then(function(r){
      if(r.status===404) return {sha:null,keys:{}};
      if(!r.ok) throw new Error("HTTP "+r.status);
      return r.json().then(function(d){ return {sha:null,keys:(d&&d.keys)||{}}; });
    });
  }
  function pull(){
    if(pulling||pushing||!navigator.onLine||!GH.on) return Promise.resolve();
    pulling=true; syncUi();
    return fetchRemote().then(function(R){
      var m=merge3(readLocal(),getBase(),R.keys);
      applyMerged(m); lastSync=Date.now(); lastErr=""; setBase(R.keys);
      dirty=!eq(m,R.keys);
      if(dirty&&tok()) schedulePush(400);
    }).catch(function(e){ lastErr=String((e&&e.message)||e); }).then(function(){ pulling=false; ready=true; syncUi(); });
  }
  function schedulePush(ms){ if(applying) return; dirty=true; syncUi(); clearTimeout(pushT); if(!tok()) return; pushT=setTimeout(function(){ push(0); }, ms==null?2500:ms); }
  function push(tries){
    var t=tok(); if(!t||!GH.on){ syncUi(); return; }
    if(pushing||pulling){ clearTimeout(pushT); pushT=setTimeout(function(){ push(tries); },1500); return; }
    if(!navigator.onLine){ lastErr="offline — will share when back online"; syncUi(); return; }
    pushing=true; syncUi();
    fetch(api()+"?ref="+GH.branch,{cache:"no-store",headers:H(t)}).then(function(r){
      if(r.status===404) return null;
      if(r.status===401||r.status===403) throw new Error("token can't write — reconnect");
      if(!r.ok) throw new Error("GitHub "+r.status);
      return r.json();
    }).then(function(j){
      var rk={}, sha=null; if(j){ sha=j.sha; try{ rk=(JSON.parse(b64d(j.content))||{}).keys||{}; }catch(e){ rk={}; } }
      var m=merge3(readLocal(),getBase(),rk); applyMerged(m);
      if(eq(m,rk)){ lastSync=Date.now(); setBase(rk); return "same"; }
      var body={message:"Shared ticks via app "+new Date().toISOString(),content:b64e(JSON.stringify({v:1,updated:new Date().toISOString(),keys:m},null,1)),branch:GH.branch};
      if(sha) body.sha=sha;
      return fetch(api(),{method:"PUT",headers:H(t),body:JSON.stringify(body)}).then(function(p){
        if(p.status===409||p.status===422) throw {retry:true};
        if(!p.ok) throw new Error("save failed ("+p.status+")");
        lastSync=Date.now(); setBase(m); return "ok";
      });
    }).then(function(){ lastErr=""; dirty=!eq(readLocal(),getBase()); })
    .catch(function(e){
      if(e&&e.retry&&tries<3){ setTimeout(function(){ push(tries+1); },900); return; }
      lastErr=String((e&&e.message)||e);
    }).then(function(){ pushing=false; syncUi(); });
  }
  (function hookStorage(){
    try{
      var SP=Storage.prototype, oSet=SP.setItem, oRem=SP.removeItem;
      SP.setItem=function(k,v){ oSet.call(this,k,v); try{ if(this===window.localStorage&&!applying&&SYNC_KEYS.indexOf(k)>=0) schedulePush(); }catch(e){} };
      SP.removeItem=function(k){ oRem.call(this,k); try{ if(this===window.localStorage&&!applying&&SYNC_KEYS.indexOf(k)>=0) schedulePush(); }catch(e){} };
    }catch(e){}
  })();
  function syncState(){
    if(!tok()) return {cls:"warn",short:"Sync off",long:"This phone isn't connected, so your ticks stay on this phone only."};
    if(pushing||pulling) return {cls:"busy",short:"Syncing…",long:"Syncing with your other phone…"};
    if(lastErr) return {cls:"err",short:"Sync issue",long:"Last sync problem: "+lastErr};
    if(dirty) return {cls:"busy",short:"Saving…",long:"Sharing your latest changes…"};
    return {cls:"ok",short:"Synced",long:"Shared with your other phone · last synced "+ago(lastSync)};
  }
  function syncUi(){
    var s=syncState();
    document.querySelectorAll(".sync-chip").forEach(function(c){ c.className="ht-btn ht-sync sync-chip "+s.cls; c.innerHTML='<span class="d">●</span> <span class="t">'+s.short+'</span>'; c.title=s.long; });
    var bs=el("bsSync"); if(bs) bs.innerHTML='<b><span class="sync-chip '+s.cls+'"><span class="d">●</span></span> '+esc(s.short)+'</b><small>'+esc(s.long)+'</small>';
  }
  function syncModal(){
    var s=syncState(), t=tok();
    var html='<h3>☁ Sharing between your phones</h3>'+
      '<div class="r4-stat"><span class="sync-chip '+s.cls+'"><span class="d">●</span></span> '+esc(s.long)+'</div>'+
      '<p>Packing ticks + quantities, the taste journal (tried, stars, notes), shopping ticks and saved phrases sync automatically between every phone that is connected. Ticket wallet files never leave the phone.</p>'+
      (t?'<p><b>Set up ${TV.length === 2 ? esc(TB.name) + "’s phone" : "everyone else’s phones"}:</b> copy the setup link and send it ${TV.length === 2 ? "to " + esc(TB.name) : "to each person"} privately (Teams 1:1 / text). Opening it once connects that phone. Treat it like a password — it lets that phone save to the trip.</p>':
        '<p>To share, connect this phone once with the same GitHub token used for Budget saves (or open the setup link ${esc(TA.name)} sends you).</p>')+
      '<div class="r4-acts">'+(t?'<button class="btn-mini" data-r4="syncnow" type="button">↻ Sync now</button><button class="btn-mini alt" data-r4="copylink" type="button">🔗 Copy setup link for the other phone</button>':
        '<button class="btn-mini" data-r4="connect" type="button">🔗 Connect this phone</button>')+'<button class="btn-mini alt" data-r4="close" type="button">Close</button></div>';
    openModal(html);
  }
  var modal=null;
  function openModal(html){
    if(!modal){ modal=document.createElement("div"); modal.className="r4-modal"; modal.hidden=true; modal.innerHTML='<div class="r4-box" role="dialog" aria-modal="true"></div>'; document.body.appendChild(modal);
      modal.addEventListener("click",function(e){
        if(e.target===modal){ modal.hidden=true; return; }
        var b=e.target.closest("[data-r4]"); if(!b) return; var a=b.getAttribute("data-r4");
        if(a==="close") modal.hidden=true;
        else if(a==="syncnow"){ modal.hidden=true; pull().then(function(){ if(dirty) push(0); toast("Synced ✓"); }); }
        else if(a==="connect"){ if(window.ghConnect&&window.ghConnect()){ modal.hidden=true; pull(); toast("Connected ✓ — sharing is on"); } }
        else if(a==="copylink"){ var u=location.origin+location.pathname+"#tok="+encodeURIComponent(tok()); var done=function(){ toast("Setup link copied — send it privately"); }; if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done,function(){ prompt("Copy this link:",u); }); else prompt("Copy this link:",u); }
      });
    }
    modal.firstChild.innerHTML=html; modal.hidden=false;
  }

  /* ---------- private ticket wallet (IndexedDB, never uploaded) ---------- */
  var DBN="${SP}wallet", STN="files", dbp=null, urls=[], wlFilter="up";
  function db(){
    if(dbp) return dbp;
    dbp=new Promise(function(res,rej){
      if(!window.indexedDB){ rej(new Error("no IndexedDB")); return; }
      var r=indexedDB.open(DBN,1);
      r.onupgradeneeded=function(){ var d=r.result; if(!d.objectStoreNames.contains(STN)) d.createObjectStore(STN,{keyPath:"id"}); };
      r.onsuccess=function(){ res(r.result); }; r.onerror=function(){ rej(r.error); };
    });
    return dbp;
  }
  function tx(mode,fn){ return db().then(function(d){ return new Promise(function(res,rej){ var t=d.transaction(STN,mode), q=fn(t.objectStore(STN)); t.oncomplete=function(){ res(q&&("result" in q)?q.result:undefined); }; t.onerror=function(){ rej(t.error); }; t.onabort=function(){ rej(t.error||new Error("aborted")); }; }); }); }
  function allFiles(){ return tx("readonly",function(s){ return s.getAll(); }).then(function(a){ return a||[]; }).catch(function(){ return []; }); }
  function bySlot(files){ var m={}; files.sort(function(a,b){ return a.added-b.added; }).forEach(function(f){ (m[f.slot]=m[f.slot]||[]).push(f); }); return m; }
  var MONI={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function parseD(s){ s=String(s||""); var y=DATA.meta.startDate.slice(0,4), m=s.match(/([0-9]{1,2})[/]([0-9]{1,2})/); if(m) return y+"-"+pad(+m[1])+"-"+pad(+m[2]); m=s.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ .]+([0-9]{1,2})/i); if(m) return y+"-"+pad(MONI[m[1].toLowerCase()])+"-"+pad(+m[2]); return ""; }
  function slugify(s){ return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"").slice(0,48); }
  function slots(){
    var out=[];
    (DATA.flights||[]).forEach(function(f){ out.push({id:"fl-"+slugify(f.leg+" "+f.dates),k:"✈️",title:f.leg,sub:[f.carrier,f.detail].filter(Boolean).join(" · "),date:parseD(f.dates),hint:"Boarding passes — add them after you check in online.",gate:1}); });
    (DATA.trains||[]).forEach(function(t){ if(/cancel|skip/.test(String(t.status))) return; out.push({id:"tr-"+(t.n!=null?t.n:slugify(t.route)),k:"🚆",title:t.route,sub:[t.service,t.time].filter(Boolean).join(" · "),date:parseD(t.date),hint:t.status==="payday"?"Buy on the day, then screenshot the ticket here.":"Ticket / QR code.",gate:1}); });
    (DATA.tickets||[]).forEach(function(k){ if(k.status!=="booked") return; out.push({id:"tk-"+slugify(k.item),k:"🎟",title:k.item,sub:k.provider||"",date:parseD(k.date),hint:"Voucher / QR code.",gate:1}); });
    (DATA.hotels||[]).forEach(function(h){ if(h.status!=="booked") return; out.push({id:"ht-"+slugify(h.city+" "+h.name),k:"🏨",title:h.name,sub:h.city+" · "+h.dates,date:parseD(h.dates),hint:"Booking confirmation (optional).",gate:0}); });
    out.sort(function(a,b){ return (a.date||"9")<(b.date||"9")?-1:(a.date||"9")>(b.date||"9")?1:0; });
    out.push({id:"other",k:"📎",title:"Other documents",sub:"Passport photo page, travel insurance card, anything else you want offline",date:"",hint:"",gate:0});
    return out;
  }
  function revoke(){ urls.forEach(function(u){ try{ URL.revokeObjectURL(u); }catch(e){} }); urls=[]; }
  function blobOf(f){ return new Blob([f.buf],{type:f.type||"application/octet-stream"}); }
  function urlOf(f){ var u=URL.createObjectURL(blobOf(f)); urls.push(u); return u; }
  function thumb(f,slot,i){ var isImg=/^image[/]/.test(f.type||""); return '<button type="button" class="wl-t" data-view="'+esc(slot)+'" data-i="'+i+'" title="'+esc(f.name)+'">'+(isImg?'<img alt="" src="'+urlOf(f)+'">':'<span class="pdf">📄</span><span class="nm">'+esc(f.name||"PDF")+'</span>')+'</button>'; }
  function addBtn(slot,small){ return '<label class="wl-add'+(small?' sm':'')+'" title="Add a screenshot, photo or PDF">'+(small?'＋':'＋ Add ticket')+'<input type="file" accept="image/*,application/pdf" multiple data-add="'+esc(slot)+'"></label>'; }
  function renderWallet(){
    var root=el("walletRoot"); if(!root) return;
    allFiles().then(function(files){
      revoke();
      var m=bySlot(files), S=slots(), T=todayIso(), gate=S.filter(function(s){ return s.gate; });
      var have=gate.filter(function(s){ return (m[s.id]||[]).length; }).length;
      var list=wlFilter==="all"?S:S.filter(function(s){ return !s.date||s.date>=T; });
      var html='<div class="wl-top"><p>🔒 <b>Stored only on this phone</b> — never uploaded, works offline. Screenshots of QR codes scan best; turn your brightness up at the gate. Add each phone separately.</p>'+
        '<div class="wl-n">'+have+' / '+gate.length+'<small>tickets saved</small></div></div>'+
        '<div class="filterbar" id="wlFilter" style="margin-top:10px"><button data-f="up"'+(wlFilter!=="all"?' class="active"':'')+'>Upcoming</button><button data-f="all"'+(wlFilter==="all"?' class="active"':'')+'>Everything</button></div>';
      var cur=null, open=false;
      list.forEach(function(s){
        var g=s.date||"zz";
        if(g!==cur){ if(open) html+='</div>'; cur=g; open=true; html+='<div class="wl-day'+(s.date===T?' today':'')+'" id="wl-d-'+(s.date||"other")+'">'+(s.date?(s.date===T?'Today · ':'')+fmtDate(s.date):'Anytime')+'</div><div class="wl-grid">'; }
        var fs=m[s.id]||[], ok=fs.length>0;
        html+='<div class="wl-c'+(ok?'':' miss')+(s.date&&s.date<T?' past':'')+'" id="wl-'+esc(s.id)+'"><div class="wl-h"><span class="i">'+s.k+'</span><div class="tx"><b>'+esc(s.title)+'</b><small>'+esc(s.sub)+'</small></div>'+
          (s.id==="other"?'':'<span class="wl-st '+(ok?'ok':'no')+'">'+(ok?'✓ saved':s.gate?'not saved':'optional')+'</span>')+'</div>'+
          '<div class="wl-th">'+fs.map(function(f,i){ return thumb(f,s.id,i); }).join("")+addBtn(s.id,ok)+'</div>'+(ok||!s.hint?'':'<div class="wl-hint">'+esc(s.hint)+'</div>')+'</div>';
      });
      if(open) html+='</div>';
      root.innerHTML=html;
      walletMeta={m:m,S:S};
      decorate();
    });
  }
  var walletMeta={m:{},S:[]};
  function wireWallet(){
    var root=el("walletRoot"); if(!root) return;
    root.addEventListener("click",function(e){
      var f=e.target.closest("#wlFilter button"); if(f){ wlFilter=f.getAttribute("data-f"); renderWallet(); return; }
      var v=e.target.closest("[data-view]"); if(v){ viewer(v.getAttribute("data-view"),+v.getAttribute("data-i")); }
    });
    root.addEventListener("change",function(e){
      var inp=e.target.closest("input[data-add]"); if(!inp||!inp.files||!inp.files.length) return;
      var slot=inp.getAttribute("data-add"), files=[].slice.call(inp.files);
      try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist(); }catch(x){}
      Promise.all(files.map(function(file,i){
        return (file.arrayBuffer?file.arrayBuffer():new Response(file).arrayBuffer()).then(function(buf){
          return tx("readwrite",function(s){ return s.put({id:slot+"-"+Date.now()+"-"+i,slot:slot,name:file.name||"ticket",type:file.type||"",size:file.size,buf:buf,added:Date.now()+i}); });
        });
      })).then(function(){ toast("✓ Saved on this phone"); renderWallet(); }).catch(function(){ toast("Couldn't save — storage may be full"); });
      inp.value="";
    });
  }
  var vw=null, vState=null;
  function viewer(slot,i){
    allFiles().then(function(files){
      var fs=bySlot(files)[slot]||[]; if(!fs.length) return;
      i=Math.max(0,Math.min(i||0,fs.length-1)); vState={slot:slot,i:i,n:fs.length,f:fs[i]};
      var S=slots().find(function(s){ return s.id===slot; })||{title:"Ticket"};
      if(!vw){ vw=document.createElement("div"); vw.className="wl-v"; vw.hidden=true; document.body.appendChild(vw);
        vw.addEventListener("click",function(e){ var b=e.target.closest("[data-v]"); if(!b) return; var a=b.getAttribute("data-v");
          if(a==="x"){ closeViewer(); }
          else if(a==="prev") viewer(vState.slot,vState.i-1);
          else if(a==="next") viewer(vState.slot,vState.i+1);
          else if(a==="del"){ if(confirm("Delete this file from this phone?")){ tx("readwrite",function(s){ return s.delete(vState.f.id); }).then(function(){ closeViewer(); renderWallet(); toast("Deleted"); }); } }
        });
      }
      var f=fs[i], u=URL.createObjectURL(blobOf(f)), isImg=/^image[/]/.test(f.type||"");
      if(vw.__u) try{ URL.revokeObjectURL(vw.__u); }catch(e){} vw.__u=u;
      vw.innerHTML='<div class="wl-vb"><button data-v="x" type="button">✕ Close</button><b>'+esc(S.title)+(fs.length>1?' · '+(i+1)+'/'+fs.length:'')+'</b>'+
        (fs.length>1?'<button data-v="prev" type="button"'+(i?'':' disabled')+'>‹</button><button data-v="next" type="button"'+(i<fs.length-1?'':' disabled')+'>›</button>':'')+
        (isImg?'':'<a href="'+u+'" target="_blank" rel="noopener">Open</a>')+'<button data-v="del" type="button" title="Delete">🗑</button></div>'+
        '<div class="wl-vc">'+(isImg?'<img alt="ticket" src="'+u+'">':'<iframe title="ticket" src="'+u+'"></iframe>')+'</div>'+
        '<div class="wl-vf">☀️ Turn screen brightness up for the scanner · '+esc(f.name||"")+'</div>';
      vw.hidden=false;
      try{ if(navigator.wakeLock&&!vw.__wl) navigator.wakeLock.request("screen").then(function(l){ vw.__wl=l; }).catch(function(){}); }catch(e){}
    });
  }
  function closeViewer(){ if(!vw) return; vw.hidden=true; try{ if(vw.__wl){ vw.__wl.release(); vw.__wl=null; } }catch(e){} }
  function openWalletDay(iso){ go("wallet"); setTimeout(function(){ var d=el("wl-d-"+iso); if(!d){ wlFilter="all"; renderWallet(); setTimeout(function(){ var d2=el("wl-d-"+iso); if(d2) d2.scrollIntoView({behavior:"smooth",block:"start"}); },250); return; } d.scrollIntoView({behavior:"smooth",block:"start"}); },200); }
  /* day chips in the itinerary + "today's tickets" strip on Today */
  var decoT=null;
  function decorate(){
    clearTimeout(decoT);
    decoT=setTimeout(function(){
      var m=walletMeta.m, S=walletMeta.S.filter(function(s){ return s.gate&&s.date; });
      document.querySelectorAll(".wl-slot[data-wl]").forEach(function(sp){
        var d=sp.getAttribute("data-wl"), ss=S.filter(function(s){ return s.date===d; });
        if(!ss.length){ if(sp.innerHTML) sp.innerHTML=""; return; }
        var ok=ss.filter(function(s){ return (m[s.id]||[]).length; }).length, all=ok===ss.length;
        var h='<button type="button" class="wl-chip '+(all?'ok':'miss')+'" data-wlday="'+d+'">🎟 '+(all?(ok===1?'Ticket saved':ok+' tickets saved'):ok+'/'+ss.length+' tickets saved')+'</button>';
        if(sp.innerHTML!==h) sp.innerHTML=h;
      });
      var tr=el("todayRoot"); if(!tr) return;
      var T=todayIso(), box=tr.querySelector(".wl-today");
      var ss=duringTrip(T)?S.filter(function(s){ return s.date===T; }):[];
      if(!ss.length){ if(box) box.remove(); return; }
      var h2='<b>🎟 Today’s tickets</b>'+ss.map(function(s){ var n=(m[s.id]||[]).length; return '<button type="button" class="wl-tb'+(n?'':' miss')+'" '+(n?'data-view="'+esc(s.id)+'" data-i="0"':'data-wlday="'+T+'"')+'>'+s.k+' '+esc(s.title.length>34?s.title.slice(0,32)+"…":s.title)+(n?'':' · add')+'</button>'; }).join("");
      if(!box){ box=document.createElement("div"); box.className="wl-today"; }
      var anc=tr.querySelector(".td-next")||tr.querySelector(".td-hero"); if(anc&&box.previousElementSibling!==anc) anc.parentNode.insertBefore(box,anc.nextSibling); else if(!anc&&!box.parentNode) tr.insertBefore(box,tr.firstChild);
      if(box.innerHTML!==h2) box.innerHTML=h2;
    },60);
  }
  document.addEventListener("click",function(e){
    var c=e.target.closest("[data-wlday]"); if(c){ e.preventDefault(); openWalletDay(c.getAttribute("data-wlday")); return; }
    var v=e.target.closest(".wl-today [data-view]"); if(v){ viewer(v.getAttribute("data-view"),0); }
  });

  /* ---------- search ---------- */
  var IX=null, sr=null, srSel=0, srHits=[];
  var ACC=new RegExp("["+String.fromCharCode(0x300)+"-"+String.fromCharCode(0x36f)+"]","g");
  function fold(s){ s=String(s||"").toLowerCase(); try{ s=s.normalize("NFD").replace(ACC,""); }catch(e){} return s; }
  function tmin(t){ var m=String(t||"").match(/([0-9]{1,2})(?::([0-9]{2}))? ?([ap])?/i); if(!m) return "9999"; var h=+m[1]%12, mi=+(m[2]||0); if((m[3]||"").toLowerCase()==="p") h+=12; var v=h*60+mi; return ("0000"+v).slice(-4); }
  function buildIndex(){
    var ix=[];
    function add(o){ o.hay=fold(o.title+" "+(o.sub||"")+" "+(o.extra||"")); o.ft=fold(o.title); ix.push(o); }
    DATA.days.forEach(function(d){
      add({i:"📅",cat:"Days",title:fmtDate(d.date)+" — "+plain(d.city),sub:(d.items||[]).length+" plans",go:{tab:"itinerary",date:d.date},rank:d.date});
      (d.items||[]).forEach(function(it){ var t=plain(it.text); add({i:"🗓",cat:"Itinerary",title:t.length>110?t.slice(0,108)+"…":t,sub:fmtDate(d.date)+(it.time?" · "+it.time:"")+" · "+plain(d.city),extra:plain(it.detail),go:{tab:"itinerary",date:d.date,find:t.slice(0,38)},rank:d.date+tmin(it.time)}); });
    });
    (DATA.dining||[]).forEach(function(x,i){ add({i:"🍽",cat:"Dining",title:plain(x.name),sub:[x.city,x.when,x.tier].filter(Boolean).map(plain).join(" · "),extra:plain(x.why),go:{tab:"dining",id:"dine-"+i,all:1}}); });
    (DATA.trains||[]).forEach(function(t){ add({i:"🚆",cat:"Trains",title:plain(t.route),sub:[t.date,t.time,t.service].filter(Boolean).map(plain).join(" · "),extra:plain(t.book),go:{tab:"trains",find:plain(t.route).slice(0,30)}}); });
    (DATA.hotels||[]).forEach(function(h){ add({i:"🏨",cat:"Hotels",title:plain(h.name),sub:h.city+" · "+h.dates,extra:plain(h.address)+" "+plain(h.notes),go:{tab:"hotels",find:plain(h.name).slice(0,30)}}); });
    (DATA.flights||[]).forEach(function(f){ add({i:"✈️",cat:"Flights",title:plain(f.leg),sub:[f.dates,f.carrier].filter(Boolean).join(" · "),extra:plain(f.detail),go:{tab:"overview",find:plain(f.leg).slice(0,20)}}); });
    (DATA.tickets||[]).forEach(function(k,i){ add({i:"🎟",cat:"Tickets",title:plain(k.item),sub:[k.date,k.provider,SL[k.status]||k.status].filter(Boolean).join(" · "),extra:plain(k.notes),go:{tab:"decisions",id:"ticket-"+i}}); });
    (DATA.shopping||[]).forEach(function(s){ add({i:"🛍",cat:"Shopping",title:plain(s.target),sub:[s.city,s.place].filter(Boolean).map(plain).join(" · "),extra:plain(s.notes),go:{tab:"shopping",find:plain(s.target).slice(0,30)}}); });
    ((DATA.packing&&DATA.packing.sections)||[]).forEach(function(sec){ (sec.items||[]).forEach(function(it){ add({i:"🧳",cat:"Packing",title:plain(it.t),sub:sec.title,extra:plain(it.why),go:{tab:"pack",find:plain(it.t).slice(0,30)}}); }); });
    ((DATA.budget&&DATA.budget.lines)||[]).forEach(function(l){ add({i:"💰",cat:"Budget",title:plain(l.label),sub:[l.cat,l.date].filter(Boolean).join(" · "),extra:plain(l.note),go:{tab:"budget",find:plain(l.label).slice(0,30)}}); });
    (DATA.decisions||[]).forEach(function(d){ add({i:"✅",cat:"Decisions",title:plain(d.q),sub:SL[d.status]||d.status,extra:plain(d.options),go:{tab:"decisions",id:"decision-"+d.id}}); });
    return ix;
  }
  var CAT_ORDER=["Days","Itinerary","Trains","Hotels","Dining","Tickets","Flights","Shopping","Packing","Budget","Decisions"];
  function hl(t,toks){ var e=esc(t), low=e.toLowerCase(); var marks=[]; toks.forEach(function(k){ var p=low.indexOf(k); if(k.length>1&&p>=0) marks.push([p,p+k.length]); }); marks.sort(function(a,b){ return a[0]-b[0]; }); var out="", at=0; marks.forEach(function(r){ if(r[0]<at) return; out+=e.slice(at,r[0])+"<mark>"+e.slice(r[0],r[1])+"</mark>"; at=r[1]; }); return out+e.slice(at); }
  function runSearch(q){
    if(!IX) IX=buildIndex();
    var res=el("srRes"), toks=fold(q).split(/[^a-z0-9]+/).filter(Boolean);
    if(!toks.length){ srHits=[]; res.innerHTML='<div class="srch-empty">Search days, plans, restaurants, trains, hotels, tickets, shopping, packing and budget.</div><div class="srch-sug">'+(CFG.searchSuggestions||[]).concat((DATA.segments||[]).map(function(s){ return s.city; })).filter(function(v,i,a){ return v&&a.indexOf(v)===i; }).slice(0,8).map(function(s){ return '<button type="button" data-sq="'+s+'">'+s+'</button>'; }).join("")+'</div>'; return; }
    var hits=IX.filter(function(o){ return toks.every(function(k){ return o.hay.indexOf(k)>=0; }); }).map(function(o){
      var sc=0; toks.forEach(function(k){ var p=o.ft.indexOf(k); if(p>=0) sc+=3; if(p>=0&&p<14) sc+=2; });
      return {o:o,sc:sc};
    });
    hits.sort(function(a,b){ var ca=CAT_ORDER.indexOf(a.o.cat), cb=CAT_ORDER.indexOf(b.o.cat); if(ca!==cb) return ca-cb; if(b.sc!==a.sc) return b.sc-a.sc; return (a.o.rank||"")<(b.o.rank||"")?-1:1; });
    var groups={}; hits.forEach(function(h){ (groups[h.o.cat]=groups[h.o.cat]||[]).push(h.o); });
    srHits=[]; var html="";
    CAT_ORDER.forEach(function(c){ var g=groups[c]; if(!g) return; var lim=c==="Itinerary"?12:6; html+='<div class="srch-g">'+c+' <span>'+g.length+'</span></div>';
      g.slice(0,lim).forEach(function(o){ var n=srHits.length; srHits.push(o); html+='<button type="button" class="srch-r'+(n===srSel?' sel':'')+'" data-hit="'+n+'"><span class="i">'+o.i+'</span><span><b>'+hl(o.title,toks)+'</b><small>'+hl(o.sub||"",toks)+'</small></span></button>'; });
    });
    res.innerHTML=html||'<div class="srch-empty">Nothing found for “'+esc(q)+'”.</div>';
  }
  function openSearch(){
    if(!sr){
      sr=document.createElement("div"); sr.className="srch"; sr.hidden=true;
      sr.innerHTML='<div class="srch-box" role="dialog" aria-label="Search the trip"><div class="srch-in"><span>🔍</span><input id="srQ" type="search" placeholder="Search the trip…" autocomplete="off" enterkeyhint="go"><button type="button" class="srch-x" id="srX">Close</button></div><div class="srch-res" id="srRes"></div></div>';
      document.body.appendChild(sr);
      var q=el("srQ");
      q.addEventListener("input",function(){ srSel=0; runSearch(q.value); });
      q.addEventListener("keydown",function(e){
        if(e.key==="Escape"){ closeSearch(); }
        else if(e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); if(!srHits.length) return; srSel=(srSel+(e.key==="ArrowDown"?1:-1)+srHits.length)%srHits.length; document.querySelectorAll(".srch-r").forEach(function(b){ b.classList.toggle("sel",+b.getAttribute("data-hit")===srSel); }); var s=document.querySelector(".srch-r.sel"); if(s) s.scrollIntoView({block:"nearest"}); }
        else if(e.key==="Enter"){ e.preventDefault(); if(srHits[srSel]) jump(srHits[srSel].go); }
      });
      sr.addEventListener("click",function(e){
        if(e.target===sr||e.target.closest("#srX")){ closeSearch(); return; }
        var s=e.target.closest("[data-sq]"); if(s){ q.value=s.getAttribute("data-sq"); srSel=0; runSearch(q.value); q.focus(); return; }
        var h=e.target.closest("[data-hit]"); if(h){ var o=srHits[+h.getAttribute("data-hit")]; if(o) jump(o.go); }
      });
    }
    sr.hidden=false; var q2=el("srQ"); runSearch(q2.value); setTimeout(function(){ q2.focus(); q2.select(); },30);
    closeSheet();
  }
  function closeSearch(){ if(sr) sr.hidden=true; }
  function findText(tab,s){
    var p=document.querySelector('section.panel[data-tab="'+tab+'"]'); if(!p||!s) return null;
    s=fold(s).slice(0,30); var best=null, bl=1e9;
    p.querySelectorAll("b,span,div,td,label,a,li,p").forEach(function(e){ if(!e.offsetParent) return; var tx=fold(e.textContent); if(tx.indexOf(s)>=0&&tx.length<bl){ best=e; bl=tx.length; } });
    if(!best) return null;
    return best.closest(".ev,.tc,.hc,.dn-card,.shop-row,.pc-row,.decision,tr,.card,.ov-item,li")||best;
  }
  function flash(t){ t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); }
  function jump(g){
    closeSearch(); go(g.tab);
    setTimeout(function(){
      if(g.tab==="itinerary"&&g.date&&window.__itinGoDay){ if(!el("day-"+g.date)&&window.__itin) window.__itin("all"); window.__itinGoDay(g.date); }
      if(g.all){ var b=document.querySelector('#dineFilter button[data-c="all"]'); if(b&&!b.classList.contains("active")) b.click(); }
      setTimeout(function(){
        var t=g.id?el(g.id):(g.find?findText(g.tab,g.find):null);
        if(!t&&g.date) t=el("day-"+g.date);
        if(t){ t.scrollIntoView({behavior:"smooth",block:"center"}); flash(t); }
      }, g.tab==="itinerary"?520:160);
    },70);
  }
  document.addEventListener("keydown",function(e){
    var tg=(e.target&&e.target.tagName)||""; if(/INPUT|TEXTAREA|SELECT/.test(tg)||e.target.isContentEditable) return;
    if(e.key==="/"||((e.ctrlKey||e.metaKey)&&(e.key==="k"||e.key==="K"))){ e.preventDefault(); openSearch(); }
    if(e.key==="Escape"){ closeSearch(); closeViewer(); closeSheet(); if(modal) modal.hidden=true; }
  });

  /* ---------- header tools, phone bottom bar + More sheet ---------- */
  var BB=[["today","☀️","Today"],["itinerary","🗓","Itinerary"],["dining","🍽","Dining"],["trains","🚆","Trains"]];
  var SHEET=[["calm","🫶","Calm"],["wallet","🎟","Wallet"],["games","🎲","Games"],["hotels","🏨","Hotels"],["lang","🗣","Language"],["help","🆘","Help"],["overview","🗺","Overview"],["shopping","🛍","Shopping"],["pack","🧳","Packing"],["budget","💰","Budget"],["fx","💱","Currency"],["decisions","✅","Decisions"],["edit","✏️","Edit"]];
  var sheet=null;
  function buildChrome(){
    var hero=document.querySelector("header.hero");
    if(hero&&!el("hdrTools")){
      var ht=document.createElement("div"); ht.className="hdr-tools"; ht.id="hdrTools";
      ht.innerHTML='<button type="button" class="ht-btn ht-search" id="htSearch" title="Search ( / )">🔍 <span class="t">Search</span> <kbd>/</kbd></button><button type="button" class="ht-btn ht-sync sync-chip" id="htSync"></button><button type="button" class="ht-btn ht-theme" id="htTheme" title="Theme: auto / light / dark"></button>';
      hero.appendChild(ht);
      el("htSearch").addEventListener("click",openSearch);
      el("htSync").addEventListener("click",syncModal);
      el("htTheme").addEventListener("click",function(){ var p=themePref(); setTheme(p==="auto"?"light":p==="light"?"dark":"auto"); toast("Theme: "+themePref()); });
    }
    if(!el("bbar")){
      var bar=document.createElement("nav"); bar.id="bbar"; bar.setAttribute("aria-label","Main");
      bar.innerHTML=BB.map(function(b){ return '<button type="button" data-bb="'+b[0]+'"><span class="i">'+b[1]+'</span>'+b[2]+'</button>'; }).join("")+'<button type="button" data-bb="more" id="bbMore"><span class="i">☰</span>More</button>';
      document.body.appendChild(bar);
      bar.addEventListener("click",function(e){ var b=e.target.closest("[data-bb]"); if(!b) return; var t=b.getAttribute("data-bb"); if(t==="more"){ if(sheet&&!sheet.hidden) closeSheet(); else openSheet(); return; } closeSheet(); var act=document.querySelector("section.panel.active"); if(act&&act.dataset.tab===t){ window.scrollTo({top:0,behavior:"smooth"}); return; } go(t); window.scrollTo({top:0}); });
    }
  }
  function openSheet(){
    if(!sheet){
      sheet=document.createElement("div"); sheet.id="bsheet"; sheet.hidden=true;
      sheet.innerHTML='<div class="bs-back"></div><div class="bs-panel" role="dialog" aria-label="More"><div class="bs-grab"></div>'+
        '<button type="button" class="bs-search" data-bs="search">🔍 Search the trip…</button>'+
        '<div class="bs-grid">'+SHEET.map(function(s){ return '<button type="button" data-bt="'+s[0]+'"><span class="i">'+s[1]+'</span>'+s[2]+'</button>'; }).join("")+'</div>'+
        '<div class="bs-row"><div class="bs-sync" id="bsSync"></div><button type="button" class="btn-mini alt" data-bs="sync">Details</button></div>'+
        '<div class="bs-row"><span>Appearance</span><span class="seg"><button type="button" data-theme-btn="auto">Auto</button><button type="button" data-theme-btn="light">Light</button><button type="button" data-theme-btn="dark">Dark</button></span></div>'+
        '<button type="button" class="bs-arch" data-bt="suggest">Archived: slot suggestions</button></div>';
      document.body.appendChild(sheet);
      sheet.addEventListener("click",function(e){
        if(e.target.classList.contains("bs-back")){ closeSheet(); return; }
        var th=e.target.closest("[data-theme-btn]"); if(th){ setTheme(th.getAttribute("data-theme-btn")); return; }
        var a=e.target.closest("[data-bs]"); if(a){ var k=a.getAttribute("data-bs"); if(k==="search") openSearch(); else if(k==="sync"){ closeSheet(); syncModal(); } return; }
        var t=e.target.closest("[data-bt]"); if(t){ closeSheet(); go(t.getAttribute("data-bt")); window.scrollTo({top:0}); }
      });
    }
    var act=(document.querySelector("section.panel.active")||{dataset:{}}).dataset.tab;
    sheet.querySelectorAll("[data-bt]").forEach(function(b){ b.classList.toggle("active",b.getAttribute("data-bt")===act); });
    sheet.hidden=false; syncUi(); applyTheme();
    var mb=el("bbMore"); if(mb) mb.classList.add("active");
  }
  function closeSheet(){ if(sheet&&!sheet.hidden){ sheet.hidden=true; markBar(); } }
  function markBar(id){
    id=id||(document.querySelector("section.panel.active")||{dataset:{}}).dataset.tab;
    var inBar=BB.some(function(b){ return b[0]===id; });
    document.querySelectorAll("#bbar [data-bb]").forEach(function(b){ var t=b.getAttribute("data-bb"); b.classList.toggle("active",t===id||(t==="more"&&!inBar)); });
  }
  document.addEventListener("tab:shown",function(e){
    markBar(e.detail);
    if(e.detail==="wallet") renderWallet();
    if(e.detail==="dining"&&window.__dineRender) window.__dineRender();
    if(e.detail==="shopping"&&window.__shopRender) window.__shopRender();
  });

  /* ---------- fold Currency into Budget ---------- */
  function foldCurrency(){
    var fx=document.querySelector('section.panel[data-tab="fx"]'), bud=document.querySelector('section.panel[data-tab="budget"]');
    if(!fx||!bud||el("fxFold")||!CFG.currencies.length) return;
    var d=document.createElement("details"); d.className="fx-fold"; d.id="fxFold";
    d.innerHTML='<summary>💱 Currency converter &amp; live rates <small>'+CFG.currencies.map(function(x){ return x.code; }).join(" · ")+' ⇄ '+CFG.homeCurrency+'</small></summary><div class="fx-in"></div>';
    var inner=d.querySelector(".fx-in");
    [].slice.call(fx.children).forEach(function(c){ if(c.matches("h2.sec")) return; inner.appendChild(c); });
    var anchor=el("bFx"); if(anchor&&anchor.parentNode===bud) anchor.parentNode.insertBefore(d,anchor.nextSibling); else bud.appendChild(d);
    fx.remove();
  }

  /* ---------- init ---------- */
  function init(){
    applyTheme();
    foldCurrency();
    buildChrome(); applyTheme(); markBar(); syncUi();
    wireWallet();
    allFiles().then(function(files){ walletMeta={m:bySlot(files),S:slots()}; decorate(); });
    var obsT=null, mo=new MutationObserver(function(){ clearTimeout(obsT); obsT=setTimeout(decorate,80); });
    ["itin","todayRoot"].forEach(function(id){ var n=el(id); if(n) mo.observe(n,{childList:true,subtree:true}); });
    if(document.querySelector('section.panel.active[data-tab="wallet"]')) renderWallet();
    pull();
    setInterval(function(){ if(!document.hidden) pull(); },90000);
    document.addEventListener("visibilitychange",function(){ if(!document.hidden) pull(); });
    window.addEventListener("online",function(){ pull(); });
    window.__r4={pull:pull,push:function(){ push(0); },search:openSearch,wallet:renderWallet,merge3:merge3};
  }
  if(window.__booted) init(); else document.addEventListener("app:booted",init);
})();

</script>
<script>
${GAMES_JS}
</script>
<script>
${CALM_JS}
</script>
</body>
</html>`;
}


return applyTheme(buildHtml());
}
/* Shared with the Word-doc builder. */
function applyChoices(d) {
  const ch = d.choices || {}, touched = new Set();
  const parseT = t => { const m = String(t || "").match(/(\d{1,2}):(\d{2})\s*([ap])/i); if (!m) return -1; let h = parseInt(m[1], 10) % 12; if (/p/i.test(m[3])) h += 12; return h * 60 + parseInt(m[2], 10); };
  (d.suggestions || []).forEach(s => {
    if (s.apply === false) return;
    const optId = ch[s.id]; if (!optId || optId === "skip" || optId === "none") return;
    const opt = (s.options || []).find(o => o.id === optId); if (!opt) return;
    const day = (d.days || []).find(x => x.date === s.date); if (!day) return;
    const prefix = s.kind === "museum" ? "" : (/lunch/i.test(s.slot) ? "Lunch: " : (/dinner/i.test(s.slot) ? "Dinner: " : ""));
    const text = prefix + opt.label + (opt.desc ? " — " + opt.desc : ""), status = s.commitStatus || "book";
    const existing = day.items.find(i => i.time === s.time);
    if (existing) { existing.text = text; existing.status = status; } else { day.items.push({ time: s.time, text: text, status: status }); touched.add(day); }
  });
  touched.forEach(day => day.items.sort((a, b) => parseT(a.time) - parseT(b.time)));
  return d;
}
const STATUS_LABEL = { booked: "Booked", to_book: "To book", walk_up: "Walk-in", later: "Later", optional: "Optional", open: "Open", payday: "Pay on day", upgrade: "Backup booked", dropped: "Dropped" };
return { render: render, applyChoices: applyChoices, STATUS_LABEL: STATUS_LABEL };
});
