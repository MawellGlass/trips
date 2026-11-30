/* Trip Studio — section editors. One generic list editor drives most sections. */
(function () {
"use strict";
const S = window.STUDIO, esc = S.esc, $ = S.$;
const STATUSES = [["to_book", "To book"], ["booked", "Booked"], ["confirmed", "Confirmed"], ["book", "Book soon"], ["tentative", "Flexible"], ["optional", "Optional"], ["open", "Open"], ["payday", "Pay on the day"], ["walk_up", "Walk-in"], ["later", "Later"], ["upgrade", "Backup booked"], ["action", "Action needed"], ["closed", "Closed"], ["dropped", "Dropped"]];
const BSTAT = [["todo", "📝 Not booked yet"], ["planned", "💭 Estimate"], ["paid", "✅ Paid"], ["partial", "◐ Part paid"], ["property", "🏨 Due at hotel"], ["atmeal", "🍽 Pay at meal"], ["payday", "🎫 Pay on the day"]];
let seq = 0;

function getv(o, k) { return k.split(".").reduce((a, p) => a == null ? undefined : a[p], o); }
function setv(o, k, v) { const ps = k.split("."); let a = o; for (let i = 0; i < ps.length - 1; i++) { if (a[ps[i]] == null) a[ps[i]] = /^\d+$/.test(ps[i + 1]) ? [] : {}; a = a[ps[i]]; } if (v === undefined) delete a[ps[ps.length - 1]]; else a[ps[ps.length - 1]] = v; }
function opts(f) { const o = typeof f.opts === "function" ? f.opts() : f.opts; return (o || []).map(x => Array.isArray(x) ? x : [x, x]); }

/* who-chips: "" = everyone, "id" = one person/group, ["a","b"] = several */
function whoHtml(le, i, k, v, extra) {
  const P = S.people(), sel = v == null || v === "" || v === "both" || v === "all" ? [] : [].concat(v);
  const chip = (id, label) => '<button type="button" data-le="' + le + '" data-i="' + i + '" data-k="' + k + '" data-who="' + esc(id) + '" class="' + (sel.indexOf(id) >= 0 ? "on" : "") + '">' + esc(label) + '</button>';
  return '<div class="who"><button type="button" class="all' + (sel.length ? "" : " on") + '" data-le="' + le + '" data-i="' + i + '" data-k="' + k + '" data-who="">Everyone</button>' +
    P.groups.map(g => chip(g.id, "👥 " + g.name)).join("") + P.people.map(p => chip(p.id, p.name)).join("") + (extra || []).map(x => chip(x[0], x[1])).join("") + '</div>';
}

/* Generic list editor.  schema = { title(o,i), fields:[{k,label,type,opts,w,ph,opt}], tmpl(), subs:[{k,label,schema}] , addLabel } */
S.listEditor = function (el, arr, sc, onChange) {
  const le = "le" + (++seq);
  function field(f, o, i) {
    const v = getv(o, f.k), a = ' data-le="' + le + '" data-i="' + i + '" data-k="' + esc(f.k) + '" data-t="' + (f.type || "text") + '"';
    let inp;
    switch (f.type) {
      case "textarea": inp = '<textarea' + a + ' rows="' + (f.rows || 2) + '" placeholder="' + esc(f.ph || "") + '">' + esc(v == null ? "" : v) + '</textarea>'; break;
      case "number": inp = '<input type="number" step="any"' + a + ' value="' + esc(v == null ? "" : v) + '" placeholder="' + esc(f.ph || "") + '">'; break;
      case "date": inp = '<input type="date"' + a + ' value="' + esc(v || "") + '">'; break;
      case "bool": return '<label class="chk ' + (f.w || "") + '"><input type="checkbox"' + a + (v ? " checked" : "") + '> ' + esc(f.label) + '</label>';
      case "select": inp = '<select' + a + '>' + (f.blank !== false ? '<option value="">' + esc(f.blank || "—") + '</option>' : '') + opts(f).map(x => '<option value="' + esc(x[0]) + '"' + (String(v) === String(x[0]) ? " selected" : "") + '>' + esc(x[1]) + '</option>').join("") + '</select>'; break;
      case "who": return '<div class="f ' + (f.w || "w2") + '"><label class="f">' + esc(f.label) + '</label>' + whoHtml(le, i, f.k, v, f.extra) + '</div>';
      case "list": inp = '<input' + a + ' value="' + esc((v || []).join(", ")) + '" placeholder="' + esc(f.ph || "comma, separated") + '">'; break;
      case "lines": inp = '<textarea' + a + ' rows="' + (f.rows || 3) + '" placeholder="one per line">' + esc((v || []).join("\n")) + '</textarea>'; break;
      default: inp = '<input' + a + ' value="' + esc(v == null ? "" : v) + '" placeholder="' + esc(f.ph || "") + '">';
    }
    return '<label class="f ' + (f.w || "") + '">' + esc(f.label) + inp + '</label>';
  }
  function render() {
    el.innerHTML = arr.map((o, i) => '<div class="le-item"><div class="le-head"><span class="le-t" data-title="' + le + '-' + i + '">' + esc(sc.title ? sc.title(o, i) : "#" + (i + 1)) + '</span>' +
      '<button type="button" class="btn sm ghost" data-le="' + le + '" data-act="up" data-i="' + i + '" title="Move up">↑</button><button type="button" class="btn sm ghost" data-le="' + le + '" data-act="down" data-i="' + i + '" title="Move down">↓</button>' +
      '<button type="button" class="btn sm ghost" data-le="' + le + '" data-act="dup" data-i="' + i + '" title="Duplicate">⧉</button><button type="button" class="btn sm ghost danger" data-le="' + le + '" data-act="del" data-i="' + i + '" title="Delete">✕</button></div>' +
      '<div class="le-fields">' + sc.fields.map(f => field(f, o, i)).join("") + (sc.subs || []).map(s => '<div class="le-sub"><b>' + esc(s.label) + '</b><div data-sub="' + le + '-' + i + '-' + s.k + '"></div></div>').join("") + '</div></div>').join("") +
      '<button type="button" class="btn sm le-add" data-le="' + le + '" data-act="add">＋ ' + esc(sc.addLabel || "Add") + '</button>';
    arr.forEach((o, i) => (sc.subs || []).forEach(s => { if (!Array.isArray(o[s.k])) o[s.k] = []; S.listEditor(el.querySelector('[data-sub="' + le + '-' + i + '-' + s.k + '"]'), o[s.k], s.schema, onChange); }));
  }
  const changed = () => { S.dirty(); if (onChange) onChange(); };
  function retitle(i) { const t = el.querySelector('[data-title="' + le + '-' + i + '"]'); if (t && sc.title) t.textContent = sc.title(arr[i], i); }
  el.addEventListener("input", e => {
    const t = e.target; if (t.dataset.le !== le || !t.dataset.k) return;
    const o = arr[+t.dataset.i], f = sc.fields.find(x => x.k === t.dataset.k) || {}, ty = t.dataset.t;
    let v = t.type === "checkbox" ? t.checked : t.value;
    if (ty === "number") v = v === "" ? null : parseFloat(v);
    else if (ty === "list") v = v.split(",").map(x => x.trim()).filter(Boolean);
    else if (ty === "lines") v = v.split("\n").map(x => x.trim()).filter(Boolean);
    if ((v === "" || v === null || v === false || (Array.isArray(v) && !v.length)) && f.opt) v = undefined;
    setv(o, t.dataset.k, v); retitle(+t.dataset.i); changed();
  });
  el.addEventListener("change", e => { const t = e.target; if (t.dataset.le === le && t.tagName === "SELECT") { t.dispatchEvent(new Event("input", { bubbles: true })); } });
  el.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.dataset.le !== le) return;
    if (b.dataset.who !== undefined) {
      const i = +b.dataset.i, k = b.dataset.k, id = b.dataset.who; let cur = getv(arr[i], k); cur = cur == null || cur === "" || cur === "both" || cur === "all" ? [] : [].concat(cur);
      if (!id) cur = []; else if (cur.indexOf(id) >= 0) cur = cur.filter(x => x !== id); else cur.push(id);
      setv(arr[i], k, cur.length === 0 ? undefined : cur.length === 1 ? cur[0] : cur);
      b.parentNode.outerHTML = whoHtml(le, i, k, getv(arr[i], k), (sc.fields.find(f => f.k === k) || {}).extra); changed(); return;
    }
    const a = b.dataset.act, i = +b.dataset.i;
    if (a === "add") arr.push(sc.tmpl ? sc.tmpl(arr) : {});
    else if (a === "del") { if (!confirm("Delete “" + (sc.title ? sc.title(arr[i], i) : "this item") + "”?")) return; arr.splice(i, 1); }
    else if (a === "dup") arr.splice(i + 1, 0, S.clone(arr[i]));
    else if (a === "up" && i > 0) arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
    else if (a === "down" && i < arr.length - 1) arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
    else return;
    if (sc.afterChange) sc.afterChange(arr);
    render(); changed();
  });
  render();
  return { render };
};

