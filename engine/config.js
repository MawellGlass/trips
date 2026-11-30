(function () {
/*
 * config.js — loads <trip>/trip.config.json and fills in defaults so a new trip
 * only has to state what is different. Everything the engine used to hardcode for
 * Europe 2026 (names, currencies, languages, repo, colors) now comes from here.
 */
/* Works in Node (build) and in the browser (Trip Studio): file access only inside load(). */
const IS_NODE = typeof module === "object" && module.exports && typeof require === "function" && typeof window === "undefined";
const fs = IS_NODE ? require("fs") : null;
const path = IS_NODE ? require("path") : null;

const CURRENCY_INFO = {
  USD: ["$", "US dollar"], EUR: ["€", "Euro"], GBP: ["£", "British pound"], CHF: ["CHF ", "Swiss franc"],
  JPY: ["¥", "Japanese yen"], CAD: ["C$", "Canadian dollar"], AUD: ["A$", "Australian dollar"],
  MXN: ["MX$", "Mexican peso"], NZD: ["NZ$", "New Zealand dollar"], SEK: ["kr ", "Swedish krona"],
  NOK: ["kr ", "Norwegian krone"], DKK: ["kr ", "Danish krone"], ISK: ["kr ", "Icelandic króna"],
  CZK: ["Kč ", "Czech koruna"], HUF: ["Ft ", "Hungarian forint"], PLN: ["zł ", "Polish złoty"],
  THB: ["฿", "Thai baht"], KRW: ["₩", "Korean won"], CNY: ["¥", "Chinese yuan"], HKD: ["HK$", "Hong Kong dollar"],
  SGD: ["S$", "Singapore dollar"], INR: ["₹", "Indian rupee"], ZAR: ["R ", "South African rand"],
  BRL: ["R$", "Brazilian real"], TRY: ["₺", "Turkish lira"], AED: ["AED ", "UAE dirham"], ILS: ["₪", "Israeli shekel"],
  CRC: ["₡", "Costa Rican colón"], COP: ["COL$", "Colombian peso"], PEN: ["S/ ", "Peruvian sol"], ARS: ["AR$", "Argentine peso"],
  EGP: ["E£", "Egyptian pound"], MAD: ["MAD ", "Moroccan dirham"], VND: ["₫", "Vietnamese dong"], IDR: ["Rp ", "Indonesian rupiah"],
  PHP: ["₱", "Philippine peso"], MYR: ["RM ", "Malaysian ringgit"], TWD: ["NT$", "Taiwan dollar"]
};

const TAXI_DEFAULT = {
  fr: ["Bonjour ! À cette adresse, s'il vous plaît :", "Hello! To this address, please:"],
  it: ["Buongiorno! A questo indirizzo, per favore:", "Hello! To this address, please:"],
  de: ["Guten Tag! Bitte zu dieser Adresse:", "Hello! To this address, please:"],
  es: ["¡Hola! A esta dirección, por favor:", "Hello! To this address, please:"],
  pt: ["Olá! Para este endereço, por favor:", "Hello! To this address, please:"],
  nl: ["Hallo! Naar dit adres, alstublieft:", "Hello! To this address, please:"],
  ja: ["こんにちは。この住所までお願いします。", "Hello! To this address, please:"],
  ko: ["안녕하세요. 이 주소로 가 주세요.", "Hello! To this address, please:"],
  zh: ["你好！请到这个地址。", "Hello! To this address, please:"],
  el: ["Γεια σας! Σε αυτή τη διεύθυνση, παρακαλώ:", "Hello! To this address, please:"],
  en: ["Hi! To this address, please:", ""]
};

const EMPTY_LANG = { langs: {}, cats: [], phrases: [], tips: {}, menu: {}, tools: [] };

/* Symbol + English name for ANY ISO 4217 code: hand-tuned table first, then the browser/Node Intl data. */
function curInfo(code) {
  if (CURRENCY_INFO[code]) return CURRENCY_INFO[code];
  let sym = code + " ", name = code;
  try {
    const parts = new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(1);
    const p = parts.find(x => x.type === "currency"); if (p && p.value) sym = /^[A-Z]{3}$/.test(p.value) ? p.value + " " : p.value;
  } catch (e) {}
  try { name = new Intl.DisplayNames(["en"], { type: "currency" }).of(code) || code; } catch (e) {}
  return [sym, name];
}

function slugify(s) { return String(s || "trip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trip"; }

function hexToRgb(hex) {
  const m = String(hex).replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}
function shade(hex, f) {
  const c = hexToRgb(hex); if (!c) return hex;
  return "#" + c.map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))
    .toString(16).padStart(2, "0")).join("");
}

