/* Trip Studio — core: storage (local or GitHub), routing, home, new-trip wizard, preview, save/publish. */
(function () {
"use strict";
const S = window.STUDIO = { store: null, site: {}, ref: null, trip: null, sections: {} };
const TRIP_FILES = ["trip.config.json", "trip-data.json", "lang-data.json", "games-data.json", "trip-outline.json", "gate.json"];
const $ = (q, el) => (el || document).querySelector(q);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clone = o => JSON.parse(JSON.stringify(o));
S.$ = $; S.esc = esc; S.clone = clone;

let toastT = null;
S.toast = function (msg, bad) { const t = $("#toast"); t.textContent = msg; t.className = "toast show" + (bad ? " bad" : ""); clearTimeout(toastT); toastT = setTimeout(() => { t.className = "toast"; }, bad ? 6000 : 3200); };
async function getJSON(url) { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(url + " → " + r.status); return r.json(); }
async function getText(url) { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(url + " → " + r.status); return r.text(); }
S.getJSON = getJSON;
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(String(s || "").replace(/\s/g, ""))));
const jsonText = (name, v) => JSON.stringify(v, null, name === "lang-data.json" ? 1 : 2) + "\n";

/* ---------------- storage backends ---------------- */
class LocalStore {
  constructor() { this.kind = "local"; }
  label() { return "💻 Local — saving to this computer"; }
  canWrite() { return true; }
  async list() { return getJSON("api/trips"); }
  async load(slug) { return (await getJSON("api/trip/" + slug)).files; }
  async save(slug, files, opts) {
    const r = await fetch("api/trip/" + slug, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files, create: !!(opts && opts.create) }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || ("Save failed (" + r.status + ")"));
    return { ok: j.ok !== false, log: j.log || "", note: j.ok === false ? "Saved, but the build failed:\n" + j.log : "Saved and rebuilt." };
  }
  async savePack(code, pack) { const r = await fetch("api/pack/" + code, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pack }) }); if (!r.ok) throw new Error("Couldn't save the language pack"); }
  siteUrl(slug) { return slug + "/"; }
}
class GitHubStore {
  constructor(site) { this.kind = "github"; this.owner = site.owner; this.repo = site.repo; this.branch = site.branch || "main"; }
  label() { return this.canWrite() ? "☁ GitHub — " + this.owner + "/" + this.repo : "👀 Read-only — connect GitHub in Settings to save"; }
  token() { try { return localStorage.getItem("studio_gh_token") || ""; } catch (e) { return ""; } }
  canWrite() { return !!this.token(); }
  async api(p, opt) {
    opt = opt || {};
    const r = await fetch("https://api.github.com/repos/" + this.owner + "/" + this.repo + p, { method: opt.method || "GET", cache: "no-store",
      headers: Object.assign({ Accept: "application/vnd.github+json" }, this.token() ? { Authorization: "Bearer " + this.token() } : {}, opt.body ? { "Content-Type": "application/json" } : {}),
      body: opt.body ? JSON.stringify(opt.body) : undefined });
    if (opt.allow404 && r.status === 404) return null;
    if (!r.ok) { let m = ""; try { m = (await r.json()).message; } catch (e) {} throw new Error("GitHub " + r.status + (m ? ": " + m : "")); }
    return r.status === 204 ? null : r.json();
  }
  async list() {
    let t = []; try { t = await getJSON("trips.json?t=" + Date.now()); } catch (e) {}
    try {
      const dir = await this.api("/contents/trips?ref=" + this.branch, { allow404: true }) || [];
      dir.filter(x => x.type === "dir").forEach(x => { if (!t.some(y => y.slug === x.name)) t.push({ slug: x.name, title: x.name, pending: true }); });
      t = t.filter(x => x.pending || dir.some(d => d.name === x.slug));
    } catch (e) {}
    return t;
  }
  async load(slug) {
    const dir = await this.api("/contents/trips/" + slug + "?ref=" + this.branch);
    const files = {};
    this.shas = this.shas || {}; const td = dir.find(x => x.name === "trip-data.json"); this.shas[slug] = td && td.sha;
    for (const f of dir.filter(x => x.type === "file")) {
      if (TRIP_FILES.indexOf(f.name) < 0 && f.name !== "lang-data.js") continue;
      const blob = await this.api("/git/blobs/" + f.sha), txt = b64d(blob.content);
      if (f.name === "lang-data.js") { if (!files["lang-data.json"]) { const m = { exports: {} }; new Function("module", "exports", txt)(m, m.exports); files["lang-data.json"] = m.exports; } }
      else files[f.name] = JSON.parse(txt);
    }
    return files;
  }
  /* One commit with many files: changes = { "path/in/repo": text | null (delete) } */
  async commit(changes, message) {
    const ref = await this.api("/git/ref/heads/" + this.branch);
    const base = await this.api("/git/commits/" + ref.object.sha);
    const tree = Object.keys(changes).map(p => changes[p] === null ? { path: p, mode: "100644", type: "blob", sha: null } : { path: p, mode: "100644", type: "blob", content: changes[p] });
    const t = await this.api("/git/trees", { method: "POST", body: { base_tree: base.tree.sha, tree } });
    const c = await this.api("/git/commits", { method: "POST", body: { message, tree: t.sha, parents: [ref.object.sha] } });
    await this.api("/git/refs/heads/" + this.branch, { method: "PATCH", body: { sha: c.sha } });
    return c.sha;
  }
  async save(slug, files, opts) {
    if (!this.canWrite()) throw new Error("Connect GitHub in Settings first (read-only right now).");
    const now = await this.api("/contents/trips/" + slug + "/trip-data.json?ref=" + this.branch, { allow404: true });
    if (opts && opts.create && now) throw new Error("A trip called '" + slug + "' already exists.");
    if (!(opts && opts.create) && now && this.shas && this.shas[slug] && now.sha !== this.shas[slug] &&
      !confirm("This trip was changed on GitHub since you opened it (for example budget or packing saves from a phone). Save anyway and overwrite those changes? Cancel = keep them (reload the trip first).")) throw new Error("Not saved — reload the trip to pick up the latest changes.");
    const ch = {};
    Object.keys(files).forEach(f => { if (TRIP_FILES.indexOf(f) >= 0) ch["trips/" + slug + "/" + f] = files[f] === null ? null : jsonText(f, files[f]); });
    /* Build the trip app right here and publish it in the same commit (GitHub Pages serves it as-is). */
    const built = await S.buildApp(slug, files);
    Object.keys(built).forEach(p => { ch[p] = built[p]; });
    let list = []; try { list = await getJSON("trips.json?t=" + Date.now()); } catch (e) {}
    list = list.filter(t => t.slug !== slug).concat([S.tripSummary(slug, files)]).sort((a, b) => a.slug.localeCompare(b.slug));
    ch["trips.json"] = JSON.stringify(list, null, 1) + "\n";
    if (files["lang-data.json"]) { const js = await this.api("/contents/trips/" + slug + "/lang-data.js?ref=" + this.branch, { allow404: true }); if (js) ch["trips/" + slug + "/lang-data.js"] = null; }
    await this.commit(ch, (opts && opts.message) || ("Trip Studio: update " + slug));
    const after = await this.api("/contents/trips/" + slug + "/trip-data.json?ref=" + this.branch, { allow404: true });
    this.shas = this.shas || {}; this.shas[slug] = after && after.sha;
    return { ok: true, note: "Saved to GitHub — the app updates in about a minute." };
  }
  async savePack(code, pack) {
    const codes = Array.from(new Set(Object.keys((S.ref && S.ref.packs) || {}).concat([code]))).sort();
    await this.commit({ ["engine/phrase-packs/" + code + ".json"]: JSON.stringify(pack, null, 1) + "\n", "engine/phrase-packs/index.json": JSON.stringify(codes) + "\n" }, "Trip Studio: language pack " + code);
  }
  siteUrl(slug) { return slug + "/"; }
}