/* simple one-object form */
S.objForm = function (el, obj, fields) { const wrap = [obj]; S.listEditor(el, wrap, { fields, title: () => "" }); el.querySelectorAll(".le-head,.le-add").forEach(x => x.remove()); el.querySelector(".le-item").style.border = "0"; el.querySelector(".le-item").style.padding = "0"; };

const sec = (title, hint) => '<h1>' + title + '</h1>' + (hint ? '<p class="hint">' + hint + '</p>' : '');
const T = () => S.T(), C = () => S.C();
const arrOf = (o, k) => { if (!Array.isArray(o[k])) o[k] = []; return o[k]; };
const peopleOpts = () => S.people().people.map(p => [p.id, p.name]);
const curOpts = () => { const c = C(), home = c.homeCurrency || "USD"; return [home].concat((c.currencies || []).map(x => x.code || x)).map(x => [x, x]); };
const cityOpts = () => (T().segments || []).map(s => [s.city, s.city]);

S.sectionList = () => [["overview", "🧭 Overview & settings"], ["people", "👥 People & groups"], ["route", "🗺 Route & cities"], ["days", "📅 Day by day"], "-",
  ["flights", "✈️ Flights"], ["hotels", "🏨 Stays"], ["transport", "🚆 Transport"], ["dining", "🍽 Dining"], ["tickets", "🎟 Tickets"], ["shopping", "🛍 Shopping"], ["decisions", "🤔 Decisions"], "-",
  ["budget", "💰 Budget"], ["packing", "🧳 Packing"], ["langs", "🗣 Languages"], ["games", "🎲 Games"], ["help", "🆘 Help & safety"], "-", ["advanced", "⚙️ Advanced (JSON)"]];

