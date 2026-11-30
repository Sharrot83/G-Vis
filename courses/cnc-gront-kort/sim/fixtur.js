/* Uppspänning på fräsen: skruvstycke eller spännjärn runt ämnet, i 3D och med krockkontroll.
   Kontrollen går igenom alla rörelser (även snabbtransporter) och provar verktyget, spännmuttern, hållaren och spindelnosen
   mot backarna, skruvstyckets kropp och spännjärnen. En krock blir en varning med radnummer och en röd prick i 3D. */
(function(){
if(typeof parseGcode!=='function'||typeof stockSize==='undefined')return;
const t=s=>(window.cncT||String)(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='gvis-fixtur';
const DEF={type:'none',stick:5,jawW:125,jawT:16,clampN:2,clampIn:12,clampH:12,clampW:20,check:true};
let S=Object.assign({},DEF);try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
const NAMES={none:'Ingen (ämnet ligger på bordet)',vise:'Skruvstycke',clamps:'Spännjärn'};

/* ---------- uppspänningens delar som lådor i programmets koordinater ---------- */
function boxes(){const g=typeof stockGrid!=='undefined'?stockGrid:null;if(!g||S.type==='none'||window.GV_SVARV)return [];
  const W=g.maxX-g.minX,D=g.maxY-g.minY,cx=(g.minX+g.maxX)/2,cy=(g.minY+g.maxY)/2,zb=g.bottom,zt=g.top,B=[];
  if(S.type==='vise'){const jt=+S.jawT||16,jl=Math.max(40,+S.jawW||125),jawTop=Math.max(zb+3,zt-(+S.stick||0));
    B.push({n:'skruvstyckets fasta back',x0:cx-jl/2,x1:cx+jl/2,y0:g.minY-jt,y1:g.minY,z0:zb-40,z1:jawTop,c:'vise'});
    B.push({n:'skruvstyckets rörliga back',x0:cx-jl/2,x1:cx+jl/2,y0:g.maxY,y1:g.maxY+jt,z0:zb-40,z1:jawTop,c:'vise'});
    B.push({n:'skruvstyckets kropp',x0:cx-jl/2-8,x1:cx+jl/2+8,y0:g.minY-jt-10,y1:g.maxY+jt+40,z0:zb-46,z1:zb-6,c:'vise'});
    B.push({n:'parallellunderlägget',x0:cx-Math.min(W,jl)*.45,x1:cx+Math.min(W,jl)*.45,y0:g.minY+.5,y1:g.maxY-.5,z0:zb-6,z1:zb,c:'jaw'});}
  else if(S.type==='clamps'){const n=+S.clampN===4?4:2,inn=+S.clampIn||12,h=+S.clampH||12,w=+S.clampW||20,L=inn+45;
    const at=n===2?[[g.minX,cy,-1],[g.maxX,cy,1]]:[[g.minX,g.minY+D*.25,-1],[g.minX,g.maxY-D*.25,-1],[g.maxX,g.minY+D*.25,1],[g.maxX,g.maxY-D*.25,1]];
    at.forEach(([x,y,s],i)=>{const xa=s<0?x-L+inn:x-inn,xb=s<0?x+inn:x+L-inn;
      B.push({n:'spännjärn '+(i+1),x0:Math.min(xa,xb),x1:Math.max(xa,xb),y0:y-w/2,y1:y+w/2,z0:zt,z1:zt+h,c:'steel'});
      const bx=s<0?x-L*.45:x+L*.45;B.push({n:'skruven till spännjärn '+(i+1),x0:bx-6,x1:bx+6,y0:y-6,y1:y+6,z0:zt+h,z1:zt+h+14,c:'dark'});
      const sx=s<0?x-L+inn+6:x+L-inn-6;B.push({n:'klotsen under spännjärn '+(i+1),x0:sx-8,x1:sx+8,y0:y-w/2,y1:y+w/2,z0:zb,z1:zt,c:'dark'});});}
  return B;}

/* verktyget och hållaren som cylindrar ovanför spetsen: [från, till, radie, namn] (samma mått som 3D-modellen) */
function parts(tool){const d=tool?Math.max(.5,+tool.d||6):6,r=d/2,H=tool?Math.max(d*1.5,+tool.h||50):40,shR=tool&&tool.type==='face'?Math.min(16,r*.45):Math.min(r,10),nutR=Math.max(shR+6,13);
  return [[0,H,r,'verktyget'],[H,H+16,nutR,'spännmuttern'],[H+16,H+46,22,'verktygshållaren'],[H+46,H+60,34,'verktygshållaren'],[H+60,H+190,46,'spindelnosen']];}
function hit(p,P,b){const dx=Math.max(b.x0-p.x,0,p.x-b.x1),dy=Math.max(b.y0-p.y,0,p.y-b.y1),dd=Math.hypot(dx,dy);
  for(const [a,c,R,n] of P){if(p.z+c<=b.z0+.01||p.z+a>=b.z1-.01)continue;if(dd<R-.01)return n;}return null;}

let found=[];
function check(){found=[];if(!S.check)return found;const B=boxes();if(!B.length||!paths||!paths.length)return found;
  const seen=new Set();let budget=60000;
  for(const sg of paths){if(!sg.pts||sg.type==='tilt')continue;const tl=typeof toolByNumber==='function'?toolByNumber(sg.T):null,P=parts(tl);
    for(let j=0;j<sg.pts.length;j++){const a=sg.pts[j-1]||sg.pts[j],c=sg.pts[j];const L=Math.hypot(c.x-a.x,c.y-a.y,c.z-a.z),n=Math.max(1,Math.min(400,Math.ceil(L/1.5)));
      for(let k=(j?1:0);k<=n;k++){if(--budget<0)break;const q=k/n,p={x:a.x+(c.x-a.x)*q,y:a.y+(c.y-a.y)*q,z:a.z+(c.z-a.z)*q};
        for(const b of B){const h=hit(p,P,b);if(h){const key=sg.line+'|'+h+'|'+b.n;if(!seen.has(key)){seen.add(key);found.push({line:sg.line,what:h,on:b.n,p,rapid:sg.type===0});}break;}}}}
    if(found.length>40)break;}
  return found;}

/* ---------- 3D ---------- */
const MAT={};const mat=k=>MAT[k]||(MAT[k]=new THREE.MeshStandardMaterial(({vise:{color:0x5f83aa,metalness:.25,roughness:.55},jaw:{color:0xc9ced3,metalness:.8,roughness:.3},steel:{color:0x8d959d,metalness:.85,roughness:.32},dark:{color:0x3a4148,metalness:.6,roughness:.45},hit:{color:0xff3b30,emissive:0x661010,metalness:.1,roughness:.5}})[k]));
let lastKey='';
function draw3D(){const w=typeof webgl!=='undefined'?webgl:null;if(!w||!w.scene||!window.THREE)return;
  const B=stockMode?boxes():[],key=JSON.stringify(B.map(b=>[b.x0,b.x1,b.y0,b.y1,b.z0,b.z1]))+'|'+found.map(f=>f.line+f.on).join(',');
  if(key===lastKey&&w.fixtureX)return;lastKey=key;
  if(w.fixtureX){w.scene.remove(w.fixtureX);w.fixtureX.traverse(o=>{if(o.geometry)o.geometry.dispose();});w.fixtureX=null;}
  lowerGrid(B);
  if(!B.length)return;const G=new THREE.Group();
  B.forEach(b=>{const m=new THREE.Mesh(new THREE.BoxGeometry(b.x1-b.x0,b.z1-b.z0,b.y1-b.y0),mat(b.c));m.position.set((b.x0+b.x1)/2,(b.z0+b.z1)/2,-(b.y0+b.y1)/2);G.add(m);
    if(b.c==='vise'&&/back/.test(b.n)){const f=new THREE.Mesh(new THREE.BoxGeometry(b.x1-b.x0-6,Math.min(20,b.z1-b.z0-2),1.2),mat('jaw'));f.position.set((b.x0+b.x1)/2,b.z1-Math.min(20,b.z1-b.z0-2)/2-1,/fasta/.test(b.n)?-(b.y1+.6):-(b.y0-.6));G.add(f);}});
  found.slice(0,40).forEach(f=>{const s=new THREE.Mesh(new THREE.SphereGeometry(1.6,14,10),mat('hit'));s.position.set(f.p.x,f.p.z,-f.p.y);G.add(s);});
  w.scene.add(G);w.fixtureX=G;}

function lowerGrid(B){const w=typeof webgl!=='undefined'?webgl:null;if(!w||!w.gridHelper)return;B=B||(stockMode?boxes():[]);if(!B.length)return;
  const z=Math.min(...B.map(b=>b.z0))-1;if(w.gridHelper.position.y>z)w.gridHelper.position.y=z;w.gridHelper.visible=true;}
if(typeof ritaFixture==='function'){const _rf=ritaFixture;ritaFixture=function(){const r=_rf.apply(this,arguments);try{lowerGrid();}catch(e){}return r;};}
/* ---------- efter varje ritning: kontrollera och lägg varningarna bland de andra ---------- */
const _draw=drawFromText;
drawFromText=function(){const r=_draw.apply(this,arguments);try{after();}catch(e){console.error(e);}return r;};
function after(){check();
  if(found.length&&lastParsed&&Array.isArray(lastParsed.warnings)){const by=new Map();found.forEach(f=>{const k=f.line;if(!by.has(k))by.set(k,f);});
    by.forEach(f=>lastParsed.warnings.push(t('Rad')+' '+f.line+': '+t(f.what)+' '+t('träffar')+' '+t(f.on)+(f.rapid?' '+t('i snabbtransport'):'')+'. '+t('Se Simulering → Uppspänning.')));
    try{updateStats(lastParsed);}catch(e){}}
  draw3D();try{render();}catch(e){}}
const _build=buildStockGrid;
buildStockGrid=function(){const r=_build.apply(this,arguments);setTimeout(()=>{draw3D();try{render();}catch(e){}},0);return r;};

/* ---------- fönstret ---------- */
function win(){const W=(window.gvWin)('Uppspänning',`<p class="gp-muted">${esc(t('Ämnet spänns fast i ett skruvstycke eller med spännjärn. G-vis ritar uppspänningen i 3D (CNC-Fräs) och kontrollerar att verktyget, hållaren och spindeln inte kör in i den.'))}</p>
  <label>${esc(t('Uppspänning'))}<select id="fxT">${Object.entries(NAMES).map(([k,n])=>`<option value="${k}"${S.type===k?' selected':''}>${esc(t(n))}</option>`).join('')}</select></label>
  <div id="fxV" class="gp-row"><label>${esc(t('Ämnet sticker upp över backarna (mm)'))}<input type="number" id="fxStick" min="0" step="0.5" value="${S.stick}"></label><label>${esc(t('Backarnas bredd (mm)'))}<input type="number" id="fxJaw" min="40" step="5" value="${S.jawW}"></label></div>
  <div id="fxC" class="gp-row" style="--gp-c:3"><label>${esc(t('Antal spännjärn'))}<select id="fxN"><option value="2"${S.clampN==2?' selected':''}>2</option><option value="4"${S.clampN==4?' selected':''}>4</option></select></label><label>${esc(t('Griper in på ämnet (mm)'))}<input type="number" id="fxIn" min="3" step="1" value="${S.clampIn}"></label><label>${esc(t('Spännjärnets höjd (mm)'))}<input type="number" id="fxH" min="4" step="1" value="${S.clampH}"></label></div>
  <label><input type="checkbox" id="fxChk"${S.check?' checked':''}>${esc(t('Varna när verktyget eller hållaren träffar uppspänningen'))}</label>
  <div id="fxRes" class="gp-card"></div>
  <div class="gp-btns"><button type="button" class="pri" id="fxOk">${esc(t('Klar'))}</button><button type="button" id="fx3d">${esc(t('Visa i 3D'))}</button></div>`,{w:560});
  const q=s=>W.querySelector(s);
  const show=()=>{q('#fxV').style.display=S.type==='vise'?'':'none';q('#fxC').style.display=S.type==='clamps'?'':'none';
    const R=q('#fxRes');if(S.type==='none'){R.innerHTML=esc(t('Ingen uppspänning att kontrollera.'));return;}
    if(!paths.length){R.innerHTML=esc(t('Skriv eller öppna ett program, så kontrolleras det.'));return;}
    if(!found.length){R.innerHTML='<span class="gp-ok">✓ '+esc(t('Inga krockar med uppspänningen.'))+'</span>';return;}
    R.innerHTML='<b>'+found.length+' '+esc(t(found.length===1?'krock':'krockar'))+'</b><ul>'+found.slice(0,12).map(f=>'<li><a href="#" data-l="'+f.line+'">'+esc(t('Rad'))+' '+f.line+'</a>: '+esc(t(f.what))+' '+esc(t('träffar'))+' '+esc(t(f.on))+(f.rapid?' '+esc(t('i snabbtransport')):'')+'</li>').join('')+'</ul>';
    R.querySelectorAll('[data-l]').forEach(a=>a.onclick=e=>{e.preventDefault();goLine(+a.dataset.l);});};
  const upd=()=>{S.type=q('#fxT').value;S.stick=+q('#fxStick').value||0;S.jawW=+q('#fxJaw').value||125;S.clampN=+q('#fxN').value;S.clampIn=+q('#fxIn').value||12;S.clampH=+q('#fxH').value||12;S.check=q('#fxChk').checked;save();drawFromText(false);show();};
  W.querySelectorAll('input,select').forEach(e=>e.addEventListener('change',upd));
  q('#fxOk').onclick=()=>W.close();
  q('#fx3d').onclick=()=>{W.close();if(!stockMode){const b=document.getElementById('cncFrasBtn');b&&b.click();}const c=document.querySelector('[data-cam="3d"]');c&&c.click();setTimeout(()=>{draw3D();try{render();}catch(e){}},100);};
  show();}
function goLine(n){const lines=ta.value.split('\n');let p=0;for(let i=0;i<n-1&&i<lines.length;i++)p+=lines[i].length+1;ta.focus();ta.selectionStart=p;ta.selectionEnd=p+(lines[n-1]||'').length;
  const lh=parseFloat(getComputedStyle(ta).lineHeight)||18;ta.scrollTop=Math.max(0,(n-5)*lh);}
window.gvFixture={win,check:()=>check(),boxes,get found(){return found;},get settings(){return S;}};
(window.gvMenuHooks=window.gvMenuHooks||[]).push(L=>{if(window.GV_SVARV)return;const Sm=L.find(m=>m.t==='Simulering');if(!Sm)return;const i=Sm.i.findIndex(x=>x.l==='Hemposition …');
  Sm.i.splice(i>=0?i:Sm.i.length,0,{l:'Uppspänning …',a:win});});
if(window.gvMenuRebuild)gvMenuRebuild();
if(S.type!=='none')setTimeout(()=>{try{drawFromText(false);}catch(e){}},0);
})();