/* ---------------- reference data (countries, packs, engine assets) ---------------- */
S.loadRef = async function () {
  if (S.ref) return S.ref;
  const [countries, cityLang, core, gamesDefaults, codes, gamesCss, gamesJs, calmCss, calmJs] = await Promise.all([
    getJSON("engine/countries.json"), getJSON("engine/city-lang.json"), getJSON("engine/phrase-packs/_core.json"), getJSON("engine/games-defaults.json"),
    getJSON("engine/phrase-packs/index.json"), getText("engine/games.css"), getText("engine/games-client.js"), getText("engine/calm.css"), getText("engine/calm-client.js")]);
  const swTemplate = await getText("engine/sw-template.js");
  const packs = {};
  await Promise.all(codes.map(async c => { try { packs[c] = await getJSON("engine/phrase-packs/" + c + ".json"); } catch (e) {} }));
  S.ref = { countries, cityLang, core, gamesDefaults, packs, swTemplate, assets: { gamesCss, gamesJs, calmCss, calmJs } };
  return S.ref;
};
S.countryList = function () { const C = S.ref.countries; return Object.keys(C).map(k => ({ code: k, name: C[k].name, flag: TripScaffold.flagOf(k) })).sort((a, b) => a.name.localeCompare(b.name)); };
S.currencyList = function () {
  let codes = []; try { codes = Intl.supportedValuesOf("currency"); } catch (e) {}
  if (!codes.length) codes = Array.from(new Set(Object.values(S.ref.countries).map(c => c.cur))).sort();
  return codes.map(c => ({ code: c, name: TripConfig.curInfo(c)[1] }));
};
S.langName = function (code) { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code; } catch (e) { return code; } };