/* ---------------- overview ---------------- */
S.sections.overview = async function (el) {
  const t = T(), c = C(), m = t.meta = t.meta || {};
  el.innerHTML = sec("Overview & settings") + '<div class="card"><div id="ovF"></div></div>' +
    '<h2>Dates</h2><div class="card"><p>Trip runs <b>' + esc(m.startDate) + '</b> → <b>' + esc(m.endDate) + '</b> (' + esc(m.nights) + ' nights). To move the whole trip, shift every date at once:</p><div class="row"><input type="number" id="shiftN" value="7" style="width:90px"> days <button class="btn" id="shiftGo">Shift all dates</button><span class="sub">Moves days, cities, stays, transport and slot picks. Flight dates and free text are left as they are.</span></div></div>' +
    '<h2>Currencies</h2><div class="card"><div class="row"><label class="f">Home currency<select id="homeCur">' + S.currencyList().map(x => '<option value="' + x.code + '"' + (x.code === (c.homeCurrency || "USD") ? " selected" : "") + '>' + x.code + ' — ' + esc(x.name) + '</option>').join("") + '</select></label></div><h3>Currencies used on the trip</h3><div id="curL"></div></div>' +
    '<h2>App look & privacy</h2><div class="card"><div class="row"><label class="f">Accent color<input type="color" class="swatch" id="acc" value="' + esc((c.theme && c.theme.accent) || "#b11f4b") + '"></label><label class="f">Background<input type="color" class="swatch" id="bg" value="' + esc((c.theme && c.theme.background) || "#f7f4ef") + '"></label>' +
    '<label class="f">Passcode for the trip app<input type="password" id="pw" placeholder="' + (S.trip.files["gate.json"] ? "•••••• (set — type to change)" : "none") + '"></label><button class="btn" id="pwSet">Set passcode</button>' + (S.trip.files["gate.json"] ? '<button class="btn danger" id="pwDel">Remove passcode</button>' : '') + '</div>' +
    '<p class="hint">The passcode keeps casual visitors out; it is checked in the browser, so don’t put truly secret things (passport numbers, card numbers) in the trip. The in-app 🔒 Private info and 🎟 Ticket wallet stay on each phone.</p>' +
    '<h3>Tabs to hide</h3><div class="row" id="hideT"></div><label class="chk" style="margin-top:8px"><input type="checkbox" id="split"' + (c.splitCosts || (c.splitCosts == null && (c.groups || []).length > 1) ? " checked" : "") + '> Track who paid & who owes whom (Budget tab)</label></div>';
  const form = { title: m.title, subtitle: m.subtitle, travelers: m.travelers, flyIn: m.flyIn, flyOut: m.flyOut, diningProfile: m.diningProfile, reservationName: c.reservationName, aboutUs: c.aboutUs };
  S.listEditor($("#ovF"), [form], { title: () => "", fields: [
    { k: "title", label: "Trip name", w: "w2" }, { k: "subtitle", label: "Subtitle (shown under the name)", w: "w2" }, { k: "travelers", label: "Who (short label)" },
    { k: "flyIn", label: "Arrive" }, { k: "flyOut", label: "Leave" }, { k: "diningProfile", label: "Dining notes", w: "w2" },
    { k: "reservationName", label: "Name for reservations" }, { k: "aboutUs", label: "“About us” for the say-it-like-a-local prompt", w: "w2", ph: "a tourist there in May traveling with friends" }] }, () => {
    m.title = form.title; m.subtitle = form.subtitle; m.travelers = form.travelers; m.flyIn = form.flyIn; m.flyOut = form.flyOut; m.diningProfile = form.diningProfile;
    c.appName = form.title; c.fullName = form.title; if (form.reservationName) c.reservationName = form.reservationName; else delete c.reservationName; if (form.aboutUs) c.aboutUs = form.aboutUs; else delete c.aboutUs;
  });
  $("#ovF").querySelectorAll(".le-head,.le-add").forEach(x => x.remove());
  // currencies
  c.currencies = (c.currencies || []).map(x => typeof x === "string" ? { code: x } : x);
  const all = S.currencyList();
  S.listEditor($("#curL"), c.currencies, { title: o => (o.code || "?") + " — " + ((all.find(x => x.code === o.code) || {}).name || ""), addLabel: "Add currency", tmpl: () => ({ code: "EUR", where: "" }),
    fields: [{ k: "code", label: "Currency", type: "select", blank: false, opts: () => all.map(x => [x.code, x.code + " — " + x.name]) }, { k: "where", label: "Where it’s used", w: "w2" }, { k: "symbol", label: "Symbol (optional)", opt: true }] });
  $("#homeCur").onchange = e => { c.homeCurrency = e.target.value; t.budget = t.budget || {}; t.budget.baseCurrency = e.target.value; S.dirty(); };
  const theme = () => { c.theme = Object.assign({}, c.theme || {}, { accent: $("#acc").value, background: $("#bg").value }); S.dirty(); };
  $("#acc").oninput = theme; $("#bg").oninput = theme;
  $("#split").onchange = e => { c.splitCosts = e.target.checked; S.dirty(); };
  const tabs = [["shopping", "Shopping"], ["suggest", "Suggestions"], ["decisions", "Decisions"], ["games", "Games"], ["lang", "Language"], ["wallet", "Ticket wallet"], ["calm", "Calm"], ["trains", "Transport"]];
  c.hideTabs = c.hideTabs || [];
  $("#hideT").innerHTML = tabs.map(x => '<label class="chk"><input type="checkbox" data-tab="' + x[0] + '"' + (c.hideTabs.indexOf(x[0]) >= 0 ? " checked" : "") + '> ' + x[1] + '</label>').join("");
  $("#hideT").onchange = e => { const k = e.target.dataset.tab; c.hideTabs = c.hideTabs.filter(x => x !== k); if (e.target.checked) c.hideTabs.push(k); S.dirty(); };
  $("#pwSet").onclick = async () => {
    const pw = $("#pw").value.trim(); if (!pw) return S.toast("Type a passcode first", true);
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + pw));
    S.trip.files["gate.json"] = { salt, hash: Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("") };
    S.dirty(); S.toast("Passcode set — Save & publish to apply"); S.sections.overview(el);
  };
  if ($("#pwDel")) $("#pwDel").onclick = () => { S.trip.files["gate.json"] = null; S.dirty(); S.toast("Passcode will be removed on save"); };
  $("#shiftGo").onclick = () => { const n = parseInt($("#shiftN").value, 10); if (!n) return; if (!confirm("Shift every date in this trip by " + n + " days?")) return; shiftDates(n); S.dirty(); S.sections.overview(el); S.toast("Shifted by " + n + " days"); };
};
function addD(iso, n) { return TripScaffold.addDays(iso, n); }
function shiftMD(md, n, year) { return String(md || "").replace(/(\d{1,2})\/(\d{1,2})/g, (x, mo, d) => { const iso = year + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0"); const r = addD(iso, n); return (+r.slice(5, 7)) + "/" + (+r.slice(8, 10)); }); }
function shiftDates(n) {
  const t = T(), m = t.meta, y = (m.startDate || "2026").slice(0, 4), DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  ["startDate", "endDate"].forEach(k => { if (m[k]) m[k] = addD(m[k], n); });
  (t.segments || []).forEach(s => { if (s.checkin) s.checkin = addD(s.checkin, n); if (s.checkout) s.checkout = addD(s.checkout, n); });
  (t.days || []).forEach(d => { d.date = addD(d.date, n); d.dow = DOW[new Date(d.date + "T12:00:00Z").getUTCDay()]; });
  (t.hotels || []).forEach(h => { h.dates = shiftMD(h.dates, n, y); });
  (t.trains || []).forEach(x => { x.date = shiftMD(x.date, n, y); });
  (t.tickets || []).forEach(x => { x.date = shiftMD(x.date, n, y); });
  (t.suggestions || []).forEach(x => { if (x.date) x.date = addD(x.date, n); });
}

/* ---------------- people & groups ---------------- */
S.sections.people = async function (el) {
  const c = C();
  c.people = (c.people || c.travelers || []).map(p => Object.assign({}, p, { id: p.id || TripScaffold.slugify(p.name).replace(/-/g, "") }));
  delete c.travelers;
  c.groups = (c.groups || []).map(g => typeof g === "string" ? { id: TripScaffold.slugify(g).replace(/-/g, ""), name: g } : g);
  el.innerHTML = sec("People & groups", "Any number of travelers. Put families or couples in a group to get group packing (one adapter per family), room lists, team games and “who owes whom” by group. A person’s id is used throughout the trip, so it’s fixed once created.") +
    '<h2>Groups</h2><div id="gL"></div><h2>People</h2><div id="pL"></div>';
  /* New entries keep their id in step with the name until the trip is saved (ids are permanent after that). */
  const ensureId = (o, list) => { if (!o.name || (o.id && !o._auto)) return; let id = TripScaffold.slugify(o.name).replace(/-/g, "") || "p"; while (list.some(x => x !== o && x.id === id)) id += "2"; o.id = id; };
  S.listEditor($("#gL"), c.groups, { title: o => "👥 " + (o.name || "New group") + (o.id ? "  ·  id: " + o.id : ""), addLabel: "Add group", tmpl: () => ({ name: "", _auto: true }),
    fields: [{ k: "name", label: "Group name", w: "w2", ph: "e.g. Smith family" }] }, () => { c.groups.forEach(g => ensureId(g, c.groups)); });
  S.listEditor($("#pL"), c.people, { title: o => (o.name || "New person") + (o.id ? "  ·  id: " + o.id : ""), addLabel: "Add person", tmpl: () => ({ name: "", _auto: true }),
    fields: [{ k: "name", label: "Name" }, { k: "group", label: "Group", type: "select", blank: "(no group)", opts: () => c.groups.filter(g => g.id).map(g => [g.id, g.name]), opt: true },
      { k: "diet", label: "Diet / allergy", ph: "e.g. vegetarian, nut allergy", opt: true }] }, () => { c.people.forEach(p => ensureId(p, c.people)); });
};

/* ---------------- route ---------------- */
S.sections.route = async function (el) {
  const t = T();
  el.innerHTML = sec("Route & cities", "Each stop with its dates. Changing nights here doesn’t move the day-by-day plan — use Overview → Shift dates, or edit days directly. New stop? Add a matching stay under Stays and set its language under Languages.") + '<div id="rL"></div>';
  S.listEditor($("#rL"), arrOf(t, "segments"), { title: o => (o.flag || "📍") + " " + (o.city || "New stop") + (o.checkin ? " · " + o.checkin + " → " + (o.checkout || "?") : ""), addLabel: "Add stop",
    tmpl: a => { const last = a[a.length - 1]; return { city: "", country: "", flag: "", checkin: last ? last.checkout : t.meta.startDate, checkout: last ? addD(last.checkout, 2) : addD(t.meta.startDate, 2), nights: 2, role: "", blurb: "" }; },
    fields: [{ k: "city", label: "City" }, { k: "country", label: "Country" }, { k: "flag", label: "Flag emoji" }, { k: "checkin", label: "Arrive", type: "date" }, { k: "checkout", label: "Leave", type: "date" },
      { k: "nights", label: "Nights", type: "number" }, { k: "role", label: "Role (e.g. Day trip)" }, { k: "blurb", label: "Notes", type: "textarea", w: "wall" }] });
};

/* ---------------- day by day ---------------- */
const ITEM_SCHEMA = { title: o => (o.time ? o.time + "  " : "") + (o.text || "New item"), addLabel: "Add plan item", tmpl: () => ({ time: "", text: "", status: "open" }),
  fields: [{ k: "time", label: "Time", ph: "7:30p" }, { k: "text", label: "What", w: "w2", ph: "Dinner: Trattoria X — booked for 4" }, { k: "status", label: "Status", type: "select", opts: STATUSES, blank: "—" },
    { k: "who", label: "Who it’s for", type: "who", w: "wall" }, { k: "detail", label: "Details (shown when expanded)", type: "textarea", w: "wall", opt: true },
    { k: "place", label: "Place (for directions)", w: "w2", opt: true }, { k: "lat", label: "Latitude", type: "number", opt: true }, { k: "lng", label: "Longitude", type: "number", opt: true }] };
S.sections.days = async function (el) {
  const t = T(), days = arrOf(t, "days");
  el.innerHTML = sec("Day by day", "Open a day to edit its plan. Tag items with who they’re for — the trip app dims plans that don’t involve the person viewing.") +
    '<div class="row" style="margin-bottom:10px"><button class="btn sm" id="dOpen">Expand all</button><button class="btn sm" id="dAdd">＋ Add a day at the end</button><button class="btn sm danger" id="dDel">Remove last day</button></div><div id="dL"></div>';
  function draw() {
    $("#dL").innerHTML = days.map((d, i) => '<details class="day" data-i="' + i + '"><summary><span class="dd">' + esc(d.dow || "") + ' ' + esc(d.date) + '</span><span>' + esc(d.city || "") + '</span>' + (d.travel ? '<span class="pill">travel</span>' : '') + '<span class="sub" style="margin-left:auto">' + (d.items || []).length + ' items</span></summary><div class="db"><div class="dayF"></div><div class="dayI"></div></div></details>').join("");
    $("#dL").querySelectorAll("details.day").forEach(det => det.addEventListener("toggle", () => {
      if (!det.open || det.dataset.ready) return; det.dataset.ready = 1; const d = days[+det.dataset.i];
      S.listEditor(det.querySelector(".dayF"), [d], { title: () => "", fields: [{ k: "city", label: "City / route", w: "w2" }, { k: "cities", label: "Cities (for maps & language)", type: "list" }, { k: "travel", label: "Travel day", type: "bool" }] });
      det.querySelector(".dayF").querySelectorAll(".le-head,.le-add").forEach(x => x.remove());
      d.items = (d.items || []).map(x => typeof x === "string" ? { time: "", text: x } : x);
      S.listEditor(det.querySelector(".dayI"), d.items, ITEM_SCHEMA);
    }));
  }
  draw();
  $("#dOpen").onclick = () => $("#dL").querySelectorAll("details").forEach(d => { d.open = true; });
  $("#dAdd").onclick = () => { const last = days[days.length - 1]; const date = addD(last.date, 1); days.push({ date, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(date + "T12:00:00Z").getUTCDay()], city: last.city, travel: false, cities: last.cities || [last.city], items: [] }); t.meta.endDate = date; S.dirty(); draw(); };
  $("#dDel").onclick = () => { if (days.length < 2 || !confirm("Remove " + days[days.length - 1].date + "?")) return; days.pop(); t.meta.endDate = days[days.length - 1].date; S.dirty(); draw(); };
};

/* ---------------- bookings ---------------- */
const MISS = [{ k: "missCost.risk", label: "If missed…", type: "select", opts: [["fee", "💸 Fee / card held"], ["prepaid", "💳 Prepaid (lost)"], ["unknown", "❓ Check terms"], ["none", "Free"]], opt: true }, { k: "missCost.label", label: "Miss-cost label", opt: true }];
function simple(key, title, hint, schema) { S.sections[key] = async function (el) { el.innerHTML = sec(title, hint) + '<div id="L"></div>'; S.listEditor($("#L"), arrOf(T(), schema.path), schema); }; }
simple("flights", "Flights", "", { path: "flights", title: o => (o.leg || "New flight") + (o.dates ? " · " + o.dates : ""), addLabel: "Add flight", tmpl: () => ({ leg: "", dir: "", dates: "", carrier: "", detail: "", status: "to_book", conf: "" }),
  fields: [{ k: "leg", label: "Route", ph: "PHL → HND" }, { k: "dir", label: "Outbound / Return" }, { k: "dates", label: "Dates", ph: "Apr 1–2" }, { k: "carrier", label: "Airline" }, { k: "detail", label: "Flight numbers & times", w: "w2" },
    { k: "conf", label: "Confirmation" }, { k: "status", label: "Status", type: "select", opts: STATUSES }, { k: "who", label: "Who’s on this flight", type: "who", w: "wall" }].concat(MISS) });
simple("hotels", "Stays", "One per stop. Add lat/lng (right-click the place in Google Maps) for a map pin and an exact weather forecast. With several groups, list each group’s room.", { path: "hotels", title: o => (o.city || "?") + " · " + (o.name || "not booked yet") + (o.dates ? " · " + o.dates : ""), addLabel: "Add stay",
  tmpl: () => ({ city: "", dates: "", nights: 1, status: "to_book", name: "", conf: "", address: "", price: "", notes: "", lat: null, lng: null }),
  fields: [{ k: "city", label: "City" }, { k: "dates", label: "Dates (M/D–M/D)", ph: "4/7–4/10" }, { k: "nights", label: "Nights", type: "number" }, { k: "status", label: "Status", type: "select", opts: STATUSES },
    { k: "name", label: "Hotel name", w: "w2" }, { k: "address", label: "Address (add · ☎ +phone at the end)", w: "wall" }, { k: "conf", label: "Confirmation" }, { k: "price", label: "Price" }, { k: "checkin", label: "Check-in time", opt: true }, { k: "checkout", label: "Check-out time", opt: true },
    { k: "lat", label: "Latitude", type: "number" }, { k: "lng", label: "Longitude", type: "number" }, { k: "notes", label: "Notes", type: "textarea", w: "wall" }].concat(MISS),
  subs: [{ k: "rooms", label: "🛏 Rooms (optional)", schema: { title: o => (o.who ? (S.people().groups.concat(S.people().people).find(x => x.id === o.who) || { name: o.who }).name : "Room") + (o.type ? " · " + o.type : ""), addLabel: "Add room", tmpl: () => ({ who: "", type: "", conf: "" }),
    fields: [{ k: "who", label: "For", type: "select", opts: () => S.people().groups.map(g => [g.id, "👥 " + g.name]).concat(S.people().people.map(p => [p.id, p.name])) }, { k: "type", label: "Room type" }, { k: "conf", label: "Confirmation" }] } }] });
simple("transport", "Transport", "Trains, buses, ferries, rental cars between stops. Each needs a unique number.", { path: "trains", title: o => "#" + (o.n || "?") + " · " + (o.route || "New leg") + (o.date ? " · " + o.date : ""), addLabel: "Add transport",
  tmpl: a => ({ n: a.reduce((m, x) => Math.max(m, x.n || 0), 0) + 1, date: "", route: "", service: "", time: "", book: "", status: "to_book" }),
  fields: [{ k: "n", label: "#", type: "number" }, { k: "date", label: "Date (M/D)", ph: "4/7" }, { k: "route", label: "Route", w: "w2", ph: "Kyoto → Osaka" }, { k: "service", label: "Service / train" }, { k: "time", label: "Time", ph: "10:12 → 12:20" },
    { k: "status", label: "Status", type: "select", opts: STATUSES }, { k: "book", label: "Booking details (coach, seats, code…)", type: "textarea", w: "wall" }, { k: "who", label: "Who", type: "who", w: "wall" }].concat(MISS) });
simple("dining", "Dining", "Reservations (status Booked/To book) and ideas. Booked ones show under Reservations.", { path: "dining", title: o => (o.city || "?") + " · " + (o.name || "New place") + (o.when ? " · " + o.when : ""), addLabel: "Add restaurant",
  tmpl: () => ({ city: "", name: "", tier: "", why: "", price: "", when: "", booking: "", status: "to_book" }),
  fields: [{ k: "city", label: "City", type: "select", opts: cityOpts }, { k: "name", label: "Name", w: "w2" }, { k: "when", label: "When", ph: "4/3 7:30 PM" }, { k: "tier", label: "Tier", ph: "LOCAL / SPLURGE" }, { k: "price", label: "Price" },
    { k: "status", label: "Status", type: "select", opts: STATUSES }, { k: "booking", label: "Booking info" }, { k: "why", label: "Why / notes (HTML ok)", type: "textarea", w: "wall" }, { k: "who", label: "Who’s going", type: "who", w: "wall" }] });
simple("tickets", "Timed tickets", "", { path: "tickets", title: o => (o.item || "New ticket") + (o.date ? " · " + o.date : ""), addLabel: "Add ticket", tmpl: () => ({ item: "", date: "", provider: "", status: "to_book", notes: "" }),
  fields: [{ k: "item", label: "What", w: "w2" }, { k: "date", label: "Date (M/D)" }, { k: "provider", label: "Where to buy" }, { k: "status", label: "Status", type: "select", opts: STATUSES }, { k: "notes", label: "Notes", type: "textarea", w: "wall" }] });
simple("shopping", "Shopping targets", "", { path: "shopping", title: o => (o.city || "?") + " · " + (o.target || "New target"), addLabel: "Add target", tmpl: () => ({ city: "", target: "", place: "", when: "", type: "", priority: "medium", notes: "" }),
  fields: [{ k: "city", label: "City", type: "select", opts: cityOpts }, { k: "target", label: "What", w: "w2" }, { k: "place", label: "Where" }, { k: "when", label: "When" }, { k: "type", label: "Type" },
    { k: "priority", label: "Priority", type: "select", blank: false, opts: [["high", "★ High"], ["medium", "Medium"], ["low", "Low"]] }, { k: "notes", label: "Notes", type: "textarea", w: "wall" }] });
simple("decisions", "Open decisions", "", { path: "decisions", title: o => o.q || "New decision", addLabel: "Add decision", tmpl: a => ({ id: a.length + 1, q: "", options: "", status: "open" }),
  fields: [{ k: "q", label: "Question", w: "wall" }, { k: "options", label: "Options / outcome", type: "textarea", w: "wall" }, { k: "status", label: "Status", type: "select", blank: false, opts: [["open", "Open"], ["closed", "Decided"]] }] });

/* ---------------- budget ---------------- */
S.sections.budget = async function (el) {
  const t = T(), b = t.budget = t.budget || { lines: [], spend: [] }, P = S.people();
  const splitOpts = () => [["all", "Everyone (equal)"], ["perhead", "Everyone (by headcount)"]].concat(P.groups.map(g => [g.id, "👥 " + g.name + " only"])).concat(P.people.map(p => [p.id, p.name + " only"]));
  el.innerHTML = sec("Budget", "Each line is in its own currency; the app converts to " + esc(C().homeCurrency || "USD") + " with live rates. Set <b>Paid by</b> to include a cost in “who owes whom”.") +
    '<div class="card"><label class="f">Budget note<textarea id="bNote">' + esc(b.note || "") + '</textarea></label></div><h2>Lines</h2><div id="bL"></div>';
  $("#bNote").oninput = e => { b.note = e.target.value; S.dirty(); };
  S.listEditor($("#bL"), arrOf(b, "lines"), { title: o => (o.cat || "?") + " · " + (o.label || "New line") + (o.est ? " · " + (o.cur || "") + " " + o.est : ""), addLabel: "Add budget line",
    tmpl: () => ({ cat: "Food & fun", label: "", date: "", cur: C().homeCurrency || "USD", est: 0, actual: null, paid: null, status: "planned", note: "" }),
    fields: [{ k: "cat", label: "Category", ph: "Hotels" }, { k: "label", label: "Item", w: "w2" }, { k: "date", label: "Date" }, { k: "cur", label: "Currency", type: "select", blank: false, opts: curOpts },
      { k: "est", label: "Estimate", type: "number" }, { k: "actual", label: "Final cost", type: "number" }, { k: "paid", label: "Paid so far", type: "number" }, { k: "status", label: "Status", type: "select", blank: false, opts: BSTAT },
      { k: "paidBy", label: "Paid by", type: "select", blank: "— not shared —", opts: peopleOpts, opt: true }, { k: "split", label: "Split between", type: "select", blank: "Everyone (equal)", opts: splitOpts, opt: true },
      { k: "bucket", label: "Spending bucket (on-trip spends log into it)", type: "bool", opt: true }, { k: "note", label: "Note", w: "w2" }] });
};

/* ---------------- packing ---------------- */
S.sections.packing = async function (el) {
  const t = T(), pk = t.packing = t.packing || { note: "", bags: [], sections: [] }, P = S.people();
  const whoOpts = () => [["both", "Everyone (each person)"]].concat(P.groups.map(g => [g.id, "👥 " + g.name + " (each person)"])).concat(P.people.map(p => [p.id, p.name + " only"]))
    .concat([["shared", "Shared — one for everybody"]]).concat(P.groups.map(g => ["shared:" + g.id, "👥 " + g.name + " — one per group"]));
  el.innerHTML = sec("Packing", "Sections of items. “Each person” items get a tick box per person; “shared” items get one tick for the whole trip or one per group.") +
    '<div class="card"><label class="f">Packing note<textarea id="pkN">' + esc(pk.note || "") + '</textarea></label></div><h2>Bags (optional)</h2><div id="bgL"></div><h2>Sections</h2><div id="pkL"></div>';
  $("#pkN").oninput = e => { pk.note = e.target.value; S.dirty(); };
  S.listEditor($("#bgL"), arrOf(pk, "bags"), { title: o => (o.icon || "🎒") + " " + (o.label || "New bag"), addLabel: "Add bag", tmpl: () => ({ id: "bag" + Date.now().toString(36).slice(-3), icon: "🎒", label: "" }),
    fields: [{ k: "id", label: "Id" }, { k: "icon", label: "Icon" }, { k: "label", label: "Label" }] });
  const itemSchema = { title: o => o.t || "New item", addLabel: "Add item", tmpl: () => ({ id: "i" + Date.now().toString(36), t: "", who: "both" }),
    fields: [{ k: "t", label: "Item", w: "w2" }, { k: "who", label: "For", type: "select", blank: false, opts: whoOpts }, { k: "qty", label: "Qty", type: "number", opt: true }, { k: "why", label: "Why / tip", w: "w2", opt: true },
      { k: "bag", label: "Bag id(s), e.g. checked or sling+wear", opt: true }] };
  S.listEditor($("#pkL"), arrOf(pk, "sections"), { title: o => (o.icon || "📦") + " " + (o.title || "New section") + " · " + (o.items || []).length + " items", addLabel: "Add section",
    tmpl: () => ({ id: "s" + Date.now().toString(36), icon: "📦", title: "", hint: "", items: [] }),
    fields: [{ k: "icon", label: "Icon" }, { k: "title", label: "Title", w: "w2" }, { k: "hint", label: "Hint", w: "wall" }], subs: [{ k: "items", label: "Items", schema: itemSchema }] });
};

/* ---------------- trip languages ---------------- */
S.sections.langs = async function (el) {
  const ref = await S.loadRef(), t = T(), c = C(), L = S.trip.files["lang-data.json"];
  c.cityLang = c.cityLang || {};
  const cities = Array.from(new Set((t.segments || []).map(s => s.city)));
  const packs = Object.keys(ref.packs).sort();
  el.innerHTML = sec("Languages", "Which language each city speaks drives the phrasebook, taxi card, reservation scripts and the Calm tab. Phrasebooks come from shared language packs — add new languages on the <a href=\"#/languages\">Languages</a> page.") +
    '<div class="card"><table class="tbl"><tr><th>City</th><th>Language</th><th>Phrasebook</th></tr>' + cities.map(ct => { const v = c.cityLang[ct] || ""; return '<tr><td><b>' + esc(ct) + '</b></td><td><select data-city="' + esc(ct) + '"><option value="">(none / English)</option>' +
      packs.map(p => '<option value="' + p + '"' + (p === v ? " selected" : "") + '>' + esc((ref.packs[p].lang.flag || "") + " " + ref.packs[p].lang.english + (ref.packs[p].lang.base ? " (dialect)" : "")) + '</option>').join("") +
      (v && !ref.packs[v] ? '<option value="' + esc(v) + '" selected>' + esc(S.langName(v)) + ' — no pack yet</option>' : '') + '</select></td><td>' + (!v ? '<span class="sub">—</span>' : ref.packs[v] ? '<span class="pill ok">ready</span>' : '<a href="#/languages?add=' + esc(v) + '">➕ create pack</a>') + '</td></tr>'; }).join("") + '</table>' +
    '<div class="row" style="margin-top:12px"><button class="btn pri" id="lgRe">🔄 Rebuild this trip’s phrasebook</button><span class="sub">' + (L && L.langs ? "Current phrasebook: " + Object.keys(L.langs).map(k => (L.langs[k].flag || "") + " " + (L.langs[k].english || L.langs[k].name)).join(", ") : "No phrasebook yet.") + '</span></div>' +
    '<p class="hint">Rebuilding replaces the trip’s phrasebook with the current packs, including the diet card for everyone’s diets (People page). Custom edits made directly in lang-data are replaced.</p></div>';
  el.querySelectorAll("select[data-city]").forEach(s => s.onchange = () => { if (s.value) c.cityLang[s.dataset.city] = s.value; else delete c.cityLang[s.dataset.city]; delete c.langRules; delete c.reservationLang; delete c.taxiLang; S.dirty(); });
  $("#lgRe").onclick = () => {
    const ppl = (c.people || c.travelers || []).map(p => ({ name: p.name, diet: p.diet || "" }));
    const nl = TripScaffold.langData(Object.values(c.cityLang), c.cityLang, ppl, ref);
    S.trip.files["lang-data.json"] = nl || null; S.dirty(); S.toast(nl ? "Phrasebook rebuilt: " + Object.keys(nl.langs).join(", ") : "No languages with packs — phrasebook removed"); S.sections.langs(el);
  };
};

/* ---------------- games ---------------- */
S.sections.games = async function (el) {
  const g = S.trip.files["games-data.json"] = S.trip.files["games-data.json"] || {};
  const replacing = Array.isArray(g.TRIV);
  if (!replacing) { g.add = g.add || {}; g.add.TRIV = g.add.TRIV || []; }
  const triv = replacing ? g.TRIV : g.add.TRIV;
  g.WA_PLACES = g.WA_PLACES || []; g.PR_ITEMS = g.PR_ITEMS || [];
  el.innerHTML = sec("Games content", "The Games tab works out of the box (30 games, generic trivia plus questions generated from your itinerary). Add trip-specific content here; the ⭐ specials appear once they have enough.") +
    '<h2>🧠 Trip trivia ' + (replacing ? '(replaces the built-in questions)' : '(added to the built-ins)') + '</h2><div id="tvL"></div>' +
    '<h2>📍 Where Am I? <span class="sub">(needs 4+ places)</span></h2><div id="waL"></div><h2>💰 Price Is Right <span class="sub">(needs 3+ items)</span></h2><div id="prL"></div>' +
    '<h2>🍷 City stakes</h2><div id="stL"></div><h2>🔍 Spot-it bingo by city</h2><div id="bgL2"></div>';
  S.listEditor($("#tvL"), triv, { title: o => o.q || "New question", addLabel: "Add question", tmpl: () => ({ q: "", a: ["", "", "", ""] }),
    fields: [{ k: "q", label: "Question", w: "wall" }, { k: "a.0", label: "✅ Right answer" }, { k: "a.1", label: "Wrong 1" }, { k: "a.2", label: "Wrong 2" }, { k: "a.3", label: "Wrong 3" }, { k: "f", label: "Fun fact after answering", w: "wall", opt: true }] });
  S.listEditor($("#waL"), g.WA_PLACES, { title: o => (o.a || "New place") + (o.c ? " · " + o.c : ""), addLabel: "Add place", tmpl: () => ({ a: "", c: "", k: ["", "", "", ""] }),
    fields: [{ k: "a", label: "Place (the answer)" }, { k: "c", label: "City", type: "select", opts: cityOpts }, { k: "k.0", label: "Clue 1 (hardest)", w: "wall" }, { k: "k.1", label: "Clue 2", w: "wall" }, { k: "k.2", label: "Clue 3", w: "wall" }, { k: "k.3", label: "Clue 4 (easiest)", w: "wall" }] });
  S.listEditor($("#prL"), g.PR_ITEMS, { title: o => (o.q || "New item") + (o.p ? " · " + (o.u || "") + o.p : ""), addLabel: "Add item", tmpl: () => ({ q: "", p: 0, u: "€" }),
    fields: [{ k: "q", label: "Item", w: "w2", ph: "A bowl of ramen in Tokyo" }, { k: "p", label: "Typical price", type: "number" }, { k: "u", label: "Currency symbol" }, { k: "f", label: "Fun fact", w: "wall", opt: true }] });
  const stakes = Object.keys(g.STAKE_DEF || {}).map(k => ({ city: k, s: g.STAKE_DEF[k] }));
  S.listEditor($("#stL"), stakes, { title: o => (o.city || "?") + " · " + (o.s || ""), addLabel: "Add stake", tmpl: () => ({ city: "", s: "Loser buys the next coffee" }),
    fields: [{ k: "city", label: "City", type: "select", opts: cityOpts }, { k: "s", label: "Stake", w: "w2" }], afterChange: () => {} }, () => { g.STAKE_DEF = {}; stakes.forEach(x => { if (x.city) g.STAKE_DEF[x.city] = x.s; }); });
  const bingo = Object.keys(g.BG_CITY || {}).map(k => ({ city: k, items: g.BG_CITY[k] }));
  S.listEditor($("#bgL2"), bingo, { title: o => (o.city || "?") + " · " + (o.items || []).length + " things", addLabel: "Add city", tmpl: () => ({ city: "", items: [] }),
    fields: [{ k: "city", label: "City", type: "select", opts: cityOpts }, { k: "items", label: "Things to spot (one per line)", type: "lines", w: "wall", rows: 5 }] }, () => { g.BG_CITY = {}; bingo.forEach(x => { if (x.city) g.BG_CITY[x.city] = x.items || []; }); });
};

/* ---------------- help ---------------- */
S.sections.help = async function (el) {
  const t = T(), h = t.help = t.help || {}, c = C();
  c.emergency = c.emergency || { number: "112", where: "", note: "" };
  el.innerHTML = sec("Help & safety", "Shown on the 🆘 Help tab. Emergency numbers are pre-filled per country — verify them before you travel.") +
    '<h2>Big emergency button</h2><div class="card" id="sosF"></div><h2>Emergency numbers by country</h2><div id="emL"></div><h2>Country basics</h2><div id="baL"></div>' +
    '<h2>Embassies & consulates</h2><div id="coL"></div><h2>Lost passport — steps</h2><div class="card"><textarea id="ppT" rows="4" style="width:100%">' + esc((h.passport || []).join("\n")) + '</textarea></div>' +
    '<h2>Consular helpline note</h2><div class="card"><textarea id="stT" rows="2" style="width:100%">' + esc(h.state || "") + '</textarea></div>';
  S.listEditor($("#sosF"), [c.emergency], { title: () => "", fields: [{ k: "number", label: "Number" }, { k: "where", label: "Where it works", w: "w2" }, { k: "note", label: "Note", w: "wall" }] });
  $("#sosF").querySelectorAll(".le-head,.le-add").forEach(x => x.remove());
  S.listEditor($("#emL"), arrOf(h, "emergency"), { title: o => o.country || "New country", addLabel: "Add country", tmpl: () => ({ country: "", general: "112", police: "", ambulance: "", fire: "", note: "" }),
    fields: [{ k: "country", label: "Country", w: "w2" }, { k: "general", label: "General" }, { k: "police", label: "Police" }, { k: "ambulance", label: "Ambulance" }, { k: "fire", label: "Fire" }, { k: "note", label: "Note", w: "w2" }] });
  S.listEditor($("#baL"), arrOf(h, "basics"), { title: o => o.country || "New country", addLabel: "Add country", tmpl: () => ({ country: "", currency: "", plugs: "", volts: "", drive: "", water: "", tipping: "" }),
    fields: [{ k: "country", label: "Country" }, { k: "currency", label: "Money" }, { k: "plugs", label: "Plug types" }, { k: "volts", label: "Volts" }, { k: "drive", label: "Drives on" }, { k: "water", label: "Tap water" }, { k: "tipping", label: "Tipping", w: "wall" }] });
  S.listEditor($("#coL"), arrOf(h, "consulates"), { title: o => o.name || "New embassy/consulate", addLabel: "Add embassy/consulate", tmpl: () => ({ name: "", covers: "", address: "", phone: "", after: "", url: "", tip: "" }),
    fields: [{ k: "name", label: "Name", w: "w2" }, { k: "covers", label: "Covers" }, { k: "address", label: "Address", w: "w2" }, { k: "phone", label: "Phone" }, { k: "after", label: "After-hours phone" }, { k: "url", label: "Website" }, { k: "tip", label: "Tip", w: "wall" }] });
  $("#ppT").oninput = e => { h.passport = e.target.value.split("\n").map(x => x.trim()).filter(Boolean); S.dirty(); };
  $("#stT").oninput = e => { h.state = e.target.value; S.dirty(); };
};

/* ---------------- advanced ---------------- */
S.sections.advanced = async function (el) {
  const names = ["trip-data.json", "trip.config.json", "lang-data.json", "games-data.json"];
  el.innerHTML = sec("Advanced — edit the raw files", "Every field the app understands is in these files (see the README for the full reference). Changes apply when you press Apply; then Save & publish.") +
    '<div class="row" style="margin-bottom:8px">' + names.map((n, i) => '<button class="btn sm' + (i === 0 ? " pri" : "") + '" data-f="' + n + '">' + n + '</button>').join("") + '</div><textarea id="raw" style="width:100%;min-height:62vh;font:12px/1.4 Consolas,monospace"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="rawApply">Apply</button><span id="rawMsg" class="sub"></span></div>';
  let cur = names[0];
  const show = n => { cur = n; el.querySelectorAll("[data-f]").forEach(b => b.classList.toggle("pri", b.dataset.f === n)); const v = S.trip.files[n]; $("#raw").value = v ? JSON.stringify(v, null, 2) : "{}"; $("#rawMsg").textContent = v ? "" : "(this file doesn’t exist yet — Apply creates it)"; };
  el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => show(b.dataset.f));
  $("#rawApply").onclick = () => { try { S.trip.files[cur] = JSON.parse($("#raw").value); S.dirty(); $("#rawMsg").textContent = "✓ Applied"; } catch (e) { $("#rawMsg").textContent = "✖ Not valid JSON: " + e.message; } };
  show(cur);
};
})();
