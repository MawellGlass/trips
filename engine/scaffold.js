/*
 * scaffold.js — Node wrapper around scaffold-core.js (the same code Trip Studio runs in the browser).
 * Loads the reference data (countries, city languages, phrase packs) from disk and writes the trip folder.
 */
const fs = require("fs");
const path = require("path");
const core = require("./scaffold-core.js");

function loadRef() {
  const E = __dirname, P = path.join(E, "phrase-packs");
  const packs = {};
  fs.readdirSync(P).filter(f => /^[a-z]{2,3}\.json$/.test(f)).forEach(f => { packs[f.replace(".json", "")] = JSON.parse(fs.readFileSync(path.join(P, f), "utf8")); });
  return {
    countries: JSON.parse(fs.readFileSync(path.join(E, "countries.json"), "utf8")),
    cityLang: JSON.parse(fs.readFileSync(path.join(E, "city-lang.json"), "utf8")),
    core: JSON.parse(fs.readFileSync(path.join(P, "_core.json"), "utf8")),
    packs
  };
}

function scaffold(outline, tripsDir, opts) {
  opts = opts || {};
  const r = core.makeTrip(outline, loadRef());
  const dir = path.join(tripsDir, r.slug);
  if (fs.existsSync(path.join(dir, "trip-data.json")) && !opts.force) throw new Error("trips/" + r.slug + " already exists (use --force to overwrite)");
  fs.mkdirSync(dir, { recursive: true });
  Object.keys(r.files).forEach(f => fs.writeFileSync(path.join(dir, f), JSON.stringify(r.files[f], null, f === "lang-data.json" ? 1 : 2) + "\n"));
  r.warnings.forEach(w => console.log("  ⚠ " + w));
  return { dir, slug: r.slug, data: r.data, cfg: r.cfg, hasLang: r.hasLang };
}

module.exports = { scaffold, loadRef, countryOf: (name) => core.findCountry(loadRef().countries, name), addDays: core.addDays };