/* ---------------- current trip ---------------- */
S.T = () => S.trip.files["trip-data.json"];
S.C = () => S.trip.files["trip.config.json"];
S.dirty = function (on) {
  if (!S.trip) return; if (on !== false) S.trip.dirty = true; else S.trip.dirty = false;
  const d = $("#dirty"); if (d) { d.textContent = S.trip.dirty ? "● Unsaved changes" : "✓ Saved"; d.className = "dirty" + (S.trip.dirty ? "" : " clean"); }
  if (S.trip.dirty) { try { localStorage.setItem("studio_draft_" + S.trip.slug, JSON.stringify(S.trip.files)); } catch (e) {} }
};
S.people = function () {
  const c = S.C() || {}, ppl = (c.people || c.travelers || []).map(p => ({ id: p.id || TripScaffold.slugify(p.name).replace(/-/g, ""), name: p.name, group: p.group || "" }));
  const groups = (c.groups || []).map(g => typeof g === "string" ? { id: TripScaffold.slugify(g).replace(/-/g, ""), name: g } : { id: g.id, name: g.name || g.id });
  return { people: ppl, groups };
};

/* Render the real trip app in the browser (same renderer Node uses).
   Preview: unsaved edits, no sync, separate storage. Publish: synced to trips/<slug>/ in this site's repo. */
const ASSET_BASE = "../engine/assets/";
function tripCfg(slug, f, publish) {
  const data = f["trip-data.json"];
  const CFG = TripConfig.normalize(f["trip.config.json"] || {}, data, f["lang-data.json"] || null, f["games-data.json"] || {});
  if (publish && S.site.owner && S.site.repo) {
    const dir = "trips/" + slug;
    CFG.github = { owner: S.site.owner, repo: S.site.repo, branch: S.site.branch || "main", dir, path: dir + "/trip-data.json", state: dir + "/shared-state.json" };
    CFG.siteUrl = "https://" + S.site.owner.toLowerCase() + ".github.io/" + S.site.repo + "/" + slug + "/";
    CFG.hideTabs = (CFG.hideTabs || []).filter(t => t !== "edit");
    CFG.docx = false;
  } else if (!publish) { CFG.github = null; CFG.storagePrefix = "pv_" + CFG.storagePrefix; CFG.hideTabs = (CFG.hideTabs || []).concat(["edit"]); }
  return CFG;
}
S.renderTripHtml = async function (slug, files, publish) {
  const ref = await S.loadRef(), f = files || S.trip.files, data = f["trip-data.json"], sl = slug || S.trip.slug;
  const CFG = tripCfg(sl, f, publish);
  const GAMES_DATA = TripGames.compose(ref.gamesDefaults, clone(data), CFG.__lang, CFG);
  return { CFG, html: TripRender.render({ rawText: jsonText("trip-data.json", data), CFG, LANG: CFG.__lang, GAMES_DATA, assets: ref.assets, gate: publish ? (f["gate.json"] || null) : null, tripName: sl, shade: TripConfig.shade, assetBase: ASSET_BASE }) };
};
/* Everything under <slug>/ that GitHub Pages serves for one trip. */
S.buildApp = async function (slug, files) {
  const ref = await S.loadRef(), r = await S.renderTripHtml(slug, files, true), CFG = r.CFG;
  const version = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
  const sw = ref.swTemplate.replace("__VERSION__", version).split("__CP__").join(CFG.storagePrefix.replace(/_+$/, "")).split("__AB__").join(ASSET_BASE);
  const manifest = { name: CFG.fullName, short_name: CFG.appName, start_url: "./", scope: "./", display: "standalone", background_color: CFG.theme.background, theme_color: CFG.theme.accent,
    icons: [{ src: ASSET_BASE + "icon-192.png", sizes: "192x192", type: "image/png" }, { src: ASSET_BASE + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }] };
  const out = {};
  out[slug + "/index.html"] = r.html;
  out[slug + "/sw.js"] = sw;
  out[slug + "/manifest.webmanifest"] = JSON.stringify(manifest, null, 2);
  out[slug + "/trip-data.json"] = jsonText("trip-data.json", files["trip-data.json"]);
  return out;
};
S.tripSummary = function (slug, f) {
  const d = f["trip-data.json"], m = d.meta || {}, c = f["trip.config.json"] || {}, ppl = c.people || c.travelers || [];
  return { slug, title: m.title || slug, subtitle: m.subtitle || "", start: m.startDate || "", end: m.endDate || "", nights: m.nights || 0, people: ppl.map(p => p.name), groups: (c.groups || []).map(g => g.name || g), accent: (c.theme && c.theme.accent) || "#b11f4b", built: true };
};
S.preview = async function (asof) {
  let html;
  try { html = (await S.renderTripHtml()).html; } catch (e) { S.toast("Preview failed: " + e.message, true); console.error(e); return; }
  const old = $(".pv"); if (old) old.remove();
  const d = S.T().meta || {};
  const pv = document.createElement("div"); pv.className = "pv";
  pv.innerHTML = '<div class="pv-bar"><b>Preview</b><span class="sub">unsaved edits included · pretend date</span><input type="date" id="pvDate" value="' + esc(asof || d.startDate || "") + '">' +
    '<button class="btn sm" id="pvPhone">📱 Phone</button><button class="btn sm" id="pvRe">↻ Refresh</button><span style="flex:1"></span><button class="btn sm pri" id="pvX">✕ Close</button></div><div class="pv-frame"><iframe id="pvF" title="Trip preview"></iframe></div>';
  document.body.appendChild(pv);
  const load = h => { const fr = $("#pvF"), dt = $("#pvDate").value; fr.srcdoc = h.replace("<head>", "<head><base target=\"_blank\"><script>try{history.replaceState(null,'','?asof=" + dt + "T10:00');}catch(e){}<\/script>"); };
  load(html);
  $("#pvX").onclick = () => pv.remove();
  $("#pvPhone").onclick = () => pv.classList.toggle("phone");
  $("#pvRe").onclick = async () => { html = (await S.renderTripHtml()).html; load(html); };
  $("#pvDate").onchange = () => load(html);
};

