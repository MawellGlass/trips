/* Trip Studio — Languages: shared phrase packs (used by every trip). Edit, or draft a new language with machine translation. */
(function () {
"use strict";
const S = window.STUDIO, esc = S.esc, $ = S.$;

function flagFor(code) {
  const C = S.ref.countries, hit = Object.keys(C).find(k => (C[k].langs || [])[0] === code) || Object.keys(C).find(k => (C[k].langs || []).indexOf(code) >= 0);
  return { flag: hit ? TripScaffold.flagOf(hit) : "🏳️", country: hit || "" };
}
function langCodes() {
  const set = new Set(); Object.values(S.ref.countries).forEach(c => (c.langs || []).forEach(l => set.add(l)));
  return Array.from(set).filter(l => l !== "en").map(l => ({ code: l, name: S.langName(l) })).sort((a, b) => a.name.localeCompare(b.name));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Google's public endpoint returns romanization for non-Latin scripts; MyMemory is the fallback. */
async function translate(text, to) {
  try {
    const r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=" + encodeURIComponent(to) + "&dt=t&dt=rm&q=" + encodeURIComponent(text));
    if (r.ok) {
      const j = await r.json(), parts = j[0] || [];
      const t = parts.filter(x => x && x[0]).map(x => x[0]).join("");
      const rm = parts.filter(x => x && x[0] == null && x[2]).map(x => x[2]).join(" ");
      if (t) return [t, rm];
    }
  } catch (e) {}
  const r2 = await fetch("https://api.mymemory.translated.net/get?langpair=en|" + encodeURIComponent(to) + "&q=" + encodeURIComponent(text));
  const j2 = await r2.json();
  if (!j2.responseData || !j2.responseData.translatedText) throw new Error("No translation service answered");
  return [j2.responseData.translatedText, ""];
}

async function draftPack(code, progress) {
  const core = S.ref.core, name = S.langName(code), f = flagFor(code);
  const pack = { code, lang: { name: name, flag: f.flag, tts: code + (f.country ? "-" + f.country : ""), english: name, draft: true }, phrases: {}, calm: [], taxi: "", tips: [], menu: [] };
  try { pack.lang.name = new Intl.DisplayNames([code], { type: "language" }).of(code) || name; } catch (e) {}
  const jobs = core.phrases.map(p => ["p", p.id, p.en.replace("[language]", name)]).concat((core.calm || []).map((t, i) => ["c", i, t])).concat([["t", 0, (core.taxi || ["Hello! To this address, please:"])[0]]]);
  let done = 0;
  for (const j of jobs) {
    let res;
    try { res = await translate(j[2], code); } catch (e) { res = ["", ""]; }
    if (j[0] === "p") pack.phrases[j[1]] = [res[0], res[1]];
    else if (j[0] === "c") pack.calm[j[1]] = res[0].replace(/\b1\s?1\s?2\b/, "112");
    else pack.taxi = res[0];
    progress(++done, jobs.length); await sleep(120);
  }
  return pack;
}

function packEditor(el, pack, isNew) {
  const core = S.ref.core;
  const menuTxt = (pack.menu || []).map(m => m.join(" | ")).join("\n");
  el.innerHTML = '<div class="card"><div class="row"><h2 style="margin:0;flex:1">' + esc(pack.lang.flag + " " + pack.lang.english) + ' <code class="k">' + esc(pack.code) + '</code>' + (pack.lang.draft ? ' <span class="pill warn">machine draft — review</span>' : '') + '</h2>' +
    '<button class="btn pri" id="pkSave">💾 Save language pack</button></div>' +
    '<div class="form" style="margin-top:10px"><label class="f">Native name<input id="pkName" value="' + esc(pack.lang.name) + '"></label><label class="f">English name<input id="pkEng" value="' + esc(pack.lang.english) + '"></label>' +
    '<label class="f">Flag<input id="pkFlag" value="' + esc(pack.lang.flag) + '"></label><label class="f">Voice (BCP-47)<input id="pkTts" value="' + esc(pack.lang.tts) + '"></label>' +
    '<label class="chk"><input type="checkbox" id="pkDraft"' + (pack.lang.draft ? " checked" : "") + '> Still a draft (shows a “verify” hint)</label></div>' +
    '<p class="hint">Pronunciation: easy English spelling with the stressed part in CAPS (e.g. “bwe-nos DEE-as”). For non-Latin scripts the draft fills in a romanization you can refine. 🔊 plays the phone’s own voice for this language.</p>' +
    '<table class="grid-ph"><tr><th>English</th><th>Phrase</th><th>Pronunciation</th><th></th></tr>' + core.phrases.map(p => { const v = pack.phrases[p.id] || ["", ""]; return '<tr><td class="en">' + esc(p.en) + (p.cat === "diet" ? ' <span class="pill">diet</span>' : '') + '</td><td><input data-id="' + p.id + '" data-n="0" value="' + esc(v[0]) + '"></td><td><input data-id="' + p.id + '" data-n="1" value="' + esc(v[1]) + '"></td><td><button class="btn sm ghost" data-say="' + p.id + '" title="Hear it">🔊</button></td></tr>'; }).join("") + '</table>' +
    '<h3>Taxi card line</h3><input id="pkTaxi" style="width:100%" value="' + esc(pack.taxi || "") + '">' +
    '<h3>Calm tab — panic-attack lines</h3>' + (core.calm || []).map((t, i) => '<label class="f">' + esc(t) + '<input data-calm="' + i + '" value="' + esc((pack.calm || [])[i] || "") + '"></label>').join("") +
    '<h3>Etiquette tips (one per line, HTML allowed)</h3><textarea id="pkTips" rows="5" style="width:100%">' + esc((pack.tips || []).join("\n")) + '</textarea>' +
    '<h3>Menu decoder (one per line: dish | what it is | ok / meat / ask / info)</h3><textarea id="pkMenu" rows="6" style="width:100%">' + esc(menuTxt) + '</textarea></div>';
  const collect = () => {
    pack.lang.name = $("#pkName").value.trim(); pack.lang.english = $("#pkEng").value.trim(); pack.lang.flag = $("#pkFlag").value.trim(); pack.lang.tts = $("#pkTts").value.trim();
    if ($("#pkDraft").checked) pack.lang.draft = true; else delete pack.lang.draft;
    el.querySelectorAll("input[data-id]").forEach(i => { const a = pack.phrases[i.dataset.id] = pack.phrases[i.dataset.id] || ["", ""]; a[+i.dataset.n] = i.value.trim(); });
    Object.keys(pack.phrases).forEach(k => { if (!pack.phrases[k][0]) delete pack.phrases[k]; });
    pack.taxi = $("#pkTaxi").value.trim();
    pack.calm = Array.from(el.querySelectorAll("input[data-calm]")).map(i => i.value.trim());
    pack.tips = $("#pkTips").value.split("\n").map(x => x.trim()).filter(Boolean);
    pack.menu = $("#pkMenu").value.split("\n").map(x => x.split("|").map(y => y.trim())).filter(x => x[0]).map(x => [x[0], x[1] || "", ["ok", "meat", "ask", "info"].indexOf(x[2]) >= 0 ? x[2] : "info"]);
    return pack;
  };
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-say]"); if (!b) return;
    const inp = el.querySelector('input[data-id="' + b.dataset.say + '"][data-n="0"]');
    if (!("speechSynthesis" in window)) return S.toast("This browser can’t speak", true);
    const u = new SpeechSynthesisUtterance(inp.value); u.lang = $("#pkTts").value || pack.code; speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
  $("#pkSave").onclick = async () => {
    const p = collect(), n = Object.keys(p.phrases).length;
    if (!/^[a-z]{2,3}$/.test(p.code)) return S.toast("Language code must be 2–3 letters", true);
    if (n < 10) return S.toast("Fill in at least 10 phrases first", true);
    if (!S.store.canWrite()) return S.toast("Connect GitHub in Settings to save", true);
    try { await S.store.savePack(p.code, p); S.ref.packs[p.code] = p; S.toast("✓ Saved " + p.lang.english + " — available to every trip" + (S.store.kind === "github" ? " after the site rebuilds (~1 min)" : "")); history.replaceState(null, "", "#/languages"); S.viewLanguages(); }
    catch (e) { S.toast(e.message, true); }
  };
}

S.viewLanguages = async function () {
  const app = $("#app");
  app.innerHTML = '<div class="loading">Loading language packs…</div>';
  await S.loadRef();
  const q = {}; (location.hash.split("?")[1] || "").split("&").forEach(kv => { if (kv) { const [k, v] = kv.split("="); q[k] = decodeURIComponent(v || ""); } });
  const packs = S.ref.packs, total = S.ref.core.phrases.length, codes = langCodes();
  app.innerHTML = '<h1>Languages</h1><p class="hint">Phrase packs are shared by every trip: phrasebook, practice cards, menu decoder, taxi card, Phrase Duel and the Calm tab. Pick a pack for each city on a trip’s Languages page.</p>' +
    '<div class="card"><h2 style="margin-top:0">➕ Add a language</h2><div class="row"><select id="nlCode">' + codes.map(c => '<option value="' + c.code + '"' + (c.code === q.add ? " selected" : "") + '>' + esc(c.name) + ' (' + c.code + ')' + (packs[c.code] ? ' — already have it' : '') + '</option>').join("") + '</select>' +
    '<button class="btn pri" id="nlGo">✨ Draft it with machine translation</button><span id="nlProg" class="sub"></span></div><p class="hint">Translates the ' + total + ' travel phrases, the taxi card and the Calm lines (about a minute). Machine translation is a starting point: review it — ideally with a native speaker — before relying on it.</p></div>' +
    '<div id="pkEd"></div><h2>Installed packs (' + Object.keys(packs).length + ')</h2><div class="grid">' + Object.keys(packs).sort().map(k => { const p = packs[k], n = Object.keys(p.phrases || {}).length; return '<div class="card"><div class="row"><b style="font-size:1.05rem">' + esc((p.lang.flag || "") + " " + (p.lang.english || k)) + '</b><code class="k">' + esc(k) + '</code>' + (p.lang.base ? '<span class="pill">dialect of ' + esc(p.lang.base) + '</span>' : '') + (p.lang.draft ? '<span class="pill warn">draft</span>' : '') + '</div>' +
      '<div class="sub">' + esc(p.lang.name || "") + ' · ' + n + '/' + total + ' phrases · ' + (p.menu || []).length + ' menu words' + (p.calm && p.calm.length ? ' · Calm ✓' : '') + '</div><div class="row" style="margin-top:8px"><button class="btn sm" data-edit="' + k + '">✏️ Edit</button></div></div>'; }).join("") + '</div>';
  app.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { packEditor($("#pkEd"), S.clone(packs[b.dataset.edit]), false); $("#pkEd").scrollIntoView({ behavior: "smooth" }); });
  $("#nlGo").onclick = async () => {
    const code = $("#nlCode").value;
    if (packs[code] && !confirm(S.langName(code) + " already exists. Draft a fresh copy anyway (you can review before saving)?")) return;
    $("#nlGo").disabled = true;
    try { const p = await draftPack(code, (i, n) => { $("#nlProg").textContent = "Translating " + i + " / " + n + "…"; }); $("#nlProg").textContent = "Done — review below, then save."; packEditor($("#pkEd"), p, true); $("#pkEd").scrollIntoView({ behavior: "smooth" }); }
    catch (e) { S.toast("Translation failed: " + e.message, true); }
    $("#nlGo").disabled = false;
  };
};
})();
