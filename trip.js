#!/usr/bin/env node
/*
 * trip.js — Trip Planner v2 command line.
 *
 *   node trip.js new                      guided questions -> new trip folder (then builds it)
 *   node trip.js new --outline file.json  same, from a written outline (see templates/trip-outline.example.json)
 *   node trip.js check   <trip>           validate the trip files (errors block a build)
 *   node trip.js build   <trip>           check + build trips/<trip>/dist (website + Word doc)
 *   node trip.js preview <trip> [port]    serve dist/ locally and print the URL
 *   node trip.js geocode <trip>           look up city coordinates for the weather forecast
 *   node trip.js rates   <trip>           refresh the offline-fallback exchange rates
 *   node trip.js studio [port]            run Trip Studio on this computer (edit trips in the browser)
 *   node trip.js build-all                rebuild every trip app in place (after engine changes)
 *   node trip.js list                     list trips
 *
 * <trip> is the folder name under trips/ (e.g. europe-2026) or a path.
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const ROOT = __dirname;
const TRIPS = path.join(ROOT, "trips");
const [cmd, ...args] = process.argv.slice(2);

function tripDir(name) {
  if (!name) { console.error("Which trip? e.g. node trip.js " + cmd + " europe-2026\nTrips: " + listTrips().join(", ")); process.exit(1); }
  const p = fs.existsSync(path.join(TRIPS, name)) ? path.join(TRIPS, name) : path.resolve(name);
  if (!fs.existsSync(path.join(p, "trip-data.json"))) { console.error("No trip-data.json in " + p); process.exit(1); }
  return p;
}
function listTrips() { return fs.existsSync(TRIPS) ? fs.readdirSync(TRIPS).filter(d => fs.existsSync(path.join(TRIPS, d, "trip-data.json"))) : []; }
function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }

function check(dir, quiet) {
  const { validate } = require("./engine/validate.js");
  const r = validate(dir);
  if (!quiet || r.errors.length) {
    r.errors.forEach(e => console.log("  ✖ " + e));
    r.warnings.forEach(w => console.log("  ⚠ " + w));
  }
  console.log((r.errors.length ? "✖ " : "✓ ") + path.basename(dir) + ": " + r.errors.length + " error(s), " + r.warnings.length + " warning(s)");
  return r;
}

function build(dir) {
  const r = check(dir, true);
  if (r.errors.length) { console.log("Fix the errors above, then build again."); process.exit(1); }
  const res = spawnSync(process.execPath, ["--no-warnings", path.join(ROOT, "engine", "build.js"), dir], { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status || 1);
}

async function rates(dir) {
  const cfgPath = path.join(dir, "trip.config.json"), dataPath = path.join(dir, "trip-data.json");
  const cfg = fs.existsSync(cfgPath) ? readJson(cfgPath) : {};
  const home = cfg.homeCurrency || "USD";
  const codes = (cfg.currencies || []).map(c => typeof c === "string" ? c : c.code).filter(c => c !== home);
  if (!codes.length) { console.log("  (no foreign currencies — nothing to look up)"); return; }
  try {
    const j = await (await fetch("https://open.er-api.com/v6/latest/" + home)).json();
    if (j.result !== "success") throw new Error("rate service said " + j.result);
    const data = readJson(dataPath);
    cfg.fallbackRates = cfg.fallbackRates || {}; data.budget.rates = data.budget.rates || { [home]: 1 };
    codes.forEach(c => { if (j.rates[c]) { cfg.fallbackRates[c] = +j.rates[c].toPrecision(4); data.budget.rates[c] = +(1 / j.rates[c]).toPrecision(4); } });
    cfg.fallbackRatesDate = data.budget.ratesDate = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");
    console.log("  💱 " + codes.map(c => "1 " + c + " = " + data.budget.rates[c] + " " + home).join(" · ") + "  (saved as offline fallback)");
  } catch (e) { console.log("  (couldn't fetch exchange rates — " + e.message + "; the app fetches live rates when online)"); }
}

async function geocode(dir) {
  const cfgPath = path.join(dir, "trip.config.json");
  const cfg = fs.existsSync(cfgPath) ? readJson(cfgPath) : {};
  const data = readJson(path.join(dir, "trip-data.json"));
  cfg.weatherFallback = cfg.weatherFallback || {};
  let n = 0;
  for (const s of data.segments || []) {
    if (cfg.weatherFallback[s.city]) continue;
    try {
      const u = "https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=" + encodeURIComponent(s.city);
      const j = await (await fetch(u)).json();
      const hit = (j.results || []).find(x => !s.country || String(x.country).toLowerCase() === String(s.country).toLowerCase()) || (j.results || [])[0];
      if (hit) { cfg.weatherFallback[s.city] = [Math.round(hit.latitude * 1e4) / 1e4, Math.round(hit.longitude * 1e4) / 1e4]; n++; console.log("  📍 " + s.city + " → " + cfg.weatherFallback[s.city].join(", ")); }
      else console.log("  ? " + s.city + ": not found");
    } catch (e) { console.log("  (offline? skipped " + s.city + ")"); break; }
  }
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
  console.log("✓ " + n + " city location(s) saved to trip.config.json (weatherFallback) for the forecast.");
}

function preview(dir, port) {
  const dist = path.join(dir, "dist");
  if (!fs.existsSync(path.join(dist, "index.html"))) build(dir);
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  port = Number(port) || 8790;
  http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    const f = path.join(dist, path.normalize(p));
    if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(f).pipe(res);
  }).listen(port, "127.0.0.1", () => console.log("Previewing " + path.basename(dir) + " at http://127.0.0.1:" + port + "/  (Ctrl+C to stop)\nTip: add ?asof=YYYY-MM-DD to see the app as it will look on a trip day."));
}

async function interview() {
  const rl = require("readline").createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const queue = []; let waiting = null, closed = false;
  rl.on("line", l => { if (waiting) { const w = waiting; waiting = null; w(l); } else queue.push(l); });
  rl.on("close", () => { closed = true; if (waiting) { const w = waiting; waiting = null; w(""); } });
  const ask = (q, def) => new Promise(res => {
    process.stdout.write(q + (def ? " [" + def + "]" : "") + ": ");
    const done = l => { if (!process.stdin.isTTY) process.stdout.write(String(l) + "\n"); res(String(l).trim() || def || ""); };
    if (queue.length) done(queue.shift()); else if (closed) done(""); else waiting = done;
  });
  console.log("\n✈️  New trip — a few questions, then everything else is generated for you to fill in.\n");
  const o = {};
  o.name = await ask("Trip name (e.g. Japan 2027)");
  const tv = (await ask("Traveler names, comma-separated (any number)")).split(",").map(s => s.trim()).filter(Boolean);
  o.people = [];
  for (const t of tv) {
    const group = tv.length > 2 ? await ask("  Group/family for " + t + " (Enter for none)") : "";
    const diet = await ask("  Any diet or allergy for " + t + "? (Enter to skip)");
    const p = { name: t }; if (group) p.group = group; if (diet) p.diet = diet; o.people.push(p);
  }
  o.start = await ask("Departure date from home (YYYY-MM-DD)");
  o.overnightFlight = /^y/i.test(await ask("Overnight flight (arrive the next day)? y/n", "y"));
  o.homeAirport = await ask("Home airport / city", "PHL");
  o.homeCurrency = (await ask("Home currency", "USD")).toUpperCase();
  console.log("\nRoute — one stop per line as:  City, Country, nights   (blank line when done)");
  o.route = [];
  for (;;) {
    const line = await ask("  Stop " + (o.route.length + 1));
    if (!line) break;
    const [city, country, nights] = line.split(",").map(s => s.trim());
    if (!city || !nights || isNaN(+nights)) { console.log("    ↳ format: Kyoto, Japan, 3"); continue; }
    o.route.push({ city, country: country || "", nights: +nights });
  }
  const gh = await ask("GitHub Pages repo to publish to, as owner/repo (Enter to skip for now)");
  if (gh && gh.indexOf("/") > 0) { const [owner, repo] = gh.split("/"); o.github = { owner, repo, branch: "main" }; }
  rl.close();
  return o;
}

(async () => {
  if (cmd === "list" || !cmd) {
    console.log("Trips:\n" + listTrips().map(t => {
      try { const d = readJson(path.join(TRIPS, t, "trip-data.json")).meta; return "  " + t.padEnd(22) + d.startDate + " → " + d.endDate + "  " + d.title; } catch (e) { return "  " + t; }
    }).join("\n"));
    if (!cmd) console.log("\nCommands: new · check <trip> · build <trip> · preview <trip> · geocode <trip> · rates <trip> · list");
    return;
  }
  if (cmd === "new") {
    const i = args.indexOf("--outline");
    const o = i >= 0 ? readJson(path.resolve(args[i + 1])) : await interview();
    const { scaffold } = require("./engine/scaffold.js");
    const r = scaffold(o, TRIPS, { force: args.includes("--force") });
    console.log("\n✓ Created trips/" + r.slug + "/  (" + r.data.segments.length + " stops, " + r.data.days.length + " days" + (r.hasLang ? ", phrasebook included" : "") + ")");
    if (!args.includes("--no-geocode")) { await geocode(r.dir); await rates(r.dir); }
    build(r.dir);
    console.log("\nNext: fill in trips/" + r.slug + "/trip-data.json as you book things, then: node trip.js build " + r.slug + "\nPreview: node trip.js preview " + r.slug);
    return;
  }
  if (cmd === "check") { const r = check(tripDir(args[0])); process.exit(r.errors.length ? 1 : 0); }
  if (cmd === "studio") return require("./engine/site.js").startStudio(ROOT, args[0]);
  if (cmd === "build-all") process.exit(require("./engine/site.js").buildAll(ROOT) ? 0 : 1);
  if (cmd === "build") return build(tripDir(args[0]));
  if (cmd === "geocode") return geocode(tripDir(args[0]));
  if (cmd === "rates") return rates(tripDir(args[0]));
  if (cmd === "preview") return preview(tripDir(args[0]), args[1]);
  console.error("Unknown command '" + cmd + "'. Try: node trip.js");
  process.exit(1);
})().catch(e => { console.error("✖ " + e.message); process.exit(1); });