S.save = async function () {
  if (!S.trip) return;
  const btn = $("#saveBtn"); if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }
  try {
    S.T().meta = S.T().meta || {}; S.T().meta.lastUpdated = new Date().toISOString().slice(0, 10);
    const c = S.C() || {};
    (c.people || []).concat(c.groups || []).forEach(x => { if (x && typeof x === "object") delete x._auto; });
    if (c.people) { c.people = c.people.filter(p => p.name); c.people.forEach(p => { if (p.group && !(c.groups || []).some(g => g.id === p.group)) delete p.group; }); }
    if (c.groups) c.groups = c.groups.filter(g => g.name && g.id);
    const r = await S.store.save(S.trip.slug, S.trip.files, { message: "Trip Studio: update " + S.trip.slug });
    S.dirty(false); try { localStorage.removeItem("studio_draft_" + S.trip.slug); } catch (e) {}
    S.toast(r.ok ? "✓ " + r.note : r.note, !r.ok);
    if (!r.ok) console.warn(r.log);
  } catch (e) { S.toast(e.message, true); }
  if (btn) { btn.disabled = false; btn.textContent = "💾 Save & publish"; }
};

/* ---------------- views ---------------- */
async function viewHome() {
  const app = $("#app");
  app.innerHTML = '<div class="row"><h1 style="margin-right:auto">Your trips</h1><a class="btn pri" href="#/new">＋ New trip</a></div><div id="tripList" class="grid"><div class="loading">Loading trips…</div></div>';
  let trips = [];
  try { trips = await S.store.list(); } catch (e) { $("#tripList").innerHTML = '<div class="errbox">' + esc(e.message) + '</div>'; return; }
  trips.sort((a, b) => String(b.start || "").localeCompare(String(a.start || "")));
  const today = new Date().toISOString().slice(0, 10);
  $("#tripList").innerHTML = trips.length ? trips.map(t => {
    const when = t.start ? (t.end < today ? "past" : t.start <= today ? "now" : "upcoming") : "";
    return '<div class="card trip-card" style="border-top-color:' + esc(t.accent || "#b11f4b") + '"><div class="row"><span class="flags">✈️</span><span style="flex:1"></span>' +
      (t.pending ? '<span class="pill warn">building…</span>' : when === "now" ? '<span class="pill ok">on the trip</span>' : when === "upcoming" ? '<span class="pill">upcoming</span>' : when ? '<span class="pill">past</span>' : '') + '</div>' +
      '<div class="t">' + esc(t.title) + '</div><div class="sub">' + esc(t.subtitle || "") + '</div>' +
      '<div class="sub">' + (t.start ? esc(t.start) + ' → ' + esc(t.end) + ' · ' + (t.nights || "?") + ' nights' : '') + (t.people && t.people.length ? ' · 👥 ' + t.people.length + ' traveler' + (t.people.length > 1 ? 's' : '') : '') + (t.groups && t.groups.length ? ' in ' + t.groups.length + ' groups' : '') + '</div>' +
      '<div class="acts"><a class="btn sm pri" href="#/t/' + esc(t.slug) + '/overview">✏️ Edit</a>' + (t.built === false || t.pending ? '' : '<a class="btn sm" target="_blank" href="' + esc(S.store.siteUrl(t.slug)) + '">🌐 Open app</a>') +
      '<a class="btn sm" href="#/new?from=' + esc(t.slug) + '">⧉ Copy as new trip</a></div></div>';
  }).join("") : '<div class="empty">No trips yet. <a href="#/new">Create your first one →</a></div>';
}

