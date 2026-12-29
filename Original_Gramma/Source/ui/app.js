"use strict";
const $ = (s, parent = document) => parent.querySelector(s);
const $$ = (s, parent = document) => Array.from(parent.querySelectorAll(s));
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const icon = (key, size=19) => `<svg width="${size}" height="${size}" aria-hidden="true" class="icon"><use href="#${key}"/></svg>`;
const button = (action, text, cls="", other="") => `<button type="button" class="${cls}" data-do="${action}" ${other}>${text}</button>`;
const unique = values => [...new Set(values)];
const count = (n, term) => `${n.toLocaleString("en")} ${term}${n===1?"":"s"}`;
const cap = s => s[0].toUpperCase()+s.slice(1);
const main = $("main"), dialog = $("dialog");
const modes = {vocab:"Vocabulary", verbs:"Verbs", nouns:"Nouns"};
const directions = {vocab:["Greek → English","English → Greek","Mixed"],verbs:["Parse","Conjugate","Mixed"],nouns:["Parse","Decline","Mixed"]};
const fields = {verbs:["lemma","mood","tense","voice","person","gender","number"],nouns:["lemma","group","gender","case","number"]};
const labels = {group:"Word type",lemma:"Dictionary form",person:"Person"};
const fieldName = key => labels[key] || cap(key);
const available = {};
for(const [mode,keys] of Object.entries(fields)) {
  available[mode] = {};
  for(const key of keys) available[mode][key] = unique(DB[mode].map(r=>r[key]).filter(Boolean));
}
available.verbs.tense = ["Present","Future","Imperfect","First Aorist","Second Aorist","First Perfect","Second Perfect","First Pluperfect","Second Pluperfect","Future Perfect"];
for(const book of DB.books) {
  book.chapters = unique(book.entries.map(e=>e.chapter)).sort((a,b)=>a-b);
  book.entries.forEach((r,i)=>r.id=book.id+"-"+i);
  book.entries.sort((a,b)=>a.chapter-b.chapter);
}
function profile(name,legacy=false) {
  const pick=(mode,ids)=>ids.map(id=>DB[mode].find(r=>r.id.startsWith(id)).lemma);
  return {name, tally:{}, log:[], settings:{
    mode:"vocab", book:legacy?"alpha":"athenaze", from:legacy?3:1, to:legacy?5:1,
    direction:legacy?2:0, length:legacy?100:10, strict:"relaxed", active:legacy?25:50,
    all:legacy, syntax:legacy, complete:legacy, reinforcement:5, review:25,
    verbs:{lemma:pick("verbs",legacy?["01","03"]:["01"]),mood:legacy?["Indicative","Infinitive"]:["Indicative"],
      voice:["Active"],tense:["Present"],number:["Singular","Plural"], third:false},
    nouns:{lemma:pick("nouns",legacy?["18","28","35"]:["01","18","42"]),case:available.nouns.case.slice(0,4),
      group:available.nouns.group.slice(),gender:available.nouns.gender.slice(),number:["Singular","Plural"]}
  }};
}
const storageKey="gramma.study.v1";
const native = !!window.webkit?.messageHandlers?.store;
function warn(message){ $("#warning").textContent=message; $("#warning").hidden=false; }
let state;
try {
  let saved=native ? window.nativeState : localStorage.getItem(storageKey);
  if(saved) state=JSON.parse(saved);
} catch { warn("Saved progress could not be loaded. Check storage access before studying."); }
state ??= {current:0,people:[profile("Emil"),profile("Greg",true)],zoom:0};
function save(){
  try {
    let data=JSON.stringify(state);
    if(native) window.webkit.messageHandlers.store.postMessage(data);
    else localStorage.setItem(storageKey,data);
  } catch { warn("Couldn’t save progress on this device. Keep this window open while studying."); }
}
function resizeText(delta) {
  state.zoom = delta ? Math.min(5,Math.max(-2,state.zoom+delta)) : 0;
  document.documentElement.style.fontSize=(16+state.zoom)+"px";
  save();
}
function person(){return state.people[state.current];}
function bookOf(s){return DB.books.find(b=>b.id===s.book);}
function options(list, selected){
  return list.map(o=>{
    const [key,title] = Array.isArray(o)?o:[o,o];
    return `<option value="${esc(key)}" ${String(key)===String(selected)?"selected":""}>${esc(title)}</option>`;
  }).join("");
}
function select(key,choices,current,extra=""){
  return `<span class="select"><select id="${key}" ${extra}>${options(choices,current)}</select>${icon("down",16)}</span>`;
}
const toggle=(name,checked,title,sub="")=>`<label class="option"><input type="checkbox" name="${name}" ${checked?"checked":""}><span>${title}${sub?`<small>${sub}</small>`:""}</span></label>`;
function segmented(key, values, current) {
  return `<div class="segmented ${key}">${values.map(([id,title])=>button("set",title,"",`data-key="${key}" data-val="${id}" aria-pressed="${current===id}"`)).join("")}</div>`;
}
function filtered(s) {
  if(s.mode==="vocab"){
    const latest = new Map();
    for(const r of bookOf(s).entries) if(r.chapter>=s.from && r.chapter<=s.to) {
      const previous=latest.get(r.greek);
      if(!previous || previous.chapter < r.chapter) latest.set(r.greek,r);
      else if(previous.chapter===r.chapter){
        const merged={...previous,meanings:previous.meanings.slice(),
          grammar:previous.meanings.map((_,i)=>previous.grammar?.[i]||"")};
        for(const [i,meaning] of r.meanings.entries()){
          if(merged.meanings.some((_,j)=>formatMeaning(merged,j)===formatMeaning(r,i))) continue;
          merged.meanings.push(meaning);
          merged.grammar.push(r.grammar?.[i]||"");
        }
        if(!merged.grammar.some(Boolean))delete merged.grammar;
        latest.set(r.greek,merged);
      }
    }
    return [...latest.values()];
  }
  const f=s[s.mode], keys=Object.keys(f).filter(k=>k!=="third");
  return DB[s.mode].filter(r=> keys.every(k=>!r[k] || f[k].includes(r[k])) &&
    (f.third || r.mood!=="Imperative" || r.person!=="Third"));
}
const rangeTitle=s=>s.from===s.to?`Chapter ${s.from}`:`Chapters ${s.from}–${s.to}`;
const sourceTitle=s=>s.mode==="vocab"?bookOf(s).title:modes[s.mode];
const listSize=(s,n)=>count(n,s.mode==="vocab"?"word":"form");
const scopeTitle=s=>s.mode==="vocab"?rangeTitle(s):count(s[s.mode].lemma.length,"dictionary form");
function header(page){
  const drilling=page==="drill";
  $("header").innerHTML=`<div class="bar">
    <div class="brand">${icon("column",35)}Gramma</div>
    ${drilling?'<div></div>':`<nav>${[["setup","Practice"],["list","Study list"],["history","Progress"]].map(([id,label])=>button(id,label,"",page===id?'aria-current="page"':"")).join("")}</nav>`}
    <div class="tools">${button("keys",icon("keys",22),"quiet",'aria-label="Greek keyboard" title="Greek keyboard"')}
    ${button("help",icon("help",21),"quiet",'aria-label="Help" title="Help"')}
    ${drilling?button("pause","Pause drill","outline"):
       button("profiles",`<span class="avatar">${esc(person().name[0].toUpperCase())}</span><span class="name">${esc(person().name)}</span> ${icon("down",15)}`,"profile")}</div></div>`;
}
let page="setup";
function render(next, reset=true){
  page=next;
  header(page);
  if(reset) window.scrollTo(0,0);
  ({setup,list,history:historyPage,drill,summary})[page]();
}
function setup(){
  const p=person(), s=p.settings, m=s.mode, b=bookOf(s), n=filtered(s).length;
  const vocab=m==="vocab", modeFields=m==="verbs"?["tense","voice","mood"]:["case","number"];
  const chapters=b.chapters;
  const slot = p.session;
  main.innerHTML=`<section class="setup wrap">
  <div class="configure">
  <h1>Set up a drill</h1>
  ${segmented("mode",Object.entries(modes).map(([id,title])=>[id,icon(id)+title]),m)}
  ${vocab?`<div class="bookrow row">
    <label>Textbook${select("book",DB.books.map(b=>[b.id,b.title]),s.book)}</label>
    <label>From chapter${select("from",chapters,s.from)}</label>
    <label>To chapter${select("to",chapters,s.to)}</label>
    </div>`:`<div class="row"><div class="label">${m==="verbs"?"Verbs and forms":"Nouns, pronouns and adjectives"}</div>
    ${button("filters",`<span><b class="greek">${esc(s[m].lemma.slice(0,3).join(", "))}${s[m].lemma.length>3?` +${s[m].lemma.length-3}`:""}</b>
    <small>${modeFields.map(k=>s[m][k].length===available[m][k].length?`All ${k}s`:s[m][k].join(", ")).join(" · ")}</small></span>${icon("tune")}`,"filter-button")}</div>`}
  <div class="row"><div class="label">${vocab?"Translation direction":"Exercise"}</div>
    ${segmented("direction",directions[m].map((d,i)=>[i,d]),s.direction)}
  </div>
  <div class="row"><div class="label">Questions per drill</div>
    <div class="length-row">${segmented("length",[10,20,50,100].map(i=>[i,String(i)]),s.length)}
      <input id="length" type="number" title="Choose 1 to 500 questions" aria-label="Custom number of questions, 1 to 500" min="1" max="500" step="1" placeholder="Custom" value="${[10,20,50,100].includes(s.length)?"":s.length}"></div>
  </div>
  <div class="under">${button("settings",icon("tune",17)+"Drill options","link")}
    <small>${s.strict==="strict"?"All marks required":s.strict==="breathings"?"Accents optional":"Accents and breathings optional"}</small>
  </div>
  </div>
  <aside class="preview"><div class="scene">${$("#art").innerHTML}</div>
    <div class="details"><div class="eyebrow">Your session</div>
    <h2>${esc(sourceTitle(s))}</h2>
    <p>${scopeTitle(s)} <span class="dot">·</span> ${listSize(s,n)}</p>
    ${n?`<div class="meta">${icon(m,17)}<span>${count(s.length,"question")} · ${directions[m][s.direction]}${s.direction===2?` (${s.active}% typing Greek)`:""}</span></div>`:'<p class="error">Choose different forms to start a drill.</p>'}
    ${button("start","Start drill "+icon("arrow"),"primary wide",n?"":"disabled")}
    ${button("list",icon("list",17)+"Preview study list","link wide",n?"":"disabled")}</div>
  </aside></section>
  ${slot?`<div class="wrap resume"><div><strong>${esc(sourceTitle(slot.cfg))}</strong> · ${slot.items.length} of ${slot.queue.length} answered</div>
    ${button("resume",slot.items.length===slot.queue.length?"See results":"Resume drill "+icon("arrow",16),"link")}</div>`:""}`;
}
function setting(key,value){
  const s=person().settings;
  if(key==="book"){ s.book=value; s.from=s.to=bookOf(s).chapters[0]; }
  else if(key==="from"){s.from=+value; s.to=Math.max(s.to,s.from);}
  else if(key==="to"){s.to=+value; s.from=Math.min(s.to,s.from);}
  else s[key]=key==="mode"?value:+value;
  save(); render("setup",false);
}
function modal(title,body,foot=""){
  dialog.innerHTML=`<div class="modal-head"><h2 id="dialog-title">${title}</h2>${button("close",icon("close",20),"quiet",'aria-label="Close"')}</div><div class="inner">${body}</div>${foot?`<div class="modal-foot">${foot}</div>`:""}`;
  if (!dialog.open) dialog.showModal();
  $(".inner",dialog).scrollTop=0;
}
function settings(){
  const s=person().settings, vocab=s.mode==="vocab";
  modal("Drill options",`<div class="stack">
    <label>Greek spelling${select("strict",[["relaxed","Ignore accents and breathings"],["breathings","Require breathings, ignore accents"],["strict","Require all marks"]],s.strict)}</label>
    <label>Share of Greek typing in mixed drills${select("active",[10,25,40,50,60,75,90].map(i=>[i,i+"%"]),s.active)}</label>
    ${toggle("all",s.all,vocab?"Ask for all English meanings":"Ask for every possible parsing",vocab?"Separate meanings with semicolons.":"Identify each reading that matches your filters.")}
    ${vocab?`${toggle("syntax",s.syntax,"Check grammatical complements","Include the case, mood or construction if the entry specifies one.")}
    ${toggle("complete",s.complete,"Require the full Greek entry","Include articles, additional forms and endings.")}
    <div class="twocol"><label>Learn after${select("reinforcement",[1,2,3,4,5,7,10].map(i=>[i,count(i,"correct answer")]),s.reinforcement)}</label>
    <label>Review learned words${select("review",[0,10,25,50,75,100].map(i=>[i,i+"%"]),s.review)}</label></div>`:""}
    </div>`,button("close","Cancel","quiet")+button("apply-options","Save options","primary"));
}
function applyOptions(){
  const s=person().settings;
  for(const input of $$("input, select",dialog)){
    if(input.type==="checkbox") s[input.name]=input.checked;
    else s[input.id]=input.id==="strict"?input.value:+input.value;
  }
  save(); dialog.close(); setup();
}
function filters(){
  const s=person().settings, m=s.mode, f=s[m];
  const groups=Object.keys(f).filter(k=>k!=="third");
  modal(m==="verbs"?"Choose verb forms":"Choose noun forms",`<div class="stack filters">
    ${groups.map(k=>`<fieldset data-group="${k}"><legend>${fieldName(k)}</legend>
      <div class="batch">${button("all","All","link")}${button("none","None","link")}</div>
      <div class="checks ${k==="lemma"?"lemmas":""}">
        ${available[m][k].map((v,i)=>`<label><input name="${k}" value="${i}" type="checkbox" ${f[k].includes(v)?"checked":""}>${esc(v)}</label>`).join("")}
      </div></fieldset>`).join("")}
    ${m==="verbs"?toggle("third",f.third,"Include third-person imperatives"):""}
    </div>`,`<span class="grow" id="filter-count" role="status"></span>`+button("close","Cancel","quiet")+button("apply-filters","Apply","primary"));
  filterCount();
}
function readFilters(){
  const m=person().settings.mode, f={};
  for (const el of $$("fieldset",dialog)){
    const k=el.dataset.group;
    f[k]=$$("input:checked",el).map(i=>available[m][k][+i.value]);
  }
  if(m==="verbs") f.third=$('[name="third"]',dialog).checked;
  return f;
}
function filterCount(){
  const s=person().settings;
  const f=readFilters();
  const n=filtered({...s,[s.mode]:f}).length;
  $("#filter-count").textContent=count(n,"matching form");
  $('[data-do="apply-filters"]').disabled=!n || !f.number.length;
}

