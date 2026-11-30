/* Galleri: färdiga projekt som öppnas med ett klick, med råämne, material och verktyg.
   Programmen räknas fram här (Fanuc-form), så att måtten alltid stämmer med ritningen i förhandsbilden. */
(function(){
if(typeof loadTextIntoEditor!=='function')return;
const t=s=>(window.cncT||String)(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=v=>{v=Math.round(v*1000)/1000;if(Object.is(v,-0))v=0;return String(v);};

/* ---------- små byggstenar för G-kod ---------- */
function Prog(name){const L=[];const o={L,
  head(T,tn,S){L.push('%','O'+String(1000+Math.floor(Math.random()*8000)).padStart(4,'0')+' ('+name.toUpperCase().replace(/[ÅÄ]/g,'A').replace(/Ö/g,'O').replace(/[^A-Z0-9 .,×X-]/g,'')+')','G90 G21 G17 G40 G49 G80','T'+T+' M06 ('+tn+')','G54','S'+S+' M03','G00 X0 Y0','G43 Z25. H'+String(T).padStart(2,'0'),'M08');return o;},
  tool(T,tn,S){L.push('G00 Z25.','M05','M09','T'+T+' M06 ('+tn+')','S'+S+' M03','G43 Z25. H'+String(T).padStart(2,'0'),'M08');return o;},
  c(x){L.push('('+x+')');return o;},
  r(x,y,z){L.push('G00'+(x!=null?' X'+f(x):'')+(y!=null?' Y'+f(y):'')+(z!=null?' Z'+f(z):''));return o;},
  g1(x,y,z,F){L.push('G01'+(x!=null?' X'+f(x):'')+(y!=null?' Y'+f(y):'')+(z!=null?' Z'+f(z):'')+(F?' F'+f(F):''));return o;},
  end(){L.push('G00 Z25.','M05','M09','G00 X0 Y0','M30','%');return L.join('\n');}};return o;}
/* en form: startpunkt och delar, L = linje, A = båge (cw = medurs) */
function rrect(x0,y0,x1,y1,r,cw){if(r<=0.001){const P=[[x0,y1],[x1,y1],[x1,y0],[x0,y0]];const S=cw?P:[P[0],P[3],P[2],P[1]];return {s:S[0],seg:[1,2,3,0].map(i=>({t:'L',x:S[i][0],y:S[i][1]}))};}
  const seg=[{t:'L',x:x1-r,y:y1},{t:'A',x:x1,y:y1-r,cx:x1-r,cy:y1-r,cw:true},{t:'L',x:x1,y:y0+r},{t:'A',x:x1-r,y:y0,cx:x1-r,cy:y0+r,cw:true},
    {t:'L',x:x0+r,y:y0},{t:'A',x:x0,y:y0+r,cx:x0+r,cy:y0+r,cw:true},{t:'L',x:x0,y:y1-r},{t:'A',x:x0+r,y:y1,cx:x0+r,cy:y1-r,cw:true}];
  const s={s:[x0+r,y1],seg};return cw?s:reverse(s);}
function reverse(sh){const pts=[sh.s].concat(sh.seg.map(q=>[q.x,q.y]));const seg=[];for(let i=sh.seg.length-1;i>=0;i--){const q=sh.seg[i],to=pts[i];seg.push(q.t==='L'?{t:'L',x:to[0],y:to[1]}:{t:'A',x:to[0],y:to[1],cx:q.cx,cy:q.cy,cw:!q.cw});}return {s:pts[pts.length-1],seg};}
function poly(P){return {s:P[0],seg:P.slice(1).concat([P[0]]).map(p=>({t:'L',x:p[0],y:p[1]}))};}
function circ(cx,cy,R,cw){const a=[0,-90,-180,-270,-360].map(d=>d*Math.PI/180*(cw?1:-1));const seg=[];for(let i=1;i<5;i++)seg.push({t:'A',x:cx+R*Math.cos(a[i]),y:cy+R*Math.sin(a[i]),cx,cy,cw});return {s:[cx+R,cy],seg};}
/* skär formen på ett djup. tabs: index på delar som får en flik på mitten (bara raka delar och bågar) */
function cut(p,sh,z,F,tabs,tabZ,tw){let cur=sh.s;tabs=tabs||[];
  sh.seg.forEach((q,i)=>{const tab=tabs.includes(i)&&z<tabZ;
    if(q.t==='L'){if(tab){const dx=q.x-cur[0],dy=q.y-cur[1],L=Math.hypot(dx,dy),a=Math.max(0,(L-tw)/2)/L,b=Math.min(1,(L+tw)/2/L);
        p.g1(cur[0]+dx*a,cur[1]+dy*a,null,F).g1(null,null,tabZ).g1(cur[0]+dx*b,cur[1]+dy*b).g1(null,null,z);}
      p.g1(q.x,q.y,null,F);}
    else{const R=Math.hypot(cur[0]-q.cx,cur[1]-q.cy),g=q.cw?'G02':'G03';
      if(tab){let a0=Math.atan2(cur[1]-q.cy,cur[0]-q.cx),a1=Math.atan2(q.y-q.cy,q.x-q.cx);let sw=q.cw?a0-a1:a1-a0;while(sw<=1e-9)sw+=2*Math.PI;const h=tw/R/2,m=sw/2,s=q.cw?-1:1;
        const at=a=>[q.cx+R*Math.cos(a0+s*a),q.cy+R*Math.sin(a0+s*a)];const A=at(m-h),B=at(m+h);
        p.L.push(g+' X'+f(A[0])+' Y'+f(A[1])+' I'+f(q.cx-cur[0])+' J'+f(q.cy-cur[1])+' F'+f(F));p.g1(null,null,tabZ);
        p.L.push(g+' X'+f(B[0])+' Y'+f(B[1])+' I'+f(q.cx-A[0])+' J'+f(q.cy-A[1]));p.g1(null,null,z);
        p.L.push(g+' X'+f(q.x)+' Y'+f(q.y)+' I'+f(q.cx-B[0])+' J'+f(q.cy-B[1]));}
      else p.L.push(g+' X'+f(q.x)+' Y'+f(q.y)+' I'+f(q.cx-cur[0])+' J'+f(q.cy-cur[1])+' F'+f(F));}
    cur=[q.x,q.y];});}
/* hela formen i flera djup, med flikar på sista djupet */
function profile(p,sh,depths,F,Fz,tabs,tabZ,tw){p.r(sh.s[0],sh.s[1]).r(null,null,2);depths.forEach((z,i)=>{p.g1(null,null,z,Fz);cut(p,sh,z,F,i===depths.length-1?tabs:[],tabZ,tw);});p.r(null,null,5);}
const steps=(to,step)=>{const a=[];for(let z=-step;z>to+1e-6;z-=step)a.push(+z.toFixed(3));a.push(to);return a;};
/* rund ficka: spiral av cirklar från mitten och ut (moturs = medfräsning inne i fickan) */
function cpocket(p,cx,cy,R,tr,depths,F,Fz){const st=tr*1.2;p.r(cx,cy).r(null,null,2);
  depths.forEach(z=>{p.g1(cx,cy,null,F).g1(null,null,z,Fz);for(let rr=Math.min(st,R-tr);;rr=Math.min(rr+st,R-tr)){p.g1(cx+rr,cy,null,F);p.L.push('G03 X'+f(cx+rr)+' Y'+f(cy)+' I'+f(-rr)+' J0');if(rr>=R-tr-1e-6)break;}});p.r(null,null,5);}
/* rektangulär ficka: fram och tillbaka och sist ett varv runt kanten med hörnradien */
function rpocket(p,x0,y0,x1,y1,R,tr,depths,F,Fz){const st=tr*1.3,ax=x0+tr+.3,bx=x1-tr-.3,ay=y0+tr+.3,by=y1-tr-.3;p.r(ax,ay).r(null,null,2);
  depths.forEach(z=>{p.g1(ax,ay,null,F).g1(null,null,z,Fz);let y=ay,dir=1;while(true){p.g1(dir>0?bx:ax,y,null,F);if(y>=by-1e-6)break;y=Math.min(y+st,by);p.g1(null,y);dir=-dir;}
    const sh=rrect(x0+tr,y0+tr,x1-tr,y1-tr,Math.max(0,R-tr),false);p.g1(sh.s[0],sh.s[1]);cut(p,sh,z,F);});p.r(null,null,5);}
/* hål med helix: fräsen går ned i en spiral och fräser sedan ett varv i botten */
function helix(p,cx,cy,R,tr,zEnd,pitch,F){const rr=R-tr;p.r(cx+rr,cy).r(null,null,1).g1(null,null,0,F/2);let z=0;
  while(z>zEnd+1e-6){z=Math.max(zEnd,z-pitch);p.L.push('G03 X'+f(cx+rr)+' Y'+f(cy)+' Z'+f(z)+' I'+f(-rr)+' J0 F'+f(F));}
  p.L.push('G03 X'+f(cx+rr)+' Y'+f(cy)+' I'+f(-rr)+' J0');p.g1(cx,cy).r(null,null,5);}

/* ---------- projekten ---------- */
const PROJ=[
 {id:'underlagg',n:'Underlägg Ø90',k:'tra',lvl:1,mat:'ek',st:[100,100,12],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'Ett runt underlägg med en grund ficka för glaset. Fickan fräses i en spiral från mitten, och sist sågas underlägget ut med tre flikar som håller kvar det i skivan.',
  make(){const p=Prog('Underlagg D90').head(1,'PINNFRAS D6',12000);p.c('FICKA D76 DJUP 2');cpocket(p,50,50,38,3,[-2],1200,300);
    p.c('UTSAGNING D90 MED 3 FLIKAR');profile(p,circ(50,50,48,true),steps(-12.3,4),1500,300,[1,2,3],-9,8);return p.end();}},
 {id:'nyckel',n:'Nyckelbricka',k:'tra',lvl:1,mat:'plywood',st:[80,40,4],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'En rundad bricka i 4 mm plywood med hål för nyckelringen. Hålet fräses med en helix och brickan fräses ut med två flikar. Bra första projekt.',
  make(){const p=Prog('Nyckelbricka').head(1,'PINNFRAS D6',14000);p.c('HAL D8 MED HELIX');helix(p,18,20,4,3,-4.3,1.5,600);
    p.c('UTSAGNING 60 X 24 MED 2 FLIKAR');profile(p,rrect(10-3,8-3,70+3,32+3,12+3,true),[-2,-4.3],1400,300,[0,4],-3,6);return p.end();}},
 {id:'skarbrada',n:'Skärbräda med saftränna',k:'tra',lvl:1,mat:'bjork',st:[300,200,20],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'Ett spår runt skärbrädan som samlar upp saft. Spåret är 6 mm brett och fräses i två djup med rundade hörn.',
  make(){const p=Prog('Skarbrada').head(1,'PINNFRAS D6',14000);p.c('SAFTRANNA 6 MM BRED, DJUP 4');const sh=rrect(20,20,280,180,25,true);p.r(sh.s[0],sh.s[1]).r(null,null,2);
    [-2,-4].forEach(z=>{p.g1(null,null,z,300);cut(p,sh,z,1800);});p.r(null,null,5);return p.end();}},
 {id:'skal',n:'Smyckeskål',k:'tra',lvl:2,mat:'valnot',st:[120,80,25],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'En liten skål med rundade hörn. Fickan töms fram och tillbaka i fyra djup, och varje djup avslutas med ett varv längs kanten för en fin vägg.',
  make(){const p=Prog('Smyckeskal').head(1,'PINNFRAS D6',14000);p.c('FICKA 100 X 60 R10 DJUP 12');rpocket(p,10,10,110,70,10,3,steps(-12,3),1200,300);
    p.c('UTSAGNING MED 4 FLIKAR');profile(p,rrect(5-3,5-3,115+3,75+3,8,true),steps(-25.3,5),1500,300,[0,2,4,6],-21,8);return p.end();}},
 {id:'hex',n:'Sexkantigt underlägg',k:'tra',lvl:2,mat:'furu',st:[110,100,10],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'Ett sexkantigt underlägg med en rund ficka i mitten. Sexkanten är 90 mm mellan planen och fräses ut med tre flikar.',
  make(){const p=Prog('Sexkant').head(1,'PINNFRAS D6',14000);p.c('FICKA D60 DJUP 2');cpocket(p,55,50,30,3,[-2],1200,300);
    const Rc=(45+3)/Math.cos(Math.PI/6),P=[];for(let i=0;i<6;i++){const a=Math.PI/2-i*Math.PI/3;P.push([55+Rc*Math.cos(a),50+Rc*Math.sin(a)]);}
    p.c('UTSAGNING SEXKANT 90 MED 3 FLIKAR');profile(p,poly(P),steps(-10.3,3.5),1500,300,[0,2,4],-7,8);return p.end();}},
 {id:'spinner',n:'Spinner i POM',k:'plast',lvl:2,mat:'pom-c',st:[90,90,8],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'En leksak med tre armar. Fyra hål Ø22 fräses med helix, och konturen är tre bågar runt armarna som binds ihop med raka linjer.',
  make(){const p=Prog('Spinner').head(1,'PINNFRAS D6',10000);const c=[45,45],A=26,Rl=15,hs=[[c[0],c[1]]];for(let i=0;i<3;i++){const a=Math.PI/2+i*2*Math.PI/3;hs.push([c[0]+A*Math.cos(a),c[1]+A*Math.sin(a)]);}
    hs.forEach((h,i)=>{p.c('HAL D22 NR '+(i+1));helix(p,h[0],h[1],11,3,-8.3,1.2,700);});
    /* konturen: medurs runt tre cirklar med radien Rl+3 och de raka tangenterna mellan dem */
    const R=Rl+3,C=hs.slice(1),seg=[];const n=C.length;const tang=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;return [[a[0]+nx*R,a[1]+ny*R],[b[0]+nx*R,b[1]+ny*R]];};
    const order=[0,2,1];const T=order.map((k,i)=>tang(C[k],C[order[(i+1)%n]]));
    const s=T[0][0];T.forEach((tt,i)=>{seg.push({t:'L',x:tt[1][0],y:tt[1][1]});const nx=T[(i+1)%n][0],cc=C[order[(i+1)%n]];seg.push({t:'A',x:nx[0],y:nx[1],cx:cc[0],cy:cc[1],cw:true});});
    p.c('UTSAGNING MED 3 FLIKAR');profile(p,{s,seg},steps(-8.3,2.8),1100,250,[0,2,4],-6,6);return p.end();}},
 {id:'fläns',n:'Flänsplatta i aluminium',k:'metall',lvl:3,mat:'en-aw-6082',st:[100,100,15],tools:[{t:2,name:'Pinnfräs Ø10',d:10,h:55,type:'endmill'},{t:19,name:'Centrumborr Ø2',d:2,h:40,type:'spot'},{t:10,name:'Borr Ø7',d:7,h:109,type:'drill'}],
  d:'En rund fläns med sex hål på en hålcirkel och ett säte i mitten. Visar verktygsbyten, borrcykler (G81 och G83) och fräsning i flera djup.',
  make(){const p=Prog('Flansplatta').head(2,'PINNFRAS D10',4500);p.c('SATE D40 DJUP 5');cpocket(p,50,50,20,5,[-2.5,-5],700,150);
    p.c('YTTERKONTUR D90 I 3 DJUP');profile(p,circ(50,50,45+5,true),[-5,-10,-15.3],800,150,[0,1,2,3],-12.5,8);
    p.tool(19,'CENTRUMBORR D2',3000);const H=[];for(let i=0;i<6;i++){const a=i*Math.PI/3;H.push([50+35*Math.cos(a),50+35*Math.sin(a)]);}
    p.r(H[0][0],H[0][1]).r(null,null,5);p.L.push('G99 G81 X'+f(H[0][0])+' Y'+f(H[0][1])+' Z-2. R2. F150');H.slice(1).forEach(h=>p.L.push('X'+f(h[0])+' Y'+f(h[1])));p.L.push('G80');
    p.tool(10,'BORR D7',2800);p.r(H[0][0],H[0][1]).r(null,null,5);p.L.push('G99 G83 X'+f(H[0][0])+' Y'+f(H[0][1])+' Z-17. R2. Q4. F250');H.slice(1).forEach(h=>p.L.push('X'+f(h[0])+' Y'+f(h[1])));p.L.push('G80');return p.end();}},
 {id:'fäste',n:'Fäste med avlånga hål',k:'metall',lvl:3,mat:'en-aw-6082',st:[90,50,8],tools:[{t:1,name:'Pinnfräs Ø6',d:6,h:40,type:'endmill'}],
  d:'En platta med två avlånga hål för justering och rundade hörn. Spåren fräses i flera djup fram och tillbaka, och plattan fräses ut med flikar.',
  make(){const p=Prog('Faste').head(1,'PINNFRAS D6',8000);[[20,25],[70,25]].forEach((c,i)=>{p.c('SPAR 6 X 20 NR '+(i+1));p.r(c[0],c[1]-7).r(null,null,2);
      steps(-8.3,1.5).forEach((z,j)=>{p.g1(null,null,z,120);p.g1(c[0],j%2?c[1]-7:c[1]+7,null,500);});p.r(null,null,5);});
    p.c('UTSAGNING 80 X 40 R6');profile(p,rrect(5-3,5-3,85+3,45+3,9,true),steps(-8.3,2),700,150,[0,4],-6.5,6);return p.end();}}];

/* ---------- förhandsbild: G0/G1/G2/G3 i XY ---------- */
function preview(code,W,H,st){const seg=[],dots=[];let x=0,y=0,z=25,mode=0,cyc=false;
  code.split('\n').forEach(l=>{const s=l.replace(/\(.*?\)/g,'').toUpperCase();const g=s.match(/G0*([0-3])(?!\d)/);if(g)mode=+g[1];if(/G80/.test(s)){cyc=false;return;}if(/G8[1-9]/.test(s))cyc=true;if(cyc){const mx=s.match(/X(-?[\d.]+)/),my=s.match(/Y(-?[\d.]+)/);if(mx)x=+mx[1];if(my)y=+my[1];dots.push([x,y]);return;}
    const v=k=>{const m=s.match(new RegExp(k+'(-?[\\d.]+)'));return m?+m[1]:null;};const nx=v('X'),ny=v('Y'),nz=v('Z');if(nx==null&&ny==null&&nz==null)return;
    const X=nx!=null?nx:x,Y=ny!=null?ny:y,Z=nz!=null?nz:z;
    if(mode>=2){const I=v('I')||0,J=v('J')||0,cx=x+I,cy=y+J,R=Math.hypot(I,J);let a0=Math.atan2(y-cy,x-cx),a1=Math.atan2(Y-cy,X-cx);let sw=mode===2?a0-a1:a1-a0;while(sw<=1e-6)sw+=2*Math.PI;const n=Math.max(6,Math.ceil(sw*R/1.5));let px=x,py=y;
      for(let i=1;i<=n;i++){const a=a0+(mode===2?-1:1)*sw*i/n,qx=cx+R*Math.cos(a),qy=cy+R*Math.sin(a);seg.push([px,py,qx,qy,Math.min(z,Z),1]);px=qx;py=qy;}}
    else if(X!==x||Y!==y)seg.push([x,y,X,Y,Math.min(z,Z),mode]);x=X;y=Y;z=Z;});
  const pad=6,sc=Math.min((W-2*pad)/st[0],(H-2*pad)/st[1]),ox=(W-st[0]*sc)/2,oy=(H-st[1]*sc)/2,P=(a,b)=>[ox+a*sc,H-oy-b*sc];
  const [ax,ay]=P(0,st[1]);let svg=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" aria-hidden="true"><rect x="${ax}" y="${ay}" width="${st[0]*sc}" height="${st[1]*sc}" rx="2" fill="var(--panel2)" stroke="var(--border)"/>`;
  let d='';seg.forEach(q=>{if(q[5]===0||q[4]>0)return;const a=P(q[0],q[1]),b=P(q[2],q[3]);d+=`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;});
  return svg+`<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"/>`+dots.map(q=>{const a=P(q[0],q[1]);return `<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="2.6" fill="none" stroke="var(--accent)" stroke-width="1.4"/>`;}).join('')+'</svg>';}

/* ---------- öppna ett projekt ---------- */
function open(P){const code=P.make();
  P.tools.forEach(n=>{const i=toolTable.findIndex(x=>Number(x.t)===n.t);if(i>=0)toolTable[i]=Object.assign({},toolTable[i],n);else toolTable.push(Object.assign({},n));});
  toolTable=normalizeTools(toolTable);toolTable.sort((a,b)=>Number(a.t)-Number(b.t));saveJSON('gkodviz_tools_v1',toolTable);try{renderToolTable();}catch(e){}
  if(window.ritaSetDialect&&window.RITA_DIALECT!=='fanuc')ritaSetDialect('fanuc',true);
  if(typeof phSettings!=='undefined'){phSettings.mat=P.mat;try{phSave();}catch(e){}const ms=document.getElementById('cncStockMat');if(ms){ms.value=P.mat;ms.dispatchEvent(new Event('change'));}}
  if(window.gvSetStock)gvSetStock(0,P.st[0],0,P.st[1],0,-P.st[2]);
  loadTextIntoEditor(code);
  if(typeof stockMode!=='undefined'&&!stockMode){const b=document.getElementById('cncFrasBtn');b&&b.click();}
  statusEl.textContent=t('Projekt')+': '+t(P.n)+'. '+t('Tryck Spela för att se det fräsas.');
  if(window.gvToast)gvToast(P.n,esc(t('Råämne'))+' '+P.st.join(' × ')+' mm · '+esc(t(MATN[P.mat]||P.mat))+'. '+esc(t('Tryck Spela för att se det fräsas.')),[{l:'Spela',pri:1,a:()=>{const b=document.getElementById('playBtn');b&&b.click();}}],15000);}
const MATN={ek:'Ek',plywood:'Plywood',bjork:'Björk',valnot:'Valnöt',furu:'Furu','pom-c':'POM (acetal)','en-aw-6082':'Aluminium 6082'};
const KAT={alla:'Alla',tra:'Trä',plast:'Plast',metall:'Metall'};
const LVL=['','Nybörjare','Lite van','Van'];
function win(){const W=(window.gvWin)('Galleri med projekt',`<p class="gp-muted">${esc(t('Färdiga program att öppna, köra och ändra i. Råämnet, materialet och verktygen ställs in åt dig.'))}</p>
  <div class="gx-tabs" role="tablist">${Object.entries(KAT).map(([k,n],i)=>`<button type="button" role="tab" data-k="${k}"${i?'':' class="on"'}>${esc(t(n))}</button>`).join('')}</div>
  <div class="gx-grid">${PROJ.map((P,i)=>`<button type="button" class="gx-card" data-i="${i}" data-k="${P.k}">${preview(P.make(),220,120,P.st)}<b>${esc(t(P.n))}</b><span class="gx-meta">${esc(t(MATN[P.mat]||P.mat))} · ${P.st.join(' × ')} mm · ${esc(t(LVL[P.lvl]))}</span><span class="gx-d">${esc(t(P.d))}</span></button>`).join('')}</div>`,{w:860});
  W.qa('.gx-card').forEach(b=>b.onclick=()=>{W.close();open(PROJ[+b.dataset.i]);});
  W.qa('.gx-tabs button').forEach(b=>b.onclick=()=>{W.qa('.gx-tabs button').forEach(x=>x.classList.toggle('on',x===b));const k=b.dataset.k;W.qa('.gx-card').forEach(c=>c.style.display=k==='alla'||c.dataset.k===k?'':'none');});}
const css=document.createElement('style');css.textContent=`.gx-tabs{display:flex;gap:6px;margin:8px 0 10px;flex-wrap:wrap}.gx-tabs button{font:600 13px system-ui,sans-serif;padding:5px 12px;border-radius:999px;border:1.5px solid var(--border);background:var(--panel2);color:var(--text);cursor:pointer}.gx-tabs button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.gx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
.gx-card{display:flex;flex-direction:column;gap:4px;text-align:left;padding:8px 10px 10px;border:1.5px solid var(--border);border-radius:8px;background:var(--panel);color:var(--text);cursor:pointer;font:13px/1.4 system-ui,sans-serif}
.gx-card:hover,.gx-card:focus-visible{border-color:var(--accent)}.gx-card b{font-size:14px}.gx-meta{color:var(--muted);font-size:12px}.gx-d{font-size:12.5px;color:var(--text);opacity:.85;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}`;document.head.appendChild(css);
window.gvGalleri={win,open:id=>{const P=PROJ.find(p=>p.id===id);if(P)open(P);},list:PROJ};
(window.gvMenuHooks=window.gvMenuHooks||[]).push(L=>{if(window.GV_SVARV)return;const E=L.find(m=>m.t==='Exempel');if(E)E.i.unshift({l:'Galleri med projekt …',a:win},{sep:1});});
if(window.gvMenuRebuild)gvMenuRebuild();
})();
