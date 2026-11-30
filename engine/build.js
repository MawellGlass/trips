#!/usr/bin/env node
/*
 * Trip Planner v2 engine — one trip folder in -> PWA dashboard + Word doc out.
 *   node engine/build.js trips/<trip-folder>
 * Reads  <trip>/trip.config.json  (app settings: travelers, currencies, languages, repo, theme)
 *        <trip>/trip-data.json    (the trip itself)
 *        <trip>/lang-data.js|json (optional phrasebook) · <trip>/games-data.json (optional game content)
 * Writes <trip>/dist/  (index.html, trip-data.json, sw.js, manifest, icons, <slug>-planner.docx)
 * SYNC RULE: never hand-edit dist/. Edit the trip files, then rebuild.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ENGINE = __dirname;
const TRIP_DIR = path.resolve(process.argv[2] || process.env.TRIP_DIR || ".");
if (!fs.existsSync(path.join(TRIP_DIR, "trip-data.json"))) {
  console.error("No trip-data.json in " + TRIP_DIR + "\nUsage: node engine/build.js trips/<trip-folder>");
  process.exit(1);
}
const ASSET_BASE = process.env.TRIP_ASSET_BASE || "";
const OUT = path.resolve(process.argv[3] || process.env.TRIP_OUT || path.join(TRIP_DIR, "dist"));
fs.mkdirSync(OUT, { recursive: true });
const CFG = require("./config.js").load(TRIP_DIR);
/* Multi-trip site build (GitHub Action): every trip syncs to trips/<slug>/ in the site repo. */
if (process.env.TRIP_SITE_REPO) {
  const [owner, repo] = process.env.TRIP_SITE_REPO.split("/");
  const slugDir = path.basename(TRIP_DIR), dir = "trips/" + slugDir;
  CFG.github = { owner, repo, branch: process.env.TRIP_SITE_BRANCH || "main", dir, path: dir + "/trip-data.json", state: dir + "/shared-state.json" };
  CFG.siteUrl = "https://" + owner.toLowerCase() + ".github.io/" + repo + "/" + slugDir + "/";
  CFG.hideTabs = CFG.hideTabs.filter(t => t !== "edit");
}
if (process.env.TRIP_NO_DOCX) CFG.docx = false;
const SP = CFG.storagePrefix;
const GAMES_CSS = fs.readFileSync(path.join(ENGINE, "games.css"), "utf8");
const GAMES_JS = fs.readFileSync(path.join(ENGINE, "games-client.js"), "utf8");
const CALM_CSS = fs.readFileSync(path.join(ENGINE, "calm.css"), "utf8");
const CALM_JS = fs.readFileSync(path.join(ENGINE, "calm-client.js"), "utf8");
/*
 * Passcode gate (option ①: public Pages + client-side passcode).
 * - Set TRIP_PASSCODE env var once to (re)set the passcode: a random salt + SHA-256
 *   hash are baked into the HTML and persisted to gate.json (NOT pushed to the repo).
 * - Subsequent `node build-trip.js` runs reuse gate.json, so the gate persists with
 *   no env var needed. The plaintext passcode is never written to any file.
 * - Only the salted hash ships publicly; noindex keeps it out of search engines.
 */
function loadGate() {
  const gatePath = path.join(TRIP_DIR, "gate.json");
  const envPw = process.env.TRIP_PASSCODE;
  if (envPw && envPw.trim()) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.createHash("sha256").update(salt + envPw.trim()).digest("hex");
    fs.writeFileSync(gatePath, JSON.stringify({ salt, hash }, null, 2));
    console.log("Passcode gate: updated from TRIP_PASSCODE and saved to gate.json");
    return { salt, hash };
  }
  if (fs.existsSync(gatePath)) {
    try { return JSON.parse(fs.readFileSync(gatePath, "utf8")); } catch (e) {}
  }
  console.log("Passcode gate: none set (build is ungated). Set TRIP_PASSCODE to enable.");
  return null;
}

// docx is installed globally; resolve it whether local or global.
function requireDocx() {
  try { return require("docx"); } catch (e) {}
  const globalRoot = require("child_process").execSync("npm root -g").toString().trim();
  return require(path.join(globalRoot, "docx"));
}

