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
const lang=process.argv[2]||'en';const storage=new Map([['oe5gte.language',JSON.stringify(lang)]]),root=new Element('html');let reloaded=false;
const mock={console,document:{getElementById:id=>{if(!els.has(id))throw Error('ID fehlt: '+id);return els.get(id)},createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,documentElement:root,activeElement:new Element(),addEventListener(){},hidden:false},window:{addEventListener(name,fn){(windowEvents[name]??=[]).push(fn)}},location:{protocol:'file:',hostname:'',pathname:'/Trainer.html',reload(){reloaded=true}},navigator:{getGamepads:()=>[]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout(fn,ms){timeouts.push({fn,ms})},setInterval(fn,ms){intervals.push({fn,ms})},performance:{now:()=>now},alert(s){throw Error(s)},confirm:()=>true,Option:function(t,v){this.text=t;this.value=v},URL,Blob,atob};
const ctx=vm.createContext(mock);
vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);
function t(ms){now+=ms;run('tick()');}
function state(d,a){run('setPhysical('+Boolean(d)+','+Boolean(a)+')');}

const candidates={de:['Hörtraining','bereit','Neue Übung starten …','Tastatur / USB-HID bereit'],en:['Receive training','ready','Start a new exercise …','Keyboard / USB-HID ready'],es:['Entrenamiento de recepción','listo','Inicia un ejercicio nuevo …','Teclado / USB-HID listo'],zh:['抄收训练','就绪','开始新练习…','键盘 / USB-HID 就绪'],hi:['श्रवण प्रशिक्षण','तैयार','नया अभ्यास शुरू करें…','कीबोर्ड / USB-HID तैयार'],ar:['تدريب الاستقبال','جاهز','ابدأ تمريناً جديداً…','لوحة المفاتيح / USB-HID جاهزة']};
const e=candidates[lang];
assert.equal(root.lang,lang);assert.equal(root.dir,lang==='ar'?'rtl':'ltr');assert.equal(els.get('uiLanguage').value,lang);
assert.equal(els.get('modeTitle').textContent,e[0]);assert.equal(els.get('sessionState').textContent,e[1]);assert.equal(els.get('target').textContent,e[2]);assert.equal(els.get('connection').textContent,e[3]);assert.equal(run('Object.keys(MORSE).length'),54);
assert.equal(run('translateUI("Hören (RX)")'),({de:'Hören (RX)',en:'Receive (RX)',es:'Escuchar (RX)',zh:'抄收 (RX)',hi:'सुनें (RX)',ar:'استقبال (RX)'})[lang]);
if(lang!=='de')assert.equal(run('QUICK_GUIDES[uiLanguage].length'),8);
run('setMode("tx")');assert.equal(run('mode'),'tx');assert.equal(run('MORSE["A"]'),'.-');
const next=lang==='en'?'de':'en';els.get('uiLanguage').events.change[0]({target:{value:next}});assert.equal(JSON.parse(storage.get('oe5gte.language')),next);assert(reloaded);
console.log('PASS:',lang,'language, four dynamic messages, safe Morse data, mode switch, persisted selection');
