/* ===== Games tab: pass-and-play games for two (offline, no external assets) ===== */
(function(){
  "use strict";
  var LS = "__SP__games_";
  var GD = (typeof CFG !== "undefined" && CFG.games) || {};
  var TRAV = (typeof CFG !== "undefined" && CFG.travelers) || [{name:"Player 1"},{name:"Player 2"}];
  function langList(sep){ var v = Object.keys(GD.PH_LANG || {}).map(function(k){ return String(GD.PH_LANG[k]).replace(/^[^A-Za-z]+/, ""); }); return v.length > 1 ? v.slice(0, -1).join(", ") + sep + v[v.length - 1] : (v[0] || ""); }
  function ld(k, d){ try{ var v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } }
  function sv(k, v){ try{ localStorage.setItem(LS + k, JSON.stringify(v)); }catch(e){} }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function rnd(a){ return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a){ a = a.slice(); for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function range(n){ var a = []; for(var i = 0; i < n; i++) a.push(i); return a; }
  function normCh(ch){ try{ return ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(); }catch(e){ return ch.toUpperCase(); } }
  /* Sides: each match is A vs B, where a side is a person ("p:id") or a group/team ("g:id").
     With 2 travelers and no groups this is exactly the original two-player setup. */
  var PEOPLE = (typeof CFG !== "undefined" && CFG.people && CFG.people.length) ? CFG.people : TRAV;
  var TEAMS = (typeof CFG !== "undefined" && CFG.groups) || [];
  var MULTI = PEOPLE.length > 2 || TEAMS.length > 1;
  var LEG = { a: "p:" + ((PEOPLE[0] && PEOPLE[0].id) || "a"), b: "p:" + ((PEOPLE[1] && PEOPLE[1].id) || "b") };
  var DEFSIDES = TEAMS.length > 1 ? { a: "g:" + TEAMS[0].id, b: "g:" + TEAMS[1].id } : LEG;
  function sideLabel(s){ s = String(s || ""); var id = s.slice(2), i;
    if(s.indexOf("g:") === 0){ for(i = 0; i < TEAMS.length; i++) if(TEAMS[i].id === id) return "👥 " + TEAMS[i].name; return "?"; }
    for(i = 0; i < PEOPLE.length; i++) if(PEOPLE[i].id === id) return PEOPLE[i].name;
    return "?"; }
  function sides(){ var s = ld("sides", null); return (MULTI && s && sideLabel(s.a) !== "?" && sideLabel(s.b) !== "?" && s.a !== s.b) ? s : DEFSIDES; }
  function names(){ if(MULTI){ var s = sides(); return { a: sideLabel(s.a), b: sideLabel(s.b) }; } var n = ld("names", {}); return { a: (n.a || TRAV[0].name), b: (n.b || (TRAV[1] ? TRAV[1].name : "Player 2")) }; }
  function other(w){ return w === "a" ? "b" : "a"; }
  function nm(w){ return '<span class="gm-' + w + '">' + esc(names()[w]) + '</span>'; }
  /* ---------------------------------------------------------------- SCORING
     Every finished game/match = 1 trip point to the winner (2 if a Double card was played).
     Results live in a match log keyed by unique id (__SP__games_log) so the two phones can merge safely. */
  var PRACTICE = "Practice";
  var CITY_FLAG = GD.CITY_FLAG;
  var STAKE_DEF = GD.STAKE_DEF;
  function tripData(){ try{ return (typeof DATA !== "undefined" && DATA && DATA.days) ? DATA : null; }catch(e){ return null; } }
  function todayIso(){ try{ if(typeof tripNow === "function") return tripNow().iso; }catch(e){} var d = new Date(), p = function(n){ return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
  function dayCity(day, prevDay, hour){
    if(!day) return "";
    var c = day.sleepCity || (day.cities && day.cities[day.cities.length - 1]) || String(day.city || "").split(/[—→-]/)[0].trim();
    if(day.travel && hour != null && hour < 12 && prevDay && prevDay.sleepCity) c = prevDay.sleepCity;
    return c;
  }
  function tripCity(){
    var iso = todayIso(), D = tripData();
    if(!D || !D.meta) return {name: "Trip", date: iso, day: 0};
    if(iso < D.meta.startDate) return {name: PRACTICE, date: iso, day: 0};
    if(iso > D.meta.endDate) return {name: "Back home", date: iso, day: D.days.length + 1};
    var hr = new Date().getHours(); try{ if(typeof tripNow === "function") hr = Math.floor(tripNow().min / 60); }catch(e){}
    for(var i = 0; i < D.days.length; i++) if(D.days[i].date === iso) return {name: dayCity(D.days[i], D.days[i - 1], hr) || "Trip", date: iso, day: i + 1};
    return {name: "Trip", date: iso, day: 0};
  }
  function cityOrder(){
    var D = tripData(), out = [];
    if(D) D.days.forEach(function(d){ var c = dayCity(d); if(c && out.indexOf(c) < 0) out.push(c); });
    return out;
  }
  function getLog(){ var L = ld("log", {}); return (L && typeof L === "object") ? L : {}; }
  /* Results for the current matchup (a result recorded as B-vs-A is flipped). Old results without sides belong to the original pair. */
  function logArr(){ var cs = sides(), L = getLog(); return Object.keys(L).map(function(k){ var r = {}, src = L[k] || {}; Object.keys(src).forEach(function(f){ r[f] = src[f]; }); r.id = k; var sa = r.sa || LEG.a, sb = r.sb || LEG.b;
      if(sa === cs.a && sb === cs.b) return r; if(sa === cs.b && sb === cs.a){ r.w = r.w === "a" ? "b" : "a"; return r; } return null; })
      .filter(function(r){ return r && (r.w === "a" || r.w === "b"); }).sort(function(x, y){ return (x.t || 0) - (y.t || 0); }); }
  /* Every result across every matchup, credited to the winning side. */
  function boardHtml(){
    var L = getLog(), by = {}, games = 0;
    Object.keys(L).forEach(function(k){ var r = L[k] || {}; if(r.c === PRACTICE || (r.w !== "a" && r.w !== "b")) return; games++;
      var win = r.w === "a" ? (r.sa || LEG.a) : (r.sb || LEG.b), lose = r.w === "a" ? (r.sb || LEG.b) : (r.sa || LEG.a);
      [win, lose].forEach(function(s){ by[s] = by[s] || {w: 0, l: 0, p: 0}; }); by[win].w++; by[win].p += (r.p || 1); by[lose].l++; });
    var rows = Object.keys(by).map(function(s){ return {s: s, v: by[s]}; }).sort(function(x, y){ return y.v.p - x.v.p || y.v.w - x.v.w; });
    if(!rows.length) return '<p class="gm-note">No results yet. Pick two sides above and play: every matchup counts here.</p>';
    var medal = ["🥇","🥈","🥉"];
    return '<table class="gm-tbl"><thead><tr><th>#</th><th>Player / team</th><th>Points</th><th>W</th><th>L</th></tr></thead><tbody>' + rows.map(function(x, i){ return '<tr><td>' + (medal[i] || (i + 1)) + '</td><td>' + esc(sideLabel(x.s)) + '</td><td class="num lead">' + x.v.p + '</td><td class="num">' + x.v.w + '</td><td class="num">' + x.v.l + '</td></tr>'; }).join("") + '</tbody></table><p class="gm-note">' + games + ' games across every matchup. Team wins are credited to the team.</p>';
  }
  function sidesPicker(){
    var s = sides(), opts = TEAMS.map(function(t){ return ["g:" + t.id, "👥 " + t.name]; }).concat(PEOPLE.map(function(p){ return ["p:" + p.id, p.name]; }));
    var sel = function(id, v){ return '<select id="' + id + '" class="gm-in">' + opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>'; };
    return '<div class="gm-names gm-sides"><label>Side A ' + sel("gmSa", s.a) + '</label><button type="button" class="gm-btn sm" data-gact="sides-swap" title="Swap sides">⇄</button><label>Side B ' + sel("gmSb", s.b) + '</label></div>' +
      '<p class="gm-note" style="margin-top:-4px">Pick any two people or teams for this match. Scores below are for this matchup; 🏆 Leaderboard counts everything.</p>';
  }
  function counted(r){ return r.c !== PRACTICE; }
  function newId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function addWin(g, w, opt){
    opt = opt || {}; if(w !== "a" && w !== "b") return null;
    var L = getLog(), id = opt.id || newId(); if(L[id]) return null;
    var c = tripCity(), pts = 1, cards = ld("cards", {}), cd = cards[c.name];
    if(cd && cd.armed && !cd.used){ if(cd.p === w) pts = 2; cd.armed = false; cd.used = id; cd.res = cd.p === w ? "won" : "lost"; sv("cards", cards); }
    L[id] = {g: g, w: w, t: Date.now(), c: c.name, d: c.date, x: String(opt.x || "").slice(0, 40), p: pts};
    if(MULTI){ var cs = sides(); L[id].sa = cs.a; L[id].sb = cs.b; }
    sv("log", L);
    winToast(g, w, pts);
    return id;
  }
  function addPt(g, w){ return addWin(g, w); }
  function delWin(id){ var L = getLog(); if(L[id]){ delete L[id]; sv("log", L); var cards = ld("cards", {}), ch = false; Object.keys(cards).forEach(function(k){ if(cards[k] && cards[k].used === id){ cards[k].used = null; cards[k].res = null; cards[k].armed = true; ch = true; } }); if(ch) sv("cards", cards); } }
  function gameWins(g){ var s = {a:0, b:0}; logArr().forEach(function(r){ if(r.g === g && counted(r)) s[r.w]++; }); return s; }
  function totals(arr){ var s = {a:0, b:0}; (arr || logArr()).forEach(function(r){ if(counted(r)) s[r.w] += (r.p || 1); }); return s; }
  function streakInfo(){
    var arr = logArr().filter(counted), cur = {w: null, n: 0}, best = {w: null, n: 0}, run = {w: null, n: 0};
    arr.forEach(function(r){ if(run.w === r.w) run.n++; else run = {w: r.w, n: 1}; if(run.n > best.n) best = {w: run.w, n: run.n}; });
    cur = run; return {cur: cur, best: best};
  }
  function migrateOld(){
    if(ld("migrated", false)) return;
    var old = ld("scores", null), L = getLog(), t = Date.now() - 100000, PER = {cats:1, trivia:1, headsup:1};
    if(old && typeof old === "object"){
      Object.keys(old).forEach(function(g){
        var s = old[g] || {}, a = +s.a || 0, b = +s.b || 0;
        if(PER[g]){ if(a !== b) L["mig-" + g] = {g: g, w: a > b ? "a" : "b", t: t++, c: PRACTICE, d: "", x: "old points " + a + "–" + b, p: 1}; return; }
        ["a","b"].forEach(function(w){ for(var i = 0; i < Math.min(60, w === "a" ? a : b); i++) L["mig-" + g + "-" + w + i] = {g: g, w: w, t: t++, c: PRACTICE, d: "", x: "before the trip", p: 1}; });
      });
      sv("log", L);
    }
    sv("migrated", true);
  }
  var toastT = null;
  function winToast(g, w, pts){
    try{
      var gm = gById(g), tot = totals(), n = names(), el = document.getElementById("gmToast");
      if(!el){ el = document.createElement("div"); el.id = "gmToast"; el.className = "gm-toast"; document.body.appendChild(el); }
      el.innerHTML = '🏆 <b class="gm-' + w + '">' + esc(n[w]) + '</b> +' + pts + (pts > 1 ? ' (Double!)' : '') + (gm ? ' · ' + gm.ic + ' ' + esc(gm.t) : '') + '<br><small>Trip score ' + esc(n.a) + ' ' + tot.a + ' – ' + tot.b + ' ' + esc(n.b) + '</small>';
      el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function(){ el.classList.remove("show"); }, 2600);
    }catch(e){}
  }
  function buzz(){
    try{ if(navigator.vibrate) navigator.vibrate([250, 120, 250]); }catch(e){}
    try{
      var C = window.AudioContext || window.webkitAudioContext; if(!C) return;
      var c = new C();
      [0, 0.25, 0.5].forEach(function(t, i){
        var o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.value = i === 2 ? 1175 : 880;
        g.gain.setValueAtTime(0.0001, c.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.22);
        o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.25);
      });
      setTimeout(function(){ try{ c.close(); }catch(e){} }, 1400);
    }catch(e){}
  }

  var GAMES = [
    {id:"hangman", ic:"🪢", t:"Hangman", d:"Guess a word from the trip, or set one for each other.", sc:1, g:"w"},
    {id:"wordle", ic:"🟩", t:"Trip Wordle", d:"Find the 5-letter trip word in 6 tries. Take turns.", sc:1, g:"w"},
    {id:"draw", ic:"🎨", t:"Draw & Guess", d:"Draw it with your finger; the other one guesses.", sc:1, g:"w"},
    {id:"cats", ic:"🔤", t:"Categories", d:"One letter, a ticking clock, 8 categories.", sc:1, g:"w"},
    {id:"q20", ic:"❓", t:"20 Questions", d:"One thinks of something from the trip, the other asks.", sc:1, g:"w"},
    {id:"battle", ic:"🚢", t:"Battleship", d:"Hide your fleet, then pass the phone and fire.", sc:1, g:"b"},
    {id:"c4", ic:"🔴", t:"Connect Four", d:"Drop discs and get four in a row.", sc:1, g:"b"},
    {id:"reversi", ic:"⚫", t:"Reversi", d:"Flip your partner's discs. Play each other or the phone.", sc:1, g:"b"},
    {id:"mancala", ic:"🫘", t:"Mancala", d:"Sow seeds, steal, and fill your store.", sc:1, g:"b"},
    {id:"dots", ic:"⬜", t:"Dots & Boxes", d:"Close a box and you go again.", sc:1, g:"b"},
    {id:"ttt", ic:"⭕", t:"Tic-Tac-Toe", d:"Classic 3×3. Play each other or the phone.", sc:1, g:"b"},
    {id:"memory", ic:"🃏", t:"Memory Match", d:"Flip two cards and find the trip pairs.", sc:1, g:"l"},
    {id:"pig", ic:"🎲", t:"Pig", d:"Roll as long as you dare; a 1 wipes your turn.", sc:1, g:"l"},
    {id:"trivia", ic:"🧠", t:"Trip Trivia", d:"Questions about the places on this trip.", sc:1, g:"t"},
    {id:"wyr", ic:"💬", t:"Would You Rather & Talk Cards", d:"Prompts for trains and dinners.", sc:0, g:"t"},
    {id:"headsup", ic:"📱", t:"Heads Up", d:"Phone on your forehead; your partner gives clues or acts.", sc:1, g:"t"},
    {id:"truths", ic:"🤥", t:"Two Truths & a Lie", d:"Spot the lie in each other's stories.", sc:1, g:"t"},
    {id:"wordgrid", ic:"🔠", t:"Word Grid", d:"Boggle-style: find words in a 4×4 grid before time's up.", sc:1, g:"w"},
    {id:"citychain", ic:"🌍", t:"City Chain", d:"Name a place starting with the last letter. Quick!", sc:1, g:"w"},
    {id:"checkers", ic:"🏁", t:"Checkers", d:"Classic draughts with forced jumps and kings.", sc:1, g:"b"},
    {id:"gomoku", ic:"⚪", t:"Gomoku", d:"Five in a row on a big board.", sc:1, g:"b"},
    {id:"yahtzee", ic:"🎯", t:"Yahtzee", d:"Five dice, three rolls, 13 boxes to fill.", sc:1, g:"l"},
    {id:"farkle", ic:"🔥", t:"Farkle", d:"Six dice. Keep scorers, push your luck, bank before you Farkle.", sc:1, g:"l"},
    {id:"mastermind", ic:"🔐", t:"Mastermind", d:"Crack the secret color code in 10 tries.", sc:1, g:"l"},
    {id:"sudoku", ic:"🧩", t:"Sudoku", d:"Solo or together; three difficulty levels.", sc:0, g:"l"}
  ];
  GAMES.unshift(
    {id:"daily", ic:"📅", t:"Daily Challenge", d:"Same puzzle for both of you today. Fewest guesses wins.", sc:1, g:"x"},
    {id:"whereami", ic:"📍", t:"Where Am I?", d:"Guess the trip place from clues. Fewer clues, more points.", sc:1, g:"x"},
    {id:"price", ic:(GD.PRICE_ICON || "💰"), t:"Price Is Right", d:"Guess what things cost on this trip. Closest wins.", sc:1, g:"x"},
    {id:"phrase", ic:"🗣️", t:"Phrase Duel", d:langList(" & ") + " phrases. Quick-fire quiz.", sc:1, g:"x"},
    {id:"bingo", ic:"🔍", t:"Spot It Bingo", d:"Spot things around the city. First line wins.", sc:1, g:"x"},
    {id:"couples", ic:"💑", t:"Couples Quiz", d:"How well do you know each other? Answer, guess, reveal.", sc:1, g:"x"}
  );
  GAMES = GAMES.filter(function(g){ return (GD.HIDE || []).indexOf(g.id) < 0; });
  var GROUPS = [["x","⭐ Trip specials"],["w","✏️ Word & guessing"],["b","♟️ Board games"],["c","🃏 Card games"],["l","🎲 Dice, luck & puzzles"],["t","🎉 Party, trivia & talk"]];
  function gById(id){ for(var i = 0; i < GAMES.length; i++) if(GAMES[i].id === id) return GAMES[i]; return null; }

  /* ----------------------------------------------------------- HOW TO PLAY */
  var HOW = {
    hangman: ["<b>Goal:</b> guess the hidden word before the drawing is complete (7 wrong guesses and you're out).","Tap <b>Pick a word for me</b> for a random trip word with a category hint, or let the other player <b>set a word</b> in secret and then hand you the phone.","Tap letters to guess (or type on a keyboard). Accents don't matter: E matches É, È and Ê.","<b>Points:</b> the guesser scores 1 for solving it. If a word you set isn't solved, you score 1. The guesser alternates every round."],
    wordle: ["<b>Goal:</b> find the secret 5-letter word in 6 guesses.","Type any 5 letters and tap <b>Enter</b>.","🟩 = right letter, right spot · 🟨 = in the word but in a different spot · ⬜ = not in the word. The keyboard colors keep track for you.","Words are trip-themed (food, places, travel, weather…).","<b>Points:</b> solve it and you score 1. You take turns solving puzzles; tap <i>Switch who solves</i> if needed."],
    draw: ["<b>Goal:</b> draw the secret word well enough that your partner guesses it.","The artist taps <b>Give me a word</b> and peeks at it privately, then taps <b>Start drawing</b>.","Draw with your finger. Pick colors, use 🧽 to erase, ↶ to undo, 🗑 to clear, 👁 to peek at the word again. No letters or numbers!","The guesser shouts guesses out loud. Tap <b>guessed it</b> when they get it, or <b>Give up</b>.","<b>Points:</b> the artist scores 1 when it's guessed. Roles swap every round. The timer is optional."],
    cats: ["<b>Goal:</b> think of an answer for each category that starts with the letter shown.","Both of you write answers at the same time: on paper or in the Notes app on your own phones.","Tap <b>Start the clock</b>. When the buzzer goes (or you tap Stop early), read your answers out loud.","Tap a player's name for every answer that counts: it must start with the letter, fit the category, and be different from the other player's answer.","Count your valid answers: whoever has more wins the round and gets the trip point (a tie scores nothing). Change the timer or number of categories with the buttons at the top."],
    q20: ["<b>Goal:</b> guess what your partner is thinking of in 20 yes/no questions or fewer.","The thinker either gets a secret from the phone (trip places, food, landmarks, travel things) or thinks of their own.","The guesser asks yes/no questions out loud; tap Yes / No / Sort of after each answer to count it.","<b>Points:</b> guessed it = guesser scores 1. Out of questions or give up = thinker scores 1. The thinker alternates."],
    battle: ["<b>Goal:</b> sink all 5 of your partner's ships before they sink yours.","Each player takes the phone in turn to see their fleet (" + (GD.FLEET || []).map(function(f){ return f[0] + " " + f[1]; }).join(", ") + "). Tap <b>Shuffle</b> until you like it, then <b>Ready</b>. The other player looks away!","Every turn starts with a <b>Pass the phone</b> screen so you never see each other's ships.","Tap a square in your partner's waters to fire: 🌊 miss, 🔥 hit, dark red = ship sunk. One shot per turn, then pass the phone.","Your own fleet (and where you've been hit) is shown underneath.","<b>Points:</b> first to sink the whole fleet scores 1."],
    c4: ["<b>Goal:</b> get four of your discs in a row: across, up/down or diagonally.","Tap any column to drop a disc; it falls to the lowest empty spot.","Players alternate turns. The player who starts alternates each game.","<b>Points:</b> 1 for the win. A full board with no four-in-a-row is a draw."],
    reversi: ["<b>Goal:</b> have more discs of your color when the board is full (or nobody can move).","Black moves first. Place a disc so that one or more of the other color's discs are sandwiched in a straight line (across, up/down or diagonal) between your new disc and one of yours. All the sandwiched discs flip to your color.","Small dots show where you're allowed to play. If you have no legal move, your turn is skipped.","Play each other or <b>vs phone</b> (you're black).","<b>Points:</b> 1 for the win in 2-player mode."],
    mancala: ["<b>Goal:</b> collect the most seeds in your store (the big pit on your right).","On your turn, tap one of your six pits. All its seeds are dropped one at a time into the following pits, counter-clockwise, including your own store but skipping your partner's.","<b>Free turn:</b> if your last seed lands in your own store, you go again.","<b>Capture:</b> if your last seed lands in an empty pit on your side, you take it plus all the seeds directly opposite.","When either side is completely empty, the game ends and each player keeps the seeds left on their own side.","<b>Points:</b> 1 for the win."],
    dots: ["<b>Goal:</b> own the most boxes.","Take turns tapping the gap between two neighboring dots to draw a line.","If your line completes the fourth side of a box, you claim it (your initial appears) and you <b>go again</b>.","Careful: drawing the third side of a box hands your partner a free box!","<b>Points:</b> most boxes wins 1. Try 3×3 for a quick game, 5×5 for a long one."],
    ttt: ["<b>Goal:</b> get three in a row: across, down or diagonally.","X always moves first; the starting player alternates each game.","Play each other, or the phone on easy or hard (on hard, the phone never loses).","<b>Points:</b> 1 for a 2-player win. Games against the phone have their own record and don't count toward the trip score."],
    memory: ["<b>Goal:</b> find the most matching pairs.","On your turn, flip two cards. If they match, you keep them and <b>go again</b>.","If they don't match, they flip back over after a moment and it's your partner's turn. Remember where things were!","<b>Points:</b> most pairs wins 1. Choose 16, 20 or 24 cards."],
    pig: ["<b>Goal:</b> be the first to reach the target score (30, 50 or 100).","On your turn, roll as many times as you like. Each roll adds to your turn total.","Tap <b>Hold</b> to bank your turn total and pass the phone.","Roll a ⚀ (one) and you lose everything you rolled that turn: your turn is over.","<b>Points:</b> first to the target scores 1. The tension is deciding when to stop!"],
    trivia: ["<b>Goal:</b> answer more questions right than your partner.","Each round is 10 questions; you take turns, one question each.","Tap your answer. The right one turns green and there's sometimes a fun fact.","Whoever gets more right out of the 10 wins the round and the trip point. Questions don't repeat until you've seen all of them."],
    wyr: ["Not a competition: just conversation starters for trains, cafés and dinners.","<b>This or that</b> cards: both answer and explain why. <b>Talk cards</b>: take turns answering.","Tap ☆ to save favorites; see them in the ★ Favorites tab.","Cards don't repeat until you've been through all of them."],
    headsup: ["<b>Goal:</b> guess as many words as you can before time runs out.","The <b>guesser</b> holds the phone up on their forehead, screen facing the partner, without looking at it.","The partner gives clues, acts it out (for the 🎭 deck) or hums, but can't say the word itself.","The guesser taps the <b>right half</b> of the screen for ✅ got it, or the <b>left half</b> to ⏭ pass.","When time's up you'll see every word with ✅/⏭. Then swap roles.","A match is one turn each. Whoever guesses more words wins the match and the trip point. Pick a deck and a time at the start."],
    truths: ["<b>Goal:</b> fool your partner, or catch their lie.","The phone gives the teller a topic. They say three statements about it: two true, one false, in any order.","The guesser asks follow-up questions if they want, then names the lie.","<b>Points:</b> caught the lie = guesser scores 1. Fooled them = teller scores 1. The teller alternates."],
    wordgrid: ["<b>Goal:</b> find more words than your partner in the letter grid.","Tap <b>Start</b>. Both of you write words on paper or your own phone until the timer ends.","Words must be 3+ letters, made from letters that touch (sideways, up/down or diagonally), without using the same square twice in one word. \"Qu\" counts as two letters.","When time's up, read your lists. Cross out any word you both found.","Scoring per word: 3–4 letters = 1, 5 = 2, 6 = 3, 7 = 5, 8+ = 11. Enter each player's total.","<b>Points:</b> higher total wins 1."],
    citychain: ["<b>Goal:</b> don't get stuck!","The first player names something in the chosen category starting with the letter shown (e.g. M → <i>Milan</i>).","Type it and tap <b>Go</b>. The next player must start with the <b>last letter</b> of that word (Milan → N → <i>Nice</i> → E…). Hard last letters Q, X and Z are skipped; the letter before is used instead.","No repeats, and you have to answer before your timer runs out.","<b>Points:</b> if your time runs out, your partner scores 1. Honor system for spelling!"],
    checkers: ["<b>Goal:</b> capture all of your partner's pieces or leave them with no move.","Tap one of your pieces, then a highlighted square. Regular pieces move diagonally forward one square.","<b>Jump</b> over a neighboring enemy piece to an empty square behind it to capture it. If you can jump, you <b>must</b>. If you land where you can jump again, you must keep jumping.","Reach the far row and your piece becomes a <b>king</b> ♛, which can move and jump backwards too. Being crowned ends your turn.","<b>Points:</b> 1 for the win. Red starts at the bottom; the first player alternates each game."],
    gomoku: ["<b>Goal:</b> be the first to get five (or more) stones in a row: across, down or diagonally.","Take turns tapping an empty point to place a stone.","Think defensively too: an open row of three or four needs blocking!","<b>Points:</b> 1 for the win. The player who starts alternates each game."],
    yahtzee: ["<b>Goal:</b> score the most points over 13 turns each.","On your turn you get up to 3 rolls. After each roll, tap dice to <b>hold</b> them (they stay put) and re-roll the rest.","Then tap an empty box in your column to score it. Grey numbers show what each box would score. You must fill one box every turn, even with 0.","<b>Upper section:</b> add up just that number (e.g. Fours = total of the 4s). Reach 63+ for a 35-point bonus.","<b>Lower:</b> 3/4 of a kind = sum of all dice · Full house (3+2) = 25 · Small straight (4 in a row) = 30 · Large straight (5 in a row) = 40 · Yahtzee (5 the same) = 50 · Chance = sum of all dice.","Extra Yahtzees score a 100-point bonus and can be used as a full house or straight.","<b>Points:</b> higher grand total wins 1."],
    farkle: ["<b>Goal:</b> be first to the target (2,500, 5,000 or 10,000). When someone gets there, the other player gets <b>one last turn</b> to beat them.","Roll all six dice. Tap the scoring dice you want to keep (at least one), then either <b>roll the rest</b> to push your luck or <b>bank</b> your turn total.","<b>Farkle:</b> if a roll has no scoring dice at all, you lose everything from that turn and the phone passes over.","<b>Hot dice:</b> if all six dice end up kept, you get to roll all six again and keep adding.","<b>Scoring:</b> each 1 = 100 · each 5 = 50 · three of a kind = 100 × the number (three 1s = 1,000) · four of a kind = 1,000 · five = 2,000 · six = 3,000.","<b>Six-dice combos:</b> straight 1–6 = 1,500 · three pairs = 1,500 · four of a kind + a pair = 1,500 · two triplets = 2,500. Combos only count within a single roll.","<b>🏠 House rule (optional toggle):</b> you can also hold non-scoring dice, like a pair of 2s, hoping a later roll completes the set (2-2 now + a 2 next roll = three 2s, 200). Every keep must still add points, so hold the pair alongside a scorer. Held dice reset after hot dice, which only counts if all six kept dice score. Six-dice combos still need a single roll.","Tap <b>✨ Best keep</b> to auto-pick the highest-scoring dice. <b>Points:</b> the winner scores 1."],
    mastermind: ["<b>Goal:</b> crack the secret code of 4 colors in 10 guesses or fewer.","Use a random code from the phone, or let your partner set one in secret. Colors can repeat.","Tap colors to fill your guess, then <b>Check</b>.","Feedback: ⚫ = right color in the right spot · ⚪ = right color, wrong spot. The feedback doesn't say which peg it refers to!","<b>Points:</b> crack it and the solver scores 1. If a code you set isn't cracked, you score 1. The solver alternates."],
    sudoku: ["<b>Goal:</b> fill the grid so that every row, every column and every 3×3 box contains the digits 1–9 exactly once.","Tap a cell, then tap a number. ⌫ clears it. Grey numbers are part of the puzzle and can't be changed.","Turn on <b>Show mistakes</b> if you want wrong numbers highlighted in red.","Every puzzle has exactly one solution. Your puzzle is saved, so you can come back to it. Solve it together or take turns."]
  };
  function howHtml(id){ var h = HOW[id]; if(!h) return ""; return '<details class="gm-how"><summary>❓ How to play</summary><ol>' + h.map(function(x){ return '<li>' + x + '</li>'; }).join("") + '</ol></details>'; }

  var root = null, cur = null, ticks = [], H = {};
  function stopTicks(){ ticks.forEach(function(t){ clearInterval(t); clearTimeout(t); }); ticks = []; }
  function scoreBar(id){
    var s = gameWins(id), n = names();
    var last = null; logArr().forEach(function(r){ if(r.g === id) last = r; });
    var tot = totals();
    return '<div class="gm-score"><span class="gm-pl a">' + esc(n.a) + ' <b>' + (s.a || 0) + '</b></span><span class="gm-vs">wins</span><span class="gm-pl b">' + esc(n.b) + ' <b>' + (s.b || 0) + '</b></span>' +
      (last ? '<button type="button" class="gm-link" data-gact="undolast" title="Remove the last result in this game">↩ undo</button>' : '') +
      '<span class="gm-sub">Trip ' + tot.a + '–' + tot.b + '</span></div>';
  }
  function frame(id, body){
    var g = gById(id);
    root.innerHTML = '<div class="gm-top"><button type="button" class="btn-mini" data-gact="home">← All games</button><h3 class="gm-h">' + g.ic + ' ' + esc(g.t) + '</h3></div>' +
      (g.sc ? '<div id="gmScore">' + scoreBar(id) + '</div>' : '') + howHtml(id) + '<div class="gm-body" id="gmBody">' + body + '</div>';
  }
  function body(html){ var b = document.getElementById("gmBody"); if(b) b.innerHTML = html; }
  function refreshScore(){ var el = document.getElementById("gmScore"); if(el && cur) el.innerHTML = scoreBar(cur); }

  function leaveCur(){ try{ if(cur && H[cur] && H[cur].leave) H[cur].leave(); }catch(e){} }
  var pane = "games";
  function fmtWhen(t){ try{ var d = new Date(t); return d.toLocaleDateString("en-US", {month: "short", day: "numeric"}) + " · " + d.toLocaleTimeString("en-US", {hour: "numeric", minute: "2-digit"}).replace(" ", "").toLowerCase(); }catch(e){ return ""; } }
  function flag(c){ return CITY_FLAG[c] || (c === PRACTICE ? "🏋️" : "📍"); }
  function stakeOf(c){ var st = ld("stakes", {})[c] || {}; return {s: st.s != null ? st.s : (STAKE_DEF[c] || "Loser buys the next coffee"), paid: !!st.paid}; }
  function cardState(){
    var c = tripCity(), tot = totals(), cards = ld("cards", {}), cd = cards[c.name] || null, behind = tot.a === tot.b ? null : (tot.a < tot.b ? "a" : "b");
    return {city: c.name, cd: cd, behind: behind, gap: Math.abs(tot.a - tot.b), ok: c.name !== PRACTICE && c.name !== "Trip" && c.name !== "Back home"};
  }
  function heroHtml(){
    var n = names(), tot = totals(), c = tripCity(), st = streakInfo(), cs = cardState();
    var lead = tot.a === tot.b ? (tot.a ? "All square! 🤝" : "First win of the trip takes the lead") : esc(n[tot.a > tot.b ? "a" : "b"]) + " leads by " + Math.abs(tot.a - tot.b);
    var where = c.name === PRACTICE ? "Warm-up · the trip score starts on day 1" : (c.day ? "Day " + c.day + " · " : "") + flag(c.name) + " " + esc(c.name);
    var streak = st.cur.n >= 2 ? '<div class="gm-hl">🔥 ' + nm(st.cur.w) + ' has won ' + st.cur.n + ' in a row</div>' : "";
    var stake = cs.ok ? '<div class="gm-hl">🍷 ' + esc(c.name) + ' stakes: ' + esc(stakeOf(c.name).s) + '</div>' : "";
    var card = "";
    if(cs.ok && cs.cd && cs.cd.armed) card = '<div class="gm-card2 armed">🃏 <b>Double armed</b> for ' + nm(cs.cd.p) + ': their next win counts 2. If they lose the next game, it\'s gone. <button type="button" class="gm-link" data-gact="card-off">put it back</button></div>';
    else if(cs.ok && cs.cd && cs.cd.used) card = '<div class="gm-card2 used">🃏 ' + esc(n[cs.cd.p]) + '\'s ' + esc(cs.city) + ' Double card: ' + (cs.cd.res === "won" ? "cashed in for 2 points 💰" : "burned 🔥") + '</div>';
    else if(cs.ok && cs.behind) card = '<div class="gm-card2">🃏 ' + nm(cs.behind) + ' is behind, so gets one <b>Double Points</b> card in ' + esc(cs.city) + '. Play it before a game: win and it counts 2. <button type="button" class="gm-btn sm pri" data-gact="card-arm">Play it</button></div>';
    return '<div class="gm-hero"><div class="gm-where">' + where + '</div>' +
      '<div class="gm-big"><span class="a"><small>' + esc(n.a) + '</small><b>' + tot.a + '</b></span><span class="gm-vs">vs</span><span class="b"><small>' + esc(n.b) + '</small><b>' + tot.b + '</b></span></div>' +
      '<div class="gm-hl">' + lead + '</div>' + streak + stake + card + '</div>';
  }
  function medalsHtml(){
    var n = names(), rows = [], titles = {a:0, b:0, t:0}, unplayed = 0;
    GAMES.filter(function(g){ return g.sc; }).forEach(function(g){
      var s = gameWins(g.id); if(!s.a && !s.b){ unplayed++; return; }
      var m = s.a === s.b ? "t" : (s.a > s.b ? "a" : "b"); titles[m]++;
      rows.push({g: g, s: s, m: m, n: s.a + s.b});
    });
    rows.sort(function(x, y){ return y.n - x.n; });
    if(!rows.length) return '<p class="gm-note">No games finished yet on the trip. Win one to claim your first 🥇 title.</p>';
    return '<div class="gm-medsum"><span>🥇 <b class="gm-a">' + esc(n.a) + '</b> ' + titles.a + ' titles</span><span>🥇 <b class="gm-b">' + esc(n.b) + '</b> ' + titles.b + ' titles</span>' + (titles.t ? '<span>🤝 ' + titles.t + ' tied</span>' : '') + '</div>' +
      '<table class="gm-tbl"><thead><tr><th>Game</th><th class="gm-a">' + esc(n.a) + '</th><th class="gm-b">' + esc(n.b) + '</th><th>Title</th></tr></thead><tbody>' +
      rows.map(function(r){ return '<tr><td>' + r.g.ic + ' ' + esc(r.g.t) + '</td><td class="num' + (r.m === "a" ? " lead" : "") + '">' + r.s.a + '</td><td class="num' + (r.m === "b" ? " lead" : "") + '">' + r.s.b + '</td><td>' + (r.m === "t" ? "🤝" : '🥇 <span class="gm-' + r.m + '">' + esc(n[r.m]) + '</span>') + '</td></tr>'; }).join("") +
      '</tbody></table>' + (unplayed ? '<p class="gm-note">' + unplayed + ' games not played yet. Plenty of titles up for grabs.</p>' : '');
  }
  function citiesHtml(){
    var n = names(), arr = logArr().filter(counted), now = tripCity(), order = cityOrder(), seen = {};
    arr.forEach(function(r){ if(order.indexOf(r.c) < 0 && !seen[r.c]){ seen[r.c] = 1; order.push(r.c); } });
    var cards = ld("cards", {}), passed = true;
    var rows = order.map(function(c){
      var s = totals(arr.filter(function(r){ return r.c === c; })), isNow = c === now.name, st = stakeOf(c), played = s.a + s.b > 0;
      if(isNow) passed = false;
      var done = passed && !isNow, win = s.a === s.b ? null : (s.a > s.b ? "a" : "b");
      var res = !played ? (done ? '<span class="gm-mut">no games</span>' : (isNow ? '<span class="gm-mut">no games yet</span>' : '<span class="gm-mut">coming up</span>')) : (win ? (done ? '👑 ' + nm(win) + ' won ' + esc(c) : nm(win) + ' leads') : (done ? "🤝 tied" : "🤝 level"));
      var owe = played && win && done ? '<div class="gm-owe">' + (st.paid ? '✅ Settled: ' : '💸 ' + nm(other(win)) + ' owes: ') + esc(st.s) + ' <button type="button" class="gm-link" data-gact="stake-paid" data-c="' + esc(c) + '">' + (st.paid ? "undo" : "mark settled") + '</button></div>' : '';
      var cd = cards[c] && cards[c].used ? ' · 🃏 ' + esc(n[cards[c].p]) + ' ' + (cards[c].res === "won" ? "doubled" : "burned a card") : '';
      return '<div class="gm-city' + (isNow ? " now" : "") + (done ? " done" : "") + '"><div class="gm-city-h"><b>' + flag(c) + ' ' + esc(c) + '</b>' + (isNow ? ' <span class="gm-pill">📍 now</span>' : '') +
        '<span class="gm-city-s"><b class="gm-a">' + s.a + '</b>–<b class="gm-b">' + s.b + '</b></span></div><div class="gm-city-r">' + res + cd + '</div>' + owe +
        (!done || !played ? '<label class="gm-stk">🍷 Stakes <input class="gm-in sm gm-stake" data-c="' + esc(c) + '" maxlength="60" value="' + esc(st.s) + '"></label>' : '') + '</div>';
    }).join("");
    var won = {a:0, b:0}; passed = true;
    order.forEach(function(c){ if(c === now.name) passed = false; if(!passed) return; var s = totals(arr.filter(function(r){ return r.c === c; })); if(s.a !== s.b) won[s.a > s.b ? "a" : "b"]++; });
    return '<div class="gm-medsum"><span>👑 Cities won: <b class="gm-a">' + esc(n.a) + '</b> ' + won.a + '</span><span><b class="gm-b">' + esc(n.b) + '</b> ' + won.b + '</span></div>' + rows +
      '<p class="gm-note">Results are tagged with the city you sleep in that day (before noon on a travel day, it\'s the city you\'re leaving). The loser of each city pays the stake.</p>';
  }
  function historyHtml(){
    var n = names(), all = logArr(), arr = all.filter(counted).reverse(), st = streakInfo(), pr = all.filter(function(r){ return !counted(r); }), prT = {a:0, b:0};
    pr.forEach(function(r){ prT[r.w]++; });
    var list = arr.slice(0, 60).map(function(r){ var g = gById(r.g) || {ic: "🎲", t: r.g}; return '<li><span class="gm-hw">' + g.ic + '</span><span class="gm-hm"><b class="gm-' + r.w + '">' + esc(n[r.w]) + '</b> won ' + esc(g.t) + (r.p > 1 ? ' <span class="gm-pill">×2</span>' : '') + (r.x ? ' <span class="gm-mut">' + esc(r.x) + '</span>' : '') + '<small>' + flag(r.c) + ' ' + esc(r.c) + ' · ' + fmtWhen(r.t) + '</small></span><button type="button" class="gm-x" data-gact="undo" data-id="' + esc(r.id) + '" title="Remove this result">✕</button></li>'; }).join("");
    return (st.best.n >= 2 ? '<div class="gm-medsum"><span>🔥 Now: ' + (st.cur.n >= 2 ? nm(st.cur.w) + ' ×' + st.cur.n : 'no streak') + '</span><span>🏅 Longest: ' + nm(st.best.w) + ' ×' + st.best.n + '</span></div>' : '') +
      (list ? '<ul class="gm-hist">' + list + '</ul>' + (arr.length > 60 ? '<p class="gm-note">Showing the latest 60 of ' + arr.length + '.</p>' : '') : '<p class="gm-note">No results yet. Finished games show up here; tap ✕ to undo a mis-tap.</p>') +
      (pr.length ? '<p class="gm-note">🏋️ Warm-up games before the trip (not counted): ' + esc(n.a) + ' ' + prT.a + ' · ' + esc(n.b) + ' ' + prT.b + '</p>' : '') +
      '<details class="gm-how"><summary>💾 Backup &amp; sharing</summary><p class="gm-note" style="text-align:left">Scores, stakes and Double cards sync between your phones automatically when sync is on (☁ in the header). No sync? Copy a backup code here and paste it on the other phone: results are merged, never duplicated.</p>' +
      '<div class="gm-row"><button type="button" class="gm-btn" data-gact="bk-copy">📋 Copy backup code</button><button type="button" class="gm-btn" data-gact="bk-paste">📥 Paste a backup</button></div>' +
      '<textarea id="gmBk" class="gm-in" rows="3" placeholder="Backup code appears here / paste one here" spellcheck="false"></textarea>' +
      '<div class="gm-row"><button type="button" class="gm-link danger" data-gact="bk-clear">🧹 Clear every result</button></div></details>';
  }
  function home(){
    leaveCur(); cur = null; stopTicks();
    var n = names(), P = {games: "🎮 Games", medals: "🏅 Medals", cities: "🌍 Cities", history: "📜 History"}; if(MULTI) P.board = "🏆 Leaderboard";
    var paneHtml = pane === "board" && MULTI ? boardHtml() : pane === "medals" ? medalsHtml() : pane === "cities" ? citiesHtml() : pane === "history" ? historyHtml() :
      GROUPS.map(function(gr){ var gs = GAMES.filter(function(g){ return g.g === gr[0]; }); if(!gs.length) return ""; return '<h4 class="gm-gh">' + gr[1] + '</h4><div class="gm-grid">' + gs.map(function(g){ var s = g.sc ? gameWins(g.id) : null, m = s && (s.a || s.b) ? (s.a === s.b ? "🤝" : "🥇" + '<span class="gm-' + (s.a > s.b ? "a" : "b") + '">' + esc(n[s.a > s.b ? "a" : "b"]) + '</span>') : ""; return '<button type="button" class="gm-card" data-gact="open" data-g="' + g.id + '"><span class="gm-ic">' + g.ic + '</span><span class="gm-ct">' + esc(g.t) + '</span><span class="gm-cd">' + esc(g.d) + '</span>' + (m ? '<span class="gm-cm">' + m + ' ' + s.a + '–' + s.b + '</span>' : '') + '</button>'; }).join("") + '</div>'; }).join("");
    root.innerHTML = '<p class="gm-intro">Pass-and-play on one phone, offline on trains and planes. Every finished game is worth 1 trip point.</p>' +
      (MULTI ? sidesPicker() : '<div class="gm-names"><label>Player 1 <input id="gmNa" maxlength="14" autocomplete="off" value="' + esc(n.a) + '"></label><label>Player 2 <input id="gmNb" maxlength="14" autocomplete="off" value="' + esc(n.b) + '"></label></div>') +
      heroHtml() +
      '<div class="gm-seg gm-tabs">' + Object.keys(P).map(function(k){ return '<button type="button" data-gact="pane" data-p="' + k + '" class="' + (pane === k ? "on" : "") + '">' + P[k] + '</button>'; }).join("") + '</div>' +
      '<div id="gmPane">' + paneHtml + '</div>';
  }
  function open(id){ leaveCur(); stopTicks(); cur = id; if(H[id] && H[id].start) H[id].start(); try{ window.scrollTo({top: 0}); }catch(e){} }

  /* ------------------------------------------------------------------ HANGMAN */
  var WORDS = GD.WORDS;
  var HM = { st: null };
  function hmTurn(){ return ld("hm_turn", "a"); }
  function hmSetup(){
    var t = hmTurn();
    frame("hangman", '<div class="gm-turn">' + nm(t) + ' guesses next</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="hm-rand">🎲 Pick a word for me</button><button type="button" class="gm-btn" data-gact="hm-own">✍️ ' + esc(names()[other(t)]) + ' sets a word</button></div>' +
      '<p class="gm-note">Pick a word: you get a category hint. Set a word: the other player types one in secret, then hands the phone over.</p>' +
      '<div class="gm-row"><button type="button" class="gm-link" data-gact="hm-swap">Switch who guesses</button></div>');
  }
  function hmOwnForm(){
    var t = hmTurn();
    body('<div class="gm-turn">' + nm(other(t)) + ', type a secret word or phrase</div>' +
      '<p class="gm-note">Don\'t let ' + esc(names()[t]) + ' peek! Letters, spaces, accents and apostrophes are fine.</p>' +
      '<input id="hmSecret" class="gm-in gm-secret" type="text" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="Secret word">' +
      '<label class="gm-lbl" for="hmHint">Optional hint (shown to the guesser)</label><input id="hmHint" class="gm-in" type="text" maxlength="40" autocomplete="off" placeholder="e.g. Something we ate">' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="hm-ownstart">Start, then hand the phone over</button><button type="button" class="gm-btn" data-gact="hm-back">Cancel</button></div>');
    var i = document.getElementById("hmSecret"); if(i) i.focus();
  }
  function hmStart(word, cat, mode){
    var t = hmTurn();
    HM.st = { word: word, cat: cat, mode: mode, guesser: t, setter: other(t), g: {}, wrong: 0, max: 7, done: false, won: false };
    hmDraw();
  }
  function hmNeed(w){ var set = {}; for(var i = 0; i < w.length; i++){ var c = normCh(w[i]); if(c.length === 1 && c >= "A" && c <= "Z") set[c] = 1; } return set; }
  function hmSvg(n){
    var parts = ['<circle cx="86" cy="38" r="12"/>','<line x1="86" y1="50" x2="86" y2="92"/>','<line x1="86" y1="60" x2="70" y2="78"/>','<line x1="86" y1="60" x2="102" y2="78"/>','<line x1="86" y1="92" x2="72" y2="118"/>','<line x1="86" y1="92" x2="100" y2="118"/>','<path d="M80 44 q6 -5 12 0"/>'];
    return '<svg class="hm-svg" viewBox="0 0 120 150" aria-label="' + n + ' wrong guesses"><g class="gal"><line x1="10" y1="142" x2="112" y2="142"/><line x1="30" y1="142" x2="30" y2="10"/><line x1="30" y1="10" x2="86" y2="10"/><line x1="86" y1="10" x2="86" y2="26"/></g>' + parts.slice(0, n).join("") + '</svg>';
  }
  function hmDraw(){
    var s = HM.st, need = hmNeed(s.word);
    var words = s.word.split(" "), wordHtml = words.map(function(w){
      var o = "";
      for(var i = 0; i < w.length; i++){
        var ch = w[i], c = normCh(ch);
        if(c.length === 1 && c >= "A" && c <= "Z"){
          var got = !!s.g[c], show = got || s.done;
          o += '<span class="hm-l' + (show && !got ? ' miss' : '') + '">' + (show ? esc(ch.toUpperCase()) : "&nbsp;") + '</span>';
        } else { o += '<span class="hm-x">' + esc(ch) + '</span>'; }
      }
      return '<span class="hm-w">' + o + '</span>';
    }).join("");
    var kb = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(function(c){
      var used = !!s.g[c], cls = used ? (need[c] ? " hit" : " miss") : "";
      return '<button type="button" class="hm-k' + cls + '" data-gact="hm-k" data-k="' + c + '"' + (used || s.done ? " disabled" : "") + '>' + c + '</button>';
    }).join("");
    var msg = "";
    if(s.done){
      msg = s.won ? '<div class="gm-msg win">🎉 ' + esc(names()[s.guesser]) + ' got it!</div>' : '<div class="gm-msg lose">So close! It was “' + esc(s.word) + '”.</div>';
      msg += '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="hm-next">Next round →</button></div>';
    }
    body('<div class="gm-turn">' + nm(s.guesser) + ' is guessing</div>' +
      '<div class="hm-wrap">' + hmSvg(s.wrong) + '<div><div class="hm-cat">' + (s.cat ? esc(s.cat) : "Mystery word") + '</div><div class="hm-lives">' + (s.max - s.wrong) + ' wrong guesses left</div></div></div>' +
      '<div class="hm-word">' + wordHtml + '</div>' + msg + (s.done ? "" : '<div class="hm-kb">' + kb + '</div>'));
  }
  function hmGuess(c){
    var s = HM.st; if(!s || s.done || s.g[c]) return;
    s.g[c] = 1;
    var need = hmNeed(s.word);
    if(!need[c]) s.wrong++;
    var left = Object.keys(need).filter(function(k){ return !s.g[k]; }).length;
    if(left === 0){ s.done = true; s.won = true; addPt("hangman", s.guesser); }
    else if(s.wrong >= s.max){ s.done = true; s.won = false; if(s.mode === "own") addPt("hangman", s.setter); }
    if(s.done){ sv("hm_turn", other(s.guesser)); refreshScore(); }
    hmDraw();
  }
  H.hangman = {
    start: hmSetup,
    act: function(a, b){
      if(a === "hm-rand"){ var cat = rnd(Object.keys(WORDS)); hmStart(rnd(WORDS[cat]), cat, "rand"); }
      else if(a === "hm-own") hmOwnForm();
      else if(a === "hm-back") hmSetup();
      else if(a === "hm-swap"){ sv("hm_turn", other(hmTurn())); hmSetup(); }
      else if(a === "hm-ownstart"){
        var w = (document.getElementById("hmSecret").value || "").replace(/\s+/g, " ").trim();
        var h = (document.getElementById("hmHint").value || "").trim();
        if(!Object.keys(hmNeed(w)).length){ alert("Type a word with at least one letter."); return; }
        hmStart(w, h ? "Hint: " + h : "Set by " + names()[other(hmTurn())], "own");
      }
      else if(a === "hm-k") hmGuess(b.getAttribute("data-k"));
      else if(a === "hm-next") hmSetup();
    }
  };

  /* ------------------------------------------------------------- TIC-TAC-TOE */
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  var TT = null;
  function ttWinner(b){ for(var i = 0; i < LINES.length; i++){ var l = LINES[i]; if(b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return {p: b[l[0]], line: l}; } return b.every(function(x){ return x; }) ? {p: "draw", line: []} : null; }
  function ttMinimax(b, me, turn){
    var w = ttWinner(b);
    if(w){ return w.p === "draw" ? 0 : (w.p === me ? 10 : -10); }
    var best = turn === me ? -99 : 99;
    for(var i = 0; i < 9; i++){ if(!b[i]){ b[i] = turn; var sc = ttMinimax(b, me, turn === "X" ? "O" : "X"); b[i] = ""; sc = sc > 0 ? sc - 1 : sc < 0 ? sc + 1 : 0; if(turn === me) best = Math.max(best, sc); else best = Math.min(best, sc); } }
    return best;
  }
  function ttCpuMove(){
    var b = TT.b, me = TT.cpu, opp = me === "X" ? "O" : "X", free = range(9).filter(function(i){ return !b[i]; });
    if(!free.length) return;
    var pick = null;
    if(TT.mode === "hard"){
      var best = -99;
      free.forEach(function(i){ b[i] = me; var sc = ttMinimax(b, me, opp); b[i] = ""; if(sc > best){ best = sc; pick = i; } });
    } else {
      if(Math.random() < 0.6){ free.forEach(function(i){ if(pick == null){ b[i] = me; if(ttWinner(b) && ttWinner(b).p === me) pick = i; b[i] = ""; } }); }
      if(pick == null) pick = rnd(free);
    }
    ttPlay(pick, true);
  }
  function ttNew(){
    var mode = ld("ttt_mode", "2p");
    TT = { b: ["","","","","","","","",""], turn: "X", mode: mode, over: null };
    if(mode === "2p"){ var st = ld("ttt_start", "a"); TT.X = st; TT.O = other(st); sv("ttt_start", other(st)); }
    else { var cf = ld("ttt_cpufirst", false); TT.cpu = cf ? "X" : "O"; sv("ttt_cpufirst", !cf); }
    ttDraw();
    if(TT.mode !== "2p" && TT.cpu === "X") ticks.push(setTimeout(ttCpuMove, 450));
  }
  function ttLabel(sym){ if(TT.mode === "2p") return nm(TT[sym]) + ' (' + sym + ')'; return (sym === TT.cpu ? "📱 Phone" : "You") + ' (' + sym + ')'; }
  function ttDraw(){
    var w = TT.over, wl = w ? w.line : [];
    var status = w ? (w.p === "draw" ? '<div class="gm-msg">It\'s a draw 🤝</div>' : '<div class="gm-msg win">' + ttLabel(w.p) + ' wins!</div>') : '<div class="gm-turn">' + ttLabel(TT.turn) + ' to move</div>';
    var rec = ld("ttt_cpu", {w:0, l:0, d:0});
    var seg = '<div class="gm-seg">' + [["2p","2 players"],["easy","vs phone · easy"],["hard","vs phone · hard"]].map(function(m){ return '<button type="button" data-gact="tt-mode" data-m="' + m[0] + '" class="' + (TT.mode === m[0] ? "on" : "") + '">' + m[1] + '</button>'; }).join("") + '</div>';
    body(seg + status + '<div class="tt-b">' + TT.b.map(function(v, i){ return '<button type="button" class="tt-c' + (v ? " " + v.toLowerCase() : "") + (wl.indexOf(i) >= 0 ? " w" : "") + '" data-gact="tt" data-i="' + i + '"' + (v || w ? " disabled" : "") + ' aria-label="cell ' + (i + 1) + '">' + (v || "") + '</button>'; }).join("") + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="tt-new">New game</button></div>' +
      (TT.mode !== "2p" ? '<div class="tt-rec">Your record vs the phone: ' + rec.w + ' W · ' + rec.l + ' L · ' + rec.d + ' D (not counted in the trip score)</div>' : '<div class="tt-rec">X always moves first; the starter alternates each game.</div>'));
  }
  function ttPlay(i, byCpu){
    if(TT.over || TT.b[i]) return;
    if(TT.mode !== "2p" && !byCpu && TT.turn === TT.cpu) return;
    TT.b[i] = TT.turn;
    var w = ttWinner(TT.b);
    if(w){
      TT.over = w;
      if(TT.mode === "2p"){ if(w.p !== "draw"){ addPt("ttt", TT[w.p]); refreshScore(); } }
      else { var rec = ld("ttt_cpu", {w:0, l:0, d:0}); if(w.p === "draw") rec.d++; else if(w.p === TT.cpu) rec.l++; else rec.w++; sv("ttt_cpu", rec); }
    } else { TT.turn = TT.turn === "X" ? "O" : "X"; }
    ttDraw();
    if(!TT.over && TT.mode !== "2p" && TT.turn === TT.cpu) ticks.push(setTimeout(ttCpuMove, 420));
  }
  H.ttt = {
    start: function(){ frame("ttt", ""); ttNew(); },
    act: function(a, b){
      if(a === "tt") ttPlay(+b.getAttribute("data-i"), false);
      else if(a === "tt-new"){ stopTicks(); ttNew(); }
      else if(a === "tt-mode"){ stopTicks(); sv("ttt_mode", b.getAttribute("data-m")); ttNew(); }
    }
  };

  /* ------------------------------------------------------------ CONNECT FOUR */
  var C4 = null, C4R = 6, C4C = 7;
  function c4New(){ var st = ld("c4_start", "a"); sv("c4_start", other(st)); C4 = { b: range(C4R).map(function(){ return range(C4C).map(function(){ return ""; }); }), turn: st, over: false, win: [], last: null, moves: 0 }; c4Draw(); }
  function c4Draw(){
    var cells = "";
    for(var r = 0; r < C4R; r++) for(var c = 0; c < C4C; c++){
      var v = C4.b[r][c], isW = C4.win.some(function(p){ return p[0] === r && p[1] === c; }), isL = C4.last && C4.last[0] === r && C4.last[1] === c;
      cells += '<button type="button" class="c4-c' + (v ? " " + v : "") + (isW ? " w" : "") + (isL ? " drop" : "") + '" data-gact="c4" data-c="' + c + '" aria-label="column ' + (c + 1) + '">' + (v ? "<i></i>" : "") + '</button>';
    }
    var status = C4.over ? (C4.win.length ? '<div class="gm-msg win"><span class="c4-dot ' + C4.over + '"></span>' + esc(names()[C4.over]) + ' connects four!</div>' : '<div class="gm-msg">Board full: a draw 🤝</div>') : '<div class="gm-turn"><span class="c4-dot ' + C4.turn + '"></span>' + nm(C4.turn) + '\'s turn: tap a column</div>';
    body(status + '<div class="c4-b">' + cells + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="c4-new">New game</button></div><p class="gm-note">' + esc(names().a) + ' is red, ' + esc(names().b) + ' is yellow. The starter alternates each game.</p>');
  }
  function c4Line(r, c, dr, dc, p){ var out = []; var rr = r + dr, cc = c + dc; while(rr >= 0 && rr < C4R && cc >= 0 && cc < C4C && C4.b[rr][cc] === p){ out.push([rr, cc]); rr += dr; cc += dc; } return out; }
  function c4Drop(c){
    if(C4.over) return;
    var r = -1; for(var i = C4R - 1; i >= 0; i--){ if(!C4.b[i][c]){ r = i; break; } }
    if(r < 0) return;
    var p = C4.turn; C4.b[r][c] = p; C4.last = [r, c]; C4.moves++;
    var dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for(var d = 0; d < dirs.length; d++){
      var line = [[r, c]].concat(c4Line(r, c, dirs[d][0], dirs[d][1], p), c4Line(r, c, -dirs[d][0], -dirs[d][1], p));
      if(line.length >= 4){ C4.over = p; C4.win = line; addPt("c4", p); refreshScore(); break; }
    }
    if(!C4.over && C4.moves >= C4R * C4C) C4.over = "draw";
    if(!C4.over) C4.turn = other(p);
    c4Draw();
  }
  H.c4 = { start: function(){ frame("c4", ""); c4New(); }, act: function(a, b){ if(a === "c4") c4Drop(+b.getAttribute("data-c")); else if(a === "c4-new") c4New(); } };

  /* ----------------------------------------------------------- DOTS & BOXES */
  var DB = null;
  function dbNew(){
    var n = ld("db_n", 4), st = ld("db_start", "a"); sv("db_start", other(st));
    DB = { n: n, h: range(n + 1).map(function(){ return range(n).map(function(){ return ""; }); }), v: range(n).map(function(){ return range(n + 1).map(function(){ return ""; }); }), box: range(n).map(function(){ return range(n).map(function(){ return ""; }); }), turn: st, over: false, last: null, cnt: {a:0, b:0} };
    dbDraw();
  }
  function dbDraw(){
    var n = DB.n, N = 2 * n + 1, cells = "", ini = { a: esc((names().a || "1").charAt(0).toUpperCase()), b: esc((names().b || "2").charAt(0).toUpperCase()) };
    for(var r = 0; r < N; r++) for(var c = 0; c < N; c++){
      if(r % 2 === 0 && c % 2 === 0) cells += '<span class="db-d"></span>';
      else if(r % 2 === 0){ var hr = r / 2, hc = (c - 1) / 2, hv = DB.h[hr][hc], hl = DB.last && DB.last[0] === "h" && DB.last[1] === hr && DB.last[2] === hc; cells += '<button type="button" class="db-h' + (hv ? " " + hv : "") + (hl ? " last" : "") + '" data-gact="db" data-t="h" data-r="' + hr + '" data-c="' + hc + '"' + (hv || DB.over ? " disabled" : "") + ' aria-label="line"></button>'; }
      else if(c % 2 === 0){ var vr = (r - 1) / 2, vc = c / 2, vv = DB.v[vr][vc], vl = DB.last && DB.last[0] === "v" && DB.last[1] === vr && DB.last[2] === vc; cells += '<button type="button" class="db-v' + (vv ? " " + vv : "") + (vl ? " last" : "") + '" data-gact="db" data-t="v" data-r="' + vr + '" data-c="' + vc + '"' + (vv || DB.over ? " disabled" : "") + ' aria-label="line"></button>'; }
      else { var bo = DB.box[(r - 1) / 2][(c - 1) / 2]; cells += '<span class="db-x' + (bo ? " " + bo : "") + '">' + (bo ? ini[bo] : "") + '</span>'; }
    }
    var tmpl = "repeat(" + n + ",14px 1fr) 14px";
    var status;
    if(DB.over){ status = DB.cnt.a === DB.cnt.b ? '<div class="gm-msg">Tie game, ' + DB.cnt.a + '–' + DB.cnt.b + ' 🤝</div>' : '<div class="gm-msg win">' + esc(names()[DB.cnt.a > DB.cnt.b ? "a" : "b"]) + ' wins ' + Math.max(DB.cnt.a, DB.cnt.b) + '–' + Math.min(DB.cnt.a, DB.cnt.b) + '!</div>'; }
    else status = '<div class="gm-turn">' + nm(DB.turn) + '\'s turn: tap between two dots</div>';
    var seg = '<div class="gm-seg">' + [3,4,5].map(function(k){ return '<button type="button" data-gact="db-size" data-n="' + k + '" class="' + (DB.n === k ? "on" : "") + '">' + k + '×' + k + '</button>'; }).join("") + '</div>';
    body(seg + status + '<div class="gm-score" style="margin:0 0 6px"><span class="gm-pl a">' + esc(names().a) + ' <b>' + DB.cnt.a + '</b></span><span class="gm-vs">boxes</span><span class="gm-pl b">' + esc(names().b) + ' <b>' + DB.cnt.b + '</b></span></div>' +
      '<div class="db-g" style="grid-template-columns:' + tmpl + ';grid-template-rows:' + tmpl + '">' + cells + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="db-new">New game</button></div><p class="gm-note">Draw a line on your turn. Close a box to claim it, then go again. Most boxes wins.</p>');
  }
  function dbDone(i, j){ return DB.h[i][j] && DB.h[i + 1][j] && DB.v[i][j] && DB.v[i][j + 1]; }
  function dbPlay(t, r, c){
    if(DB.over) return;
    var arr = t === "h" ? DB.h : DB.v; if(arr[r][c]) return;
    var p = DB.turn; arr[r][c] = p; DB.last = [t, r, c];
    var cand = t === "h" ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]], got = 0;
    cand.forEach(function(q){ var i = q[0], j = q[1]; if(i >= 0 && i < DB.n && j >= 0 && j < DB.n && !DB.box[i][j] && dbDone(i, j)){ DB.box[i][j] = p; DB.cnt[p]++; got++; } });
    if(DB.cnt.a + DB.cnt.b === DB.n * DB.n){ DB.over = true; if(DB.cnt.a !== DB.cnt.b){ addPt("dots", DB.cnt.a > DB.cnt.b ? "a" : "b"); refreshScore(); } }
    else if(!got) DB.turn = other(p);
    dbDraw();
  }
  H.dots = {
    start: function(){ frame("dots", ""); dbNew(); },
    act: function(a, b){
      if(a === "db") dbPlay(b.getAttribute("data-t"), +b.getAttribute("data-r"), +b.getAttribute("data-c"));
      else if(a === "db-new") dbNew();
      else if(a === "db-size"){ sv("db_n", +b.getAttribute("data-n")); dbNew(); }
    }
  };

  /* -------------------------------------------------------------- CATEGORIES */
  var CAT_LIST = GD.CAT_LIST;
  var LETTERS = "ABCDEFGHIJKLMNOPRSTW".split("");
  var CA = null;
  function caNew(){ CA = { phase: "ready", letter: rnd(LETTERS), cats: shuffle(CAT_LIST).slice(0, ld("cats_n", 8)), secs: ld("cats_secs", 90), end: 0, marks: {} }; caDraw(); }
  function caList(score){
    return '<ul class="ca-list">' + CA.cats.map(function(t, i){
      var m = CA.marks[i] || {};
      return '<li><span class="n">' + (i + 1) + '</span><span class="t">' + esc(t) + '</span>' + (score ? '<button type="button" class="ca-pick a' + (m.a ? " on" : "") + '" data-gact="ca-mark" data-i="' + i + '" data-w="a">' + esc(names().a) + '</button><button type="button" class="ca-pick b' + (m.b ? " on" : "") + '" data-gact="ca-mark" data-i="' + i + '" data-w="b">' + esc(names().b) + '</button>' : '') + '</li>';
    }).join("") + '</ul>';
  }
  function caFmt(ms){ var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function caDraw(){
    if(CA.phase === "ready"){
      var segT = '<div class="gm-seg">' + [60, 90, 120].map(function(s){ return '<button type="button" data-gact="ca-secs" data-s="' + s + '" class="' + (CA.secs === s ? "on" : "") + '">' + s + 's</button>'; }).join("") + [6, 8, 10].map(function(k){ return '<button type="button" data-gact="ca-n" data-n="' + k + '" class="' + (CA.cats.length === k ? "on" : "") + '">' + k + ' categories</button>'; }).join("") + '</div>';
      body(segT + '<div class="hm-cat">Your letter</div><div class="ca-letter">' + CA.letter + '</div>' + caList(false) +
        '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ca-go">▶ Start the clock</button><button type="button" class="gm-btn" data-gact="ca-new">🔀 New letter</button></div>' +
        '<p class="gm-note">Each of you writes one answer per category that starts with the letter (paper, or the Notes app on your own phone). When time\'s up, read them out. Answers only count if they\'re different from each other.</p>');
    } else if(CA.phase === "run"){
      body('<div class="ca-letter">' + CA.letter + '</div><div class="ca-clock" id="caClock">' + caFmt(CA.end - Date.now()) + '</div>' + caList(false) +
        '<div class="gm-row"><button type="button" class="gm-btn" data-gact="ca-stop">⏹ Stop early</button></div>');
    } else if(CA.phase === "score"){
      body('<div class="gm-msg">⏰ Time! Letter ' + CA.letter + '</div><p class="gm-note">Tap a name for each answer that counts (it starts with ' + CA.letter + ' and the other player didn\'t write the same thing).</p>' + caList(true) +
        '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ca-save">Save round</button><button type="button" class="gm-btn" data-gact="ca-new">Skip and play again</button></div>');
    } else if(CA.phase === "done"){
      var tA = 0, tB = 0; Object.keys(CA.marks).forEach(function(k){ if(CA.marks[k].a) tA++; if(CA.marks[k].b) tB++; });
      body('<div class="gm-msg win">This round: ' + esc(names().a) + ' ' + tA + ' · ' + esc(names().b) + ' ' + tB + '</div><div class="gm-msg">' + (tA === tB ? "🤝 Tied round: no trip point" : "🏆 " + esc(names()[tA > tB ? "a" : "b"]) + " wins the round") + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ca-new">Next round →</button></div>');
    }
  }
  function caTick(){
    var el = document.getElementById("caClock"), left = CA.end - Date.now();
    if(el){ el.textContent = caFmt(left); el.classList.toggle("low", left <= 10000); }
    if(left <= 0){ stopTicks(); CA.phase = "score"; buzz(); caDraw(); }
  }
  H.cats = {
    start: function(){ frame("cats", ""); caNew(); },
    act: function(a, b){
      if(a === "ca-new"){ stopTicks(); caNew(); }
      else if(a === "ca-secs"){ CA.secs = +b.getAttribute("data-s"); sv("cats_secs", CA.secs); caDraw(); }
      else if(a === "ca-n"){ var k = +b.getAttribute("data-n"); sv("cats_n", k); CA.cats = shuffle(CAT_LIST).slice(0, k); caDraw(); }
      else if(a === "ca-go"){ CA.phase = "run"; CA.end = Date.now() + CA.secs * 1000; caDraw(); stopTicks(); ticks.push(setInterval(caTick, 250)); }
      else if(a === "ca-stop"){ stopTicks(); CA.phase = "score"; caDraw(); }
      else if(a === "ca-mark"){ var i = b.getAttribute("data-i"), w = b.getAttribute("data-w"); CA.marks[i] = CA.marks[i] || {}; CA.marks[i][w] = !CA.marks[i][w]; b.classList.toggle("on", !!CA.marks[i][w]); }
      else if(a === "ca-save"){ var tA = 0, tB = 0; Object.keys(CA.marks).forEach(function(k){ if(CA.marks[k].a) tA++; if(CA.marks[k].b) tB++; }); CA.res = {a: tA, b: tB}; if(tA !== tB){ var cw = tA > tB ? "a" : "b"; addWin("cats", cw, {x: CA.res[cw] + "–" + CA.res[other(cw)]}); } refreshScore(); CA.phase = "done"; caDraw(); }
    }
  };

  /* --------------------------------------------- WOULD YOU RATHER / TALK */
  var WYR = GD.WYR;
  var TALK = GD.TALK;
  var CARDS = WYR.map(function(t){ return {k: "This or that", t: "Would you rather " + t}; }).concat(TALK.map(function(t){ return {k: "Talk card", t: t}; }));
  var WY = { view: "deck" };
  function wyDeck(){
    var d = ld("wyr_deck", null);
    if(!d || !d.order || d.order.length !== CARDS.length){ d = { order: shuffle(range(CARDS.length)), pos: 0 }; sv("wyr_deck", d); }
    return d;
  }
  function wyDraw(){
    var favs = ld("wyr_fav", []), seg = '<div class="gm-seg"><button type="button" data-gact="wy-view" data-v="deck" class="' + (WY.view === "deck" ? "on" : "") + '">Cards</button><button type="button" data-gact="wy-view" data-v="fav" class="' + (WY.view === "fav" ? "on" : "") + '">★ Favorites (' + favs.length + ')</button></div>';
    if(WY.view === "fav"){
      body(seg + (favs.length ? '<ul class="wy-favs">' + favs.map(function(i){ return CARDS[i] ? '<li>' + esc(CARDS[i].t) + '</li>' : ''; }).join("") + '</ul>' : '<p class="gm-note">No favorites yet. Tap ☆ on a card you love.</p>'));
      return;
    }
    var d = wyDeck(), idx = d.order[d.pos], c = CARDS[idx], on = favs.indexOf(idx) >= 0;
    body(seg + '<div class="tr-prog">Card ' + (d.pos + 1) + ' of ' + CARDS.length + '</div><div class="wy-card"><div class="wy-tag">' + esc(c.k) + '</div><div>' + esc(c.t) + '</div><div><button type="button" class="wy-star" data-gact="wy-fav" aria-label="favorite">' + (on ? "★" : "☆") + '</button></div></div>' +
      '<div class="gm-row"><button type="button" class="gm-btn" data-gact="wy-prev"' + (d.pos === 0 ? " disabled" : "") + '>← Back</button><button type="button" class="gm-btn pri" data-gact="wy-next">Next card →</button></div><p class="gm-note">No repeats until you\'ve seen all ' + CARDS.length + ' cards. Take turns answering.</p>');
  }
  H.wyr = {
    start: function(){ frame("wyr", ""); WY.view = "deck"; wyDraw(); },
    act: function(a, b){
      var d = wyDeck();
      if(a === "wy-next"){ d.pos++; if(d.pos >= d.order.length){ d = { order: shuffle(range(CARDS.length)), pos: 0 }; } sv("wyr_deck", d); wyDraw(); }
      else if(a === "wy-prev"){ if(d.pos > 0){ d.pos--; sv("wyr_deck", d); } wyDraw(); }
      else if(a === "wy-fav"){ var f = ld("wyr_fav", []), i = d.order[d.pos], k = f.indexOf(i); if(k >= 0) f.splice(k, 1); else f.unshift(i); sv("wyr_fav", f); wyDraw(); }
      else if(a === "wy-view"){ WY.view = b.getAttribute("data-v"); wyDraw(); }
    }
  };

  /* ---------------------------------------------------------- 20 QUESTIONS */
  var Q = null;
  function qThinker(){ return ld("q20_t", "a"); }
  function qSetup(){
    var t = qThinker(); Q = { phase: "setup", secret: "", cat: "", count: 0, yes: 0, no: 0, thinker: t };
    body('<div class="gm-turn">' + nm(t) + ' thinks of something</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="q-rand">🎲 Give ' + esc(names()[t]) + ' a secret</button><button type="button" class="gm-btn" data-gact="q-own">💭 Think of my own</button></div>' +
      '<p class="gm-note">' + esc(names()[other(t)]) + ' asks yes/no questions and has 20 tries to guess it.</p><div class="gm-row"><button type="button" class="gm-link" data-gact="q-swap">Switch who thinks</button></div>');
  }
  function qPlay(){
    var t = Q.thinker, g = other(t), out = Q.count >= 20;
    body('<div class="gm-turn">' + nm(g) + ' is asking' + (Q.cat ? ' · <span class="hm-cat" style="display:inline">' + esc(Q.cat) + '</span>' : '') + '</div><div class="q-count">' + Q.count + '<span style="font-size:1.2rem;color:var(--cp-text-muted)"> / 20</span></div><div class="q-tally">' + Q.yes + ' yes · ' + Q.no + ' no</div>' +
      (out ? '<div class="gm-msg lose">Out of questions!</div>' : '<div class="gm-row"><button type="button" class="gm-btn" data-gact="q-ans" data-v="yes">👍 Yes</button><button type="button" class="gm-btn" data-gact="q-ans" data-v="no">👎 No</button><button type="button" class="gm-btn" data-gact="q-ans" data-v="maybe">🤷 Sort of</button></div>') +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="q-win">🎉 ' + esc(names()[g]) + ' guessed it</button><button type="button" class="gm-btn" data-gact="q-lose">' + (out ? "Reveal" : "Give up") + '</button></div>');
  }
  function qEnd(guessed){
    var t = Q.thinker; addPt("q20", guessed ? other(t) : t); refreshScore(); sv("q20_t", other(t));
    body('<div class="gm-msg ' + (guessed ? "win" : "lose") + '">' + (guessed ? esc(names()[other(t)]) + ' got it in ' + Q.count + '!' : esc(names()[t]) + ' stumped them!') + '</div>' + (Q.secret ? '<div class="q-secret">' + esc(Q.secret) + '</div>' : '') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="q-next">Next round →</button></div>');
  }
  H.q20 = {
    start: function(){ frame("q20", ""); qSetup(); },
    act: function(a, b){
      if(a === "q-rand"){
        var cats = (GD.Q20_CATS || Object.keys(WORDS)).filter(function(k){ return WORDS[k] && WORDS[k].length; }), c = rnd(cats);
        Q.secret = rnd(WORDS[c]); Q.cat = c;
        body('<div class="gm-turn">Only ' + nm(Q.thinker) + ' looks! 🤫</div><div class="hm-cat">' + esc(c) + '</div><div class="q-secret">' + esc(Q.secret) + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="q-hide">Got it: hide and start</button><button type="button" class="gm-btn" data-gact="q-rand">Another one</button></div>');
      }
      else if(a === "q-own"){ Q.secret = ""; Q.cat = ""; qPlay(); }
      else if(a === "q-hide") qPlay();
      else if(a === "q-swap"){ sv("q20_t", other(qThinker())); qSetup(); }
      else if(a === "q-ans"){ if(Q.count < 20){ Q.count++; var v = b.getAttribute("data-v"); if(v === "yes") Q.yes++; else if(v === "no") Q.no++; } qPlay(); }
      else if(a === "q-win") qEnd(true);
      else if(a === "q-lose") qEnd(false);
      else if(a === "q-next") qSetup();
    }
  };

  /* ------------------------------------------------------------ TRIP TRIVIA */
  var TRIV = GD.TRIV;
  var TR = null;
  function trOrder(){ var o = ld("tr_order", null); if(!o || !o.order || o.order.length !== TRIV.length){ o = { order: shuffle(range(TRIV.length)), pos: 0 }; sv("tr_order", o); } return o; }
  function trNext(){ var o = trOrder(); var idx = o.order[o.pos]; o.pos++; if(o.pos >= o.order.length) o = { order: shuffle(range(TRIV.length)), pos: 0 }; sv("tr_order", o); return idx; }
  function trNew(){ var st = ld("tr_start", "a"); sv("tr_start", other(st)); TR = { turn: st, n: 10, asked: 0, round: {a:0, b:0}, cur: null, opts: null, picked: null }; trAsk(); }
  function trAsk(){ TR.cur = trNext(); TR.opts = shuffle(range(4)); TR.picked = null; trDraw(); }
  function trDraw(){
    if(TR.asked >= TR.n){
      var ra = TR.round.a, rb = TR.round.b;
      body('<div class="gm-msg win">' + (ra === rb ? 'Tied ' + ra + '–' + rb + '! 🤝' : esc(names()[ra > rb ? "a" : "b"]) + ' wins the round ' + Math.max(ra, rb) + '–' + Math.min(ra, rb) + '!') + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="tr-new">Play another round</button></div><p class="gm-note">Questions won\'t repeat until you\'ve seen all ' + TRIV.length + '.</p>');
      return;
    }
    var q = TRIV[TR.cur], done = TR.picked != null;
    var opts = TR.opts.map(function(k){ var cls = ""; if(done){ if(k === 0) cls = " ok"; else if(k === TR.picked) cls = " bad"; } return '<button type="button" class="tr-o' + cls + '" data-gact="tr-pick" data-k="' + k + '"' + (done ? " disabled" : "") + '>' + esc(q.a[k]) + '</button>'; }).join("");
    body('<div class="tr-prog">Question ' + (TR.asked + 1) + ' of ' + TR.n + ' · this round ' + esc(names().a) + ' ' + TR.round.a + ' – ' + TR.round.b + ' ' + esc(names().b) + '</div><div class="gm-turn">' + nm(TR.turn) + '\'s question</div><div class="tr-q">' + esc(q.q) + '</div><div class="tr-opts">' + opts + '</div>' +
      (done ? '<div class="gm-msg ' + (TR.picked === 0 ? 'win">✅ Correct!' : 'lose">❌ It\'s ' + esc(q.a[0])) + '</div>' + (q.f ? '<div class="tr-f">' + esc(q.f) + '</div>' : '') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="tr-next">' + (TR.asked + 1 >= TR.n ? "See results" : "Next question →") + '</button></div>' : ''));
  }
  H.trivia = {
    start: function(){ frame("trivia", ""); trNew(); },
    act: function(a, b){
      if(a === "tr-pick" && TR.picked == null){ TR.picked = +b.getAttribute("data-k"); if(TR.picked === 0) TR.round[TR.turn]++; trDraw(); }
      else if(a === "tr-next"){ TR.asked++; TR.turn = other(TR.turn); if(TR.asked >= TR.n){ if(TR.round.a !== TR.round.b){ var tw = TR.round.a > TR.round.b ? "a" : "b"; addWin("trivia", tw, {x: TR.round[tw] + "–" + TR.round[other(tw)]}); refreshScore(); } trDraw(); } else trAsk(); }
      else if(a === "tr-new") trNew();
    }
  };

  /* ----------------------------------------------------------- MEMORY MATCH */
  var MEM_EMO = GD.MEM_EMO;
  var MM = null;
  function mmNew(){
    var pairs = ld("mm_pairs", 10), st = ld("mm_start", "a"); sv("mm_start", other(st));
    var em = shuffle(MEM_EMO).slice(0, pairs);
    MM = { deck: shuffle(em.concat(em)), up: [], gone: {}, turn: st, cnt: {a:0, b:0}, lock: false, over: false };
    mmDraw();
  }
  function mmDraw(){
    var total = MM.deck.length / 2;
    var status = MM.over ? (MM.cnt.a === MM.cnt.b ? '<div class="gm-msg">Tie, ' + MM.cnt.a + '–' + MM.cnt.b + ' 🤝</div>' : '<div class="gm-msg win">' + esc(names()[MM.cnt.a > MM.cnt.b ? "a" : "b"]) + ' wins ' + Math.max(MM.cnt.a, MM.cnt.b) + '–' + Math.min(MM.cnt.a, MM.cnt.b) + '!</div>') : '<div class="gm-turn">' + nm(MM.turn) + '\'s turn: flip two cards</div>';
    var seg = '<div class="gm-seg">' + [[8,"16 cards"],[10,"20 cards"],[12,"24 cards"]].map(function(o){ return '<button type="button" data-gact="mm-size" data-n="' + o[0] + '" class="' + (total === o[0] ? "on" : "") + '">' + o[1] + '</button>'; }).join("") + '</div>';
    body(seg + status + '<div class="gm-score" style="margin:0 0 6px"><span class="gm-pl a">' + esc(names().a) + ' <b>' + MM.cnt.a + '</b></span><span class="gm-vs">pairs</span><span class="gm-pl b">' + esc(names().b) + ' <b>' + MM.cnt.b + '</b></span></div>' +
      '<div class="mm-g">' + MM.deck.map(function(e, i){ var g = MM.gone[i], up = MM.up.indexOf(i) >= 0; return '<button type="button" class="mm-c' + (g ? " gone " + g : up ? " up" : " down") + '" data-gact="mm" data-i="' + i + '"' + (g || up || MM.over ? " disabled" : "") + '>' + (g || up ? e : "") + '</button>'; }).join("") + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="mm-new">New game</button></div><p class="gm-note">Find a pair and you go again. Most pairs wins.</p>');
  }
  function mmFlip(i){
    if(MM.lock || MM.over || MM.gone[i] || MM.up.indexOf(i) >= 0) return;
    MM.up.push(i);
    if(MM.up.length === 2){
      var x = MM.up[0], y = MM.up[1];
      if(MM.deck[x] === MM.deck[y]){
        MM.gone[x] = MM.gone[y] = MM.turn; MM.cnt[MM.turn]++; MM.up = [];
        if(Object.keys(MM.gone).length === MM.deck.length){ MM.over = true; if(MM.cnt.a !== MM.cnt.b){ addPt("memory", MM.cnt.a > MM.cnt.b ? "a" : "b"); refreshScore(); } }
      } else {
        MM.lock = true;
        ticks.push(setTimeout(function(){ MM.up = []; MM.lock = false; MM.turn = other(MM.turn); mmDraw(); }, 1100));
      }
    }
    mmDraw();
  }
  H.memory = { start: function(){ frame("memory", ""); mmNew(); }, act: function(a, b){ if(a === "mm") mmFlip(+b.getAttribute("data-i")); else if(a === "mm-new"){ stopTicks(); mmNew(); } else if(a === "mm-size"){ stopTicks(); sv("mm_pairs", +b.getAttribute("data-n")); mmNew(); } } };

  /* ---------------------------------------------------------------- REVERSI */
  var RV = null, RVD = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  function rvFlips(b, r, c, col){
    if(b[r][c]) return [];
    var opp = col === "k" ? "w" : "k", out = [];
    RVD.forEach(function(d){ var rr = r + d[0], cc = c + d[1], run = []; while(rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] === opp){ run.push([rr, cc]); rr += d[0]; cc += d[1]; } if(run.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] === col) out = out.concat(run); });
    return out;
  }
  function rvMoves(col){ var m = []; for(var r = 0; r < 8; r++) for(var c = 0; c < 8; c++){ var f = rvFlips(RV.b, r, c, col); if(f.length) m.push({r: r, c: c, f: f}); } return m; }
  function rvCount(){ var k = 0, w = 0; RV.b.forEach(function(row){ row.forEach(function(v){ if(v === "k") k++; else if(v === "w") w++; }); }); return {k: k, w: w}; }
  function rvNew(){
    var mode = ld("rv_mode", "2p"), st = ld("rv_start", "a"); sv("rv_start", other(st));
    var b = range(8).map(function(){ return range(8).map(function(){ return ""; }); });
    b[3][3] = b[4][4] = "w"; b[3][4] = b[4][3] = "k";
    RV = { b: b, turn: "k", mode: mode, pl: {k: st, w: other(st)}, cpu: "w", over: false, last: null, note: "" };
    rvDraw();
  }
  function rvWho(col){ if(RV.mode === "2p") return nm(RV.pl[col]); return col === RV.cpu ? "📱 Phone" : "You"; }
  function rvDraw(){
    var moves = RV.over ? [] : rvMoves(RV.turn), human = RV.mode === "2p" || RV.turn !== RV.cpu, cnt = rvCount(), cells = "";
    for(var r = 0; r < 8; r++) for(var c = 0; c < 8; c++){
      var v = RV.b[r][c], legal = human && moves.some(function(m){ return m.r === r && m.c === c; }), last = RV.last && RV.last[0] === r && RV.last[1] === c;
      cells += '<button type="button" class="rv-c' + (legal ? " ok" : "") + (last ? " last" : "") + '" data-gact="rv" data-r="' + r + '" data-c="' + c + '"' + (legal ? "" : " disabled") + '>' + (v ? '<i class="' + v + '"></i>' : "") + '</button>';
    }
    var status;
    if(RV.over){ status = cnt.k === cnt.w ? '<div class="gm-msg">Draw, ' + cnt.k + '–' + cnt.w + ' 🤝</div>' : '<div class="gm-msg win">' + rvWho(cnt.k > cnt.w ? "k" : "w") + ' wins ' + Math.max(cnt.k, cnt.w) + '–' + Math.min(cnt.k, cnt.w) + '!</div>'; }
    else status = '<div class="gm-turn">' + (RV.turn === "k" ? "⚫ " : "⚪ ") + rvWho(RV.turn) + ' to move</div>';
    var seg = '<div class="gm-seg">' + [["2p","2 players"],["cpu","vs phone"]].map(function(m){ return '<button type="button" data-gact="rv-mode" data-m="' + m[0] + '" class="' + (RV.mode === m[0] ? "on" : "") + '">' + m[1] + '</button>'; }).join("") + '</div>';
    var rec = ld("rv_cpu", {w:0, l:0, d:0});
    body(seg + status + (RV.note ? '<div class="gm-note">' + RV.note + '</div>' : '') + '<div class="gm-score" style="margin:0 0 6px"><span class="gm-pl">⚫ ' + rvWho("k") + ' <b>' + cnt.k + '</b></span><span class="gm-vs">vs</span><span class="gm-pl">⚪ ' + rvWho("w") + ' <b>' + cnt.w + '</b></span></div>' +
      '<div class="rv-b">' + cells + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="rv-new">New game</button></div>' +
      '<p class="gm-note">Place a disc so you sandwich the other color in a straight line; everything in between flips. Dots show legal moves. Black moves first.' + (RV.mode === "cpu" ? ' Your record vs the phone: ' + rec.w + ' W · ' + rec.l + ' L · ' + rec.d + ' D.' : '') + '</p>');
  }
  function rvEnd(){
    RV.over = true; var cnt = rvCount();
    if(RV.mode === "2p"){ if(cnt.k !== cnt.w){ addPt("reversi", RV.pl[cnt.k > cnt.w ? "k" : "w"]); refreshScore(); } }
    else { var rec = ld("rv_cpu", {w:0, l:0, d:0}); if(cnt.k === cnt.w) rec.d++; else if((cnt.k > cnt.w ? "k" : "w") === RV.cpu) rec.l++; else rec.w++; sv("rv_cpu", rec); }
  }
  function rvPlay(r, c){
    if(RV.over) return;
    var f = rvFlips(RV.b, r, c, RV.turn); if(!f.length) return;
    RV.b[r][c] = RV.turn; f.forEach(function(p){ RV.b[p[0]][p[1]] = RV.turn; }); RV.last = [r, c]; RV.note = "";
    var nx = RV.turn === "k" ? "w" : "k";
    if(rvMoves(nx).length) RV.turn = nx;
    else if(rvMoves(RV.turn).length){ RV.note = rvWho(nx) + ' has no legal move, so ' + rvWho(RV.turn) + ' goes again.'; }
    else rvEnd();
    rvDraw();
    if(!RV.over && RV.mode === "cpu" && RV.turn === RV.cpu) ticks.push(setTimeout(rvCpu, 600));
  }
  function rvCpu(){
    var m = rvMoves(RV.cpu); if(!m.length) return;
    var corners = {"0,0":1,"0,7":1,"7,0":1,"7,7":1}, xsq = {"1,1":1,"1,6":1,"6,1":1,"6,6":1};
    var best = -1e9, picks = [];
    m.forEach(function(mv){ var k = mv.r + "," + mv.c, s = mv.f.length + (corners[k] ? 25 : 0) - (xsq[k] ? 8 : 0) + ((mv.r === 0 || mv.r === 7 || mv.c === 0 || mv.c === 7) ? 3 : 0); if(s > best){ best = s; picks = [mv]; } else if(s === best) picks.push(mv); });
    var p = rnd(picks); rvPlay(p.r, p.c);
  }
  H.reversi = { start: function(){ frame("reversi", ""); rvNew(); }, act: function(a, b){ if(a === "rv"){ if(RV.mode === "cpu" && RV.turn === RV.cpu) return; rvPlay(+b.getAttribute("data-r"), +b.getAttribute("data-c")); } else if(a === "rv-new"){ stopTicks(); rvNew(); } else if(a === "rv-mode"){ stopTicks(); sv("rv_mode", b.getAttribute("data-m")); rvNew(); } } };

  /* ---------------------------------------------------------------- MANCALA */
  var MC = null;
  function mcNew(){ var st = ld("mc_start", "a"); sv("mc_start", other(st)); MC = { p: range(14).map(function(i){ return i === 6 || i === 13 ? 0 : 4; }), turn: st, over: false, note: "", last: null }; mcDraw(); }
  function mcOwn(w, i){ return w === "a" ? (i >= 0 && i <= 5) : (i >= 7 && i <= 12); }
  function mcPit(i, w){ var can = !MC.over && MC.turn === w && MC.p[i] > 0; return '<button type="button" class="mk-pit ' + w + (MC.last === i ? " last" : "") + '" data-gact="mc" data-i="' + i + '"' + (can ? "" : " disabled") + '><b>' + MC.p[i] + '</b><span class="mk-dots">' + "•".repeat(Math.min(MC.p[i], 12)) + '</span></button>'; }
  function mcDraw(){
    var top = [12,11,10,9,8,7].map(function(i){ return mcPit(i, "b"); }).join(""), bot = [0,1,2,3,4,5].map(function(i){ return mcPit(i, "a"); }).join("");
    var status = MC.over ? (MC.p[6] === MC.p[13] ? '<div class="gm-msg">Tie, ' + MC.p[6] + '–' + MC.p[13] + ' 🤝</div>' : '<div class="gm-msg win">' + esc(names()[MC.p[6] > MC.p[13] ? "a" : "b"]) + ' wins ' + Math.max(MC.p[6], MC.p[13]) + '–' + Math.min(MC.p[6], MC.p[13]) + '!</div>') : '<div class="gm-turn">' + nm(MC.turn) + '\'s turn: tap one of your pits</div>';
    body(status + (MC.note ? '<div class="gm-note">' + MC.note + '</div>' : '') +
      '<div class="mk-lab b">◀ ' + esc(names().b) + '\'s side</div><div class="mk-board"><div class="mk-store b"><b>' + MC.p[13] + '</b><span>' + esc(names().b) + '</span></div><div class="mk-rows"><div class="mk-row">' + top + '</div><div class="mk-row">' + bot + '</div></div><div class="mk-store a"><b>' + MC.p[6] + '</b><span>' + esc(names().a) + '</span></div></div><div class="mk-lab a">' + esc(names().a) + '\'s side ▶</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="mc-new">New game</button></div><p class="gm-note">Pick up all seeds in one of your pits and drop them one by one counter-clockwise (skipping the other player\'s store). Last seed in your store = go again. Last seed in an empty pit on your side = capture it plus the seeds across. When one side runs out, the game ends.</p>');
  }
  function mcMove(i){
    var w = MC.turn; if(MC.over || !mcOwn(w, i) || !MC.p[i]) return;
    var mine = w === "a" ? 6 : 13, theirs = w === "a" ? 13 : 6, s = MC.p[i], j = i; MC.p[i] = 0; MC.note = "";
    while(s > 0){ j = (j + 1) % 14; if(j === theirs) continue; MC.p[j]++; s--; }
    MC.last = j;
    var again = j === mine;
    if(!again && mcOwn(w, j) && MC.p[j] === 1 && MC.p[12 - j] > 0){ var got = MC.p[12 - j] + 1; MC.p[mine] += got; MC.p[12 - j] = 0; MC.p[j] = 0; MC.note = '💰 ' + esc(names()[w]) + ' captured ' + got + ' seeds!'; }
    if(again) MC.note = '✨ Last seed in the store: ' + esc(names()[w]) + ' goes again.';
    var sa = 0, sb = 0; for(var k = 0; k < 6; k++){ sa += MC.p[k]; sb += MC.p[7 + k]; }
    if(sa === 0 || sb === 0){
      MC.p[6] += sa; MC.p[13] += sb; for(k = 0; k < 6; k++){ MC.p[k] = 0; MC.p[7 + k] = 0; }
      MC.over = true; if(MC.p[6] !== MC.p[13]){ addPt("mancala", MC.p[6] > MC.p[13] ? "a" : "b"); refreshScore(); }
    } else if(!again) MC.turn = other(w);
    mcDraw();
  }
  H.mancala = { start: function(){ frame("mancala", ""); mcNew(); }, act: function(a, b){ if(a === "mc") mcMove(+b.getAttribute("data-i")); else if(a === "mc-new") mcNew(); } };

  /* -------------------------------------------------------------------- PIG */
  var DIE = ["⚀","⚁","⚂","⚃","⚄","⚅"], PG = null;
  function pgNew(){ var st = ld("pg_start", "a"); sv("pg_start", other(st)); PG = { target: ld("pg_target", 50), tot: {a:0, b:0}, turn: st, run: 0, last: null, bust: false, over: false, rolling: false }; pgDraw(); }
  function pgDraw(){
    var t = PG.turn, seg = '<div class="gm-seg">' + [30,50,100].map(function(k){ return '<button type="button" data-gact="pg-target" data-n="' + k + '" class="' + (PG.target === k ? "on" : "") + '">First to ' + k + '</button>'; }).join("") + '</div>';
    var bar = function(w){ var pct = Math.min(100, Math.round(PG.tot[w] / PG.target * 100)); return '<div class="pg-bar"><span class="gm-' + w + '">' + esc(names()[w]) + '</span><div class="pg-track"><i class="' + w + '" style="width:' + pct + '%"></i></div><b>' + PG.tot[w] + '</b></div>'; };
    var mid;
    if(PG.over) mid = '<div class="gm-msg win">🏆 ' + esc(names()[PG.over]) + ' reaches ' + PG.tot[PG.over] + ' and wins!</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pg-new">Play again</button></div>';
    else if(PG.bust) mid = '<div class="pg-die bust">' + DIE[0] + '</div><div class="gm-msg lose">🐷 Rolled a 1! No points this turn.</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pg-pass">Pass to ' + esc(names()[other(t)]) + ' →</button></div>';
    else mid = '<div class="gm-turn">' + nm(t) + '\'s turn</div><div class="pg-die" id="pgDie">' + (PG.last ? DIE[PG.last - 1] : "🎲") + '</div><div class="pg-run">This turn: <b>' + PG.run + '</b>' + (PG.run ? ' (would make ' + (PG.tot[t] + PG.run) + ')' : '') + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pg-roll"' + (PG.rolling ? " disabled" : "") + '>🎲 Roll</button><button type="button" class="gm-btn" data-gact="pg-hold"' + (PG.run && !PG.rolling ? "" : " disabled") + '>✋ Hold and bank ' + PG.run + '</button></div>';
    body(seg + bar("a") + bar("b") + mid + '<p class="gm-note">Roll as many times as you like and add up the dice. Hold to bank your turn total. Roll a 1 and you lose everything from this turn.</p>');
  }
  function pgRoll(){
    if(PG.rolling || PG.over || PG.bust) return;
    PG.rolling = true; pgDraw();
    var n = 0, el = document.getElementById("pgDie");
    var iv = setInterval(function(){ n++; if(el) el.textContent = DIE[Math.floor(Math.random() * 6)]; if(n >= 7){ clearInterval(iv); var d = 1 + Math.floor(Math.random() * 6); PG.last = d; PG.rolling = false; if(d === 1){ PG.run = 0; PG.bust = true; try{ if(navigator.vibrate) navigator.vibrate(120); }catch(e){} } else PG.run += d; pgDraw(); } }, 70);
    ticks.push(iv);
  }
  function pgHold(){
    if(!PG.run || PG.rolling) return;
    var t = PG.turn; PG.tot[t] += PG.run; PG.run = 0; PG.last = null;
    if(PG.tot[t] >= PG.target){ PG.over = t; addPt("pig", t); refreshScore(); } else PG.turn = other(t);
    pgDraw();
  }
  H.pig = { start: function(){ frame("pig", ""); pgNew(); }, act: function(a, b){ if(a === "pg-roll") pgRoll(); else if(a === "pg-hold") pgHold(); else if(a === "pg-pass"){ PG.bust = false; PG.last = null; PG.turn = other(PG.turn); pgDraw(); } else if(a === "pg-new"){ stopTicks(); pgNew(); } else if(a === "pg-target"){ stopTicks(); sv("pg_target", +b.getAttribute("data-n")); pgNew(); } } };

  /* ------------------------------------------------------------- BATTLESHIP */
  var FLEET = GD.FLEET, BN = 8, BS = null;
  function bsGrid(v){ return range(BN).map(function(){ return range(BN).map(function(){ return v; }); }); }
  function bsPlace(){
    for(var tries = 0; tries < 500; tries++){
      var occ = bsGrid(0), ships = [], ok = true;
      for(var s = 0; s < FLEET.length && ok; s++){
        var len = FLEET[s][1], placed = false;
        for(var t = 0; t < 200 && !placed; t++){
          var hz = Math.random() < 0.5, r = Math.floor(Math.random() * (hz ? BN : BN - len + 1)), c = Math.floor(Math.random() * (hz ? BN - len + 1 : BN)), cells = [];
          for(var k = 0; k < len; k++) cells.push(hz ? [r, c + k] : [r + k, c]);
          if(cells.every(function(p){ return !occ[p[0]][p[1]]; })){ cells.forEach(function(p){ occ[p[0]][p[1]] = 1; }); ships.push({n: FLEET[s][0], cells: cells, hits: 0}); placed = true; }
        }
        if(!placed) ok = false;
      }
      if(ok) return ships;
    }
    return [];
  }
  function bsShipAt(w, r, c){ var sh = BS.P[w].ships; for(var i = 0; i < sh.length; i++) for(var j = 0; j < sh[i].cells.length; j++) if(sh[i].cells[j][0] === r && sh[i].cells[j][1] === c) return sh[i]; return null; }
  function bsAfloat(w){ return BS.P[w].ships.filter(function(s){ return s.hits < s.cells.length; }).length; }
  function bsNew(){ var st = ld("bs_start", "a"); sv("bs_start", other(st)); BS = { first: st, turn: st, phase: "cover", next: "place", who: st, P: { a: {ships: bsPlace(), shots: bsGrid(0)}, b: {ships: bsPlace(), shots: bsGrid(0)} }, res: "" }; bsDraw(); }
  function bsBoard(owner, mode){
    var shooter = other(owner), shots = BS.P[shooter].shots, cells = "";
    for(var r = 0; r < BN; r++) for(var c = 0; c < BN; c++){
      var sh = bsShipAt(owner, r, c), s = shots[r][c], sunk = sh && sh.hits >= sh.cells.length, cls = "bs-c";
      if(mode === "own"){ if(sh) cls += " ship"; if(s === 1) cls += " miss"; if(s === 2) cls += sunk ? " sunk" : " hit"; }
      else { if(s === 1) cls += " miss"; if(s === 2) cls += sunk ? " sunk" : " hit"; }
      var can = mode === "aim" && !s;
      cells += mode === "aim" ? '<button type="button" class="' + cls + '" data-gact="bs" data-r="' + r + '" data-c="' + c + '"' + (can ? "" : " disabled") + '>' + (s === 2 ? "✕" : s === 1 ? "•" : "") + '</button>' : '<span class="' + cls + '">' + (s === 2 ? "✕" : s === 1 ? "•" : "") + '</span>';
    }
    return '<div class="bs-b' + (mode === "own" && BS.phase !== "place" ? " mini" : "") + '">' + cells + '</div>';
  }
  function bsDraw(){
    var w = BS.who, n = names();
    if(BS.phase === "cover"){
      body('<div class="bs-cover"><div class="bs-eye">🙈</div><div class="gm-turn">Pass the phone to ' + nm(w) + '</div><p class="gm-note">' + esc(n[other(w)]) + ', no peeking!</p><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="bs-ready">I\'m ' + esc(n[w]) + ', show me</button></div></div>');
    } else if(BS.phase === "place"){
      body('<div class="gm-turn">' + nm(w) + ', here\'s your secret fleet</div>' + bsBoard(w, "own") + '<p class="gm-note">' + FLEET.map(function(f){ return f[0] + " (" + f[1] + ")"; }).join(" · ") + '</p>' +
        '<div class="gm-row"><button type="button" class="gm-btn" data-gact="bs-shuffle">🔀 Shuffle ships</button><button type="button" class="gm-btn pri" data-gact="bs-placed">✅ Ready</button></div>');
    } else if(BS.phase === "aim" || BS.phase === "result"){
      var opp = other(w), fin = BS.phase === "result";
      body((fin ? '<div class="gm-msg ' + (BS.resHit ? "win" : "") + '">' + BS.res + '</div>' : '<div class="gm-turn">' + nm(w) + ', fire at ' + esc(n[opp]) + '\'s waters</div>') +
        '<div class="bs-lab">🎯 ' + esc(n[opp]) + '\'s waters · ' + bsAfloat(opp) + ' of ' + FLEET.length + ' ships afloat</div>' + bsBoard(opp, fin ? "view" : "aim") +
        (fin ? (BS.over ? '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="bs-new">Play again</button></div>' : '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="bs-pass">Pass to ' + esc(n[opp]) + ' →</button></div>') : '') +
        '<div class="bs-lab">🛟 Your fleet · ' + bsAfloat(w) + ' of ' + FLEET.length + ' afloat</div>' + bsBoard(w, "own"));
    }
  }
  function bsFire(r, c){
    var w = BS.who, opp = other(w), shots = BS.P[w].shots; if(BS.phase !== "aim" || shots[r][c]) return;
    var sh = bsShipAt(opp, r, c);
    if(sh){ shots[r][c] = 2; sh.hits++; BS.resHit = true; BS.res = sh.hits >= sh.cells.length ? '💥 You sank the ' + sh.n + '!' : '🔥 Hit!'; try{ if(navigator.vibrate) navigator.vibrate(80); }catch(e){} }
    else { shots[r][c] = 1; BS.resHit = false; BS.res = '🌊 Miss.'; }
    if(bsAfloat(opp) === 0){ BS.over = true; BS.res = '🏆 ' + esc(names()[w]) + ' sank the whole fleet!'; addPt("battle", w); refreshScore(); }
    BS.phase = "result"; bsDraw();
  }
  H.battle = {
    start: function(){ frame("battle", ""); bsNew(); },
    act: function(a, b){
      if(a === "bs-ready"){ BS.phase = BS.next; bsDraw(); }
      else if(a === "bs-shuffle"){ BS.P[BS.who].ships = bsPlace(); bsDraw(); }
      else if(a === "bs-placed"){ if(BS.who === BS.first){ BS.who = other(BS.first); BS.next = "place"; } else { BS.who = BS.first; BS.next = "aim"; } BS.phase = "cover"; bsDraw(); }
      else if(a === "bs"){ bsFire(+b.getAttribute("data-r"), +b.getAttribute("data-c")); }
      else if(a === "bs-pass"){ BS.who = other(BS.who); BS.next = "aim"; BS.phase = "cover"; bsDraw(); }
      else if(a === "bs-new") bsNew();
      try{ window.scrollTo({top: 0}); }catch(e){}
    }
  };

  /* ----------------------------------------------------------- DRAW & GUESS */
  var DRAW_WORDS = GD.DRAW_WORDS;
  var DG = null, DGCOL = ["#111111","#e11d48","#2563eb","#16a34a","#d97706","#7c3aed"];
  function dgDrawer(){ return ld("dg_d", "a"); }
  function dgSetup(){
    var d = dgDrawer();
    DG = { phase: "setup", word: "", secs: ld("dg_secs", 90), end: 0, strokes: [], color: DGCOL[0], erase: false, peek: false };
    body('<div class="gm-turn">' + nm(d) + ' draws next</div><div class="gm-seg">' + [[60,"60s"],[90,"90s"],[0,"No timer"]].map(function(o){ return '<button type="button" data-gact="dg-secs" data-s="' + o[0] + '" class="' + (DG.secs === o[0] ? "on" : "") + '">' + o[1] + '</button>'; }).join("") + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="dg-word">🎲 Give ' + esc(names()[d]) + ' a word</button></div><p class="gm-note">' + esc(names()[d]) + ' draws (no letters or numbers!) and ' + esc(names()[other(d)]) + ' guesses out loud. A correct guess scores a point for the artist. Roles swap every round.</p>' +
      '<div class="gm-row"><button type="button" class="gm-link" data-gact="dg-swap">Switch who draws</button></div>');
  }
  function dgCanvasSize(cv){ var w = cv.parentNode.clientWidth || 340, h = Math.round(w * 1.05), dpr = window.devicePixelRatio || 1; cv.style.width = w + "px"; cv.style.height = h + "px"; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); return {w: w, h: h, dpr: dpr}; }
  function dgRedraw(){
    var cv = document.getElementById("dgCanvas"); if(!cv) return; var x = cv.getContext("2d"), W = cv.width, Hh = cv.height;
    x.clearRect(0, 0, W, Hh); x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, Hh); x.lineCap = "round"; x.lineJoin = "round";
    DG.strokes.forEach(function(s){ x.strokeStyle = s.c; x.lineWidth = s.w * W; x.beginPath(); s.p.forEach(function(pt, i){ if(i === 0) x.moveTo(pt[0] * W, pt[1] * Hh); else x.lineTo(pt[0] * W, pt[1] * Hh); }); if(s.p.length === 1) x.lineTo(s.p[0][0] * W + 0.1, s.p[0][1] * Hh); x.stroke(); });
  }
  function dgPlayView(){
    var d = dgDrawer(), timed = DG.secs > 0;
    body('<div class="dg-top"><span class="gm-turn" style="margin:0">' + nm(d) + ' is drawing</span>' + (timed ? '<span class="dg-clock" id="dgClock"></span>' : '') + '</div>' +
      '<div class="dg-tools">' + DGCOL.map(function(c){ return '<button type="button" class="dg-sw' + (!DG.erase && DG.color === c ? " on" : "") + '" style="background:' + c + '" data-gact="dg-col" data-c="' + c + '" aria-label="color"></button>'; }).join("") +
      '<button type="button" class="dg-tool' + (DG.erase ? " on" : "") + '" data-gact="dg-erase">🧽</button><button type="button" class="dg-tool" data-gact="dg-undo">↶</button><button type="button" class="dg-tool" data-gact="dg-clear">🗑</button><button type="button" class="dg-tool" data-gact="dg-peek">' + (DG.peek ? "🙈" : "👁") + '</button></div>' +
      (DG.peek ? '<div class="dg-peek">' + esc(DG.word) + '</div>' : '') +
      '<div class="dg-wrap"><canvas id="dgCanvas"></canvas></div>' +
      (DG.phase === "time" ? '<div class="gm-msg lose">⏰ Time\'s up! Last guess?</div>' : '') +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="dg-got">🎉 ' + esc(names()[other(d)]) + ' guessed it</button><button type="button" class="gm-btn" data-gact="dg-fail">Give up</button></div>');
    var cv = document.getElementById("dgCanvas"); dgCanvasSize(cv); dgRedraw();
    var cur2 = null;
    function pt(e){ var r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }
    cv.addEventListener("pointerdown", function(e){ e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(x){} cur2 = {c: DG.erase ? "#ffffff" : DG.color, w: DG.erase ? 0.06 : 0.012, p: [pt(e)]}; DG.strokes.push(cur2); dgRedraw(); });
    cv.addEventListener("pointermove", function(e){ if(!cur2) return; e.preventDefault(); cur2.p.push(pt(e)); dgRedraw(); });
    var up = function(){ cur2 = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", up);
    if(timed) dgTick();
  }
  function dgTick(){ var el = document.getElementById("dgClock"); if(!el || DG.phase === "time") { if(el) el.textContent = "0:00"; return; } var left = DG.end - Date.now(); el.textContent = caFmt(left); el.classList.toggle("low", left <= 10000); if(left <= 0){ stopTicks(); DG.phase = "time"; buzz(); dgPlayView(); } }
  function dgEnd(got){
    stopTicks(); var d = dgDrawer(); if(got){ addPt("draw", d); refreshScore(); } sv("dg_d", other(d));
    body('<div class="gm-msg ' + (got ? "win" : "lose") + '">' + (got ? '🎉 Nice drawing, ' + esc(names()[d]) + '!' : 'Not this time!') + '</div><div class="q-secret">' + esc(DG.word) + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="dg-next">Next round →</button></div>');
  }
  H.draw = {
    start: function(){ frame("draw", ""); dgSetup(); },
    act: function(a, b){
      if(a === "dg-secs"){ sv("dg_secs", +b.getAttribute("data-s")); dgSetup(); }
      else if(a === "dg-swap"){ sv("dg_d", other(dgDrawer())); dgSetup(); }
      else if(a === "dg-word"){ DG.word = rnd(DRAW_WORDS); body('<div class="gm-turn">Only ' + nm(dgDrawer()) + ' looks! 🤫</div><div class="q-secret">' + esc(DG.word) + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="dg-start">Start drawing</button><button type="button" class="gm-btn" data-gact="dg-word">Another word</button></div>'); }
      else if(a === "dg-start"){ DG.phase = "draw"; DG.strokes = []; DG.peek = false; if(DG.secs > 0){ DG.end = Date.now() + DG.secs * 1000; stopTicks(); ticks.push(setInterval(dgTick, 250)); } dgPlayView(); }
      else if(a === "dg-col"){ DG.color = b.getAttribute("data-c"); DG.erase = false; document.querySelectorAll(".dg-sw,.dg-tool[data-gact=dg-erase]").forEach(function(x){ x.classList.remove("on"); }); b.classList.add("on"); }
      else if(a === "dg-erase"){ DG.erase = !DG.erase; document.querySelectorAll(".dg-sw").forEach(function(x){ x.classList.toggle("on", !DG.erase && x.getAttribute("data-c") === DG.color); }); b.classList.toggle("on", DG.erase); }
      else if(a === "dg-undo"){ DG.strokes.pop(); dgRedraw(); }
      else if(a === "dg-clear"){ if(DG.strokes.length && confirm("Clear the drawing?")){ DG.strokes = []; dgRedraw(); } }
      else if(a === "dg-peek"){ DG.peek = !DG.peek; dgPlayView(); }
      else if(a === "dg-got") dgEnd(true);
      else if(a === "dg-fail") dgEnd(false);
      else if(a === "dg-next") dgSetup();
    }
  };

  /* ------------------------------------------------------------ TRIP WORDLE */
  var WD_WORDS = GD.WD_WORDS.filter(function(w){ return /^[A-Z]{5}$/.test(w) && w !== "MARKT" && w !== "ALPES" && w !== "FONDU" && w !== "TICKS"; });
  var WD = null, KB_ROWS = ["QWERTYUIOP","ASDFGHJKL","⏎ZXCVBNM⌫"];
  function wdTurn(){ return ld("wd_turn", "a"); }
  function wdNew(){ WD = { ans: rnd(WD_WORDS), rows: [], cur: "", over: false, won: false, solver: wdTurn(), msg: "" }; wdDraw(); }
  function wdScore(g, ans){
    var res = ["x","x","x","x","x"], left = {}, i;
    for(i = 0; i < 5; i++){ if(g[i] === ans[i]) res[i] = "g"; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
    for(i = 0; i < 5; i++){ if(res[i] !== "g" && left[g[i]]){ res[i] = "y"; left[g[i]]--; } }
    return res;
  }
  function wdDraw(){
    var keyState = {}, rank = {x:1, y:2, g:3};
    WD.rows.forEach(function(r){ r.g.split("").forEach(function(ch, i){ var s = r.s[i]; if(!keyState[ch] || rank[s] > rank[keyState[ch]]) keyState[ch] = s; }); });
    var grid = "";
    for(var r = 0; r < 6; r++){
      var row = WD.rows[r], txt = row ? row.g : (r === WD.rows.length && !WD.over ? WD.cur : "");
      grid += '<div class="wd-row">';
      for(var c = 0; c < 5; c++) grid += '<span class="wd-t' + (row ? " " + row.s[c] : (txt[c] ? " typed" : "")) + '">' + (txt[c] || "") + '</span>';
      grid += '</div>';
    }
    var kb = KB_ROWS.map(function(rw){ return '<div class="wd-kr">' + rw.split("").map(function(k){ var wide = k === "⏎" || k === "⌫"; return '<button type="button" class="wd-k' + (wide ? " wide" : "") + (keyState[k] ? " " + keyState[k] : "") + '" data-gact="wd-k" data-k="' + k + '"' + (WD.over ? " disabled" : "") + '>' + (k === "⏎" ? "Enter" : k) + '</button>'; }).join("") + '</div>'; }).join("");
    var status = WD.over ? (WD.won ? '<div class="gm-msg win">🎉 ' + esc(names()[WD.solver]) + ' got it in ' + WD.rows.length + '!</div>' : '<div class="gm-msg lose">The word was ' + WD.ans + '</div>') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wd-next">Next puzzle →</button></div>' : '<div class="gm-turn">' + nm(WD.solver) + ' is solving</div>';
    body(status + (WD.msg ? '<div class="gm-note">' + WD.msg + '</div>' : '') + '<div class="wd-g">' + grid + '</div>' + (WD.over ? '' : '<div class="wd-kb">' + kb + '</div>') +
      '<p class="gm-note">🟩 right letter, right spot · 🟨 in the word, wrong spot · ⬜ not in the word. Any 5 letters count as a guess. Solve it for a point; turns alternate.</p>' + (WD.over ? '' : '<div class="gm-row"><button type="button" class="gm-link" data-gact="wd-swap">Switch who solves</button></div>'));
  }
  function wdKey(k){
    if(!WD || WD.over) return;
    WD.msg = "";
    if(k === "⌫" || k === "BACKSPACE"){ WD.cur = WD.cur.slice(0, -1); }
    else if(k === "⏎" || k === "ENTER"){
      if(WD.cur.length < 5){ WD.msg = "Need 5 letters."; }
      else { var s = wdScore(WD.cur, WD.ans); WD.rows.push({g: WD.cur, s: s}); var won = WD.cur === WD.ans; WD.cur = "";
        if(won || WD.rows.length >= 6){ WD.over = true; WD.won = won; if(won){ addPt("wordle", WD.solver); refreshScore(); } sv("wd_turn", other(WD.solver)); } }
    }
    else if(/^[A-Z]$/.test(k) && WD.cur.length < 5) WD.cur += k;
    wdDraw();
  }
  H.wordle = { start: function(){ frame("wordle", ""); wdNew(); }, act: function(a, b){ if(a === "wd-k") wdKey(b.getAttribute("data-k")); else if(a === "wd-next") wdNew(); else if(a === "wd-swap"){ sv("wd_turn", other(wdTurn())); WD.solver = wdTurn(); wdDraw(); } } };

  /* -------------------------------------------------------------- HEADS UP */
  var HU_ACT = GD.HU_ACT;
  var HU = null;
  function huDecks(){ return { places: {t:"🗺 Trip places", w: WORDS["City or place"].concat(WORDS["Landmark"])}, food: {t:"🍝 Food & drink", w: WORDS["Food & drink"]}, act: {t:"🎭 Act it out", w: HU_ACT}, things: {t:"🎒 Travel things", w: WORDS["Travel"].concat(DRAW_WORDS)}, mix: {t:"🎲 Mix", w: [].concat(WORDS["City or place"], WORDS["Landmark"], WORDS["Food & drink"], HU_ACT, DRAW_WORDS, WORDS["Art & culture"])} }; }
  function huGuesser(){ return ld("hu_g", "a"); }
  function huSetup(){
    var D = huDecks(), dk = ld("hu_deck", "mix"), secs = ld("hu_secs", 60), g = huGuesser();
    HU = { phase: "setup" };
    var M0 = ld("hu_match", {}) || {}, half = (M0.a != null) !== (M0.b != null) ? (M0.a != null ? "a" : "b") : null;
    body((half ? '<div class="gm-note">Match in progress: ' + esc(names()[half]) + ' got ' + M0[half] + '. ' + esc(names()[other(half)]) + ' to beat it.</div>' : '') + '<div class="gm-turn">' + nm(g) + ' guesses next</div>' +
      '<div class="gm-seg">' + Object.keys(D).map(function(k){ return '<button type="button" data-gact="hu-deck" data-k="' + k + '" class="' + (dk === k ? "on" : "") + '">' + D[k].t + '</button>'; }).join("") + '</div>' +
      '<div class="gm-seg">' + [45, 60, 90].map(function(s){ return '<button type="button" data-gact="hu-secs" data-s="' + s + '" class="' + (secs === s ? "on" : "") + '">' + s + 's</button>'; }).join("") + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="hu-go">▶ Start: phone on ' + esc(names()[g]) + '\'s forehead</button></div>' +
      '<p class="gm-note">Hold the phone sideways on your forehead, screen facing out. Tap the <b>right side</b> for ✅ got it, the <b>left side</b> to ⏭ pass.</p><div class="gm-row"><button type="button" class="gm-link" data-gact="hu-swap">Switch who guesses</button></div>');
  }
  function huOverlay(html){ var o = document.getElementById("huOv"); if(!o){ o = document.createElement("div"); o.id = "huOv"; o.className = "hu-ov"; root.appendChild(o); } o.innerHTML = html; return o; }
  function huClose(){ var o = document.getElementById("huOv"); if(o) o.parentNode.removeChild(o); try{ if(HU && HU.lock) HU.lock.release(); }catch(e){} document.documentElement.style.overflow = ""; }
  function huStart(){
    var D = huDecks(), dk = ld("hu_deck", "mix");
    HU = { phase: "count", deck: shuffle(D[dk].w), i: 0, secs: ld("hu_secs", 60), res: [], end: 0, lock: null, g: huGuesser(), flash: "" };
    try{ if(navigator.wakeLock) navigator.wakeLock.request("screen").then(function(l){ HU.lock = l; }).catch(function(){}); }catch(e){}
    document.documentElement.style.overflow = "hidden";
    var n = 3; huOverlay('<div class="hu-count">' + n + '</div><div class="hu-hint">Phone on your forehead!</div>');
    stopTicks();
    ticks.push(setInterval(function(){ n--; if(n > 0){ huOverlay('<div class="hu-count">' + n + '</div><div class="hu-hint">Phone on your forehead!</div>'); } else { stopTicks(); HU.phase = "play"; HU.end = Date.now() + HU.secs * 1000; huShow(); ticks.push(setInterval(huTick, 250)); } }, 900));
  }
  function huShow(){
    var w = HU.deck[HU.i % HU.deck.length];
    huOverlay('<div class="hu-clock" id="huClock">' + caFmt(HU.end - Date.now()) + '</div><button type="button" class="hu-x" data-gact="hu-stop" aria-label="End round">✕</button>' +
      '<div class="hu-word' + (HU.flash ? " " + HU.flash : "") + '">' + esc(w) + '</div>' +
      '<button type="button" class="hu-zone pass" data-gact="hu-pass"><span>⏭ PASS</span></button><button type="button" class="hu-zone ok" data-gact="hu-ok"><span>✅ GOT IT</span></button>');
  }
  function huTick(){ var el = document.getElementById("huClock"), left = HU.end - Date.now(); if(el){ el.textContent = caFmt(left); el.classList.toggle("low", left <= 10000); } if(left <= 0) huDone(); }
  function huMark(ok){
    if(!HU || HU.phase !== "play") return;
    HU.res.push({w: HU.deck[HU.i % HU.deck.length], ok: ok}); HU.i++; HU.flash = ok ? "ok" : "pass";
    try{ if(navigator.vibrate) navigator.vibrate(ok ? 60 : [30, 40, 30]); }catch(e){}
    huShow(); HU.flash = "";
  }
  function huDone(){
    stopTicks(); if(!HU || HU.phase !== "play") return; HU.phase = "done"; buzz(); huClose();
    var got = HU.res.filter(function(r){ return r.ok; }).length;
    var M = ld("hu_match", {}) || {}; M[HU.g] = got; var verdict = "";
    if(M.a != null && M.b != null){
      if(M.a !== M.b){ var hw = M.a > M.b ? "a" : "b"; addWin("headsup", hw, {x: M[hw] + "–" + M[other(hw)]}); verdict = '<div class="gm-msg">🏆 ' + esc(names()[hw]) + ' wins the match ' + M[hw] + '–' + M[other(hw)] + '!</div>'; }
      else verdict = '<div class="gm-msg">🤝 Tied ' + M.a + '–' + M.b + ': no trip point. Go again!</div>';
      refreshScore(); M = {};
    } else verdict = '<div class="gm-note">' + esc(names()[other(HU.g)]) + ' needs ' + (got + 1) + ' to win this match.</div>';
    sv("hu_match", M);
    sv("hu_g", other(HU.g));
    body('<div class="gm-msg win">' + esc(names()[HU.g]) + ' got ' + got + ' of ' + HU.res.length + '!</div>' + verdict + '<ul class="wy-favs">' + HU.res.map(function(r){ return '<li>' + (r.ok ? "✅ " : "⏭ ") + esc(r.w) + '</li>'; }).join("") + '</ul><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="hu-next">Next round: ' + esc(names()[other(HU.g)]) + ' guesses →</button></div>');
  }
  H.headsup = {
    start: function(){ frame("headsup", ""); huSetup(); },
    act: function(a, b){
      if(a === "hu-deck"){ sv("hu_deck", b.getAttribute("data-k")); huSetup(); }
      else if(a === "hu-secs"){ sv("hu_secs", +b.getAttribute("data-s")); huSetup(); }
      else if(a === "hu-swap"){ sv("hu_g", other(huGuesser())); huSetup(); }
      else if(a === "hu-go") huStart();
      else if(a === "hu-ok") huMark(true);
      else if(a === "hu-pass") huMark(false);
      else if(a === "hu-stop"){ if(HU && HU.phase === "play") huDone(); else { stopTicks(); huClose(); huSetup(); } }
      else if(a === "hu-next") huSetup();
    },
    leave: function(){ huClose(); }
  };

  /* ---------------------------------------------------- TWO TRUTHS & A LIE */
  var TRUTH_TOPICS = GD.TRUTH_TOPICS;
  var TR2 = null;
  function tr2Deck(){ var d = ld("tr2_deck", null); if(!d || !d.order || d.order.length !== TRUTH_TOPICS.length){ d = { order: shuffle(range(TRUTH_TOPICS.length)), pos: 0 }; sv("tr2_deck", d); } return d; }
  function tr2Draw(){
    var t = ld("tr2_t", "a"), d = tr2Deck(), topic = TRUTH_TOPICS[d.order[d.pos]];
    body('<div class="gm-turn">' + nm(t) + ' tells, ' + nm(other(t)) + ' guesses</div><div class="wy-card"><div class="wy-tag">Topic</div><div>' + esc(topic) + '</div></div>' +
      '<p class="gm-note">' + esc(names()[t]) + ': say two true things and one lie about this topic, in any order.</p>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="tr2-caught">🕵️ ' + esc(names()[other(t)]) + ' found the lie</button><button type="button" class="gm-btn" data-gact="tr2-fooled">😏 ' + esc(names()[t]) + ' fooled them</button></div>' +
      '<div class="gm-row"><button type="button" class="gm-link" data-gact="tr2-skip">Different topic</button></div>');
  }
  function tr2Advance(){ var d = tr2Deck(); d.pos++; if(d.pos >= d.order.length) d = { order: shuffle(range(TRUTH_TOPICS.length)), pos: 0 }; sv("tr2_deck", d); }
  H.truths = {
    start: function(){ frame("truths", ""); tr2Draw(); },
    act: function(a){
      var t = ld("tr2_t", "a");
      if(a === "tr2-caught" || a === "tr2-fooled"){ addPt("truths", a === "tr2-caught" ? other(t) : t); refreshScore(); sv("tr2_t", other(t)); tr2Advance(); tr2Draw(); }
      else if(a === "tr2-skip"){ tr2Advance(); tr2Draw(); }
    }
  };

  /* -------------------------------------------------------------- WORD GRID */
  var BOGGLE = ["AAEEGN","ABBJOO","ACHOPS","AFFKPS","AOOTTW","CIMOTU","DEILRX","DELRVY","DISTTY","EEGHNW","EEINSU","EHRTVW","EIOSST","ELRTTY","HIMNUQ","HLNNRZ"];
  var WG = null;
  function wgNew(){ WG = { phase: "ready", grid: shuffle(BOGGLE).map(function(d){ var f = d.charAt(Math.floor(Math.random() * 6)); return f === "Q" ? "Qu" : f; }), secs: ld("wg_secs", 120), end: 0, pts: {a:0, b:0} }; wgDraw(); }
  function wgGrid(){ return '<div class="wg-g">' + WG.grid.map(function(l){ return '<span class="wg-t">' + l + '</span>'; }).join("") + '</div>'; }
  function wgDraw(){
    if(WG.phase === "ready"){
      body('<div class="gm-seg">' + [90,120,180].map(function(s){ return '<button type="button" data-gact="wg-secs" data-s="' + s + '" class="' + (WG.secs === s ? "on" : "") + '">' + (s / 60) + ' min</button>'; }).join("") + '</div>' + wgGrid() +
        '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wg-go">▶ Start</button><button type="button" class="gm-btn" data-gact="wg-new">🔀 Shake</button></div><p class="gm-note">Both of you write words on paper or your own phone. Letters must touch (including diagonally). 3+ letters, no reusing a square.</p>');
    } else if(WG.phase === "run"){
      body('<div class="ca-clock" id="wgClock">' + caFmt(WG.end - Date.now()) + '</div>' + wgGrid() + '<div class="gm-row"><button type="button" class="gm-btn" data-gact="wg-stop">⏹ Stop early</button></div>');
    } else if(WG.phase === "score"){
      var step = function(w){ return '<div class="wg-step"><span class="gm-' + w + '">' + esc(names()[w]) + '</span><button type="button" class="gm-btn" data-gact="wg-pt" data-w="' + w + '" data-d="-1">−</button><b>' + WG.pts[w] + '</b><button type="button" class="gm-btn" data-gact="wg-pt" data-w="' + w + '" data-d="1">+</button><button type="button" class="gm-btn" data-gact="wg-pt" data-w="' + w + '" data-d="5">+5</button></div>'; };
      body('<div class="gm-msg">⏰ Time!</div>' + wgGrid() + '<p class="gm-note">Read your lists and cross out words you both found. Points per word: 3–4 letters 1 · 5 → 2 · 6 → 3 · 7 → 5 · 8+ → 11.</p>' + step("a") + step("b") +
        '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wg-save">Save result</button></div>');
    } else {
      var A = WG.pts.a, B = WG.pts.b;
      body('<div class="gm-msg win">' + (A === B ? "It's a tie, " + A + "–" + B + " 🤝" : esc(names()[A > B ? "a" : "b"]) + ' wins ' + Math.max(A, B) + '–' + Math.min(A, B) + '!') + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wg-new">New grid →</button></div>');
    }
  }
  function wgTick(){ var el = document.getElementById("wgClock"), left = WG.end - Date.now(); if(el){ el.textContent = caFmt(left); el.classList.toggle("low", left <= 15000); } if(left <= 0){ stopTicks(); WG.phase = "score"; buzz(); wgDraw(); } }
  H.wordgrid = {
    start: function(){ frame("wordgrid", ""); wgNew(); },
    act: function(a, b){
      if(a === "wg-new"){ stopTicks(); wgNew(); }
      else if(a === "wg-secs"){ WG.secs = +b.getAttribute("data-s"); sv("wg_secs", WG.secs); wgDraw(); }
      else if(a === "wg-go"){ WG.phase = "run"; WG.end = Date.now() + WG.secs * 1000; wgDraw(); stopTicks(); ticks.push(setInterval(wgTick, 250)); }
      else if(a === "wg-stop"){ stopTicks(); WG.phase = "score"; wgDraw(); }
      else if(a === "wg-pt"){ var w = b.getAttribute("data-w"); WG.pts[w] = Math.max(0, WG.pts[w] + (+b.getAttribute("data-d"))); wgDraw(); }
      else if(a === "wg-save"){ if(WG.pts.a !== WG.pts.b){ addPt("wordgrid", WG.pts.a > WG.pts.b ? "a" : "b"); refreshScore(); } WG.phase = "done"; wgDraw(); }
    }
  };

  /* ------------------------------------------------------------- CITY CHAIN */
  var CC_CATS = GD.CC_CATS;
  var CC = null;
  function ccLast(word){ var n = word.split("").map(normCh).join("").replace(/[^A-Z]/g, ""); for(var i = n.length - 1; i >= 0; i--){ if("QXZ".indexOf(n[i]) < 0) return n[i]; } return rnd(LETTERS); }
  function ccSetup(){
    var cat = ld("cc_cat", "places"), secs = ld("cc_secs", 20);
    CC = { phase: "setup" };
    body('<div class="gm-seg">' + Object.keys(CC_CATS).map(function(k){ return '<button type="button" data-gact="cc-cat" data-k="' + k + '" class="' + (cat === k ? "on" : "") + '">' + {places:"🌍 Places", food:"🍝 Food & drink", any:"✨ Anything"}[k] + '</button>'; }).join("") + '</div>' +
      '<div class="gm-seg">' + [10,20,30].map(function(s){ return '<button type="button" data-gact="cc-secs" data-s="' + s + '" class="' + (secs === s ? "on" : "") + '">' + s + 's per turn</button>'; }).join("") + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="cc-go">▶ Start the chain</button></div><p class="gm-note">Name ' + CC_CATS[cat] + ' that starts with the letter shown. The next one starts with its last letter. No repeats!</p>');
  }
  function ccStart(){ var st = ld("cc_start", "a"); sv("cc_start", other(st)); CC = { phase: "play", cat: ld("cc_cat", "places"), secs: ld("cc_secs", 20), turn: st, letter: rnd(LETTERS), used: [], end: 0, err: "" }; ccTurn(); }
  function ccTurn(){
    CC.end = Date.now() + CC.secs * 1000;
    body('<div class="gm-turn">' + nm(CC.turn) + ': ' + esc(CC_CATS[CC.cat]) + ' starting with</div><div class="ca-letter">' + CC.letter + '</div><div class="ca-clock" id="ccClock">' + caFmt(CC.end - Date.now()) + '</div>' +
      '<div class="cc-in"><input id="ccIn" class="gm-in" type="text" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Type it…"><button type="button" class="gm-btn pri" data-gact="cc-sub">Go</button></div>' +
      (CC.err ? '<div class="gm-msg lose" style="font-size:.95rem">' + CC.err + '</div>' : '') +
      (CC.used.length ? '<div class="cc-chain">' + CC.used.map(esc).join(" → ") + '</div>' : ''));
    var i = document.getElementById("ccIn"); if(i){ i.focus(); i.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); ccSubmit(); } }); }
    stopTicks(); ticks.push(setInterval(ccTick, 250));
  }
  function ccTick(){ var el = document.getElementById("ccClock"), left = CC.end - Date.now(); if(el){ el.textContent = caFmt(left); el.classList.toggle("low", left <= 5000); } if(left <= 0){ stopTicks(); ccOut(); } }
  function ccSubmit(){
    var el = document.getElementById("ccIn"); if(!el) return; var w = el.value.replace(/\s+/g, " ").trim(); if(!w) return;
    var first = normCh(w.charAt(0));
    if(first !== CC.letter){ CC.err = "That doesn't start with " + CC.letter + "."; el.value = ""; var keep = CC.end; ccTurn(); CC.end = keep; return; }
    if(CC.used.some(function(u){ return u.toLowerCase() === w.toLowerCase(); })){ CC.err = "Already used!"; el.value = ""; var keep2 = CC.end; ccTurn(); CC.end = keep2; return; }
    CC.err = ""; CC.used.push(w); CC.letter = ccLast(w); CC.turn = other(CC.turn); ccTurn();
  }
  function ccOut(){
    var loser = CC.turn, win = other(loser); addPt("citychain", win); refreshScore(); CC.phase = "done";
    body('<div class="gm-msg lose">⏰ ' + esc(names()[loser]) + ' ran out of time on ' + CC.letter + '!</div><div class="gm-msg win">' + esc(names()[win]) + ' scores 1</div>' + (CC.used.length ? '<div class="cc-chain">' + CC.used.map(esc).join(" → ") + '</div><p class="gm-note">Chain length: ' + CC.used.length + '</p>' : '') +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="cc-go">Play again</button><button type="button" class="gm-btn" data-gact="cc-setup">Change settings</button></div>');
  }
  H.citychain = {
    start: function(){ frame("citychain", ""); ccSetup(); },
    act: function(a, b){
      if(a === "cc-cat"){ sv("cc_cat", b.getAttribute("data-k")); ccSetup(); }
      else if(a === "cc-secs"){ sv("cc_secs", +b.getAttribute("data-s")); ccSetup(); }
      else if(a === "cc-go") ccStart();
      else if(a === "cc-setup"){ stopTicks(); ccSetup(); }
      else if(a === "cc-sub") ccSubmit();
    }
  };

  /* --------------------------------------------------------------- CHECKERS */
  var CK = null;
  function ckNew(){
    var st = ld("ck_start", "a"); sv("ck_start", other(st));
    var b = range(8).map(function(r){ return range(8).map(function(c){ if((r + c) % 2 !== 1) return null; if(r < 3) return {p: "b", k: false}; if(r > 4) return {p: "a", k: false}; return null; }); });
    CK = { b: b, turn: st, sel: null, forced: null, over: false, last: null, note: "" }; ckDraw();
  }
  function ckDirs(pc){ if(pc.k) return [[-1,-1],[-1,1],[1,-1],[1,1]]; return pc.p === "a" ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]]; }
  function ckIn(r, c){ return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function ckMoves(r, c){
    var pc = CK.b[r][c], caps = [], steps = []; if(!pc) return {caps: caps, steps: steps};
    ckDirs(pc).forEach(function(d){
      var r1 = r + d[0], c1 = c + d[1], r2 = r + 2 * d[0], c2 = c + 2 * d[1];
      if(ckIn(r1, c1) && !CK.b[r1][c1]) steps.push([r1, c1]);
      if(ckIn(r2, c2) && CK.b[r1][c1] && CK.b[r1][c1].p !== pc.p && !CK.b[r2][c2]) caps.push([r2, c2, r1, c1]);
    });
    return {caps: caps, steps: steps};
  }
  function ckAnyCap(p){ for(var r = 0; r < 8; r++) for(var c = 0; c < 8; c++){ var pc = CK.b[r][c]; if(pc && pc.p === p && ckMoves(r, c).caps.length) return true; } return false; }
  function ckAnyMove(p){ for(var r = 0; r < 8; r++) for(var c = 0; c < 8; c++){ var pc = CK.b[r][c]; if(pc && pc.p === p){ var m = ckMoves(r, c); if(m.caps.length || m.steps.length) return true; } } return false; }
  function ckTargets(r, c){ var m = ckMoves(r, c); if(CK.forced) return (CK.forced[0] === r && CK.forced[1] === c) ? m.caps : []; return ckAnyCap(CK.turn) ? m.caps : m.steps.map(function(s){ return [s[0], s[1]]; }); }
  function ckCount(p){ var n = 0; CK.b.forEach(function(row){ row.forEach(function(pc){ if(pc && pc.p === p) n++; }); }); return n; }
  function ckDraw(){
    var tg = CK.sel ? ckTargets(CK.sel[0], CK.sel[1]) : [], must = !CK.over && !CK.forced && ckAnyCap(CK.turn), cells = "";
    for(var r = 0; r < 8; r++) for(var c = 0; c < 8; c++){
      var dark = (r + c) % 2 === 1, pc = CK.b[r][c], isSel = CK.sel && CK.sel[0] === r && CK.sel[1] === c, isT = tg.some(function(t){ return t[0] === r && t[1] === c; }), isL = CK.last && CK.last.some(function(t){ return t[0] === r && t[1] === c; });
      cells += '<button type="button" class="ck-c' + (dark ? " dk" : "") + (isSel ? " sel" : "") + (isT ? " tg" : "") + (isL ? " last" : "") + '" data-gact="ck" data-r="' + r + '" data-c="' + c + '"' + (dark && !CK.over ? "" : " disabled") + '>' + (pc ? '<i class="' + pc.p + (pc.k ? " k" : "") + '">' + (pc.k ? "♛" : "") + '</i>' : "") + '</button>';
    }
    var status = CK.over ? '<div class="gm-msg win">' + esc(names()[CK.over]) + ' wins!</div>' : '<div class="gm-turn"><span class="ck-dot ' + CK.turn + '"></span>' + nm(CK.turn) + '\'s move' + (CK.forced ? ': keep jumping!' : must ? ': you must jump' : '') + '</div>';
    body(status + (CK.note ? '<div class="gm-note">' + CK.note + '</div>' : '') + '<div class="gm-score" style="margin:0 0 6px"><span class="gm-pl a">🔴 ' + esc(names().a) + ' <b>' + ckCount("a") + '</b></span><span class="gm-vs">pieces</span><span class="gm-pl b">⚫ ' + esc(names().b) + ' <b>' + ckCount("b") + '</b></span></div>' +
      '<div class="ck-b">' + cells + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ck-new">New game</button></div><p class="gm-note">' + esc(names().a) + ' is red (bottom, moving up), ' + esc(names().b) + ' is black (top, moving down).</p>');
  }
  function ckClick(r, c){
    if(CK.over) return;
    var pc = CK.b[r][c];
    if(CK.sel){
      var tg = ckTargets(CK.sel[0], CK.sel[1]), hit = null;
      tg.forEach(function(t){ if(t[0] === r && t[1] === c) hit = t; });
      if(hit){ ckDo(CK.sel[0], CK.sel[1], hit); return; }
    }
    if(CK.forced) return;
    if(pc && pc.p === CK.turn){ CK.sel = ckTargets(r, c).length ? [r, c] : null; CK.note = CK.sel ? "" : (ckAnyCap(CK.turn) ? "A jump is available with another piece; you must take it." : "That piece can't move."); ckDraw(); }
  }
  function ckDo(r0, c0, t){
    var pc = CK.b[r0][c0], cap = t.length === 4; CK.b[t[0]][t[1]] = pc; CK.b[r0][c0] = null; CK.last = [[r0, c0], [t[0], t[1]]]; CK.note = "";
    if(cap) CK.b[t[2]][t[3]] = null;
    var crowned = false;
    if(!pc.k && ((pc.p === "a" && t[0] === 0) || (pc.p === "b" && t[0] === 7))){ pc.k = true; crowned = true; CK.note = "👑 Crowned!"; }
    if(cap && !crowned && ckMoves(t[0], t[1]).caps.length){ CK.forced = [t[0], t[1]]; CK.sel = [t[0], t[1]]; ckDraw(); return; }
    CK.forced = null; CK.sel = null;
    var opp = other(CK.turn);
    if(!ckAnyMove(opp)){ CK.over = CK.turn; addPt("checkers", CK.turn); refreshScore(); }
    else CK.turn = opp;
    ckDraw();
  }
  H.checkers = { start: function(){ frame("checkers", ""); ckNew(); }, act: function(a, b){ if(a === "ck") ckClick(+b.getAttribute("data-r"), +b.getAttribute("data-c")); else if(a === "ck-new") ckNew(); } };

  /* ----------------------------------------------------------------- GOMOKU */
  var GK = null, GKN = 13;
  function gkNew(){ var st = ld("gk_start", "a"); sv("gk_start", other(st)); GK = { b: range(GKN).map(function(){ return range(GKN).map(function(){ return ""; }); }), turn: st, over: false, win: [], last: null, moves: 0 }; gkDraw(); }
  function gkDraw(){
    var cells = "";
    for(var r = 0; r < GKN; r++) for(var c = 0; c < GKN; c++){
      var v = GK.b[r][c], w = GK.win.some(function(p){ return p[0] === r && p[1] === c; }), l = GK.last && GK.last[0] === r && GK.last[1] === c;
      cells += '<button type="button" class="gk-c' + (r === 0 ? " t" : "") + (r === GKN - 1 ? " bt" : "") + (c === 0 ? " l" : "") + (c === GKN - 1 ? " rt" : "") + '" data-gact="gk" data-r="' + r + '" data-c="' + c + '"' + (v || GK.over ? " disabled" : "") + '>' + (v ? '<i class="' + v + (w ? " w" : "") + (l ? " last" : "") + '"></i>' : "") + '</button>';
    }
    var status = GK.over ? (GK.win.length ? '<div class="gm-msg win">' + esc(names()[GK.over]) + ' gets five in a row!</div>' : '<div class="gm-msg">Board full: a draw 🤝</div>') : '<div class="gm-turn"><span class="ck-dot ' + (GK.turn === "a" ? "gka" : "gkb") + '"></span>' + nm(GK.turn) + '\'s turn</div>';
    body(status + '<div class="gk-b" style="grid-template-columns:repeat(' + GKN + ',1fr)">' + cells + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="gk-new">New game</button></div><p class="gm-note">' + esc(names().a) + ' is black, ' + esc(names().b) + ' is white. Five in a row wins.</p>');
  }
  function gkPlay(r, c){
    if(GK.over || GK.b[r][c]) return;
    var p = GK.turn; GK.b[r][c] = p; GK.last = [r, c]; GK.moves++;
    [[0,1],[1,0],[1,1],[1,-1]].forEach(function(d){
      if(GK.over) return;
      var line = [[r, c]];
      [1, -1].forEach(function(s){ var rr = r + d[0] * s, cc = c + d[1] * s; while(rr >= 0 && rr < GKN && cc >= 0 && cc < GKN && GK.b[rr][cc] === p){ line.push([rr, cc]); rr += d[0] * s; cc += d[1] * s; } });
      if(line.length >= 5){ GK.over = p; GK.win = line; addPt("gomoku", p); refreshScore(); }
    });
    if(!GK.over && GK.moves >= GKN * GKN) GK.over = "draw";
    if(!GK.over) GK.turn = other(p);
    gkDraw();
  }
  H.gomoku = { start: function(){ frame("gomoku", ""); gkNew(); }, act: function(a, b){ if(a === "gk") gkPlay(+b.getAttribute("data-r"), +b.getAttribute("data-c")); else if(a === "gk-new") gkNew(); } };

  /* ---------------------------------------------------------------- YAHTZEE */
  var YZ_CATS = [["ones","Ones",1],["twos","Twos",2],["threes","Threes",3],["fours","Fours",4],["fives","Fives",5],["sixes","Sixes",6],["k3","3 of a kind"],["k4","4 of a kind"],["fh","Full house"],["ss","Sm. straight"],["ls","Lg. straight"],["yz","Yahtzee"],["ch","Chance"]];
  var YZ = null;
  function yzCounts(d){ var c = [0,0,0,0,0,0,0]; d.forEach(function(v){ c[v]++; }); return c; }
  function yzRun(d, n){ var s = {}; d.forEach(function(v){ s[v] = 1; }); var runs = n === 4 ? [[1,2,3,4],[2,3,4,5],[3,4,5,6]] : [[1,2,3,4,5],[2,3,4,5,6]]; return runs.some(function(r){ return r.every(function(v){ return s[v]; }); }); }
  function yzScore(cat, d, joker){
    var c = yzCounts(d), sum = d.reduce(function(a, b){ return a + b; }, 0), mx = Math.max.apply(null, c);
    for(var i = 0; i < 6; i++) if(YZ_CATS[i][0] === cat) return c[YZ_CATS[i][2]] * YZ_CATS[i][2];
    if(cat === "k3") return mx >= 3 ? sum : 0;
    if(cat === "k4") return mx >= 4 ? sum : 0;
    if(cat === "fh") return (joker || (c.indexOf(3) > 0 && c.indexOf(2) > 0)) ? 25 : 0;
    if(cat === "ss") return (joker || yzRun(d, 4)) ? 30 : 0;
    if(cat === "ls") return (joker || yzRun(d, 5)) ? 40 : 0;
    if(cat === "yz") return mx === 5 ? 50 : 0;
    return sum;
  }
  function yzTot(w){ var s = YZ.sc[w], up = 0, lo = 0; YZ_CATS.forEach(function(k, i){ var v = s[k[0]]; if(v != null){ if(i < 6) up += v; else lo += v; } }); var bonus = up >= 63 ? 35 : 0; return {up: up, bonus: bonus, lo: lo, ybonus: YZ.yb[w], total: up + bonus + lo + YZ.yb[w]}; }
  function yzNew(){ var st = ld("yz_start", "a"); sv("yz_start", other(st)); YZ = { turn: st, dice: [1,2,3,4,5], held: [false,false,false,false,false], rolls: 0, sc: {a: {}, b: {}}, yb: {a: 0, b: 0}, over: false, rolling: false }; yzDraw(); }
  function yzDraw(){
    var t = YZ.turn, isY = YZ.rolls > 0 && yzCounts(YZ.dice).indexOf(5) > 0, joker = isY && YZ.sc[t].yz != null;
    var dice = YZ.dice.map(function(v, i){ return '<button type="button" class="yz-d' + (YZ.held[i] ? " held" : "") + '" data-gact="yz-hold" data-i="' + i + '"' + (YZ.rolls === 0 || YZ.rolls >= 3 || YZ.over || YZ.rolling ? " disabled" : "") + '>' + (YZ.rolls ? DIE[v - 1] : "🎲") + '</button>'; }).join("");
    var ta = yzTot("a"), tb = yzTot("b");
    var rows = YZ_CATS.map(function(k, i){
      var cell = function(w){ var v = YZ.sc[w][k[0]]; if(v != null) return '<td class="yz-v">' + v + '</td>'; if(w === t && YZ.rolls > 0 && !YZ.over && !YZ.rolling) return '<td><button type="button" class="yz-p" data-gact="yz-sc" data-k="' + k[0] + '">' + yzScore(k[0], YZ.dice, joker) + '</button></td>'; return '<td></td>'; };
      return (i === 6 ? '<tr class="yz-sub"><td>Upper bonus (63+)</td><td>' + ta.bonus + ' <small>(' + ta.up + ')</small></td><td>' + tb.bonus + ' <small>(' + tb.up + ')</small></td></tr>' : '') + '<tr><td>' + k[1] + '</td>' + cell("a") + cell("b") + '</tr>';
    }).join("") + '<tr class="yz-sub"><td>Yahtzee bonus</td><td>' + ta.ybonus + '</td><td>' + tb.ybonus + '</td></tr><tr class="yz-tot"><td>Total</td><td>' + ta.total + '</td><td>' + tb.total + '</td></tr>';
    var status = YZ.over ? (ta.total === tb.total ? '<div class="gm-msg">Tie at ' + ta.total + '! 🤝</div>' : '<div class="gm-msg win">' + esc(names()[ta.total > tb.total ? "a" : "b"]) + ' wins ' + Math.max(ta.total, tb.total) + '–' + Math.min(ta.total, tb.total) + '!</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="yz-new">Play again</button></div>') :
      '<div class="gm-turn">' + nm(t) + '\'s turn · roll ' + YZ.rolls + ' of 3</div><div class="yz-dice">' + dice + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="yz-roll"' + (YZ.rolls >= 3 || YZ.rolling ? " disabled" : "") + '>🎲 ' + (YZ.rolls === 0 ? "Roll" : "Roll again") + '</button></div>' +
      '<p class="gm-note">' + (YZ.rolls === 0 ? "Roll to start your turn." : YZ.rolls < 3 ? "Tap dice to hold them, roll again, or tap a grey number to score." : "Pick a box to score.") + (isY && YZ.sc[t].yz === 50 ? " 🎉 Bonus Yahtzee: +100!" : "") + '</p>';
    body(status + '<table class="yz-t"><thead><tr><th></th><th class="gm-a">' + esc(names().a) + '</th><th class="gm-b">' + esc(names().b) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' + (YZ.over ? '' : '<div class="gm-row"><button type="button" class="gm-link" data-gact="yz-new">Restart game</button></div>'));
  }
  function yzRoll(){
    if(YZ.rolls >= 3 || YZ.over || YZ.rolling) return;
    YZ.rolling = true; YZ.rolls++; var n = 0;
    var iv = setInterval(function(){ n++; for(var i = 0; i < 5; i++) if(!YZ.held[i]) YZ.dice[i] = 1 + Math.floor(Math.random() * 6); if(n >= 6){ clearInterval(iv); YZ.rolling = false; } yzDraw(); }, 70);
    ticks.push(iv);
  }
  function yzPick(k){
    var t = YZ.turn; if(!YZ.rolls || YZ.sc[t][k] != null || YZ.rolling) return;
    var isY = yzCounts(YZ.dice).indexOf(5) > 0, joker = isY && YZ.sc[t].yz != null;
    if(isY && YZ.sc[t].yz === 50) YZ.yb[t] += 100;
    YZ.sc[t][k] = yzScore(k, YZ.dice, joker);
    var full = function(w){ return Object.keys(YZ.sc[w]).length === 13; };
    if(full("a") && full("b")){ YZ.over = true; var A = yzTot("a").total, B = yzTot("b").total; if(A !== B){ addPt("yahtzee", A > B ? "a" : "b"); refreshScore(); } }
    else { YZ.turn = other(t); YZ.rolls = 0; YZ.held = [false,false,false,false,false]; }
    yzDraw();
  }
  H.yahtzee = { start: function(){ frame("yahtzee", ""); yzNew(); }, act: function(a, b){ if(a === "yz-roll") yzRoll(); else if(a === "yz-hold"){ var i = +b.getAttribute("data-i"); YZ.held[i] = !YZ.held[i]; yzDraw(); } else if(a === "yz-sc") yzPick(b.getAttribute("data-k")); else if(a === "yz-new"){ if(YZ.over || confirm("Restart this Yahtzee game?")){ stopTicks(); yzNew(); } } } };

  /* ----------------------------------------------------------------- FARKLE */
  var FK = null;
  function fkCounts(vals){ var c = [0,0,0,0,0,0,0]; vals.forEach(function(v){ c[v]++; }); return c; }
  /* Best score that uses EVERY die in vals; -1 if some die doesn't score. */
  function fkScore(vals, noCombo){
    if(!vals.length) return 0;
    var c = fkCounts(vals), best = -1;
    if(vals.length === 6 && !noCombo){
      var k = c.slice(1).filter(function(x){ return x; }).sort();
      if(k.join() === "1,1,1,1,1,1") best = Math.max(best, 1500);
      if(k.join() === "2,2,2") best = Math.max(best, 1500);
      if(k.join() === "2,4") best = Math.max(best, 1500);
      if(k.join() === "3,3") best = Math.max(best, 2500);
    }
    function rec(cc){
      var n = 0, f; for(f = 1; f <= 6; f++) n += cc[f]; if(!n) return 0;
      var b = -1, r;
      for(f = 1; f <= 6; f++){
        if(!cc[f]) continue;
        if(f === 1 || f === 5){ cc[f]--; r = rec(cc); cc[f]++; if(r >= 0) b = Math.max(b, r + (f === 1 ? 100 : 50)); }
        for(var m = 3; m <= cc[f]; m++){ var p = m === 3 ? (f === 1 ? 1000 : f * 100) : m === 4 ? 1000 : m === 5 ? 2000 : 3000; cc[f] -= m; r = rec(cc); cc[f] += m; if(r >= 0) b = Math.max(b, r + p); }
      }
      return b;
    }
    return Math.max(best, rec(c));
  }
  /* Highest-scoring subset of the current roll: {score, mask}. */
  function fkBest(vals){
    var best = {score: 0, mask: vals.map(function(){ return false; })};
    for(var m = 1; m < (1 << vals.length); m++){
      var pick = [], mask = vals.map(function(v, i){ var on = !!(m & (1 << i)); if(on) pick.push(v); return on; }), s = fkScore(pick);
      if(s > best.score || (s === best.score && s > 0 && pick.length > best.mask.filter(Boolean).length)) best = {score: s, mask: mask};
    }
    return best;
  }
  /* House rule ("build sets"): kept dice from every roll since the last hot dice form one pool.
     Non-scoring dice in the pool count 0 until a later roll completes a set with them.
     Six-dice combos only count when all six came from a single roll. */
  function fkLoose(vals, noCombo){
    var best = {s: 0, used: 0};
    for(var m = 1; m < (1 << vals.length); m++){
      var pick = []; for(var i = 0; i < vals.length; i++) if(m & (1 << i)) pick.push(vals[i]);
      var s = fkScore(pick, noCombo);
      if(s > best.s || (s === best.s && s > 0 && pick.length > best.used)) best = {s: s, used: pick.length};
    }
    return best;
  }
  function fkGain(pool, sub){
    var before = pool.length ? fkLoose(pool, true).s : 0, aft = fkLoose(pool.concat(sub), pool.length > 0);
    return {g: aft.s - before, all: aft.used === pool.length + sub.length, s: aft.s};
  }
  function fkBestH(pool, vals){
    var best = {g: 0, mask: vals.map(function(){ return false; })}, bk = [0, 0, 0];
    for(var m = 1; m < (1 << vals.length); m++){
      var pick = [], mask = vals.map(function(v, i){ var on = !!(m & (1 << i)); if(on) pick.push(v); return on; }), r = fkGain(pool, pick);
      if(r.g <= 0) continue;
      var key = [r.g, r.all ? 1 : 0, r.all ? pick.length : -pick.length];
      if(key[0] > bk[0] || (key[0] === bk[0] && (key[1] > bk[1] || (key[1] === bk[1] && key[2] > bk[2])))){ bk = key; best = {g: r.g, mask: mask}; }
    }
    return best;
  }
  function fkSave(){ sv("fk_state", FK && !FK.over ? FK : null); }
  function fkNew(){ var st = ld("fk_start", "a"); sv("fk_start", other(st)); FK = { target: ld("fk_target", 5000), house: !!ld("fk_house", false), pool: [], tot: {a:0, b:0}, turn: st, run: 0, left: 6, dice: [], sel: [], phase: "pre", final: null, over: false, rolling: false, hot: false }; fkSave(); fkDraw(); }
  function fkSel(){ var v = []; FK.dice.forEach(function(d, i){ if(FK.sel[i]) v.push(d); }); return v; }
  function fkDraw(){
    var t = FK.turn, n = names(), fmt = function(x){ return x.toLocaleString("en-US"); };
    var seg = '<div class="gm-seg">' + [2500,5000,10000].map(function(k){ return '<button type="button" data-gact="fk-target" data-n="' + k + '" class="' + (FK.target === k ? "on" : "") + '">To ' + fmt(k) + '</button>'; }).join("") + '</div>';
    var bar = function(w){ var pct = Math.min(100, Math.round(FK.tot[w] / FK.target * 100)); return '<div class="pg-bar"><span class="gm-' + w + '">' + esc(n[w]) + '</span><div class="pg-track"><i class="' + w + '" style="width:' + pct + '%"></i></div><b>' + fmt(FK.tot[w]) + '</b></div>'; };
    seg += '<div class="gm-seg fk-rules"><button type="button" data-gact="fk-house" data-n="0" class="' + (FK.house ? "" : "on") + '">Standard rules</button><button type="button" data-gact="fk-house" data-n="1" class="' + (FK.house ? "on" : "") + '">🏠 House: build sets</button></div>';
    var pool = FK.pool || [], hg = FK.house ? fkGain(pool, fkSel()) : null;
    var mid = "", sel = fkSel(), selPts = FK.house ? hg.g : fkScore(sel), selOk = sel.length > 0 && selPts > 0;
    var poolHtml = FK.house && pool.length && !FK.over ? '<div class="fk-pool"><span>Kept so far:</span> ' + pool.map(function(v){ return '<i>' + DIE[v - 1] + '</i>'; }).join("") + ' <b>' + fmt(fkLoose(pool, true).s) + '</b></div>' : '';
    var diceHtml = function(clickable){ return '<div class="yz-dice fk-dice">' + FK.dice.map(function(v, i){ return '<button type="button" class="yz-d fk-d' + (FK.sel[i] ? " held" : "") + '" data-gact="fk-sel" data-i="' + i + '"' + (clickable ? "" : " disabled") + '>' + DIE[v - 1] + '</button>'; }).join("") + '</div>'; };
    var finalNote = FK.final && !FK.over ? '<div class="gm-hl fk-final">🏁 Last turn! ' + nm(t) + ' needs ' + fmt(FK.tot[FK.final] - FK.tot[t] + 1) + '+ to beat ' + nm(FK.final) + '.</div>' : '';
    if(FK.over){
      var A = FK.tot.a, B = FK.tot.b;
      mid = (A === B ? '<div class="gm-msg">Tie at ' + fmt(A) + '! 🤝 No trip point.</div>' : '<div class="gm-msg win">🏆 ' + esc(n[A > B ? "a" : "b"]) + ' wins ' + fmt(Math.max(A, B)) + '–' + fmt(Math.min(A, B)) + '!</div>') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="fk-new">Play again</button></div>';
    } else if(FK.phase === "farkle"){
      mid = '<div class="gm-turn">' + nm(t) + '\'s turn</div>' + poolHtml + diceHtml(false) + '<div class="gm-msg lose">💥 FARKLE! No scoring dice' + (FK.lost ? ': ' + fmt(FK.lost) + ' points gone.' : '.') + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="fk-pass">' + (FK.final ? "See who won →" : "Pass to " + esc(n[other(t)]) + " →") + '</button></div>';
    } else if(FK.phase === "pre"){
      mid = '<div class="gm-turn">' + nm(t) + '\'s turn</div>' + finalNote + (FK.hot ? '<div class="gm-msg win">🔥 Hot dice! All six are back.</div>' : '') +
        poolHtml + '<div class="pg-run">This turn: <b>' + fmt(FK.run) + '</b></div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="fk-roll">🎲 Roll ' + FK.left + ' dice</button>' + (FK.run ? '<button type="button" class="gm-btn" data-gact="fk-bank">✋ Bank ' + fmt(FK.run) + '</button>' : '') + '</div>';
    } else {
      var after = FK.left - sel.length, nextN = after === 0 ? 6 : after, turnTot = FK.run + (selOk ? selPts : 0);
      var hotBlock = FK.house && selOk && after === 0 && !hg.all, canKeep = selOk && !hotBlock;
      var badMsg = FK.house ? "those dice don't add any points" : "some kept dice don't score";
      mid = '<div class="gm-turn">' + nm(t) + '\'s turn</div>' + finalNote + (FK.hot && !FK.rolling ? '<div class="gm-msg win">🔥 Hot dice! All six rolled again.</div>' : '') + poolHtml + diceHtml(!FK.rolling) +
        '<div class="pg-run">This turn: <b>' + fmt(turnTot) + '</b>' + (sel.length ? (selOk ? ' <span class="gm-pill">+' + fmt(selPts) + ' kept</span>' : ' <span class="fk-bad">' + badMsg + '</span>') : '') + '</div>' +
        (hotBlock && !FK.rolling ? '<p class="fk-bad fk-hotblock">Hot dice only counts if all six kept dice score. Bank, or keep fewer.</p>' : '') +
        (FK.rolling ? '' : '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="fk-keep"' + (canKeep ? "" : " disabled") + '>' + (after === 0 ? "🔥 Hot dice: roll all 6" : "🎲 Keep & roll " + nextN) + '</button><button type="button" class="gm-btn" data-gact="fk-bank"' + (selOk ? "" : " disabled") + '>✋ Bank ' + fmt(turnTot) + '</button></div>' +
        '<div class="gm-row"><button type="button" class="gm-link" data-gact="fk-best">✨ Best keep</button></div>') +
        '<p class="gm-note">' + (FK.rolling ? "Rolling…" : FK.house ? "Tap dice to keep (they lift up). You can hold a pair to build a set, but every keep must add points." : "Tap the scoring dice to keep (they lift up). Every kept die must score.") + '</p>';
    }
    body(seg + bar("a") + bar("b") + mid + '<p class="gm-note fk-key">1 = 100 · 5 = 50 · three of a kind = 100× (1s = 1,000) · 4/5/6 of a kind = 1k/2k/3k · straight, three pairs or 4+pair = 1,500 · two triplets = 2,500' + (FK.house ? '<br>🏠 House rule: held dice can grow into sets on later rolls. Six-dice combos still need one roll.' : '') + '</p>' +
      (FK.over ? '' : '<div class="gm-row"><button type="button" class="gm-link" data-gact="fk-new">Restart game</button></div>'));
  }
  function fkRoll(){
    if(FK.over || FK.rolling || FK.phase !== "pre") return;
    FK.rolling = true; FK.phase = "roll"; FK.sel = []; var n = 0, k = FK.left;
    FK.dice = range(k).map(function(){ return 1 + Math.floor(Math.random() * 6); });
    var iv = setInterval(function(){ n++; FK.dice = range(k).map(function(){ return 1 + Math.floor(Math.random() * 6); });
      if(n >= 6){ clearInterval(iv); FK.rolling = false; FK.sel = FK.dice.map(function(){ return false; });
        if((FK.house ? fkBestH(FK.pool || [], FK.dice).g : fkBest(FK.dice).score) === 0){ FK.lost = FK.run; FK.run = 0; FK.phase = "farkle"; try{ if(navigator.vibrate) navigator.vibrate(150); }catch(e){} }
        fkSave(); }
      fkDraw(); }, 70);
    ticks.push(iv);
  }
  function fkKeep(){
    if(FK.house){
      var hs = fkSel(), pool = FK.pool || [], gg = fkGain(pool, hs), aft = FK.left - hs.length;
      if(FK.rolling || FK.phase !== "roll" || !hs.length || gg.g <= 0 || (aft === 0 && !gg.all)) return;
      FK.hot = false; FK.run += gg.g; FK.pool = pool.concat(hs); FK.left = aft;
      if(FK.left === 0){ FK.left = 6; FK.hot = true; FK.pool = []; }
      FK.phase = "pre"; FK.dice = []; FK.sel = []; fkRoll(); return;
    }
    var sel = fkSel(), pts = fkScore(sel); if(FK.rolling || FK.phase !== "roll" || !sel.length || pts <= 0) return;
    FK.hot = false; FK.run += pts; FK.left -= sel.length; if(FK.left === 0){ FK.left = 6; FK.hot = true; }
    FK.phase = "pre"; FK.dice = []; FK.sel = []; fkRoll();
  }
  function fkEndTurn(){
    var t = FK.turn;
    if(FK.final){ FK.over = true; var A = FK.tot.a, B = FK.tot.b; if(A !== B){ addPt("farkle", A > B ? "a" : "b"); refreshScore(); } }
    else if(FK.tot[t] >= FK.target){ FK.final = t; FK.turn = other(t); }
    else FK.turn = other(t);
    FK.run = 0; FK.left = 6; FK.dice = []; FK.sel = []; FK.pool = []; FK.phase = "pre"; FK.hot = false; FK.lost = 0;
    fkSave(); fkDraw();
  }
  function fkBank(){
    if(FK.rolling || FK.over) return;
    var add = FK.run;
    if(FK.phase === "roll"){ var sel = fkSel(), pts = FK.house ? fkGain(FK.pool || [], sel).g : fkScore(sel); if(!sel.length || pts <= 0) return; add += pts; }
    else if(FK.phase !== "pre" || !FK.run) return;
    FK.tot[FK.turn] += add; fkEndTurn();
  }
  H.farkle = {
    start: function(){ frame("farkle", ""); var s = ld("fk_state", null); if(s && !s.over && s.tot){ FK = s; FK.rolling = false; if(FK.phase === "roll" && !FK.dice.length) FK.phase = "pre"; fkDraw(); } else fkNew(); },
    act: function(a, b){
      if(a === "fk-roll") fkRoll();
      else if(a === "fk-sel"){ if(FK.phase !== "roll" || FK.rolling) return; var i = +b.getAttribute("data-i"); FK.sel[i] = !FK.sel[i]; fkSave(); fkDraw(); }
      else if(a === "fk-best"){ if(FK.phase !== "roll" || FK.rolling) return; FK.sel = FK.house ? fkBestH(FK.pool || [], FK.dice).mask : fkBest(FK.dice).mask; fkSave(); fkDraw(); }
      else if(a === "fk-keep") fkKeep();
      else if(a === "fk-bank") fkBank();
      else if(a === "fk-pass") fkEndTurn();
      else if(a === "fk-new"){ if(FK.over || (!FK.tot.a && !FK.tot.b && !FK.run) || confirm("Restart this Farkle game?")){ stopTicks(); fkNew(); } }
      else if(a === "fk-target"){ var nt = +b.getAttribute("data-n"); if(nt === FK.target) return; if(FK.over || (!FK.tot.a && !FK.tot.b && !FK.run) || confirm("Change the target and start a new game?")){ stopTicks(); sv("fk_target", nt); fkNew(); } }
            else if(a === "fk-house"){ var nh = b.getAttribute("data-n") === "1"; if(nh === !!FK.house) return; if(FK.over || (!FK.tot.a && !FK.tot.b && !FK.run) || confirm("Switch rules and start a new game?")){ stopTicks(); sv("fk_house", nh); fkNew(); } }
          }
        };
        window.__fkScore = fkScore; window.__fkBest = fkBest; window.__fkGain = fkGain; window.__fkBestH = fkBestH;

  /* ------------------------------------------------------------- MASTERMIND */
  var MMC = ["🔴","🟠","🟡","🟢","🔵","🟣"], MS = null;
  function msSolver(){ return ld("ms_s", "a"); }
  function msSetup(){
    var s = msSolver(); MS = { phase: "setup" };
    body('<div class="gm-turn">' + nm(s) + ' cracks the code</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ms-rand">🎲 Random code</button><button type="button" class="gm-btn" data-gact="ms-set">🔒 ' + esc(names()[other(s)]) + ' sets a code</button></div><p class="gm-note">4 pegs, 6 colors, repeats allowed, 10 guesses.</p><div class="gm-row"><button type="button" class="gm-link" data-gact="ms-swap">Switch who solves</button></div>');
  }
  function msPal(act){ return '<div class="ms-pal">' + MMC.map(function(c, i){ return '<button type="button" class="ms-pc" data-gact="' + act + '" data-i="' + i + '">' + c + '</button>'; }).join("") + '<button type="button" class="ms-pc del" data-gact="' + act + '-del">⌫</button></div>'; }
  function msSlots(arr){ var o = ""; for(var i = 0; i < 4; i++) o += '<span class="ms-slot">' + (arr[i] != null ? MMC[arr[i]] : "") + '</span>'; return o; }
  function msSetView(){ body('<div class="gm-turn">' + nm(other(msSolver())) + ', set a secret code</div><p class="gm-note">' + esc(names()[msSolver()]) + ', look away!</p><div class="ms-row cur">' + msSlots(MS.code) + '</div>' + msPal("ms-cp") + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ms-lock"' + (MS.code.length === 4 ? "" : " disabled") + '>🔒 Lock it, then hand over</button><button type="button" class="gm-btn" data-gact="ms-back">Cancel</button></div>'); }
  function msFeedback(g, code){ var ex = 0, cg = [0,0,0,0,0,0], cc = [0,0,0,0,0,0]; for(var i = 0; i < 4; i++){ if(g[i] === code[i]) ex++; cg[g[i]]++; cc[code[i]]++; } var tot = 0; for(var k = 0; k < 6; k++) tot += Math.min(cg[k], cc[k]); return {b: ex, w: tot - ex}; }
  function msPlayView(){
    var rows = MS.guesses.map(function(g){ return '<div class="ms-row">' + msSlots(g.g) + '<span class="ms-fb">' + "⚫".repeat(g.f.b) + "⚪".repeat(g.f.w) + (g.f.b + g.f.w === 0 ? "—" : "") + '</span></div>'; }).join("");
    var status;
    if(MS.over){ status = MS.won ? '<div class="gm-msg win">🎉 Cracked in ' + MS.guesses.length + '!</div>' : '<div class="gm-msg lose">Out of guesses!</div>'; }
    else status = '<div class="gm-turn">' + nm(MS.solver) + ' · guess ' + (MS.guesses.length + 1) + ' of 10</div>';
    body(status + '<div class="ms-board">' + rows + (MS.over ? '<div class="ms-row code">' + msSlots(MS.code) + '<span class="ms-fb">the code</span></div>' : '<div class="ms-row cur">' + msSlots(MS.cur) + '</div>') + '</div>' +
      (MS.over ? '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ms-next">Next round →</button></div>' : msPal("ms-gp") + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="ms-check"' + (MS.cur.length === 4 ? "" : " disabled") + '>Check</button></div><p class="gm-note">⚫ right color, right spot · ⚪ right color, wrong spot</p>'));
  }
  function msBegin(code, mode){ MS = { phase: "play", code: code, guesses: [], cur: [], solver: msSolver(), mode: mode, over: false, won: false }; msPlayView(); }
  H.mastermind = {
    start: function(){ frame("mastermind", ""); msSetup(); },
    act: function(a, b){
      if(a === "ms-rand") msBegin([0,0,0,0].map(function(){ return Math.floor(Math.random() * 6); }), "rand");
      else if(a === "ms-set"){ MS = { phase: "set", code: [] }; msSetView(); }
      else if(a === "ms-back") msSetup();
      else if(a === "ms-swap"){ sv("ms_s", other(msSolver())); msSetup(); }
      else if(a === "ms-cp"){ if(MS.code.length < 4) MS.code.push(+b.getAttribute("data-i")); msSetView(); }
      else if(a === "ms-cp-del"){ MS.code.pop(); msSetView(); }
      else if(a === "ms-lock"){ if(MS.code.length === 4) msBegin(MS.code.slice(), "set"); }
      else if(a === "ms-gp"){ if(MS.cur.length < 4) MS.cur.push(+b.getAttribute("data-i")); msPlayView(); }
      else if(a === "ms-gp-del"){ MS.cur.pop(); msPlayView(); }
      else if(a === "ms-check"){
        if(MS.cur.length !== 4) return; var f = msFeedback(MS.cur, MS.code); MS.guesses.push({g: MS.cur, f: f}); MS.cur = [];
        if(f.b === 4){ MS.over = true; MS.won = true; addPt("mastermind", MS.solver); refreshScore(); }
        else if(MS.guesses.length >= 10){ MS.over = true; if(MS.mode === "set"){ addPt("mastermind", other(MS.solver)); refreshScore(); } }
        if(MS.over) sv("ms_s", other(MS.solver));
        msPlayView();
      }
      else if(a === "ms-next") msSetup();
    }
  };

  /* ----------------------------------------------------------------- SUDOKU */
  var SU = null;
  function suOk(g, i, v){ var r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3; for(var k = 0; k < 9; k++){ if(g[r * 9 + k] === v || g[k * 9 + c] === v) return false; var rr = br + Math.floor(k / 3), cc = bc + k % 3; if(g[rr * 9 + cc] === v) return false; } return true; }
  function suFill(g){ var i = g.indexOf(0); if(i < 0) return true; var vs = shuffle([1,2,3,4,5,6,7,8,9]); for(var k = 0; k < 9; k++){ if(suOk(g, i, vs[k])){ g[i] = vs[k]; if(suFill(g)) return true; g[i] = 0; } } return false; }
  function suCount(g, lim){ var i = g.indexOf(0); if(i < 0) return 1; var n = 0; for(var v = 1; v <= 9 && n < lim; v++){ if(suOk(g, i, v)){ g[i] = v; n += suCount(g, lim - n); g[i] = 0; } } return n; }
  function suGen(level){
    var sol = range(81).map(function(){ return 0; }); suFill(sol);
    var puz = sol.slice(), target = {easy: 38, medium: 31, hard: 26}[level] || 31, clues = 81;
    shuffle(range(81)).forEach(function(i){ if(clues <= target) return; var keep = puz[i]; puz[i] = 0; if(suCount(puz.slice(), 2) !== 1) puz[i] = keep; else clues--; });
    return {puz: puz, sol: sol};
  }
  function suNew(level){ var g = suGen(level); SU = { level: level, puz: g.puz, sol: g.sol, cur: g.puz.slice(), sel: -1, show: ld("su_show", false), done: false }; suSave(); suDraw(); }
  function suSave(){ sv("su_state", {level: SU.level, puz: SU.puz, sol: SU.sol, cur: SU.cur, done: SU.done}); }
  function suDraw(){
    var selV = SU.sel >= 0 ? SU.cur[SU.sel] : 0, cells = "";
    for(var i = 0; i < 81; i++){
      var r = Math.floor(i / 9), c = i % 9, v = SU.cur[i], given = SU.puz[i] !== 0, wrong = SU.show && v && !given && v !== SU.sol[i];
      var rel = SU.sel >= 0 && (Math.floor(SU.sel / 9) === r || SU.sel % 9 === c || (Math.floor(Math.floor(SU.sel / 9) / 3) === Math.floor(r / 3) && Math.floor((SU.sel % 9) / 3) === Math.floor(c / 3)));
      cells += '<button type="button" class="su-c' + (given ? " gv" : "") + (i === SU.sel ? " sel" : rel ? " rel" : "") + (selV && v === selV ? " same" : "") + (wrong ? " bad" : "") + (c % 3 === 2 && c < 8 ? " br" : "") + (r % 3 === 2 && r < 8 ? " bb" : "") + '" data-gact="su-cell" data-i="' + i + '">' + (v || "") + '</button>';
    }
    var left = SU.cur.filter(function(v){ return !v; }).length, cnt = {}; SU.cur.forEach(function(v){ if(v) cnt[v] = (cnt[v] || 0) + 1; });
    var pad = '<div class="su-pad">' + [1,2,3,4,5,6,7,8,9].map(function(n){ return '<button type="button" class="su-n' + (cnt[n] >= 9 ? " full" : "") + '" data-gact="su-n" data-n="' + n + '">' + n + '</button>'; }).join("") + '<button type="button" class="su-n del" data-gact="su-n" data-n="0">⌫</button></div>';
    var seg = '<div class="gm-seg">' + [["easy","Easy"],["medium","Medium"],["hard","Hard"]].map(function(o){ return '<button type="button" data-gact="su-new" data-l="' + o[0] + '" class="' + (SU.level === o[0] ? "on" : "") + '">New ' + o[1] + '</button>'; }).join("") + '</div>';
    body(seg + (SU.done ? '<div class="gm-msg win">🎉 Solved! Puzzles solved on this phone: ' + ld("su_solved", 0) + '</div>' : '<div class="gm-note">' + left + ' squares to go · ' + SU.level + '</div>') + '<div class="su-g">' + cells + '</div>' + (SU.done ? '' : pad) +
      '<div class="gm-row"><label class="su-tog"><input type="checkbox" id="suShow"' + (SU.show ? " checked" : "") + '> Show mistakes</label></div>');
    var t = document.getElementById("suShow"); if(t) t.addEventListener("change", function(){ SU.show = t.checked; sv("su_show", SU.show); suDraw(); });
  }
  function suPut(n){
    if(SU.done || SU.sel < 0 || SU.puz[SU.sel] !== 0) return;
    SU.cur[SU.sel] = n;
    if(SU.cur.every(function(v, i){ return v === SU.sol[i]; })){ SU.done = true; sv("su_solved", ld("su_solved", 0) + 1); }
    suSave(); suDraw();
  }
  H.sudoku = {
    start: function(){ frame("sudoku", '<div class="gm-note">Making a puzzle…</div>'); var s = ld("su_state", null); if(s && s.puz && s.sol && s.cur){ SU = { level: s.level, puz: s.puz, sol: s.sol, cur: s.cur, sel: -1, show: ld("su_show", false), done: !!s.done }; suDraw(); } else setTimeout(function(){ suNew("medium"); }, 30); },
    act: function(a, b){
      if(a === "su-cell"){ SU.sel = +b.getAttribute("data-i"); suDraw(); }
      else if(a === "su-n") suPut(+b.getAttribute("data-n"));
      else if(a === "su-new"){ var l = b.getAttribute("data-l"); if(SU.done || SU.cur.join() === SU.puz.join() || confirm("Start a new " + l + " puzzle? This one will be lost.")){ body('<div class="gm-note">Making a puzzle…</div>'); setTimeout(function(){ suNew(l); }, 30); } }
    }
  };

  /* ========================================================= TRIP SPECIALS */
  function hashStr(s){ var h = 2166136261; s = String(s); for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(s){ var a = hashStr(s); return function(){ a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function sShuffle(a, r){ a = a.slice(); for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function passHtml(to, msg, act){ return '<div class="gm-pass"><div class="gm-pass-ic">📱➡️</div><div class="gm-turn">Pass the phone to ' + nm(to) + '</div>' + (msg ? '<p class="gm-note">' + msg + '</p>' : '') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="' + act + '">I\'m ' + esc(names()[to]) + ', show me</button></div></div>'; }
  function deck(key, len){ var o = ld(key, null); if(!o || !o.order || o.order.length !== len){ o = {order: shuffle(range(len)), pos: 0}; } var i = o.order[o.pos]; o.pos++; if(o.pos >= o.order.length) o = {order: shuffle(range(len)), pos: 0}; sv(key, o); return i; }
  function roundEnd(g, pts, unit, again){
    var n = names(), ra = pts.a, rb = pts.b, msg;
    if(ra === rb) msg = 'Tied ' + ra + '–' + rb + '! 🤝 No trip point this time.';
    else { var w = ra > rb ? "a" : "b"; msg = esc(n[w]) + ' wins ' + Math.max(ra, rb) + '–' + Math.min(ra, rb) + (unit ? ' ' + unit : '') + '!'; }
    return '<div class="gm-msg win">' + msg + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="' + again + '">Play another round</button></div>';
  }
  function settleRound(g, pts){ if(pts.a !== pts.b){ var w = pts.a > pts.b ? "a" : "b"; addWin(g, w, {x: pts[w] + "–" + pts[other(w)]}); refreshScore(); } }

  /* ---------------------------------------------------------- DAILY CHALLENGE */
  var DC = null;
  function dcWord(d){ var r = seeded("daily|" + d); return WD_WORDS[Math.floor(r() * WD_WORDS.length)]; }
  function dcAll(){ var o = ld("daily", {}); return (o && typeof o === "object") ? o : {}; }
  function dcState(d){ return dcAll()[d] || {}; }
  function dcSave(d, w, rec){ var o = dcAll(); o[d] = o[d] || {}; o[d][w] = rec; var ks = Object.keys(o).sort(); while(ks.length > 14) delete o[ks.shift()]; sv("daily", o); }
  function dcNum(r){ return r && r.done ? (r.ok ? r.g.length : 7) : null; }
  function dcSettle(d){
    var s = dcState(d), A = dcNum(s.a), B = dcNum(s.b);
    if(A == null || B == null || A === B || getLog()["daily-" + d]) return;
    addWin("daily", A < B ? "a" : "b", {id: "daily-" + d, x: (A > 6 ? "✗" : A) + " vs " + (B > 6 ? "✗" : B) + " guesses"}); refreshScore();
  }
  function dcEmoji(r, ans){ return (r.g || []).map(function(w){ return wdScore(w, ans).map(function(c){ return c === "g" ? "🟩" : c === "y" ? "🟨" : "⬛"; }).join(""); }).join("<br>"); }
  function dcDate(d){ try{ var p = d.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", {weekday: "long", month: "short", day: "numeric"}); }catch(e){ return d; } }
  function dcDraw(){
    var d = DC.date, s = dcState(d), n = names(), ans = dcWord(d);
    if(DC.who){
      var rec = s[DC.who] || {g: []}, rows = rec.g || [], keyState = {}, rank = {x:1, y:2, g:3}, grid = "";
      rows.forEach(function(w){ wdScore(w, ans).forEach(function(st, i){ var ch = w[i]; if(!keyState[ch] || rank[st] > rank[keyState[ch]]) keyState[ch] = st; }); });
      for(var r = 0; r < 6; r++){
        var row = rows[r], txt = row || (r === rows.length && !rec.done ? DC.cur : ""), sc = row ? wdScore(row, ans) : null;
        grid += '<div class="wd-row">';
        for(var c = 0; c < 5; c++) grid += '<span class="wd-t' + (sc ? " " + sc[c] : (txt[c] ? " typed" : "")) + '">' + (txt[c] || "") + '</span>';
        grid += '</div>';
      }
      var kb = KB_ROWS.map(function(rw){ return '<div class="wd-kr">' + rw.split("").map(function(k){ var wide = k === "⏎" || k === "⌫"; return '<button type="button" class="wd-k' + (wide ? " wide" : "") + (keyState[k] ? " " + keyState[k] : "") + '" data-gact="dc-k" data-k="' + k + '">' + (k === "⏎" ? "Enter" : k) + '</button>'; }).join("") + '</div>'; }).join("");
      var top = rec.done ? '<div class="gm-msg ' + (rec.ok ? 'win">🎉 Solved in ' + rows.length + '!' : 'lose">Out of guesses') + '</div><p class="gm-note">The result stays hidden until you\'ve both played.</p><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="dc-lobby">🙈 Hide my board</button></div>'
        : '<div class="gm-turn">' + nm(DC.who) + '\'s daily puzzle · ' + rows.length + '/6</div>';
      body(top + (DC.msg ? '<div class="gm-note">' + DC.msg + '</div>' : '') + '<div class="wd-g">' + grid + '</div>' + (rec.done ? '' : '<div class="wd-kb">' + kb + '</div><div class="gm-row"><button type="button" class="gm-link" data-gact="dc-lobby">Pause &amp; hide</button></div>'));
      return;
    }
    dcSettle(d);
    var both = dcNum(s.a) != null && dcNum(s.b) != null;
    var ppl = ["a","b"].map(function(w){
      var r = s[w], g = (r && r.g) || [], st = !g.length ? "Not played yet" : !r.done ? "In progress (" + g.length + "/6)" : both ? (r.ok ? "Solved in " + g.length : "Didn't get it") : "✅ Finished · hidden until you both play";
      return '<div class="dc-p">' + nm(w) + '<span class="dc-st">' + st + '</span>' + (!r || !r.done ? '<button type="button" class="gm-btn sm pri" data-gact="dc-play" data-w="' + w + '">' + (g.length ? "Continue" : "Play") + '</button>' : '') + '</div>';
    }).join("");
    var res = "";
    if(both){
      var A = dcNum(s.a), B = dcNum(s.b);
      res = '<div class="gm-msg ' + (A === B ? '">🤝 Tied today. No point.' : 'win">🏆 ' + esc(n[A < B ? "a" : "b"]) + ' wins today!') + '</div>' +
        '<div class="dc-res"><div><b class="gm-a">' + esc(n.a) + '</b><br>' + dcEmoji(s.a, ans) + '</div><div><b class="gm-b">' + esc(n.b) + '</b><br>' + dcEmoji(s.b, ans) + '</div></div><p class="gm-note">Today\'s word: <b>' + ans + '</b> · a new one appears at midnight.</p>';
    }
    body('<div class="gm-turn">📅 ' + esc(dcDate(d)) + '</div>' + ppl + res +
      '<p class="gm-note">You both get the same secret 5-letter word today. Play it privately: on your own phone (with sync on) or by passing this one. Fewest guesses wins; a tie scores nothing.</p>');
  }
  function dcKey(k){
    var d = DC.date, rec = dcState(d)[DC.who] || {g: [], done: false, ok: false};
    if(rec.done) return;
    rec.g = rec.g || [];
    if(k === "⌫" || k === "BACKSPACE") DC.cur = DC.cur.slice(0, -1);
    else if(k === "⏎" || k === "ENTER"){
      if(DC.cur.length < 5) DC.msg = "Type 5 letters first.";
      else { var ans = dcWord(d); rec.g = rec.g.concat([DC.cur]); if(DC.cur === ans){ rec.done = true; rec.ok = true; } else if(rec.g.length >= 6){ rec.done = true; rec.ok = false; } DC.cur = ""; DC.msg = ""; dcSave(d, DC.who, rec); if(rec.done) dcSettle(d); }
    } else if(/^[A-Z]$/.test(k) && DC.cur.length < 5){ DC.cur += k; DC.msg = ""; }
    dcDraw();
  }
  H.daily = {
    start: function(){ frame("daily", ""); DC = {date: todayIso(), who: null, cur: "", msg: ""}; dcDraw(); },
    act: function(a, b){
      if(a === "dc-play"){ DC.who = b.getAttribute("data-w"); DC.cur = ""; DC.msg = ""; dcDraw(); }
      else if(a === "dc-lobby"){ DC.who = null; DC.cur = ""; dcDraw(); }
      else if(a === "dc-k") dcKey(b.getAttribute("data-k"));
    },
    key: function(k, e){ if(!DC || !DC.who) return; if(k === "ENTER" || k === "BACKSPACE" || (k.length === 1 && k >= "A" && k <= "Z")){ e.preventDefault(); dcKey(k); } },
    sync: function(){ if(DC && !DC.who) dcDraw(); }
  };

  /* -------------------------------------------------------------- WHERE AM I? */
  var WA_PLACES = GD.WA_PLACES;
  var WA = null;
  function waNew(){ var st = ld("wa_start", "a"); sv("wa_start", other(st)); WA = {turn: st, n: 6, asked: 0, pts: {a:0, b:0}}; waAsk(); }
  function waAsk(){ WA.cur = deck("wa_order", WA_PLACES.length); WA.shown = 1; WA.guess = false; WA.picked = null; var others = shuffle(range(WA_PLACES.length).filter(function(i){ return i !== WA.cur; })).slice(0, 3); WA.opts = shuffle([WA.cur].concat(others)); waDraw(); }
  function waDraw(){
    if(WA.asked >= WA.n){ body(roundEnd("whereami", WA.pts, "points", "wa-new")); return; }
    var p = WA_PLACES[WA.cur], done = WA.picked != null, worth = 5 - WA.shown, n = names();
    var clues = '<ol class="wa-clues">' + p.k.slice(0, done ? 4 : WA.shown).map(function(k, i){ return '<li><b>' + (i + 1) + '</b>' + esc(k) + '</li>'; }).join("") + '</ol>';
    var ctrl;
    if(done){
      var ok = WA.picked === WA.cur;
      ctrl = '<div class="gm-msg ' + (ok ? 'win">✅ ' + esc(p.a) + '! +' + worth : 'lose">❌ It was ' + esc(p.a)) + '</div><div class="tr-f">' + flag(p.c) + ' ' + esc(p.c) + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wa-next">' + (WA.asked + 1 >= WA.n ? "See results" : "Next place →") + '</button></div>';
    } else if(WA.guess){
      ctrl = '<div class="tr-opts">' + WA.opts.map(function(i){ return '<button type="button" class="tr-o" data-gact="wa-pick" data-i="' + i + '">' + esc(WA_PLACES[i].a) + '</button>'; }).join("") + '</div>';
    } else {
      ctrl = '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="wa-know">💡 I know it! (worth ' + worth + ')</button>' + (WA.shown < 4 ? '<button type="button" class="gm-btn" data-gact="wa-more">Another clue</button>' : '') + '</div>';
    }
    body('<div class="tr-prog">Place ' + (WA.asked + 1) + ' of ' + WA.n + ' · this round ' + esc(n.a) + ' ' + WA.pts.a + ' – ' + WA.pts.b + ' ' + esc(n.b) + '</div><div class="gm-turn">' + nm(WA.turn) + ', where am I?</div>' + clues + ctrl);
  }
  H.whereami = {
    start: function(){ frame("whereami", ""); waNew(); },
    act: function(a, b){
      if(a === "wa-more" && WA.shown < 4){ WA.shown++; waDraw(); }
      else if(a === "wa-know"){ WA.guess = true; waDraw(); }
      else if(a === "wa-pick" && WA.picked == null){ WA.picked = +b.getAttribute("data-i"); if(WA.picked === WA.cur) WA.pts[WA.turn] += 5 - WA.shown; waDraw(); }
      else if(a === "wa-next"){ WA.asked++; WA.turn = other(WA.turn); if(WA.asked >= WA.n){ settleRound("whereami", WA.pts); waDraw(); } else waAsk(); }
      else if(a === "wa-new") waNew();
    }
  };

  /* ------------------------------------------------------------ PRICE IS RIGHT */
  var PR_ITEMS = GD.PR_ITEMS;
  var PR = null;
  function prFmt(v, u){ var s = (Math.round(v * 100) / 100).toFixed(v % 1 ? 2 : 0); return u === "CHF" ? "CHF " + s : u + s; }
  function prNew(){ var st = ld("pr_start", "a"); sv("pr_start", other(st)); PR = {first: st, n: 5, asked: 0, pts: {a:0, b:0}}; prAsk(); }
  function prAsk(){ PR.cur = deck("pr_order", PR_ITEMS.length); PR.g = {}; PR.step = 0; PR.first = other(PR.first); prDraw(); }
  function prWho(){ return PR.step === 0 ? PR.first : other(PR.first); }
  function prDraw(){
    if(PR.asked >= PR.n){ body(roundEnd("price", PR.pts, "items", "pr-new")); return; }
    var it = PR_ITEMS[PR.cur], n = names(), head = '<div class="tr-prog">Item ' + (PR.asked + 1) + ' of ' + PR.n + ' · this round ' + esc(n.a) + ' ' + PR.pts.a + ' – ' + PR.pts.b + ' ' + esc(n.b) + '</div><div class="tr-q">' + (GD.PRICE_ICON || "💰") + ' ' + esc(it.q) + '?</div>';
    if(PR.step === 2){
      var da = Math.abs(PR.g.a - it.p), db = Math.abs(PR.g.b - it.p), w = da === db ? null : (da < db ? "a" : "b");
      body(head + '<div class="gm-msg">Typical price: ' + prFmt(it.p, it.u) + '</div>' +
        '<table class="gm-tbl pr-tbl"><tbody><tr><td>' + nm("a") + '</td><td class="num' + (w === "a" ? " lead" : "") + '">' + prFmt(PR.g.a, it.u) + '</td><td class="num">off by ' + prFmt(da, it.u) + '</td></tr><tr><td>' + nm("b") + '</td><td class="num' + (w === "b" ? " lead" : "") + '">' + prFmt(PR.g.b, it.u) + '</td><td class="num">off by ' + prFmt(db, it.u) + '</td></tr></tbody></table>' +
        '<div class="gm-msg win">' + (w ? '🎯 ' + esc(n[w]) + ' was closest!' : '🤝 Exactly as close: nobody scores.') + '</div>' + (it.f ? '<div class="tr-f">' + esc(it.f) + '</div>' : '') +
        '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pr-next">' + (PR.asked + 1 >= PR.n ? "See results" : "Next item →") + '</button></div>');
      return;
    }
    var who = prWho();
    if(PR.step === 1 && !PR.passed){ body(head + passHtml(who, esc(n[PR.first]) + "'s guess is locked in and hidden.", "pr-ok")); return; }
    body(head + '<div class="gm-turn">' + nm(who) + ', your guess in ' + esc(it.u) + '</div><input id="prIn" class="gm-in gm-secret" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 4.50">' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pr-lock">🔒 Lock it in</button></div><p class="gm-note">Your guess is hidden as you type. Closest wins the item, over or under.</p>');
    var inp = document.getElementById("prIn");
    if(inp) inp.addEventListener("keydown", function(ev){ if(ev.key === "Enter"){ ev.preventDefault(); H.price.act("pr-lock"); } });
    setTimeout(function(){ var el = document.getElementById("prIn"); if(el) try{ el.focus(); }catch(e){} }, 50);
  }
  H.price = {
    start: function(){ frame("price", ""); prNew(); },
    act: function(a){
      if(a === "pr-lock"){ var el = document.getElementById("prIn"), v = parseFloat(String(el && el.value || "").replace(",", ".").replace(/[^0-9.]/g, "")); if(!(v >= 0) || !isFinite(v)){ alert("Type a price first (numbers only)."); return; } PR.g[prWho()] = v; PR.step++; PR.passed = false; if(PR.step === 2){ var it = PR_ITEMS[PR.cur], da = Math.abs(PR.g.a - it.p), db = Math.abs(PR.g.b - it.p); if(da !== db) PR.pts[da < db ? "a" : "b"]++; } prDraw(); }
      else if(a === "pr-ok"){ PR.passed = true; prDraw(); }
      else if(a === "pr-next"){ PR.asked++; if(PR.asked >= PR.n){ settleRound("price", PR.pts); prDraw(); } else prAsk(); }
      else if(a === "pr-new") prNew();
    }
  };

  /* --------------------------------------------------------------- PHRASE DUEL */
  var PH_LANG = GD.PH_LANG;
  var PH = GD.PH;
  var PD = null, PH_SECS = 15;
  function pdNew(){ var st = ld("pd_start", "a"); sv("pd_start", other(st)); PD = {turn: st, n: 10, asked: 0, pts: {a:0, b:0}}; pdAsk(); }
  function pdAsk(){
    stopTicks();
    var i = deck("pd_order", PH.length), lg = rnd(Object.keys(PH_LANG)), dir = Math.random() < 0.6 ? "to" : "from";
    var others = shuffle(range(PH.length).filter(function(j){ return j !== i && PH[j][lg] !== PH[i][lg] && PH[j].en !== PH[i].en; })).slice(0, 3);
    PD.cur = i; PD.lg = lg; PD.dir = dir; PD.opts = shuffle([i].concat(others)); PD.picked = null;
    pdTimer();
  }
  function pdTimer(){
    stopTicks();
    PD.timer = ld("pd_timer", true); PD.end = Date.now() + PH_SECS * 1000;
    pdDraw();
    if(PD.timer) ticks.push(setInterval(function(){
      if(cur !== "phrase" || !PD || PD.picked != null){ stopTicks(); return; }
      var left = Math.max(0, PD.end - Date.now()), bar = document.getElementById("pdBar"), num = document.getElementById("pdNum");
      if(bar) bar.style.width = (left / (PH_SECS * 10)) + "%"; if(num) num.textContent = Math.ceil(left / 1000);
      if(left <= 0){ stopTicks(); PD.picked = -1; buzz(); pdDraw(); }
    }, 200));
  }
  function pdDraw(){
    if(PD.asked >= PD.n){ body(roundEnd("phrase", PD.pts, "", "pd-new")); return; }
    var p = PH[PD.cur], n = names(), done = PD.picked != null, ask = PD.dir === "to" ? p.en : p[PD.lg];
    var prompt = PD.dir === "to" ? 'How do you say <b>“' + esc(ask) + '”</b> in ' + esc(String(PH_LANG[PD.lg] || PD.lg).replace(/^[^A-Za-z]+/, "")) + '?' : 'What does <b>“' + esc(ask) + '”</b> mean?';
    var opts = PD.opts.map(function(j){ var cls = ""; if(done){ if(j === PD.cur) cls = " ok"; else if(j === PD.picked) cls = " bad"; } return '<button type="button" class="tr-o' + cls + '" data-gact="pd-pick" data-i="' + j + '"' + (done ? " disabled" : "") + '>' + esc(PD.dir === "to" ? PH[j][PD.lg] : PH[j].en) + '</button>'; }).join("");
    var res = "";
    if(done) res = '<div class="gm-msg ' + (PD.picked === PD.cur ? 'win">✅ Correct!' : 'lose">' + (PD.picked === -1 ? "⏰ Time's up!" : "❌ Not quite")) + '</div><div class="tr-f">' + esc(p.en) + ' = ' + esc(p.fr) + ' · ' + esc(p.it) + ' · ' + esc(p.de) + '</div><div class="gm-row"><button type="button" class="gm-btn pri" data-gact="pd-next">' + (PD.asked + 1 >= PD.n ? "See results" : "Next phrase →") + '</button></div>';
    body('<div class="gm-seg"><button type="button" data-gact="pd-tm" class="' + (PD.timer ? "on" : "") + '">⏱ ' + PH_SECS + 's timer ' + (PD.timer ? "on" : "off") + '</button></div>' +
      '<div class="tr-prog">Phrase ' + (PD.asked + 1) + ' of ' + PD.n + ' · this round ' + esc(n.a) + ' ' + PD.pts.a + ' – ' + PD.pts.b + ' ' + esc(n.b) + '</div><div class="gm-turn">' + nm(PD.turn) + '\'s turn · ' + PH_LANG[PD.lg] + '</div>' +
      (PD.timer && !done ? '<div class="ph-bar"><i id="pdBar" style="width:' + Math.max(0, (PD.end - Date.now()) / (PH_SECS * 10)) + '%"></i></div><div class="ph-num" id="pdNum">' + Math.ceil(Math.max(0, PD.end - Date.now()) / 1000) + '</div>' : '') +
      '<div class="tr-q">' + prompt + '</div><div class="tr-opts">' + opts + '</div>' + res);
  }
  H.phrase = {
    start: function(){ frame("phrase", ""); pdNew(); },
    act: function(a, b){
      if(a === "pd-pick" && PD.picked == null){ stopTicks(); PD.picked = +b.getAttribute("data-i"); if(PD.picked === PD.cur) PD.pts[PD.turn]++; pdDraw(); }
      else if(a === "pd-next"){ PD.asked++; PD.turn = other(PD.turn); if(PD.asked >= PD.n){ settleRound("phrase", PD.pts); pdDraw(); } else pdAsk(); }
      else if(a === "pd-new") pdNew();
      else if(a === "pd-tm"){ var on = !ld("pd_timer", true); sv("pd_timer", on); if(PD.picked == null) pdTimer(); else { PD.timer = on; pdDraw(); } }
    },
    leave: function(){ stopTicks(); }
  };

  /* ------------------------------------------------------------ SPOT IT BINGO */
  var BG_ANY = GD.BG_ANY;
  var BG_CITY = GD.BG_CITY;
  var BG_LINES = [[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[0,4,8,12],[1,5,9,13],[2,6,10,14],[3,7,11,15],[0,5,10,15],[3,6,9,12]];
  var BGV = "a";
  function bgCity(){ var c = tripCity().name; return c || "Trip"; }
  function bgState(c){ var o = ld("bingo", {}), s = (o && o[c]) || {}; return {r: s.r || 1, h: s.h || {a:{}, b:{}}, won: s.won || null}; }
  function bgSave(c, s){ var o = ld("bingo", {}); if(!o || typeof o !== "object") o = {}; o[c] = s; sv("bingo", o); }
  function bgCard(c, r, w){ var rr = seeded("bingo|" + c + "|" + r + "|" + w), loc = sShuffle(BG_CITY[c] || [], rr).slice(0, 7); return sShuffle(loc.concat(sShuffle(BG_ANY, rr).slice(0, 16 - loc.length)), rr); }
  function bgLine(h){ for(var i = 0; i < BG_LINES.length; i++){ if(BG_LINES[i].every(function(k){ return h[k]; })) return BG_LINES[i]; } return null; }
  function bgDraw(){
    var c = bgCity(), s = bgState(c), n = names(), card = bgCard(c, s.r, BGV), h = s.h[BGV] || {}, line = bgLine(h), cnt = Object.keys(h).filter(function(k){ return h[k]; }).length;
    var cells = card.map(function(t, i){ var on = !!h[i], ln = line && line.indexOf(i) >= 0; return '<button type="button" class="bg-c' + (on ? " on" : "") + (ln ? " line" : "") + '" data-gact="bg" data-i="' + i + '"' + (s.won ? " disabled" : "") + '>' + (on ? "✓ " : "") + esc(t) + '</button>'; }).join("");
    body('<div class="gm-turn">' + flag(c) + ' ' + esc(c) + ' bingo · round ' + s.r + '</div>' +
      '<div class="gm-seg">' + ["a","b"].map(function(w){ return '<button type="button" data-gact="bg-view" data-w="' + w + '" class="' + (BGV === w ? "on" : "") + '">' + esc(n[w]) + '\'s card</button>'; }).join("") + '</div>' +
      (s.won ? '<div class="gm-msg win">🎉 BINGO! ' + esc(n[s.won]) + ' wins ' + esc(c) + ' round ' + s.r + '</div>' : '<p class="gm-note">' + nm(BGV) + ' has spotted ' + cnt + ' of 16 · first full line (row, column or diagonal) wins.</p>') +
      '<div class="bg-grid">' + cells + '</div>' +
      '<div class="gm-row"><button type="button" class="gm-btn' + (s.won ? " pri" : "") + '" data-gact="bg-new">🔄 New cards</button></div>' +
      '<p class="gm-note">Each of you has your own card for the city you\'re in today. Tap a square when YOU spot it. Disputes are settled with a photo 📸. With sync on, you can each tick your card on your own phone.</p>');
  }
  H.bingo = {
    start: function(){ frame("bingo", ""); bgDraw(); },
    act: function(a, b){
      var c = bgCity(), s = bgState(c);
      if(a === "bg-view"){ BGV = b.getAttribute("data-w"); bgDraw(); }
      else if(a === "bg" && !s.won){
        var i = +b.getAttribute("data-i"), h = s.h[BGV] = s.h[BGV] || {};
        if(h[i]) delete h[i]; else h[i] = 1;
        if(bgLine(h)){ s.won = BGV; bgSave(c, s); addWin("bingo", BGV, {id: "bingo-" + c + "-" + s.r, x: c}); refreshScore(); buzz(); }
        else bgSave(c, s);
        bgDraw();
      }
      else if(a === "bg-new"){ if(s.won || confirm("Deal new cards for both of you? Today's ticks will be cleared.")){ bgSave(c, {r: s.r + 1, h: {a:{}, b:{}}, won: null}); bgDraw(); } }
    },
    sync: function(){ bgDraw(); }
  };

  /* ------------------------------------------------------------- COUPLES QUIZ */
  var CQ = GD.CQ;
  var CP = null;
  function cpNew(){ var st = ld("cq_start", "a"); sv("cq_start", other(st)); CP = {n: 6, asked: 0, subj: st, pts: {a:0, b:0}}; cpAsk(); }
  function cpAsk(){ CP.cur = deck("cq_order", CQ.length); CP.ans = null; CP.guess = null; CP.phase = "pass1"; cpDraw(); }
  function cpDraw(){
    if(CP.asked >= CP.n){ body(roundEnd("couples", CP.pts, "right guesses", "cp-new")); return; }
    var q = CQ[CP.cur], n = names(), s = CP.subj, g = other(s);
    var head = '<div class="tr-prog">Question ' + (CP.asked + 1) + ' of ' + CP.n + ' · right guesses ' + esc(n.a) + ' ' + CP.pts.a + ' – ' + CP.pts.b + ' ' + esc(n.b) + '</div>';
    var opts = function(act, mark){ return '<div class="tr-opts">' + q.o.map(function(t, i){ var cls = ""; if(mark){ if(i === CP.ans) cls = " ok"; else if(i === CP.guess) cls = " bad"; } return '<button type="button" class="tr-o' + cls + '" data-gact="' + act + '" data-i="' + i + '"' + (mark ? " disabled" : "") + '>' + esc(t) + '</button>'; }).join("") + '</div>'; };
    if(CP.phase === "pass1"){ body(head + passHtml(s, "Answer this one about yourself, in secret.", "cp-go")); return; }
    if(CP.phase === "subj"){ body(head + '<div class="gm-turn">' + nm(s) + ', about you:</div><div class="tr-q">' + esc(q.q) + '</div>' + opts("cp-ans")); return; }
    if(CP.phase === "pass2"){ body(head + passHtml(g, esc(n[s]) + " has answered. Now guess what they picked!", "cp-go")); return; }
    if(CP.phase === "guess"){ body(head + '<div class="gm-turn">' + nm(g) + ', what did ' + esc(n[s]) + ' pick?</div><div class="tr-q">' + esc(q.q) + '</div>' + opts("cp-guess")); return; }
    var ok = CP.ans === CP.guess;
    body(head + '<div class="tr-q">' + esc(q.q) + '</div>' + opts("", true) + '<div class="gm-msg ' + (ok ? 'win">💘 ' + esc(n[g]) + ' knows ' + esc(n[s]) + ' so well! +1' : 'lose">😅 ' + esc(n[s]) + ' picked something else') + '</div><p class="gm-note">Green = ' + esc(n[s]) + '\'s answer. Now explain yourselves!</p>' +
      '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="cp-next">' + (CP.asked + 1 >= CP.n ? "See results" : "Next question →") + '</button></div>');
  }
  H.couples = {
    start: function(){ frame("couples", ""); cpNew(); },
    act: function(a, b){
      if(a === "cp-go"){ CP.phase = CP.phase === "pass1" ? "subj" : "guess"; cpDraw(); }
      else if(a === "cp-ans" && CP.phase === "subj"){ CP.ans = +b.getAttribute("data-i"); CP.phase = "pass2"; cpDraw(); }
      else if(a === "cp-guess" && CP.phase === "guess"){ CP.guess = +b.getAttribute("data-i"); if(CP.guess === CP.ans) CP.pts[other(CP.subj)]++; CP.phase = "reveal"; cpDraw(); }
      else if(a === "cp-next"){ CP.asked++; CP.subj = other(CP.subj); if(CP.asked >= CP.n){ settleRound("couples", CP.pts); cpDraw(); } else cpAsk(); }
      else if(a === "cp-new") cpNew();
    }
  };

  HOW.daily = ["<b>Goal:</b> solve today's secret 5-letter trip word in fewer guesses than your partner.","You both get the <b>same word</b>, and a new one appears every midnight.","Each of you taps <b>Play</b> on your own row and plays privately (hand the phone over, or play on your own phone with sync on). 🟩 = right letter, right spot · 🟨 = in the word, wrong spot · ⬛ = not in the word.","Results stay hidden until you've both finished, then both grids are revealed.","<b>Points:</b> fewer guesses wins 1 (not solving counts as 7). A tie scores nothing."];
  HOW.whereami = ["<b>Goal:</b> name the trip place from as few clues as possible.","Clues start hard and get easier. Tap <b>Another clue</b> to reveal the next one, or <b>I know it!</b> to see 4 answers and pick one.","Guess right after 1 clue = 4 points, 2 clues = 3, 3 clues = 2, all 4 clues = 1. A wrong guess = 0.","You take turns, 6 places per round.","<b>Points:</b> more points in the round wins 1 trip point."];
  HOW.price = ["<b>Goal:</b> guess what things cost on this trip.","Each item, both of you type a price in secret (it's hidden as you type) and lock it in, then pass the phone.","The typical price is revealed: whoever is closest wins the item, over or under.","5 items per round. Prices are typical and approximate; real ones vary, so argue about it over dinner!","<b>Points:</b> more items won in the round wins 1 trip point."];
  HOW.phrase = ["<b>Goal:</b> know more " + langList(" and ") + " than your partner.","Each turn you get a phrase: pick the right translation from 4 options (sometimes English → foreign, sometimes the other way round).","With the timer on, you have " + PH_SECS + " seconds per phrase. Tap the timer button to turn it off.","You take turns, 10 phrases per round. All three translations are shown after each answer, so you learn as you go.","<b>Points:</b> more right answers in the round wins 1 trip point."];
  HOW.bingo = ["<b>Goal:</b> be the first to complete a line on your bingo card.","Each of you has your own 4×4 card of things to spot, based on the city you're in today (plus classic street sights).","When you spot something, tap it on <b>your</b> card. Switch between cards with the buttons at the top.","The first full row, column or diagonal wins. Honor system: disputes are settled with a photo.","<b>Points:</b> each bingo wins 1. Tap <b>New cards</b> for another round."];
  HOW.couples = ["<b>Goal:</b> prove you know each other best.","One of you answers a question about yourself in secret (pass the phone first).","Then the other one guesses what they picked.","Reveal: a correct guess scores 1 for the guesser. Then talk about it!","You swap roles every question, 6 questions per round.","<b>Points:</b> more right guesses in the round wins 1 trip point."];

  /* --------------------------------------------------------------- wiring */
  function onClick(e){
    var b = e.target.closest("[data-gact]"); if(!b || !root || !root.contains(b)) return;
    if(b.disabled) return;
    var a = b.getAttribute("data-gact");
    if(a === "home"){ home(); try{ window.scrollTo({top: 0}); }catch(x){} return; }
    if(a === "open"){ open(b.getAttribute("data-g")); return; }
    if(a === "pane"){ pane = b.getAttribute("data-p"); home(); return; }
    if(a === "sides-swap"){ var sw = sides(); sv("sides", {a: sw.b, b: sw.a}); home(); return; }
    if(a === "undolast"){ var lr = null; logArr().forEach(function(r){ if(r.g === cur) lr = r; }); if(lr && confirm("Undo the last result here (" + names()[lr.w] + " won, " + fmtWhen(lr.t) + ")?")){ delWin(lr.id); refreshScore(); } return; }
    if(a === "undo"){ var id = b.getAttribute("data-id"), L = getLog(), r0 = L[id]; if(r0 && confirm("Remove this result (" + names()[r0.w] + " won " + ((gById(r0.g) || {}).t || r0.g) + ")?")){ delWin(id); home(); } return; }
    if(a === "card-arm"){ var cs = cardState(); if(cs.ok && cs.behind && !(cs.cd && (cs.cd.armed || cs.cd.used))){ var cards = ld("cards", {}); cards[cs.city] = {p: cs.behind, armed: true, used: null, res: null, t: Date.now()}; sv("cards", cards); home(); } return; }
    if(a === "card-off"){ var cs2 = cardState(), cards2 = ld("cards", {}); if(cards2[cs2.city] && cards2[cs2.city].armed){ delete cards2[cs2.city]; sv("cards", cards2); } home(); return; }
    if(a === "stake-paid"){ var c = b.getAttribute("data-c"), stk = ld("stakes", {}); stk[c] = stk[c] || {}; if(stk[c].s == null) stk[c].s = stakeOf(c).s; stk[c].paid = !stk[c].paid; sv("stakes", stk); home(); return; }
    if(a === "bk-copy"){ var code = "EU26G1:" + btoa(unescape(encodeURIComponent(JSON.stringify({log: getLog(), stakes: ld("stakes", {}), cards: ld("cards", {}), names: ld("names", {})})))); var ta = document.getElementById("gmBk"); if(ta){ ta.value = code; ta.select(); } try{ navigator.clipboard.writeText(code); b.textContent = "✅ Copied"; }catch(x){ b.textContent = "Copy the code below"; } return; }
    if(a === "bk-paste"){ var ta2 = document.getElementById("gmBk"), raw = ta2 && ta2.value.trim(); if(!raw){ alert("Paste a backup code into the box first."); return; } try{ var o = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/^EU26G1:/, "").replace(/\s+/g, ""))))), L2 = getLog(), added = 0; Object.keys(o.log || {}).forEach(function(k){ if(!L2[k]){ L2[k] = o.log[k]; added++; } }); sv("log", L2); var s2 = ld("stakes", {}); Object.keys(o.stakes || {}).forEach(function(k){ if(!s2[k]) s2[k] = o.stakes[k]; }); sv("stakes", s2); var c2 = ld("cards", {}); Object.keys(o.cards || {}).forEach(function(k){ if(!c2[k]) c2[k] = o.cards[k]; }); sv("cards", c2); alert("Merged: " + added + " new result" + (added === 1 ? "" : "s") + " added."); home(); }catch(x){ alert("That doesn't look like a valid backup code."); } return; }
    if(a === "bk-clear"){ if(confirm("Clear EVERY game result, stake and Double card on this phone? This can't be undone.") && confirm("Really clear everything? (If sync is on, it clears on the other phone too.)")){ sv("log", {}); sv("cards", {}); sv("stakes", {}); home(); } return; }
    if(cur && H[cur] && H[cur].act) H[cur].act(a, b, e);
  }
  function onInput(e){
    var t = e.target; if(!t) return;
    if(t.classList && t.classList.contains("gm-stake")){ var c = t.getAttribute("data-c"), stk = ld("stakes", {}); stk[c] = stk[c] || {}; stk[c].s = t.value; sv("stakes", stk); return; }
    if(cur && H[cur] && H[cur].input && H[cur].input(e) === true) return;
    if(t.id === "gmSa" || t.id === "gmSb"){ var s0 = sides(), s1 = {a: s0.a, b: s0.b}; s1[t.id === "gmSa" ? "a" : "b"] = t.value; if(s1.a === s1.b){ s1[t.id === "gmSa" ? "b" : "a"] = s0[t.id === "gmSa" ? "a" : "b"]; } sv("sides", s1); home(); return; }
    if(t.id !== "gmNa" && t.id !== "gmNb") return;
    var n = ld("names", {}); n[t.id === "gmNa" ? "a" : "b"] = t.value.trim(); sv("names", n);
  }
  function onKey(e){
    var tg = (e.target && e.target.tagName) || ""; if(/INPUT|TEXTAREA|SELECT/.test(tg)) return;
    if(!document.querySelector('section.panel.active[data-tab="games"]')) return;
    var k = (e.key || "").toUpperCase();
    if(cur && H[cur] && H[cur].key){ H[cur].key(k, e); return; }
    if(cur === "wordle" && WD && !WD.over){ if(k === "ENTER" || k === "BACKSPACE" || (k.length === 1 && k >= "A" && k <= "Z")){ e.preventDefault(); wdKey(k); } return; }
    if(cur !== "hangman" || !HM.st || HM.st.done) return;
    if(k.length === 1 && k >= "A" && k <= "Z"){ e.preventDefault(); hmGuess(k); }
  }
  function init(){
    root = document.getElementById("gamesRoot"); if(!root || root.__gm) return;
    root.__gm = true;
    try{ migrateOld(); }catch(e){}
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    document.addEventListener("keydown", onKey);
    document.addEventListener("tab:shown", function(e){ if(e && e.detail !== "games" && cur === "headsup"){ stopTicks(); leaveCur(); if(HU && HU.phase !== "done"){ HU.phase = "setup"; } } });
    home();
  }
  window.__gamesRender = function(){ init(); if(root && !root.firstChild) home(); };
  /* Called by the phone-sync layer after it merges changes from the other phone. */
  window.__gamesSync = function(){
    if(!root || !root.firstChild) return;
    var ae = document.activeElement; if(ae && root.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
    if(!cur) home(); else { refreshScore(); try{ if(H[cur] && H[cur].sync) H[cur].sync(); }catch(e){} }
  };

  /* --------------------------------------------------------- plug-in API
     Extra game files (games-*.js) register here. See register() for the contract. */
  window.__GM = {
    register: function(meta, handler){
      if(!meta || !meta.id || gById(meta.id)) return;
      GAMES.push({id: meta.id, ic: meta.ic || "🎲", t: meta.t || meta.id, d: meta.d || "", sc: meta.sc == null ? 1 : meta.sc, g: meta.g || "l"});
      if(meta.how) HOW[meta.id] = meta.how;
      H[meta.id] = handler || {};
      if(root && !cur && root.firstChild) home();
    },
    frame: function(id, html){ frame(id, html || ""); }, body: body, refreshScore: refreshScore, home: function(){ home(); },
    win: function(g, w, opt){ var id = addWin(g, w, opt); refreshScore(); return id; },
    names: names, nm: nm, esc: esc, ld: ld, sv: sv, rnd: rnd, shuffle: shuffle, range: range, other: other, buzz: buzz,
    addTick: function(t){ ticks.push(t); }, stopTicks: stopTicks,
    current: function(){ return cur; }, city: tripCity, today: todayIso,
    passScreen: function(to, msg, act){ return '<div class="gm-pass"><div class="gm-pass-ic">📱➡️</div><div class="gm-turn">Pass the phone to ' + nm(to) + '</div>' + (msg ? '<p class="gm-note">' + msg + '</p>' : '') + '<div class="gm-row"><button type="button" class="gm-btn pri" data-gact="' + act + '">I\'m ' + esc(names()[to]) + ', show me</button></div></div>'; }
  };
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