function wizPerson(p) { p = p || {}; return '<div class="person"><label class="f">Name<input data-k="name" value="' + esc(p.name || "") + '" placeholder="e.g. Alex"></label><label class="f">Group / family (optional)<input data-k="group" list="grpList" value="' + esc(p.group || "") + '" placeholder="e.g. Rivera family"></label><label class="f">Diet / allergy (optional)<input data-k="diet" list="dietList" value="' + esc(p.diet || "") + '" placeholder="e.g. vegetarian"></label><button class="btn sm ghost" data-del title="Remove">✕</button></div>'; }
function wizStop(s) { s = s || {}; return '<div class="stop"><label class="f">City<input data-k="city" value="' + esc(s.city || "") + '" placeholder="e.g. Kyoto"></label><label class="f">Country<input data-k="country" list="ctyList" value="' + esc(s.country || "") + '" placeholder="Start typing…"></label><label class="f">Nights<input data-k="nights" type="number" min="1" value="' + esc(s.nights || 2) + '"></label><label class="f">Arrive by<select data-k="by">' + ["train", "flight", "car", "bus", "ferry"].map(x => '<option' + (x === (s.by || "train") ? " selected" : "") + '>' + x + '</option>').join("") + '</select></label><button class="btn sm ghost" data-del title="Remove">✕</button></div>'; }

