/* 🫶 Calm — 5-4-3-2-1 grounding for panic moments. Self-contained, offline; stores only the read-aloud on/off preference.
   NOTE: inlined into a JS template literal by build-trip.js — no backticks, dollar-brace or backslashes in this file. */
(function(){
  "use strict";
  var PHR={
    fr:{flag:"🇫🇷",name:"French",where:"France · Monaco",lang:"fr-FR",l:[
      ["Je fais une crise de panique. J’ai besoin d’un moment.","I’m having a panic attack. I need a moment."],
      ["Pouvez-vous m’aider, s’il vous plaît ?","Can you help me, please?"],
      ["Un peu d’eau, s’il vous plaît ?","Some water, please?"],
      ["Appelez le 112, s’il vous plaît.","Please call 112."]]},
    it:{flag:"🇮🇹",name:"Italian",where:"Milan · Venice · Como",lang:"it-IT",l:[
      ["Sto avendo un attacco di panico. Ho bisogno di un momento.","I’m having a panic attack. I need a moment."],
      ["Può aiutarmi, per favore?","Can you help me, please?"],
      ["Un po’ d’acqua, per favore?","Some water, please?"],
      ["Chiami il 112, per favore.","Please call 112."]]},
    de:{flag:"🇨🇭",name:"German",where:"Basel · Zurich · Lucerne · Freiburg",lang:"de-DE",l:[
      ["Ich habe eine Panikattacke. Ich brauche einen Moment.","I’m having a panic attack. I need a moment."],
      ["Können Sie mir bitte helfen?","Can you help me, please?"],
      ["Etwas Wasser, bitte?","Some water, please?"],
      ["Bitte rufen Sie die 112 an.","Please call 112."]]},
    es:{flag:"🇪🇸",name:"Spanish",where:"",lang:"es-ES",l:[
      ["Estoy teniendo un ataque de pánico. Necesito un momento.","I’m having a panic attack. I need a moment."],
      ["¿Puede ayudarme, por favor?","Can you help me, please?"],
      ["¿Un poco de agua, por favor?","Some water, please?"],
      ["Llame al 112, por favor.","Please call 112."]]},
    pt:{flag:"🇵🇹",name:"Portuguese",where:"",lang:"pt-PT",l:[
      ["Estou a ter um ataque de pânico. Preciso de um momento.","I’m having a panic attack. I need a moment."],
      ["Pode ajudar-me, por favor?","Can you help me, please?"],
      ["Um pouco de água, por favor?","Some water, please?"],
      ["Ligue para o 112, por favor.","Please call 112."]]},
    nl:{flag:"🇳🇱",name:"Dutch",where:"",lang:"nl-NL",l:[
      ["Ik heb een paniekaanval. Ik heb even een moment nodig.","I’m having a panic attack. I need a moment."],
      ["Kunt u mij alstublieft helpen?","Can you help me, please?"],
      ["Een beetje water, alstublieft?","Some water, please?"],
      ["Bel alstublieft 112.","Please call 112."]]},
    ja:{flag:"🇯🇵",name:"Japanese",where:"",lang:"ja-JP",l:[
      ["パニック発作が起きています。少し時間をください。","I’m having a panic attack. I need a moment."],
      ["助けていただけますか？","Can you help me, please?"],
      ["お水を少しいただけますか？","Some water, please?"],
      ["112に電話してください。","Please call 112."]]}
  };
  /* v2: emergency number, partner name and languages come from trip.config.json */
  var CC=(typeof CFG!=="undefined"&&CFG)||{}, SOS=(CC.emergency&&CC.emergency.number)?CC.emergency:{number:"112",where:""};
  var PPLS=CC.people||CC.travelers||[], PARTNER=PPLS.length===2?PPLS[1].name:"";
  var ORDER=["fr","it","de","es","pt","nl","ja"];
  Object.keys(PHR).forEach(function(k){ PHR[k].l=PHR[k].l.map(function(p){ return [p[0].split("112").join(SOS.number),p[1].split("112").join(SOS.number)]; }); });
  var CL=CC.cityLang||{}, USED=[];
  Object.keys(CL).forEach(function(city){ var g=CL[city]==="ch"?"de":CL[city]; if(PHR[g]&&USED.indexOf(g)<0) USED.push(g); });
  USED.sort(function(a,b){ return ORDER.indexOf(a)-ORDER.indexOf(b); });
  USED.forEach(function(g){ if(!PHR[g].where) PHR[g].where=Object.keys(CL).filter(function(c){ return (CL[c]==="ch"?"de":CL[c])===g; }).slice(0,4).join(" · "); });
  if(CC.calm){ Object.keys(CC.calm).forEach(function(g){ if(PHR[g]) Object.keys(CC.calm[g]).forEach(function(f){ PHR[g][f]=CC.calm[g][f]; }); }); }
  var SENSES=[
    {n:5,e:"👀",verb:"SEE",ask:"Name 5 things you can see.",partner:"Ask gently: “What’s one thing you can see? …and another?”",
      ideas:["the colour of the sky","a sign in another language","someone’s shoes","a window or a door","a light","the pattern on the floor","a tram, train or car","something red","your own hands"]},
    {n:4,e:"✋",verb:"TOUCH",ask:"Notice 4 things you can feel.",partner:"Ask: “What can you feel right now? Your feet? The seat?”",
      ideas:["your feet pressing into the floor","the seat under you","the strap of your bag","fabric of your sleeve","a cool railing or table","your phone in your hand","air on your face"].concat(PARTNER?[PARTNER+"’s hand"]:[])},
    {n:3,e:"👂",verb:"HEAR",ask:"Listen for 3 sounds.",partner:"Ask: “What can you hear, near or far?”",
      ideas:["voices nearby","footsteps","a train announcement","traffic or a scooter","wind","your own breathing","music from a café","a door closing"]},
    {n:2,e:"👃",verb:"SMELL",ask:"Find 2 things you can smell.",partner:"Ask: “Can you smell anything? Coffee? Bread? Fresh air?”",
      ideas:["coffee","bread or pastry","rain or fresh air","your sleeve or soap","the street","perfume","food from a restaurant"]},
    {n:1,e:"👅",verb:"TASTE",ask:"Notice 1 thing you can taste.",partner:"Ask: “What can you taste? Want a sip of water or a mint?”",
      ideas:["a sip of water","gum or a mint","the last thing you ate","just the inside of your mouth"]}
  ];
  var BREATH=[["Breathe in",4,1],["Hold",4,1],["Breathe out slowly",6,0.55]];
  var ov=null, st={screen:"start",step:0,taps:0}, timers=[], wake=null, lastFocus=null;

  function q(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]||c; }); }
  function clearT(){ timers.forEach(function(t){ clearTimeout(t); }); timers=[]; }
  function later(fn,ms){ timers.push(setTimeout(fn,ms)); }
  function buzz(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms); }catch(e){} }
  function reduced(){ try{ return window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } }
  function pick(arr,k){ var a=arr.slice(), out=[]; while(a.length&&out.length<k){ out.push(a.splice(Math.floor(Math.random()*a.length),1)[0]); } return out; }
  function voiceOn(){ try{ return localStorage.getItem("__SP__calm_voice")==="1"; }catch(e){ return false; } }
  function say(text,lang){ try{ if(!window.speechSynthesis) return; window.speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(text); u.lang=lang||"en-US"; u.rate=lang?0.9:0.85; window.speechSynthesis.speak(u); }catch(e){} }
  function guide(text){ if(voiceOn()) say(text); }
  function hush(){ try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){} }
  function autoLang(){
    try{
      var d=new Date(), iso=d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);
      var days=(typeof DATA!=="undefined"&&DATA&&DATA.days)||[], day=null;
      for(var i=0;i<days.length;i++){ if(days[i].date===iso){ day=days[i]; break; } }
      var c=day?String((day.cities&&day.cities[day.cities.length-1])||day.city||""):"";
      var hit=Object.keys(CL).filter(function(k){ return c.indexOf(k)>=0; })[0];
      if(hit){ var g=CL[hit]==="ch"?"de":CL[hit]; if(USED.indexOf(g)>=0) return g; }
    }catch(e){}
    return USED[0]||"";
  }
  function helpBtn(){ return USED.length?'<button type="button" class="cm-btn" data-cm="phrases">🗣 Tell someone nearby ('+USED.map(function(g){ return g.toUpperCase(); }).join(" · ")+')</button>':""; }

  function contact(){
    var pv={}; try{ pv=JSON.parse(localStorage.getItem("__SP__private")||"{}"); }catch(e){}
    var v=String(pv.ec||"").trim(); if(!v) return null;
    var m=v.match(/[+0-9][0-9 ().-]{6,}/); if(!m) return null;
    var tel=m[0].replace(/[^+0-9]/g,""); var name=v.replace(m[0],"").replace(/[,;:()-]+/g," ").replace(/ +/g," ").trim();
    return {tel:tel,name:name||"Emergency contact"};
  }
  function foot(){
    var c=contact();
    return '<div class="cm-foot"><span>Chest pain, fainting or feel unsafe?</span><a class="sos" href="tel:'+esc(SOS.number)+'">📞 '+esc(SOS.number)+' Emergency'+(SOS.where?' ('+esc(String(SOS.where).replace(/^anywhere in /i,""))+')':"")+'</a>'+
      (c?'<a href="tel:'+esc(c.tel)+'">📞 '+esc(c.name)+'</a>':'')+'</div>';
  }
  function shell(inner){
    return '<div class="cm-top"><span class="cm-brand">🫶 Calm · grounding</span><button type="button" class="cm-x" data-cm="close">I’m okay ✕</button></div>'+
      '<div class="cm-body">'+inner+'</div>'+foot();
  }

  function render(){
    if(!ov) return; clearT();
    var s=st.screen, h="";
    if(s==="start"){
      h='<div class="cm-big">🫶</div><h2 class="cm-h">You’re safe. This will pass.</h2>'+
        '<p class="cm-p">Panic feels awful, but it can’t hurt you. It peaks and fades, usually within a few minutes. Let’s slow things down, one sense at a time.</p>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="breathe">💨 Breathe with me first</button><button type="button" class="cm-btn" data-cm="senses">👀 Go straight to 5-4-3-2-1</button>'+helpBtn()+'</div>'+
        '<button type="button" class="cm-voice'+(voiceOn()?' on':'')+'" data-cm="voice" aria-pressed="'+(voiceOn()?'true':'false')+'">🔊 Read the steps aloud: <b>'+(voiceOn()?'On':'Off')+'</b></button>'+
        '<p class="cm-partner">'+(PARTNER?esc(PARTNER)+" guiding?":"Someone with you?")+' Read the grey italic lines out loud.</p>';
    } else if(s==="breathe"){
      h='<h2 class="cm-h">Breathe with the circle</h2><p class="cm-p">In through your nose… a long, slow breath out through your mouth. The long exhale is what calms your body.</p>'+
        '<div class="cm-orbWrap"><div class="cm-orb" id="cmOrb"></div><div class="cm-orbTxt"><span class="w" id="cmW">Ready</span><span class="n" id="cmN"></span></div></div>'+
        '<div class="cm-cyc" id="cmCyc"></div>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="senses">Next: 5 senses →</button></div>'+
        '<p class="cm-partner">Breathe along out loud with them: “in… 2… 3… 4… hold… and out… slowly…”</p>';
    } else if(s==="sense"){
      var S=SENSES[st.step], dots="";
      for(var i=0;i<S.n;i++){ dots+='<button type="button" class="cm-dot'+(i<st.taps?' on':'')+'" data-dot="'+i+'" aria-label="'+(i+1)+'">'+(i<st.taps?'✓':'')+'</button>'; }
      var prog=SENSES.map(function(x,j){ return '<i class="'+(j<=st.step?'on':'')+'"></i>'; }).join("");
      h='<div class="cm-prog">'+prog+'</div><div class="cm-num">'+S.n+' · '+S.verb+'</div><div class="cm-big">'+S.e+'</div>'+
        '<h2 class="cm-h">'+esc(S.ask)+'</h2><p class="cm-p">Say each one out loud or in your head, then tap a circle.</p>'+
        '<div class="cm-dots">'+dots+'</div>'+
        '<div class="cm-hint">Ideas: <b>'+pick(S.ideas,3).map(esc).join("</b> · <b>")+'</b></div>'+
        '<p class="cm-partner">'+esc(S.partner)+'</p>'+
        '<div class="cm-row"><button type="button" class="cm-btn" data-cm="back">← Back</button><button type="button" class="cm-btn" data-cm="next">'+(st.step<SENSES.length-1?'Next →':'Finish →')+'</button></div>';
    } else if(s==="done"){
      h='<div class="cm-big">🌿</div><h2 class="cm-h">You did it.</h2><p class="cm-p">Take one more slow breath and notice your body now. Shoulders down, jaw soft, feet on the ground.</p>'+
        '<p class="cm-p"><b>How are you feeling?</b></p>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="better">😌 Better</button><button type="button" class="cm-btn" data-cm="still">😟 Still anxious</button></div>';
    } else if(s==="better"){
      h='<div class="cm-big">💛</div><h2 class="cm-h">Proud of you.</h2><p class="cm-p">Sip some water, sit for a minute, and carry on when you’re ready. There’s no rush. The trip will wait.</p>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="close">Back to the trip</button></div>';
    } else if(s==="still"){
      h='<div class="cm-big">🤍</div><h2 class="cm-h">That’s okay. It takes a few rounds sometimes.</h2>'+
        '<p class="cm-p">A few more things that help quickly:</p>'+
        '<ul class="cm-tips"><li><b>Cold:</b> splash cold water on your face or hold something cold (a drink, a railing) against your wrists.</li>'+
        '<li><b>Press:</b> push your feet hard into the floor for 5 seconds, then let go. Repeat 3 times.</li>'+
        '<li><b>Sit or lean:</b> find a bench or a wall, and step out of the crowd if you can.</li>'+
        '<li><b>Long exhale:</b> breathe out like you’re cooling soup, longer than you breathe in.</li>'+
        '<li><b>Remind yourself:</b> “This is panic. It’s uncomfortable, not dangerous. It will pass.”</li></ul>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="breathe">💨 Breathe again</button><button type="button" class="cm-btn" data-cm="senses">🔁 Do 5-4-3-2-1 again</button>'+helpBtn()+'</div>';
    } else if(s==="phrases"){
      var P=PHR[st.lang]||PHR[USED[0]]||PHR.fr;
      h='<h2 class="cm-h">Tell someone nearby</h2><p class="cm-p">Show them this screen, or tap a line to play it out loud.</p>'+
        '<div class="cm-langs">'+USED.map(function(k){ return '<button type="button" class="cm-lang'+(k===st.lang?' on':'')+'" data-lang="'+k+'">'+PHR[k].flag+' '+PHR[k].name+'</button>'; }).join("")+'</div>'+
        '<div class="cm-where">'+esc(P.where)+'</div>'+
        '<div class="cm-phr">'+P.l.map(function(p,i){ return '<button type="button" class="cm-ph" data-say="'+i+'"><span class="o">'+esc(p[0])+'</span><span class="e">'+esc(p[1])+' · 🔊</span></button>'; }).join("")+'</div>'+
        '<div class="cm-btns"><button type="button" class="cm-btn pri" data-cm="breathe">💨 Breathe with me</button><button type="button" class="cm-btn" data-cm="backphr">← Back</button></div>';
    }
    ov.innerHTML=shell(h);
    ov.scrollTop=0;
    if(s==="breathe") runBreath();
    else if(s==="sense") guide(SENSES[st.step].ask+" Take your time.");
    else if(s==="start") guide("You’re safe. This will pass.");
    else if(s==="done") guide("You did it. Take one more slow breath. How are you feeling?");
    else if(s==="better") guide("Proud of you. Sip some water and rest for a minute.");
    else if(s==="still") guide("That’s okay. Let’s keep going together.");
    else hush();
    var f=ov.querySelector(".cm-btn.pri,.cm-dot,.cm-btn"); if(f){ try{ f.focus({preventScroll:true}); }catch(e){} }
  }

  function runBreath(){
    var orb=q("cmOrb"), w=q("cmW"), n=q("cmN"), cyc=q("cmCyc"); if(!orb) return;
    var rm=reduced(), round=0, phase=0;
    function doPhase(){
      if(st.screen!=="breathe"||!q("cmOrb")) return;
      var P=BREATH[phase], secs=P[1];
      if(phase===0){ round++; if(cyc) cyc.textContent="Breath "+round+(round>=4?" · keep going, or tap Next when ready":""); }
      w.textContent=P[0]; buzz(phase===1?0:25); if(phase!==1||round<=2) guide(P[0]);
      if(!rm){ orb.style.transitionDuration=(phase===1?0.2:secs)+"s"; orb.style.transform="scale("+P[2]+")"; }
      var left=secs; n.textContent=left;
      (function tick(){ later(function(){ left--; if(left>0){ n.textContent=left; tick(); } else { phase=(phase+1)%BREATH.length; doPhase(); } },1000); })();
    }
    later(doPhase,400);
  }

  function tapDot(i){
    var S=SENSES[st.step]; if(!S) return;
    st.taps=(i<st.taps)?i:i+1; buzz(15);
    var dots=ov.querySelectorAll(".cm-dot");
    for(var k=0;k<dots.length;k++){ var on=k<st.taps; dots[k].classList.toggle("on",on); dots[k].textContent=on?"✓":""; }
    if(st.taps>=S.n){ later(next,750); }
  }
  function next(){ if(st.screen!=="sense") return; if(st.step<SENSES.length-1){ st.step++; st.taps=0; render(); } else { st.screen="done"; render(); } }
  function back(){ if(st.step>0){ st.step--; st.taps=0; render(); } else { st.screen="start"; render(); } }

  function lockWake(){ try{ if(navigator.wakeLock&&navigator.wakeLock.request){ navigator.wakeLock.request("screen").then(function(l){ wake=l; }).catch(function(){}); } }catch(e){} }
  function open(){
    if(!ov){
      ov=document.createElement("div"); ov.id="calmOv"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label","Calm: grounding exercise"); ov.hidden=true;
      document.body.appendChild(ov);
      ov.addEventListener("click",function(e){
        var d=e.target.closest("[data-dot]"); if(d){ tapDot(parseInt(d.getAttribute("data-dot"),10)); return; }
        var lg=e.target.closest("[data-lang]"); if(lg){ st.lang=lg.getAttribute("data-lang"); render(); return; }
        var sy=e.target.closest("[data-say]"); if(sy){ var PP=PHR[st.lang]||PHR[USED[0]]||PHR.fr, ln=PP.l[parseInt(sy.getAttribute("data-say"),10)]; if(ln) say(ln[0],PP.lang); return; }
        var b=e.target.closest("[data-cm]"); if(!b) return; var a=b.getAttribute("data-cm");
        if(a==="close") close();
        else if(a==="voice"){ try{ localStorage.setItem("__SP__calm_voice",voiceOn()?"0":"1"); }catch(x){} if(!voiceOn()) hush(); render(); }
        else if(a==="phrases"){ st.prev=st.screen; st.lang=st.lang||autoLang(); st.screen="phrases"; render(); }
        else if(a==="backphr"){ st.screen=st.prev&&st.prev!=="phrases"?st.prev:"start"; render(); }
        else if(a==="breathe"){ st.screen="breathe"; render(); }
        else if(a==="senses"){ st.screen="sense"; st.step=0; st.taps=0; render(); }
        else if(a==="next") next();
        else if(a==="back") back();
        else if(a==="better"||a==="still"){ st.screen=a; render(); }
      });
    }
    lastFocus=document.activeElement;
    st={screen:"start",step:0,taps:0}; ov.hidden=false; document.body.classList.add("calm-open"); render(); lockWake();
  }
  function close(){
    clearT(); hush(); if(ov) ov.hidden=true; document.body.classList.remove("calm-open");
    try{ if(wake){ wake.release(); wake=null; } }catch(e){}
    if(location.hash==="#calm"&&history.replaceState) history.replaceState(null,"",location.pathname+location.search);
    try{ if(lastFocus&&lastFocus.focus) lastFocus.focus(); }catch(e){}
  }
  window.__calmOpen=open; window.__calmClose=close;

  document.addEventListener("keydown",function(e){ if(ov&&!ov.hidden&&e.key==="Escape"){ e.stopPropagation(); close(); } },true);
  document.addEventListener("click",function(e){ var t=e.target.closest&&e.target.closest("[data-calm]"); if(t){ e.preventDefault(); open(); } });
  document.addEventListener("visibilitychange",function(){ if(!document.hidden&&ov&&!ov.hidden) lockWake(); });

  function addEntryPoints(){
    var ht=q("hdrTools");
    if(ht&&!q("htCalm")){ var b=document.createElement("button"); b.type="button"; b.className="ht-btn ht-calm"; b.id="htCalm"; b.setAttribute("data-calm",""); b.title="Feeling panicky? 5-4-3-2-1 grounding"; b.innerHTML='🫶 <span class="t">Calm</span>'; ht.insertBefore(b,ht.firstChild); }
    var hr=q("helpRoot");
    if(hr&&!hr.querySelector(".hp-calm")){ var c=document.createElement("div"); c.className="hp-calm"; c.innerHTML='<div class="t"><b>🫶 Panic or anxiety?</b><small>A 2-minute guided 5-4-3-2-1 grounding exercise with breathing. Works offline.</small></div><button type="button" data-calm>Start now</button>'; hr.insertBefore(c,hr.firstChild); }
  }
  function boot(){
    addEntryPoints();
    var hr=q("helpRoot"); if(hr&&window.MutationObserver){ new MutationObserver(function(){ if(!hr.querySelector(".hp-calm")) addEntryPoints(); }).observe(hr,{childList:true}); }
    if(!q("htCalm")) setTimeout(addEntryPoints,600);
    if(location.hash==="#calm") open();
  }
  if(window.__booted) setTimeout(boot,0); else document.addEventListener("app:booted",function(){ setTimeout(boot,0); });
})();
