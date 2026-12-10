/* Fler styrsystem: GRBL/FluidNC, Mach3/Mach4, Marlin, Siemens Sinumerik och Heidenhain Klartext (sim/heidenhain.js).
   Läsning: koden görs om rad för rad till Fanuc-form (samma radnummer) innan G-vis läser den.
   Översättning: från en ny dialekt görs koden först om till Fanuc, och till en ny dialekt skrivs Fanuc-koden om. */
(function(){
if(typeof DLNAME==='undefined'||typeof dlTranslate!=='function')return;
const NEW={grbl:'GRBL / FluidNC',mach:'Mach3 / Mach4',marlin:'Marlin',sinumerik:'Siemens Sinumerik',heidenhain:'Heidenhain Klartext'};
Object.assign(DLNAME,NEW);
const isNew=d=>Object.prototype.hasOwnProperty.call(NEW,d);
const num=v=>String(+(+v).toFixed(4));
const cmt=x=>'('+String(x).replace(/[()]/g,' ').replace(/\s+/g,' ').trim()+')';

/* ---------- läsning: till Fanuc-form, en rad blir en rad ---------- */
function toFanuc(text,d,log){log=log||{changes:[],warns:[]};const note=(li,m)=>log.changes.push({li,m}),warn=(li,m)=>log.warns.push({li,m});
  if(d==='heidenhain'){if(!window.gvHH)return String(text);const r=gvHH.read(text);if(!r.kt)return r.code;
    note(-1,'Klartext är omskriven till G-kod: cykler, hålbilder, fickor och underprogram är utskrivna rörelse för rörelse');
    r.log.changes.forEach(c=>log.changes.push(c));r.log.warns.concat(r.log.notes).forEach(w=>log.warns.push(w));log.stock=r.log.stock;return r.code;}
  const st={cancel:false,S:null,tools:{},tn:0,stock:null};
  const out=String(text).replace(/\r\n?/g,'\n').split('\n').map((raw,li)=>{try{return line(raw,li);}catch(e){return raw;}});
  function dwellSec(s){return s.replace(/(G\s*0*4(?![\d.])[^;(]*?)P\s*([\d.]+)/i,(m,a,v)=>a+'P'+Math.round(parseFloat(v)*1000));}
  function line(raw,li){let s=raw;
    if(d==='grbl'){if(/^\s*\$/.test(s)){return cmt(s.trim());}           // $H, $X, $J= …
      s=dwellSec(s);if(/G\s*0*4(?![\d.])/i.test(raw))note(li,'Väntetid i sekunder (GRBL) blir millisekunder');return s;}
    if(d==='mach'){s=dwellSec(s);return s;}
    if(d==='marlin'){
      if(/^\s*M117\b/i.test(s)||/^\s*M(10[4-9]|14[01]|19[01]|8[0-4]|1[78])\b/i.test(s))return cmt(s.trim());   // meddelanden, värme, motorer
      s=s.replace(/^(\s*(?:N\d+\s+)?M0*[01])\s+([^;(].*)$/i,(m,a,x)=>a+' '+cmt(x));                 // M0 Byt verktyg
      s=s.replace(/(G\s*0*4(?![\d.])[^;(]*?)S\s*([\d.]+)/i,(m,a,v)=>a+'P'+Math.round(parseFloat(v)*1000));
      if(/^\s*(N\d+\s+)?G\s*28\b/i.test(s)){warn(li,'G28 i Marlin är referenskörning. G-vis hoppar över raden.');return cmt(s.trim());}
      return s;}
    if(d==='sinumerik')return sin(s,li);
    return s;}
  function sin(s,li){
    let cm='';const sc=s.indexOf(';');if(sc>=0){cm=s.slice(sc+1).trim();s=s.slice(0,sc);}
    const C=cm?' '+cmt(cm):'';let u=s.trim();
    if(!u)return cm?cmt(cm):'';
    if(/^%_N_|^\$PATH/i.test(u))return cmt(u)+C;
    s=s.replace(/MSG\s*\(\s*"([^"]*)"\s*\)/ig,(m,x)=>' '+cmt(x)+' ');u=s.trim();if(!u)return C.trim();
    const N=(u.match(/^N\d+\s+/i)||[''])[0];const body=u.slice(N.length);
    let m=body.match(/^WORKPIECE\s*\(([^)]*)\)/i);
    if(m){const a=m[1].split(',').map(x=>x.trim().replace(/"/g,''));const typ=(a[3]||'').toUpperCase();
      if(typ==='BOX'||typ==='N'){const v=a.map(x=>parseFloat(x));const zt=v[5],z0=v[6]<0&&v[6]>-1e4?v[6]:zt-Math.abs(v[6]),xa=v[8],ya=v[9],xi=v[10],yi=v[11];
        if([zt,z0,xa,ya,xi,yi].every(Number.isFinite))st.stock={x0:Math.min(xa,xi),x1:Math.max(xa,xi),y0:Math.min(ya,yi),y1:Math.max(ya,yi),ztop:zt,z0:Math.min(z0,zt-0.1)};}
      return cmt('WORKPIECE '+a.filter(Boolean).join(' '))+C;}
    if(/^MCALL\s*$/i.test(body)){st.modal=null;st.modalOn=false;return N+'G80'+C;}
    m=body.match(/^(MCALL\s+)?CYCLE(8[1-6]|89|840)\s*\(([^)]*)\)\s*$/i);
    if(m){const a=m[3].split(',').map(x=>x.trim()===''?null:parseFloat(x));const RFP=a[1]!=null?a[1]:0,SDIS=a[2]!=null?a[2]:1;let DP=a[3];if(DP==null)DP=RFP-Math.abs(a[4]||0);
      const R=RFP+SDIS;let n=m[2]==='840'?'84':m[2],g;
      if(n==='81')g='G81';
      else if(n==='82')g='G82'+(a[5]?' P'+Math.round(a[5]*1000):'');
      else if(n==='83'){const vari=a[11];const dam=a[7]&&a[7]>0?a[7]:Math.abs(RFP-(a[5]!=null?a[5]:RFP-2))||2;g=(vari===0?'G73':'G83')+' Q'+num(dam)+(a[8]?' P'+Math.round(a[8]*1000):'');}
      else if(n==='84'){const pit=a[8]||a[7]||1,sst=a[10]||st.S||500;g='G84 S'+num(sst)+' F'+num(pit*sst);note(li,'CYCLE84: matning = stigning × varvtal');}
      else if(n==='85')g='G85'+(a[6]?' F'+num(a[6]):'');
      else if(n==='86')g='G86';
      else g='G89'+(a[5]?' P'+Math.round(a[5]*1000):'');
      g+=' G98 Z'+num(DP)+' R'+num(R);
      if(m[1]){st.modal=g;note(li,'MCALL CYCLE'+m[2]+' läses som '+g.split(' ')[0]);return (cmt('MCALL CYCLE'+m[2])+C).trim();}
      st.cancel=true;
      note(li,(m[1]?'MCALL ':'')+'CYCLE'+m[2]+' läses som '+g.split(' ')[0]);
      return N+g+C;}
    if(/^(MCALL\s+)?(POCKET\d|SLOT\d|LONGHOLE|HOLES\d|CYCLE\d+|CYCLE\w*)\s*\(/i.test(body)){warn(li,'Cykeln '+body.split('(')[0].trim()+' simuleras inte. Raden hoppas över.');return cmt(body)+C;}
    if(/^(DEF|IF|ELSE|ENDIF|WHILE|ENDWHILE|FOR|ENDFOR|LOOP|ENDLOOP|REPEAT|UNTIL|GOTO[FBC]?|STOPRE|RET|PROC|EXTERN|SAVE|CALL|PCALL|MCALL|TRANS|ATRANS|ROT|AROT|SCALE|ASCALE|MIRROR|AMIRROR|TRAORI|TRAFOOF|CYCLE800|CYCLE832|SETMS|WAIT\w*)\b/i.test(body)||/^[A-Z_]\w*:\s*$/i.test(body)||/^R\d+\s*=/i.test(body)||/^L\d+\b/i.test(body)||/^M17\b/i.test(body)){
      if(/^(TRANS|ATRANS|ROT|AROT|SCALE|MIRROR|L\d|CALL|PCALL|IF|GOTO|WHILE|FOR|REPEAT)/i.test(body))warn(li,body.split(/[\s(]/)[0].toUpperCase()+' simuleras inte. Kontrollera raden.');
      return cmt(body)+C;}
    s=body;
    s=s.replace(/T\s*=\s*"([^"]*)"/i,(mm,x)=>{if(!st.tools[x])st.tools[x]=++st.tn;return 'T'+st.tools[x]+' '+cmt(x);});
    s=s.replace(/\bCR\s*=\s*(-?[\d.]+)/ig,'R$1');
    s=s.replace(/\bG(0*71|710)(?![\d.])/ig,'G21').replace(/\bG(0*70|700)(?![\d.])/ig,'G20');
    s=s.replace(/\bSUPA\b/ig,'G53');
    s=s.replace(/\b(G64[0-9]|G60|G500|SOFT|BRISK|FFWON|FFWOF|CFTCP|CFC|CFIN|COMPOF|COMPCAD|COMPCURV|G601|G602|G603|DIAMOF|DIAMON)\b/ig,'');
    s=s.replace(/\b([XYZIJKFS])\s*=\s*AC\s*\(\s*(-?[\d.]+)\s*\)/ig,'$1$2');
    if(/=\s*IC\s*\(/i.test(s)){warn(li,'IC( ) (inkrementellt för en axel) läses som absolut värde. Kontrollera raden.');s=s.replace(/\b([XYZIJK])\s*=\s*IC\s*\(\s*(-?[\d.]+)\s*\)/ig,'$1$2');}
    s=s.replace(/\b([XYZIJKFSDT])\s*=\s*(-?[\d.]+)/ig,'$1$2');
    s=s.replace(/(G\s*0*4(?![\d.])[^;(]*?)F\s*([\d.]+)/i,(mm,a,v)=>a+'P'+Math.round(parseFloat(v)*1000));
    s=s.replace(/(G\s*0*4(?![\d.])[^;(]*?)S\s*([\d.]+)/i,(mm,a,v)=>a+'P'+Math.round(parseFloat(v)*60000/(st.S||1000)));
    const sm=s.match(/\bS\s*(\d+(?:\.\d+)?)/i);if(sm)st.S=+sm[1];
    if(st.modal&&/\b[XY]\s*[-+.\d]/i.test(s)){s=s.replace(/\bG\s*0*[01](?![\d.])\s*/ig,'');if(!st.modalOn){s=st.modal+' '+s;st.modalOn=true;}}
    if(st.cancel&&/\b[XYZ]\s*[-+.\d]/i.test(s)&&!/\bG\s*0*[0-3](?![\d.])/i.test(s)){s='G80 '+s;st.cancel=false;}
    else if(st.cancel&&/\bG\s*0*[0-3](?![\d.])/i.test(s))st.cancel=false;
    return (N+s.replace(/\s+/g,' ').trim()+C).trim();}
  log.stock=st.stock;
  return out.join('\n');}

/* läsningen: koden görs om innan G-vis läser den */
const _parse=parseGcode;
parseGcode=function(text){const d=window.RITA_DIALECT;
  if(d==='heidenhain'&&!window.GV_SVARV&&window.gvHH){const r=gvHH.read(text);if(!r.kt)return _parse(text);
    /* Klartext blir Fanuc-rader; radnumren pekas tillbaka till Klartext-raderna */
    const res=_parse(r.code),mp=n=>{const k=n-1;return (k>=0&&k<r.map.length)?r.map[k]+1:n;};
    (res.paths||[]).forEach(s=>{if(s.line)s.line=mp(s.line);if(s.pline)s.pline=mp(s.pline);});
    if(res.endedBy&&res.endedBy.line)res.endedBy.line=mp(res.endedBy.line);
    const fix=a=>{if(Array.isArray(a))a.forEach((w,i)=>{if(typeof w==='string')a[i]=w.replace(/Rad (\d+)/g,(m,n)=>'Rad '+mp(+n));else if(w&&typeof w.text==='string')w.text=w.text.replace(/Rad (\d+)/g,(m,n)=>'Rad '+mp(+n));});};
    fix(res.warnings);fix(res.cautions);
    r.log.warns.forEach(w=>res.warnings.push('Rad '+(w.li+1)+': '+w.m));
    if(!res.cautions)res.cautions=[];r.log.notes.forEach(w=>res.cautions.push('Rad '+(w.li+1)+': '+w.m));
    res.heidenhain=true;return res;}
  if(isNew(d)&&!window.GV_SVARV)return _parse(toFanuc(text,d));return _parse(text);};

/* ---------- översättning till de nya dialekterna (från Fanuc-form) ---------- */
function expandSubs(lines,note){const subs=new Map();const main=[];let cur=null,id=null,ended=false;
  lines.forEach(l=>{const u=l.replace(/\(.*?\)/g,'').trim().toUpperCase();
    const o=u.match(/^O(\d+)$/);
    if(o&&ended){cur=[];id=String(+o[1]);subs.set(id,cur);return;}
    if(cur&&/(^|\s)M99(\s|$)/.test(u)){cur=null;return;}
    if(cur){cur.push(l);return;}
    if(/(^|\s)M0*(30|2)(\s|$)/.test(u))ended=true;
    main.push(l);});
  if(!subs.size)return lines;
  const exp=(list,depth)=>{const r=[];list.forEach(l=>{const u=l.replace(/\(.*?\)/g,'').toUpperCase();const m=u.match(/M\s*98\s*P\s*(\d+)(?:\s*[LK]\s*(\d+))?/);
    if(m&&subs.has(String(+m[1]))&&depth<8){const n=Math.max(1,+(m[2]||1));r.push('(UNDERPROGRAM '+(+m[1])+(n>1?' X'+n:'')+')');for(let i=0;i<n;i++)exp(subs.get(String(+m[1])),depth+1).forEach(x=>r.push(x));}else r.push(l);});return r;};
  note(-1,'Underprogrammen är inlagda direkt i huvudprogrammet, en gång per anrop');
  return exp(main,0);}
const fmtW=(p)=>(p.n!==null?'N'+p.n+' ':'')+p.words.map(x=>x.L+x.V).join(' ')+(p.junk?' '+p.junk:'');
function fromFanuc(code,to,ctx){if(to==='heidenhain'&&window.gvHH)return gvHH.write(code,ctx,expandSubs);
const changes=[],warns=[],note=(li,m)=>changes.push({li,m}),warn=(li,m)=>warns.push({li,m});const once=new Set(),w1=m=>{if(!once.has(m)){once.add(m);warn(-1,m);}};
  let lines=code.split('\n');
  if(to!=='mach')lines=expandSubs(lines,note);
  const semi=to==='marlin'||to==='sinumerik';
  const C=cs=>cs.length?(semi?' ; ':' (')+cs.map(dlClean).join(' ')+(semi?'':')'):'';
  let maxZ=5,curZ=null,abs=true,cyc=null,cycF=null,S=null,F=null,tool=null;
  lines.forEach(l=>{const p=dlParseLine(l);const z=dlGet(p.words,'Z');if(z!==undefined&&!dlHas(p.words,'G',53)&&p.words.some(x=>x.L==='G'&&dlNum(x.V)===0))maxZ=Math.max(maxZ,dlNum(z));});
  const out=[];
  lines.forEach(raw=>{const t=raw.trim();
    if(/^%\s*$/.test(t)){if(to==='mach')out.push(t);return;}
    const om=t.match(/^O(\d+)\s*(\(.*\))?$/i);
    if(om){if(to==='mach'){out.push(t);return;}const nm=(om[2]||'').replace(/[()]/g,'').trim();out.push(semi?'; PROGRAM '+om[1]+(nm?' '+nm:''):cmt('PROGRAM '+om[1]+(nm?' '+nm:'')));return;}
    const p=dlParseLine(t);const w=p.words;
    if(!w.length&&!p.junk){out.push(p.cmt.length?(semi?'; '+p.cmt.map(dlClean).join(' '):'('+p.cmt.map(dlClean).join(' ')+')'):'');return;}
    if(dlHas(w,'G',90))abs=true;if(dlHas(w,'G',91))abs=false;
    const sv=dlGet(w,'S');if(sv!==undefined)S=dlNum(sv);const fv=dlGet(w,'F');if(fv!==undefined)F=dlNum(fv);
    const tv=dlGet(w,'T');if(tv!==undefined)tool=parseInt(tv,10);
    /* väntetid */
    if(dlHas(w,'G',4)&&to!=='marlin'){const pi=w.findIndex(x=>x.L==='P');if(pi>=0){const sec=dlNum(w[pi].V)/1000;
      if(to==='sinumerik'){w.splice(pi,1);w.push({L:'F',V:num(sec)});note(-1,'Väntetid skrivs G4 F i sekunder');}
      else{w[pi].V=num(sec);note(-1,to==='mach'?'Väntetid i sekunder: G4 P i Mach3/4 är sekunder (om inte Mach är inställt på millisekunder)':'Väntetid i sekunder: G4 P i GRBL är sekunder');}}}
    if(dlCut(w,'M',29))note(-1,'M29 (stelgängning på Fanuc) är borttagen');
    if(to==='mach'){out.push(fmtW(p)+C(p.cmt));return;}
    /* längdkompensering */
    if(dlHas(w,'G',43)||dlHas(w,'G',49)||dlGet(w,'H')!==undefined){dlCut(w,'G',43);dlCut(w,'G',49);dlCut(w,'H');
      note(-1,to==='sinumerik'?'G43 H och G49 är borttagna, längden kompenseras med D vid verktygsbytet':'G43 H och G49 är borttagna (verktygslängden mäts med probe eller nollas efter verktygsbytet)');}
    /* verktygsbyte */
    if(dlHas(w,'M',6)){const T=dlGet(w,'T')!==undefined?parseInt(dlGet(w,'T'),10):tool;dlCut(w,'M',6);dlCut(w,'T');
      if(to==='sinumerik'){w.unshift({L:'T',V:String(T)},{L:'D',V:'1'},{L:'M',V:'6'});note(-1,'T… M06 blir T… D1 M6');}
      else{const lab=(ctx&&ctx.tools&&ctx.tools[T]&&ctx.tools[T].label)||'';
        out.push('M5');out.push(to==='marlin'?'M0 Byt till T'+T+(lab?' '+lab:''):'M0 '+cmt('BYT TILL T'+T+(lab?' '+lab:'')));
        note(-1,'Verktygsbyte blir M5 och paus (M0): byt verktyg för hand och nolla Z, fortsätt sedan');}
      if(!w.length&&!p.cmt.length)return;}
    /* G28 */
    if(dlHas(w,'G',28)){if(to==='sinumerik'){w.length=0;w.push({L:'G',V:'0'},{L:'SUPA',V:''},{L:'Z',V:'0'});note(-1,'G28 blir G0 SUPA Z0 (maskinens nollpunkt i Z)');}
      else if(to==='marlin'){w.length=0;w.push({L:'G',V:'90'},{L:'G',V:'0'},{L:'Z',V:num(maxZ)});note(-1,'G28 blir G0 Z'+num(maxZ)+' (G28 i Marlin är referenskörning)');}
      else w1('G28 i GRBL går till den sparade G28-positionen. Spara den med G28.1 först, eller ändra raden till en vanlig G0 Z-rörelse.');}
    /* GRBL och Marlin: ingen radiekompensering eller cykler */
    if(to==='grbl'||to==='marlin'){
      if(dlHas(w,'G',41)||dlHas(w,'G',42)){w1((to==='grbl'?'GRBL':'Marlin')+' har ingen radiekompensering (G41/G42). Banan måste räknas ut med verktygets radie, till exempel i CAM-programmet eller med Verkstad → Spara för hobbymaskin.');}
      if(w.some(x=>x.L==='G'&&[73,74,76,81,82,83,84,85,86,87,88,89].includes(dlNum(x.V))))w1((to==='grbl'?'GRBL':'Marlin')+' har inga borrcykler (G81–G89). De måste skrivas om till vanliga rörelser, till exempel med Verkstad → Spara för hobbymaskin.');
      if(dlHas(w,'G',95))w1('Matning per varv (G95) finns inte i '+(to==='grbl'?'GRBL':'Marlin')+'.');
      if(to==='marlin'&&w.some(x=>x.L==='G'&&dlNum(x.V)>=54&&dlNum(x.V)<=59))w1('Nollpunkterna G54–G59 kräver att Marlin är byggd med CNC_COORDINATE_SYSTEMS.');}
    /* Sinumerik: radie, enheter, cykler */
    if(to==='sinumerik'){
      const isArc=w.some(x=>x.L==='G'&&(dlNum(x.V)===2||dlNum(x.V)===3));
      const ri=w.findIndex(x=>x.L==='R');const g=w.find(x=>x.L==='G'&&[73,81,82,83,84,85,86,89].includes(dlNum(x.V)));
      if(g){cyc={g:dlNum(g.V),Z:dlGet(w,'Z'),R:dlGet(w,'R'),Q:dlGet(w,'Q'),P:dlGet(w,'P'),rtp:curZ};
        const rest=w.filter(x=>!(x.L==='G'&&[73,81,82,83,84,85,86,89,98,99].includes(dlNum(x.V)))&&!['Z','R','Q','P'].includes(x.L));
        const Z=+cyc.Z,R=+cyc.R,rtp=cyc.rtp!=null?cyc.rtp:R+5,dt=cyc.P?num(dlNum(cyc.P)/1000):'';
        let call;
        if(cyc.g===81)call=`CYCLE81(${num(rtp)},${num(R)},0,${num(Z)},)`;
        else if(cyc.g===82)call=`CYCLE82(${num(rtp)},${num(R)},0,${num(Z)},,${dt})`;
        else if(cyc.g===83||cyc.g===73){const q=cyc.Q?dlNum(cyc.Q):2;call=`CYCLE83(${num(rtp)},${num(R)},0,${num(Z)},,${num(R-q)},,${num(q)},${dt||0},0,1,${cyc.g===73?0:1})`;}
        else if(cyc.g===84){const pit=S&&F?F/S:1;call=`CYCLE84(${num(rtp)},${num(R)},0,${num(Z)},,0,3,,${num(pit)},0,${num(S||500)},${num(S||500)})`;}
        else if(cyc.g===85)call=`CYCLE85(${num(rtp)},${num(R)},0,${num(Z)},,0,${num(F||100)},${num(F||100)})`;
        else if(cyc.g===86)call=`CYCLE86(${num(rtp)},${num(R)},0,${num(Z)},,0,3,0,0,0,0)`;
        else call=`CYCLE89(${num(rtp)},${num(R)},0,${num(Z)},,${dt||0})`;
        const fw=rest.filter(x=>!['X','Y'].includes(x.L));if(fw.length)out.push(fw.map(x=>x.L+x.V).join(' '));
        out.push('MCALL '+call+C(p.cmt));
        const xy=rest.filter(x=>x.L==='X'||x.L==='Y');if(xy.length)out.push('G0 '+xy.map(x=>x.L+x.V).join(' '));
        note(-1,'G8x-cykler blir MCALL CYCLE8x( ) och avslutas med MCALL');return;}
      if(cyc&&(dlHas(w,'G',80)||w.some(x=>x.L==='G'&&[0,1,2,3].includes(dlNum(x.V))))){out.push('MCALL');cyc=null;dlCut(w,'G',80);if(!w.length&&!p.cmt.length)return;}
      if(cyc&&!w.some(x=>x.L==='G')){out.push((p.n!==null?'N'+p.n+' ':'')+w.map(x=>x.L+x.V).join(' ')+C(p.cmt));return;}
      if(dlCut(w,'G',98)||dlCut(w,'G',99)){}
      if(isArc&&ri>=0){w[ri]={L:'CR=',V:w[ri].V};note(-1,'Bågradie R blir CR=');}
      const u20=w.findIndex(x=>x.L==='G'&&dlNum(x.V)===20),u21=w.findIndex(x=>x.L==='G'&&dlNum(x.V)===21);
      if(u21>=0){w[u21].V='71';note(-1,'G21 blir G71 (mm i Sinumerik)');}if(u20>=0){w[u20].V='70';note(-1,'G20 blir G70 (tum i Sinumerik)');}
      if(dlHas(w,'M',98))w1('Underprogramanrop som inte kunde läggas in direkt finns kvar. Skriv om dem som anrop av underprogram (L… eller namn).');}
    const z=dlGet(w,'Z');if(z!==undefined&&abs&&!dlHas(w,'G',53))curZ=dlNum(z);
    if(!w.length&&!p.cmt.length&&!p.junk)return;
    const body=(p.n!==null?'N'+p.n+' ':'')+w.map(x=>x.L==='SUPA'?'SUPA':x.L+x.V).join(' ')+(p.junk?' '+p.junk:'');
    out.push(body.trim()?body+C(p.cmt):(semi?'; ':'(')+p.cmt.map(dlClean).join(' ')+(semi?'':')'));});
  if(cyc&&to==='sinumerik')out.push('MCALL');
  if(to==='grbl'){note(-1,'% och programnummer är borttagna, de behövs inte i GRBL');}
  if(to==='marlin'){note(-1,'Kommentarer skrivs med semikolon');}
  if(to==='sinumerik'){note(-1,'Kommentarer skrivs med semikolon');if(!out.some(l=>/\bM0*30\b/.test(l)))out.push('M30');}
  const res=[];out.forEach(l=>{if(l===''&&(!res.length||res[res.length-1]===''))return;res.push(l);});while(res.length&&res[res.length-1]==='')res.pop();
  return {code:res.join('\n'),changes,warns};}

const _tr=dlTranslate;
dlTranslate=function(code,from,to,ctx){
  if(!isNew(from)&&!isNew(to))return _tr(code,from,to,ctx);
  const log={changes:[],warns:[]};let src=code,f=from;
  if(isNew(from)){src=toFanuc(code,from,log);f='fanuc';}
  const mid=_tr(src,f,isNew(to)?'fanuc':to,ctx);
  if(!isNew(to))return {code:mid.code,changes:log.changes.concat(mid.changes),warns:log.warns.concat(mid.warns)};
  const midCh=mid.changes.filter(c=>!/Programnummer O|% är tillagda/.test(c.m));
  const r=fromFanuc(mid.code,to,ctx);
  return {code:r.code,changes:log.changes.concat(midCh,r.changes),warns:log.warns.concat(mid.warns,r.warns)};};
window.gvDialect={toFanuc,fromFanuc,names:NEW};

/* ---------- väljaren och menyerna ---------- */
const sel=document.getElementById('rtDialect');
if(sel){const g=document.createElement('optgroup');g.label=(window.cncT||String)('Hobby och fler');
  Object.entries(NEW).forEach(([k,n])=>{const o=document.createElement('option');o.value=k;o.textContent=n;g.appendChild(o);});sel.appendChild(g);}
const LIST=()=>[['fanuc','Fanuc'],['haas','Hass'],['linuxcnc','LinuxCNC'],['iso','ISO (DIN 66025)'],['mach','Mach3 / Mach4'],['grbl','GRBL / FluidNC'],['marlin','Marlin'],['sinumerik','Siemens Sinumerik'],['heidenhain','Heidenhain Klartext']];
(window.gvMenuHooks=window.gvMenuHooks||[]).push(L=>{
  const A=L.find(m=>m.t==='Arkiv'),Sm=L.find(m=>m.t==='Simulering');
  const tr=A&&A.i.find(x=>x.l==='Översätt till dialekt');if(tr)tr.sub=LIST().map(([k,n])=>({l:n+(window.RITA_DIALECT===k?' (nuvarande)':''),a:()=>window.ritaTranslateTo&&window.ritaTranslateTo(k)}));
  const dl=Sm&&Sm.i.find(x=>x.l==='Dialekt');if(dl)dl.sub=LIST().map(([k,n])=>({l:n,c:()=>window.RITA_DIALECT===k,a:()=>{const s=document.getElementById('rtDialect');s.value=k;s.dispatchEvent(new Event('change'));}}));});
if(window.gvMenuRebuild)gvMenuRebuild();
/* sparad dialekt: G-vis kände inte till de nya när sidan startade */
let saved=null;try{saved=localStorage.getItem('rita_dialekt');}catch(e){}
if(isNew(saved)&&window.ritaSetDialect)ritaSetDialect(saved);
/* Sinumerik: WORKPIECE( ) i koden kan bli råämnet */
const _ld=loadTextIntoEditor;
loadTextIntoEditor=function(text){const r=_ld.apply(this,arguments);
  if(window.RITA_DIALECT==='sinumerik'&&/WORKPIECE\s*\(/i.test(String(text))){const log={changes:[],warns:[]};toFanuc(text,'sinumerik',log);const s=log.stock;
    if(s&&window.gvToast&&window.gvSetStock)gvToast('Råämne i koden','WORKPIECE: '+[s.x1-s.x0,s.y1-s.y0,s.ztop-s.z0].map(v=>String(+v.toFixed(2)).replace('.',',')).join(' × ')+' mm.',[{l:'Använd råämnet',pri:1,a:()=>gvSetStock(s.x0,s.x1,s.y0,s.y1,s.ztop,s.z0)}]);}
  return r;};
})();