async function viewNew(q) {
  const app = $("#app");
  app.innerHTML = '<div class="loading">Loading countries and languages…</div>';
  await S.loadRef();
  let base = null;
  if (q.from) { try { base = await S.store.load(q.from); } catch (e) { S.toast("Couldn't load " + q.from + ": " + e.message, true); } }
  const bo = base && base["trip-outline.json"], bc = base && base["trip.config.json"];
  const people = bo && bo.people ? bo.people : bc ? (bc.people || bc.travelers || []).map(p => ({ name: p.name, group: ((bc.groups || []).find(g => g.id === p.group) || {}).name || "", diet: p.diet || "" })) : [{ name: "" }, { name: "" }];
  const stops = bo && bo.route ? bo.route : base ? (base["trip-data.json"].segments || []).map(s => ({ city: s.city, country: s.country, nights: s.nights })) : [{}, {}];
  const C = S.countryList(), curs = S.currencyList();
  app.innerHTML = '<div class="wiz"><h1>' + (base ? "Copy " + esc(q.from) + " as a new trip" : "New trip") + '</h1>' +
    '<p class="hint">Fill in the basics — the day-by-day plan, hotel and transport placeholders, budget lines, packing list, emergency numbers, phrasebook and games are generated for you. Everything stays editable afterwards.' + (base ? ' Copying keeps people and route; bookings start fresh.' : '') + '</p>' +
    '<div class="card"><div class="form"><label class="f">Trip name<input id="wName" value="' + esc(base ? (base["trip-data.json"].meta.title + " (copy)") : "") + '" placeholder="e.g. Japan 2027"></label>' +
    '<label class="f">Leave home on<input id="wStart" type="date"></label><label class="f">Home airport / city<input id="wHome" value="' + esc((bo && bo.homeAirport) || "") + '" placeholder="e.g. PHL"></label>' +
    '<label class="f">Home currency<select id="wCur">' + curs.map(c => '<option value="' + c.code + '"' + (c.code === ((bc && bc.homeCurrency) || "USD") ? " selected" : "") + '>' + c.code + ' — ' + esc(c.name) + '</option>').join("") + '</select></label>' +
    '<label class="chk"><input type="checkbox" id="wOver"' + (bo && bo.overnightFlight === false ? "" : " checked") + '> Overnight flight (arrive the next day)</label>' +
    '<label class="f">App color<input type="color" class="swatch" id="wColor" value="' + esc((bc && bc.theme && bc.theme.accent) || "#0f766e") + '"></label></div></div>' +
    '<h2>👥 Who’s going</h2><p class="hint">Any number of people. Put families/couples in the same group to get group packing, room lists, team games and “who owes whom” by group.</p><div class="card ppl" id="wPpl">' + people.map(wizPerson).join("") + '<button class="btn sm le-add" id="wAddP">＋ Add person</button></div>' +
    '<h2>🗺 Route</h2><p class="hint">In order. Country accepts names or 2-letter codes (220 countries). Currency, language, plugs and emergency numbers are filled in from it.</p><div class="card stops" id="wStops">' + stops.map(wizStop).join("") + '<button class="btn sm le-add" id="wAddS">＋ Add stop</button></div>' +
    '<div id="wSum" class="summary" style="margin-top:14px"></div><div id="wMsg" style="margin-top:10px"></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn pri" id="wGo">✨ Create trip</button><a class="btn" href="#/">Cancel</a></div></div>' +
    '<datalist id="ctyList">' + C.map(c => '<option value="' + esc(c.name) + '">' + c.flag + '</option>').join("") + '</datalist>' +
    '<datalist id="dietList"><option>pescatarian</option><option>vegetarian</option><option>vegan</option><option>gluten-free</option><option>nut allergy</option><option>shellfish allergy</option><option>no pork</option><option>halal</option><option>kosher</option><option>lactose intolerant</option></datalist><datalist id="grpList"></datalist>';
  const wiz = $(".wiz");
  const outline = () => ({
    name: $("#wName").value.trim(), start: $("#wStart").value, overnightFlight: $("#wOver").checked, homeAirport: $("#wHome").value.trim() || "Home", homeCurrency: $("#wCur").value,
    people: Array.from(wiz.querySelectorAll(".person")).map(r => ({ name: r.querySelector('[data-k=name]').value.trim(), group: r.querySelector('[data-k=group]').value.trim(), diet: r.querySelector('[data-k=diet]').value.trim() })).filter(p => p.name).map(p => { const o = { name: p.name }; if (p.group) o.group = p.group; if (p.diet) o.diet = p.diet; return o; }),
    route: Array.from(wiz.querySelectorAll(".stop")).map(r => ({ city: r.querySelector('[data-k=city]').value.trim(), country: r.querySelector('[data-k=country]').value.trim(), nights: +r.querySelector('[data-k=nights]').value || 1, by: r.querySelector('[data-k=by]').value })).filter(s => s.city),
    theme: { accent: $("#wColor").value }
  });
  const summarize = () => {
    const o = outline(), groups = Array.from(new Set(o.people.map(p => p.group).filter(Boolean)));
    $("#grpList").innerHTML = groups.map(g => '<option value="' + esc(g) + '">').join("");
    const n = o.route.reduce((a, s) => a + s.nights, 0);
    let end = "";
    if (o.start && n) end = TripScaffold.addDays(o.start, n + (o.overnightFlight ? 1 : 0));
    const unknown = o.route.filter(s => s.country && !TripScaffold.findCountry(S.ref.countries, s.country)).map(s => s.country);
    const langs = Array.from(new Set(o.route.map(s => { const c = TripScaffold.findCountry(S.ref.countries, s.country); return (S.ref.cityLang[s.city]) || (c && c.langs && c.langs[0]); }).filter(Boolean)));
    $("#wSum").innerHTML = (o.route.length ? '<b>' + o.route.length + ' stops · ' + n + ' nights</b>' + (end ? ' · home on <b>' + end + '</b>' : '') : 'Add stops to see the summary.') +
      (o.people.length ? ' · 👥 ' + o.people.length + ' people' + (groups.length ? ' in ' + groups.length + ' groups' : '') : '') +
      (langs.length ? '<br>🗣 Phrasebooks: ' + langs.map(l => S.ref.packs[l === "de" && o.route.some(s => /switzerland/i.test(s.country)) ? "ch" : l] ? '✅ ' + esc(S.langName(l)) : (l === "en" ? '' : '➕ ' + esc(S.langName(l)) + ' <span class="sub">(add it later under Languages)</span>')).filter(Boolean).join(" · ") : '') +
      (unknown.length ? '<div class="warnbox" style="margin-top:6px">Country not recognised: ' + unknown.map(esc).join(", ") + '</div>' : '');
  };
  wiz.addEventListener("input", summarize);
  wiz.addEventListener("click", e => {
    if (e.target.closest("[data-del]")) { e.target.closest(".person,.stop").remove(); summarize(); }
    if (e.target.id === "wAddP") $("#wAddP").insertAdjacentHTML("beforebegin", wizPerson());
    if (e.target.id === "wAddS") $("#wAddS").insertAdjacentHTML("beforebegin", wizStop());
  });
  summarize();
  $("#wGo").onclick = async () => {
    const o = outline(); if (bo && bo.github) o.github = bo.github;
    let r;
    try { r = TripScaffold.makeTrip(o, S.ref); } catch (e) { $("#wMsg").innerHTML = '<div class="errbox">' + esc(e.message) + '</div>'; return; }
    if (base && base["games-data.json"]) r.files["games-data.json"] = base["games-data.json"];
    $("#wGo").disabled = true; $("#wGo").textContent = "Creating…";
    try {
      const res = await S.store.save(r.slug, r.files, { create: true, message: "Trip Studio: new trip " + r.slug });
      S.toast("✓ Created " + o.name + (res.ok ? "" : " (build needs attention)"));
      location.hash = "#/t/" + r.slug + "/overview";
    } catch (e) { $("#wMsg").innerHTML = '<div class="errbox">' + esc(e.message) + '</div>'; $("#wGo").disabled = false; $("#wGo").textContent = "✨ Create trip"; }
    if (r.warnings.length) setTimeout(() => S.toast("Note: " + r.warnings.join(" · ")), 3500);
  };
}

