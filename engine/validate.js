/*
 * validate.js — lint a trip folder before building. Errors block the build; warnings don't.
 */
const fs = require("fs");
const path = require("path");

const STATUSES = ["booked", "confirmed", "to_book", "book", "upgrade", "tentative", "payday", "walk_up", "optional", "open", "later", "action", "closed", "dropped"];
const BUDGET_ST = ["paid", "partial", "property", "atmeal", "payday", "todo", "planned"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isIso = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diff = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);

function validate(tripDir) {
  const E = [], W = [];
  const err = m => E.push(m), warn = m => W.push(m);
  let data, cfg = {};
  try { data = JSON.parse(fs.readFileSync(path.join(tripDir, "trip-data.json"), "utf8")); }
  catch (e) { return { errors: ["trip-data.json is not valid JSON: " + e.message], warnings: [] }; }
  const cp = path.join(tripDir, "trip.config.json");
  if (fs.existsSync(cp)) { try { cfg = JSON.parse(fs.readFileSync(cp, "utf8")); } catch (e) { err("trip.config.json is not valid JSON: " + e.message); } }
  else warn("No trip.config.json — defaults will be used (traveler 'Me', USD, no hosting).");
  for (const f of ["lang-data.json", "games-data.json"]) {
    const p = path.join(tripDir, f);
    if (fs.existsSync(p)) { try { JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { err(f + " is not valid JSON: " + e.message); } }
  }

  const need = ["meta", "segments", "flights", "hotels", "trains", "days", "dining", "decisions", "budget"];
  need.forEach(k => { if (data[k] == null) err("Missing top-level '" + k + "' (use [] or {} if empty)."); });
  if (E.length) return { errors: E, warnings: W };

  const m = data.meta;
  if (!m.title) err("meta.title is required.");
  if (!isIso(m.startDate) || !isIso(m.endDate)) err("meta.startDate / meta.endDate must be YYYY-MM-DD.");
  else if (m.endDate < m.startDate) err("meta.endDate is before meta.startDate.");

  // segments
  const segs = data.segments;
  segs.forEach((s, i) => {
    if (!s.city) err("segments[" + i + "] has no city.");
    if (!isIso(s.checkin) || !isIso(s.checkout)) err("segments[" + i + "] (" + s.city + ") needs checkin/checkout as YYYY-MM-DD.");
    else {
      if (diff(s.checkin, s.checkout) !== Number(s.nights)) warn("segments[" + i + "] " + s.city + ": nights=" + s.nights + " but dates span " + diff(s.checkin, s.checkout) + ".");
      const nx = segs[i + 1];
      if (nx && isIso(nx.checkin) && nx.checkin !== s.checkout) warn((nx.checkin < s.checkout ? "Overlap" : "Gap") + " between " + s.city + " (out " + s.checkout + ") and " + nx.city + " (in " + nx.checkin + ")" + (nx.checkin < s.checkout ? " — fine if one is a day trip." : "."));
    }
  });
  const totalN = segs.reduce((a, s) => a + (Number(s.nights) || 0), 0);
  if (m.nights != null && Number(m.nights) !== totalN) warn("meta.nights=" + m.nights + " but segments add up to " + totalN + ".");

  // days
  if (isIso(m.startDate) && isIso(m.endDate)) {
    const seen = {};
    data.days.forEach((d, i) => {
      if (!isIso(d.date)) { err("days[" + i + "] has an invalid date '" + d.date + "'."); return; }
      if (seen[d.date]) err("Two days share the date " + d.date + ".");
      seen[d.date] = 1;
      if (d.dow && d.dow !== DOW[new Date(d.date + "T12:00:00Z").getUTCDay()]) warn(d.date + ": dow '" + d.dow + "' should be " + DOW[new Date(d.date + "T12:00:00Z").getUTCDay()] + ".");
      if (!d.city) err(d.date + ": day has no city.");
      if (!Array.isArray(d.items)) err(d.date + ": items must be a list (use [] if empty).");
      else d.items.forEach((it, j) => {
        if (typeof it === "object" && it.status && STATUSES.indexOf(it.status) < 0) warn(d.date + " item " + (j + 1) + ": unknown status '" + it.status + "'.");
      });
      if (i > 0 && data.days[i - 1].date > d.date) err("days are out of order around " + d.date + ".");
    });
    for (let iso = m.startDate; iso <= m.endDate; iso = addDays(iso, 1)) if (!seen[iso]) warn("No day entry for " + iso + ".");
    if (!data.days.length) err("days is empty — the itinerary needs at least one day.");
  }

  // bookings
  const st = (arr, name, label) => (arr || []).forEach((x, i) => { if (x.status && STATUSES.indexOf(x.status) < 0) warn(name + "[" + i + "] " + (x[label] || "") + ": unknown status '" + x.status + "'. Use one of: " + STATUSES.join(", ")); });
  st(data.flights, "flights", "leg"); st(data.hotels, "hotels", "city"); st(data.trains, "trains", "route"); st(data.dining, "dining", "name"); st(data.tickets, "tickets", "item");
  segs.forEach(s => { if (!data.hotels.some(h => h.city === s.city)) warn("No hotel entry for " + s.city + "."); });
  const noGeo = data.hotels.filter(h => h.lat == null || h.lng == null).map(h => h.city);
  if (noGeo.length) warn("Hotels without lat/lng (no map pin; weather uses city fallback): " + noGeo.join(", ") + ". Run: node trip.js geocode <trip>");
  const tn = {}; data.trains.forEach(t => { if (tn[t.n]) err("Two trains share n=" + t.n + " (must be unique)."); tn[t.n] = 1; if (!/^\d{1,2}\/\d{1,2}/.test(String(t.date || ""))) warn("trains n=" + t.n + ": date should look like M/D (e.g. 4/12)."); });

  // budget
  const home = cfg.homeCurrency || data.budget.baseCurrency || "USD";
  const curs = [home].concat((cfg.currencies || []).map(c => typeof c === "string" ? c : c.code));
  (data.budget.lines || []).forEach((l, i) => {
    if (!l.cat || !l.label) err("budget.lines[" + i + "] needs cat and label.");
    if (curs.indexOf(l.cur) < 0) warn("budget line '" + l.label + "' uses " + l.cur + " which isn't in trip.config.json currencies (" + curs.join(", ") + ").");
    if (l.status && BUDGET_ST.indexOf(l.status) < 0) warn("budget line '" + l.label + "': status '" + l.status + "' should be one of " + BUDGET_ST.join(", ") + ".");
  });

  // people / groups: every "who", room, payer and split must point at a real person or group
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  const pids = (cfg.people || cfg.travelers || []).map(t => norm(t.id || t.name));
  const gids = (cfg.groups || []).map(g => norm(typeof g === "string" ? g : (g.id || g.name))).concat((cfg.people || []).map(p => norm(p.group)).filter(Boolean));
  const okWho = w => w == null || w === "" || ["both", "all", "everyone", "shared"].indexOf(w) >= 0 || pids.indexOf(w) >= 0 || gids.indexOf(w) >= 0 || (typeof w === "string" && w.indexOf("shared:") === 0 && gids.indexOf(w.slice(7)) >= 0) || (Array.isArray(w) && w.every(okWho));
  const chkWho = (w, where) => { if (pids.length && !okWho(w)) warn(where + ": who/paidBy '" + JSON.stringify(w) + "' isn't a person or group id (" + pids.concat(gids).join(", ") + ")."); };
  if (data.packing && data.packing.sections) {
    const ids = {};
    data.packing.sections.forEach(s => (s.items || []).forEach(it => {
      if (ids[it.id]) err("Duplicate packing item id '" + it.id + "'."); ids[it.id] = 1;
      chkWho(it.who, "Packing item '" + it.t + "'");
    }));
  }
  data.days.forEach(d => (d.items || []).forEach(it => { if (it && typeof it === "object" && it.who != null) chkWho(it.who, d.date + " '" + String(it.text || "").slice(0, 30) + "'"); }));
  (data.flights || []).forEach(f => { if (f.who != null) chkWho(f.who, "Flight " + f.leg); });
  (data.dining || []).forEach(x => { if (x.who != null) chkWho(x.who, "Dining " + x.name); });
  (data.hotels || []).forEach(h => (h.rooms || []).forEach(r => chkWho(r.who, "Hotel " + h.city + " room")));
  (data.budget.lines || []).concat(data.budget.spend || []).forEach(l => { if (l.paidBy) chkWho(l.paidBy, "Budget '" + l.label + "' paidBy"); if (l.split) chkWho(l.split, "Budget '" + l.label + "' split"); });

  // suggestions
  const dayset = new Set(data.days.map(d => d.date));
  (data.suggestions || []).forEach(s => { if (!dayset.has(s.date)) warn("Suggestion '" + s.id + "' is for " + s.date + ", which has no day entry."); });

  // config
  if (cfg.github && !(cfg.github.owner && cfg.github.repo)) err("trip.config.json github needs owner and repo.");
  const tripsDir = path.dirname(tripDir);
  if (cfg.storagePrefix && fs.existsSync(tripsDir)) {
    fs.readdirSync(tripsDir).forEach(o => {
      const p = path.join(tripsDir, o, "trip.config.json");
      if (o === path.basename(tripDir) || !fs.existsSync(p)) return;
      try { const c2 = JSON.parse(fs.readFileSync(p, "utf8")); if (c2.storagePrefix === cfg.storagePrefix) err("storagePrefix '" + cfg.storagePrefix + "' is also used by trips/" + o + " — two trips on the same site would overwrite each other's saved ticks."); } catch (e) { }
    });
  }
  return { errors: E, warnings: W };
}

module.exports = { validate, STATUSES };
