/*
 * scaffold.js — outline in, complete trip files out. Pure function, so it runs in Node (trip.js new)
 * and in the browser (Trip Studio's New Trip wizard).
 *
 * Outline (everything else is generated):
 *   { name, start:"YYYY-MM-DD", overnightFlight?, homeAirport?, homeCurrency?, firstNight?,
 *     people:[{name, group?, diet?}]   (or the older travelers:[...]),
 *     route:[{city, country, nights, by?, lang?}], theme?:{accent}, github?:{owner,repo,branch,dir} }
 *
 * makeTrip(outline, ref) -> { slug, files: { "trip.config.json":{}, "trip-data.json":{}, "trip-outline.json":{}, "lang-data.json"?:{} }, warnings:[] }
 *   ref = { countries (countries.json), cityLang (city-lang.json), core (phrase-packs/_core.json), packs: { code: pack } }
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TripScaffold = factory();
})(typeof self !== "undefined" ? self : this, function () {
"use strict";
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ACCENTS = ["#b11f4b", "#0f766e", "#1d4ed8", "#7c3aed", "#c2410c", "#be185d", "#047857", "#0369a1"];
const SHORT_SOS = /^(112|911|999|000|111)$/;

function slugify(s) { return String(s || "trip").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trip"; }
function idOf(s) { return slugify(s).replace(/-/g, ""); }
function addDays(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function md(iso) { const d = new Date(iso + "T12:00:00Z"); return (d.getUTCMonth() + 1) + "/" + d.getUTCDate(); }
function nice(iso) { return new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
function dow(iso) { return DOW[new Date(iso + "T12:00:00Z").getUTCDay()]; }
function today() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function uniq(a) { return Array.from(new Set(a.filter(Boolean))); }
function flagOf(iso2) { return /^[A-Z]{2}$/.test(iso2 || "") ? String.fromCodePoint(...iso2.split("").map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : "📍"; }

/* Find a country by ISO code, name or alias (case/accents ignored). Returns {code, ...entry} or null. */
function findCountry(countries, q) {
  if (!q) return null;
  const k = String(q).trim(), up = k.toUpperCase();
  if (countries[up]) return Object.assign({ code: up }, countries[up]);
  const n = slugify(k);
  for (const code of Object.keys(countries)) {
    const c = countries[code];
    if (slugify(c.name) === n || (c.aka || []).some(a => slugify(a) === n)) return Object.assign({ code }, c);
  }
  return null;
}
function packCode(country, lang) { return country && country.code === "CH" && lang === "de" ? "ch" : lang; }
function sosNumber(s) { if (!s) return ""; const g = String(s.general || "").split(/[ /(]/)[0]; return SHORT_SOS.test(g) ? g : (s.ambulance || g); }

function defaultPacking(people, groups, plugTypes) {
  const S = (id, icon, title, hint, items) => ({ id, icon, title, hint, items: items.map((x, i) => Object.assign({ id: id + "-" + (i + 1), who: "both" }, typeof x === "string" ? { t: x } : x)) });
  const shared = groups.length > 1 ? groups.map(g => "shared:" + g.id) : ["shared"];
  const sharedItem = (t, extra) => shared.map((w, i) => Object.assign({ t, who: w }, extra || {}));
  const flat = a => [].concat.apply([], a);
  return {
    note: "Starter list — edit it in Trip Studio. Ticks and quantities sync between phones once sync is on.",
    bags: [],
    sections: [
      S("docs", "🛂", "Documents & money", "Keep these on you, never in checked bags", flat([
        ["Passport (valid 6+ months past the return date)", "Driver's license", "Credit cards (2, kept apart)", "Some local cash for day 1"],
        sharedItem("Travel insurance details"), sharedItem("Printed copies of bookings")])),
      S("clothes", "👕", "Clothes", "Check the Today tab weather a week out", [
        { t: "Tops", qty: 5 }, { t: "Bottoms", qty: 3 }, { t: "Underwear", qty: 7 }, { t: "Socks", qty: 7 }, "Sleepwear",
        "Comfortable walking shoes", "Nicer outfit for a special dinner", "Light rain jacket", "Warm layer"]),
      S("toiletries", "🧴", "Toiletries & health", "Liquids ≤100 ml in carry-on", flat([
        ["Toothbrush & toothpaste", "Deodorant", "Prescription meds (in original packaging)", "Sunscreen", "Glasses / contacts"],
        sharedItem("Basic first-aid kit"), sharedItem("Pain relief & stomach meds")])),
      S("tech", "🔌", "Tech", "Download offline maps before you go", flat([
        ["Phone + charger", "Power bank", "Headphones", "eSIM / roaming plan set up"],
        sharedItem("Plug adapters" + (plugTypes.length ? " — type " + plugTypes.join(", ") : ""), { qty: 2 })])),
      S("misc", "🎒", "Day bag & misc", "", flat([["Reusable water bottle", "Sunglasses", "Snacks for travel days"], sharedItem("Small umbrella"), sharedItem("Laundry bag")]))
    ]
  };
}

/* Build the phrasebook from packs: languages used on the route, diet phrases matched to people's diets. */
function langData(langCodes, cityLang, people, ref) {
  const packs = ref.packs || {}, core = ref.core;
  const want = uniq(langCodes.flatMap(l => l === "ch" ? ["de", "ch"] : [l])).filter(l => packs[l]);
  if (!want.length || !core) return null;
  const diets = people.filter(p => p.diet);
  const dietMatch = p => !p.diets || diets.some(d => p.diets.some(tag => d.diet.toLowerCase().indexOf(tag.toLowerCase()) >= 0));
  const L = { langs: {}, cats: [], phrases: [], tips: {}, menu: {}, tools: [], cities: {}, calm: {}, taxi: {} };
  want.forEach(l => {
    const P = packs[l], cities = Object.keys(cityLang).filter(c => cityLang[c] === l);
    L.langs[l] = Object.assign({}, P.lang, { where: (cities.join(" · ") || (l === "de" ? "Understood across German-speaking areas" : "")) + (P.lang.draft ? " · machine-translated draft: double-check important phrases" : "") });
    L.tips[l] = P.tips || []; L.menu[l] = P.menu || []; L.cities[l] = cities;
    if (P.calm) L.calm[l] = P.calm;
    if (P.taxi) L.taxi[l] = Array.isArray(P.taxi) ? P.taxi[0] : P.taxi;
  });
  const dietPhrases = core.phrases.filter(p => p.cat === "diet" && dietMatch(p));
  L.cats = core.cats.filter(c => c[0] !== "diet" || (diets.length && dietPhrases.length))
    .map(c => c[0] === "diet" ? ["diet", diets.length === 1 ? diets[0].name + "'s " + diets[0].diet + " card" : "Dietary card"] : c);
  L.phrases = core.phrases.filter(p => p.cat !== "diet" || (diets.length && dietMatch(p))).map(p => {
    const o = { id: p.id, cat: p.cat, en: p.en }; want.forEach(l => { if (packs[l].phrases && packs[l].phrases[p.id]) o[l] = packs[l].phrases[p.id]; }); return o;
  });
  const names = want.filter(l => !packs[l].lang.base).map(l => packs[l].lang.english);
  const LANGS = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
  L.tools = (core.tools || []).map(t => t.replace(/\{LANGS\}/g, LANGS));
  return L;
}

function makeTrip(o, ref) {
  ref = ref || {};
  const countries = ref.countries || {}, warnings = [];
  if (!o || !o.name) throw new Error("The trip needs a name.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.start || "")) throw new Error("Start date must be YYYY-MM-DD (the day you leave home).");
  if (!Array.isArray(o.route) || !o.route.filter(r => r && r.city).length) throw new Error("Add at least one stop: city, country and nights.");
  const route = o.route.filter(r => r && r.city);
  let slug = slugify(o.slug || o.name);
  if (["engine", "studio", "trips", "templates", "assets", "api"].indexOf(slug) >= 0) slug += "-trip";

  // ---- people & groups
  const rawPeople = (o.people && o.people.length ? o.people : (o.travelers && o.travelers.length ? o.travelers : [{ name: "Me" }]))
    .map(t => typeof t === "string" ? { name: t } : t).filter(t => t && t.name);
  const usedIds = {};
  const people = rawPeople.map(t => { let id = idOf(t.id || t.name) || "p"; while (usedIds[id]) id += "2"; usedIds[id] = 1; return { id, name: t.name, group: t.group ? idOf(t.group) : "", groupName: t.group || "", diet: t.diet || "" }; });
  const groups = [];
  people.forEach(p => { if (p.group && !groups.some(g => g.id === p.group)) groups.push({ id: p.group, name: p.groupName }); });
  const home = (o.homeCurrency || "USD").toUpperCase();
  const homeAir = o.homeAirport || "Home";

  // ---- dates & segments
  const firstNight = o.firstNight || addDays(o.start, o.overnightFlight ? 1 : 0);
  let d = firstNight;
  const segments = route.map((r, i) => {
    const C = findCountry(countries, r.country);
    if (!C && r.country) warnings.push("Country not recognised: '" + r.country + "' (" + r.city + "). Use the English name or a 2-letter code.");
    const n = Math.max(1, parseInt(r.nights, 10) || 1);
    const s = { city: r.city, country: C ? C.name : (r.country || ""), flag: r.flag || (C ? flagOf(C.code) : "📍"), checkin: d, checkout: addDays(d, n), nights: n,
      role: i === 0 ? "Arrival" : (i === route.length - 1 ? "Final stop" : "Stop " + (i + 1)), blurb: r.blurb || "" };
    s._c = C; d = s.checkout; return s;
  });
  const endDate = segments[segments.length - 1].checkout;
  const nights = segments.reduce((a, s) => a + s.nights, 0);
  const cinfo = []; segments.forEach(s => { if (s._c && !cinfo.some(c => c.code === s._c.code)) cinfo.push(s._c); });
  const countryNames = uniq(segments.map(s => s.country));

  // ---- transfers
  const trains = [];
  for (let i = 0; i < segments.length - 1; i++) {
    const a = segments[i], b = segments[i + 1], by = (route[i + 1].by || "train");
    trains.push({ n: i + 1, date: md(b.checkin), route: a.city + " → " + b.city, service: by === "train" ? "Train (TBD)" : by, time: "Time TBD", book: "Not booked yet", status: "to_book" });
  }

  // ---- days
  const days = [];
  for (let iso = o.start; iso <= endDate; iso = addDays(iso, 1)) {
    const seg = segments.find(s => iso >= s.checkin && iso < s.checkout);
    const arriving = segments.find(s => s.checkin === iso), leaving = segments.find(s => s.checkout === iso);
    const items = []; let city, cities, travel = false;
    const first = segments[0].city, last = segments[segments.length - 1].city;
    if (iso < firstNight) { city = homeAir + " → " + first; cities = [first]; travel = true; items.push({ time: "", text: "✈ Fly " + homeAir + " → " + first + " (overnight)", status: "to_book" }); }
    else if (iso === endDate) { city = last + " → " + homeAir; cities = [last]; travel = true; items.push({ time: "", text: "🏨 Check out", status: "open" }, { time: "", text: "✈ Fly home " + last + " → " + homeAir, status: "to_book" }); }
    else if (leaving && arriving && leaving !== arriving) { city = leaving.city + " → " + arriving.city; cities = [leaving.city, arriving.city]; travel = true;
      items.push({ time: "", text: "🏨 Check out in " + leaving.city, status: "open" }, { time: "", text: "🚆 " + leaving.city + " → " + arriving.city, status: "to_book" }, { time: "", text: "🏨 Check in: " + arriving.city, status: "to_book" }); }
    else { city = seg ? seg.city : first; cities = [city];
      if (iso === firstNight) { if (iso === o.start) items.push({ time: "", text: "✈ Fly " + homeAir + " → " + city, status: "to_book" }); items.push({ time: "", text: "🏨 Check in: " + city, status: "to_book" }); } }
    days.push({ date: iso, dow: dow(iso), city, travel, cities, items });
  }

  // ---- hotels & budget (rooms per group when there are several groups)
  const hotels = segments.map(s => {
    const h = { city: s.city, dates: md(s.checkin) + "–" + md(s.checkout), nights: s.nights, status: "to_book", name: "", conf: "", address: "", price: "", notes: "", lat: null, lng: null };
    if (groups.length > 1) h.rooms = groups.map(g => ({ who: g.id, type: "", conf: "" }));
    return h;
  });
  const curOf = s => (s._c && s._c.cur) || home;
  const line = (cat, label, date, cur, status, note) => ({ cat, label, date, cur, est: 0, actual: null, paid: null, status: status || "todo", note: note || "" });
  const lines = [line("Flights", homeAir + " → " + segments[0].city + " (outbound)", nice(o.start), home), line("Flights", segments[segments.length - 1].city + " → " + homeAir + " (home)", nice(endDate), home)]
    .concat(segments.map(s => line("Hotels", s.city + " — " + s.nights + " night" + (s.nights > 1 ? "s" : ""), nice(s.checkin), curOf(s))))
    .concat(trains.map(t => line("Transport", t.route, t.date, curOf(segments[t.n]))))
    .concat(segments.map(s => Object.assign(line("Food & fun", s.city + " — meals & sights", nice(s.checkin), curOf(s), "planned", "Daily spending estimate"), { bucket: true })));
  const foreign = uniq(segments.map(curOf)).filter(c => c !== home);

  // ---- help: emergency numbers + practical basics per country
  const help = {
    checked: "",
    state: home === "USD" ? "If you can't reach the embassy/consulate in an emergency, call State Department Overseas Citizens Services: +1-202-501-4444 (from abroad) · 1-888-407-4747 (from the US/Canada). Source: travel.state.gov" : "",
    emergency: cinfo.map(c => ({ country: flagOf(c.code) + " " + c.name + " (" + segments.filter(s => s._c === c || (s._c && s._c.code === c.code)).map(s => s.city).join(", ") + ")", general: (c.sos || {}).general || "", police: (c.sos || {}).police || "", ambulance: (c.sos || {}).ambulance || "", fire: (c.sos || {}).fire || "", note: "Verify before you travel." })),
    basics: cinfo.map(c => ({ country: flagOf(c.code) + " " + c.name, currency: c.cur, plugs: (c.plugs || []).join(", "), volts: c.volts || "", drive: c.drive === "L" ? "Left" : c.drive === "R" ? "Right" : "", tipping: c.tipping || "", water: c.water || "" })),
    consulates: [],
    passport: ["Report it to local police and get a written report (needed for a replacement and insurance).", "Contact your nearest embassy/consulate (add them in Trip Studio → Help) — most issue an emergency passport within 1–2 days.", "Bring: police report, a passport photo, proof of travel (flight booking) and a copy of the lost passport if you have one."]
  };
  const plugTypes = uniq([].concat.apply([], cinfo.map(c => c.plugs || []))).filter(p => p !== "A" && p !== "B").sort();

  const data = {
    meta: { title: o.name, subtitle: segments.map(s => s.city).join(" · "), startDate: o.start, endDate, nights, flyIn: segments[0].city, flyOut: segments[segments.length - 1].city + " → " + homeAir,
      travelers: groups.length > 1 ? groups.map(g => g.name).join(" + ") : people.map(t => t.name).join(" & "), diningProfile: people.filter(t => t.diet).map(t => t.name + ": " + t.diet).join(" · "), lastUpdated: today() },
    segments: segments.map(s => { const x = Object.assign({}, s); delete x._c; return x; }),
    flights: [
      { leg: homeAir + " → " + segments[0].city, dir: "Outbound", dates: nice(o.start), carrier: "", detail: "", status: "to_book", conf: "" },
      { leg: segments[segments.length - 1].city + " → " + homeAir, dir: "Return", dates: nice(endDate), carrier: "", detail: "", status: "to_book", conf: "" }
    ],
    hotels, trains, days, dining: [], shopping: [], tickets: [],
    budget: { baseCurrency: home, rates: Object.assign({ [home]: 1 }, Object.fromEntries(foreign.map(c => [c, 1]))), ratesDate: "", note: "Estimates in each line's own currency. Rates fill in live when online; the rates saved here are only a fallback.", lines, spend: [] },
    decisions: [], choices: {}, suggestions: [],
    packing: defaultPacking(people, groups, plugTypes),
    help
  };

  // ---- languages (city -> phrase-pack code)
  const cityLang = {};
  segments.forEach((s, i) => { const lg = route[i].lang || (ref.cityLang || {})[s.city] || (s._c && s._c.langs && s._c.langs[0]); if (lg) cityLang[s.city] = packCode(s._c, lg); });
  const L = langData(Object.values(cityLang), cityLang, people, ref);
  const missing = uniq(Object.values(cityLang)).filter(l => l !== "en" && !(ref.packs || {})[l]);
  if (missing.length) warnings.push("No phrasebook yet for: " + missing.join(", ") + ". Add one in Trip Studio → Languages.");

  const sosAll = uniq(cinfo.map(c => sosNumber(c.sos)));
  const cfg = {
    appName: o.name, fullName: o.name + " — " + (groups.length > 1 ? groups.map(g => g.name).join(" & ") : people.map(t => t.name).join(" & ")), slug,
    storagePrefix: slug.replace(/-/g, "").slice(0, 12) + "_",
    people: people.map(p => Object.assign({ id: p.id, name: p.name }, p.group ? { group: p.group } : {}, p.diet ? { diet: p.diet } : {})),
    groups: groups.map(g => ({ id: g.id, name: g.name })),
    homeCurrency: home,
    currencies: foreign.map(c => ({ code: c, where: segments.filter(s => curOf(s) === c).map(s => s.city).join(" · ") })),
    cityLang,
    reservationName: o.reservationName || people[0].name,
    emergency: sosAll.length ? { number: sosAll[0], where: sosAll.length === 1 ? (countryNames.length > 1 ? "in every country on this trip" : "in " + countryNames[0]) : "in " + countryNames[0] + " (see Help for others)", note: "Free from any phone, including foreign mobiles." } : undefined,
    theme: Object.assign({ accent: ACCENTS[slug.length % ACCENTS.length] }, o.theme || {})
  };
  if (o.github) cfg.github = o.github;
  if (!cfg.groups.length) delete cfg.groups;
  if (!cfg.emergency) delete cfg.emergency;

  const files = { "trip-outline.json": o, "trip.config.json": cfg, "trip-data.json": data };
  if (L) files["lang-data.json"] = L;
  return { slug, files, warnings, data, cfg, hasLang: !!L };
}

return { makeTrip, langData, findCountry, slugify, addDays, flagOf };
});