async function viewTrip(slug, section) {
  const app = $("#app");
  if (!S.trip || S.trip.slug !== slug) {
    if (S.trip && S.trip.dirty && !confirm("You have unsaved changes in " + S.trip.slug + ". Leave without saving?")) { location.hash = "#/t/" + S.trip.slug + "/overview"; return; }
    app.innerHTML = '<div class="loading">Loading ' + esc(slug) + '…</div>';
    await S.loadRef();
    let files;
    try { files = await S.store.load(slug); } catch (e) { app.innerHTML = '<div class="errbox">Couldn’t load ' + esc(slug) + ': ' + esc(e.message) + '</div>'; return; }
    if (!files["trip.config.json"]) files["trip.config.json"] = { appName: files["trip-data.json"].meta.title };
    S.trip = { slug, files, dirty: false };
    let draft = null; try { draft = JSON.parse(localStorage.getItem("studio_draft_" + slug) || "null"); } catch (e) {}
    if (draft && confirm("You have unsaved edits for this trip from an earlier session. Restore them?")) { S.trip.files = draft; S.trip.dirty = true; }
    else { try { localStorage.removeItem("studio_draft_" + slug); } catch (e) {} }
  }
  const secs = S.sectionList();
  if (!S.sections[section]) section = "overview";
  app.innerHTML = '<div class="edbar"><span class="title">' + esc(S.T().meta.title) + '</span><span id="dirty" class="dirty clean">✓ Saved</span>' +
    '<button class="btn" id="pvBtn">👁 Preview</button>' + '<a class="btn" target="_blank" href="' + esc(S.store.siteUrl(slug)) + '">🌐 Live app</a>' +
    '<button class="btn pri" id="saveBtn"' + (S.store.canWrite() ? '' : ' disabled title="Connect GitHub in Settings"') + '>💾 Save & publish</button></div>' +
    '<div class="ed"><nav class="side">' + secs.map(s => s === "-" ? '<div class="sep"></div>' : '<a href="#/t/' + esc(slug) + '/' + s[0] + '"' + (s[0] === section ? ' class="on"' : '') + '>' + s[1] + '</a>').join("") + '</nav><div id="sec"></div></div>';
  S.dirty(S.trip.dirty);
  $("#pvBtn").onclick = () => S.preview();
  $("#saveBtn").onclick = () => S.save();
  try { await S.sections[section]($("#sec")); } catch (e) { $("#sec").innerHTML = '<div class="errbox">' + esc(e.stack || e.message) + '</div>'; console.error(e); }
}

