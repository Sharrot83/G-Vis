/* Kursbibliotek CNC – språk (svenska/engelska) för G-vis, lexikonet och simulatorerna.
   Sidan skrivs på svenska. När engelska är valt översätts texten på sidan med språkpaketen
   (i18n/en-*.js): exakta texter, hela meningar med mönster (rx) och delar av meningar (sub).
   Text som läggs till senare, till exempel meddelanden och menyer, översätts när den dyker upp.
   Kod (kodfältet, G-kod i förklaringar) översätts aldrig. */
(function(){
const KEY='cnc-sprak';
let app=!!(window.__TAURI__||window.__TAURI_INTERNALS__)||/[?&]app=1/.test(location.search);
try{if(app)sessionStorage.setItem('cnc-app','1');else app=sessionStorage.getItem('cnc-app')==='1';}catch(e){}
/* språk: svenska (sidans eget), engelska och norska, danska, finska och tyska. De fyra sista har ett eget paket (i18n/xx.js) för
   gränssnittet. Det som saknas där visas på svenska (norska, danska) eller engelska (finska, tyska).
   lang är grundspråket ('sv' eller 'en') som resten av koden går efter, ui är det valda språket. */
const LANGS=['sv','en','no','da','fi','de'];
let ui=null;try{ui=localStorage.getItem(KEY);}catch(e){}
if(!LANGS.includes(ui)){const n=String(navigator.language||'');ui=!app?'sv':/^sv/i.test(n)?'sv':/^(nb|nn|no)\b/i.test(n)?'no':/^da/i.test(n)?'da':/^fi/i.test(n)?'fi':/^de/i.test(n)?'de':'en';}
const lang=(ui==='en'||ui==='fi'||ui==='de')?'en':'sv';
document.documentElement.lang=ui==='no'?'nb':ui;
const EX=new Map(),EXU=new Map(),RX=[],SUB=[],HTML=[],LX=new Map(),LXU=new Map(),LRX=[],LSUB=[];
const api=window.cncI18n={lang,ui,app,langs:[['sv','Svenska'],['en','English'],['no','Norsk'],['da','Dansk'],['fi','Suomi'],['de','Deutsch']],
  add(p){if(p.exact)for(const k in p.exact){EX.set(k,p.exact[k]);EXU.set(k.toUpperCase(),p.exact[k]);}if(p.rx)RX.push(...p.rx);if(p.sub)SUB.push(...p.sub);if(p.html)HTML.push(...p.html);},
  /* paket för norska, danska, finska och tyska: nycklarna kan vara den svenska eller den engelska texten */
  addL(code,p){if(code!==ui)return;if(p.exact)for(const k in p.exact){LX.set(k,p.exact[k]);LXU.set(k.toUpperCase(),p.exact[k]);}if(p.rx)LRX.push(...p.rx);if(p.sub)LSUB.push(...p.sub);},
  set(l){try{localStorage.setItem(KEY,l);}catch(e){}location.reload();},
  t:s=>ui==='sv'?String(s):tr(String(s))};
window.cncT=api.t;
/* versionen i programmet och kontroll av nyare version (i bakgrunden, högst var tolfte timme) */
const ME=document.currentScript&&document.currentScript.src;
const REPO='Sharrot83/G-Vis',REL='https://github.com/'+REPO+'/releases/latest';
api.releases=REL;
api.version=async function(){if(!app)return null;
  try{if(window.__TAURI__&&window.__TAURI__.app&&window.__TAURI__.app.getVersion)return await window.__TAURI__.app.getVersion();}catch(e){}
  try{const r=await fetch(new URL('../../../version.json',ME||location.href).href,{cache:'no-store'});return (await r.json()).version||null;}catch(e){return null;}};
/* Microsoft Store: uppdateringar sköts av Store, så G-vis söker inte själv efter nya versioner och visar inga nedladdningslänkar */
api.storeP=(app&&window.__TAURI__&&window.__TAURI__.core)?window.__TAURI__.core.invoke('gvis_is_store').catch(()=>false):Promise.resolve(false);
api.storeP.then(v=>{api.store=!!v;if(v)document.documentElement.classList.add('is-store');});
api.latest=async function(force){if(await api.storeP)return null;let c=null;try{c=JSON.parse(localStorage.getItem('gvis-senaste')||'null');}catch(e){}
  // en gång varje gång programmet startas (och annars högst var tolfte timme): annars kunde ett gammalt svar ligga kvar i tolv timmar
  let ses=false;try{ses=sessionStorage.getItem('gvis-kollad')==='1';}catch(e){}
  if(!force&&ses&&c&&Date.now()-c.t<12*3600e3)return c;
  try{const r=await fetch('https://api.github.com/repos/'+REPO+'/releases/latest',{headers:{Accept:'application/vnd.github+json'}});if(!r.ok)throw 0;const j=await r.json();
    c={t:Date.now(),version:String(j.tag_name||'').replace(/^v/i,''),url:j.html_url||REL};try{localStorage.setItem('gvis-senaste',JSON.stringify(c));sessionStorage.setItem('gvis-kollad','1');}catch(e){}return c;}catch(e){return c;}};
api.newer=function(a,b){const p=x=>String(x||'').split(/[.-]/).map(n=>parseInt(n,10)||0);const A=p(a),B=p(b);for(let i=0;i<Math.max(A.length,B.length);i++){if((A[i]||0)>(B[i]||0))return true;if((A[i]||0)<(B[i]||0))return false;}return false;};
/* programmet: en .gvis-fil som öppnats med dubbelklick visas i G-vis. Väntar en fil när en annan sida är öppen
   (startsidan, lexikonet, en simulator) går programmet till G-vis, som hämtar filen. */
if(app&&window.__TAURI__&&window.__TAURI__.core){const T=window.__TAURI__,GV=new URL('../g-vis.html?utanintro=1',ME||location.href).href,onGvis=/\/g-vis\.html$/i.test(location.pathname);
  const go=()=>{location.href=GV;};
  if(!onGvis)T.core.invoke('gvis_has_pending').then(h=>{if(h)go();}).catch(()=>{});
  try{T.event.listen('gvis-open',()=>{if(window.gvOpenPending)window.gvOpenPending();else go();});}catch(e){}}
api.openExternal=function(url){try{if(window.__TAURI__&&window.__TAURI__.opener&&window.__TAURI__.opener.openUrl){window.__TAURI__.opener.openUrl(url);return;}}catch(e){}window.open(url,'_blank','noopener');};

/* programläge (G-vis som program): inga länkar till kurssajten, tillbaka-länkar går till programmets startsida */
if(app){const me=document.currentScript&&document.currentScript.src,home=me?new URL('../../../index.html',me).href:'/index.html';
  document.documentElement.classList.add('is-app');
  const fix=()=>{document.querySelectorAll('a[href]').forEach(a=>{const h=a.getAttribute('href')||'';if(/(^|\/)(material|simulator)\.html(\?|#|$)/.test(h)||/^(\.\.\/)+index\.html$/.test(h)){a.setAttribute('href',home);if(a.title)a.title='Till startsidan';if(a.getAttribute('aria-label'))a.setAttribute('aria-label','Till startsidan');if(/Tillbaka/.test(a.textContent))a.textContent='← Startsida';}});
    document.querySelectorAll('[data-site-only]').forEach(e=>e.remove());
    /* i programmet finns inga flikar: länkar som skulle öppnas i ny flik öppnas i samma fönster */
    document.querySelectorAll('a[target="_blank"]').forEach(a=>{const h=a.getAttribute('href')||'';if(!/^https?:/.test(h))a.removeAttribute('target');});};
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[target="_blank"]');if(a){const h=a.getAttribute('href')||'';if(!/^https?:/.test(h)){e.preventDefault();location.href=a.href;}}},true);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fix);else fix();
  api.home=home;}
function lx(core){let e=LX.get(core);if(e==null){const u=LXU.get(core.toUpperCase());if(u!=null)e=core===core.toUpperCase()?u.toUpperCase():u;}
  if(e==null)for(const [re,rep] of LRX){const mm=core.match(re);if(mm){const x=typeof rep==='function'?rep(...mm):core.replace(re,rep);if(x!==core){e=x;break;}}}
  if(e!=null&&window.__trLog)window.__trLog.set(core,e);return e;}
function tr(s){const m=s.match(/^(\s*)([\s\S]*?)(\s*)$/),core=m[2];if(!core)return s;
  if(ui!=='sv'&&ui!=='en'){let e=lx(core);if(e!=null)return m[1]+e+m[3];
    if(lang==='sv'){if(LSUB.length){let x=core;for(const [re,rep] of LSUB)x=x.replace(re,rep);if(x!==core)return m[1]+x+m[3];}return s;}
    const en=trEN(core);if(en===core)return s;e=lx(en);if(e==null&&LSUB.length){let x=en;for(const [re,rep] of LSUB)x=x.replace(re,rep);e=x;}return m[1]+(e!=null?e:en)+m[3];}
  const e=trEN(core);return e===core?s:m[1]+e+m[3];}
function trEN(core){
  let e=EX.get(core);
  if(e==null){const u=EXU.get(core.toUpperCase());if(u!=null)e=core===core.toUpperCase()?u.toUpperCase():u;}
  if(e==null){for(const [re,rep] of RX){const mm=core.match(re);if(mm){const x=typeof rep==='function'?rep(...mm):core.replace(re,rep);if(x!==core){e=x;break;}}}}
  if(SUB.length&&(e==null||/[åäöÅÄÖ]/.test(e))){let x=e==null?core:e;for(const [re,rep] of SUB)x=x.replace(re,rep);if(x!==core)e=x;}
  if(e!=null&&window.__trLogEN)window.__trLogEN.set(core,e);
  if(e==null&&window.__trMiss&&/[a-zåäö]{3}/i.test(core))window.__trMiss.add(core);
  return e==null?core:e;}
api.tr=tr;
/* språkknapp på sidor som inte har en egen (lexikonet och simulatorerna) */
function langBtn(){if(document.getElementById('rtLang')||document.getElementById('lang')||document.querySelector('[data-lang-btn]')||document.documentElement.hasAttribute('data-no-lang-btn'))return;
  const at=document.querySelector('.lx-top .lx-links')||document.querySelector('a[href$="lexikon.html"]');if(!at)return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-lang-btn','');b.setAttribute('data-noi18n','');b.className='cnc-lang';
  b.textContent=lang==='en'?'🌐 Svenska':'🌐 English';b.title=lang==='en'?'Byt språk till svenska':'Switch language to English';b.onclick=()=>api.set(lang==='en'?'sv':'en');
  b.style.cssText='font:inherit;font-size:13px;padding:4px 10px;margin-left:8px;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;cursor:pointer;opacity:.85';
  if(at.classList&&at.classList.contains('lx-links'))at.appendChild(b);else at.after(b);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',langBtn);else langBtn();
/* i programmet finns inte kurssidorna: tillbaka-länkarna och Simulatorer går till programmets startsida, som i G-vis */
function appBack(){if(!app)return;const home=new URL('../../../index.html',ME||location.href).href,en=lang==='en';
  document.querySelectorAll('.lx-links a[href$="index.html"]').forEach(a=>a.remove());
  document.querySelectorAll('a[href$="material.html"],a[href$="simulator.html"]').forEach(a=>{a.href=home;a.removeAttribute('target');a.setAttribute('data-noi18n','');
    if(a.classList.contains('rt-back')){a.title=en?'Back to the start page':'Tillbaka till startsidan';a.setAttribute('aria-label',a.title);}
    else if(a.closest('.lx-links'))a.remove();   // lexikonets Simulatorer: startsidan finns redan som Tillbaka
    else a.textContent='← '+(en?'Start page':'Startsida');});}
const appBack2=()=>{appBack();setTimeout(appBack,300);setTimeout(appBack,1500);};   // översättningen kan bygga om länkarna, så det görs om en stund senare också
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',appBack2);else appBack2();
if(ui==='sv')return;
const SKIP='script,style,textarea,code,kbd,pre,.code-editor,.src,.k-pre,[data-noi18n],.line-numbers';
const ATTR=['title','aria-label','placeholder','label'];
/* varje text och attribut översätts en gång: det vi själv skrev in rörs inte igen (så kan inget gå runt i en slinga) */
const DONE=new WeakMap();
function node(n){if(n.nodeType===3){const p=n.parentElement;if(!p||p.closest(SKIP))return;const v=n.nodeValue;if(DONE.get(n)===v)return;const t=tr(v);DONE.set(n,t);if(t!==v)n.nodeValue=t;return;}
  if(n.nodeType!==1)return;
  if(n.matches('pre,code')&&window.cncCodeEN&&!(n.parentElement&&n.parentElement.querySelector('textarea'))&&!n.closest('.code-editor')){const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let c;const all=[];while((c=w.nextNode()))all.push(c);
    /* en kommentar kan vara uppdelad i flera textbitar (färgad kod): översätt hela texten och lägg tillbaka bitvis */
    const full=all.map(x=>x.nodeValue).join(''),tf=cncCodeEN(full);if(tf!==full){if(all.length===1){all[0].nodeValue=tf;}else{all.forEach(x=>{const v=cncCodeEN(x.nodeValue);if(v!==x.nodeValue)x.nodeValue=v;});const s2=all.map(x=>x.nodeValue).join('');if(s2!==tf){all[0].nodeValue=tf;for(let k=1;k<all.length;k++)all[k].nodeValue='';}}}
    all.forEach(x=>DONE.set(x,x.nodeValue));return;}
  if(n.matches(SKIP)){if(n.tagName==='TEXTAREA'&&n.placeholder){const t=tr(n.placeholder);if(t!==n.placeholder)n.placeholder=t;}return;}
  let D=DONE.get(n);if(!D){D={};DONE.set(n,D);}
  for(const a of ATTR){const v=n.getAttribute(a);if(v&&D[a]!==v){const t=tr(v);D[a]=t;if(t!==v)n.setAttribute(a,t);}}
  if(n.tagName==='INPUT'&&(n.type==='button'||n.type==='submit')&&n.value){const t=tr(n.value);if(t!==n.value)n.value=t;}
  for(let c=n.firstChild;c;c=c.nextSibling)node(c);}
function run(){if(lang==='en')HTML.forEach(([sel,html])=>{const el=document.querySelector(sel);if(el)el.innerHTML=html;});
  node(document.body);document.title=tr(document.title);
  new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')node(m.target);else if(m.type==='attributes'){const n=m.target,a=m.attributeName;if(n.nodeType!==1||n.closest(SKIP))continue;const v=n.getAttribute(a);let D=DONE.get(n);if(!D){D={};DONE.set(n,D);}if(v&&D[a]!==v){const t=tr(v);D[a]=t;if(t!==v)n.setAttribute(a,t);}}else m.addedNodes.forEach(node);}})
   .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
