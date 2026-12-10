/* G-vis: dela program som länk, dra in filer och känna igen program från CAM-program.
   Länken bär programmet i adressens #-del (komprimerat), så inget skickas till någon server. */
(function(){
const t=s=>(window.cncT||String)(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SITE='https://kcgrabbarna.netlify.app/courses/cnc-gront-kort/g-vis.html';

/* ---------- fönster och notiser (samma utseende som tilläggen) ---------- */
if(!document.getElementById('gx-css')){const c=document.createElement('style');c.id='gx-css';c.textContent=`
.gp-win .ed-win-box{width:min(var(--gp-w,760px),96vw);height:auto;max-height:92vh}
.gp-body{padding:14px 16px;overflow:auto;font-size:14px;line-height:1.45}
.gp-body h3{margin:4px 0 8px;font-size:16px}.gp-body h4{margin:14px 0 6px;font-size:14px}.gp-body p{margin:6px 0}.gp-muted{color:var(--muted);font-size:13px}
.gp-body label{display:block;margin:6px 0}.gp-body input[type=text],.gp-body input[type=number],.gp-body textarea,.gp-body select{width:100%;box-sizing:border-box;margin-top:3px;padding:6px 8px;border:1.5px solid var(--border);border-radius:6px;background:var(--panel2);color:var(--text);font:inherit}
.gp-row{display:grid;grid-template-columns:repeat(var(--gp-c,2),minmax(0,1fr));gap:8px 12px}
.gp-btns{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px}
.gp-btns button{font:600 13px system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;padding:7px 13px;border:1.5px solid var(--border);border-radius:6px;background:var(--panel2);color:var(--text);cursor:pointer}
.gp-btns button.pri{background:var(--accent);border-color:var(--accent);color:#fff}
.gp-card{border:1.5px solid var(--border);border-radius:8px;padding:10px 12px;margin:8px 0;background:var(--panel2)}
.gx-toast{position:fixed;right:18px;bottom:18px;z-index:900;max-width:min(440px,calc(100vw - 32px));background:var(--panel);color:var(--text);border:1.5px solid var(--border);border-left:4px solid var(--accent);border-radius:8px;box-shadow:0 14px 40px rgba(0,0,0,.4);padding:11px 36px 11px 14px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}
.gx-toast b{display:block;margin-bottom:2px}.gx-toast .gx-x{position:absolute;right:6px;top:6px;background:none;border:0;color:var(--muted);font-size:15px;cursor:pointer;padding:2px 6px}
.gx-toast .gx-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.gx-toast .gx-b button{font:600 12.5px system-ui,sans-serif;padding:5px 11px;border:1.5px solid var(--border);border-radius:6px;background:var(--panel2);color:var(--text);cursor:pointer}
.gx-toast .gx-b button.pri{background:var(--accent);border-color:var(--accent);color:#fff}
.gx-drop{position:fixed;inset:0;z-index:950;display:none;align-items:center;justify-content:center;background:rgba(10,14,20,.6);pointer-events:none}
.gx-drop.on{display:flex}.gx-drop div{border:3px dashed var(--accent);border-radius:16px;padding:40px 56px;background:var(--panel);color:var(--text);font:600 20px system-ui,sans-serif;text-align:center}
.gx-drop small{display:block;font-weight:400;font-size:14px;color:var(--muted);margin-top:6px}
.gx-code{white-space:pre;overflow:auto;max-height:280px;background:#0b0f14;color:#e6edf3;padding:10px;border-radius:6px;font:12px ui-monospace,monospace;margin:8px 0}
.gx-link{width:100%;box-sizing:border-box;font:12px ui-monospace,monospace;padding:8px;border:1.5px solid var(--border);border-radius:6px;background:var(--panel2);color:var(--text);resize:none;height:84px;word-break:break-all}`;document.head.appendChild(c);}
let zTop=700;
const win=window.gvWin=window.gvWin||function(title,html,o){o=o||{};const W=document.createElement('div');W.className='ed-win gp-win';W.setAttribute('role','dialog');W.setAttribute('aria-modal','true');W.style.zIndex=++zTop;
  W.innerHTML=`<div class="ed-win-box" style="--gp-w:${o.w||560}px"><div class="ed-win-bar"><span>${esc(t(title))}</span><button type="button" class="gp-x" aria-label="${esc(t('Stäng'))}">✕</button></div><div class="gp-body">${html}</div></div>`;
  document.body.appendChild(W);const close=()=>{W.remove();document.removeEventListener('keydown',k,true);if(o.onClose)o.onClose();};
  const k=e=>{if(e.key==='Escape'&&W.isConnected){e.stopPropagation();close();}};document.addEventListener('keydown',k,true);
  W.querySelector('.gp-x').onclick=close;W.addEventListener('mousedown',e=>{if(e.target===W)close();});
  W.close=close;W.q=s=>W.querySelector(s);W.qa=s=>[...W.querySelectorAll(s)];return W;};
let toastEl=null;
const toast=window.gvToast=function(title,text,btns,ms){if(toastEl)toastEl.remove();const T=document.createElement('div');T.className='gx-toast';T.setAttribute('role','status');
  T.innerHTML='<button type="button" class="gx-x" aria-label="'+esc(t('Stäng'))+'">✕</button><b>'+esc(t(title))+'</b><span>'+text+'</span>'+(btns&&btns.length?'<div class="gx-b">'+btns.map((b,i)=>'<button type="button" data-i="'+i+'"'+(b.pri?' class="pri"':'')+'>'+esc(t(b.l))+'</button>').join('')+'</div>':'');
  document.body.appendChild(T);toastEl=T;const close=()=>{T.remove();if(toastEl===T)toastEl=null;};T.querySelector('.gx-x').onclick=close;
  T.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{close();btns[+b.dataset.i].a();});
  if(ms!==0)setTimeout(close,ms||14000);return T;};

/* ---------- råämne från en fil ---------- */
function setStock(x0,x1,y0,y1,ztop,z0){
  Object.assign(stockSize,{auto:false,shape:'square',quadrant:'custom',x0,x1,y0,y1,ztop,z0,width:+(x1-x0).toFixed(3),depth:+(y1-y0).toFixed(3),thickness:+(ztop-z0).toFixed(3)});
  saveJSON('gkodviz_stocksize_v1',stockSize);
  const set=(id,v)=>{const e=document.getElementById(id);if(e){if(e.type==='checkbox')e.checked=v;else e.value=v;}};
  set('cncStockAuto',false);set('cncStockWidth',stockSize.width);set('cncStockDepth',stockSize.depth);set('cncStockThickness',stockSize.thickness);set('cncStockQuadrant','custom');
  try{if(typeof removeStockMesh==='function'&&typeof webgl!=='undefined'&&webgl)removeStockMesh();}catch(e){}
  try{if(stockMode){buildStockGrid();resweepStock(playModel?playModel.total:0);render();}}catch(e){}
  setTimeout(()=>{if(window.ritaInspDraw)window.ritaInspDraw();},0);}
window.gvSetStock=setStock;

/* ---------- dela som länk ---------- */
const b64u={enc:u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');},
  dec:s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}};
async function pipe(u8,stream){const r=new Blob([u8]).stream().pipeThrough(stream);return new Uint8Array(await new Response(r).arrayBuffer());}
async function pack(obj){const u=new TextEncoder().encode(JSON.stringify(obj));
  if(window.CompressionStream){try{return 'z'+b64u.enc(await pipe(u,new CompressionStream('deflate-raw')));}catch(e){}}
  return 'j'+b64u.enc(u);}
async function unpack(s){const k=s[0],u=b64u.dec(s.slice(1));const raw=k==='z'?await pipe(u,new DecompressionStream('deflate-raw')):u;return JSON.parse(new TextDecoder().decode(raw));}
function usedTools(code){const used=new Set();code.split('\n').forEach(l=>{const s=l.replace(/\(.*?\)/g,'').replace(/;.*/,'').toUpperCase();const re=/T\s*(\d+)/g;let m;while((m=re.exec(s)))used.add(+m[1]);});
  return toolTable.filter(x=>used.has(Number(x.t)));}
async function shareLink(){const code=ta.value;
  const o={v:1,c:code,d:window.RITA_DIALECT||'fanuc',n:(window.gvFile&&gvFile.name)||'program.gvis',tl:usedTools(code)};
  if(window.GV_SVARV&&window.gvLathe){o.sv=1;o.ls=gvLathe.stock;o.ld=gvLathe.dl;delete o.tl;delete o.d;}
  else{if(!stockSize.auto)o.s=stockSize;if(typeof phSettings!=='undefined'&&phSettings.mat)o.m=phSettings.mat;}
  const web=/^https?:$/.test(location.protocol)&&!/(^|\.)tauri\.localhost$/.test(location.hostname)&&!(window.cncI18n&&cncI18n.app);
  const base=web?location.origin+location.pathname:SITE;
  return base+'#g='+await pack(o);}
async function shareWin(){
  if(!ta.value.trim()){statusEl.textContent=t('Det finns ingen kod att dela.');return;}
  const url=await shareLink(),long=url.length>8000;
  const W=win('Dela som länk','<p>'+esc(t('Den som öppnar länken får programmet med råämne, material och verktygen som används. Allt ligger i själva länken, inget laddas upp.'))+'</p>'
   +'<textarea class="gx-link" readonly aria-label="'+esc(t('Länk'))+'">'+esc(url)+'</textarea>'
   +'<p class="gp-muted">'+esc(t('Länkens längd'))+': '+url.length+' '+esc(t('tecken'))+'.'+(long?' '+esc(t('Lång länk: vissa chattar och forum kortar av den. Skicka hellre filen (Arkiv → Spara .gvis).')):'')+'</p>'
   +'<div class="gp-btns"><button type="button" class="pri" id="gxCopy">'+esc(t('Kopiera länken'))+'</button>'+(navigator.share?'<button type="button" id="gxShare">'+esc(t('Dela …'))+'</button>':'')+'<button type="button" id="gxMd">'+esc(t('Kopiera för forum (Markdown)'))+'</button></div>',{w:560});
  const copy=async(txt,msg)=>{try{await navigator.clipboard.writeText(txt);}catch(e){const a=W.q('.gx-link');a.focus();a.select();document.execCommand('copy');}statusEl.textContent=t(msg);W.q('#gxCopy').textContent=t('Kopierad ✓');};
  W.q('.gx-link').onfocus=e=>e.target.select();
  W.q('#gxCopy').onclick=()=>copy(url,'Länken är kopierad.');
  W.q('#gxMd').onclick=()=>copy('['+t('Öppna programmet i G-vis')+']('+url+')','Länken är kopierad som Markdown.');
  const sh=W.q('#gxShare');if(sh)sh.onclick=()=>navigator.share({title:'G-vis',text:t('G-kod i G-vis'),url}).catch(()=>{});}
window.gvShare={link:shareLink,win:shareWin};

async function openShared(){const m=location.hash.match(/^#g=([A-Za-z0-9_-]+)$/);if(!m)return;
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  await openPacked(m[1]);}
async function openPacked(h){let o;try{o=await unpack(h);}catch(e){toast('Länken går inte att läsa','Den kan ha blivit avkortad när den skickades. Be om filen i stället.');return;}
  if(!o||typeof o.c!=='string')return;
  if(o.sv)return openLathe(o,h);
  if(window.gvLathe&&gvLathe.on)try{gvLathe.setMode(false);}catch(e){}
  const before={code:ta.value,dialect:window.RITA_DIALECT,stock:JSON.parse(JSON.stringify(stockSize))};
  if(Array.isArray(o.tl)&&o.tl.length){const add=normalizeTools(JSON.parse(JSON.stringify(o.tl)));add.forEach(n=>{const i=toolTable.findIndex(x=>Number(x.t)===Number(n.t));if(i>=0)toolTable[i]=n;else toolTable.push(n);});
    toolTable.sort((a,b)=>Number(a.t)-Number(b.t));saveJSON('gkodviz_tools_v1',toolTable);try{renderToolTable();}catch(e){}}
  if(o.s&&typeof o.s==='object'){Object.assign(stockSize,o.s);saveJSON('gkodviz_stocksize_v1',stockSize);try{if(typeof removeStockMesh==='function'&&webgl)removeStockMesh();}catch(e){}}
  if(o.m&&typeof phSettings!=='undefined'){phSettings.mat=o.m;try{phSave();}catch(e){}const ms=document.getElementById('cncStockMat');if(ms){ms.value=o.m;ms.dispatchEvent(new Event('change'));}}
  if(o.d&&window.ritaSetDialect)ritaSetDialect(o.d,true);
  loadTextIntoEditor(o.c);
  const lines=o.c.split('\n').length;
  toast('Delat program öppnat',esc(t('Programmet har'))+' '+lines+' '+esc(t('rader'))+'. '+esc(t('Tryck Spela för att se det fräsas.')),
    before.code.trim()&&before.code!==o.c?[{l:'Spela',pri:1,a:()=>{const b=document.getElementById('playBtn');b&&b.click();}},{l:'Tillbaka till min kod',a:()=>{Object.assign(stockSize,before.stock);saveJSON('gkodviz_stocksize_v1',stockSize);if(window.ritaSetDialect)ritaSetDialect(before.dialect,true);loadTextIntoEditor(before.code);statusEl.textContent=t('Din kod är tillbaka.');}}]
    :[{l:'Spela',pri:1,a:()=>{const b=document.getElementById('playBtn');b&&b.click();}}],20000);}
window.gvOpenLink=openPacked;
/* ---------- svarvprogram: svarven finns bara i programmet (tillägget Verkstad) ----------
   I programmet med Verkstad öppnas länken i svarvläget. Annars visas koden, en knapp som öppnar länken i programmet
   (gvis://) och var man hämtar programmet. */
const STORE_APP='9P3BCLC0Q6DT';   // G-vis produkt-id i Microsoft Store
const STORE_URL=STORE_APP?'https://apps.microsoft.com/detail/'+STORE_APP:'https://apps.microsoft.com/search?query=G-vis';
const hasLathe=()=>!!(window.gvLathe&&window.gvPro&&gvPro.has&&gvPro.has('verkstad'));
function openLathe(o,h){
  if(hasLathe()){try{if(!gvLathe.on)gvLathe.setMode(true);if(o.ld)gvLathe.setDl(o.ld,true);gvLathe.setStock(o.ls);}catch(e){console.error(e);}
    loadTextIntoEditor(o.c);try{drawFromText(true);}catch(e){}
    toast('Delat svarvprogram öppnat',esc(t('Programmet har'))+' '+o.c.split('\n').length+' '+esc(t('rader'))+'. '+esc(t('Tryck Spela för att se det svarvas.')),[{l:'Spela',pri:1,a:()=>{const b=document.getElementById('playBtn');b&&b.click();}}],20000);return;}
  const app=!!(window.cncI18n&&cncI18n.app),st=o.ls||{};
  const W=win('Svarvprogram','<p><b>'+esc(t('Det här är ett program för svarven.'))+'</b> '+esc(t(app?'Svarven ingår i tillägget Verkstad. Med tillägget öppnas länken direkt i svarvläget.':'Svarven finns i G-vis-programmet för Windows, i tillägget Verkstad. Har du programmet öppnas länken där.'))+'</p>'
   +(st.d?'<p class="gp-muted">'+esc(t('Ämne'))+': Ø'+esc(st.d)+' × '+esc(st.l)+' mm'+(o.ld?' · '+esc(t('Dialekt'))+': '+esc(({haas:'Hass',fanuc:'Fanuc',linuxcnc:'LinuxCNC',iso:'ISO (DIN 66025)'})[o.ld]||o.ld):'')+'</p>':'')
   +'<pre class="gx-code" aria-label="'+esc(t('Koden'))+'">'+esc(o.c.split('\n').slice(0,60).join('\n'))+(o.c.split('\n').length>60?'\n…':'')+'</pre>'
   +'<div class="gp-btns">'+(app?'<button type="button" class="pri" id="gxAdd">'+esc(t('Visa tilläggen'))+'</button>':'<button type="button" class="pri" id="gxApp">'+esc(t('Öppna i G-vis'))+'</button><button type="button" id="gxStore">'+esc(t('Hämta G-vis från Microsoft Store'))+'</button>')
   +'<button type="button" id="gxNc">'+esc(t('Ladda ned koden (.nc)'))+'</button><button type="button" id="gxCp">'+esc(t('Kopiera koden'))+'</button></div>'
   +(app?'':'<p class="gp-muted">'+esc(t('Öppna i G-vis fungerar när programmet är installerat. Händer inget, hämta programmet först.'))+'</p>'),{w:640});
  const q=W.q;
  if(q('#gxApp'))q('#gxApp').onclick=()=>{location.href='gvis://open?g='+h;};
  if(q('#gxStore'))q('#gxStore').onclick=()=>{(window.cncI18n&&cncI18n.openExternal)?cncI18n.openExternal(STORE_URL):window.open(STORE_URL,'_blank','noopener');};
  if(q('#gxAdd'))q('#gxAdd').onclick=()=>{W.close();if(window.gvCompare)gvCompare();};
  q('#gxNc').onclick=()=>{const b=new Blob([o.c],{type:'text/plain'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=String(o.n||'svarv').replace(/\.[a-z]+$/i,'')+'.nc';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);};
  q('#gxCp').onclick=async()=>{try{await navigator.clipboard.writeText(o.c);q('#gxCp').textContent=t('Kopierad ✓');}catch(e){}};}
/* programmet: en gvis://-länk (från knappen ovan) skickas hit av programmet */
if(window.__TAURI__&&window.__TAURI__.core){const T=window.__TAURI__;
  const take=async()=>{let u=null;try{u=await T.core.invoke('gvis_take_link');}catch(e){return;}if(!u)return;const m=String(u).match(/[?#&]g=([A-Za-z0-9_-]+)/);if(m)openPacked(m[1]);};
  /* vänta tills tilläggen har laddats, så att svarven finns om den är köpt */
  let n=0;const wait=()=>{if((window.gvPro&&gvPro.refreshed!==false)||++n>30){setTimeout(take,window.gvPro?600:0);return;}setTimeout(wait,150);};wait();
  try{T.event.listen('gvis-link',take);}catch(e){}}
window.addEventListener('hashchange',openShared);

/* ---------- dra in en fil var som helst ---------- */
const DROP=document.createElement('div');DROP.className='gx-drop';DROP.innerHTML='<div>'+esc(t('Släpp filen för att öppna den'))+'<small>.nc .gcode .tap .gvis .gvisuppg .svg .dxf …</small></div>';document.body.appendChild(DROP);
const isFiles=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files');
let dragN=0;
document.addEventListener('dragenter',e=>{if(!isFiles(e))return;dragN++;DROP.classList.add('on');});
document.addEventListener('dragleave',e=>{if(!isFiles(e))return;if(--dragN<=0){dragN=0;DROP.classList.remove('on');}});
document.addEventListener('dragover',e=>{if(isFiles(e))e.preventDefault();});
document.addEventListener('drop',async e=>{if(!isFiles(e))return;e.preventDefault();dragN=0;DROP.classList.remove('on');
  const f=e.dataTransfer.files&&e.dataTransfer.files[0];if(!f)return;const ext=(f.name.match(/\.([a-z0-9]+)$/i)||[])[1]||'';
  if(/^(svg|dxf)$/i.test(ext)){const V=window.gvPro&&gvPro.verkstad;
    if(V&&gvPro.has&&gvPro.has('verkstad')&&V.dxfWin){V.dxfWin({name:f.name,text:await f.text()});return;}
    toast('Ritningar öppnas i Verkstad',esc(t('DXF och SVG blir G-kod med tillägget Verkstad (Tillägg → Verkstad).')));return;}
  if(/^(png|jpe?g|gif|webp|bmp|pdf|zip|exe|stl|step|stp)$/i.test(ext)){toast('Filen går inte att öppna',esc(t('G-vis öppnar G-kod (.nc, .gcode, .tap, .gvis med flera).')));return;}
  const fi=document.getElementById('fileInput');try{const dt=new DataTransfer();dt.items.add(f);fi.files=dt.files;fi.dispatchEvent(new Event('change'));}
  catch(er){loadTextIntoEditor(await f.text());}});

/* ---------- känna igen program från CAM-program ----------
   Huvudet i filen visar ofta vilket program och vilken efterbehandlare (post) som skrev den. G-vis föreslår då rätt dialekt
   och kan ta råämnet från filen. */
const CAM=[
 {id:'fusion',n:'Autodesk Fusion',re:/\b(fusion\s*360|autodesk\s+fusion|fusion\s+cam)\b|\(\s*T\d+\s+D=[\d.]+\s+CR=[\d.]+/i},
 {id:'inventor',n:'Inventor CAM / HSMWorks',re:/\b(inventor\s+cam|hsmworks|hsm\s*xpress)\b/i},
 {id:'freecad',n:'FreeCAD',re:/\bfreecad\b|\(\s*begin\s+preamble\s*\)|\(\s*post\s+processor:/i},
 {id:'carbide',n:'Carbide Create',re:/carbide\s*create|\(\s*stockMin:/i},
 {id:'estlcam',n:'Estlcam',re:/\bestlcam\b/i},
 {id:'vectric',n:'Vectric (VCarve / Aspire / Cut2D)',re:/\b(vcarve|vectric|aspire|cut2d|cut3d|photovcarve)\b/i},
 {id:'mastercam',n:'Mastercam',re:/\bmastercam\b|\(\s*MCX(?:\s*FILE)?\s*[-:]/i},
 {id:'solidcam',n:'SolidCAM',re:/\bsolidcam\b/i},
 {id:'hypermill',n:'hyperMILL',re:/\bhypermill\b/i},
 {id:'cambam',n:'CamBam',re:/\bcambam\b/i},
 {id:'sheetcam',n:'SheetCAM',re:/\bsheetcam\b/i},
 {id:'meshcam',n:'MeshCAM',re:/\bmeshcam\b/i},
 {id:'kiri',n:'Kiri:Moto',re:/kiri\s*:?\s*moto/i},
 {id:'easel',n:'Easel',re:/\beasel\b/i},
 {id:'fengrave',n:'F-Engrave',re:/f-?engrave/i},
 {id:'gcodetools',n:'Inkscape (Gcodetools)',re:/gcodetools|inkscape/i},
 {id:'dxf2gcode',n:'DXF2GCODE',re:/dxf2gcode/i},
 {id:'jscut',n:'jscut',re:/\bjscut\b/i},
 {id:'pycam',n:'PyCAM',re:/\bpycam\b/i},
 {id:'lightburn',n:'LightBurn',re:/\blightburn\b/i},
 {id:'makercam',n:'MakerCAM',re:/\bmakercam\b/i},
 {id:'siemens',n:'Siemens NX CAM',re:/\b(siemens\s+nx|nx\s+cam|ug\s*post)\b/i},
 {id:'gvis',n:'G-vis',re:/\(\s*(G-vis|GKODVIZ)/i}];
const POST=[[/heidenhain|\bi?tnc\s*\d{3}\b|klartext/i,'heidenhain'],[/\bgrbl|fluidnc|grblhal|shapeoko|x-?carve|nomad\b/i,'grbl'],[/\bmarlin|mpcnc|lowrider|repetier\b/i,'marlin'],[/\bmach\s*[34]?\b|\buccnc\b|\bplanet-?cnc\b/i,'mach'],[/\b(haas|hass)\b/i,'haas'],[/\blinuxcnc|\bemc2?\b|pathpilot|tormach/i,'linuxcnc'],[/sinumerik|siemens\s*840|\b840d\b|\b828d\b/i,'sinumerik'],[/heidenhain|\btnc\s*\d|\bdin\s*66025\b/i,'iso'],[/\bfanuc\b|\bbrother\b|\bokuma\b|\bmazak\b|\bdoosan\b/i,'fanuc']];
function headText(code){return code.split('\n').slice(0,60).join('\n');}
function detect(code){const h=headText(code);let cam=CAM.find(c=>c.re.test(h));if(!cam||cam.id==='gvis')return null;
  const r={cam};
  /* efterbehandlaren: först rader som nämner post/maskin, sedan hela huvudet */
  const postLines=(h.match(/^.*(post|machine|maskin|controller|styrning|vendor|model).*$/gim)||[]).join('\n');
  for(const [re,d] of POST){if(re.test(postLines)||re.test(h)){r.dialect=d;break;}}
  if(!r.dialect){const u=code.replace(/\(.*?\)/g,'');const semi=/^\s*;/m.test(code),pct=/^\s*%\s*$/m.test(code),o=/^\s*O\d+/mi.test(u),cyc=/G\s*8[1-9]\b/i.test(u),tc=/M\s*0?6\b/i.test(u);
    if(window.gvHH&&gvHH.isKT(code))r.dialect='heidenhain';
    else if(/MCALL|CYCLE\d+\s*\(/i.test(u))r.dialect='sinumerik';
    else if(['carbide','easel','estlcam','jscut','kiri','lightburn','makercam','fengrave','gcodetools'].includes(cam.id)||(!pct&&!o&&!cyc&&!tc&&(semi||cam.id==='vectric')))r.dialect='grbl';}
  /* råämnet */
  let m=code.match(/\(\s*stockMin:\s*(-?[\d.]+)\s*mm,\s*(-?[\d.]+)\s*mm,\s*(-?[\d.]+)\s*mm\s*\)\s*\n\s*\(\s*stockMax:\s*(-?[\d.]+)\s*mm,\s*(-?[\d.]+)\s*mm,\s*(-?[\d.]+)\s*mm/i);
  if(m)r.stock={x0:+m[1],y0:+m[2],z0:+m[3],x1:+m[4],y1:+m[5],ztop:+m[6]};
  if(!r.stock){m=h.match(/\(\s*(?:STOCK|WORKPIECE|BLANK)[^)]*?\bX\s*[=:]?\s*(-?[\d.]+)[^)]*?\bY\s*[=:]?\s*(-?[\d.]+)[^)]*?\bZ\s*[=:]?\s*(-?[\d.]+)/i)||h.match(/\(\s*X\s*=\s*([\d.]+)\s*,\s*Y\s*=\s*([\d.]+)\s*,\s*Z\s*=\s*([\d.]+)\s*\)/i);
    if(m&&(/material\s*size|stock|workpiece|blank/i.test(h)))r.size={x:+m[1],y:+m[2],z:+m[3]};}
  /* Fusion skriver ofta verktygslistan: (T1 D=6. CR=0. - ZMIN=-5. - flat end mill) */
  const tl=[];const tre=/\(\s*T(\d+)\s+D=([\d.]+)\s+CR=([\d.]+)[^)]*?-\s*([a-z][a-z ]*?)\s*\)/gi;let q;while((q=tre.exec(h)))tl.push({t:+q[1],d:+q[2],cr:+q[3],kind:q[4].trim()});
  if(tl.length)r.tools=tl;
  r.inch=/\bG\s*20\b/.test(code.replace(/\(.*?\)/g,''));
  return r;}
window.gvDetectCam=detect;
const DN=()=>({fanuc:'Fanuc',haas:'Hass',linuxcnc:'LinuxCNC',iso:'ISO (DIN 66025)',grbl:'GRBL / FluidNC',mach:'Mach3 / Mach4',marlin:'Marlin',sinumerik:'Siemens Sinumerik',heidenhain:'Heidenhain Klartext'});
let lastSig='';
function offer(code){if(window.gvUppg&&gvUppg.active&&gvUppg.active())return;if(window.GV_SVARV)return;
  const r=detect(code);if(!r)return;const sig=r.cam.id+code.length+code.slice(0,200);if(sig===lastSig)return;lastSig=sig;
  const names=DN(),cur=window.RITA_DIALECT||'fanuc',parts=[],btns=[];
  parts.push(esc(t('Programmet är gjort i'))+' <b style="display:inline">'+esc(r.cam.n)+'</b>.');
  if(r.dialect&&r.dialect!==cur&&names[r.dialect]){parts.push(esc(t('Det ser ut att vara skrivet för'))+' '+esc(names[r.dialect])+'.');btns.push({l:'Läs som '+names[r.dialect],pri:1,a:()=>{if(window.ritaSetDialect){ritaSetDialect(r.dialect);statusEl.textContent=t('G-vis läser nu koden som')+' '+names[r.dialect]+'.';}}});}
  if(r.stock){const s=r.stock;parts.push(esc(t('Filen anger råämnet'))+' '+fmt(s.x1-s.x0)+' × '+fmt(s.y1-s.y0)+' × '+fmt(s.ztop-s.z0)+' mm.');btns.push({l:'Använd råämnet',a:()=>{setStock(s.x0,s.x1,s.y0,s.y1,s.ztop,s.z0);statusEl.textContent=t('Råämnet är hämtat från filen.');}});}
  else if(r.size){const s=r.size,k=r.inch?25.4:1;parts.push(esc(t('Filen anger råämnet'))+' '+fmt(s.x)+' × '+fmt(s.y)+' × '+fmt(s.z)+(r.inch?' tum':' mm')+'.');
    btns.push({l:'Använd råämnet',a:()=>{const W=s.x*k,D=s.y*k,Z=s.z*k,b=bounds;
      const x0=b.minX>=-0.5?0:(b.maxX<=0.5?-W:-W/2),y0=b.minY>=-0.5?0:(b.maxY<=0.5?-D:-D/2),zt=b.minZ>=-0.5&&b.maxZ>Z*0.5?Z:0;
      setStock(x0,x0+W,y0,y0+D,zt,zt-Z);statusEl.textContent=t('Råämnet är hämtat från filen.');}});}
  if(r.tools&&r.tools.length){const miss=r.tools.filter(x=>{const tt=toolByNumber(x.t);return !tt||Math.abs((tt.d||0)-x.d*(r.inch?25.4:1))>0.01;});
    if(miss.length){parts.push(esc(t('Verktygen i filen'))+': '+r.tools.map(x=>'T'+x.t+' Ø'+fmt(x.d)).join(', ')+'.');btns.push({l:'Lägg in verktygen',a:()=>addTools(r.tools,r.inch)});}}
  toast('Program från '+r.cam.n,parts.join(' '),btns,btns.length?30000:12000);}
const fmt=v=>String(+(+v).toFixed(2)).replace('.',',');
function addTools(list,inch){const k=inch?25.4:1;list.forEach(x=>{const d=+(x.d*k).toFixed(3),kind=x.kind.toLowerCase();
  const type=/drill/.test(kind)?'drill':/spot|center/.test(kind)?'spot':/face/.test(kind)?'face':/thread|tap/.test(kind)?'tap':/ball|bull|radius|chamfer|engrav|v-?bit|dovetail/.test(kind)?'profile':'endmill';
  const nm={drill:'Borr',spot:'Centrumborr',face:'Planfräs',tap:'Gängverktyg',profile:/ball/.test(kind)?'Kulfräs':/chamfer|v-?bit|engrav/.test(kind)?'Fasfräs':'Hörnradiefräs',endmill:'Pinnfräs'}[type];
  const n={t:x.t,name:nm+' Ø'+fmt(d),d,h:50,type};const ang=kind.match(/(\d+)\s*(?:deg|°)/);if(n.type==='profile'&&ang)n.angle=+ang[1]/2;
  const i=toolTable.findIndex(tt=>Number(tt.t)===x.t);if(i>=0)toolTable[i]=Object.assign({},toolTable[i],n);else toolTable.push(n);});
  toolTable=normalizeTools(toolTable);toolTable.sort((a,b)=>Number(a.t)-Number(b.t));saveJSON('gkodviz_tools_v1',toolTable);try{renderToolTable();}catch(e){}try{drawFromText(false);}catch(e){}
  statusEl.textContent=t('Verktygen från filen ligger i magasinet.');}
const _ld=loadTextIntoEditor;
loadTextIntoEditor=function(text){const r=_ld.apply(this,arguments);try{if(typeof text==='string'&&text.length>20)setTimeout(()=>offer(text),60);}catch(e){}return r;};
/* inklistrad kod: kolla när en stor bit klistras in */
ta.addEventListener('paste',()=>setTimeout(()=>{if(ta.value.length>200)offer(ta.value);},50));

/* ---------- meny ---------- */
(window.gvMenuHooks=window.gvMenuHooks||[]).push(L=>{const A=L.find(m=>m.t==='Arkiv');if(!A)return;const i=A.i.findIndex(x=>x.l==='Rensa');
  A.i.splice(i>=0?i:A.i.length,0,{l:'Dela som länk …',a:shareWin},{sep:1});});
if(window.gvMenuRebuild)gvMenuRebuild();
/* tangent: Ctrl+Shift+L */
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='KeyL'){e.preventDefault();shareWin();}});

if(/^#g=/.test(location.hash))setTimeout(openShared,50);
})();
