/* Förslag medan man skriver Heidenhain Klartext (bara när dialekten är Heidenhain).
   Början av ett block: kommandon. I ett block: orden som saknas (X, Y, R0, FMAX, DR+ …).
   CYCL DEF: cyklerna, och vald cykel skrivs in med alla Q-parametrar. TOOL CALL: verktygen i verktygslådan.
   Enter efter ett numrerat block skriver nästa blocknummer. Ctrl+Mellanslag visar förslagen. */
(function(){
const ta=document.getElementById('gcode');if(!ta||!window.gvHH)return;
const T=s=>(window.cncT||String)(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const on=()=>window.RITA_DIALECT==='heidenhain'&&!window.GV_SVARV;
const sv=()=>!(window.cncI18n&&cncI18n.lang==='en');
const KWD=k=>{const r=gvHH.KW.find(x=>x[1]===k);return r?r[2]:'';};
const WD=gvHH.WD;

/* ---------- kommandon i början av ett block ---------- */
const KEYS=[
 ['BEGIN PGM','@begin','Nytt program: BEGIN PGM, råämne, verktyg och END PGM.'],
 ['BLK FORM 0.1 Z','BLK FORM 0.1 Z X+0 Y+0 Z-20',KWD('BLK FORM 0.1')],['BLK FORM 0.2','BLK FORM 0.2 X+100 Y+100 Z+0',KWD('BLK FORM 0.2')],
 ['TOOL CALL','TOOL CALL ',KWD('TOOL CALL')],['TOOL DEF','TOOL DEF ',KWD('TOOL DEF')],
 ['L','L ',KWD('L')],['CC','CC ',KWD('CC')],['C','C ',KWD('C')],['CR','CR ',KWD('CR')],['CT','CT ',KWD('CT')],['LP','LP ',KWD('LP')],['CP','CP ',KWD('CP')],
 ['RND','RND R',KWD('RND')],['CHF','CHF ',KWD('CHF')],
 ['APPR LT','APPR LT ',KWD('APPR LT')],['APPR LN','APPR LN ',KWD('APPR LN')],['APPR CT','APPR CT ',KWD('APPR CT')],['APPR LCT','APPR LCT ',KWD('APPR LCT')],
 ['DEP LT','DEP LT ',KWD('DEP LT')],['DEP LN','DEP LN ',KWD('DEP LN')],['DEP CT','DEP CT ',KWD('DEP CT')],['DEP LCT','DEP LCT ',KWD('DEP LCT')],
 ['CYCL DEF','CYCL DEF ','Definierar en cykel. Välj cykeln i listan.'],['CYCL CALL','CYCL CALL',KWD('CYCL CALL')],['CYCL CALL POS','CYCL CALL POS ',KWD('CYCL CALL POS')],['CYCL CALL PAT','CYCL CALL PAT',KWD('CYCL CALL PAT')],
 ['PATTERN DEF','PATTERN DEF ~\n  POS1 (X+0 Y+0 Z+0)',KWD('PATTERN DEF')],
 ['LBL','LBL ',KWD('LBL')],['LBL 0','LBL 0',KWD('LBL 0')],['CALL LBL','CALL LBL ',KWD('CALL LBL')],
 ['STOP','STOP',KWD('STOP')],['FN 0:','FN 0: Q1 = +',KWD('Q =')],['FN 9: IF','FN 9: IF +Q1 EQU +0 GOTO LBL ',KWD('IF … GOTO')],['Q','Q1 = ',KWD('Q =')],
 ['TRANS DATUM AXIS','TRANS DATUM AXIS X+',KWD('TRANS DATUM')],['TRANS DATUM RESET','TRANS DATUM RESET',KWD('TRANS DATUM')],
 ['END PGM','@end',KWD('END PGM')]];

/* ---------- cyklerna med Q-parametrar ---------- */
const QC={200:['SAKERHETSAVST.','SET-UP CLEARANCE'],201:['DJUP','DEPTH'],202:['SKAERDJUP','PLUNGING DEPTH'],203:['KOORD. OEVERYTA','SURFACE COORDINATE'],204:['2. SAKERHETSAVST.','2ND SET-UP CLEARANCE'],205:['MIN. SKAERDJUP','MIN. PLUNGING DEPTH'],
 206:['MATNING DJUP','FEED RATE FOR PLNGNG'],207:['MATNING FRAESNING','FEED RATE MILLING'],208:['MATNING UTKOERNING','RETRACTION FEED RATE'],210:['VAENTETID UPPE','DWELL TIME AT TOP'],211:['VAENTETID NERE','DWELL TIME AT DEPTH'],
 212:['MINSKNING','DECREMENT'],213:['SPANBRYTNINGAR','NR OF BREAKS'],214:['FRIKOERNINGSRIKTN.','DISENGAGING DIRECTN'],215:['BEARBETNINGSOMFANG','MACHINING OPERATION'],216:['CENTRUM 1:A AXEL','CENTER IN 1ST AXIS'],217:['CENTRUM 2:A AXEL','CENTER IN 2ND AXIS'],
 218:['1:A SIDANS LAENGD','FIRST SIDE LENGTH'],219:['2:A SIDANS LAENGD','2ND SIDE LENGTH'],220:['HOERNRADIE','CORNER RADIUS'],222:['RAAMATERIALDIAM.','WORKPIECE BLANK DIA.'],223:['DIAMETER','CIRCLE DIAMETER'],224:['VRIDNINGSLAEGE','ANGLE OF ROTATION'],
 225:['STARTPUNKT 1:A AXEL','STARTNG PNT 1ST AXIS'],226:['STARTPUNKT 2:A AXEL','STARTNG PNT 2ND AXIS'],227:['STARTPUNKT 3:E AXEL','STARTNG PNT 3RD AXIS'],237:['AVSTAAND 1:A AXEL','SPACING IN 1ST AXIS'],238:['AVSTAAND 2:A AXEL','SPACING IN 2ND AXIS'],
 239:['GAENGSTIGNING','THREAD PITCH'],241:['ANTAL BEARBETNINGAR','NR OF REPETITIONS'],242:['ANTAL KOLUMNER','NUMBER OF COLUMNS'],243:['ANTAL RADER','NUMBER OF LINES'],244:['DELNINGSCIRKELDIAM.','PITCH CIRCLE DIAMETR'],245:['STARTVINKEL','STARTING ANGLE'],
 246:['SLUTVINKEL','STOPPING ANGLE'],247:['VINKELSTEG','STEPPING ANGLE'],253:['MATN. FOERPOSITION.','F PRE-POSITIONING'],256:['FRIKOERNING SPANBR.','DIST FOR CHIP BRKNG'],257:['BORRDJUP SPANBR.','DEPTH FOR CHIP BRKNG'],258:['FOERSTOPPAVSTAAND','UPPER ADV STOP DIST'],
 301:['KOERNING TILL S.HOEJD','MOVE TO CLEARANCE'],334:['SKAERDJUP','INFEED DEPTH'],335:['BOERDIAMETER','NOMINAL DIAMETER'],336:['SPINDELVINKEL','ANGLE OF SPINDLE'],338:['SKAERDJUP FINSKAER','INFEED FOR FINISHING'],342:['FOERBORRAD DIAM.','ROUGHING DIAMETER'],
 343:['VAL DIAMETER/DJUP','SELECT DIA./DEPTH'],344:['DIAMETER','DIAMETER'],350:['FRAESRIKTNING','MILLING DIRECTION'],351:['FRAESSAETT','CLIMB OR UP-CUT'],357:['SAEKERHETSAVST. SIDA','CLEARANCE TO SIDE'],365:['TYP AV FOERFLYTTNING','TYPE OF TRAVERSE'],
 366:['NEDMATNING','PLUNGING'],367:['LAEGE','POSITION'],368:['TILLAEGG SIDA','FINISHING ALLOWANCE FOR SIDE'],369:['TILLAEGG DJUP','FINISHING ALLOWANCE FOR FLOOR'],370:['BANOEVERLAPPNING','TOOL PATH OVERLAP'],374:['VRIDNINGSLAEGE','ANGLE OF ROTATION'],
 376:['STARTVINKEL','STARTING ANGLE'],385:['MATNING FINSKAER','FINISHING FEED RATE'],386:['SLUTPUNKT 3:E AXEL','END POINT 3RD AXIS'],389:['FRAESSTRATEGI','STRATEGY'],424:['RAAMATERIALMAATT 1','WORKPIECE BLANK 1'],425:['RAAMATERIALMAATT 2','WORKPIECE BLANK 2'],437:['FRAMKOERNINGSPOS.','APPROACH POSITION']};
const CYC=[
 [200,'BORRNING','DRILLING','200 2 201 -20 206 150 202 5 210 0 203 0 204 50 211 0'],
 [201,'BROTSCHNING','REAMING','200 2 201 -15 206 100 211 0 208 100 203 0 204 50'],
 [202,'URSVARVNING','BORING','200 2 201 -15 206 100 211 0 208 0 203 0 204 50 214 0 336 0'],
 [203,'UNIVERSALBORRNING','UNIVERSAL DRILLING','200 2 201 -20 206 150 202 5 210 0 203 0 204 50 212 0 213 0 205 0 211 0 208 500 256 0.2'],
 [205,'UNIVERSAL-DJUPBORRNING','UNIVERSAL PECKING','200 2 201 -20 206 150 202 5 203 0 204 50 212 0 205 0 258 0.2 211 0'],
 [206,'GAENGNING NY','TAPPING NEW','200 2 201 -15 206 150 211 0 203 0 204 50'],
 [207,'GAENGNING GS NY','RIGID TAPPING NEW','200 2 201 -15 239 1 203 0 204 50'],
 [208,'BORRFRAESNING','BORE MILLING','200 2 201 -10 206 150 334 0.5 203 0 204 50 335 10 342 0 351 1'],
 [209,'GAENGNING SPANBR.','TAPPING W/ CHIP BRKG','200 2 201 -15 239 1 203 0 204 50 257 5 256 0.2 336 0'],
 [220,'MOENSTER CIRKEL','POLAR PATTERN','216 50 217 50 244 60 245 0 246 360 247 0 241 6 200 2 203 0 204 50 301 1 365 0'],
 [221,'MOENSTER LINJER','CARTESIAN PATTERN','225 10 226 10 237 20 238 20 242 3 243 2 224 0 200 2 203 0 204 50 301 1'],
 [233,'PLANFRAESNING','FACE MILLING','215 0 389 0 350 1 218 100 219 80 227 2 386 0 369 0 202 2 370 1 207 500 385 500 253 750 357 2 200 2 204 50'],
 [240,'CENTRERING','CENTERING','200 2 343 0 201 -2 344 -9 206 150 211 0 203 0 204 50'],
 [251,'REKTANGULAER FICKA','RECTANGULAR POCKET','215 0 218 60 219 40 220 5 368 0 224 0 367 0 207 500 351 1 201 -10 202 5 369 0 206 150 338 0 200 2 203 0 204 50 370 1 366 1 385 500'],
 [252,'CIRKULAER FICKA','CIRCULAR POCKET','215 0 223 40 368 0 207 500 351 1 201 -10 202 5 369 0 206 150 338 0 200 2 203 0 204 50 370 1 366 1 385 500'],
 [253,'SPAARFRAESNING','SLOT MILLING','215 0 218 60 219 10 368 0 374 0 367 0 207 500 351 1 201 -10 202 5 369 0 206 150 338 0 200 2 203 0 204 50 366 1 385 500'],
 [256,'REKTANGULAER TAPP','RECTANGULAR STUD','218 60 424 70 219 40 425 50 220 0 368 0 224 0 367 0 207 500 351 1 201 -10 202 5 206 150 200 2 203 0 204 50 370 1 437 0'],
 [257,'CIRKULAER TAPP','CIRCULAR STUD','223 40 222 50 368 0 207 500 351 1 201 -10 202 5 206 150 200 2 203 0 204 50 370 1 376 0']];
const OLD=[[7,'NOLLPUNKT','DATUM SHIFT',['X+0','Y+0']],[10,'VRIDNING','ROTATION',['ROT+0']],[11,'SKALNING','SCALING',['SCL 1']],[9,'VAENTETID','DWELL TIME',[sv()?'V.TID 1':'DWELL 1']]];
const sgn=v=>(+v<0?'-':'+')+Math.abs(+v);
function cycText(c,nb){const p=c[3].split(' ');const L=['CYCL DEF '+c[0]+' '+(sv()?c[1]:c[2])+' ~'];
  for(let i=0;i<p.length;i+=2){const n=+p[i],cm=(QC[n]||['',''])[sv()?0:1];L.push('  Q'+n+'='+sgn(p[i+1]).padEnd(8)+';'+cm+(i<p.length-2?' ~':''));}
  return L.join('\n');}
function oldText(c,nb){const L=['CYCL DEF '+c[0]+'.0 '+(sv()?c[1]:c[2])];c[3].forEach((v,i)=>L.push((nb!=null?(nb+i+1)+' ':'')+'CYCL DEF '+c[0]+'.'+(i+1)+' '+v));return L.join('\n');}

/* ---------- ord i blocken ---------- */
const MS=[['M3','Spindel medurs.'],['M4','Spindel moturs.'],['M5','Spindelstopp.'],['M8','Kylvätska på.'],['M9','Kylvätska av.'],['M13','Spindel medurs och kylvätska på.'],['M99','Kör cykeln här (bara i det här blocket).'],['M89','Kör cykeln efter varje positionering från och med nu.'],['M91','Koordinaterna gäller maskinens nollpunkt.'],['M30','Programslut.']];
const mDesc=(m,d)=>{const n=+m.slice(1);return (typeof DICT_M!=='undefined'&&DICT_M[n]&&n!==99&&n!==89&&n!==91&&n!==13)?DICT_M[n]:d;};
function words(kind,line){const U=line.toUpperCase(),has=re=>re.test(U),out=[];
  const ax=(list)=>list.forEach(a=>{if(!has(new RegExp('\\bI?'+a+'\\s*[+-]?[\\dQ(]')))out.push([a+'+',a+'+',WD[a]]);});
  const iax=(list)=>list.forEach(a=>{if(!has(new RegExp('\\bI?'+a+'\\s*[+-]?[\\dQ(]')))out.push(['I'+a+'+','I'+a+'+',WD['I'+a]]);});
  const comp=()=>{if(!has(/\b(R0|RL|RR)\b/))out.push(['R0','R0 ',WD.R0],['RL','RL ',WD.RL],['RR','RR ',WD.RR]);};
  const feed=(max)=>{if(!has(/\b(FMAX|FAUTO|F\s*AUTO|F\s*[\d.Q]|FU)/)){if(max)out.push(['FMAX','FMAX ',WD.FMAX]);out.push(['F','F',WD.F]);if(max)out.push(['FAUTO','FAUTO ',WD.FAUTO]);}};
  const dr=()=>{if(!has(/DR\s*[+-]/))out.push(['DR+','DR+ ',WD.DR_P],['DR-','DR- ',WD.DR_M]);};
  const ms=()=>MS.forEach(m=>{if(!has(new RegExp('\\b'+m[0]+'\\b')))out.push([m[0],m[0]+' ',mDesc(m[0],m[1])]);});
  const one=(k,ins,d)=>{if(!has(new RegExp('\\b'+k+'\\s*[+-]?[\\dQ(]')))out.push([k,ins,d]);};
  switch(kind){
    case 'L':ax(['X','Y','Z']);comp();feed(true);ms();iax(['X','Y','Z']);break;
    case 'CC':ax(['X','Y']);iax(['X','Y']);break;
    case 'C':ax(['X','Y','Z']);dr();comp();feed(false);ms();break;
    case 'CR':ax(['X','Y','Z']);if(!has(/\bR\s*[+-]?[\dQ]/))out.push(['R+','R+','Radie: den korta vägen (högst 180°)'],['R-','R-','Radie: den långa vägen (över 180°)']);dr();comp();feed(false);ms();break;
    case 'CT':ax(['X','Y','Z']);comp();feed(false);ms();break;
    case 'LP':one('PR','PR+',WD.PR);one('PA','PA+',WD.PA);one('IPA','IPA+',WD.IPA);one('IPR','IPR+',WD.IPR);comp();feed(true);ms();break;
    case 'CP':if(!has(/\bI?PA\s*[+-]?[\dQ]/))out.push(['PA+','PA+',WD.PA],['IPA+','IPA+',WD.IPA]);dr();one('IZ','IZ-',WD.IZ);feed(false);ms();break;
    case 'RND':one('R','R',WD.R);feed(false);break;
    case 'APPR LT':case 'APPR LN':ax(['X','Y']);one('LEN','LEN',WD.LEN);if(!has(/\b(RL|RR)\b/))out.push(['RL','RL ',WD.RL],['RR','RR ',WD.RR]);feed(false);break;
    case 'APPR CT':ax(['X','Y']);one('CCA','CCA90 ',WD.CCA);one('R','R+',WD.R);if(!has(/\b(RL|RR)\b/))out.push(['RL','RL ',WD.RL],['RR','RR ',WD.RR]);feed(false);break;
    case 'APPR LCT':ax(['X','Y']);one('R','R+',WD.R);if(!has(/\b(RL|RR)\b/))out.push(['RL','RL ',WD.RL],['RR','RR ',WD.RR]);feed(false);break;
    case 'DEP LT':case 'DEP LN':one('LEN','LEN',WD.LEN);feed(false);break;
    case 'DEP CT':one('CCA','CCA90 ',WD.CCA);one('R','R+',WD.R);feed(false);break;
    case 'DEP LCT':ax(['X','Y']);one('R','R+',WD.R);feed(false);break;
    case 'TOOL CALL':if(!has(/^\s*(\d+\s+)?TOOL\s+CALL\s*\S+\s+[XYZ]\b/))out.push(['Z','Z ','Verktygsaxel']);one('S','S',WD.S);one('F','F',WD.F);one('DL','DL+','Tillägg till verktygets längd (slitage)');one('DR','DR+','Tillägg till verktygets radie (slitage)');break;
    case 'CYCL CALL':if(!has(/\b(POS|PAT)\b/))out.push(['POS','POS ',KWD('CYCL CALL POS')],['PAT','PAT',KWD('CYCL CALL PAT')]);feed(true);ms();break;
    case 'CYCL CALL POS':ax(['X','Y','Z']);feed(true);ms();break;}
  return out;}

/* ---------- vilket läge markören står i ---------- */
function context(force){const v=ta.value,pos=ta.selectionStart;if(pos!==ta.selectionEnd)return null;
  const ls=v.lastIndexOf('\n',pos-1)+1,before=v.slice(ls,pos);
  if(/;/.test(before))return null;// i en kommentar
  const m=before.match(/^(\s*)(\d+\s+)?(.*)$/),body=m[3],U=body.toUpperCase(),hasNb=!!m[2];
  if(/^\s+Q\d|^Q\d+\s*=/.test(before)&&!hasNb&&!/^Q\d*$/i.test(body))return null;
  const tok=(U.match(/([A-Z]*)$/)||['',''])[1];// bokstäverna som skrivs just nu
  const prevCh=U.slice(0,U.length-tok.length).slice(-1);
  // CYCL DEF + nummer
  let k=U.match(/^CYCL\s+DEF\s+(\d*)$/);
  if(k){const p=k[1];const items=CYC.filter(c=>String(c[0]).startsWith(p)).map(c=>({l:'CYCL DEF '+c[0],d:gvHH.CYN[c[0]]||'',ins:{cyc:c},rep:U.length}))
      .concat(OLD.filter(c=>String(c[0]).startsWith(p)).map(c=>({l:'CYCL DEF '+c[0]+'.0',d:gvHH.CYN[c[0]]||'',ins:{old:c},rep:U.length})));
    return items.length?{items,start:pos-body.length,pre:true}:null;}
  k=U.match(/^TOOL\s+CALL\s*(\d*)$/);
  if(k&&/\s$|\d$/.test(U)||(k&&force)){const p=k[1];const TT=typeof toolTable!=='undefined'?toolTable:[];
    const items=TT.filter(t=>String(t.t).startsWith(p)).slice(0,40).map(t=>({l:'TOOL CALL '+t.t,d:t.name||'',ins:'TOOL CALL '+t.t+' Z S'}));
    return items.length?{items,start:pos-body.length,pre:true}:null;}
  k=U.match(/^CALL\s+LBL\s*("?[\w ]*)$/);
  if(k){const p=k[1].replace(/"/g,'');const labs=[...new Set((v.match(/^\s*(?:\d+\s+)?LBL\s+("[^"]*"|\S+)/gim)||[]).map(x=>x.replace(/^\s*(?:\d+\s+)?LBL\s+/i,'')).filter(x=>x!=='0'))];
    const items=labs.filter(x=>x.replace(/"/g,'').toUpperCase().startsWith(p)).map(x=>({l:'CALL LBL '+x,d:KWD('CALL LBL'),ins:'CALL LBL '+x}));
    return items.length?{items,start:pos-body.length,pre:true}:null;}
  // kommandon i början av blocket
  if(!/\s/.test(U.trim())||/^(TOOL|CYCL|APPR|DEP|BLK|CALL|BEGIN|END|PATTERN|FN|TRANS)(\s+[A-Z0-9.:]*)?$/.test(U)){
    if(U===''&&!hasNb&&!force)return null;
    const items=KEYS.filter(x=>x[0].startsWith(U)&&!(U===x[0]&&!/ $/.test(x[1])&&!x[1].includes('\n'))).map(x=>({l:x[0],d:x[2],ins:x[1]}));
    if(items.length&&!(items.length===1&&items[0].l===U&&U.length>3))return {items,start:pos-body.length,pre:U.length>0};}
  // ord i ett block
  const kind=(U.match(/^(APPR\s+(?:LCT|LT|LN|CT)|DEP\s+(?:LCT|LT|LN|CT)|CYCL\s+CALL\s+POS|CYCL\s+CALL|TOOL\s+CALL|CC|CR|CT|LP|CP|RND|L|C)\s/)||[])[1];
  if(kind&&(prevCh===' '||prevCh===''||tok.length)&&(tok.length||prevCh===' '||force)){
    if(tok.length===0&&prevCh!==' ')return null;
    const list=words(kind.replace(/\s+/g,' '),before.slice(0,before.length-tok.length)).filter(w=>w[0].startsWith(tok));
    if(!list.length)return null;
    return {items:list.map(w=>({l:w[0],d:w[2]||'',ins:w[1]})),start:pos-tok.length,pre:tok.length>0};}
  return null;}

/* ---------- listan ---------- */
const box=document.createElement('div');box.className='hh-ac';box.hidden=true;box.setAttribute('role','listbox');box.setAttribute('aria-label',T('Förslag'));
ta.parentElement.appendChild(box);
const css=document.createElement('style');css.textContent=`.hh-ac{position:absolute;z-index:30;min-width:260px;max-width:min(460px,calc(100% - 16px));max-height:232px;overflow:auto;background:var(--panel);border:1.5px solid var(--border);border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.4);padding:3px;font:12.5px/1.35 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}
.hh-ac .it{display:flex;gap:10px;align-items:baseline;padding:4px 8px;border-radius:5px;cursor:pointer;white-space:nowrap}
.hh-ac .it b{font:600 12.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--text);flex:none}
.hh-ac .it span{color:var(--muted);overflow:hidden;text-overflow:ellipsis;min-width:0}
.hh-ac .it.sel{background:var(--accent);}.hh-ac .it.sel b,.hh-ac .it.sel span{color:#fff}
.hh-ac .ft{padding:4px 8px 2px;color:var(--muted);font-size:11px;border-top:1px solid var(--border);margin-top:3px}`;document.head.appendChild(css);
let cur=null,sel=-1,cw=0;
function charW(){const s=document.createElement('span');const st=getComputedStyle(ta);s.style.cssText='position:absolute;visibility:hidden;white-space:pre;font:'+st.font;s.textContent='M'.repeat(50);document.body.appendChild(s);const w=s.getBoundingClientRect().width/50;s.remove();return w||7.8;}
function place(){const st=getComputedStyle(ta),lh=parseFloat(st.lineHeight)||18,pl=parseFloat(st.paddingLeft)||12,pt=parseFloat(st.paddingTop)||12;cw=charW();
  const v=ta.value,pos=cur.start,ls=v.lastIndexOf('\n',pos-1)+1,line=(v.slice(0,pos).match(/\n/g)||[]).length,col=pos-ls;
  let x=pl+col*cw-ta.scrollLeft,y=pt+(line+1)*lh-ta.scrollTop+2;const W=ta.clientWidth,H=ta.clientHeight;
  box.style.left='0px';box.style.top='0px';const bw=box.offsetWidth,bh=box.offsetHeight;
  if(x+bw>W-6)x=Math.max(4,W-bw-6);if(y+bh>H&&y-lh-bh-4>0)y=y-lh-bh-4;
  box.style.left=Math.max(4,x)+'px';box.style.top=y+'px';}
function render(){box.innerHTML=cur.items.map((it,i)=>'<div class="it'+(i===sel?' sel':'')+'" role="option" data-i="'+i+'" title="'+esc(T(it.d))+'"><b>'+esc(it.l)+'</b><span>'+esc(T(it.d))+'</span></div>').join('')
  +'<div class="ft">'+esc(T('Tab eller Enter väljer, Esc stänger.'))+'</div>';
  const s=box.querySelector('.it.sel');if(s)s.scrollIntoView({block:'nearest'});}
function show(force){if(!on()){hide();return;}const c=context(force);if(!c){hide();return;}cur=c;sel=c.pre||force?0:-1;box.hidden=false;render();place();}
function hide(){box.hidden=true;cur=null;}
/* blocknumren hålls i följd, som i styrningen: 0 för BEGIN PGM och sedan ett i taget */
function renum(v){const L=v.split('\n'),idx=[];L.forEach((l,i)=>{if(/^\s*\d+(\s|$)/.test(l))idx.push(i);});if(idx.length<2)return v;
  let k=/BEGIN\s+PGM/i.test(L[idx[0]])?0:+L[idx[0]].match(/\d+/)[0];idx.forEach(i=>{L[i]=L[i].replace(/^(\s*)\d+/,(m,sp)=>sp+(k++));});return L.join('\n');}
const nlen=l=>{const m=l.match(/^\s*\d+/);return m?m[0].length:0;};
function lc(v,p){const ls=v.lastIndexOf('\n',p-1)+1;return [(v.slice(0,ls).match(/\n/g)||[]).length,p-ls];}
function pos2(v,line,col){let p=0;for(let i=0;i<line;i++){p=v.indexOf('\n',p)+1;}return p+col;}
let busy=false;
function fixNumbers(){if(!gvHH.isKT(ta.value))return;const v=ta.value,nv=renum(v);if(nv===v)return;
  const L0=v.split('\n'),L1=nv.split('\n');const map=p=>{const [l,c]=lc(v,p);const o=nlen(L0[l]),n=nlen(L1[l]);return pos2(nv,l,c>=o?c+n-o:c);};
  const s=map(ta.selectionStart),e=map(ta.selectionEnd),st=ta.scrollTop;
  busy=true;ta.focus();ta.setSelectionRange(0,v.length);let ok=false;try{ok=document.execCommand('insertText',false,nv);}catch(x){}
  if(!ok){ta.value=nv;ta.dispatchEvent(new Event('input',{bubbles:true}));}busy=false;ta.setSelectionRange(s,e);ta.scrollTop=st;}
let lines=0;const nLines=()=>(ta.value.match(/\n/g)||[]).length;
function insert(text,from,to){ta.focus();ta.setSelectionRange(from,to);let ok=false;try{ok=document.execCommand('insertText',false,text);}catch(e){}
  if(!ok){ta.setRangeText(text,from,to,'end');ta.dispatchEvent(new Event('input',{bubbles:true}));}}
function blockNo(){const v=ta.value,pos=ta.selectionStart,ls=v.lastIndexOf('\n',pos-1)+1;const m=v.slice(ls).match(/^\s*(\d+)\s/);return m?+m[1]:null;}
function pgmName(){const m=ta.value.match(/BEGIN\s+PGM\s+(\S+)\s+(MM|INCH)/i);return m?[m[1],m[2].toUpperCase()]:['NAMN','MM'];}
function accept(i){const it=cur.items[i];if(!it)return;const pos=ta.selectionStart,from=cur.start;let txt=it.ins,selFrom=null,selTo=null;
  const nb=blockNo();
  if(txt&&txt.cyc){txt=cycText(txt.cyc,nb);}
  else if(txt&&txt.old){txt=oldText(txt.old,nb);}
  else if(txt==='@begin'){const n=nb!=null?nb:0,nm='NAMN';txt=['BEGIN PGM '+nm+' MM',(n+1)+' BLK FORM 0.1 Z X+0 Y+0 Z-20',(n+2)+' BLK FORM 0.2 X+100 Y+100 Z+0',(n+3)+' TOOL CALL 1 Z S3000',(n+4)+' L Z+100 R0 FMAX M3',(n+5)+' L Z+100 R0 FMAX M30',(n+6)+' END PGM '+nm+' MM'].join('\n');
    selFrom=from+'BEGIN PGM '.length;selTo=selFrom+nm.length;}
  else if(txt==='@end'){const p=pgmName();txt='END PGM '+p[0]+' '+p[1];}
  hide();insert(txt,from,pos);
  if(/\n/.test(txt))fixNumbers();
  if(selFrom!=null){ta.setSelectionRange(selFrom,selTo);}
  else if(it.ins&&it.ins.cyc){// markera det första värdet
    const s=from,m=ta.value.slice(s).match(/Q\d+=([+-][\d.]+)/);if(m){const a=s+ta.value.slice(s).indexOf(m[0])+m[0].indexOf('=')+1;ta.setSelectionRange(a,a+m[1].length);}}
  if(typeof it.ins==='string'&&/ $/.test(it.ins))setTimeout(()=>show(false),0);}
ta.addEventListener('input',e=>{if(busy)return;const n=nLines(),changed=n!==lines;lines=n;if(!on()){hide();return;}const t=e.inputType||'';
  if(changed&&/^delete|^insertFromPaste|^insertFromDrop/.test(t)){hide();fixNumbers();lines=nLines();return;}
  if(/^insertText|^deleteContentBackward/.test(t)){show(false);}else hide();});
ta.addEventListener('keydown',e=>{if(!on())return;
  if(e.key===' '&&(e.ctrlKey||e.metaKey)){e.preventDefault();show(true);return;}
  if(cur&&!box.hidden){
    if(e.key==='ArrowDown'){e.preventDefault();e.stopImmediatePropagation();sel=(sel+1)%cur.items.length;render();return;}
    if(e.key==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();sel=sel<=0?cur.items.length-1:sel-1;render();return;}
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();hide();return;}
    if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();e.stopImmediatePropagation();accept(sel<0?0:sel);return;}
    if(e.key==='Enter'&&sel>=0&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();e.stopImmediatePropagation();accept(sel);return;}
    if(e.key==='Enter')hide();
  }
  /* Enter: nästa blocknummer, eller indrag när blocket fortsätter med ~ */
  if(e.key==='Enter'&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&ta.selectionStart===ta.selectionEnd){
    const v=ta.value,pos=ta.selectionStart,ls=v.lastIndexOf('\n',pos-1)+1;let le=v.indexOf('\n',pos);if(le<0)le=v.length;
    if(v.slice(pos,le).trim())return;// mitt i en rad: vanlig Enter
    const line=v.slice(ls,pos);
    if(/~\s*$/.test(line)){e.preventDefault();insert('\n  ',pos,pos);return;}
    if(/END\s+PGM/i.test(line))return;
    let n=null;const m=line.match(/^\s*(\d+)\s+\S/);if(m)n=+m[1];
    else if(/^\s+Q\d+\s*=/.test(line)){// sista raden i en cykel: hitta blocknumret ovanför
      for(let p=ls-1;p>0;){const a=v.lastIndexOf('\n',p-1)+1,t=v.slice(a,p);const mm=t.match(/^\s*(\d+)\s+\S/);if(mm){n=+mm[1];break;}if(a===0)break;p=a-1;}}
    if(n!=null){e.preventDefault();insert('\n'+(n+1)+' ',pos,pos);fixNumbers();lines=nLines();setTimeout(()=>show(false),0);}}
},true);
box.addEventListener('mousedown',e=>{const it=e.target.closest('.it');if(!it)return;e.preventDefault();accept(+it.dataset.i);});
ta.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==ta)hide();},120));
ta.addEventListener('scroll',()=>{if(cur&&!box.hidden)place();});
document.addEventListener('mousedown',e=>{if(!box.contains(e.target)&&e.target!==ta)hide();});
ta.addEventListener('click',()=>hide());
window.gvHHAc={show,hide};
})();
