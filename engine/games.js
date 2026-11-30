(function () {
/*
 * games.js — composes the content for the 🎲 Games tab at build time.
 * Order of precedence (per dataset):  <trip>/games-data.json  >  generated-from-trip  >  engine/games-defaults.json
 * A trip can also ADD to the defaults instead of replacing them:  { "add": { "WYR": [...], "WORDS": { "Food & drink": [...] } } }
 */
const IS_NODE = typeof module === "object" && module.exports && typeof require === "function" && typeof window === "undefined";
const fs = IS_NODE ? require("fs") : null;
const path = IS_NODE ? require("path") : null;

const WORLD_CITIES = ["Tokyo", "Paris", "New York", "Rome", "Cairo", "Sydney", "Rio de Janeiro", "Cape Town", "Bangkok", "Istanbul", "Lisbon", "Mexico City"];

function uniq(a) { return Array.from(new Set(a.filter(Boolean))); }
function fmt(iso) { return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
function others(list, correct, n) {
  // deterministic distractors: the items following `correct` in the list, wrapping around
  const pool = list.filter(x => x !== correct), i = Math.max(0, list.indexOf(correct));
  const out = [];
  for (let k = 0; k < pool.length && out.length < n; k++) out.push(pool[(i + k) % pool.length]);
  return out;
}

/* Trip Trivia questions generated from the itinerary itself. */
function autoTrivia(data) {
  const Q = [], src = "From your own itinerary.";
  const segs = (data.segments || []).filter(s => s.city);
  const cities = uniq(segs.map(s => s.city));
  segs.forEach(s => {
    const n = Number(s.nights);
    if (n > 0) {
      const w = uniq([n + 1, n > 1 ? n - 1 : n + 2, n + 2, n + 3].filter(x => x !== n)).slice(0, 3);
      Q.push({ q: "🧳 How many nights are we spending in " + s.city + "?", a: [String(n)].concat(w.map(String)), f: src });
    }
  });
  if (cities.length >= 4) {
    for (let i = 0; i < segs.length - 1; i++) {
      const nxt = segs[i + 1].city; if (nxt === segs[i].city) continue;
      Q.push({ q: "🧳 Where do we go right after " + segs[i].city + "?", a: [nxt].concat(others(cities.filter(c => c !== segs[i].city), nxt, 3)), f: src });
    }
    const ins = segs.filter(s => s.checkin).map(s => fmt(s.checkin));
    if (uniq(ins).length >= 4) segs.forEach(s => { if (s.checkin) Q.push({ q: "🧳 What date do we arrive in " + s.city + "?", a: [fmt(s.checkin)].concat(others(uniq(ins), fmt(s.checkin), 3)), f: src }); });
  }
  const hotels = (data.hotels || []).filter(h => h.name && h.city && !/tbd|to book|^—$/i.test(h.name));
  const hn = uniq(hotels.map(h => h.name));
  if (hn.length >= 4) hotels.forEach(h => Q.push({ q: "🧳 Where are we staying in " + h.city + "?", a: [h.name].concat(others(hn, h.name, 3)), f: src }));
  if (cities.length >= 4) {
    (data.dining || []).filter(d => d.status === "booked" && d.name && d.city).slice(0, 10).forEach(d => {
      const c = cities.find(x => String(d.city).indexOf(x) >= 0) || d.city;
      if (cities.indexOf(c) < 0) return;
      Q.push({ q: "🧳 Our reservation at " + d.name.split(" (")[0] + " is in…", a: [c].concat(others(cities, c, 3)), f: src });
    });
  }
  if (data.meta && Number(data.meta.nights) > 2) {
    const n = Number(data.meta.nights);
    Q.push({ q: "🧳 How many nights is the whole trip?", a: [String(n), String(n - 2), String(n + 1), String(n + 3)], f: src });
  }
  return Q;
}

/* Phrase Duel deck built from the trip's phrasebook (lang-data). */
function phraseDeck(LANG) {
  const langs = Object.keys(LANG.langs || {}).filter(k => !LANG.langs[k].base);
  const EN = { fr: "French", it: "Italian", de: "German", es: "Spanish", pt: "Portuguese", nl: "Dutch", ja: "Japanese", ko: "Korean", zh: "Chinese", el: "Greek", tr: "Turkish", th: "Thai", vi: "Vietnamese", hr: "Croatian", cs: "Czech", pl: "Polish", hu: "Hungarian", sv: "Swedish", da: "Danish", no: "Norwegian", is: "Icelandic", ar: "Arabic", he: "Hebrew" };
  const clean = t => String(t || "").split(" (")[0].trim();
  const PH = (LANG.phrases || []).filter(p => p.en && langs.every(l => Array.isArray(p[l]) && p[l][0]))
    .map(p => { const o = { en: clean(p.en) }; langs.forEach(l => { o[l] = clean(p[l][0]); }); return o; });
  const PH_LANG = {};
  langs.forEach(l => { const L = LANG.langs[l]; PH_LANG[l] = (L.flag ? L.flag + " " : "") + (L.english || EN[l] || L.name); });
  return { PH, PH_LANG };
}

/* defaults: the parsed games-defaults.json (browser) or anything else to read it from disk (Node). */
function compose(defaults, data, LANG, CFG) {
  const D = JSON.parse(JSON.stringify((defaults && typeof defaults === "object") ? defaults : JSON.parse(fs.readFileSync(path.join(__dirname, "games-defaults.json"), "utf8"))));
  const T = CFG.__games || {};
  const G = {};
  Object.keys(D).forEach(k => { G[k] = T[k] != null ? T[k] : D[k]; });
  Object.keys(T).forEach(k => { if (G[k] == null && k !== "add") G[k] = T[k]; });

  // Cities on this trip feed Hangman / Heads Up / 20 Questions.
  const tripCities = uniq((data.segments || []).map(s => s.city).concat(...(data.days || []).map(d => d.cities || [])));
  G.WORDS = Object.assign({}, D.WORDS, { "City or place": tripCities.length >= 3 ? tripCities : tripCities.concat(WORLD_CITIES) }, T.WORDS || {});

  const flags = {};
  (data.segments || []).forEach(s => { if (s.flag && s.city) flags[s.city] = s.flag; });
  G.CITY_FLAG = Object.assign(flags, T.CITY_FLAG || {});

  if (!T.PH) { const pd = phraseDeck(LANG); G.PH = pd.PH; G.PH_LANG = pd.PH_LANG; }

  G.TRIV = (T.TRIV || D.TRIV).concat(T.autoTrivia === false ? [] : autoTrivia(data));

  // "add" merges extra items into whatever is in place.
  const add = T.add || {};
  Object.keys(add).forEach(k => {
    if (Array.isArray(add[k])) G[k] = (G[k] || []).concat(add[k]);
    else if (add[k] && typeof add[k] === "object") {
      G[k] = Object.assign({}, G[k] || {});
      Object.keys(add[k]).forEach(s => { G[k][s] = Array.isArray(add[k][s]) ? (G[k][s] || []).concat(add[k][s]) : add[k][s]; });
    }
  });

  // Trip specials with no content are hidden instead of showing Europe content.
  const hide = [];
  if ((G.WA_PLACES || []).length < 4) hide.push("whereami");
  if ((G.PR_ITEMS || []).length < 3) hide.push("price");
  if ((G.PH || []).length < 6 || !Object.keys(G.PH_LANG || {}).length) hide.push("phrase");
  if (CFG.solo) hide.push("couples");
  G.HIDE = uniq(hide.concat(T.hide || []));
  delete G.autoTrivia; delete G.add; delete G.hide;
  return G;
}

const API = { compose, autoTrivia, phraseDeck };
if (typeof module === "object" && module.exports) module.exports = API;
else (typeof self !== "undefined" ? self : this).TripGames = API;

})();
