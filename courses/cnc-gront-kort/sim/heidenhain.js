/* Heidenhain Klartext (TNC 320, 530, 620 och 640).
   Läsning: blocken körs i tur och ordning, med etiketter, upprepningar, underprogram och Q-parametrar,
   och skrivs om till Fanuc-kod. Varje Fanuc-rad minns vilken Klartext-rad den kommer från, så banorna pekar på rätt rad.
   Skrivning: Fanuc-kod blir Klartext (L, CC och C, CR, TOOL CALL och cykler med Q-parametrar). */
(function(){
const T=s=>(window.cncT||String)(s);
const num=v=>String(+(+v).toFixed(4));
const sg=v=>{v=+(+v).toFixed(4);if(!v)v=0;return (v<0?'-':'+')+Math.abs(v);};
const D2R=Math.PI/180;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cmt=x=>'('+String(x).replace(/[()]/g,' ').replace(/\s+/g,' ').trim()+')';

/* ---------- känna igen Klartext ---------- */
const KEY=/^\s*(?:\d+\s+)?(BEGIN\s+PGM|END\s+PGM|BLK\s+FORM|TOOL\s+(?:CALL|DEF)|CYCL\s+(?:DEF|CALL)|APPR\s+L|DEP\s+L|APPR\s+CT|DEP\s+CT|CALL\s+(?:LBL|PGM)|LBL\s+\S|PATTERN\s+DEF|FN\s*\d+\s*:)/im;
function isKT(text){text=String(text);return KEY.test(text)||/^\s*\d+\s+(L|CC|C|CR|CT|LP|CP)\s+(I?[XYZ]|P[RA]|IP[RA]|DR|R[0LR]|FMAX)/im.test(text);}

/* ---------- uttryck med Q-parametrar ---------- */
const FN={SQRT:Math.sqrt,SQ:a=>a*a,SIN:a=>Math.sin(a*D2R),COS:a=>Math.cos(a*D2R),TAN:a=>Math.tan(a*D2R),ASIN:a=>Math.asin(a)/D2R,ACOS:a=>Math.acos(a)/D2R,ATAN:a=>Math.atan(a)/D2R,
  ABS:Math.abs,INT:Math.trunc,NEG:a=>-a,FRAC:a=>a-Math.trunc(a),LN:Math.log,LOG:Math.log10,EXP:Math.exp,SGN:Math.sign};
function ev(s,Q){s=String(s).toUpperCase().replace(/\s+/g,'').replace(/DIV/g,'/');let i=0;
  const rest=()=>s.slice(i);
  function prim(){const c=s[i];
    if(c==='+'){i++;return prim();}if(c==='-'){i++;return -prim();}
    if(c==='('){i++;const v=add();if(s[i]===')')i++;return v;}
    let m=/^Q[LRS]?\d+/.exec(rest());if(m){i+=m[0].length;const v=Q[m[0]];return Number.isFinite(v)?v:0;}
    m=/^(SQRT|SQ|SIN|COS|TAN|ASIN|ACOS|ATAN|ABS|INT|NEG|FRAC|LN|LOG|EXP|SGN)/.exec(rest());if(m){i+=m[0].length;return FN[m[1]](prim());}
    if(s.startsWith('PI',i)){i+=2;return Math.PI;}
    m=/^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/.exec(rest());if(m){i+=m[0].length;return parseFloat(m[0]);}
    throw 0;}
  function pw(){let v=prim();while(s[i]==='^'){i++;v=Math.pow(v,prim());}return v;}
  function mul(){let v=pw();while(s[i]==='*'||s[i]==='/'){const o=s[i++],b=pw();v=o==='*'?v*b:v/b;}return v;}
  function add(){let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],b=mul();v=o==='+'?v+b:v-b;}return v;}
  try{const v=add();return i===s.length?v:NaN;}catch(e){return NaN;}}