function formatMeaning(r,i){
  return r.meanings[i]+(r.grammar?.[i]?" + "+r.grammar[i].toLowerCase():"");
}
const gloss=r=>r.meanings.map((_,i)=>formatMeaning(r,i)).join(" · ");
const features=(m,r)=>fields[m].slice(1).map(k=>r[k]?(k==="person"?r[k]+" person":r[k]):"").filter(Boolean).join(" · ");
const formOptions=r=>unique([r.form,...r.alternatives]);
const reading=(m,r)=>r.lemma+" — "+features(m,r);
const strictness=s=>s.strict==="strict"?true:s.strict==="breathings"?"breathings":false;
const english=str=>str.toLowerCase().replace(/['’]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
function englishSenses(r,s){
  const seen=new Set();
  return r.meanings.map((_,i)=>i).filter(i=>{
    const key=english(r.meanings[i]).replace(/^i /,"")+(s.syntax?"+"+(r.grammar?.[i]||""):"");
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
}
const shuffle=a=>{
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];}
  return a;
};
function greekEntries(r,complete) {
  let text=r.greek;
  if(complete) return [text];
  let words=text.split(/\s+/);
  if(["οὐ οὐκ οὐχ","ὁ ἡ τό"].includes(text))return [text,...words];
  const article=["ὁ","ἡ","τό","τὸ","οἱ","αἱ","τά","τὰ","ὁ,","ἡ,"];
  let start=0;
  while(start<words.length-1 && article.includes(words[start])) start++;
  let primary=words[start].replace(/,$/,"");
  // Keep short phrases intact, but allow a dictionary headword for entries with extra forms.
  if(words.length>1 && (/\.{2}/.test(text)||["ἐν","ἐκ","εἰς","πρός","πρὸς","καὶ","μή","οὐ","ὡς","διὰ","ἀπὸ","κατὰ","οὕτως","εἰ","τῇ","ὦ","περὶ","ἔτι","πῶς","τῷ","οὐκ","ἐπὶ","μετὰ","παρὰ","μὴ","καθ᾽"].includes(words[0]))) return [text];
  return unique([text,words.slice(start).join(" "),words.slice(0,start+1).join(" "),primary]);
}
function englishResult(r,value,grammar,s){
  const answers=value.split(";").map(v=>v.trim()).filter(Boolean);
  const remaining=englishSenses(r,s);
  if(!answers.length) return false;
  for(const answer of answers) {
    const [word,...qualifiers]=answer.split("+");
    const type=(qualifiers.join(" ")||grammar||"").toLowerCase().replace(/[^a-z]/g,"");
    const pos=remaining.findIndex(i=>{
      const expected=(r.grammar?.[i]||"").toLowerCase();
      const actual=english(word);
      const glosses=[r.meanings[i]];
      if(!s.all && r.meanings[i].includes(", "))glosses.push(...r.meanings[i].split(", "));
      const same=glosses.some(g=>{
        const text=english(g);
        return actual===text || (!!actual && (text.replace(/^i /,"")===actual ||
          text.replace(/^(a|an|the) /,"")===actual.replace(/^(a|an|the) /,"")));
      });
      return same && (type?(type===expected || (type.length>=3 && expected.startsWith(type))):(!s.syntax||!expected));
    });
    if(pos<0)return false;
    remaining.splice(pos,1);
  }
  return !s.all||remaining.length===0;
}
function schedule(s,rows){
  const n=s.length, tally=person().tally;
  let active=s.direction===2 ? Math.round(n*s.active/100) : s.direction===1?n:0;
  const dirs=shuffle(Array.from({length:n},(_,i)=>i<active));
  const known=[], learning=[];
  for(const row of rows){
    if(s.mode==="vocab" && (tally[row.id]||0)>=s.reinforcement) known.push(row);
    else learning.push(row);
  }
  const queue=[];
  let pool=[];
  while(queue.length<n){
    if(!pool.length){
      // Use all unseen cards in a pass. Prefer weaker words early and mix in review.
      const rank=r=> -Math.log(Math.max(Math.random(),1e-8)) * (s.mode==="vocab"?Math.max(.2,1+(tally[r.id]||0)*.22):1);
      const weak=learning.map(r=>[r,rank(r)]).sort((a,b)=>b[1]-a[1]).map(pair=>pair[0]);
      const familiar=shuffle(known.slice());
      while(weak.length||familiar.length){
        const review=!weak.length || (familiar.length && Math.random()*100<s.review);
        pool.push((review?familiar:weak).pop());
      }
      pool.reverse();
      if(pool.length>1 && pool.at(-1).id===queue.at(-1)?.id) pool.unshift(pool.pop());
    }
    const row=pool.pop(), write=dirs[queue.length];
    queue.push({id:row.id,write,sense:row.meanings?Math.floor(Math.random()*row.meanings.length):0});
  }
  return queue;
}
let deck, round, result;
function prepare(sess) {
  const s=sess.cfg, rows=filtered(s), byId=new Map(), readings=new Map();
  for(const r of rows){
    byId.set(r.id,r);
    if(s.mode!=="vocab") for(const v of formOptions(r)){
      if(!readings.has(v)) readings.set(v,new Map());
      readings.get(v).set(reading(s.mode,r),r);
    }
  }
  deck={rows,byId,readings};
  round=null;
  if(sess.items.length===sess.queue.length) finish();
  else render("drill");
}
function start(cfg=person().settings, queue=null){
  const p=person();
  const s=JSON.parse(JSON.stringify(cfg)), rows=filtered(s);
  if(!rows.length) return;
  p.session={cfg:s, queue:queue||schedule(s,rows), items:[]};
  save(); prepare(p.session);
}
function startRequested(){
  if(person().session){
    modal("Start a new drill?","Your previous drill is paused. Starting a new one will save the answers so far and end that drill.",
      button("resume","Resume previous","quiet")+button("replace","Start new drill","primary"));
  } else start();
}
function question(sess){
  const s=sess.cfg, m=s.mode, q=sess.queue[sess.items.length], r=deck.byId.get(q.id);
  const write=q.write, vocab=m==="vocab", parse=!vocab&&!write;
  let prompt, task, extra="", answers=[], analyses=[], expected=[];
  if(vocab && write){
    prompt=formatMeaning(r,q.sense); task="Translate into Greek";
    const matches=deck.rows.filter(a=>a.meanings.some((_,i)=>formatMeaning(a,i).toLowerCase()===prompt.toLowerCase()));
    answers=matches.map(a=>a.greek);
    expected=unique(matches.flatMap(a=>greekEntries(a,s.complete)));
    extra=s.complete?"Include the full entry, with any article and additional forms.":"A headword or the full entry is accepted.";
  }else if(vocab){
    prompt=r.greek; task="Translate into English";
    answers=r.meanings.map((_,i)=>formatMeaning(r,i));
    const n=englishSenses(r,s).length;
    extra=s.all&&n>1?`Give all ${n} meanings, separated by semicolons.`:n>1?`Give one of ${n} meanings.`:"";
  }else if(write){
    prompt=r.lemma;
    task=m==="verbs"?"Conjugate the verb":"Decline the word";
    extra=features(m,r);
    answers=formOptions(r);
    expected=answers.slice();
    for(const v of answers){
      const stem=Greek.plain(v);
      if((m==="verbs" && r.person==="Third" && (stem.endsWith("σι")||stem.endsWith("ε")||stem==="εστι")) ||
         (m==="nouns" && r.case==="Dative" && r.number==="Plural" && stem.endsWith("σι"))) expected.push(v+"ν");
      if(m==="nouns" && r.case==="Dative" && r.number==="Plural" && stem.endsWith("σιν"))expected.push(v.slice(0,-1));
    }
  }else{
    prompt=r.form;
    task=m==="verbs"?"Parse the verb":"Parse the form";
    analyses=[...deck.readings.get(prompt).values()];
    answers=analyses.map(a=>reading(m,a));
    if(answers.length>1) extra=s.all?`Find all ${answers.length} readings in this selection.`:`Give one of ${answers.length} readings in this selection.`;
  }
  return {s,m,q,r,write,vocab,parse,prompt,task,extra,answers,analyses,expected,found:q.found?.slice()||[],response:"",tried:!!q.tried,done:false};
}
function parseControls(){
  const {m,s}=round;
  const previous={};
  for(const el of $$("#parse select")) previous[el.name]=el.value;
  const mood=previous.mood || (s.verbs.mood.length===1?s.verbs.mood[0]:"");
  const applicable=k=>{
    if(m==="nouns")return true;
    if(k==="person")return !["Infinitive","Participle"].includes(mood);
    if(k==="gender")return mood==="Participle";
    return k!=="number"||mood!=="Infinitive";
  };
  $("#parse").innerHTML=fields[m].filter(applicable).map(k=>{
    let choices=s[m][k] || available[m][k];
    if(m==="verbs" && k==="number" && mood==="Participle") choices=["Singular"];
    let selected=choices.includes(previous[k])?previous[k]:choices.length===1?choices[0]:"";
    return `<label>${fieldName(k)}${select("parse-"+k,[["","Choose…"],...choices],selected,`name="${k}"`)}</label>`;
  }).join("");
}
function drill(){
  const sess=person().session;
  round=question(sess);
  const {s,m,q,r,write,vocab,parse,prompt,task,extra,answers}=round;
  const n=sess.items.length, total=sess.queue.length;
  const context=vocab?`${bookOf(s).title} · Chapter ${r.chapter}`:modes[m];
  const grammar=!!(vocab&&!write&&r.grammar);
  const syntax=grammar && s.syntax;
  const multiline=syntax&&s.all&&englishSenses(r,s).length>1;
  const placeholder=write?"Greek or Beta Code":multiline?"meaning + case; meaning + case":s.all&&answers.length>1?"meaning; meaning":"English meaning";
  main.innerHTML=`<section class="session wrap">
    <div class="tracker"><span>${icon(m,18)} ${esc(context)}</span><span>${n+1} of ${total}</span></div>
    <progress value="${n}" max="${total}" aria-label="Drill progress"></progress>
    <section class="question ${parse?"parsing":""}">
      <div class="eyebrow">${task}</div>
      <h1 class="${!vocab||!write?"greek":""} ${prompt.length>20?"long":""}" lang="${!vocab||!write?"grc":"en"}">${esc(prompt)}</h1>
      ${extra?`<p class="instruction">${esc(extra)}</p>`:""}
      <div id="answer-area">
        ${parse?'<div id="parse"></div>':`<div class="answer-row"><input type="text" id="answer" aria-label="Your answer" placeholder="${placeholder}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
        ${syntax&&!multiline?select("grammar",["","Accusative","Dative","Genitive","Indicative","Infinitive","Optative","Participle","Plural","Subjunctive"].map(a=>[a,a?"+ "+a:"Followed by…"]),"",'aria-label="Followed by"'):""}</div>
        ${write?`<div class="typed"><span id="preview" class="greek" lang="grc"></span>${button("keys",icon("keys",18)+"Keyboard","link")}</div>`:""}
        ${multiline?'<p class="hint">Add the grammatical complement after a plus sign, such as “with + genitive”.</p>':""}`}
      </div>
      <div role="status" id="feedback"></div>
      <div id="actions">${button("show","Show answer","quiet")}${button("check","Check answer","primary")}</div>
    </section>
    <div class="tracker footer"><span id="score">${sess.items.filter(x=>x.good).length} correct</span>${button("end","End drill","quiet")}</div>
  </section>`;
  if(parse)parseControls();
  if(round.found.length)hint(`${round.found.length} of ${answers.length} identified. Find another reading.`);
  else if(round.tried)hint("Try once more or show the answer.");
  focusAnswer();
}
function focusAnswer(){
  ($("#answer") || $$("#parse select").find(e=>!e.value) || $('[data-do="check"]'))?.focus({preventScroll:true});
}
function hint(msg){
  $("#feedback").innerHTML=`<p class="hint">${esc(msg)}</p>`;
  focusAnswer();
}
function check(reveal=false){
  const t=round;
  if(t.done)return;
  const {s,m,r,write,parse}=t;
  let correct=false;
  if(!reveal){
    if(parse){
      const input=Object.fromEntries($$("#parse select").map(el=>[el.name,el.value]));
      if(Object.values(input).includes(""))return hint("Choose a value in each field first.");
      const response=reading(m,input);
      if(t.found.includes(response)) return hint("You’ve already found that reading. Try another.");
      t.response=response;
      correct=t.answers.includes(response);
      if(correct){
        t.found.push(response);
        if(s.all && t.found.length<t.answers.length){
          t.q.found=t.found.slice();save();
          hint(`${t.found.length} of ${t.answers.length} identified. Find another reading.`);
          return;
        }
      } else if(!t.tried){
        t.tried=t.q.tried=true;save();
        const differences=t.analyses.filter(a=>!t.found.includes(reading(m,a))).map(a=>Object.keys(input).filter(k=>a[k]!==input[k])).sort((a,b)=>a.length-b.length);
        return hint(`Check the ${fieldName(differences[0]?.[0]||"lemma").toLowerCase()} and try again.`);
      }
    }else{
      const value=$("#answer").value.trim();
      if(!value)return hint("Enter an answer first, or choose Show answer.");
      t.response=write?Greek.toGreek(value):value+($("#grammar")?.value?" + "+$("#grammar").value:"");
      correct=write?t.expected.some(g=>Greek.matches(value,g,strictness(s))):englishResult(r,value,$("#grammar")?.value,s);
      if(write && !correct && !t.tried) {
        t.tried=t.q.tried=true;save();
        $("#answer").select();
        return hint(t.expected.some(g=>Greek.matches(value,g,false))?"Check your accents and breathings.":"Check the spelling and try once more.");
      }
    }
  }
  t.done=true;
  const p=person(), sess=p.session;
  const good=correct&&!t.tried;
  const item={good, response:t.response,prompt:t.prompt,task:t.task,answer:t.answers.join(" / "),extra:t.write&&!t.vocab?t.extra:""};
  sess.items.push(item);
  if(t.vocab){
    const score=p.tally[r.id]||0;
    p.tally[r.id]=Math.max(-4,Math.min(20,score+(good?1:-1)));
  }
  save();
  $("#answer-area").hidden=true;
  const mark=good?"Correct":correct?"Correct on retry":reveal?"Answer":"Review this one";
  $("#feedback").innerHTML=`<div class="feedback ${good?"success":"review"}">
    <strong>${mark}</strong>${!correct&&t.response?`<small>Your answer was “${esc(t.response)}”</small>`:""}
    ${t.answers.map(a=>`<div class="solution ${write?"greek":""}">${esc(a)}${write?`<code>${esc(Greek.toBeta(a))}</code>`:""}</div>`).join("")}
    ${r.note?`<small>${esc(r.note)}</small>`:""}
    </div>`;
  const done=sess.items.length===sess.queue.length;
  $("progress").value=sess.items.length;
  $("#score").textContent=sess.items.filter(x=>x.good).length+" correct";
  $("#actions").innerHTML=button("next",(done?"See results":"Next question")+icon("arrow",18),"primary");
  $('[data-do="next"]').focus();
}
function next(){
  const sess=person().session;
  if(!round.done)return;
  if(sess.items.length===sess.queue.length) finish();
  else render("drill");
}
function archive(){
  const p=person(), sess=p.session;
  if(sess?.items.length){
    p.log.unshift({date:Date.now(),source:sourceTitle(sess.cfg),scope:scopeTitle(sess.cfg),
      mode:sess.cfg.mode,n:sess.items.length,good:sess.items.filter(x=>x.good).length});
    p.log=p.log.slice(0,500);
  }
  delete p.session;
  save();
}
function finish(){
  result=person().session;
  archive();
  render(result.items.length?"summary":"setup");
}
function summary(){
  const {items,cfg}=result;
  const missed=items.filter(i=>!i.good);
  main.innerHTML=`<section class="wrap panel"><div class="eyebrow">${esc(sourceTitle(cfg))} · ${scopeTitle(cfg)}</div>
    <h1>${items.length-missed.length} of ${items.length} correct</h1>
    <p>${missed.length?count(missed.length,"question")+" to review, including any retries.":"You got every question on the first try."}</p>
    <div class="actions">${button("setup","New drill","outline")}${button("again","Repeat drill","outline")}${missed.length?button("retry","Review missed "+icon("arrow",18),"primary"):""}</div>
    ${missed.map(i=>`<div class="review-row"><div><strong class="greek">${esc(i.prompt)}</strong><small>${esc(i.extra||i.task)}</small></div>
    <div>${esc(i.answer)}${i.response?`<small>Your answer was “${esc(i.response)}”</small>`:""}</div></div>`).join("")}
    </section>`;
}

let listPage=0;
function list(){
  const s=person().settings;
  listPage=0;
  main.innerHTML=`<section class="wrap panel library">
    <div class="title-row"><h1>Study list</h1>${button("setup",icon("back",17)+"Drill setup","link")}</div>
    <div class="search"><input type="search" id="search" aria-label="Search study list" placeholder="Search Greek, Beta Code or English" autocomplete="off" spellcheck="false">
    ${select("scope",[["selection","Current selection"],...DB.books.map(b=>[b.id,b.title]),["verbs","All verbs"],["nouns","All nouns"]],"selection",'aria-label="Study list source"')}</div>
    <div id="list-body"></div></section>`;
  listResults();
}
function listResults(){
  const s=person().settings, scope=$("#scope").value, b=DB.books.find(x=>x.id===scope);
  const m=scope==="selection"?s.mode:b?"vocab":scope;
  const rows=scope==="selection"?filtered(s):b?b.entries:DB[m];
  const title=scope==="selection"?sourceTitle(s)+" · "+scopeTitle(s):b?b.title:modes[m];
  const query=Greek.plain($("#search").value.trim());
  const beta=Greek.plain(Greek.toGreek(query));
  const found=query?rows.filter(r=>{
    const desc=m==="vocab"?gloss(r):features(m,r);
    const greek=Greek.plain(m==="vocab"?r.greek:[r.lemma,...formOptions(r)].join(" "));
    return greek.includes(query)||greek.includes(beta)||desc.toLowerCase().includes(query);
  }):rows;
  const rowsPerPage=40, offset=listPage*rowsPerPage;
  $("#list-body").innerHTML=`<div class="pager"><span>${esc(title)} · ${listSize({mode:m},found.length)}</span>
    ${found.length>rowsPerPage?`<div>${button("prevpage",icon("back"),"quiet",'aria-label="Previous page" '+(!listPage?"disabled":""))}
    ${listPage+1} / ${Math.ceil(found.length/rowsPerPage)}
    ${button("nextpage",icon("arrow"),"quiet",'aria-label="Next page" '+(offset+rowsPerPage>=found.length?"disabled":""))}</div>`:""}</div>
    ${found.slice(offset,offset+rowsPerPage).map(r=>`<div class="review-row">
      <div><span class="greek" lang="grc">${esc(r.greek||r.form)}</span>
      <code>${esc(Greek.toBeta(r.greek||r.form))}</code></div>
      <div>${m==="vocab"?`${esc(gloss(r))}<small>Chapter ${r.chapter}${r.note?" · "+esc(r.note):""}</small>`:
      `<span class="greek" lang="grc">${esc(r.lemma)}</span><small>${esc(features(m,r))}${r.alternatives.length?" · Also "+esc(r.alternatives.join(", ")):""}</small>`}</div></div>`).join("")}
      ${found.length?"":'<p>No matches. Try another spelling or choose a different list.</p>'}`;
}
function historyPage(){
  const {log,session,tally,settings}=person();
  const n=log.reduce((sum,x)=>sum+x.n,0), good=log.reduce((sum,x)=>sum+x.good,0);
  const learned=Object.values(tally).filter(v=>v>=settings.reinforcement).length;
  main.innerHTML=`<section class="wrap panel"><h1>Progress</h1>
    <div class="stats">${[[log.length,"Drills"],[n,"Answers"],[n?Math.round(100*good/n)+"%":"—","First try"],[learned,"Words learned"]].map(([a,b])=>`<div><b>${a}</b><small>${b}</small></div>`).join("")}</div>
    ${session?`<div class="resume"><span>${esc(sourceTitle(session.cfg))} · ${session.items.length} of ${session.queue.length} answered</span>${button("resume","Resume drill","link")}</div>`:""}
    <h2>Recent drills</h2>
    ${!log.length?`<p>Finish your first drill to see your results here.</p>${button("setup","Set up a drill "+icon("arrow"),"primary")}`:""}
    ${log.map(item=>`<div class="history"><div>${esc(item.source)}<small>${esc(item.scope)}</small></div><div>${new Date(item.date).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}</div><strong>${item.good} / ${item.n}</strong></div>`).join("")}
    </section>`;
}
function profiles(){
  modal("Learners",`<p>Each learner has separate settings, drills and scores on this Mac.</p>
   ${state.people.map((p,i)=>button("person",`<span class="avatar">${esc(p.name[0].toUpperCase())}</span><span class="grow">${esc(p.name)}</span>${state.current===i?icon("check"):""}`,"person wide",`data-index="${i}"`)).join("")}
   <div class="row"><label>New learner<input type="text" id="new-name" maxlength="30" placeholder="Name" autocomplete="off"></label><small id="name-hint" role="status"></small></div>`,button("add","Add learner","primary"));
}
function showKeys(){
  const alphabet=Array.from("abgdezhqiklmncoprstufxyw");
  modal("Greek keyboard",`<p>Type Beta Code on your usual keyboard, or paste Greek directly. A preview appears as you type.</p>
    <div class="alphabet">${alphabet.map(k=>`<div><span class="greek">${k==="s"?"σ ς":Greek.toGreek(k)}</span><kbd>${k}</kbd></div>`).join("")}</div>
    <p>Put marks after a vowel. Use <kbd>*</kbd> before a capital, followed by any marks and then the letter.</p>
    <div class="key-grid">${[[")","Smooth"],["(","Rough"],["/","Acute"],["\\","Grave"],["=","Circumflex"],["|","Iota subscript"],["+","Diaeresis"],["[ ]","Parentheses"]].map(([k,label])=>`<div><kbd>${k}</kbd> ${label}</div>`).join("")}</div>
    <div class="typed sample"><span><code>lu/w</code> λύω</span><span><code>a)/nqrwpos</code> ἄνθρωπος</span><span><code>w)=|</code> ᾦ</span></div>
    <label>Try it here<input id="try-greek" type="text" placeholder="a)gora/" autocomplete="off" autocorrect="off" spellcheck="false"></label>
    <div class="greek" id="trial" aria-live="polite"></div>`);
}
function showHelp(){
  modal("Using Gramma",`<article>
    <h3>Start a drill</h3><p>Choose Vocabulary and a textbook, or select Verbs or Nouns and click the Greek words to change which forms you practise. The Nouns section includes pronouns, adjectives and participles. A mixed drill switches between recognition and writing Greek.</p>
    <h3>Answer with Return</h3><p>For vocabulary, give one listed meaning or a Greek headword. You can omit an opening “I” and English punctuation. English answers are checked against the textbook, so another valid synonym may be marked for review. In Drill options, you can require every meaning, grammatical complements and full Greek entries.</p>
    <p>When parsing, choose the dictionary form and its grammatical features. Some forms have several readings. Only those in your selection count. When conjugating or declining, type the requested Greek form. Enter Greek directly or use the keyboard guide. Even when accents and breathings are optional, type | for an iota subscript and + for a diaeresis.</p>
    <h3>Keep practising</h3><p>Press Return to check and again to continue. Each question counts once. A hint, retry or revealed answer goes into review. Missed words appear more often in future sessions. Repeated vocabulary uses the latest chapter in your range.</p>
    <p>Pause any time. Your answers and settings are saved locally for each learner. Progress shows the last 500 drills. Use View to adjust text size.</p>
    <small>Based on the supplied Gramma 4.0.8 study files. Original Gramma © 2000 Christopher W. Blackwell. This local edition uses Unicode Greek and its own scoring system.</small></article>`,
    button("keys",icon("keys")+"Greek keyboard","outline")+button("close","Done","primary"));
}
function choosePerson(index){
  state.current=index; save(); dialog.close(); render("setup");
}
function addPerson(){
  const name=$("#new-name").value.trim();
  if(!name||state.people.some(p=>p.name.toLowerCase()===name.toLowerCase())){
    $("#name-hint").textContent="Enter a new, unique name."; return;
  }
  state.people.push(profile(name));
  choosePerson(state.people.length-1);
}
const actions={
  setup:()=>render("setup"), list:()=>render("list"), history:()=>render("history"),
  set:b=>setting(b.dataset.key,b.dataset.val),
  filters, settings, "apply-options":applyOptions,
  "apply-filters":()=>{const s=person().settings;s[s.mode]=readFilters(); save(); dialog.close();setup();},
  all:b=>selectGroup(b,true),none:b=>selectGroup(b,false),
  profiles, person:b=>choosePerson(+b.dataset.index),add:addPerson,
  keys:showKeys,help:showHelp, close:()=>dialog.close(),
  start:startRequested,replace:()=>{dialog.close();archive();start();},
  pause:()=>render("setup"),resume:()=>{dialog.close();prepare(person().session);},
  end:()=>modal("End this drill?","Only completed answers will count toward your score.",button("close","Keep practising","quiet")+button("finish","End drill","primary")),
  finish:()=>{dialog.close();finish();},
  check:()=>check(),show:()=>check(true),next,
  again:()=>start(result.cfg),retry:()=>start(result.cfg,shuffle(result.queue.filter((q,i)=>result.items[i]&&!result.items[i].good).map(({id,write,sense})=>({id,write,sense})))),
  prevpage:()=>{listPage--;listResults();},nextpage:()=>{listPage++;listResults();}
};
function selectGroup(b,value){
  for(const el of $$("input",b.closest("fieldset"))) el.checked=value;
  filterCount();
}
document.addEventListener("click",e=>{
  const b=e.target.closest("button[data-do]");
  if(b&&!b.disabled) actions[b.dataset.do](b);
});
document.addEventListener("change",e=>{
  const id=e.target.id;
  if(["book","from","to"].includes(id))setting(id,e.target.value);
  else if(id==="scope"){listPage=0;listResults();}
  else if(id==="parse-mood")parseControls();
  else if(e.target.closest(".filters"))filterCount();
});
document.addEventListener("input",e=>{
  const v=e.target.value;
  if(e.target.id==="answer"&&round.write)$("#preview").textContent=Greek.toGreek(v);
  if(e.target.id==="try-greek")$("#trial").textContent=Greek.toGreek(v);
  if(e.target.id==="search"){listPage=0;listResults();}
  if(e.target.id==="length"&&v){
    const valid=Number.isInteger(+v)&&+v>=1&&+v<=500;
    if(valid){
      person().settings.length=+v;save();
      for(const b of $$(".length button")) b.setAttribute("aria-pressed",String(+b.dataset.val===+v));
      const meta=$(".meta span");
      if(meta)meta.textContent=meta.textContent.replace(/^[\d,]+ questions?/,count(+v,"question"));
    }
    $('[data-do="start"]').disabled=!valid||!$(".meta");
  }
});
document.addEventListener("focusout",e=>{
  if(e.target.id==="length"&&!e.target.value&&e.target.isConnected){
    const n=person().settings.length;
    e.target.value=[10,20,50,100].includes(n)?"":n;
    $('[data-do="start"]').disabled=!$(".meta");
  }
});
document.addEventListener("keydown",e=>{
  if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.key!=="Enter"||e.repeat)return;
  if(e.target.matches("button, select"))return;
  if(dialog.open){
    if(e.target.id==="new-name")addPerson();
    return;
  }
  if(page==="drill"){e.preventDefault();round.done?next():check();}
  else if(page==="setup"){
    if(e.target.id==="length"&&!e.target.validity.valid)return;
    e.preventDefault();$('[data-do="start"]').click();
  }
});
document.documentElement.style.fontSize=(16+state.zoom)+"px";
render("setup");
