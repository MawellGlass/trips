/*
 * site.js — the repo IS the website (GitHub Pages serves it as-is, no build server):
 *   index.html + studio/     Trip Studio
 *   engine/                  shared runtime (renderer, packs, countries, icons)
 *   trips/<slug>/            trip source files (edited by Studio)
 *   <slug>/                  the built trip app (index.html, sw.js, manifest, trip-data.json)
 *   trips.json, site.json    trip list + which GitHub repo this site lives in
 * Trip Studio (in the browser) rebuilds <slug>/ on every save; Node does the same here for local use.
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const TRIP_FILES = ["trip.config.json", "trip-data.json", "lang-data.json", "games-data.json", "trip-outline.json", "gate.json"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
const RESERVED = ["engine", "studio", "trips", "templates", "assets", "api"];
const ASSET_BASE = "../engine/assets/";

function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
function siteInfo(root) { const p = path.join(root, "site.json"); return fs.existsSync(p) ? readJson(p) : {}; }
function listTrips(root) {
  const T = path.join(root, "trips");
  return fs.existsSync(T) ? fs.readdirSync(T).filter(d => SLUG.test(d) && RESERVED.indexOf(d) < 0 && fs.existsSync(path.join(T, d, "trip-data.json"))).sort() : [];
}
function packCodes(root) { return fs.readdirSync(path.join(root, "engine", "phrase-packs")).filter(f => /^[a-z]{2,3}\.json$/.test(f)).map(f => f.slice(0, -5)).sort(); }
function summary(root, slug) {
  const dir = path.join(root, "trips", slug);
  try {
    const d = readJson(path.join(dir, "trip-data.json")), m = d.meta || {};
    const c = fs.existsSync(path.join(dir, "trip.config.json")) ? readJson(path.join(dir, "trip.config.json")) : {};
    const people = c.people || c.travelers || [];
    return { slug, title: m.title || slug, subtitle: m.subtitle || "", start: m.startDate || "", end: m.endDate || "", nights: m.nights || 0,
      people: people.map(p => p.name), groups: (c.groups || []).map(g => g.name || g), accent: (c.theme && c.theme.accent) || "#b11f4b",
      built: fs.existsSync(path.join(root, slug, "index.html")) };
  } catch (e) { return { slug, title: slug, error: e.message }; }
}
function readTrip(root, slug) {
  const dir = path.join(root, "trips", slug), files = {};
  TRIP_FILES.forEach(f => { const p = path.join(dir, f); if (fs.existsSync(p)) files[f] = readJson(p); });
  const js = path.join(dir, "lang-data.js");
  if (!files["lang-data.json"] && fs.existsSync(js)) { delete require.cache[require.resolve(js)]; files["lang-data.json"] = require(js); }
  return files;
}
/* Build one trip's app into <root>/<slug>/ (the published location). */
function buildOne(root, slug) {
  const { validate } = require("./validate.js");
  const r = validate(path.join(root, "trips", slug));
  if (r.errors.length) return { ok: false, log: r.errors.map(e => "✖ " + e).join("\n") };
  const site = siteInfo(root), env = { TRIP_PASSCODE: "", TRIP_NO_DOCX: "1", TRIP_ASSET_BASE: ASSET_BASE };
  if (site.owner && site.repo) { env.TRIP_SITE_REPO = site.owner + "/" + site.repo; env.TRIP_SITE_BRANCH = site.branch || "main"; }
  const res = spawnSync(process.execPath, ["--no-warnings", path.join(root, "engine", "build.js"), path.join(root, "trips", slug), path.join(root, slug)],
    { env: Object.assign({}, process.env, env), encoding: "utf8" });
  return { ok: res.status === 0, log: (res.stdout || "") + (res.stderr || ""), warnings: r.warnings };
}
function writeIndexes(root) {
  fs.writeFileSync(path.join(root, "trips.json"), JSON.stringify(listTrips(root).map(s => summary(root, s)), null, 1) + "\n");
  fs.writeFileSync(path.join(root, "engine", "phrase-packs", "index.json"), JSON.stringify(packCodes(root)) + "\n");
  fs.writeFileSync(path.join(root, ".nojekyll"), "");
}
/* Rebuild every trip app in place + the indexes (run before publishing engine changes). */
function buildAll(root) {
  const out = listTrips(root).map(slug => { const r = buildOne(root, slug); console.log((r.ok ? "✓ " : "✖ ") + slug + (r.ok ? "" : "\n" + r.log)); return r.ok; });
  writeIndexes(root);
  console.log("Built " + out.filter(Boolean).length + "/" + out.length + " trip apps in place; trips.json updated.");
  return out.every(Boolean);
}