/* ---------- block: radnummer, ~ för fortsättning och parametrar på egna rader ---------- */
function blocks(src){const B=[];let cur=null;
  for(let i=0;i<src.length;i++){let s=src[i].replace(/\s+$/,'');let cont=false;
    if(/~$/.test(s)){cont=true;s=s.slice(0,-1);}
    let cm='';const sc=s.indexOf(';');if(sc>=0){cm=s.slice(sc+1).replace(/~\s*$/,'').trim();s=s.slice(0,sc);}
    s=s.trim();
    const param=/^(Q[LR]?\d+\s*=|(POS|ROW|PAT|FRAME|CIRC|PITCHCIRC)\d+\s*\()/i.test(s);
    if(cur&&(cur.open||(param&&cur.def))){if(s)cur.code+=' '+s;cur.lis.push(i);cur.open=cont;continue;}
    const m=s.match(/^(\d+)(?:\s+|$)(.*)$/);if(m)s=m[2].trim();
    cur={li:i,lis:[i],code:s,cmt:cm,open:cont,def:/^(CYCL\s+DEF\s+\d{3}|PATTERN\s+DEF)/i.test(s)};B.push(cur);}
  B.forEach(b=>{b.U=b.code.toUpperCase().replace(/\s+/g,' ').trim();});
  return B;}

/* ord i ett rörelseblock: X+10 IY-5 R0 FMAX M3 … */
const TOK=/(FMAX|FAUTO|FU|FZ|F|DR|RL|RR|R|IX|IY|IZ|IPA|IPR|PA|PR|CCA|LEN|X|Y|Z|A|B|C|M)([+-]?(?:\d+\.?\d*|\.\d+|Q[LRS]?\d+|\([^)]*\))|[+-](?![\d.Q(]))?/g;
function toks(s){s=String(s).replace(/\s+/g,'');const o={M:[]};let m;TOK.lastIndex=0;
  while((m=TOK.exec(s))){const k=m[1],v=m[2]==null?'':m[2];if(k==='M'){if(v!=='')o.M.push(v);continue;}o[k]=v;}
  return o;}

/* ---------- namn på cyklerna och Q-parametrarna ---------- */
const CYN={1:'Djupborrning (äldre cykel)',2:'Gängning (äldre cykel)',4:'Fickfräsning (äldre cykel)',5:'Cirkulär ficka (äldre cykel)',7:'Nollpunktsförskjutning',8:'Spegling',9:'Väntetid',10:'Vridning',11:'Skalning',17:'Gängning utan flytande hållare (äldre cykel)',19:'Bearbetningsplan',32:'Tolerans',
  200:'Borrning',201:'Brotschning',202:'Urborrning',203:'Universalborrning',205:'Djupborrning',206:'Gängning med flytande hållare',207:'Gängning utan flytande hållare',208:'Borrfräsning',209:'Gängning med spånbrytning',
  220:'Hålbild på en cirkel',221:'Hålbild i rader',233:'Planfräsning',240:'Centrering',247:'Välj nollpunkt',251:'Rektangulär ficka',252:'Cirkulär ficka',253:'Spår',256:'Rektangulär tapp',257:'Cirkulär tapp'};
const CYW={200:['BORRNING','DRILLING'],201:['BROTSCHNING','REAMING'],202:['URSVARVNING','BORING'],203:['UNIVERSALBORRNING','UNIVERSAL DRILLING'],207:['GAENGNING GS','RIGID TAPPING'],209:['GAENGNING SPANBR.','TAPPING W/ CHIP BRKG'],9:['VAENTETID','DWELL TIME']};
const QN={200:'Säkerhetsavstånd över ytan',201:'Djup, räknat från ytan (negativt)',202:'Skärdjup per gång',203:'Ytans Z-koordinat',204:'Andra säkerhetsavståndet (rörelser mellan hålen)',205:'Minsta skärdjup',206:'Matning nedåt (mm/min)',207:'Matning vid fräsning (mm/min)',
  208:'Matning uppåt',210:'Väntetid uppe (s)',211:'Väntetid i botten (s)',212:'Minskning av skärdjupet per gång',213:'Antal spånbrytningar innan verktyget går upp',214:'Riktning för frikörning',215:'Bearbetning: 0 grov och fin, 1 grov, 2 fin',
  216:'Centrum i X',217:'Centrum i Y',218:'Längd i X',219:'Bredd i Y',220:'Hörnradie',222:'Råämnets diameter',223:'Färdig diameter',224:'Vridning (grader)',225:'Startpunkt i X',226:'Startpunkt i Y',227:'Startpunkt i Z (ytan)',
  237:'Avstånd mellan hålen i X',238:'Avstånd mellan hålen i Y',239:'Stigning (negativ = vänstergänga)',241:'Antal hål',242:'Antal kolumner',243:'Antal rader',244:'Hålcirkelns diameter',245:'Startvinkel',246:'Slutvinkel',247:'Vinkelsteg (0 = räknas ut)',
  253:'Matning vid förpositionering',256:'Frikörning vid spånbrytning',257:'Djup till spånbrytning',258:'Säkerhetsavstånd ovanför förra djupet',301:'Mellan hålen: 0 på säkerhetsavståndet, 1 på andra säkerhetsavståndet',334:'Skärdjup per varv',335:'Hålets diameter',336:'Spindelns vinkel',
  338:'Skärdjup vid finbearbetning',339:'Nollpunktens nummer',342:'Förborrad diameter',343:'0 = djup, 1 = diameter',344:'Diameter (försänkning)',350:'Riktning: 1 längs X, 2 längs Y',351:'Fräsriktning: +1 medfräsning, -1 motfräsning',357:'Avstånd till sidan',365:'Rörelse mellan hålen',
  366:'Nedmatning: 0 rakt ned, 1 i spiral, 2 pendlande',367:'Läge: 0 = mitten där verktyget står',368:'Tilläggsmått på sidan',369:'Tilläggsmått i botten',370:'Banöverlapp (gånger verktygsradien)',374:'Vridning (grader)',376:'Startvinkel',385:'Matning vid finbearbetning',386:'Slutpunkt i Z',389:'Strategi',395:'Djupet räknas från: 0 spetsen, 1 hela diametern',
  424:'Råämnets längd i X',425:'Råämnets bredd i Y',437:'Var verktyget börjar'};

/* ---------- läsning ---------- */
function read(text){
  const src=String(text).replace(/\r\n?/g,'\n').split('\n');
  const log={changes:[],warns:[],notes:[],stock:null};
  if(!isKT(text))return {code:src.join('\n'),map:src.map((_,i)=>i),log,kt:false};
  const B=blocks(src);
  const seen=new Set();
  const warn=(li,m)=>log.warns.push({li,m});
  const warn1=(li,m)=>{if(seen.has(m))return;seen.add(m);warn(li,m);};
  const note1=(li,m)=>{if(seen.has('n'+m))return;seen.add('n'+m);log.notes.push({li,m});};
  const labels={};
  B.forEach((b,i)=>{const m=b.U.match(/^LBL\s*(?:"([^"]*)"|(\S+))/);if(m){const n=(m[1]!=null?m[1]:m[2]).toUpperCase();if(n!=='0'&&labels[n]==null)labels[n]=i;}});
  const Q={};const val=v=>v==null||v===''?NaN:ev(v,Q);
  const E=[];let cli=0;
  const raw=(txt,o)=>E.push(Object.assign({k:'raw',txt,li:cli},o||{}));
  let P={x:0,y:0,z:0};const known={x:false,y:false,z:false};
  let F=null,fTool=null,S=null,tool=null,comp=40,lastDR=-1,CC=null,dir=null,lastMv=null,pend=null,cyc=null,m89=false,pat=null,toolN=0;
  const toolR={},toolNames={};
  const tr={dx:0,dy:0,dz:0,rot:0,sc:1,mx:1,my:1};
  const Tp=p=>{const c=Math.cos(tr.rot*D2R),s=Math.sin(tr.rot*D2R),x=tr.sc*tr.mx*p.x,y=tr.sc*tr.my*p.y;return {x:tr.dx+c*x-s*y,y:tr.dy+s*x+c*y,z:tr.dz+tr.sc*p.z};};
  const Ti=q=>{const c=Math.cos(tr.rot*D2R),s=Math.sin(tr.rot*D2R),vx=q.x-tr.dx,vy=q.y-tr.dy;return {x:(c*vx+s*vy)/(tr.sc*tr.mx),y:(-s*vx+c*vy)/(tr.sc*tr.my),z:(q.z-tr.dz)/tr.sc};};
  const flip=()=>tr.mx*tr.my<0;

  /* geometri i utdata (maskinens koordinater) */
  const isXY=e=>e&&e.k==='mv'&&Math.hypot(e.p1.x-e.p0.x,e.p1.y-e.p0.y)>1e-9||(e&&e.k==='mv'&&(e.g===2||e.g===3));
  const unit=(x,y)=>{const l=Math.hypot(x,y)||1;return {x:x/l,y:y/l};};
  const tanAt=(e,p)=>e.g===2||e.g===3?(e.ccw?unit(-(p.y-e.c.y),p.x-e.c.x):unit(p.y-e.c.y,-(p.x-e.c.x))):unit(e.p1.x-e.p0.x,e.p1.y-e.p0.y);
  const sweep=e=>{const a0=Math.atan2(e.p0.y-e.c.y,e.p0.x-e.c.x),a1=Math.atan2(e.p1.y-e.c.y,e.p1.x-e.c.x);let d=e.ccw?a1-a0:a0-a1;while(d<=1e-9)d+=2*Math.PI;return d;};
  const elen=e=>e.g===2||e.g===3?Math.hypot(e.p0.x-e.c.x,e.p0.y-e.c.y)*sweep(e):Math.hypot(e.p1.x-e.p0.x,e.p1.y-e.p0.y);
  const rotP=(p,c,a)=>{const s=Math.sin(a),k=Math.cos(a),x=p.x-c.x,y=p.y-c.y;return {x:c.x+k*x-s*y,y:c.y+s*x+k*y};};
  const back=(e,d)=>e.g===2||e.g===3?rotP(e.p1,e.c,(e.ccw?-1:1)*d/Math.hypot(e.p1.x-e.c.x,e.p1.y-e.c.y)):(t=>({x:e.p1.x-t.x*d,y:e.p1.y-t.y*d}))(tanAt(e,e.p1));
  const fwd=(e,d)=>e.g===2||e.g===3?rotP(e.p0,e.c,(e.ccw?1:-1)*d/Math.hypot(e.p0.x-e.c.x,e.p0.y-e.c.y)):(t=>({x:e.p0.x+t.x*d,y:e.p0.y+t.y*d}))(tanAt(e,e.p0));
  function center(a,b,r,ccw,major){const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1e-9,h=L/2;if(r<h)r=h;const k=Math.sqrt(Math.max(0,r*r-h*h)),side=(ccw?1:-1)*(major?-1:1);
    return {x:(a.x+b.x)/2-dy/L*k*side,y:(a.y+b.y)/2+dx/L*k*side};}
  const outEl=(g,p0,p1,o)=>{o=o||{};const e={k:'mv',g,p0:{...p0},p1:{...p1},li:o.li!=null?o.li:cli,f:g===0?null:(o.f!=null?o.f:F),comp:o.comp!=null?o.comp:comp,m:o.m||[],kn:{x:true,y:true,z:known.z}};
    if(o.c){e.c={x:o.c.x,y:o.c.y};e.ccw=g===3;}return e;};

  function resolve(pd,next){
    if(pd.k==='rnd'||pd.k==='chf'){const prev=pd.prev;
      if(!prev||!isXY(prev)){warn(pd.li,pd.k==='rnd'?'RND saknar ett element före hörnet.':'CHF saknar ett element före hörnet.');return;}
      const t1=tanAt(prev,prev.p1),t2=tanAt(next,next.p0),cr=t1.x*t2.y-t1.y*t2.x,th=Math.atan2(cr,t1.x*t2.x+t1.y*t2.y);
      if(Math.abs(th)<1e-6)return;
      const tl=pd.k==='rnd'?pd.r*Math.tan(Math.abs(th)/2):pd.r;
      if(!(tl<elen(prev)-1e-6&&tl<elen(next)-1e-6)){warn(pd.li,pd.k==='rnd'?'Radien i RND är för stor för elementen runt hörnet. Hörnet blir skarpt.':'Fasen i CHF är för stor för elementen runt hörnet. Hörnet blir skarpt.');return;}
      const z=prev.p1.z,q1=back(prev,tl),q2=fwd(next,tl);
      prev.p1={x:q1.x,y:q1.y,z};next.p0={x:q2.x,y:q2.y,z:next.p0.z};
      const e=outEl(pd.k==='rnd'?(cr>0?3:2):1,prev.p1,{x:q2.x,y:q2.y,z},{li:pd.li,f:pd.f!=null?pd.f:next.f,comp:next.comp,c:pd.k==='rnd'?center(q1,q2,pd.r,cr>0,false):null});
      E.push(e);return;}
    if(pd.k==='appr'){const PA=pd.PA,t=tanAt(next,next.p0),left=pd.comp!==42,n=left?{x:-t.y,y:t.x}:{x:t.y,y:-t.x},ccw=left,z=PA.z;
      const line=(a,b,cp)=>E.push(outEl(1,a,b,{li:pd.li,f:pd.f,comp:cp}));
      if(pd.type==='LT'||pd.type==='LN'){const H=pd.type==='LT'?{x:PA.x-t.x*pd.len,y:PA.y-t.y*pd.len,z}:{x:PA.x+n.x*pd.len,y:PA.y+n.y*pd.len,z};
        line(pd.PS,H,pd.comp);line(H,PA,pd.comp);}
      else{const C={x:PA.x+n.x*pd.r,y:PA.y+n.y*pd.r};let H;
        if(pd.type==='CT'){const h=rotP(PA,C,(ccw?-1:1)*pd.cca*D2R);H={x:h.x,y:h.y,z};}
        else{const d=Math.hypot(pd.PS.x-C.x,pd.PS.y-C.y);if(d<=pd.r+1e-9){line(pd.PS,PA,pd.comp);return;}const ph=Math.atan2(pd.PS.y-C.y,pd.PS.x-C.x)+(ccw?1:-1)*Math.acos(pd.r/d);H={x:C.x+pd.r*Math.cos(ph),y:C.y+pd.r*Math.sin(ph),z};}
        line(pd.PS,H,pd.comp);E.push(outEl(ccw?3:2,H,PA,{li:pd.li,f:pd.f,comp:pd.comp,c:C}));}
      next.p0={...PA};}}
  function add(e){
    const xy=isXY(e);
    if(pend&&xy){const pd=pend;pend=null;resolve(pd,e);}
    E.push(e);if(xy)lastMv=e;}
  function flushPend(){if(!pend)return;const pd=pend;pend=null;
    if(pd.k==='appr'){E.splice(pd.at,0,outEl(1,pd.PS,pd.PA,{li:pd.li,f:pd.f,comp:pd.comp}));}}

  /* rörelser i programmets koordinater */
  function mv(g,p1,o){o=o||{};const a=Tp(P),b=Tp(p1);
    if(g!==2&&g!==3&&Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<1e-9&&!(o.m&&o.m.length)){P={...p1};return null;}
    const e={k:'mv',g,p0:a,p1:b,li:cli,f:g===0?null:(o.f!=null?o.f:F),comp:o.comp!=null?o.comp:comp,m:o.m||[],kn:{x:known.x,y:known.y,z:known.z}};
    if(g===2||g===3){e.c=Tp({x:o.c.x,y:o.c.y,z:p1.z});e.ccw=(g===3)!==flip();e.g=e.ccw?3:2;e.kn={x:true,y:true,z:known.z};
      const t=g===3?unit(-(p1.y-o.c.y),p1.x-o.c.x):unit(p1.y-o.c.y,-(p1.x-o.c.x));dir=t;}
    else if(Math.hypot(p1.x-P.x,p1.y-P.y)>1e-9)dir=unit(p1.x-P.x,p1.y-P.y);
    P={...p1};add(e);return e;}
  function arcP(cx,cy,r,a0,sw,z0,z1,f,o){o=o||{};const n=Math.max(1,Math.ceil(Math.abs(sw)/180-1e-9));
    for(let i=1;i<=n;i++){const a=(a0+sw*i/n)*D2R;mv(sw>0?3:2,{x:cx+r*Math.cos(a),y:cy+r*Math.sin(a),z:z0+(z1-z0)*i/n},{c:{x:cx,y:cy},f,m:i===1?o.m:[]});}}
  const setKnown=g=>{['x','y','z'].forEach(k=>{if(g[k])known[k]=true;});};
  function coords(o){const p={...P},g={};
    ['X','Y','Z'].forEach(a=>{const k=a.toLowerCase();let v;
      if(o[a]!=null&&o[a]!==''){v=val(o[a]);if(Number.isFinite(v)){p[k]=v;g[k]=1;}else warn(cli,'Värdet för '+a+' går inte att räkna ut.');}
      else if(o['I'+a]!=null&&o['I'+a]!==''){v=val(o['I'+a]);if(Number.isFinite(v)){p[k]=P[k]+v;g[k]=1;}else warn(cli,'Värdet för I'+a+' går inte att räkna ut.');}});
    return {p,g};}
  function feedOf(o){
    if(o.FMAX!=null)return 'max';
    if(o.FAUTO!=null){if(fTool!=null)F=fTool;return F;}
    if(o.FU!=null&&o.FU!==''){const v=val(o.FU);if(Number.isFinite(v)){F=v*(S||0);if(!S)warn1(cli,'FU (matning per varv) behöver ett varvtal i TOOL CALL.');}return F;}
    if(o.FZ!=null&&o.FZ!==''){warn1(cli,'FZ (matning per tand) räknas som mm/min.');}
    const fz=o.F!=null&&o.F!==''?o.F:(o.FZ!=null&&o.FZ!==''?o.FZ:null);
    if(fz!=null){const v=val(fz);if(Number.isFinite(v))F=v;}
    return F;}
  function setComp(o){if(o.RL!=null)comp=41;else if(o.RR!=null)comp=42;else if(o.R==='0')comp=40;}
  const M_OK=new Set([0,1,2,3,4,5,6,7,8,9,30]);
  function mcodes(list){const r={list:[],end:false,m99:false,m89:false,m91:false};
    list.forEach(v=>{const n=Math.round(val(v));if(!Number.isFinite(n))return;
      if(n===99)r.m99=true;else if(n===89)r.m89=true;else if(n===91||n===92)r.m91=true;
      else if(n===13)r.list.push('M3','M8');else if(n===14)r.list.push('M4','M8');
      else if(M_OK.has(n)){r.list.push('M'+n);if(n===2||n===30)r.end=true;}
      else note1(cli,'M'+n+' påverkar inte simuleringen.');});
    return r;}

  /* ---------- cykler ---------- */
  const tRad=()=>{if(toolR[tool]!=null)return toolR[tool];const t=typeof toolByNumber==='function'?toolByNumber(tool):null;if(t&&t.d>0)return t.d/2;return null;};
  function needR(){let r=tRad();if(r==null){r=5;warn1(cli,'Verktygets radie är okänd (lägg verktyget i verktygslådan eller skriv TOOL DEF med R). G-vis räknar med Ø10.');}return r;}
  const q=(c,n,d)=>c.q[n]!=null&&Number.isFinite(c.q[n])?c.q[n]:d;
  function up(zc){if(!known.z||P.z<zc-1e-9){known.z=true;mv(0,{...P,z:zc});}}
  function positionTo(x,y,zc){up(zc);known.x=known.y=true;mv(0,{x,y,z:P.z});}
  function levels(surf,depth,peck){const bot=surf+depth,L=[];if(!(peck>0)||peck>=Math.abs(depth)-1e-9){L.push(bot);return L;}
    let z=surf;while(z-peck>bot+1e-9){z-=peck;L.push(z);}L.push(bot);return L;}
  function drill(code,x,y,surf,setup,depth,f,extra,q204){
    if(!(depth<0)){warn(cli,'Djupet (Q201) ska vara negativt. Inget hål borras.');return;}
    const R=surf+Math.abs(setup),hp=Tp({x,y,z:surf+depth}),rp=Tp({x,y,z:R});
    if(!Number.isFinite(f)||f<=0){f=F;if(!(f>0))warn1(cli,'Cykeln saknar matning (Q206).');}
    raw('G99 '+code+' X'+num(hp.x)+' Y'+num(hp.y)+' Z'+num(hp.z)+' R'+num(rp.z)+(extra||'')+(f>0?' F'+num(f):''),{pos:{x:hp.x,y:hp.y,z:rp.z},f:f>0?f:null,comp:40});
    raw('G80');P={x,y,z:R};known.x=known.y=known.z=true;comp=40;
    if(q204>Math.abs(setup))mv(0,{x,y,z:surf+q204});}
  function runCycle(c,x,y,ov){ov=ov||{};const n=c.n;comp=40;known.x=known.y=true;
    if(c.old){const v=c.v,setup=Math.abs(v[1]||0),surf=P.z-setup;
      if(n===1){const peck=Math.abs(v[3]||0),dw=v[4]||0,f=c.f[5]!=null?c.f[5]:v[5];drill(peck>0&&peck<Math.abs(v[2])?'G83':(dw>0?'G82':'G81'),x,y,surf,setup,v[2],f,(peck>0&&peck<Math.abs(v[2])?' Q'+num(peck):'')+(dw>0?' P'+Math.round(dw*1000):''),0);return;}
      if(n===2){drill('G84',x,y,surf,setup,v[2],c.f[4]!=null?c.f[4]:v[4],'',0);return;}
      if(n===17){const p=v[3]||1;drill(p<0?'G74':'G84',x,y,surf,setup,v[2],Math.abs(p)*(S||500),'',0);return;}
      if(n===4){pocketRect({cx:x,cy:y,L:Math.abs(v[4]||0),W:Math.abs(v[5]||0),rc:c.rad||0,rot:0,surf,setup,depth:v[2],peck:Math.abs(v[3]||0),fPl:c.f[3],fMill:c.f[6]!=null?c.f[6]:v[6],ccw:c.dr!=='-',q204:0,fin:0});return;}
      if(n===5){pocketCirc({cx:x,cy:y,D:2*Math.abs(v[4]||0),surf,setup,depth:v[2],peck:Math.abs(v[3]||0),fPl:c.f[3],fMill:c.f[5]!=null?c.f[5]:v[5],ccw:c.dr!=='-',q204:0,fin:0});return;}
      warn1(cli,'Cykel '+n+' simuleras inte.');return;}
    const surf=(ov.surf!=null?ov.surf:q(c,203,0))+(ov.dz||0),setup=Math.abs(ov.setup!=null?ov.setup:q(c,200,2)),q204=ov.q204!=null?ov.q204:q(c,204,0),depth=q(c,201,-1),f=q(c,206,F),dw=q(c,211,0);
    const P_=dw>0?' P'+Math.round(dw*1000):'';
    const peckCode=(pk)=>pk>0&&pk<Math.abs(depth)-1e-9;
    switch(n){
      case 200:{const pk=q(c,202,0);drill(peckCode(pk)?'G83':(dw>0?'G82':'G81'),x,y,surf,setup,depth,f,(peckCode(pk)?' Q'+num(pk):'')+P_,q204);return;}
      case 203:{const pk=q(c,202,0),br=q(c,213,0);drill(peckCode(pk)?(br>0?'G73':'G83'):(dw>0?'G82':'G81'),x,y,surf,setup,depth,f,(peckCode(pk)?' Q'+num(pk):'')+P_,q204);return;}
      case 205:{const pk=q(c,202,0);drill(peckCode(pk)?'G83':'G81',x,y,surf,setup,depth,f,(peckCode(pk)?' Q'+num(pk):'')+P_,q204);return;}
      case 201:drill(dw>0?'G89':'G85',x,y,surf,setup,depth,f,P_,q204);return;
      case 202:drill('G86',x,y,surf,setup,depth,f,P_,q204);return;
      case 206:drill('G84',x,y,surf,setup,depth,f,'',q204);return;
      case 207:case 209:{const p=q(c,239,1);if(!S)warn1(cli,'Gängningen behöver ett varvtal (S i TOOL CALL).');drill(p<0?'G74':'G84',x,y,surf,setup,depth,Math.abs(p)*(S||500),'',q204);return;}
      case 240:{let d=depth;if(q(c,343,0)===1){d=-Math.abs(q(c,344,0))/2;note1(cli,'Cykel 240 med diameter: G-vis räknar med en spets på 90°.');}drill(dw>0?'G82':'G81',x,y,surf,setup,d,f,P_,q204);return;}
      case 208:{boreMill(c,x,y,surf,setup,depth,q204);return;}
      case 251:{const L=q(c,218,0),W=q(c,219,0),pos=q(c,367,0),off=[[0,0],[L/2,W/2],[-L/2,W/2],[-L/2,-W/2],[L/2,-W/2]][pos]||[0,0];
        pocketRect({cx:x+off[0],cy:y+off[1],L,W,rc:q(c,220,0),rot:q(c,224,0),surf,setup,depth,peck:q(c,202,0),fPl:q(c,206,F),fMill:q(c,207,F),ccw:q(c,351,1)>=0,q204,fin:q(c,215,0)===1?q(c,368,0):0,k:q(c,370,1)});return;}
      case 252:pocketCirc({cx:x,cy:y,D:q(c,223,0),surf,setup,depth,peck:q(c,202,0),fPl:q(c,206,F),fMill:q(c,207,F),ccw:q(c,351,1)>=0,q204,fin:q(c,215,0)===1?q(c,368,0):0,k:q(c,370,1)});return;
      case 253:{const L=q(c,218,0),W=q(c,219,0),pos=q(c,367,0),off=[0,L/2,L/2-W/2,-(L/2-W/2),-L/2][pos]||0,a=q(c,374,0)*D2R;
        slot({cx:x+off*Math.cos(a),cy:y+off*Math.sin(a),L,W,rot:q(c,374,0),surf,setup,depth,peck:q(c,202,0),fPl:q(c,206,F),fMill:q(c,207,F),ccw:q(c,351,1)>=0,q204});return;}
      case 256:{const L=q(c,218,0),W=q(c,219,0),pos=q(c,367,0),off=[[0,0],[L/2,W/2],[-L/2,W/2],[-L/2,-W/2],[L/2,-W/2]][pos]||[0,0];
        studRect({cx:x+off[0],cy:y+off[1],L,W,BL:q(c,424,L+10),BW:q(c,425,W+10),rc:q(c,220,0),rot:q(c,224,0),surf,setup,depth,peck:q(c,202,0),fPl:q(c,206,F),fMill:q(c,207,F),cw:q(c,351,1)>=0,q204,k:q(c,370,1)});return;}
      case 257:studCirc({cx:x,cy:y,D:q(c,223,0),BD:q(c,222,q(c,223,0)+10),a0:q(c,376,0),surf,setup,depth,peck:q(c,202,0),fPl:q(c,206,F),fMill:q(c,207,F),cw:q(c,351,1)>=0,q204,k:q(c,370,1)});return;
      case 233:face(c,x,y);return;
      default:
        if(n>=262&&n<=267)warn1(cli,'Gängfräsning (cykel '+n+') simuleras inte.');
        else warn1(cli,'Cykel '+n+' simuleras inte.');}}
  function boreMill(c,x,y,surf,setup,depth,q204){const r=needR(),D=q(c,335,0),rh=D/2-r,pitch=Math.abs(q(c,334,1))||1,f=q(c,206,F),ccw=q(c,351,1)>=0;
    up(surf+setup);mv(0,{x,y,z:surf+setup});
    if(rh<=1e-6){mv(1,{x,y,z:surf+depth},{f});mv(0,{x,y,z:surf+setup});}
    else{const bot=surf+depth;mv(1,{x:x+rh,y,z:surf+setup},{f});let z=surf+setup,a=0;const s=ccw?1:-1;
      while(z>bot+1e-9){const z1=Math.max(bot,z-pitch),sw=360*(z-z1)/pitch;arcP(x,y,rh,a,s*sw,z,z1,f);a+=s*sw;z=z1;}
      arcP(x,y,rh,a,s*360,bot,bot,f);mv(1,{x,y,z:bot},{f});mv(0,{x,y,z:surf+setup});}
    if(q204>setup)mv(0,{x,y,z:surf+q204});}
  function loopAt(pts,f){pts.forEach(p=>{if(p.c)arcP(p.c.x,p.c.y,p.r,p.a0,p.sw,P.z,P.z,f);else mv(1,{x:p.x,y:p.y,z:P.z},{f,comp:40});});}
  /* rektangel med rundade hörn i lokala koordinater (mitt 0,0), som en lista med linjer och bågar */
  function rrect(hx,hy,rc,ccw){rc=Math.max(0,Math.min(rc,hx,hy));const out=[];
    const corners=[[hx,-hy,-90],[hx,hy,0],[-hx,hy,90],[-hx,-hy,180]];// moturs från nedre högra hörnet
    const seq=ccw?corners:[corners[3],corners[2],corners[1],corners[0]];
    // start mitt på nedre kanten
    for(let i=0;i<4;i++){const [cx,cy,a]=seq[i];
      if(rc>1e-9){const kx=cx-Math.sign(cx)*rc,ky=cy-Math.sign(cy)*rc;
        const aIn=ccw?a:a+90,sw=ccw?90:-90;
        out.push({x:kx+rc*Math.cos(aIn*D2R),y:ky+rc*Math.sin(aIn*D2R)});out.push({c:{x:kx,y:ky},r:rc,a0:aIn,sw});}
      else out.push({x:cx,y:cy});}
    out.push({x:0,y:-hy});return out;}
  function local(o){const a=(o.rot||0)*D2R,c=Math.cos(a),s=Math.sin(a);const L=(x,y)=>({x:o.cx+c*x-s*y,y:o.cy+s*x+c*y});
    return {L,map:pts=>pts.map(p=>p.c?{c:L(p.c.x,p.c.y),r:p.r,a0:p.a0+(o.rot||0),sw:p.sw}:L(p.x,p.y))};}
  function finish(o,x,y){mv(0,{x,y,z:o.surf+o.setup});if(o.q204>o.setup)mv(0,{x,y,z:o.surf+o.q204});}
  function pocketRect(o){const r=needR(),ax=o.L/2-r-(o.fin||0),ay=o.W/2-r-(o.fin||0),step=Math.max(0.05,(o.k||1)*r);
    if(ax<0||ay<0){warn(cli,'Verktyget är för stort för fickan.');return;}
    const T_=local(o),c0=T_.L(0,0);up(o.surf+o.setup);mv(0,{x:c0.x,y:c0.y,z:P.z});
    const n=Math.ceil(Math.max(ax,ay)/step-1e-9);
    levels(o.surf,o.depth,o.peck).forEach(z=>{mv(1,{x:c0.x,y:c0.y,z},{f:o.fPl,comp:40});let last='';
      for(let k=n;k>=0;k--){const hx=Math.max(0,ax-k*step),hy=Math.max(0,ay-k*step),key=hx+','+hy;if(key===last)continue;last=key;
        if(hx<1e-9&&hy<1e-9)continue;
        const pts=T_.map(rrect(hx,hy,k===0?Math.max(0,o.rc-r):0,o.ccw)),s0=T_.L(0,-hy);
        mv(1,{x:s0.x,y:s0.y,z},{f:o.fMill,comp:40});loopAt(pts,o.fMill);}
      mv(1,{x:c0.x,y:c0.y,z},{f:o.fMill,comp:40});});
    finish(o,c0.x,c0.y);}
  function pocketCirc(o){const r=needR(),rf=o.D/2-r-(o.fin||0),step=Math.max(0.05,(o.k||1)*r);
    if(rf<0){warn(cli,'Verktyget är för stort för fickan.');return;}
    up(o.surf+o.setup);mv(0,{x:o.cx,y:o.cy,z:P.z});
    levels(o.surf,o.depth,o.peck).forEach(z=>{mv(1,{x:o.cx,y:o.cy,z},{f:o.fPl,comp:40});
      const rs=[];for(let s=step;s<rf-1e-9;s+=step)rs.push(s);if(rf>1e-9)rs.push(rf);
      rs.forEach(rr=>{mv(1,{x:o.cx+rr,y:o.cy,z},{f:o.fMill,comp:40});arcP(o.cx,o.cy,rr,0,o.ccw?360:-360,z,z,o.fMill);});
      mv(1,{x:o.cx,y:o.cy,z},{f:o.fMill,comp:40});});
    finish(o,o.cx,o.cy);}
  function slot(o){const r=needR(),a=Math.max(0,o.L/2-o.W/2),rmax=o.W/2-r,step=Math.max(0.05,r);
    if(rmax<-1e-9){warn(cli,'Verktyget är bredare än spåret.');return;}
    const T_=local(o),A=T_.L(-a,0),Bp=T_.L(a,0);up(o.surf+o.setup);mv(0,{x:A.x,y:A.y,z:P.z});
    levels(o.surf,o.depth,o.peck).forEach(z=>{mv(1,{x:A.x,y:A.y,z},{f:o.fPl,comp:40});mv(1,{x:Bp.x,y:Bp.y,z},{f:o.fMill,comp:40});
      const rs=[];for(let s=step;s<rmax-1e-9;s+=step)rs.push(s);if(rmax>1e-9)rs.push(rmax);
      rs.forEach(rr=>{const s=o.ccw?1:-1,p1=T_.L(-a,-s*rr),p2=T_.L(a,-s*rr),rot=o.rot||0;
        mv(1,{x:p1.x,y:p1.y,z},{f:o.fMill,comp:40});mv(1,{x:p2.x,y:p2.y,z},{f:o.fMill,comp:40});
        arcP(Bp.x,Bp.y,rr,rot-s*90,s*180,z,z,o.fMill);const p3=T_.L(-a,s*rr);mv(1,{x:p3.x,y:p3.y,z},{f:o.fMill,comp:40});arcP(A.x,A.y,rr,rot+s*90,s*180,z,z,o.fMill);});
      mv(1,{x:A.x,y:A.y,z},{f:o.fMill,comp:40});});
    finish(o,A.x,A.y);}
  function studRect(o){const r=needR(),hx0=o.L/2+r,hy0=o.W/2+r,ex=Math.max(0,(o.BL-o.L)/2),ey=Math.max(0,(o.BW-o.W)/2),step=Math.max(0.05,(o.k||1)*r),n=Math.ceil(Math.max(ex,ey)/step-1e-9);
    const T_=local(o),hxN=hx0+Math.min(n*step,ex),hyN=hy0+Math.min(n*step,ey),A=T_.L(-hxN-r-2,-hyN);
    up(o.surf+o.setup);mv(0,{x:A.x,y:A.y,z:P.z});
    levels(o.surf,o.depth,o.peck).forEach(z=>{mv(1,{x:A.x,y:A.y,z},{f:o.fPl,comp:40});
      for(let k=n;k>=0;k--){const hx=hx0+Math.min(k*step,ex),hy=hy0+Math.min(k*step,ey),s0=T_.L(0,-hy);
        mv(1,{x:s0.x,y:s0.y,z},{f:o.fMill,comp:40});loopAt(T_.map(rrect(hx,hy,o.rc+r,!o.cw)),o.fMill);}
      mv(1,{x:A.x,y:A.y,z},{f:o.fMill,comp:40});});
    finish(o,A.x,A.y);}
  function studCirc(o){const r=needR(),r0=o.D/2+r,ex=Math.max(0,(o.BD-o.D)/2),step=Math.max(0.05,(o.k||1)*r),n=Math.ceil(ex/step-1e-9),a=o.a0*D2R;
    const rN=r0+Math.min(n*step,ex),A={x:o.cx+(rN+r+2)*Math.cos(a),y:o.cy+(rN+r+2)*Math.sin(a)};
    up(o.surf+o.setup);mv(0,{x:A.x,y:A.y,z:P.z});
    levels(o.surf,o.depth,o.peck).forEach(z=>{mv(1,{x:A.x,y:A.y,z},{f:o.fPl,comp:40});
      for(let k=n;k>=0;k--){const rr=r0+Math.min(k*step,ex);mv(1,{x:o.cx+rr*Math.cos(a),y:o.cy+rr*Math.sin(a),z},{f:o.fMill,comp:40});arcP(o.cx,o.cy,rr,o.a0,o.cw?-360:360,z,z,o.fMill);}
      mv(1,{x:A.x,y:A.y,z},{f:o.fMill,comp:40});});
    finish(o,A.x,A.y);}
  function face(c,x0,y0){const r=needR(),L=q(c,218,0),W=q(c,219,0),zt=q(c,227,0),zb=q(c,386,zt),peck=q(c,202,0),step=Math.max(0.05,q(c,370,1)*r),f=q(c,207,F),setup=Math.abs(q(c,200,2)),side=q(c,357,2),alongY=q(c,350,1)===2;
    const rows=[],span=alongY?L:W,m=Math.max(1,Math.ceil(span/step-1e-9));for(let j=0;j<=m;j++)rows.push(Math.min(span,j*span/m));
    const a0=-(r+side),a1=(alongY?W:L)+r+side;
    const pt=(u,v)=>alongY?{x:x0+v,y:y0+u}:{x:x0+u,y:y0+v};
    up(zt+setup);const s=pt(a0,rows[0]);mv(0,{x:s.x,y:s.y,z:P.z});
    levels(zt,zb-zt,peck).forEach(z=>{const s0=pt(a0,rows[0]);mv(0,{x:s0.x,y:s0.y,z:P.z});mv(1,{x:s0.x,y:s0.y,z},{f:q(c,206,f),comp:40});
      rows.forEach((v,j)=>{const u0=j%2?a1:a0,u1=j%2?a0:a1,p0=pt(u0,v),p1=pt(u1,v);mv(1,{x:p0.x,y:p0.y,z},{f,comp:40});mv(1,{x:p1.x,y:p1.y,z},{f,comp:40});});
      mv(0,{...P,z:zt+setup});});
    if(q(c,204,0)>setup)mv(0,{...P,z:zt+q(c,204,0)});}
  function callAt(x,y,ov){if(!cyc){warn(cli,'Ingen cykel är definierad (CYCL DEF) före anropet.');return;}runCycle(cyc,x,y,ov);}
  function callPattern(pts,ov){if(!cyc){warn(cli,'Ingen cykel är definierad (CYCL DEF) före anropet.');return;}
    const c=cyc;if(c.old){pts.forEach(p=>{positionTo(p.x,p.y,P.z);runCycle(c,p.x,p.y);});return;}
    const surf0=ov&&ov.surf!=null?ov.surf:q(c,203,0),setup=Math.abs(ov&&ov.setup!=null?ov.setup:q(c,200,2)),s2=Math.max(setup,ov&&ov.q204!=null?ov.q204:q(c,204,0)),high=!ov||ov.q301!==0;
    pts.forEach((p,i)=>{const surf=surf0+(p.z||0),last=i===pts.length-1;positionTo(p.x,p.y,surf+(high?s2:setup));
      runCycle(c,p.x,p.y,{surf,setup,q204:last||high?s2:setup});});}

  /* PATTERN DEF */
  function patternDef(u){const pts=[];let prev={x:0,y:0};const re=/(POS|ROW|PAT|FRAME|CIRC|PITCHCIRC)\d+\s*\(([^)]*)\)/g;let m;
    while((m=re.exec(u))){const w={},r2=/(IX|IY|IZ|X|Y|Z|D1|D2|D|NUM1|NUM2|NUM|START|STEP|ROTX|ROTY|ROT)\s*([+-]?(?:\d+\.?\d*|\.\d+|Q[LR]?\d+))/g;let k;
      while((k=r2.exec(m[2])))w[k[1]]=val(k[2]);
      const X=w.X!=null?w.X:(w.IX!=null?prev.x+w.IX:prev.x),Y=w.Y!=null?w.Y:(w.IY!=null?prev.y+w.IY:prev.y),Z=w.Z!=null?w.Z:(w.IZ||0),rot=(w.ROT||0)*D2R;
      const R=(u2,v2)=>({x:X+u2*Math.cos(rot)-v2*Math.sin(rot),y:Y+u2*Math.sin(rot)+v2*Math.cos(rot),z:Z});
      if(m[1]==='POS'){pts.push({x:X,y:Y,z:Z});prev={x:X,y:Y};}
      else if(m[1]==='ROW'){for(let i=0;i<(w.NUM||1);i++)pts.push(R(i*(w.D||0),0));}
      else if(m[1]==='PAT'||m[1]==='FRAME'){const n1=w.NUM1||1,n2=w.NUM2||1;for(let j=0;j<n2;j++)for(let ii=0;ii<n1;ii++){const i=j%2?n1-1-ii:ii;if(m[1]==='FRAME'&&j>0&&j<n2-1&&i>0&&i<n1-1)continue;pts.push(R(i*(w.D1||0),j*(w.D2||0)));}}
      else{const n=w.NUM||1,st=m[1]==='CIRC'?360/n:(w.STEP||0),rr=(w.D||0)/2;for(let i=0;i<n;i++){const a=((w.START||0)+i*st)*D2R;pts.push({x:X+rr*Math.cos(a),y:Y+rr*Math.sin(a),z:Z});}}}
    return pts;}

  /* ---------- blocken ---------- */
  const stack=[],repCnt={};let pc=0,guard=0,ended=false;
  const jump=name=>{const i=labels[String(name).toUpperCase()];if(i==null){warn(cli,'Etiketten LBL '+name+' finns inte.');return false;}pc=i+1;return true;};
  const lblName=s=>{const m=String(s).match(/^"([^"]*)"|^(\S+)/);return m?(m[1]!=null?m[1]:m[2]):'';};
  while(pc<B.length&&!ended){
    if(++guard>200000){warn(cli,'Programmet tar aldrig slut (fler än 200 000 block). Kontrollera hoppen och upprepningarna.');break;}
    const b=B[pc],i0=pc;pc++;cli=b.li;const u=b.U;let m;
    if(!u){if(b.cmt)raw(cmt(b.cmt));continue;}
    if(u[0]==='*'){raw(cmt(b.code.slice(1).replace(/^\s*-\s*/,'')));continue;}
    if((m=u.match(/^BEGIN\s+PGM\s+(\S+)\s*(MM|INCH)?/))){raw('G90 G17 G40 G80 '+(m[2]==='INCH'?'G20':'G21')+' '+cmt('PGM '+m[1]));continue;}
    if(/^END\s+PGM/.test(u)){flushPend();if(!stack.length){raw('M30');ended=true;}else{warn(cli,'Underprogrammet slutar inte med LBL 0.');ended=true;}continue;}
    if((m=u.match(/^BLK\s+FORM\s+0\.([12])\s*(?:[XYZ](?=\s))?\s*(.*)$/))){const o=toks(m[2]),g={};
      ['X','Y','Z'].forEach(a=>{if(o[a]!=null&&o[a]!=='')g[a]=val(o[a]);else if(o['I'+a]!=null&&o['I'+a]!=='')g['I'+a]=val(o['I'+a]);});
      if(m[1]==='1')log.bmin={x:g.X||0,y:g.Y||0,z:g.Z||0};
      else{const a=log.bmin||{x:0,y:0,z:0},bx=g.X!=null?g.X:a.x+(g.IX||0),by=g.Y!=null?g.Y:a.y+(g.IY||0),bz=g.Z!=null?g.Z:a.z+(g.IZ||0);
        log.stock={x0:Math.min(a.x,bx),x1:Math.max(a.x,bx),y0:Math.min(a.y,by),y1:Math.max(a.y,by),ztop:Math.max(a.z,bz),z0:Math.min(a.z,bz)};}
      raw(cmt('BLK FORM '+b.code.replace(/^BLK\s+FORM\s*/i,'')));continue;}
    if(/^BLK\s+FORM/.test(u)){note1(cli,'Råämnet BLK FORM CYLINDER används inte. Ställ in råämnet under Simulering → Råämne.');raw(cmt(b.code));continue;}
    if((m=u.match(/^TOOL\s+DEF\s+(\d+)(.*)$/))){const o=toks(m[2]);if(o.R!=null&&o.R!==''){const r=val(o.R);if(Number.isFinite(r))toolR[+m[1]]=Math.abs(r);}raw(cmt('TOOL DEF '+m[1]));continue;}
    if((m=u.match(/^TOOL\s+CALL\s*(\d+|"[^"]*"|Q[LR]?\d+)?\s*([XYZ])?\s*(.*)$/))){let n=null;const id=m[1];
      if(id){if(id[0]==='"'){const nm=id.slice(1,-1);if(toolNames[nm]==null)toolNames[nm]=++toolN+100;n=toolNames[nm];note1(cli,'Verktyg med namn får nummer från T101 och uppåt i G-vis.');}else n=Math.round(val(id));}
      if(m[2]&&m[2]!=='Z')warn1(cli,'Verktygsaxel '+m[2]+' simuleras inte. G-vis använder Z.');
      const sm=m[3].match(/\bS\s*([+-]?[\d.]+|Q[LR]?\d+)/),fm=m[3].match(/\bF\s*([\d.]+|Q[LR]?\d+)/),w=[];
      if(n!=null&&Number.isFinite(n)){tool=n;w.push('T'+n,'M6','G43','H'+n);}
      if(sm){const s=val(sm[1]);if(Number.isFinite(s)){S=s;w.push('S'+num(s));}}
      if(fm){const f=val(fm[1]);if(Number.isFinite(f)){fTool=f;if(F==null)F=f;}}
      if(w.length)raw(w.join(' '),{comp:null});continue;}
    if((m=u.match(/^CC\b\s*(.*)$/))){const o=toks(m[1]),{p}=coords(o);CC={x:p.x,y:p.y};continue;}
    if((m=u.match(/^(L|C|CR|CT|LP|CP)(?=[\s+-]|$)\s*(.*)$/))){
      const k=m[1],o=toks(m[2]);setComp(o);const f=feedOf(o),ms=mcodes(o.M);let e=null,moved=false;
      if(o.A!=null||o.B!=null||(o.C!=null&&k!=='CP'))warn1(cli,'Rundaxlar (A, B, C) simuleras inte.');
      if(ms.m91){const g=coords(o).g,w=[];['X','Y','Z'].forEach(a=>{const v=o[a];if(v!=null&&v!=='')w.push(a+num(val(v)));});
        flushPend();raw('G53 G'+(f==='max'?0:1)+' '+w.join(' ')+(f!=='max'&&f>0?' F'+num(f):'')+(ms.list.length?' '+ms.list.join(' '):''),{pos:{},comp:null});
        if(g.z){P.z=Math.max(P.z,100);}if(ms.end)ended=true;continue;}
      if(k==='L'){const {p,g}=coords(o);setKnown(g);if(g.x||g.y||g.z){e=mv(f==='max'?0:1,p,{f:f==='max'?null:f,m:ms.list});moved=!!(g.x||g.y);}
        else{const t2=((comp===40&&o.R==='0'?'G40 ':'')+ms.list.join(' ')).trim();if(t2)raw(t2);}}
      else if(k==='C'||k==='CR'||k==='CT'){const {p,g}=coords(o);setKnown(g);
        let ccw=o.DR==='+'?true:o.DR==='-'?false:lastDR>0;if(o.DR==='+'||o.DR==='-')lastDR=ccw?1:-1;let c=null;
        if(k==='C'&&!CC){warn(cli,'C behöver ett cirkelcentrum CC först.');e=mv(1,p,{f:f==='max'?null:f,m:ms.list});moved=true;}
        else if(k==='C'){c=CC;
          const r0=Math.hypot(P.x-c.x,P.y-c.y),r1=Math.hypot(p.x-c.x,p.y-c.y);if(Math.abs(r0-r1)>0.01)warn(cli,'Slutpunkten ligger inte på cirkeln runt CC (radierna '+num(r0)+' och '+num(r1)+' mm).');}
        else if(k==='CR'){const r=val(o.R);if(!Number.isFinite(r)||!r){warn(cli,'CR saknar radie R.');continue;}
          const h=Math.hypot(p.x-P.x,p.y-P.y)/2;if(Math.abs(r)<h-0.01)warn(cli,'Radien i CR är för liten för att nå slutpunkten.');c=center(P,p,Math.abs(r),ccw,r<0);}
        else{if(!dir){warn(cli,'CT behöver ett element före som bågen fortsätter från.');e=mv(1,p,{f:f==='max'?null:f,m:ms.list});moved=true;}
          else{const d={x:p.x-P.x,y:p.y-P.y},n={x:-dir.y,y:dir.x},nd=n.x*d.x+n.y*d.y;
            if(Math.abs(nd)<1e-9){e=mv(1,p,{f,m:ms.list});moved=true;}
            else{const rr=(d.x*d.x+d.y*d.y)/(2*nd);c={x:P.x+n.x*rr,y:P.y+n.y*rr};ccw=rr>0;}}}
        if(c){const a0=Math.atan2(P.y-c.y,P.x-c.x),a1=Math.atan2(p.y-c.y,p.x-c.x),rr=Math.hypot(P.x-c.x,P.y-c.y);
          if(k==='C'&&Math.hypot(p.x-P.x,p.y-P.y)<1e-9){arcP(c.x,c.y,rr,a0/D2R,ccw?360:-360,P.z,p.z,f==='max'?F:f,{m:ms.list});}
          else{let sw=(ccw?a1-a0:a0-a1);while(sw<=1e-9)sw+=2*Math.PI;arcP(c.x,c.y,rr,a0/D2R,(ccw?1:-1)*sw/D2R,P.z,p.z,f==='max'?F:f,{m:ms.list});}
          e=lastMv;moved=true;}}
      else{// LP och CP: polära koordinater runt CC
        if(!CC){warn(cli,k+' behöver ett cirkelcentrum CC först.');CC={x:P.x,y:P.y};}
        const cr=Math.hypot(P.x-CC.x,P.y-CC.y),ca=Math.atan2(P.y-CC.y,P.x-CC.x)/D2R;
        let z=P.z;if(o.Z!=null&&o.Z!==''){z=val(o.Z);known.z=true;}else if(o.IZ!=null&&o.IZ!=='')z=P.z+val(o.IZ);
        if(k==='LP'){const PR=o.PR!=null&&o.PR!==''?val(o.PR):(o.IPR!=null&&o.IPR!==''?cr+val(o.IPR):cr),PA=o.PA!=null&&o.PA!==''?val(o.PA):(o.IPA!=null&&o.IPA!==''?ca+val(o.IPA):ca);
          known.x=known.y=true;e=mv(f==='max'?0:1,{x:CC.x+PR*Math.cos(PA*D2R),y:CC.y+PR*Math.sin(PA*D2R),z},{f:f==='max'?null:f,m:ms.list});moved=true;}
        else{let ccw=o.DR==='+'?true:o.DR==='-'?false:lastDR>0;if(o.DR)lastDR=ccw?1:-1;let sw;
          if(o.IPA!=null&&o.IPA!==''){sw=Math.abs(val(o.IPA))*(ccw?1:-1);}
          else{const PA=val(o.PA);sw=ccw?PA-ca:ca-PA;while(sw<=1e-9)sw+=360;sw*=ccw?1:-1;}
          arcP(CC.x,CC.y,cr,ca,sw,P.z,z,f==='max'?F:f,{m:ms.list});e=lastMv;moved=true;}}
      if(ms.m99)callAt(P.x,P.y);
      else if(m89&&moved)callAt(P.x,P.y);
      if(ms.m89)m89=true;
      if(ms.end){flushPend();ended=true;}
      continue;}
    if((m=u.match(/^RND\s*(.*)$/))){const o=toks(m[1]),r=Math.abs(val(o.R));if(o.F)feedOf(o);if(!(r>0)){warn(cli,'RND saknar radie R.');continue;}
      if(pend)flushPend();pend={k:'rnd',r:r*tr.sc,prev:lastMv,li:cli,f:o.F?F:null,at:E.length};continue;}
    if((m=u.match(/^CHF\s*([+-]?(?:\d+\.?\d*|\.\d+|Q[LR]?\d+))?\s*(.*)$/))){const c=Math.abs(val(m[1]));const o=toks(m[2]);if(o.F)feedOf(o);if(!(c>0)){warn(cli,'CHF saknar fasens längd.');continue;}
      if(pend)flushPend();pend={k:'chf',r:c*tr.sc,prev:lastMv,li:cli,f:o.F?F:null,at:E.length};continue;}
    if((m=u.match(/^APPR\s*(LCT|LT|LN|CT|PLCT|PLT|PLN|PCT)\s*(.*)$/))){const o=toks(m[2]);let type=m[1];
      if(type[0]==='P'){warn1(cli,'Polär framkörning (APPR P…) ritas som en rak linje.');type='LT';o.LEN=o.LEN||'0';}
      const {p,g}=coords(o);setKnown(g);const PS=Tp(P);const f=feedOf(o);setComp(o);flushPend();
      const len=Math.abs(val(o.LEN)||0),r=Math.abs(val(o.R)||0),cca=Math.abs(val(o.CCA)||90);
      P={...p};known.x=known.y=true;dir=null;
      pend={k:'appr',type,PS,PA:Tp(p),len:len*tr.sc,r:r*tr.sc,cca,comp,f:f==='max'?F:f,li:cli,at:E.length};
      if((type==='LT'||type==='LN')&&!(len>0)){flushPend();}
      if((type==='CT'||type==='LCT')&&!(r>0)){warn(cli,'APPR '+type+' saknar radie R.');flushPend();}
      continue;}
    if((m=u.match(/^DEP\s*(LCT|LT|LN|CT|PLCT)\s*(.*)$/))){const o=toks(m[2]),type=m[1];const f0=feedOf(o),f=f0==='max'?F:f0;flushPend();
      const last=lastMv;if(!last){warn(cli,'DEP behöver ett konturelement före.');continue;}
      const PE={...last.p1},t=tanAt(last,last.p1),left=comp!==42,n=left?{x:-t.y,y:t.x}:{x:t.y,y:-t.x},ccw=left;
      let endp;
      if(type==='LT'||type==='LN'){const L=Math.abs(val(o.LEN)||0)*tr.sc;endp=type==='LT'?{x:PE.x+t.x*L,y:PE.y+t.y*L,z:PE.z}:{x:PE.x+n.x*L,y:PE.y+n.y*L,z:PE.z};
        E.push(outEl(1,PE,endp,{f,comp:40}));}
      else{const r=Math.abs(val(o.R)||0)*tr.sc;if(!(r>0)){warn(cli,'DEP '+type+' saknar radie R.');continue;}const C={x:PE.x+n.x*r,y:PE.y+n.y*r};
        if(type==='CT'){const e2=rotP(PE,C,(ccw?1:-1)*Math.abs(val(o.CCA)||90)*D2R);endp={x:e2.x,y:e2.y,z:PE.z};E.push(outEl(ccw?3:2,PE,endp,{f,c:C}));raw('G40',{comp:40});}
        else{const tg=coords(o).p,Tg=Tp(tg),d=Math.hypot(Tg.x-C.x,Tg.y-C.y);
          if(d<=r+1e-9){endp={...Tg};E.push(outEl(1,PE,endp,{f,comp:40}));}
          else{const ph=Math.atan2(Tg.y-C.y,Tg.x-C.x)+(ccw?-1:1)*Math.acos(r/d),Tt={x:C.x+r*Math.cos(ph),y:C.y+r*Math.sin(ph),z:PE.z};
            E.push(outEl(ccw?3:2,PE,Tt,{f,c:C}));endp={x:Tg.x,y:Tg.y,z:PE.z};E.push(outEl(1,Tt,endp,{f,comp:40}));}}}
      comp=40;P=Ti(endp);known.x=known.y=true;dir=null;lastMv=E[E.length-1].k==='mv'?E[E.length-1]:lastMv;continue;}
    if((m=u.match(/^CYCL\s+DEF\s+(\d+)(?:\.(\d+))?\s*(.*)$/))){const n=+m[1],sub=m[2]!=null?+m[2]:null,rest=m[3];
      if(sub!==null&&n<200){const nums=(rest.match(/[+-]?\d*\.?\d+/g)||[]).map(Number),first=nums.length?nums[0]:0;
        if(n===7){if(sub>0){const a=rest.match(/(I?)([XYZ])\s*([+-]?[\d.]+)/);if(a){const k='d'+a[2].toLowerCase(),v=+a[3];tr[k]=a[1]?tr[k]+v:v;}else if(/#/.test(rest))note1(cli,'Nollpunktstabellen (#) används inte. G-vis behåller nollpunkten.');}continue;}
        if(n===8){if(sub>0){tr.mx=/X/.test(rest)?-1:1;tr.my=/Y/.test(rest)?-1:1;}continue;}
        if(n===10){if(sub>0){const a=rest.match(/(I?)ROT\s*([+-]?[\d.]+)/);if(a)tr.rot=a[1]?tr.rot+(+a[2]):+a[2];}continue;}
        if(n===11){if(sub>0){const a=rest.match(/SCL\s*([+-]?[\d.]+)/);if(a&&+a[1]>0)tr.sc=+a[1];}continue;}
        if(n===9){if(sub>0){raw('G4 P'+Math.round(Math.abs(nums.length?nums[nums.length-1]:0)*1000));}continue;}
        if(n===19){if(sub>0&&nums.some(v=>Math.abs(v)>1e-9))warn1(cli,'Svängt bearbetningsplan (cykel 19) simuleras inte.');continue;}
        if(n===1||n===2||n===17||n===4||n===5){if(sub===0){cyc={n,old:true,v:{},f:{},li:cli};m89=false;continue;}
          if(!cyc||cyc.n!==n)continue;const fm=rest.match(/\bF\s*([\d.]+)/);if(fm)cyc.f[sub]=+fm[1];
          const dr=rest.match(/DR\s*([+-])/);if(dr)cyc.dr=dr[1];
          const rad=rest.match(/(?:RADIUS|RADIE|RAYON|R)\s*([+-]?[\d.]+)\s*$/);if(rad&&n===4&&sub===6)cyc.rad=Math.abs(+rad[1]);
          cyc.v[sub]=(n===4&&sub===6)||(n===5&&sub===5)?(fm?+fm[1]:first):first;continue;}
        if(n===12)warn1(cli,'Programanrop (cykel 12) simuleras inte.');
        else if(n===14||(n>=20&&n<=27)||n===39)warn1(cli,'Konturcykler (cykel 14 och 20–27) simuleras inte.');
        else if(n===26)warn1(cli,'Skalning per axel (cykel 26) simuleras inte.');
        else if(n!==32)warn1(cli,'Cykel '+n+' simuleras inte.');
        continue;}
      const qs={};let qm;const qre=/Q(\d+)\s*=\s*([+-]?(?:\d+\.?\d*|\.\d+|Q[LR]?\d+|\([^)]*\)))/g;while((qm=qre.exec(rest)))qs[+qm[1]]=val(qm[2]);
      if(n===220||n===221){const pts=[];
        if(n===220){const cx=qs[216]||0,cy=qs[217]||0,rr=(qs[244]||0)/2,a0=qs[245]||0,a1=qs[246]!=null?qs[246]:a0,nn=Math.max(1,Math.round(qs[241]||1));
          let st=qs[247]||0;if(!st)st=Math.abs(a1-a0)<1e-9||Math.abs(Math.abs(a1-a0)-360)<1e-9?360/nn:(nn>1?(a1-a0)/(nn-1):0);
          for(let i=0;i<nn;i++){const a=(a0+i*st)*D2R;pts.push({x:cx+rr*Math.cos(a),y:cy+rr*Math.sin(a)});}}
        else{const x0=qs[225]||0,y0=qs[226]||0,dx=qs[237]||0,dy=qs[238]||0,nc=Math.max(1,Math.round(qs[242]||1)),nr=Math.max(1,Math.round(qs[243]||1)),a=(qs[224]||0)*D2R;
          for(let j=0;j<nr;j++)for(let ii=0;ii<nc;ii++){const i=j%2?nc-1-ii:ii,u2=i*dx,v2=j*dy;pts.push({x:x0+u2*Math.cos(a)-v2*Math.sin(a),y:y0+u2*Math.sin(a)+v2*Math.cos(a)});}}
        callPattern(pts,{surf:qs[203],setup:qs[200],q204:qs[204],q301:qs[301]});continue;}
      if(n===247){note1(cli,'Cykel 247 väljer nollpunkt i maskinens tabell. G-vis använder den nollpunkt som är inställd.');continue;}
      if(n===32||n===9)continue;
      cyc={n,q:qs,li:cli};m89=false;continue;}
    if((m=u.match(/^CYCL\s+CALL\s*(.*)$/))){const rest=m[1],ms=mcodes(toks(rest.replace(/\bPOS\b.*?(?=\bF|\bM|$)/,'')).M);flushPend();
      if(ms.list.length)raw(ms.list.join(' '));
      if(/^PAT\b/.test(rest)){if(!pat){warn(cli,'CYCL CALL PAT behöver en PATTERN DEF före.');continue;}callPattern(pat);}
      else if(/^POS\b/.test(rest)){const o=toks(rest.replace(/^POS/,'').replace(/\bF.*$/,'')),{p}=coords(o),f=feedOf(toks(rest.replace(/^POS[^F]*/,'')));
        if(cyc&&!cyc.old){const surf=q(cyc,203,0)+(o.Z!=null||o.IZ!=null?p.z:0);positionTo(p.x,p.y,surf+Math.max(Math.abs(q(cyc,200,2)),q(cyc,204,0)));runCycle(cyc,p.x,p.y,{surf});}
        else{positionTo(p.x,p.y,P.z);callAt(p.x,p.y);}void f;}
      else callAt(P.x,P.y);
      continue;}
    if(/^PATTERN\s+DEF/.test(u)){pat=patternDef(u);continue;}
    if(/^SEL\s+PATTERN/.test(u)){warn1(cli,'Punkttabeller (SEL PATTERN) simuleras inte.');continue;}
    if((m=u.match(/^LBL\s*(.*)$/))){const n=lblName(m[1]).toUpperCase();
      if(n==='0'){if(stack.length){const fr=stack[stack.length-1];if(fr.left>0){fr.left--;jump(fr.name);}else{stack.pop();pc=fr.ret;}}}
      continue;}
    if((m=u.match(/^CALL\s+LBL\s*("[^"]*"|\S+)\s*(?:REP\s*(\d+))?/))){const name=lblName(m[1]).toUpperCase(),rep=m[2]!=null?+m[2]:0,li0=labels[name];flushPend();
      if(li0==null){warn(cli,'Etiketten LBL '+lblName(m[1])+' finns inte.');continue;}
      let sub=true;if(li0<i0){sub=false;for(let k=li0+1;k<i0;k++)if(/^LBL\s*0\b/.test(B[k].U)){sub=true;break;}}
      if(!sub){if(!rep)continue;if(repCnt[i0]==null)repCnt[i0]=rep;if(repCnt[i0]>0){repCnt[i0]--;pc=li0+1;}else delete repCnt[i0];continue;}
      if(stack.length>=19){warn(cli,'Underprogrammen är nästlade i för många nivåer.');continue;}
      stack.push({ret:pc,name,left:rep});pc=li0+1;continue;}
    if(/^CALL\s+PGM/.test(u)){warn1(cli,'Anrop av andra program (CALL PGM) simuleras inte.');continue;}
    if((m=u.match(/^(?:FN\s*(\d+)\s*:\s*)?IF\s*(.+?)\s*(EQU|NE|GT|LT)\s*(.+?)\s*GOTO\s*LBL\s*("[^"]*"|\S+)/))){const a=val(m[2]),c=val(m[4]),op=m[3];
      const ok=op==='EQU'?Math.abs(a-c)<1e-9:op==='NE'?Math.abs(a-c)>=1e-9:op==='GT'?a>c:a<c;if(ok)jump(lblName(m[5]));continue;}
    if((m=u.match(/^(?:FN\s*(\d+)\s*:\s*)?(Q[LR]?\d+)\s*=\s*(.+)$/))){let v;const fn=m[1]!=null?+m[1]:null,rhs=m[3];
      if(fn===8||/\bLEN\b/.test(rhs)){const p=rhs.split(/\bLEN\b/);v=Math.hypot(val(p[0]),val(p[1]));}
      else if(fn===13||/\bANG\b/.test(rhs)){const p=rhs.split(/\bANG\b/);v=Math.atan2(val(p[1]),val(p[0]))/D2R;}
      else v=val(rhs);
      if(Number.isFinite(v))Q[m[2]]=v;else warn(cli,'Uttrycket för '+m[2]+' går inte att räkna ut.');continue;}
    if(/^FN\s*\d+/.test(u)){if(!/^FN\s*(14|16|19|20|27|28)\b/.test(u))warn1(cli,'Funktionen '+u.match(/^FN\s*\d+/)[0]+' simuleras inte.');continue;}
    if((m=u.match(/^STOP\b\s*(.*)$/))){const ms=mcodes(toks(m[1]).M);flushPend();raw(['M0'].concat(ms.list.filter(x=>x!=='M0')).join(' '));continue;}
    if((m=u.match(/^TRANS\s+DATUM\s+(AXIS|RESET)\s*(.*)$/))){if(m[1]==='RESET'){tr.dx=tr.dy=tr.dz=0;}else{const re=/(I?)([XYZ])\s*([+-]?[\d.]+)/g;let a;while((a=re.exec(m[2]))){const k='d'+a[2].toLowerCase();tr[k]=a[1]?tr[k]+(+a[3]):+a[3];}}continue;}
    if(/^PLANE\s+RESET/.test(u))continue;
    if(/^PLANE\b/.test(u)){warn1(cli,'Svängt bearbetningsplan (PLANE) simuleras inte.');continue;}
    if(/^TCH\s+PROBE/.test(u)){note1(cli,'Mätcykler (TCH PROBE) simuleras inte.');continue;}
    if(/^M140\b/.test(u)||/\bM140\b/.test(u)){flushPend();raw('G53 G0 Z0',{pos:{},comp:null});P.z=Math.max(P.z,100);continue;}
    if(/^(M\d+\s*)+$/.test(u)){const ms=mcodes(u.match(/M\d+/g).map(x=>x.slice(1)));if(ms.list.length)raw(ms.list.join(' '));if(ms.end){flushPend();ended=true;}if(ms.m99)callAt(P.x,P.y);continue;}
    if(/^(FUNCTION|SEL\s+TABLE|SEL\s+CORR|DECLARE|SPEC\s+FCT|FN\s|QS\d|QL\d|QR\d|LIN_|REM|WAIT|SYSREAD|M126|M128|FUNCTION)/.test(u))continue;
    warn(cli,'Blocket känns inte igen och hoppas över: '+b.code.slice(0,40));}
  flushPend();
  if(Math.abs(tr.rot)>1e-9||tr.mx<0||tr.my<0||tr.sc!==1)log.changes.push({li:-1,m:'Vridning, spegling och skalning är inräknade i koordinaterna'});

  /* ---------- Fanuc-rader ---------- */
  const out=[],map=[];let lo={},lf=null,lc=40;
  for(const e of E){
    if(e.k==='raw'){out.push(e.txt);map.push(e.li);if(e.pos)Object.assign(lo,e.pos);if(e.pos&&!Object.keys(e.pos).length)lo={};if(e.f!=null)lf=e.f;if(e.comp!=null)lc=e.comp;continue;}
    const w=[],arc=e.g===2||e.g===3;
    if(e.comp!==lc){w.push('G'+e.comp);lc=e.comp;}
    w.push('G'+e.g);
    ['x','y','z'].forEach(a=>{if((arc&&a!=='z')||(e.kn[a]&&(lo[a]==null||Math.abs(e.p1[a]-lo[a])>1e-7)))w.push(a.toUpperCase()+num(e.p1[a]));});
    if(arc)w.push('I'+num(e.c.x-e.p0.x),'J'+num(e.c.y-e.p0.y));
    if(e.g!==0&&e.f!=null&&Number.isFinite(e.f)&&e.f!==lf){w.push('F'+num(e.f));lf=e.f;}
    e.m.forEach(x=>w.push(x));
    ['x','y','z'].forEach(a=>{if(e.kn[a]||(arc&&a!=='z'))lo[a]=e.p1[a];});
    out.push(w.join(' '));map.push(e.li);}
  return {code:out.join('\n'),map,log,kt:true};}

/* ---------- förklara rad ---------- */
const KW=[
 [/^BEGIN\s+PGM/,'BEGIN PGM','Programmets början: namnet och enheten (MM eller INCH).'],
 [/^END\s+PGM/,'END PGM','Programmets slut.'],
 [/^BLK\s+FORM\s+0\.1/,'BLK FORM 0.1','Råämnet: minsta hörnet (MIN-punkten). Bokstaven efter 0.1 är verktygsaxeln.'],
 [/^BLK\s+FORM\s+0\.2/,'BLK FORM 0.2','Råämnet: största hörnet (MAX-punkten).'],
 [/^TOOL\s+CALL/,'TOOL CALL','Verktygsanrop: verktygets nummer, verktygsaxeln (Z), varvtalet S och matningen F. Spindeln startar med M3.'],
 [/^TOOL\s+DEF/,'TOOL DEF','Verktygsdefinition: L är längden och R är radien.'],
 [/^L\b/,'L','Rak rörelse. Med FMAX är det snabbtransport (som G0), annars matning (som G1).'],
 [/^CC\b/,'CC','Cirkelcentrum (pol) för C, LP och CP. Verktyget rör sig inte.'],
 [/^CR\b/,'CR','Cirkelbåge med radie till slutpunkten. R+ ger en båge på högst 180°, R- en längre båge.'],
 [/^CT\b/,'CT','Cirkelbåge som fortsätter tangentiellt (utan knyck) från förra elementet.'],
 [/^C\b/,'C','Cirkelbåge runt CC till slutpunkten.'],
 [/^LP\b/,'LP','Rak rörelse i polära koordinater runt CC.'],
 [/^CP\b/,'CP','Cirkelbåge i polära koordinater runt CC.'],
 [/^RND\b/,'RND','Rundar hörnet mellan förra och nästa element med radien R.'],
 [/^CHF\b/,'CHF','Fasar hörnet mellan förra och nästa element. Talet är fasens längd.'],
 [/^APPR\s*LT/,'APPR LT','Mjuk framkörning på en rak linje i konturens riktning.'],
 [/^APPR\s*LN/,'APPR LN','Mjuk framkörning på en rak linje vinkelrät mot konturen.'],
 [/^APPR\s*CT/,'APPR CT','Mjuk framkörning på en båge som går över i konturen.'],
 [/^APPR\s*LCT/,'APPR LCT','Mjuk framkörning: en rak linje och sedan en båge in i konturen.'],
 [/^DEP\s*LT/,'DEP LT','Mjuk frånkörning på en rak linje i konturens riktning.'],
 [/^DEP\s*LN/,'DEP LN','Mjuk frånkörning på en rak linje vinkelrät mot konturen.'],
 [/^DEP\s*CT/,'DEP CT','Mjuk frånkörning på en båge.'],
 [/^DEP\s*LCT/,'DEP LCT','Mjuk frånkörning: en båge och sedan en rak linje till punkten.'],
 [/^CYCL\s+CALL\s*PAT/,'CYCL CALL PAT','Kör cykeln i alla punkter i PATTERN DEF.'],
 [/^CYCL\s+CALL\s*POS/,'CYCL CALL POS','Kör till punkten och kör cykeln där.'],
 [/^CYCL\s+CALL/,'CYCL CALL','Kör den senast definierade cykeln där verktyget står.'],
 [/^PATTERN\s+DEF/,'PATTERN DEF','Definierar punkter för cykeln: POS (punkter), ROW (rad), PAT (rutnät), FRAME (ram) eller CIRC (cirkel).'],
 [/^LBL\s*0\b/,'LBL 0','Slutet på underprogrammet. Programmet fortsätter efter anropet.'],
 [/^LBL/,'LBL','Etikett: början på ett underprogram eller en del som ska upprepas.'],
 [/^CALL\s+LBL/,'CALL LBL','Anropar etiketten. REP talar om hur många gånger delen upprepas.'],
 [/^CALL\s+PGM/,'CALL PGM','Anropar ett annat program.'],
 [/^STOP/,'STOP','Programstopp (som M0).'],
 [/^(FN\s*\d+\s*:\s*)?IF/,'IF … GOTO','Hoppar till etiketten om villkoret stämmer (EQU lika, NE olika, GT större, LT mindre).'],
 [/^(FN\s*\d+\s*:\s*)?Q[LR]?\d+\s*=/,'Q =','Q-parameter: ett tal som kan användas i stället för ett värde, till exempel X+Q1.'],
 [/^TCH\s+PROBE/,'TCH PROBE','Mätcykel med probe.'],
 [/^PLANE/,'PLANE','Svängt bearbetningsplan (fleraxligt).'],
 [/^TRANS\s+DATUM/,'TRANS DATUM','Flyttar nollpunkten (AXIS) eller tar bort förskjutningen (RESET).']];
const WD={X:'X-position',Y:'Y-position',Z:'Z-position (höjd)',IX:'Inkrementellt i X: så här långt från förra punkten',IY:'Inkrementellt i Y: så här långt från förra punkten',IZ:'Inkrementellt i Z: så här långt från förra punkten',
  R0:'Ingen radiekompensering (som G40)',RL:'Radiekompensering, verktyget till vänster om konturen (som G41)',RR:'Radiekompensering, verktyget till höger om konturen (som G42)',
  FMAX:'Snabbtransport (som G0), bara i det här blocket',FAUTO:'Matningen från TOOL CALL',F:'Matning (mm/min)',FU:'Matning per varv (mm/varv)',DR_P:'Moturs (som G3)',DR_M:'Medurs (som G2)',
  PR:'Polär radie: avståndet från CC',PA:'Polär vinkel från X-axeln',IPR:'Polär radie, inkrementellt',IPA:'Polär vinkel, inkrementellt',CCA:'Bågens vinkel',LEN:'Längden på framkörningen eller frånkörningen',R:'Radie',S:'Varvtal (varv/min)'};
function explain(rawLine,li){const ta=document.getElementById('gcode');const lines=ta?ta.value.split('\n'):[rawLine];
  let s=rawLine.replace(/~\s*$/,'');let cm='';const sc=s.indexOf(';');if(sc>=0){cm=s.slice(sc+1).replace(/~\s*$/,'').trim();s=s.slice(0,sc);}
  s=s.trim();const nm=s.match(/^(\d+)\s*(.*)$/);if(nm)s=nm[2];const u=s.toUpperCase().replace(/\s+/g,' ');const rows=[];
  if(nm)rows.push([nm[1],'Blocknummer.']);
  // en parameterrad i en cykel: leta upp cykeln ovanför
  const qp=u.match(/^Q(\d+)\s*=\s*(\S+)/);
  if(qp){let n=null;for(let k=li;k>=0&&k>li-60;k--){const m=(lines[k]||'').toUpperCase().match(/CYCL\s+DEF\s+(\d+)/);if(m){n=+m[1];break;}if(/^\s*\d+\s/.test(lines[k]||'')&&k<li)break;}
    if(n!=null&&QN[+qp[1]])rows.push(['Q'+qp[1]+'='+qp[2],QN[+qp[1]]]);
    else rows.push(['Q'+qp[1]+'='+qp[2],'Q-parameter: ett tal som kan användas i stället för ett värde, till exempel X+Q1.']);}
  else if(u){const k=KW.find(x=>x[0].test(u));
    const cy=u.match(/^CYCL\s+DEF\s+(\d+)(?:\.(\d+))?/);
    if(cy){rows.push(['CYCL DEF '+cy[1]+(cy[2]!=null?'.'+cy[2]:''),CYN[+cy[1]]||'Cykel']);
      if(cy[2]==null||+cy[2]===0)rows.push(['',+cy[1]>=200&&+cy[1]!==220&&+cy[1]!==221&&+cy[1]!==247?'Cykeln körs med CYCL CALL, M99 i ett L-block eller M89 (efter varje positionering).':+cy[1]===220||+cy[1]===221?'Hålbilden kör den senast definierade cykeln i varje hål direkt.':'Värdena står i blocken som följer.']);}
    else if(k)rows.push([k[1],k[2]]);
    else if(!/^\*/.test(u))rows.push([u.split(' ')[0],'Okänt block för G-vis.']);
    else rows.push(['*','Rubrik (strukturblock). Påverkar inte programmet.']);
    if(/^(L|C|CC|CR|CT|LP|CP|APPR|DEP|RND|CHF|CYCL\s+CALL\s*POS)\b/.test(u)){const body=u.replace(/^(APPR|DEP)\s*(LCT|LT|LN|CT)\s*/,'').replace(/^(CYCL CALL POS|CC|CR|CT|LP|CP|RND|CHF|L|C)\s*/,'');const o=toks(body);
      ['X','Y','Z','IX','IY','IZ','PR','PA','IPR','IPA','CCA','LEN'].forEach(a=>{if(o[a]!=null&&o[a]!=='')rows.push([a+o[a],WD[a]]);});
      if(o.R!=null&&o.R!==''){if(o.R==='0')rows.push(['R0',WD.R0]);else if(/^[+-]?[\d.Q(]/.test(o.R))rows.push(['R'+o.R,/^CR/.test(u)?(o.R[0]==='-'?'Radie: den långa vägen (över 180°)':'Radie: den korta vägen (högst 180°)'):WD.R]);}
      if(o.RL!=null)rows.push(['RL',WD.RL]);if(o.RR!=null)rows.push(['RR',WD.RR]);
      if(o.DR!=null)rows.push(['DR'+o.DR,o.DR==='+'?WD.DR_P:WD.DR_M]);
      if(o.FMAX!=null)rows.push(['FMAX',WD.FMAX]);else if(o.FAUTO!=null)rows.push(['FAUTO',WD.FAUTO]);else if(o.FU)rows.push(['FU'+o.FU,WD.FU]);else if(o.F)rows.push(['F'+o.F,WD.F]);
      o.M.forEach(x=>{const n=Math.round(+x);rows.push(['M'+x,n===99?'Kör cykeln här (bara i det här blocket).':n===89?'Kör cykeln efter varje positionering från och med nu.':n===91?'Koordinaterna gäller maskinens nollpunkt.':n===13?'Spindel medurs och kylvätska på.':(typeof DICT_M!=='undefined'&&DICT_M[n])||'M-kod som inte påverkar simuleringen.']);});}
    else if(/^TOOL\s+CALL/.test(u)){const t=u.match(/^TOOL\s+CALL\s*(\d+|"[^"]*")?\s*([XYZ])?/),sm=u.match(/\bS\s*([\d.]+)/),fm=u.match(/\bF\s*([\d.]+)/);
      if(t&&t[1]){const tb=typeof toolByNumber==='function'&&/^\d+$/.test(t[1])?toolByNumber(+t[1]):null;rows.push([t[1],'Verktyg'+(tb?': '+esc(tb.name):'')]);}
      if(t&&t[2])rows.push([t[2],'Verktygsaxel']);if(sm)rows.push(['S'+sm[1],WD.S]);if(fm)rows.push(['F'+fm[1],WD.F]);}}
  if(cm)rows.push([';','Kommentar: ignoreras av styrningen.']);
  if(/~\s*$/.test(rawLine))rows.push(['~','Blocket fortsätter på nästa rad.']);
  return '<h4>Förklara rad '+(li+1)+'</h4><div class="src">'+esc(rawLine.trim()||' ')+'</div>'+(rows.length?'<dl>'+rows.map(r=>'<dt>'+esc(r[0])+'</dt><dd>'+r[1]+'</dd>').join('')+'</dl>':'<p class="tom">Tom rad.</p>');}

/* ---------- skrivning: Fanuc-kod till Klartext ---------- */
function write(code,ctx,expandSubs){const changes=[],warns=[],note=(li,m)=>changes.push({li,m}),once=new Set(),w1=m=>{if(!once.has(m)){once.add(m);warns.push({li:-1,m});}},n1=m=>{if(!once.has(m)){once.add(m);note(-1,m);}};
  const sv=!(window.cncI18n&&cncI18n.lang==='en');
  let lines=code.split('\n');if(expandSubs)lines=expandSubs(lines,note);
  const name=(ctx&&ctx.name||'GVIS').toUpperCase().replace(/\.[A-Z0-9]+$/,'').replace(/[^A-Z0-9_]/g,'_').slice(0,16)||'GVIS';
  const inch=lines.some(l=>/\bG\s*20\b/i.test(l.replace(/\(.*?\)/g,'').replace(/;.*/,'')));
  const B=[];const blk=s=>B.push(s);
  blk('BEGIN PGM '+name+' '+(inch?'INCH':'MM'));
  const st=ctx&&ctx.stock;if(st){blk('BLK FORM 0.1 Z X'+sg(st.x0)+' Y'+sg(st.y0)+' Z'+sg(st.z0));blk('BLK FORM 0.2 X'+sg(st.x1)+' Y'+sg(st.y1)+' Z'+sg(st.top!=null?st.top:st.ztop));}
  let lastS=null,wF=null,wroteL=false,abs=true,mot=null,comp='R0',lastComp='R0',F=null,S=null,T=null,pendM=[],pos={x:0,y:0,z:0},cyc=null,cycKey='',initZ=null,ret98=true,usedS=new Set();
  const P=lines.map(l=>dlParseLine(l));
  const lastL=()=>{for(let k=B.length-1;k>=0;k--){if(/^(L|C|CR)\s/.test(B[k]))return k;if(/^(TOOL|CYCL|STOP)/.test(B[k]))return -1;}return -1;};
  const fmtAx=(a,v,inc)=>(inc?'I':'')+a+sg(v);
  const qline=(n,v,c,last)=>'  Q'+n+'='+sg(v)+' ;'+c+(last?'':' ~');
  const QC={200:['SAKERHETSAVST.','SET-UP CLEARANCE'],201:['DJUP','DEPTH'],206:['MATNING DJUP','FEED RATE FOR PLNGNG'],202:['SKAERDJUP','PLUNGING DEPTH'],210:['VAENTETID UPPE','DWELL TIME AT TOP'],203:['KOORD. OEVERYTA','SURFACE COORDINATE'],204:['2. SAKERHETSAVST.','2ND SET-UP CLEARANCE'],211:['VAENTETID NERE','DWELL TIME AT DEPTH'],
    208:['MATNING UTKOERNING','RETRACTION FEED RATE'],239:['GAENGSTIGNING','THREAD PITCH'],212:['MINSKNING','DECREMENT'],213:['SPANBRYTNINGAR','NR OF BREAKS'],205:['MIN. SKAERDJUP','MIN. PLUNGING DEPTH'],256:['FRIKOERNING','DIST FOR CHIP BRKNG'],214:['FRIKOERNINGSRIKTN.','DISENGAGING DIRECTN'],336:['SPINDELVINKEL','ANGLE OF SPINDLE']};
  const qc=n=>(QC[n]||['',''])[sv?0:1];
  function cycDef(g,w){const Z=+dlGet(w,'Z'),R=+dlGet(w,'R'),Qv=dlGet(w,'Q'),Pv=dlGet(w,'P');
    const surf=R>0&&Z<0?0:R-2,setup=R-surf,depth=Z-surf,f=F||100,dw=Pv!=null?dlNum(Pv)/1000:0,q204=ret98&&initZ!=null?Math.max(0,initZ-surf):0;
    let n,q;
    if(g===81||g===82)n=200,q=[[200,setup],[201,depth],[206,f],[202,Math.abs(depth)],[210,0],[203,surf],[204,q204],[211,dw]];
    else if(g===83)n=200,q=[[200,setup],[201,depth],[206,f],[202,Qv!=null?Math.abs(dlNum(Qv)):Math.abs(depth)],[210,0],[203,surf],[204,q204],[211,dw]];
    else if(g===73)n=203,q=[[200,setup],[201,depth],[206,f],[202,Qv!=null?Math.abs(dlNum(Qv)):Math.abs(depth)],[210,0],[203,surf],[204,q204],[212,0],[213,99],[205,0],[211,dw],[208,f],[256,0.2]];
    else if(g===84||g===74){const pit=(S?f/S:1)*(g===74?-1:1);n=207;q=[[200,setup],[201,depth],[239,pit],[203,surf],[204,q204]];if(!S)w1('Stigningen i cykel 207 är satt till 1 mm eftersom varvtalet saknas. Kontrollera Q239.');}
    else if(g===85||g===89)n=201,q=[[200,setup],[201,depth],[206,f],[211,g===89?dw:0],[208,f],[203,surf],[204,q204]];
    else n=202,q=[[200,setup],[201,depth],[206,f],[211,dw],[208,0],[203,surf],[204,q204],[214,0],[336,0]];
    const key=n+'|'+q.map(x=>num(x[1])).join(',');
    if(key!==cycKey){cycKey=key;blk('CYCL DEF '+n+' '+(CYW[n]?CYW[n][sv?0:1]:'')+' ~');q.forEach((x,i)=>B.push(qline(x[0],x[1],qc(x[0]),i===q.length-1)));}
    if(!once.has('cyc')){once.add('cyc');note(-1,'Borrcykler blir CYCL DEF 200–207 med Q-parametrar och körs med M99 i varje hål');}}
  for(let i=0;i<P.length;i++){const p=P[i],w=p.words,raw=lines[i].trim();
    const cm=p.cmt.map(dlClean).filter(Boolean).join(' ');
    if(/^%/.test(raw))continue;
    if(/^O\d+/i.test(raw.replace(/\(.*?\)/g,'').trim())){blk('; '+(cm?cm:'PROGRAM '+raw.match(/\d+/)[0]));continue;}
    if(!w.length){if(cm)blk('; '+cm);continue;}
    const G=w.filter(x=>x.L==='G').map(x=>dlNum(x.V)),Mm=w.filter(x=>x.L==='M').map(x=>Math.round(dlNum(x.V)));
    const has=a=>dlGet(w,a)!==undefined,gv=a=>dlNum(dlGet(w,a));
    if(G.includes(90))abs=true;if(G.includes(91))abs=false;
    if(G.includes(98))ret98=true;if(G.includes(99))ret98=false;
    if(G.includes(40))comp='R0';if(G.includes(41))comp='RL';if(G.includes(42))comp='RR';
    if(G.some(g=>g>=54&&g<=59.9))n1('Nollpunkten (G54–G59) ställs in i maskinen. I Klartext väljs den med cykel 247 eller i tabellen.');
    if(G.some(g=>g===18||g===19))w1('Bågar i planen G18 och G19 skrivs som i XY. Kontrollera dem.');
    if(has('F'))F=gv('F');
    if(has('S')&&!usedS.has(i))S=gv('S');
    /* väntetid */
    if(G.includes(4)){const sec=(has('P')?gv('P'):0)/1000;blk('CYCL DEF 9.0 '+CYW[9][sv?0:1]);blk('CYCL DEF 9.1 '+(sv?'V.TID':'DWELL')+' '+num(sec));continue;}
    /* verktygsbyte */
    if(Mm.includes(6)||(has('T')&&Mm.includes(6))){const t=has('T')?Math.round(gv('T')):T;T=t;let s=has('S')?gv('S'):null;
      if(s==null){for(let k=i+1;k<Math.min(P.length,i+6);k++){const q2=P[k].words;const sv2=dlGet(q2,'S');if(sv2!==undefined){s=dlNum(sv2);usedS.add(k);break;}if(q2.some(x=>x.L==='G'&&[0,1,2,3].includes(dlNum(x.V)))&&q2.some(y=>'XYZ'.includes(y.L)))break;}}
      if(s!=null){S=s;lastS=s;}
      blk('TOOL CALL '+t+' Z'+(s!=null?' S'+num(s):'')+(cm?' ;'+cm:''));
      const rest=Mm.filter(m=>m!==6);pendM.push(...rest.map(m=>'M'+m));
      if(!once.has('tc')){once.add('tc');note(-1,'T… M06 blir TOOL CALL … Z S…');}
      continue;}
    if(has('T')&&!Mm.includes(6)){blk('TOOL DEF '+Math.round(gv('T')));continue;}
    if(has('S')&&!usedS.has(i)&&gv('S')!==lastS){lastS=gv('S');blk('TOOL CALL Z S'+num(gv('S')));}
    if(G.includes(43)||G.includes(49)||has('H')){if(!once.has('g43')){once.add('g43');note(-1,'G43 H och G49 behövs inte: längden kompenseras i TOOL CALL');}}
    /* G28 och G53 */
    if(G.includes(28)||G.includes(53)){const z=G.includes(53)&&has('Z')?gv('Z'):0;blk('L Z'+sg(z)+' R0 FMAX M91');n1('G28 och G53 blir L … R0 FMAX M91 (maskinens koordinater)');continue;}
    /* cykler */
    const cg=G.find(g=>[73,74,76,81,82,83,84,85,86,87,88,89].includes(g));
    if(G.includes(80)){cyc=null;}
    if(cg!=null){cyc={g:cg};initZ=pos.z;cycDef(cg,w);}
    if(cyc&&cg==null&&(G.some(g=>[0,1,2,3].includes(g))))cyc=null;
    if(cyc&&(has('X')||has('Y'))){const x=has('X')?(abs?gv('X'):pos.x+gv('X')):pos.x,y=has('Y')?(abs?gv('Y'):pos.y+gv('Y')):pos.y;
      const reps=abs?1:Math.max(1,Math.round(has('K')?gv('K'):has('L')?gv('L'):1));
      let px=pos.x,py=pos.y;for(let r=0;r<reps;r++){px=abs?x:px+(has('X')?gv('X'):0);py=abs?y:py+(has('Y')?gv('Y'):0);
        blk('L X'+sg(px)+' Y'+sg(py)+' R0 FMAX M99'+(pendM.length?' '+pendM.splice(0).join(' '):''));}
      pos.x=px;pos.y=py;continue;}
    if(cyc&&cg!=null)continue;
    /* rörelser */
    const mg=G.filter(g=>[0,1,2,3].includes(g));if(mg.length)mot=mg[mg.length-1];
    const ax=['X','Y','Z'].filter(a=>has(a));
    const ms=Mm.filter(m=>m!==6&&m!==98&&m!==99&&m!==29&&m!==48&&m!==49).map(m=>'M'+m);
    if(ms.some(m=>m==='M0')){blk('STOP'+(ms.filter(m=>m!=='M0').length?' '+ms.filter(m=>m!=='M0').join(' '):''));continue;}
    if(!ax.length){const prevL=lastL();ms.forEach(m=>{if((m==='M5'||m==='M9')&&prevL>=0&&!/\bM(30|2)\b/.test(B[prevL]))B[prevL]+=' '+m;else pendM.push(m);});if(cm)blk('; '+cm);continue;}
    const tgt={...pos};ax.forEach(a=>{const k=a.toLowerCase();tgt[k]=abs?gv(a):pos[k]+gv(a);});
    const flags=[];if(comp!==lastComp||!wroteL){flags.push(comp);lastComp=comp;wroteL=true;}
    const Ms=pendM.splice(0).concat(ms);const mstr=Ms.length?' '+Ms.join(' '):'';
    const fstr=mot===0?' FMAX':(F!=null&&F!==wF?' F'+num(F):'');
    if(mot===2||mot===3){const dr=mot===3?'DR+':'DR-';
      if(has('R')){const r=gv('R');blk('CR X'+sg(tgt.x)+' Y'+sg(tgt.y)+(has('Z')?' Z'+sg(tgt.z):'')+' R'+sg(r)+' '+dr+(flags.length?' '+flags.join(' '):'')+fstr+mstr);}
      else{const I=has('I')?gv('I'):0,J=has('J')?gv('J'):0;blk('CC X'+sg(pos.x+I)+' Y'+sg(pos.y+J));
        blk('C X'+sg(tgt.x)+' Y'+sg(tgt.y)+(has('Z')?' Z'+sg(tgt.z):'')+' '+dr+(flags.length?' '+flags.join(' '):'')+fstr+mstr);
        if(!once.has('cc')){once.add('cc');note(-1,'Bågar med I och J blir CC (centrum) och C');}}}
    else blk('L '+ax.map(a=>fmtAx(a,abs?tgt[a.toLowerCase()]:gv(a),!abs)).join(' ')+(flags.length?' '+flags.join(' '):'')+fstr+mstr+(cm?' ;'+cm:''));
    if(mot!==0&&F!=null)wF=F;
    pos=tgt;}
  if(pendM.length){const last=B.map((b,k)=>[b,k]).reverse().find(([b])=>/^L\s/.test(b));if(last)B[last[1]]+=' '+pendM.join(' ');else blk('L Z+0 R0 FMAX M91 '+pendM.join(' '));}
  if(!B.some(b=>/\bM(30|2)\b/.test(b)))blk('L Z+0 R0 FMAX M91 M30'),note(-1,'M30 är tillagd i slutet');
  blk('END PGM '+name+' '+(inch?'INCH':'MM'));
  note(-1,'Blocken är numrerade från 0, och programmet börjar med BEGIN PGM och slutar med END PGM');
  if(!st)note(-1,'Råämnet (BLK FORM) skrivs när råämnet är inställt under Simulering → Råämne');
  let k=0;const outL=B.map(b=>/^  Q/.test(b)?b:(k++)+' '+b);
  return {code:outL.join('\n'),changes,warns};}

window.gvHH={read,write,explain,isKT,CYN,QN,KW,WD};
/* dialekter.js väljer den sparade dialekten innan den här filen har laddats, så koden ritas om nu när Klartext kan läsas */
if(window.RITA_DIALECT==='heidenhain'&&typeof drawFromText==='function'){try{drawFromText(false);}catch(e){}}

/* ---------- inläsning: Klartext känns igen och råämnet kan hämtas från BLK FORM ---------- */
if(typeof loadTextIntoEditor==='function'){const _ld=loadTextIntoEditor;
  loadTextIntoEditor=function(text){const kt=!window.GV_SVARV&&isKT(text);
    if(kt&&window.RITA_DIALECT!=='heidenhain'&&window.ritaSetDialect){ritaSetDialect('heidenhain',true);if(window.gvToast)gvToast('Heidenhain Klartext','Programmet är skrivet i Klartext. Dialekten är bytt till Heidenhain.',[],7000);}
    const r=_ld.apply(this,arguments);
    if(kt){const s=read(text).log.stock;
      if(s&&window.gvToast&&window.gvSetStock)gvToast('Råämne i koden','BLK FORM: '+[s.x1-s.x0,s.y1-s.y0,s.ztop-s.z0].map(v=>String(+v.toFixed(2)).replace('.',',')).join(' × ')+' mm.',[{l:'Använd råämnet',pri:1,a:()=>gvSetStock(s.x0,s.x1,s.y0,s.y1,s.ztop,s.z0)}]);}
    return r;};}
})();
