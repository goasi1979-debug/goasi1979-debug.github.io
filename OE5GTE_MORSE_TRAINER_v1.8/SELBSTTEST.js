// Optional development check: node SELBSTTEST.js (Node.js 18+).
// Simulates the DOM and clock; does not test Windows, audio output or hardware.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'Trainer.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els=new Map();
class Element {
 constructor(tag='DIV'){this.tagName=tag.toUpperCase();this.value='';this.checked=false;this.type='';this.hidden=false;this.open=false;this.attrs={};this.children=[];this.style={};this.textContent='';this.events={};this.className='';const set=new Set();this.classList={add:k=>set.add(k),remove:k=>set.delete(k),toggle:(k,on)=>on===undefined?(set.has(k)?(set.delete(k),false):(set.add(k),true)):(on?(set.add(k),true):(set.delete(k),false)),contains:k=>set.has(k)};}
 addEventListener(e,f){(this.events[e]??=[]).push(f)} setAttribute(k,v){this.attrs[k]=v} showModal(){this.open=true} close(){this.open=false;for(const f of this.events.close||[])f()} append(...v){this.children.push(...v)} replaceChildren(...v){this.children=v} focus(){mock.document.activeElement=this} blur(){mock.document.activeElement=new Element()} click(){} setPointerCapture(){}
}
for(const match of html.matchAll(/<([a-z0-9]+)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){
 const [,tag,attrs,id]=match,e=new Element(tag);
 const get=a=>attrs.match(new RegExp('(?:^|\\s)'+a+'="([^"]*)"'))?.[1];
 e.type=get('type')||'';e.value=get('value')||'';e.checked=/(?:^|\s)checked(?:\s|$)/.test(attrs);e.hidden=/(?:^|\s)hidden(?:\s|$)/.test(attrs);
 if(tag==='select'){const body=html.slice(match.index+match[0].length).split('</select>')[0];const opts=[...body.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];const opt=opts.find(o=>o[1].includes('selected'))||opts[0];if(opt)e.value=opt[1].match(/value="([^"]*)"/)?.[1]??opt[2];}
 if(id==='manualPdf')e.textContent=html.slice(match.index+match[0].length).split('</script>')[0];
 if(els.has(id))throw Error('Doppelte ID '+id);els.set(id,e);
}
let now=1000;
const intervals=[],timeouts=[],windowEvents={};
const storage=new Map(),root=new Element('html');
const mock={console,document:{getElementById:id=>{if(!els.has(id))throw Error('ID fehlt: '+id);return els.get(id)},createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,documentElement:root,activeElement:new Element(),addEventListener(){},hidden:false},window:{addEventListener(name,fn){(windowEvents[name]??=[]).push(fn)}},location:{protocol:'file:',hostname:'',pathname:'/Trainer.html'},navigator:{getGamepads:()=>[]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout(fn,ms){timeouts.push({fn,ms})},setInterval(fn,ms){intervals.push({fn,ms})},performance:{now:()=>now},alert(s){throw Error(s)},confirm:()=>true,Option:function(t,v){this.text=t;this.value=v},URL,Blob,atob};
const ctx=vm.createContext(mock);
vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);
function t(ms){now+=ms;run('tick()');}
function state(d,a){run('setPhysical('+Boolean(d)+','+Boolean(a)+')');}
assert.equal(els.get('decoderPause').value,'learn');
assert.equal(run('charPauseMs()'),650);
function setup(key){run('$("decoderPause").value="standard";setMode("free");$("keyType").value="'+key+'";$("wpm").value=20;resetEngine();decoded="";pending="";renderCW();');}
assert.equal(run('Object.keys(MORSE).length'),54);
assert.equal(run('KOCH.length'),run('new Set(KOCH).size'));
assert.equal(run('align("CQ DE","CQ DX").accuracy'),75);
assert.equal(run('align("CQ","CQ�").errors'),1);
assert.equal(run('align("A B","AB").errors'),0);
assert.equal(run('align("ABC","AC").errors'),1);
assert.equal(run('align("ABC","ABXC").errors'),1);
assert.equal(run('align("ABC","ABC").correct'),3);
assert.equal(run('Math.round(timing(20,10).u*1000)'),60);
assert.equal(run('Math.round((31*timing(20,10).u+19*timing(20,10).spacing)*1000)'),6000);
assert.equal(run('plan("E T",20,20).tones.length'),2);
assert.equal(run('Math.round(plan("ET",20,20).tones[1].start*1000)'),420);
setup('straight');state(true,false);t(60);state(false,false);t(180);assert.equal(run('decoded.trim()'),'E');
state(true,false);t(180);state(false,false);t(180);assert.equal(run('decoded.trim()'),'ET');
setup('b');state(true,false);t(15);state(false,false);t(45);t(60);t(120);assert.equal(run('decoded.trim()'),'E');
setup('b');state(false,true);t(15);state(false,false);t(165);t(60);t(120);assert.equal(run('decoded.trim()'),'T');
// A: release both during the first element -> no extra element.
setup('a');state(true,true);t(20);state(false,false);t(40);t(60);t(120);assert.equal(run('decoded.trim()'),'E');
// B: same squeeze release -> extra opposite element.
setup('b');state(true,true);t(20);state(false,false);t(40);t(60);t(180);t(60);t(120);assert.equal(run('decoded.trim()'),'A');
// RX scoring updates the actual view and persists data.
run('setMode("rx");exercise="CQ";score("CQ");');
assert.equal(els.get('accuracy').textContent,'100 %');
assert.ok(storage.get('oe5gte.history').includes('100'));
// New in 1.1: reference window is generated from the same MORSE map.
assert.equal(els.get('cheatWindow').hidden,true);
assert.equal(els.get('cheatGrid').children.length,26);
assert.equal(els.get('cheatGrid').children[0].children[0].textContent,'A');
assert.equal(els.get('cheatGrid').children[0].children[1].textContent,'·−');
run('$("cheatToggle").onclick()');
assert.equal(els.get('cheatWindow').hidden,false);
assert.equal(els.get('cheatToggle').attrs['aria-expanded'],'true');
run('$("cheatNumbers").onclick()');
assert.equal(els.get('cheatGrid').children.length,10);
assert.equal(els.get('cheatGrid').children[0].children[1].textContent,'−−−−−');
run('$("cheatSymbols").onclick()');
assert.equal(els.get('cheatGrid').children.length,18);
assert.equal(run('Object.values(cheatGroups).flat().length'),run('Object.keys(MORSE).length'));
run('$("cheatSide").onclick()');assert.ok(els.get('cheatWindow').classList.contains('left'));
run('$("cheatClose").onclick()');assert.equal(els.get('cheatWindow').hidden,true);
assert.equal(storage.get('oe5gte.cheat.open'),'false');
// Modal handbook: open/close suppresses keyer, embedded bytes match the distributed PDF.
setup('b');
assert.equal(run('enabled()'),true);
run('$("manualOpen").onclick()');assert.equal(run('helpOpen()'),true);assert.equal(run('enabled()'),false);
run('$("manualClose").onclick()');assert.equal(run('enabled()'),true);
run('$("aboutOpen").onclick()');assert.equal(run('helpOpen()'),true);
run('$("aboutClose").onclick()');assert.equal(run('helpOpen()'),false);
const manual=fs.readFileSync(path.join(__dirname,'OE5GTE_MORSE_TRAINER_Bedienungsanleitung_v1.7.pdf'));
assert.deepEqual(Buffer.from(run('manualBytes()')),manual);
assert.ok(html.includes('Alexander Gaisbauer'));
assert.ok(html.includes('AT11 1506 2009 3105 1387'));
assert.ok(!/\b(?:src|href)\s*=\s*["']https?:/i.test(html));
assert.ok(html.includes("connect-src 'self'"));
assert.equal(run('local'),false);
assert.ok(html.includes('Info / Spende'));
console.log('PASS: Spickfenster A–Z / Zahlen / Sonderzeichen, Position, Sichtbarkeit; Hilfe- und Info-Dialoge; eingebettetes PDF bytegleich; freiwilliger Spendenhinweis; keine externen Ressourcen.');
// Version 1.2: personal callsign validation, training and isolated history.
assert.equal(run('normalizeCall(" oe5gte/p ")'),'OE5GTE/P');
assert.equal(run('normalizeCall("OE5GTE")'),'OE5GTE');
assert.equal(run('normalizeCall("OE5GTE//P")'),null);
assert.equal(run('normalizeCall("INVALID")'),null);
assert.equal(run('normalizeCall("<script>")'),null);
assert.equal(run('normalizeCall("")'),'');
assert.equal(run('selectCall("oe5gte/p")'),true);
assert.equal(run('myCall'),'OE5GTE/P');
assert.equal(storage.get('oe5gte.profile.active'),'"OE5GTE/P"');
assert.equal(els.get('historyProfile').textContent,'Rufzeichen: OE5GTE/P');
assert.equal(els.get('ownLesson').disabled,false);
run('$("lesson").value="own";$("groups").value=3;');
assert.equal(run('makeExercise()'),'OE5GTE/P OE5GTE/P OE5GTE/P');
run('$("lesson").value="calls"');
assert.ok(run('makeExercise().split(" ").includes(myCall)'));
run('$("lesson").value="qso"');
for(let i=0;i<20;i++)assert.ok(run('makeExercise().split(" ").includes(myCall)'));
assert.equal(run('history.length'),0);
run('setMode("rx");exercise="CQ";score("CQ");');
assert.equal(run('history.length'),1);
assert.ok(storage.get('oe5gte.history.OE5GTE/P').includes('100'));
assert.equal(run('selectCall("DL1XYZ")'),true);
assert.equal(run('history.length'),0);
run('exercise="ABC";score("A");');
assert.ok(storage.get('oe5gte.history.DL1XYZ'));
assert.equal(run('selectCall("OE5GTE/P")'),true);
assert.equal(run('history[0].accuracy'),100);
assert.ok(run('savedCalls.includes("DL1XYZ")'));
assert.equal(run('selectCall("bad call")'),false);
assert.equal(run('myCall'),'OE5GTE/P');
assert.equal(run('selectCall("")'),true);
assert.equal(els.get('ownLesson').disabled,true);
assert.equal(run('history.length'),1); // legacy unassigned session was retained
// New profile and historical data persist in the next simulated page load.
run('selectCall("DL1XYZ")');
assert.equal(JSON.parse(storage.get('oe5gte.profile.active')),'DL1XYZ');
assert.deepEqual(JSON.parse(storage.get('oe5gte.profile.calls')),['DL1XYZ','OE5GTE/P']);
// Version 1.5: actual timed keyer events drive the same active decoder path.
assert.equal(els.get('treeWindow').hidden,true);
run('toggleTree(true)');
assert.equal(els.get('treeWindow').hidden,false);
assert.equal(els.get('treeToggle').attrs['aria-expanded'],'true');
assert.ok(run('[...ALPHA].every(ch=>treeNodes.has(MORSE[ch]))'));
assert.equal(run('treeNodes.size'),27);
assert.equal(run('treeEdges.size'),26);
assert.equal(run('treeDotLeft'),true);
assert.equal(run('treePosition(".").y'),run('treePosition("..").y'));
assert.equal(run('treePosition(".").x'),run('treePosition(".-").x'));
assert.equal(run('treePosition(".-").y'),run('treePosition(".-.").y'));
// Every route is orthogonal, parent is the exact Morse-prefix, and the label sits outside the LED.
assert.ok(run('[...treeEdges].every(([code,edge])=>{const p=treePosition(code.slice(0,-1)),n=treePosition(code);return (p.x===n.x)!==(p.y===n.y);})'));
assert.ok(run('[...ALPHA].every(ch=>{const c=MORSE[ch],node=treeNodes.get(c),pos=treePosition(c),label=node.children[node.children.length-2];return label.textContent===ch&&(label.attrs.x!==String(pos.x)||label.attrs.y!==String(pos.y));})'));
assert.ok(run('[...ALPHA].every(ch=>{const c=MORSE[ch],node=treeNodes.get(c);return c.endsWith(".")?node.children[1].tagName==="CIRCLE":node.children[0].children[1].tagName==="RECT"&&Number(node.children[0].children[1].attrs.width)===32;})'));
assert.ok(run('treePosition(".",false).x>treePosition("-",false).x'));
assert.ok(run('treePosition(".",true).x<treePosition("-",true).x'));
run('$("treeDirection").onclick()');
assert.equal(run('treeDotLeft'),false);
run('$("treeDirection").onclick()');
assert.equal(run('treeDotLeft'),true);
setup('b');
state(true,false); // DIT is visible before its duration has elapsed.
assert.equal(els.get('treeCandidate').textContent,'E');
assert.equal(els.get('treeCode').textContent,'·');
assert.ok(els.get('treeSignal').classList.contains('on'));
assert.ok(run('treeNodes.get(".").classList.contains("current")'));
assert.ok(run('treeNodes.get(".").classList.contains("sending")'));
assert.equal(els.get('treeLedStrip').children[0].className,'led dot sending');
t(15);state(false,false);t(45);t(60);
state(false,true);
assert.equal(els.get('treeCandidate').textContent,'A');
assert.equal(els.get('treeCode').textContent,'·−');
assert.ok(run('treeEdges.get(".-").classList.contains("path")'));
assert.ok(run('treeNodes.get(".").classList.contains("path")'));
assert.ok(run('treeNodes.get(".-").classList.contains("sending")'));
assert.equal(els.get('treeLedStrip').children[1].className,'led dash sending');
t(15);state(false,false);t(165);t(60);
state(true,false);
assert.equal(els.get('treeCandidate').textContent,'R');
assert.equal(els.get('treeCode').textContent,'·−·');
assert.ok(run('treeNodes.get(".-.").classList.contains("current")'));
assert.equal(els.get('treeLedStrip').children[2].className,'led dot sending');
assert.ok(run('[".",".-",".-."].every(c=>treeNodes.get(c).classList.contains("path"))'));
assert.ok(run('[...treeNodes].filter(([c,n])=>n.classList.contains("path")).length===3'));
t(15);state(false,false);t(45);t(180);
assert.equal(run('decoded.trim()'),'R');
assert.equal(els.get('treeLastChar').textContent,'R');
assert.equal(run('getTreeState().confirmed'),true);
assert.ok(run('treeNodes.get(".-.").classList.contains("current")&&!treeNodes.get(".-.").classList.contains("sending")'));
assert.deepEqual(els.get('treeLedStrip').children.map(e=>e.className),['led dot','led dash','led dot']);
assert.equal(els.get('treeCode').textContent,'·−·');
state(false,true); // next letter starts from START but preserves last confirmed char.
assert.equal(els.get('treeCandidate').textContent,'T');
assert.equal(els.get('treeLastChar').textContent,'R');
assert.equal(els.get('treeCode').textContent,'−');
setup('straight');state(true,false);
assert.equal(run('getTreeState().manualHeld'),true);
assert.equal(els.get('treeCode').textContent,'—');
assert.ok(els.get('treeSignal').classList.contains('on'));
t(60);state(false,false);
assert.equal(els.get('treeCandidate').textContent,'E');
t(180);assert.equal(els.get('treeLastChar').textContent,'E');
// Each supported symbol resolves consistently with the decoder (including longer codes).
for(const char of run('Object.keys(MORSE)')){
 const code=run('MORSE['+JSON.stringify(char)+']');
 run('phase="idle";manualStart=null;treeLast=null;pending='+JSON.stringify(code)+';renderCW();');
 assert.equal(els.get('treeCandidate').textContent,char);
 assert.equal(els.get('treeCode').textContent,code.replace(/\./g,'·').replace(/-/g,'−'));
 assert.equal(els.get('treeLedStrip').children.length,code.length);
 assert.deepEqual(els.get('treeLedStrip').children.map(e=>e.className),[...code].map(e=>'led '+(e==='.'?'dot':'dash')));
 if(code.length>4){assert.equal(els.get('treeExtras').hidden,false);assert.equal(run('[...treeNodes.values()].some(n=>n.classList.contains("current"))'),false);}
}
run('pending="....";renderCW();');
assert.ok(els.get('treeExtraNext').textContent.includes('5'));
assert.ok(els.get('treeExtraNext').textContent.includes('4'));
run('pending=".......";renderCW();');
assert.equal(els.get('treeCandidate').textContent,'×');
assert.equal(run('getTreeState().valid'),false);
run('flushChar()');
assert.equal(els.get('treeLastChar').textContent,'�');
run('setMode("rx")');
assert.equal(els.get('treeCode').textContent,'—');
assert.equal(els.get('treeLastChar').textContent,'—');
run('$("treeSide").onclick()');
assert.ok(els.get('treeWindow').classList.contains('left'));
run('toggleCheat(true)');assert.equal(els.get('treeWindow').hidden,true);
run('toggleTree(true)');assert.equal(els.get('cheatWindow').hidden,true);
run('$("treeClose").onclick()');assert.equal(els.get('treeWindow').hidden,true);
assert.equal(storage.get('oe5gte.tree.open'),'false');
console.log('PASS: Live-Morsekarte, 26 separate LED-Symbole, rechtwinklige Pfade, DIT/DAH-Richtung, R-Pfad mit simulierten Paddle-Taktungen, Leuchtreihenfolge und aktive LED-Leiste, Pausenbestaetigung, Handtaste, alle 54 Zeichen, Zahlen/Sonderzeichen-Fortsetzung, RX-Schutz, Fensterbedienung.');

const profileSnapshot=new Map(storage);
console.log('PASS: Rufzeichen-Eingabe, eigene Rufzeichen-/QSO-Uebung, Profilwechsel, separate Statistik und lokale Speicherung.');
console.log('PASS: Initialisierung, Morsealphabet, Koch-Zeichen, Farnsworth, Textvergleich, Handtaste, Paddle, Iambic A/B, Statistik.');

// Version 1.5 regression: actual timed contacts, not direct writes to pending.
const allSymbols=run('ALL'),allCodes=run('Object.keys(MORSE)');
assert.equal(new Set(allSymbols).size,54);
assert.equal(run('KOCH.length'),54);
assert.equal(run('new Set(Object.values(MORSE)).size'),54);
assert.equal(run('normal(ALL)'),allSymbols);
assert.equal(run('align(ALL,ALL).accuracy'),100);
assert.equal(run('normal("12 ’„–”")'),"12 '\"-\"");
assert.equal(run('align(normal("12 ’„–”"),"12 ’„–”").accuracy'),100);
assert.equal(run('treeSpecialCells.size'),28);

function giveReal(ch,key,modeName,lesson,pause,open,gap){
 setup(key);
 run('$("decoderPause").value='+JSON.stringify(pause)+';setMode('+JSON.stringify(modeName)+');$("lesson").value='+JSON.stringify(lesson)+';toggleTree('+open+');');
 const code=run('MORSE['+JSON.stringify(ch)+']');
 const wait=run('charPauseMs()');
 for(const [i,el] of [...code].entries()){
  const duration=el==='.'?60:180;
  if(key==='straight'||key==='bug'){
   state(true,false);t(duration);state(false,false);
  }else{
   state(el==='.',el==='-');t(10);state(false,false);t(duration-10);
  }
  if(open){
   assert.equal(els.get('treeCandidate').textContent,run('DECODE[pending]||(treePrefixes.has(pending)?"…":"×")'),key+' '+ch);
   assert.equal(els.get('treeLedStrip').children.length,i+1);
  }
  if(i<code.length-1){
   t(gap);assert.equal(run('decoded'),'',pause+' prematurely split '+ch+' at '+(i+1));
  }else{
   t(wait-1);assert.equal(run('decoded'),'',pause+' confirmed early');
   t(2);
  }
 }
 assert.equal(run('decoded.trim()'),ch,[key,modeName,lesson,pause,open,ch].join(' / '));
 if(open){
  assert.equal(els.get('treeLastChar').textContent,ch);
  if(!/[A-Z]/.test(ch))assert.ok(run('treeSpecialCells.get('+JSON.stringify(ch)+').classList.contains("current")'));
 }
}
let regressionCount=0;
// Every supported character with every keyer, both TX modes, card open/closed,
// all three pause choices. Learner gaps deliberately exceed the old 150 ms.
for(const key of ['straight','bug','single','a','b','ult'])
 for(const m of ['tx','free'])
  for(const open of [false,true])
   for(const [pause,gap] of [['standard',60],['learn',350],['slow',900]])
    for(const ch of allCodes){giveReal(ch,key,m,'all',pause,open,gap);regressionCount++;}
console.log('PASS:',regressionCount,'getaktete Zeicheneingaben (54 Zeichen, alle 6 Tastentypen, beide Gebemodi, Karte auf/zu, 3 Pausenprofile).');

// Every training selection is accepted by the same decoder, even when the
// exercise target only contains a subset of the alphabet.
const lessons=['koch','letters','numbers','mixed','symbols','all','calls','own','q','qso','custom'];
let lessonCount=0;
run('selectCall("OE5GTE")');
for(const lesson of lessons){
 run('$("lesson").value='+JSON.stringify(lesson)+';$("groups").value=8;$("koch").value=54;$("custom").value=ALL;');
 const exercise=run('makeExercise()');
 assert.ok(exercise&&run('normal('+JSON.stringify(exercise)+')')===exercise,lesson);
 if(lesson==='letters')assert.match(exercise,/^[A-Z ]+$/);
 if(lesson==='numbers')assert.match(exercise,/^[0-9 ]+$/);
 if(lesson==='symbols')assert.ok([...exercise].every(c=>c===' '||run('SYMBOLS').includes(c)));
 if(lesson==='custom')assert.equal(exercise,allSymbols);
 for(const ch of allCodes){giveReal(ch,'b','tx',lesson,'learn',true,350);lessonCount++;}
}
console.log('PASS:',lessonCount,'getaktete Zeicheneingaben über alle 11 Übungsarten; Übungsgenerator und Zeichenfilter.');

// Reproduce the old regression: a stalled UI timer must not split a held
// paddle's repeated elements, even in standard CW mode.
setup('b');run('toggleTree(true)');state(true,false);
for(let i=0;i<4;i++){t(60);t(270);assert.equal(run('decoded'),'');assert.equal(run('pending.length'),i+1);}
t(10);state(false,false);t(50);t(180);assert.equal(run('decoded.trim()'),'5');
setup('b');state(true,false);t(270);assert.equal(run('decoded'),'');assert.equal(run('pending'),'.');
t(60);state(false,false);t(60);t(180);assert.equal(run('decoded.trim()'),'I');
// A new key press after a genuine long silence remains a new character.
setup('b');state(true,false);t(10);state(false,false);t(50);now+=220;
state(true,false);assert.equal(run('decoded'),'E');t(10);state(false,false);t(50);t(180);
assert.equal(run('decoded.trim()'),'EE');
// The immediate confirmation control works as an alternative to waiting.
setup('straight');run('$("decoderPause").value="learn";');state(true,false);t(60);state(false,false);
assert.equal(run('decoded'),'');run('$("finishChar").onclick()');assert.equal(run('decoded'),'E');
console.log('PASS: reproduzierte Timer-Verzögerung, gehaltene Paddle-Folge, echte Zeichenpause, Sofortbestätigung.');

// A delayed display frame cannot truncate or change the decoded character.
setup('b');run('toggleTree(true);$("decoderPause").value="learn";');
const frames=[];ctx.requestAnimationFrame=fn=>frames.push(fn);
for(let i=0;i<5;i++){state(true,false);t(10);state(false,false);t(50);t(i===4?651:350);}
assert.equal(run('decoded.trim()'),'5');
assert.equal(frames.length,1);frames.shift()();assert.equal(els.get('treeLastChar').textContent,'5');
delete ctx.requestAnimationFrame;
// DIT/DAH swap changes physical inputs, not the on-screen paddles. The
// on-screen paddle controls and monitor-only mode must work without scoring.
setup('b');run('$("swap").checked=true');state(true,false);t(10);state(false,false);t(170);t(180);assert.equal(run('decoded.trim()'),'T');
run('$("swap").checked=false');
setup('straight');run('$("monitorOnly").checked=true;$("monitorOnly").onchange()');state(true,false);t(60);state(false,false);t(180);assert.equal(run('decoded'),'');
run('$("monitorOnly").checked=false;$("monitorOnly").onchange()');
ctx.event={preventDefault(){},pointerId:1};run('$("ditPad").onpointerdown(event)');t(60);run('$("ditPad").onpointerup()');t(180);assert.equal(run('decoded.trim()'),'E');
setup('straight');run('$("decoderPause").value="learn"');state(true,false);t(60);state(false,false);t(700);assert.equal(run('decoded'),'E');
t(500);assert.equal(run('decoded'),'E ');state(true,false);t(180);state(false,false);t(651);assert.equal(run('decoded'),'E T');
console.log('PASS: verzögerte Kartenzeichnung, DIT/DAH-Tausch, Bildschirmtasten, Anschlusstest, Wortabstände.');

// Simulate keyboard learning using actual KeyboardEvent-like objects, including
// the numeric keypad and a layout-specific printed key.
function keyEvt(code,key){return {code,key,repeat:false,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};}
setup('b');run('$("learnDit").onclick()');let e=keyEvt('Numpad1','1');ctx.event=e;run('keyEvent(event,true)');assert.ok(e.defaultPrevented);run('keyEvent(event,false)');
assert.equal(els.get('ditKey').value,'Numpad1');
run('$("learnDah").onclick()');e=keyEvt('Numpad2','2');ctx.event=e;run('keyEvent(event,true);keyEvent(event,false)');
assert.equal(els.get('dahKey').value,'Numpad2');
assert.equal(JSON.parse(storage.get('oe5gte.keyLabels')).Numpad1,'1');
ctx.event=keyEvt('Numpad1','1');run('keyEvent(event,true)');t(10);run('keyEvent(event,false)');t(50);t(180);
assert.equal(run('decoded.trim()'),'E');
run('setMode("rx")');mock.document.activeElement=els.get('answer');
e=keyEvt('Numpad1','1');ctx.event=e;run('keyEvent(event,true)');assert.equal(e.defaultPrevented,false);
mock.document.activeElement=new Element();
console.log('PASS: physische Tastenzuordnung, Nummernblock, native Texteingabe im Hörtraining.');

// Simulated browser APIs for audio playback, gamepad, USB/COM adapter,
// microphone two-tone adapter, import/export. This is not a hardware test.
class FakeParam{
 constructor(){this.value=0;}
 setTargetAtTime(v){this.value=v;} cancelScheduledValues(){}
}
let audioFrequencies={},madeSources=[],stoppedTracks=0;
class FakeAudio{
 constructor(){this.state='running';this.destination={};this.sampleRate=48000;}
 get currentTime(){return now/1000;}
 async resume(){this.state='running';}
 createGain(){return {gain:new FakeParam(),connect(x){return x;}};}
 createOscillator(){return {frequency:new FakeParam(),connect(x){return x;},start(){},stop(){}};}
 createBuffer(channels,length,rate){const data=new Float32Array(length);return {duration:length/rate,getChannelData(){return data;}};}
 createBufferSource(){const o={buffer:null,connect(){},start(t,offset){this.offset=offset;this.started=true},stop(){this.stopped=true;this.onended?.();}};madeSources.push(o);return o;}
 createMediaStreamSource(){return {connect(){},disconnect(){}};}
 createAnalyser(){return {fftSize:1024,frequencyBinCount:512,smoothingTimeConstant:0,getFloatFrequencyData(out){out.fill(-90);for(const [freq,level] of Object.entries(audioFrequencies))out[Math.round(Number(freq)*1024/48000)]=level;}};}
}
mock.window.AudioContext=FakeAudio;
let gamepads=[];
mock.navigator.getGamepads=()=>gamepads;
mock.navigator.mediaDevices={enumerateDevices:async()=>[{kind:'audioinput',label:'Simulierter Eingang',deviceId:'mic1'}],getUserMedia:async()=>({getTracks:()=>[{stop(){stoppedTracks++;}}]})};
const runAsync=s=>Promise.resolve(run(s));
(async()=>{
 // Audio planning and actual RX control callbacks; all symbols roundtrip.
 run('setMode("rx");$("lesson").value="custom";$("custom").value=ALL;$("wpm").value=20;$("eff").value=12;');
 await runAsync('$("newRx").onclick()');
 assert.ok(run('rx&&rx.buffer.duration>0'));
 assert.equal(run('exercise'),allSymbols);
 assert.ok(madeSources.at(-1).started);
 t(500);run('$("pause").onclick()');assert.equal(run('rx.paused'),true);
 const offset=run('rx.offset');run('$("pause").onclick()');assert.equal(run('rx.paused'),false);assert.equal(madeSources.at(-1).offset,offset);
 await runAsync('$("replay").onclick()');assert.equal(madeSources.at(-1).offset,0);
 run('$("reveal").onclick()');assert.equal(els.get('solutionText').textContent,allSymbols);
 run('$("stopRx").onclick()');assert.equal(run('rx'),null);
 // Whole exercise score uses all characters, even punctuation and digits.
 await runAsync('$("newRx").onclick()');run('$("answer").value=ALL;$("scoreRx").onclick()');
 assert.equal(els.get('accuracy').textContent,'100 %');
 assert.equal(Number(els.get('correct').textContent),54);
 await runAsync('$("testTone").onclick()');
 run('$("noise").checked=true;$("qrm").checked=true');
 assert.ok(run('rxBuffer(plan("5?",20,20),audioCtx).getChannelData(0).some(x=>x!==0)'));
 run('$("noise").checked=false;$("qrm").checked=false');
 // RX generation and playback through every exercise selection, not just custom.
 for(const lesson of lessons){
  run('setMode("rx");$("lesson").value='+JSON.stringify(lesson)+';$("custom").value=ALL;$("groups").value=2;$("koch").value=54;');
  await runAsync('$("newRx").onclick()');assert.ok(run('rx&&rx.buffer.duration>0'));
  run('$("answer").value=exercise;$("scoreRx").onclick()');assert.equal(els.get('accuracy').textContent,'100 %');
 }
 console.log('PASS: Hörwiedergabe und Auswertung aller 11 Übungsarten.');
 // Version 1.7: pure timeline tests covering every supported character,
 // element starts, signal and gaps at three speeds and Farnsworth settings.
 let visualToneChecks=0;
 for(const [w,e] of [[5,5],[20,12],[60,60]]){
  const pp=run('plan(ALL+'+JSON.stringify(' R 5?')+','+w+','+e+')');
  assert.equal(pp.characters.length,57);
  assert.equal(pp.tones.length,pp.characters.reduce((n,c)=>n+c.code.length,0));
  assert.equal(run('visualFrameAt(plan(ALL,20,12),0)'),null);
  for(const [i,c] of pp.characters.entries()){
   assert.equal(c.ch,pp.text[c.textIndex]);
   assert.equal(c.code,run('MORSE['+JSON.stringify(c.ch)+']'));
   for(const [j,m] of c.elements.entries()){
    ctx.testPlan=pp;ctx.testTime=m.start+m.d/2;
    const frame=run('visualFrameAt(testPlan,testTime)');
    assert.equal(frame.ch,c.ch);assert.equal(frame.index,i+1);assert.equal(frame.active,j);assert.equal(frame.started,j+1);
    assert.equal(frame.heard,pp.text.slice(0,c.textIndex).trimEnd());
    if(j<c.elements.length-1){
     ctx.testTime=m.start+m.d+(c.elements[j+1].start-m.start-m.d)/2;
     assert.equal(run('visualFrameAt(testPlan,testTime).active'),-1);
    }
    visualToneChecks++;
   }
   ctx.testTime=c.end+1e-6;
   const complete=run('visualFrameAt(testPlan,testTime)');
   assert.equal(complete.complete,true);assert.equal(complete.heard,pp.text.slice(0,c.textIndex+1).trimEnd());
  }
 }
 console.log('PASS:',visualToneChecks,'synchronisierte Tonelemente bei 5, 20/12 und 60 WPM inklusive Pausen, Zeichenposition und gehörtem Text.');

 // Actual listening controls and display for both distinct methods.
 run('setMode("rx");$("rxWrite").onclick()');
 assert.equal(run('rxKind'),'write');assert.equal(els.get('rxAnswerField').hidden,false);
 assert.equal(els.get('rxVisualPanel').hidden,true);
 run('$("rxSee").onclick();toggleTree(true);$("lesson").value="custom";$("custom").value="R5? T";$("wpm").value=20;$("eff").value=12;');
 assert.equal(run('rxKind'),'visual');assert.equal(els.get('rxAnswerField').hidden,true);
 assert.equal(els.get('rxScoreActions').hidden,true);assert.equal(els.get('rxVisualPanel').hidden,false);
 assert.equal(JSON.parse(storage.get('oe5gte.rx.kind')),'visual');
 const beforeHistory=run('history.length');
 await runAsync('$("newRx").onclick()');
 assert.equal(els.get('rxVisualChar').textContent,'–');
 // Use the fake AudioContext clock to move through real playback positions.
 function seekVisual(elapsed){now=Math.round((run('rx.start-rx.offset')+elapsed)*1000);run('refreshRxVisual()');}
 const vp=run('rx.plan');
 let r=vp.characters[0];
 seekVisual(r.elements[0].start+r.elements[0].d/2);
 assert.equal(els.get('rxVisualChar').textContent,'R');
 assert.equal(els.get('rxVisualCode').textContent,'·−·');
 assert.equal(els.get('rxVisualLeds').children.length,3);
 assert.match(els.get('rxVisualLeds').children[0].className,/active/);
 assert.equal(els.get('rxVisualLeds').children[1].className,'rx-visual-element');
 assert.equal(run('getTreeState().candidate'),'R');assert.equal(run('getTreeState().code'),'.');
 seekVisual(r.elements[1].start+r.elements[1].d/2);
 assert.equal(els.get('rxVisualSignal').textContent,'Strich klingt');
 assert.match(els.get('rxVisualLeds').children[1].className,/active/);
 assert.equal(els.get('rxVisualLeds').children[0].className,'rx-visual-element heard');
 assert.equal(run('getTreeState().code'),'.-');
 // Pausing prevents advancing the visual even if the device clock advances.
 run('$("pause").onclick()');const pausedOffset=run('rx.offset');
 assert.equal(els.get('rxVisualSignal').textContent,'Pausiert');
 now+=2000;run('refreshRxVisual()');assert.equal(els.get('rxVisualChar').textContent,'R');
 assert.equal(run('rx.offset'),pausedOffset);assert.equal(run('getTreeState().signal'),false);
 run('$("pause").onclick()');assert.equal(run('rx.offset'),pausedOffset);
 // For every mark, the displayed full code remains the actual character's
 // code even though the optional map follows the progressively heard prefix.
 for(const c of vp.characters){
  for(const [j,mark] of c.elements.entries()){
   seekVisual(mark.start+mark.d/2);
   assert.equal(els.get('rxVisualChar').textContent,c.ch);
   assert.equal(els.get('rxVisualCode').textContent,c.code.replace(/\./g,'·').replace(/-/g,'−'));
   assert.equal(els.get('rxVisualLeds').children.length,c.code.length);
   assert.match(els.get('rxVisualLeds').children[j].className,/active/);
   assert.equal(run('getTreeState().code'),c.code.slice(0,j+1));
  }
  seekVisual(c.end+.004);
  assert.equal(run('rxVisualCurrent.complete'),true);
 }
 assert.equal(els.get('rxVisualHeard').textContent,'R5? T');
 run('$("scoreRx").onclick();$("reveal").onclick()');
 assert.equal(run('history.length'),beforeHistory);assert.equal(run('revealed'),false);
 // The output timestamp is honored if the browser supplies a valid clock.
 run('audioCtx.getOutputTimestamp=()=>({contextTime:audioCtx.currentTime-.03,performanceTime:performance.now()})');
 assert.ok(Math.abs(run('playbackPosition(rx,false)-playbackPosition(rx,true)')-.03)<.002);
 run('delete audioCtx.getOutputTimestamp');
 // End/replay/stop and switching back to exam mode must never leak answers.
 madeSources.at(-1).onended();
 assert.equal(run('rx'),null);assert.equal(els.get('rxVisualChar').textContent,'T');
 assert.equal(els.get('rxVisualSignal').textContent,'Wiedergabe beendet');
 await runAsync('$("replay").onclick()');assert.equal(els.get('rxVisualChar').textContent,'–');
 run('$("stopRx").onclick()');assert.equal(els.get('rxVisualChar').textContent,'–');
 assert.equal(run('rx'),null);
 // Visual playback using every training selection and all 54 symbols.
 let rxVisualLessonCount=0;
 for(const lesson of lessons){
  run('setMode("rx");$("lesson").value='+JSON.stringify(lesson)+';$("custom").value=ALL;$("groups").value=2;$("koch").value=54;');
  await runAsync('$("newRx").onclick()');
  const current=run('rx.plan');
  for(const c of current.characters){seekVisual(c.elements[0].start+c.elements[0].d/2);assert.equal(els.get('rxVisualChar').textContent,c.ch);}
  if(lesson==='custom')assert.equal(current.characters.length,54);
  rxVisualLessonCount++;
 }
 run('$("rxWrite").onclick()');assert.equal(run('rx'),null);
 assert.equal(els.get('rxAnswerField').hidden,false);assert.equal(els.get('rxVisualPanel').hidden,true);
 assert.equal(els.get('rxScoreActions').hidden,false);
 assert.equal(run('getTreeState().candidate'),'—');
 assert.equal(els.get('rxVisualChar').textContent,'–');assert.equal(run('exercise'),'');
 run('$("lesson").value="custom";$("custom").value="5?";');
 await runAsync('$("newRx").onclick()');run('$("answer").value="5?";$("scoreRx").onclick()');
 assert.equal(els.get('accuracy').textContent,'100 %');
 console.log('PASS: Hörtraining 1 und 2 getrennt,',rxVisualLessonCount,'visuelle Übungsarten, LED-Zustand, Pause/Fortsetzen/Wiederholen/Stopp/Ende, Ausgabeuhr, Karten-Synchronisation, keine Prüfungsdaten oder Lösung im falschen Modus.');

 // Version 1.7: exact character counts, repeats and scoring in both RX methods.
 const random=['koch','letters','numbers','mixed','symbols','all'];
 let countChecks=0,repeatToneChecks=0,repeatLessonChecks=0;
 for(const method of ['write','visual']){
  run('setMode("rx");setRxKind('+JSON.stringify(method)+');');
  for(const lesson of random){
   for(const count of [1,5,7,40,200]){
    run('$("lesson").value='+JSON.stringify(lesson)+';$("koch").value=54;$("rxCount").value='+count+';$("rxRepeat").value=3;updateSettings()');
    assert.equal(els.get('groupsField').hidden,true);
    assert.equal(els.get('rxCountField').hidden,false);
    assert.equal(els.get('rxRepeatField').hidden,false);
    const generated=run('makeExercise()');
    assert.equal(generated.replace(/ /g,'').length,count);
    assert.ok(generated.split(' ').every(g=>g.length<=5));
    assert.ok(els.get('rxRepeatHint').textContent.includes(String(count*3)+' gesendete Zeichen'));
    countChecks++;
   }
  }
  for(const lesson of ['calls','own','q','qso','custom']){
   run('$("lesson").value='+JSON.stringify(lesson)+';updateSettings()');
   assert.equal(els.get('rxCountField').hidden,true);
   assert.equal(els.get('rxRepeatField').hidden,false);
   assert.equal(els.get('groupsField').hidden,['qso','custom'].includes(lesson));
  }
 }
 run('$("rxCount").value="";$("rxRepeat").value="";');
 assert.equal(run('rxCountValue()'),40);assert.equal(run('rxRepeatValue()'),1);
 run('$("rxCount").value=-8;$("rxRepeat").value=100;');
 assert.equal(run('rxCountValue()'),1);assert.equal(run('rxRepeatValue()'),10);
 run('$("rxCount").value=999;$("rxRepeat").value=2.6;');
 assert.equal(run('rxCountValue()'),200);assert.equal(run('rxRepeatValue()'),3);
 for(const id of ['rxCount','rxRepeat'])for(const fn of els.get(id).events.change)fn();
 assert.equal(els.get('rxCount').value,'200');assert.equal(els.get('rxRepeat').value,'3');
 assert.equal(JSON.parse(storage.get('oe5gte.settings')).rxRepeat,'3');
 assert.equal(JSON.parse(storage.get('oe5gte.settings')).rxCount,'200');
 // Compare all characters and all tone intervals with an independent expansion.
 for(const [w,e] of [[5,5],[20,12],[60,60]]){
  for(const repeats of [2,3,10]){
   const pp=run('plan(ALL+'+JSON.stringify(' RR')+','+w+','+e+','+repeats+')');
   const base=pp.text.replace(/ /g,'');
   const expected=[...base].flatMap(ch=>Array(repeats).fill(ch)).join('');
   assert.equal(pp.characters.map(c=>c.ch).join(''),expected);
   assert.equal(pp.total,base.length);assert.equal(pp.repeat,repeats);
   const spacing=run('timing('+w+','+e+').spacing');
   for(const [i,c] of pp.characters.entries()){
    const logical=Math.floor(i/repeats)+1,rep=i%repeats+1;
    assert.equal(c.baseIndex,logical);assert.equal(c.repeatIndex,rep);
    assert.equal(c.repeatTotal,repeats);assert.equal(c.ch,pp.text[c.textIndex]);
    if(i>0){
     const prev=pp.characters[i-1];
     const gap=prev.baseIndex===c.baseIndex?3:c.textIndex-prev.textIndex>1?11:7;
     assert.ok(Math.abs((c.start-prev.end)-gap*spacing)<1e-7);
    }
    for(const [j,m] of c.elements.entries()){
     ctx.testPlan=pp;ctx.testTime=m.start+m.d/2;
     const f=run('visualFrameAt(testPlan,testTime)');
     assert.equal(f.index,logical);assert.equal(f.total,base.length);
     assert.equal(f.repeatIndex,rep);assert.equal(f.repeatTotal,repeats);
     assert.equal(f.ch,c.ch);assert.equal(f.active,j);assert.equal(f.started,j+1);
     repeatToneChecks++;
    }
    ctx.testTime=c.end+1e-7;
    const complete=run('visualFrameAt(testPlan,testTime)');
    assert.equal(complete.heard,pp.text.slice(0,c.textIndex+(rep===repeats?1:0)).trimEnd());
   }
  }
 }
 // Repeated audio for all lessons in both methods, exact original text as solution.
 for(const method of ['write','visual']){
  run('setMode("rx");setRxKind('+JSON.stringify(method)+');$("wpm").value=60;$("eff").value=60;');
  for(const lesson of lessons){
   run('$("lesson").value='+JSON.stringify(lesson)+';$("custom").value="R5? T";$("groups").value=1;$("rxCount").value=5;$("rxRepeat").value=3;updateSettings()');
   await runAsync('$("newRx").onclick()');
   const pp=run('rx.plan'),base=run('exercise').replace(/ /g,'');
   assert.equal(pp.total,base.length);
   assert.equal(pp.characters.length,base.length*3);
   assert.equal(pp.characters.map(c=>c.ch).join(''),[...base].map(ch=>ch.repeat(3)).join(''));
   if(method==='write'){
    run('$("answer").value=exercise;$("scoreRx").onclick()');
    assert.equal(els.get('accuracy').textContent,'100 %');
    assert.equal(Number(els.get('correct').textContent),base.length);
   }else{
    const first=pp.characters[0],second=pp.characters[1],third=pp.characters[2];
    seekVisual(first.elements[0].start+first.elements[0].d/2);
    assert.equal(els.get('rxVisualCount').textContent,'Zeichen 1 / '+base.length+' · Wiederholung 1 / 3');
    seekVisual(second.elements[0].start+second.elements[0].d/2);
    assert.equal(els.get('rxVisualCount').textContent,'Zeichen 1 / '+base.length+' · Wiederholung 2 / 3');
    assert.match(els.get('rxVisualLeds').children[0].className,/active/);
    assert.equal(els.get('rxVisualHeard').textContent,'–');
    seekVisual(third.end+.002);
    assert.equal(els.get('rxVisualHeard').textContent,base[0]);
    assert.equal(els.get('rxVisualCount').textContent,'Zeichen 1 / '+base.length+' · Wiederholung 3 / 3');
    run('$("stopRx").onclick()');
   }
   repeatLessonChecks++;
  }
 }
 // Replay keeps the same original sequence and repeat count, even after settings change.
 run('setMode("rx");setRxKind("visual");$("lesson").value="custom";$("custom").value="RR5?";$("rxRepeat").value=3;');
 await runAsync('$("newRx").onclick()');
 const oldText=run('exercise');const oldPlan=run('rx.plan');
 seekVisual(oldPlan.characters[1].elements[0].start+oldPlan.characters[1].elements[0].d/2);
 run('$("pause").onclick()');
 const repeatLabel=els.get('rxVisualCount').textContent;now+=1500;
 run('refreshRxVisual()');assert.equal(els.get('rxVisualCount').textContent,repeatLabel);
 run('$("pause").onclick()');
 run('$("rxRepeat").value=2;$("custom").value="ET";updateSettings()');
 await runAsync('$("replay").onclick()');
 assert.equal(run('exercise'),oldText);assert.equal(run('rx.plan.repeat'),3);
 assert.equal(run('rx.plan.characters.length'),12);
 await runAsync('$("newRx").onclick()');
 assert.equal(run('exercise'),'ET');assert.equal(run('rx.plan.repeat'),2);
 assert.equal(run('rx.plan.characters.length'),4);
 run('$("rxWrite").onclick()');
 assert.equal(run('exercise'),'');assert.equal(run('rx'),null);
 assert.equal(run('rxRepeatValue()'),2);
 await runAsync('$("newRx").onclick()');run('$("reveal").onclick()');
 assert.equal(els.get('solutionText').textContent,'ET');
 run('$("answer").value="ET";$("scoreRx").onclick()');
 assert.equal(els.get('accuracy').textContent,'100 %');
 // RX-only controls and count must not change TX groups or free CW.
 run('setMode("tx");$("lesson").value="letters";$("groups").value=2;$("rxCount").value=1;updateSettings()');
 assert.equal(els.get('rxCountField').hidden,true);assert.equal(els.get('rxRepeatField').hidden,true);
 assert.equal(els.get('groupsField').hidden,false);assert.equal(run('makeExercise().replace(/ /g,"").length'),10);
 run('setMode("free")');assert.equal(els.get('exerciseControls').hidden,true);
 // Restore standard settings for the remainder of the regression tests.
 run('$("rxRepeat").value=1;$("rxCount").value=40;$("wpm").value=20;$("eff").value=12;updateSettings()');
 console.log('PASS:',countChecks,'exakte Zeichenanzahl-Tests,',repeatToneChecks,'Tonelemente mit Wiederholungen,',repeatLessonChecks,'Übungsabläufe in beiden Hörtrainings. Begrenzung, Speicherung, Zeichenpausen, LED-Zähler, Pause, Replay, Eingabe einmal und TX-Unabhängigkeit geprüft.');

 // Fresh TX button, real score, reset and race prevention.
 run('setMode("tx");$("lesson").value="custom";$("custom").value="5?";');
 await runAsync('$("newTx").onclick()');assert.equal(els.get('target').textContent,'5?');
 run('decoded="5?";$("scoreTx").onclick()');assert.equal(els.get('accuracy').textContent,'100 %');
 run('$("clearTx").onclick()');assert.equal(run('decoded'),'');
 run('setMode("rx");$("lesson").value="custom";$("custom").value="ET";');
 await runAsync('Promise.all([playRx(true),Promise.resolve(setMode("free"))])');assert.equal(run('rx'),null);
 // TXT file import and CSV content.
 els.get('file').files=[{slice(){return {text:async()=>allSymbols}}}];
 await runAsync('$("file").onchange()');assert.equal(els.get('custom').value,allSymbols);
 let csvBlob;ctx.URL={createObjectURL(blob){csvBlob=blob;return 'blob:test';},revokeObjectURL(){}};
 run('$("exportStats").onclick()');assert.ok((await csvBlob.text()).includes('Genauigkeit Prozent'));
 // Gamepad: start from safe fake device, exercise both contacts.
 setup('straight');run('$("source").value="gamepad";');
 gamepads=[{index:0,id:'Fake pad',buttons:[{pressed:false},{pressed:false}]}];
 run('scanGames()');els.get('gamepadId').value='0';
 const gameTick=intervals.find(i=>i.ms===8).fn;
 gamepads[0].buttons[0].pressed=true;gameTick();t(60);gamepads[0].buttons[0].pressed=false;gameTick();t(180);
 assert.equal(run('decoded.trim()'),'E');
 gamepads[0].buttons[1].pressed=true;gameTick();t(180);gamepads[0].buttons[1].pressed=false;gameTick();t(180);
 assert.equal(run('decoded.trim()'),'ET');
 // Audio adapter: mock two frequency bins, threshold, calibration, disconnect.
 setup('straight');run('$("source").value="audio";$("ditHz").value=1200;$("dahHz").value=1800;$("threshold").value=-45;');
 await runAsync('$("connectAudio").onclick()');assert.ok(run('analyser!==null'));
 const audioTick=intervals.find(i=>i.ms===12).fn;
 audioFrequencies={1200:-20};audioTick();t(60);audioFrequencies={};audioTick();t(180);assert.equal(run('decoded.trim()'),'E');
 audioFrequencies={1800:-20};audioTick();t(180);audioFrequencies={};audioTick();t(180);assert.equal(run('decoded.trim()'),'ET');
 run('$("calibrate").onclick()');t(2100);audioTick();assert.equal(run('calibrateUntil'),0);
 run('disconnectAudio()');assert.ok(stoppedTracks>0);assert.equal(run('analyser'),null);
 console.log('PASS: simuliertes WebAudio, RX Start/Pause/Fortsetzen/Wiederholen/Stopp/Lösung/Auswertung, TX Start/Auswertung, Moduswechsel, Testton, QRN/QRM, TXT, CSV, Gamepad und Zweiton-Adapter.');

 // Local COM API test with mocked responses and timestamps; no real COM port.
 const calls=[];
 const fakeFetch=async(url,args)=>{
  calls.push({url,args});
  const data=url==='ports'?{ports:['COM7']}:
      url.startsWith('open?')?{connected:true,dit:false,dah:false,events:[]}:
      url==='state'?{connected:true,dit:false,dah:false,events:[]}:{};
  return {ok:true,json:async()=>data};
 };
 const comCtx=vm.createContext({...mock,location:{protocol:'http:',hostname:'127.0.0.1',pathname:'/token/'},fetch:fakeFetch});
 vm.runInContext(code,comCtx);
 const cr=s=>vm.runInContext(s,comCtx);
 cr('setMode("free");$("decoderPause").value="standard";$("keyType").value="straight";$("wpm").value=20;$("source").value="com";');
 await cr('scanCom()');els.get('comPort').value='COM7';
 await cr('$("connectCom").onclick()');assert.equal(cr('comActive'),true);
 await cr('pollCom(sourceGeneration,{connected:true,dit:false,dah:false,events:[{t:100,dit:true,dah:false},{t:160,dit:false,dah:false}]})');
 now+=180;cr('tick()');assert.equal(cr('decoded.trim()'),'E');
 cr('disconnectCom()');assert.equal(cr('comActive'),false);assert.ok(calls.some(c=>c.url==='close'));
 assert.ok(calls.every(c=>c.args.method==='POST'&&c.args.headers['X-OE5GTE']==='trainer'));
 console.log('PASS: simulierte lokale COM-Port-Suche/Verbindung, Zeitstempelkontakt, Trennung, API-Header.');
 const reloadContext=vm.createContext({...mock,localStorage:{getItem:k=>profileSnapshot.get(k)||null,setItem:(k,v)=>profileSnapshot.set(k,v)}});
 vm.runInContext(code,reloadContext);
 assert.equal(vm.runInContext('myCall',reloadContext),'DL1XYZ');
 assert.equal(vm.runInContext('history.length',reloadContext),1);
 console.log('PASS: Rufzeichen und Statistik nach simulierter Neuinitialisierung.');
 console.log('GESAMT: alle automatisierten Tests bestanden. Keine reale Windows-/Hardware-Abnahme.');
})().catch(err=>{console.error(err);process.exitCode=1;});