/* ---------------- local Trip Studio server (serves the folder like GitHub Pages does, plus a save API) ---------------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
function send(res, code, body, type) { res.writeHead(code, { "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(typeof body === "string" ? body : JSON.stringify(body)); }
function sendFile(res, f) { if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, { error: "not found" }); res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); fs.createReadStream(f).pipe(res); }
function body(req) { return new Promise((ok, bad) => { let b = ""; req.on("data", c => { b += c; if (b.length > 2e7) req.destroy(); }); req.on("end", () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(e); } }); }); }
function inside(base, rel) { const f = path.resolve(base, "." + path.sep + decodeURIComponent(rel)); return f.startsWith(path.resolve(base)) ? f : null; }

function startStudio(root, port) {
  port = Number(port) || 8790;
  writeIndexes(root);
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://x"), p = u.pathname;
      if (p === "/api/ping") return send(res, 200, { mode: "local", root, trips: listTrips(root).length });
      if (p === "/api/trips" && req.method === "GET") return send(res, 200, listTrips(root).map(s => summary(root, s)));
      let m = p.match(/^\/api\/trip\/([a-z0-9-]+)$/);
      if (m) {
        const slug = m[1]; if (!SLUG.test(slug) || RESERVED.indexOf(slug) >= 0) return send(res, 400, { error: "That trip id is reserved or invalid." });
        const dir = path.join(root, "trips", slug);
        if (req.method === "GET") return fs.existsSync(path.join(dir, "trip-data.json")) ? send(res, 200, { slug, files: readTrip(root, slug) }) : send(res, 404, { error: "no such trip" });
        if (req.method === "PUT") {
          const b = await body(req);
          if (b.create && fs.existsSync(path.join(dir, "trip-data.json"))) return send(res, 409, { error: "A trip called '" + slug + "' already exists." });
          fs.mkdirSync(dir, { recursive: true });
          Object.keys(b.files || {}).forEach(f => {
            if (TRIP_FILES.indexOf(f) < 0) return;
            if (b.files[f] === null) { fs.rmSync(path.join(dir, f), { force: true }); return; }
            fs.writeFileSync(path.join(dir, f), JSON.stringify(b.files[f], null, f === "lang-data.json" ? 1 : 2) + "\n");
            if (f === "lang-data.json" && fs.existsSync(path.join(dir, "lang-data.js"))) fs.renameSync(path.join(dir, "lang-data.js"), path.join(dir, "lang-data.js.bak"));
          });
          const r = buildOne(root, slug); writeIndexes(root);
          return send(res, 200, Object.assign({ saved: true }, r));
        }
      }
      m = p.match(/^\/api\/pack\/([a-z]{2,3})$/);
      if (m && req.method === "PUT") { const b = await body(req); fs.writeFileSync(path.join(root, "engine", "phrase-packs", m[1] + ".json"), JSON.stringify(b.pack, null, 1) + "\n"); writeIndexes(root); return send(res, 200, { saved: true }); }
      if (/^\/[a-z0-9-]+$/.test(p) && fs.existsSync(path.join(root, p.slice(1), "index.html"))) { res.writeHead(302, { Location: p + "/" }); return res.end(); }
      const f = inside(root, p.endsWith("/") ? p.slice(1) + "index.html" : p.slice(1));
      if (!f || /[\\/]\.git([\\/]|$)/.test(f)) return send(res, 403, {});
      return sendFile(res, f);
    } catch (e) { send(res, 500, { error: e.message }); }
  });
  server.listen(port, "127.0.0.1", () => console.log("Trip Studio running at http://127.0.0.1:" + port + "/  (Ctrl+C to stop)\nTrips are read from and saved to " + path.join(root, "trips")));
  return server;
}

module.exports = { buildAll, buildOne, startStudio, listTrips, summary, readTrip, writeIndexes, RESERVED };
