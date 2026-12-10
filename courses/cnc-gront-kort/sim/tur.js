/* Rundtur första gången G-vis öppnas (ungefär en minut) och en jämförelse mellan gratisdelen och tilläggen.
   Rundturen visas efter introt och kan visas igen under Hjälp → Rundtur. */
(function(){
const t=s=>(window.cncT||String)(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='gvis-tur';
const $=id=>document.getElementById(id);
const menu=name=>[...document.querySelectorAll('.rt-mt')].find(m=>(m.firstElementChild&&m.firstElementChild.textContent.trim())===t(name));
const STEPS=[
 {el:()=>$('gcode'),h:'Koden',p:'Skriv eller klistra in G-kod här. Du kan också dra in en fil (.nc, .gcode, .tap …) var som helst i fönstret.'},
 {el:()=>$('rtView'),h:'Banan',p:'Banan ritas medan du skriver. Orange är snabbtransport, grönt är matning och blått är bågar. Dra för att flytta, scrolla för att zooma.'},
 {el:()=>$('playBtn'),h:'Spela',p:'Kör programmet och se verktyget röra sig. Singel kör ett block i taget, som på maskinen.'},
 {el:()=>$('cncFrasBtn'),h:'CNC-Fräs i 3D',p:'Slå på för att se ämnet fräsas bort i 3D, med fysik: skärkraft, värme och verktygsbrott.'},
 {el:()=>$('warnIndicator'),h:'Varningar',p:'G-vis kontrollerar programmet: snabbtransport genom materialet, saknad spindelstart, krockar med uppspänningen och mycket mer.'},
 {el:()=>menu('Exempel'),h:'Exempel och galleri',p:'Färdiga program att börja med. I galleriet finns projekt som underlägg, skålar och flänsar, med råämne och verktyg inställda.'},
 {el:()=>menu('Kurser'),h:'Kurser',p:'Lär dig G-kod steg för steg, från första G01 till underprogram. Varje uppgift rättas direkt.'},
 {el:()=>menu('Arkiv'),h:'Spara och dela',p:'Spara som .nc eller .gvis (med verktyg och råämne). Dela som länk skickar programmet till någon annan utan att ladda upp något.'}];
let i=0,O=null;
function place(){if(!O)return;const s=STEPS[i],el=s.el();const C=O.querySelector('.gt-card'),H=O.querySelector('.gt-hole');
  C.querySelector('.gt-n').textContent=(i+1)+' / '+STEPS.length;C.querySelector('h3').textContent=t(s.h);C.querySelector('p').textContent=t(s.p);
  O.querySelector('#gtNext').textContent=t(i===STEPS.length-1?'Klar':'Nästa');O.querySelector('#gtBack').disabled=i===0;
  let r=el&&el.getBoundingClientRect();if(!r||!r.width){H.style.display='none';C.style.left='50%';C.style.top='50%';C.style.transform='translate(-50%,-50%)';return;}
  const pad=6;H.style.display='';Object.assign(H.style,{left:(r.left-pad)+'px',top:(r.top-pad)+'px',width:(r.width+2*pad)+'px',height:(r.height+2*pad)+'px'});
  C.style.transform='';const cw=C.offsetWidth,ch=C.offsetHeight,vw=innerWidth,vh=innerHeight;
  let x=r.right+14,y=r.top;if(x+cw>vw-10){x=r.left-cw-14;}if(x<10){x=Math.min(Math.max(10,r.left),vw-cw-10);y=r.bottom+14;if(y+ch>vh-10)y=r.top-ch-14;}
  if(r.height>vh*.5&&r.width>vw*.35){x=r.left+(r.width-cw)/2;y=r.top+(r.height-ch)/2;}
  C.style.left=Math.max(10,Math.min(x,vw-cw-10))+'px';C.style.top=Math.max(10,Math.min(y,vh-ch-10))+'px';}
function close(done){if(!O)return;O.remove();O=null;removeEventListener('resize',place);document.removeEventListener('keydown',key,true);try{localStorage.setItem(KEY,done?'klar':'hoppad');}catch(e){}}
function key(e){if(!O)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(false);}else if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();next();}else if(e.key==='ArrowLeft'){e.preventDefault();if(i>0){i--;place();}}}
function next(){if(i<STEPS.length-1){i++;place();}else{close(true);if(window.gvToast)gvToast('Klart!','Hjälp → Rundtur visar den igen. Börja gärna med Exempel → Galleri med projekt.',[{l:'Öppna galleriet',pri:1,a:()=>window.gvGalleri&&gvGalleri.win()}],12000);}}
function start(){if(O)return;i=0;O=document.createElement('div');O.className='gt';O.setAttribute('role','dialog');O.setAttribute('aria-modal','true');O.setAttribute('aria-label',t('Rundtur i G-vis'));
  O.innerHTML='<div class="gt-hole"></div><div class="gt-card"><div class="gt-top"><span class="gt-n"></span><button type="button" class="gt-x" aria-label="'+esc(t('Hoppa över'))+'">'+esc(t('Hoppa över'))+'</button></div><h3></h3><p></p><div class="gt-b"><button type="button" id="gtBack">'+esc(t('Tillbaka'))+'</button><button type="button" id="gtNext" class="pri"></button></div></div>';
  document.body.appendChild(O);O.querySelector('.gt-x').onclick=()=>close(false);O.querySelector('#gtNext').onclick=next;O.querySelector('#gtBack').onclick=()=>{if(i>0){i--;place();}};
  addEventListener('resize',place);document.addEventListener('keydown',key,true);place();setTimeout(()=>{const b=O&&O.querySelector('#gtNext');b&&b.focus();},30);}
const css=document.createElement('style');css.textContent=`.gt{position:fixed;inset:0;z-index:960}
.gt-hole{position:fixed;border-radius:8px;box-shadow:0 0 0 9999px rgba(8,11,15,.62);outline:2px solid var(--accent);transition:all .25s ease;pointer-events:none}
.gt-card{position:fixed;width:min(330px,calc(100vw - 20px));background:var(--panel);color:var(--text);border:1.5px solid var(--border);border-radius:10px;box-shadow:0 18px 50px rgba(0,0,0,.45);padding:12px 14px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;transition:left .25s ease,top .25s ease}
.gt-card h3{margin:4px 0 4px;font-size:16px}.gt-card p{margin:0 0 10px}.gt-top{display:flex;justify-content:space-between;align-items:center;color:var(--muted);font-size:12px}
.gt-x{background:none;border:0;color:var(--muted);cursor:pointer;font:inherit;text-decoration:underline}
.gt-b{display:flex;gap:8px;justify-content:flex-end}.gt-b button{font:600 13px system-ui,sans-serif;padding:6px 13px;border:1.5px solid var(--border);border-radius:6px;background:var(--panel2);color:var(--text);cursor:pointer}.gt-b button.pri{background:var(--accent);border-color:var(--accent);color:#fff}.gt-b button:disabled{opacity:.45;cursor:default}
@media (prefers-reduced-motion:reduce){.gt-hole,.gt-card{transition:none}}`;document.head.appendChild(css);
window.gvTour={start};

/* första gången: efter introt, inte i kurser, prov eller när ett delat program eller en fil öppnas */
let seen=null;try{seen=localStorage.getItem(KEY);}catch(e){}
const auto=!seen&&!/[?&]utanintro=1/.test(location.search)&&!/^#g=/.test(location.hash)&&!window.GV_SVARV;
if(auto){let n=0;const wait=()=>{if(++n>240)return;const busy=$('gvSpl')||document.documentElement.classList.contains('rt-kurs');
    if(busy||(window.gvUppg&&gvUppg.active&&gvUppg.active())){setTimeout(wait,500);return;}setTimeout(()=>{if(!$('gvSpl'))start();else wait();},700);};setTimeout(wait,800);}

/* ---------- gratis och tillägg ---------- */
const ROWS=[
 ['G-kod i 2D och 3D, uppspelning och singelblock',1,1,1],['Ämnet fräses i 3D med fysik: kraft, värme och verktygsbrott',1,1,1],['Dialekter: Fanuc, Hass, LinuxCNC, ISO, Mach, GRBL, Marlin, Sinumerik och Heidenhain',1,1,1],
 ['Översättning mellan dialekterna',1,1,1],['Varningar, krockar med uppspänningen och cykeltid',1,1,1],['12 kurser, exempel, galleri med projekt och ritningar',1,1,1],
 ['Lexikon med verktyg, skärdata, G- och M-koder',1,1,1],['Dela som länk och känna igen program från CAM-program',1,1,1],['Trä och skivor bland materialen',1,1,1],
 ['Uppgifter och prov till elever, med tidsgräns och lås',0,1,0],['Rättning med betyg, kommentarer, intyg och CSV',0,1,0],['Uppgiftsbank från kurserna och utskrivna uppgiftsblad',0,1,0],
 ['Svarvläget med kurser, exempel och krockkontroll',0,0,1],['DXF och SVG till G-kod, V-carving, text och skyltar',0,0,1],['Lådor med fingerskarvar, bild till relief och guider',0,0,1],
 ['Uppspänningsblad, kalkyl per detalj och direkt till GRBL över USB',0,0,1]];
function compare(){const ck=v=>v?'<span class="gp-ok" aria-label="'+esc(t('ja'))+'">✓</span>':'<span class="gp-muted" aria-label="'+esc(t('nej'))+'">–</span>';
  const app=!!(window.cncI18n&&cncI18n.app);
  (window.gvWin)('Gratis och tillägg','<p>'+esc(t('Allt i gratisdelen är gratis för alltid, på webben och i programmet. Tilläggen köps en gång i programmet från Microsoft Store.'))+'</p>'
   +'<div style="overflow:auto"><table class="gp-tab" style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="text-align:left;padding:6px">'+esc(t('Funktion'))+'</th><th style="padding:6px">'+esc(t('Gratis'))+'</th><th style="padding:6px">'+esc(t('Lärare'))+'</th><th style="padding:6px">'+esc(t('Verkstad'))+'</th></tr></thead><tbody>'
   +ROWS.map(r=>'<tr><td style="padding:5px 6px;border-top:1px solid var(--border)">'+esc(t(r[0]))+'</td>'+[r[1],r[2]||r[1],r[3]||r[1]].map(v=>'<td style="text-align:center;border-top:1px solid var(--border)">'+ck(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
   +'<p class="gp-muted">'+esc(t(app?'Tilläggen hittar du under Tillägg i menyraden.':'Tilläggen finns i programmet för Windows från Microsoft Store.'))+'</p>'
   +'<div class="gp-btns">'+(app&&window.gvPro?'<button type="button" class="pri" id="gfShop">'+esc(t('Visa tilläggen'))+'</button>':'')+'<button type="button" id="gfOk">'+esc(t('Stäng'))+'</button></div>',{w:640});
  const W=[...document.querySelectorAll('.gp-win')].pop();W.querySelector('#gfOk').onclick=()=>W.close();
  const sh=W.querySelector('#gfShop');if(sh)sh.onclick=()=>{W.close();const m=menu('Tillägg');if(m)m.firstElementChild.click();};}
window.gvCompare=compare;
(window.gvMenuHooks=window.gvMenuHooks||[]).push(L=>{const H=L.find(m=>m.t==='Hjälp');if(!H)return;const i=H.i.findIndex(x=>x.l==='Om G-vis …');
  H.i.splice(i>=0?i:H.i.length,0,{l:'Rundtur',a:start},{l:'Gratis och tillägg …',a:compare});});
if(window.gvMenuRebuild)gvMenuRebuild();
})();