async function viewSettings() {
  const st = S.store, local = st.kind === "local";
  $("#app").innerHTML = '<h1>Settings</h1><div class="card" style="max-width:820px">' + (local ?
    '<p>Running <b>locally</b> (<code class="k">node trip.js studio</code>): trips are read from and saved to the <code class="k">trips/</code> folder on this computer, and each save rebuilds that trip’s app.</p><p class="hint">To publish, push this folder to your GitHub repo — the included GitHub Action builds and publishes every trip. When you open Trip Studio on the published website, it saves straight to GitHub instead.</p>' :
    '<h2 style="margin-top:0">GitHub connection</h2><p>Site repo: <b>' + esc(st.owner + "/" + st.repo) + '</b> · branch <b>' + esc(st.branch) + '</b></p>' +
    '<p class="hint">To save from this browser, paste a GitHub <b>fine-grained token</b>: GitHub → Settings → Developer settings → Fine-grained tokens → Generate. Repository access: <b>only ' + esc(st.repo) + '</b>. Permissions: <b>Contents → Read and write</b>. It is stored only in this browser.</p>' +
    '<div class="row"><input type="password" id="tok" style="flex:1;min-width:260px" placeholder="github_pat_…" value="' + (st.token() ? "••••••••" : "") + '"><button class="btn pri" id="tokSave">Save token</button><button class="btn" id="tokTest">Test</button><button class="btn danger" id="tokDel">Forget</button></div><div id="tokMsg" style="margin-top:10px"></div>') +
    '</div>';
  if (local) return;
  $("#tokSave").onclick = () => { const v = $("#tok").value.trim(); if (!v || /^•+$/.test(v)) return; localStorage.setItem("studio_gh_token", v); S.toast("Token saved in this browser"); setMode(); };
  $("#tokDel").onclick = () => { localStorage.removeItem("studio_gh_token"); $("#tok").value = ""; S.toast("Token removed"); setMode(); };
  $("#tokTest").onclick = async () => { try { const r = await st.api(""); $("#tokMsg").innerHTML = '<div class="okbox">✓ Connected to ' + esc(r.full_name) + (r.permissions && r.permissions.push ? ' with write access.' : ' — read-only (the token can’t write).') + '</div>'; } catch (e) { $("#tokMsg").innerHTML = '<div class="errbox">' + esc(e.message) + '</div>'; } };
}

function setMode() { const m = $("#mode"); m.textContent = S.store.label(); m.className = "mode" + (S.store.canWrite() ? "" : " warn"); }

async function route() {
  const h = location.hash.replace(/^#\/?/, ""), [p, qs] = h.split("?"), parts = p.split("/").filter(Boolean), q = {};
  (qs || "").split("&").forEach(kv => { if (kv) { const [k, v] = kv.split("="); q[k] = decodeURIComponent(v || ""); } });
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.getAttribute("data-nav") === (parts[0] || "home") || (parts[0] === "t" && a.getAttribute("data-nav") === "home")));
  const old = $(".pv"); if (old) old.remove();
  if (parts[0] !== "t" && S.trip && S.trip.dirty && !confirm("You have unsaved changes in " + S.trip.slug + ". Leave without saving?")) { history.back(); return; }
  if (parts[0] !== "t" && S.trip && !S.trip.dirty) S.trip = null;
  window.scrollTo(0, 0);
  if (parts[0] === "new") return viewNew(q);
  if (parts[0] === "t" && parts[1]) return viewTrip(parts[1], parts[2] || "overview");
  if (parts[0] === "languages") return S.viewLanguages ? S.viewLanguages() : null;
  if (parts[0] === "settings") return viewSettings();
  return viewHome();
}

window.addEventListener("beforeunload", e => { if (S.trip && S.trip.dirty) { e.preventDefault(); e.returnValue = ""; } });
window.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "s" && S.trip) { e.preventDefault(); S.save(); } });

async function boot() {
  try { await getJSON("api/ping"); S.store = new LocalStore(); }
  catch (e) {
    try { S.site = await getJSON("site.json"); } catch (e2) { S.site = {}; }
    if (S.site.owner && S.site.repo) S.store = new GitHubStore(S.site);
    else { $("#app").innerHTML = '<div class="errbox">Trip Studio couldn’t find its data. Run it with <code>node trip.js studio</code>, or open it from the published site.</div>'; return; }
  }
  setMode();
  window.addEventListener("hashchange", route);
  route();
}
S.route = route;
document.addEventListener("DOMContentLoaded", boot);
})();