const DIR = TRIP_DIR;
const RENDER = require("./render.js");
const RAW_TEXT = fs.readFileSync(path.join(DIR, "trip-data.json"), "utf8");
const data = RENDER.applyChoices(JSON.parse(RAW_TEXT));
const STATUS_LABEL = RENDER.STATUS_LABEL;
const ACC_DOCX = CFG.theme.accent.replace("#", "").toUpperCase();
function fmtDate(iso) { return new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
function buildSite() {
  return RENDER.render({
    rawText: RAW_TEXT, CFG: CFG, LANG: CFG.__lang,
    GAMES_DATA: require("./games.js").compose(null, JSON.parse(RAW_TEXT), CFG.__lang, CFG),
    assets: { gamesCss: GAMES_CSS, gamesJs: GAMES_JS, calmCss: CALM_CSS, calmJs: CALM_JS },
    gate: loadGate(), tripName: path.basename(TRIP_DIR), shade: require("./config.js").shade, assetBase: ASSET_BASE
  });
}

/* ============================== PWA FILES ============================== */
function writePwaFiles() {
  const version = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
  const manifest = {
    name: CFG.fullName, short_name: CFG.appName, start_url: "./", scope: "./",
    display: "standalone", background_color: CFG.theme.background, theme_color: CFG.theme.accent,
    icons: [
      { src: ASSET_BASE + "icon-192.png", sizes: "192x192", type: "image/png" },
      { src: ASSET_BASE + "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
    ]
  };
  fs.writeFileSync(path.join(OUT, "manifest.webmanifest"), JSON.stringify(manifest, null, 2), "utf8");
  const sw = fs.readFileSync(path.join(ENGINE, "sw-template.js"), "utf8").replace("__VERSION__", version).split("__CP__").join(SP.replace(/_+$/, "")).split("__AB__").join(ASSET_BASE || "./");
  fs.writeFileSync(path.join(OUT, "sw.js"), sw, "utf8");
  if (!ASSET_BASE) for (const fn of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) {
    const own = path.join(TRIP_DIR, fn);
    fs.copyFileSync(fs.existsSync(own) ? own : path.join(ENGINE, "assets", fn), path.join(OUT, fn));
  }
  fs.copyFileSync(path.join(TRIP_DIR, "trip-data.json"), path.join(OUT, "trip-data.json"));
}

/* ================================ WORD DOC ================================ */
function buildDocx() {
  const D = requireDocx();
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
    HeadingLevel, BorderStyle, WidthType, ShadingType, AlignmentType, PageBreak, LevelFormat } = D;

  const CW = 9360; // US Letter content width
  const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (text, w, opts = {}) => new TableCell({
    borders, width: { size: w, type: WidthType.DXA },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: opts.head ? { fill: "EAE3DA", type: ShadingType.CLEAR } : undefined,
    children: String(text).split("\n").map(line => new Paragraph({
      children: [new TextRun({ text: line, bold: !!opts.head || !!opts.bold, size: opts.head ? 18 : 18,
        color: opts.color || undefined })]
    }))
  });
  const headRow = (cells, widths) => new TableRow({ children: cells.map((c, i) => cell(c, widths[i], { head: true })) });
  const row = (cells, widths, colors) => new TableRow({ children: cells.map((c, i) => cell(c, widths[i], { color: colors && colors[i] })) });
  const statusColor = s => ({ booked: "16A34A", upgrade: "0D9488", to_book: "B8860B", open: "B8860B" }[s] || "6F6F6F");
  const statusTxt = s => STATUS_LABEL[s] || s;

  const h1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
  const h2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
  const p = (t, o = {}) => new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: t, ...o })] });

  const children = [];
  // Title
  children.push(new Paragraph({ children: [new TextRun({ text: data.meta.title, bold: true, size: 44 })], spacing: { after: 60 } }));
  children.push(p(data.meta.subtitle, { size: 22, color: "5C5C5C" }));
  children.push(p(`${fmtDate(data.meta.startDate)} – ${fmtDate(data.meta.endDate)}, ${String(data.meta.endDate).slice(0, 4)}  ·  ${data.meta.nights} nights`, { bold: true }));
  children.push(p(`Fly in: ${data.meta.flyIn}   ·   Fly out: ${data.meta.flyOut}`, { size: 20 }));
  children.push(p(""));

  // Cities
  children.push(h2("Cities & route"));
  const segW = [1500, 2100, 900, 4860];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: segW,
    rows: [headRow(["City", "Dates", "Nights", "Role / notes"], segW),
      ...data.segments.map(s => row([`${s.city}`, `${fmtDate(s.checkin)}–${fmtDate(s.checkout)}`, String(s.nights), `${s.role} — ${s.blurb}`], segW))] }));
  children.push(p(""));

  // Flights
  children.push(h2("Flights"));
  const flW = [2600, 1400, 1800, 3560];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: flW,
    rows: [headRow(["Leg", "When", "Carrier", "Status / detail"], flW),
      ...data.flights.map(f => row([f.leg, f.dates, f.carrier, statusTxt(f.status) + " — " + f.detail], flW,
        [null, null, null, null]))] }));

  // Hotels
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Lodging — " + data.hotels.length + " stay" + (data.hotels.length === 1 ? "" : "s"))] }));
  const hoW = [1300, 1500, 700, 2400, 1200, 1560, 700];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: hoW,
    rows: [headRow(["City", "Dates", "Nts", "Hotel", "Conf #", "Notes", "Status"], hoW),
      ...data.hotels.map(h => new TableRow({ children: [
        cell(h.city, hoW[0], { bold: true }), cell(h.dates, hoW[1]), cell(String(h.nights), hoW[2]),
        cell(h.name || "—", hoW[3]), cell(h.conf || "—", hoW[4]), cell(h.notes, hoW[5]),
        cell(statusTxt(h.status), hoW[6], { color: statusColor(h.status), bold: true })] }))] }));

  // Trains
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Intercity rail")] }));
  const trW = [600, 900, 3000, 1900, 900, 2060];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: trW,
    rows: [headRow(["#", "Date", "Route", "Service", "Time", "Booking / status"], trW),
      ...data.trains.map(t => {
        const opts = (t.scheduleOptions || []).map(o => `${o.label}: ${o.time} — ${o.note}`).join(" | ");
        return row([String(t.n), t.date, t.route, t.service, t.time, statusTxt(t.status) + " — " + t.book + (opts ? " | Options: " + opts : "")], trW);
      })] }));

  // Itinerary
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Day by day")] }));
  data.days.forEach(d => {
    children.push(new Paragraph({ spacing: { before: 120, after: 40 }, children: [
      new TextRun({ text: `${d.dow} ${fmtDate(d.date)} — ${d.city}`, bold: true, size: 22 }),
      ...(d.travel ? [new TextRun({ text: "   ✈ travel", color: ACC_DOCX, size: 18 })] : [])] }));
    d.items.forEach(it => {
      const obj = (typeof it === "object" && it !== null);
      const time = obj ? (it.time ? it.time + "   " : "") : "";
      const text = obj ? it.text : it;
      const status = obj ? (it.status || "") : "";
      const star = text.indexOf("★") === 0;
      const booked = status === "booked";
      const runs = [];
      if (time) runs.push(new TextRun({ text: time, bold: true, color: "6F6F6F" }));
      runs.push(new TextRun({ text: text, bold: booked || star, color: booked ? "16A34A" : (star ? ACC_DOCX : undefined) }));
      if (obj && it.detail) runs.push(new TextRun({ text: " — " + it.detail, color: "6F6F6F", size: 18 }));
      if (status) runs.push(new TextRun({ text: "  [" + status + "]", size: 14, color: "919191" }));
      children.push(new Paragraph({ numbering: { reference: "bul", level: 0 }, children: runs }));
    });
    (d.picks||[]).forEach(slot => {
      children.push(new Paragraph({ numbering: { reference: "bul", level: 0 }, children: [
        new TextRun({ text: "🔀 " + slot.label + ": ", bold: true }),
        new TextRun({ text: slot.options.map(o => o.name + (o.booked ? " (booked)" : "")).join("  ·  ") })
      ] }));
    });
  });

  // Dining
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Dining & reservations")] }));
  const diW = [1300, 2100, 900, 3060, 1000, 1000];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: diW,
    rows: [headRow(["City", "Restaurant", "Tier", "Why / when", "Price", "Status"], diW),
      ...data.dining.map(d => new TableRow({ children: [
        cell(d.city, diW[0]), cell(d.name, diW[1], { bold: true }), cell(d.tier, diW[2]),
        cell(d.why + " (" + d.when + ")", diW[3]), cell(d.price, diW[4]),
        cell(statusTxt(d.status), diW[5], { color: statusColor(d.status), bold: true })] }))] }));

  // Decisions + tickets
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Open decisions")] }));
  data.decisions.forEach(d => children.push(new Paragraph({ numbering: { reference: "num", level: 0 }, spacing: { after: 40 },
    children: [new TextRun({ text: d.q + ": ", bold: true }), new TextRun(d.options)] })));
  children.push(h2("Timed tickets"));
  data.tickets.forEach(t => children.push(p(`${t.item} (${t.date}, ${t.provider}) — ${statusTxt(t.status)}: ${t.notes}`)));

  // Budget
  const B = data.budget, R = B.rates || {}, base = B.baseCurrency || CFG.homeCurrency, sym = CFG.symbols;
  const toB = (c, a) => a * (R[c] || 1);
  const nat = (c, a) => (sym[c] || c + " ") + Math.round(a).toLocaleString();
  const bm = a => (sym[base] || base + " ") + Math.round(a).toLocaleString();
  const finalOf = l => l.actual != null ? l.actual : (l.est || 0);
  let estTot = 0, finTot = 0, paidTot = 0; const cats = {}, order = [];
  B.lines.forEach(l => {
    const e = toB(l.cur, l.est || 0), f = toB(l.cur, finalOf(l)), pd = toB(l.cur, l.paid != null ? l.paid : 0);
    estTot += e; finTot += f; paidTot += pd;
    if (!cats[l.cat]) { cats[l.cat] = { est: 0, fin: 0, paid: 0 }; order.push(l.cat); }
    cats[l.cat].est += e; cats[l.cat].fin += f; cats[l.cat].paid += pd;
  });
  children.push(new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun("Budget")] }));
  children.push(p(`Estimated total: ${bm(estTot)}    ·    Final cost: ${bm(finTot)}    ·    Paid to date: ${bm(paidTot)}    ·    Still to pay: ${bm(finTot - paidTot)}`, { bold: true }));
  const bcW = [2400, 2320, 2320, 2320];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: bcW,
    rows: [headRow(["Category", "Estimate (" + base + ")", "Final cost (" + base + ")", "Paid (" + base + ")"], bcW),
      ...order.map(c => row([c, bm(cats[c].est), bm(cats[c].fin), bm(cats[c].paid)], bcW)),
      new TableRow({ children: [cell("TOTAL", bcW[0], { bold: true }), cell(bm(estTot), bcW[1], { bold: true }), cell(bm(finTot), bcW[2], { bold: true }), cell(bm(paidTot), bcW[3], { bold: true })] })] }));
  children.push(p(""));
  children.push(h2("Line items"));
  const blW = [1000, 1000, 2560, 900, 900, 900, 2100];
  children.push(new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: blW,
    rows: [headRow(["Category", "Date(s)", "Item", "Estimate", "Final cost", "Paid", "Note"], blW),
      ...B.lines.map(l => row([l.cat, l.date || "—", l.label, nat(l.cur, l.est || 0), l.actual != null ? nat(l.cur, l.actual) : "—", l.paid != null ? nat(l.cur, l.paid) : "—", l.note || ""], blW))] }));
  children.push(p(`FX (approx): ${Object.entries(R).map(([k, v]) => k + " ×" + v).join(", ")}. ${B.note}`, { italics: true, size: 16, color: "6F6F6F" }));

  children.push(p(""));
  children.push(p(`Generated from trip-data.json · last updated ${data.meta.lastUpdated}. Edit the trip files and rebuild to update.`, { italics: true, size: 16, color: "6F6F6F" }));

  const doc = new Document({
    styles: {
      default: { document: { run: { font: "Segoe UI", size: 20 } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { size: 30, bold: true, color: ACC_DOCX }, paragraph: { spacing: { before: 200, after: 160 }, outlineLevel: 0 } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { size: 24, bold: true }, paragraph: { spacing: { before: 160, after: 100 }, outlineLevel: 1 } }
      ]
    },
    numbering: { config: [
      { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } }] },
      { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } }] }
    ] },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } } },
      children
    }]
  });
  return Packer.toBuffer(doc);
}

/* ================================== MAIN ================================== */
(async () => {
  fs.writeFileSync(path.join(OUT, "index.html"), buildSite(), "utf8");
  console.log("✓ index.html");
  writePwaFiles();
  console.log("✓ dist/sw.js + manifest + icons + trip-data.json (offline app)");
  if (CFG.docx !== false) {
    const buf = await buildDocx();
    fs.writeFileSync(path.join(OUT, CFG.slug + "-planner.docx"), buf);
    console.log("✓ " + CFG.slug + "-planner.docx");
  }
  console.log("Done. Built " + CFG.appName + " from " + path.relative(process.cwd(), TRIP_DIR) + " -> " + path.relative(process.cwd(), OUT));
})();
