function assert(ok, msg){if(!ok) throw new Error(msg||"Assertion failed");}
function hit(a){const b=$("dialog[open] [data-do='"+a+"']")||$("[data-do='"+a+"']");assert(b&&!b.disabled,"Can't click "+a);b.click();}
function type(sel,v){const input=$(sel);assert(input,"Missing "+sel);input.value=v;input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));}
function setDrill(k,v){const b=$("button[data-key='"+k+"'][data-val='"+v+"']");assert(b,"Missing "+k+" "+v);b.click();}
function submit(text){type("#answer",text);hit("check");}
function verify(){assert(round.done&&person().session.items.at(-1).good,"Bad grade "+round.prompt+" "+round.response+" "+round.answers);}
assert(document.querySelector("h1"),document.body.innerText.slice(0,500));
assert(native&&person().name==="Emil"&&page==="setup","App startup");
"capture-start"
// NEXT
hit("start"); assert(page==="drill"&&round.vocab&&!round.write,"vocab drill");"capture-vocab"
// NEXT
submit(round.r.meanings[0]);verify();"capture-correct"
// NEXT
hit("next");submit("incorrect answer");assert(!person().session.items.at(-1).good,"accepts incorrect answer");
hit("pause");assert(person().session.items.length===2,"pause");hit("resume");assert(person().session.items.length===2,"resume");hit("end");hit("finish");
assert(page==="summary"&&person().log[0].good===1,"summary");"capture-summary"
// NEXT
hit("retry");assert(person().session.queue.length===1,"missed count");submit(round.r.meanings[0]);verify();hit("next");hit("setup");setDrill("mode","verbs");hit("filters");"capture-filters"
// NEXT
hit("close");hit("start");"capture-parse"
// NEXT
function parseRow(r){
  if($("#parse-mood"))type("#parse-mood",r.mood);
  for(const el of $$("#parse select"))el.value=r[el.name];
  hit("check");
}
parseRow(round.r);verify();hit("end");hit("finish");hit("setup");
setDrill("mode","nouns");setDrill("direction",1);hit("start");type("#answer",Greek.toBeta(round.r.form));"capture-write"
// NEXT
hit("check");verify();hit("end");hit("finish");hit("setup");hit("list");type("#scope","hansen");type("#search","anqrwpos");assert($(".review-row"),"search");"capture-study"
// NEXT
hit("history");assert(person().log.length===4,"logs");"capture-history"
// NEXT
hit("profiles");$('[data-index="1"]').click();assert(person().name==="Greg"&&person().log.length===0,"learners");hit("settings");"capture-options"
// NEXT
hit("close");hit("keys");type("#try-greek","a)/nqrwpos");assert($("#trial").textContent==="ἄνθρωπος","keyboard preview");"capture-keys"
// NEXT
hit("close");hit("start");assert(person().session.queue.length===100,"Greg settings");hit("show");hit("pause");"capture-resume"