function loadLang(dir) {
  const js = path.join(dir, "lang-data.js"), json = path.join(dir, "lang-data.json");
  let L = null;
  if (fs.existsSync(js)) L = require(js);
  else if (fs.existsSync(json)) L = JSON.parse(fs.readFileSync(json, "utf8"));
  return Object.assign({}, EMPTY_LANG, L || {});
}

function loadGames(dir) {
  const p = path.join(dir, "games-data.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
}

function load(dir) {
  const p = path.join(dir, "trip.config.json");
  const raw = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
  const data = JSON.parse(fs.readFileSync(path.join(dir, "trip-data.json"), "utf8"));
  return normalize(raw, data, loadLang(dir), loadGames(dir));
}

/* Pure: raw trip.config.json + trip-data + phrasebook + games-data -> full config with defaults. */
function normalize(raw, data, lang, games) {
  raw = raw || {}; data = data || {};
  const meta = data.meta || {};
  const c = Object.assign({}, raw);

  c.appName = c.appName || meta.title || "My Trip";
  c.slug = slugify(c.slug || c.appName);
  c.fullName = c.fullName || c.appName;
  c.storagePrefix = c.storagePrefix || (c.slug.replace(/-/g, "").slice(0, 10) + "_");

  // People: any number, optionally organized into groups (families/couples/teams).
  // trip.config.json may use "people" (+ "groups") or the older "travelers" list.
  const rawPeople = (c.people && c.people.length ? c.people : (c.travelers && c.travelers.length ? c.travelers : [{ id: "me", name: "Me" }]));
  const used = {};
  const tv = rawPeople.map((t, i) => {
    let id = slugify(t.id || t.name || ("p" + (i + 1))).replace(/-/g, "") || ("p" + (i + 1));
    while (used[id]) id += "2"; used[id] = 1;
    return { id, name: t.name || t.id || ("Traveler " + (i + 1)), diet: t.diet || "", group: t.group ? slugify(t.group).replace(/-/g, "") : "", emoji: t.emoji || "" };
  });
  let groups = (c.groups || []).map(g => typeof g === "string" ? { id: slugify(g).replace(/-/g, ""), name: g } : { id: slugify(g.id || g.name).replace(/-/g, ""), name: g.name || g.id });
  tv.forEach(p => { if (p.group && !groups.some(g => g.id === p.group)) groups.push({ id: p.group, name: (rawPeople.find(r => slugify(r.group || "").replace(/-/g, "") === p.group) || {}).group || p.group }); });
  groups = groups.filter(g => tv.some(p => p.group === g.id));
  c.people = tv;
  c.groups = groups;
  // Cost splitting (who paid / who owes whom): on by default when 2+ groups share a trip.
  c.splitCosts = c.splitCosts != null ? !!c.splitCosts : groups.length > 1;
  c.splitUnits = groups.length > 1 ? "groups" : "people";
  c.travelers = tv;
  c.solo = tv.length === 1;
  c.travelerLabel = c.travelerLabel || (groups.length > 1 ? groups.map(g => g.name).join(" + ") : tv.map(t => t.name).join(" + "));

  // Currencies: home + any foreign ones. Each may be a code string or {code,symbol,name,where}.
  c.homeCurrency = c.homeCurrency || (data.budget && data.budget.baseCurrency) || "USD";
  c.homeCurrencyName = c.homeCurrencyName || curInfo(c.homeCurrency)[1];
  const curs = (c.currencies || []).map(x => typeof x === "string" ? { code: x } : x).filter(x => x.code && x.code !== c.homeCurrency);
  c.currencies = curs.map(x => {
    const info = curInfo(x.code);
    return { code: x.code, symbol: x.symbol || info[0], name: x.name || info[1], where: x.where || "" };
  });
  c.symbols = {};
  [{ code: c.homeCurrency }].concat(c.currencies).forEach(x => {
    c.symbols[x.code] = x.symbol || curInfo(x.code)[0];
  });
  c.fallbackRates = Object.assign({ [c.homeCurrency]: 1 }, c.fallbackRates || {});

  // Languages: city -> language code (drives taxi card, reservation scripts, phrase auto-pick).
  c.cityLang = c.cityLang || {};
  c.langRules = c.langRules || Object.entries(c.cityLang).map(([city, lg]) => [city, lg]);
  c.reservationLang = c.reservationLang || c.cityLang;
  c.taxiLang = c.taxiLang || Object.fromEntries(Object.entries(c.cityLang).map(([k, v]) => [k, v === "ch" ? "de" : v]));
  c.reservationName = c.reservationName || tv[0].name;
  const dietTs = tv.filter(t => t.diet);
  c.dietName = c.dietName != null ? c.dietName : (dietTs.length > 2 ? "Diet" : dietTs.map(t => t.name).join(" & "));
  c.diets = dietTs.map(t => ({ name: t.name, diet: t.diet }));
  const month = meta.startDate ? new Date(meta.startDate + "T12:00:00").toLocaleString("en-US", { month: "long" }) : "";
  c.aboutUs = c.aboutUs || ("a tourist there" + (month ? " in " + month : "") + (tv.length === 2 ? " traveling with " + tv[1].name : tv.length > 2 ? " traveling in a group of " + tv.length : ""));
  c.languageSkill = c.languageSkill || {};
  c.taxi = Object.assign({}, TAXI_DEFAULT, c.taxi || {});
  c.cityNotes = c.cityNotes || {};
  c.weatherFallback = c.weatherFallback || {};
  c.bookingLinks = c.bookingLinks || [];

  // GitHub Pages hosting + write-back (optional: without it the app runs from the baked data).
  const gh = c.github || {};
  // In the multi-trip site, data lives at trips/<slug>/ (dir); a single-trip repo keeps it at the root.
  const ghDir = gh.dir != null ? String(gh.dir).replace(/^\/+|\/+$/g, "") : "";
  c.github = gh.owner && gh.repo ? { owner: gh.owner, repo: gh.repo, branch: gh.branch || "main", dir: ghDir, path: (ghDir ? ghDir + "/" : "") + "trip-data.json", state: (ghDir ? ghDir + "/" : "") + "shared-state.json" } : null;
  c.siteUrl = c.siteUrl || (c.github ? "https://" + c.github.owner.toLowerCase() + ".github.io/" + c.github.repo + "/" + (gh.site != null ? gh.site : "") : "");

  const th = c.theme || {};
  c.theme = {
    accent: th.accent || "#b11f4b",
    accentHover: th.accentHover || shade(th.accent || "#b11f4b", -0.13),
    accentDark: th.accentDark || (th.accent ? shade(th.accent, 0.45) : "#fd8ea1"),
    background: th.background || "#f7f4ef"
  };
  c.theme.accentDarkHover = th.accentDarkHover || (th.accentDark || th.accent ? shade(c.theme.accentDark, -0.06) : "#fb7b91");

  c.hideTabs = c.hideTabs || [];
  c.__lang = Object.assign({}, EMPTY_LANG, lang || {});
  c.__games = games || {};
  // Phrase packs can carry a taxi line and panic-attack lines per language.
  const LT = c.__lang.taxi || {};
  Object.keys(LT).forEach(k => { if (!(raw.taxi && raw.taxi[k])) c.taxi[k] = [LT[k], "Hello! To this address, please:"]; });
  c.calmPhrases = {};
  const LC = c.__lang.calm || {};
  Object.keys(LC).forEach(k => { const L = c.__lang.langs[k] || {}; c.calmPhrases[k] = { flag: L.flag || "", name: L.english || L.name || k, lang: L.tts || k, l: LC[k] }; });
  if (!c.__lang.phrases.length && c.hideTabs.indexOf("lang") < 0) c.hideTabs.push("lang");
  if (!c.currencies.length && c.hideTabs.indexOf("fx") < 0) c.hideTabs.push("fx");
  if (!c.github && c.hideTabs.indexOf("edit") < 0) c.hideTabs.push("edit");
  return c;
}

const API = { load, normalize, slugify, curInfo, CURRENCY_INFO, shade };
if (typeof module === "object" && module.exports) module.exports = API;
else (typeof self !== "undefined" ? self : this).TripConfig = API;

})();
