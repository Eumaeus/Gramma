function assert(ok,msg){if(!ok)throw new Error(msg||"Assertion failed");}
assert(person().name==="Greg"&&person().session?.items.length===1&&state.people[0].log.length===4,"independent progress was not restored");
prepare(person().session);
assert(page==="drill"&&round.s.book==="alpha","failed to resume Greg's session");
"Restored a paused drill and separate progress after process restart"
// NEXT
const sample=profile("Test").settings;
const words=filtered(sample);
const work=words.find(r=>r.meanings.includes("I work"));
assert(!englishResult({meanings:["work"]},"I work","",sample),"noun/verb ambiguity");
assert(englishResult(work,"work","",sample),"omitted I");
start(sample,[{id:work.id,write:true,sense:work.meanings.indexOf("I work")}]);
assert(!round.expected.includes("πόνος"),"noun accepted for verb");
assert(!greekEntries({greek:"εἰ μή"},false).includes("εἰ"),"incomplete particle phrase");
assert(greekEntries({greek:"οὐ οὐκ οὐχ"},false).includes("οὐ"),"negation");
assert(filtered({...sample,book:"reading",from:5,to:5}).some(r=>r.greek.includes("πείθομαι")&&r.meanings.includes("I obey")),"merged duplicate");
assert(englishResult({meanings:["under","under"],grammar:["Genitive","Accusative"]},"under","",{...sample,all:true}),"duplicate sense");
function answer(text){$("#answer").value=text;check();}
answer("xxx");
assert(round.tried&&!round.done,"hint");
prepare(person().session);
assert(round.tried,"failed to preserve retry");
answer(Greek.toBeta(work.greek));
assert(round.done&&!person().session.items[0].good,"retry recorded as first try");
"Vocabulary grading and hint checks passed"
// NEXT
let v={...sample,mode:"verbs",all:true,strict:"strict"};
v.verbs.number=["Singular","Plural","Dual"];
v.verbs.mood=["Indicative","Infinitive","Participle","Imperative"];
function parseAs(analysis) {
  if($("#parse-mood")){$("#parse-mood").value=analysis.mood;parseControls();}
  for(const el of $$("#parse select"))el.value=analysis[el.name];
  check();
}
start(v,[{id:"01111221",write:false}]);
assert(round.answers.length>=2,"dual forms");
parseAs(round.analyses[0]);prepare(person().session);
assert(round.found.length===1,"failed to preserve partial parse");
for(const a of round.analyses.slice(1))parseAs(a);
assert(round.done && person().session.items[0].good,"multi-parse");
for(const id of ["01115001","01116111"]) {
  start({...v,all:false},[{id,write:false}]);
  parseAs(round.r);assert(round.done&&person().session.items[0].good,"nonfinite parsing "+id);
}
let nouns={...sample,mode:"nouns",strict:"strict"};
start(nouns,[{id:"011311",write:true}]);answer("a)grw/");assert(!round.done,"wrong accent or missing subscript accepted");
start(nouns,[{id:"011311",write:true}]);answer("a)grw=|");assert(round.done&&person().session.items[0].good,"strict noun");
start(nouns,[{id:"011311",write:false}]);parseAs(round.r);assert(round.done&&person().session.items[0].good,"noun parsing");
"Multi-parse, nonfinite verb, and noun checks passed"
// NEXT
let n=0;
for(const b of DB.books){
  const cfg={...sample,book:b.id,from:b.chapters[0],to:b.chapters.at(-1)};
  for(const row of b.entries){
    for(const syntax of [true,false]){
      const s={...cfg,all:true,syntax};
      const correct=englishSenses(row,s).map(i=>syntax?formatMeaning(row,i):row.meanings[i]).join("; ");
      assert(englishResult(row,correct,"",s),row.id+" "+correct);
    }
    n++;
  }
}
assert(n===6204,"book count");
"All 6,204 vocabulary entries passed with and without grammatical complements"
