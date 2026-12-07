const C=require('./culvert.js'),K=require('./core.js');let f=0,n=0;
const T=(name,a,b,tol)=>{n++;const ok=tol!==undefined?Math.abs(a-b)<=tol:a===b;if(!ok){f++;console.log('FAIL',name,'got',a,'want',b)}};const E=1e-9;
// 1 interpolation, 2 before / after
let r=C.cvInterp(520,100,560,100.4,540);T('interp mid',r.rl,100.2,E);T('no extrap',r.extrap,null);T('at ch1',C.cvInterp(520,100,560,100.4,520).rl,100,E);T('at ch2',C.cvInterp(520,100,560,100.4,560).rl,100.4,E);
T('zero division',!!C.cvInterp(520,100,520,101,530).error,true);T('missing',!!C.cvInterp(null,100,520,101,530).error,true);
r=C.cvInterp(520,100,560,100.4,500);T('before rl',r.rl,99.8,E);T('before flag',r.extrap,'before');r=C.cvInterp(520,100,560,100.4,580);T('after rl',r.rl,100.6,E);T('after flag',r.extrap,'after');
r=C.cvInterp(560,100.4,520,100,500);T('reversed order flag',r.extrap,'before');T('reversed rl',r.rl,99.8,E);
// 3 target invert (design + 475 - 850, flexible, internal invert)
T('target',C.cvTarget(100.2,0.475,0.85,'bottom',0),99.825,E);T('target = design - 0.375',C.cvTarget(100,0.475,0.85)-(100-0.375),0,E);T('flexible',C.cvTarget(100,0.5,0.9,'bottom',0),99.6,E);T('internal',C.cvTarget(100.2,0.475,0.85,'internal',0.1),99.925,E);
// 4/5 gradient transfer (spec example 2%, 10 m = 0.200 m)
T('level diff',C.cvGradDiff(2,10),0.2,E);T('uphill',C.cvTransfer(100,2,10,'up'),100.2,E);T('downhill',C.cvTransfer(100,2,10,'down'),99.8,E);T('1.3%',C.cvGradDiff(1.3,25),0.325,1e-12);T('1.5%',C.cvGradDiff(1.5,10),0.15,1e-12);
// 7 levelling: TBM + CPs
let bk=C.cvBook([{t:'tbm',name:'TBM1',rl:100,bs:1500},{t:'cp',name:'CP1',fs:2000,bs:1200},{t:'cp',name:'CP2',fs:1000,bs:1800},{t:'fs',name:'END',fs:900}]);
T('3 setups',bk.setups.length,3);T('HI1',bk.setups[0].hi,101.5,E);T('CP1',bk.lines[1].rl,99.5,E);T('HI2',bk.setups[1].hi,100.7,E);T('CP2',bk.lines[3].rl,99.7,E);T('HI3',bk.setups[2].hi,101.5,E);T('arith',bk.checks[0].ok,true);
// 10 units
T('level m',C.cvLevel('1837.345'),1837.345,E);T('level mm',C.cvLevel('1837345'),1837.345,E);T('reading mm',C.cvRd('2750'),2750);T('reading m',C.cvRd('2.750'),2750,E);T('adj 0.475',C.cvRd('0.475'),475,E);T('rlMm m',K.rlMm('1837.345'),1837345,1e-6);T('rlMm mm',K.rlMm('1837345'),1837345);
T('0+540',C.cvCh('0+540'),540);T('1+020',C.cvCh('1+020'),1020);T('fmt',C.cvFmtCh(1020),'1+020');T('f3',C.cvF3(99.8249999),'99.825');
const rows=C.cvRowsFrom({tbm:{name:'T1',rl:'1837345',bs:'1500'},cps:[{fs:'2.000',bs:'1200'}]});T('rows',rows.length,2);T('TBM rl either unit',rows[0].rl,1837.345,E);T('CP fs metres',rows[1].fs,2000,E);

const st=[{m:2520,cl:100,sl:-0.025,sr:-0.04},{m:2560,cl:100.4,sl:-0.025,sr:-0.04},{m:2600,cl:100.2,sl:-0.025,sr:-0.04}];
const mk=(o)=>{const c=C.cvDefaults();Object.assign(c,o);c.p1={hiSel:'manual',hiMan:'102.5'};c.p2={hiSel:'manual',hiMan:'102.7'};return c;};
// design lookup per side
T('design left 4.5',C.cvDesignAt(st,2540,'L',4.5,null).rl,100.2-0.1125,E);T('design right differs',C.cvDesignAt(st,2540,'R',4.5,null).rl,100.2-0.18,E);T('slope override',C.cvDesignAt(st,2540,'R',4.5,6).rl,100.2-0.27,E);
T('extrap after',C.cvDesignAt(st,2640,'L',3,null).extrap,'after');T('extrap before',C.cvDesignAt(st,2500,'C',0,null).extrap,'before');T('slope % left',C.cvSlopeAt(st,2540,'L'),2.5,E);T('slope % right',C.cvSlopeAt(st,2540,'R'),4,E);
// road gradient and automatic direction
let rd=C.cvRoad(st,2540,'L',4.5,null);T('road grad %',rd.grad,1,1e-9);T('road uphill',rd.dir,'up');rd=C.cvRoad(st,2580,'L',4.5,null);T('road downhill',rd.dir,'down');T('road 0.5%',rd.grad,-0.5,1e-9);
T('level road',C.cvRoad([{m:0,cl:100,sl:0,sr:0},{m:40,cl:100,sl:0,sr:0}],20,'L',4.5,null).dir,'level');T('cvDir up',C.cvDir(0.01),'up');T('cvDir down',C.cvDir(-0.01),'down');T('cvDir level',C.cvDir(0.0001),'level');
// GEOMETRY: across the road = same chainage, opposite sides
let g=C.cvGeometry('across',2540,'L',4.5,'inc',6);T('across ch same',g[0].ch===g[1].ch,true);T('across inlet side',g[0].side,'L');T('across outlet side',g[1].side,'R');
g=C.cvGeometry('along',2540,'L',4.5,'inc',6);T('along outlet ch +6',g[1].ch,2546);T('along same side',g[1].side,'L');g=C.cvGeometry('along',2540,'R',4.5,'dec',6);T('along flow dec outlet ch -6',g[1].ch,2534);
// across: inlet from the design on its side, outlet = inlet - gradient x barrel length (no second design lookup)
let c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:'2'});let o=C.cvCompute(c,[],st);
T('A ok',o.A.ok,true);T('inlet design',o.A.pegs[0].design,100.2-0.1125,E);T('inlet target',o.A.pegs[0].target,100.2-0.1125+0.475-0.85,E);
T('outlet = inlet - fall',o.A.pegs[1].target,o.A.pegs[0].target-0.12,E);T('outlet same chainage',o.A.pegs[1].ch,2540);T('outlet other side',o.A.pegs[1].side,'R');T('outlet design RL is stored for the table (v11)',o.A.pegs[1].design,100.2-0.18,E);T('and is not used for the outlet target',o.A.pegs[1].designUsed,false);
T('staff inlet',o.A.pegs[0].staff,102.5-o.A.pegs[0].target,E);T('staff outlet uses its own HI',o.A.pegs[1].staff,102.7-o.A.pegs[1].target,E);
T('not double counted: right side design not used',Math.abs(o.A.pegs[1].target-(100.2-0.18+0.475-0.85-0.12))>0.01,true);
// side matters: right side uses the right slope
c=mk({orient:'across',ch:'2+540',side:'R',length:'6',cg:'2'});o=C.cvCompute(c,[],st);T('right inlet uses right slope',o.A.pegs[0].design,100.2-0.18,E);T('outlet on left',o.A.pegs[1].side,'L');
// distance from CL editable
c=mk({orient:'across',ch:'2+540',side:'L',off:'3',length:'6',cg:'2'});o=C.cvCompute(c,[],st);T('3 m from CL',o.A.pegs[0].design,100.2-0.075,E);
// road gradient and culvert gradient are different things
c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:''});o=C.cvCompute(c,[],st);T('across: road gradient is NOT silently used',o.A.ok,false);T('across message',/Type the culvert gradient/.test(o.A.errors.join(' ')),true);T('road gradient still shown',o.common.road.grad,1,1e-9);
// along: design gradient used only when the road falls the way the water flows
c=mk({orient:'along',ch:'2+580',side:'L',length:'6',flow:'inc',cg:''});o=C.cvCompute(c,[],st);T('along, road falls with flow: default from design',o.common.cg.source,'design');T('default value',o.common.cg.used,0.5,1e-9);T('outlet chainage',o.A.pegs[1].ch,2586);T('outlet fall',o.A.pegs[0].target-o.A.pegs[1].target,0.03,1e-9);
c=mk({orient:'along',ch:'2+580',side:'L',length:'6',flow:'dec',cg:''});o=C.cvCompute(c,[],st);T('along, road against flow: no silent default',o.A.ok,false);T('mismatch message',/opposite way to the flow/.test(o.common.cg.msg),true);
c=mk({orient:'along',ch:'2+540',side:'L',length:'6',flow:'dec',cg:''});o=C.cvCompute(c,[],st);T('road rises, flow towards lower chainage: matches',o.common.cg.source,'design');T('uses 1%',o.common.cg.used,1,1e-9);T('outlet chainage dec',o.A.pegs[1].ch,2534);
c=mk({orient:'along',ch:'2+580',side:'L',length:'6',flow:'inc',cg:'3'});o=C.cvCompute(c,[],st);T('typed gradient overrides',o.common.cg.used,3);T('source typed',o.common.cg.source,'typed');T('road gradient unchanged',o.common.road.grad,-0.5,1e-9);T('recalculated outlet',o.A.pegs[0].target-o.A.pegs[1].target,0.18,1e-9);
T('negative gradient refused',C.cvCompute(mk({ch:'2+540',length:'6',cg:'-2'}),[],st).A.ok,false);
// design extrapolation warns; missing inputs
c=mk({orient:'across',ch:'2+640',side:'L',length:'6',cg:'2'});o=C.cvCompute(c,[],st);T('extrapolation warns',o.warnings.some(w=>/EXTRAPOLATED/.test(w)),true);
o=C.cvCompute(C.cvDefaults(),[],st);T('empty not ok',o.A.ok,false);T('empty B',o.B.ok,false);T('empty no compare',o.compare,null);
// typed design (no file loaded)
c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:'2'});c.a={src:'typed',ch1:'2+520',rl1:'100',ch2:'2+560',rl2:'100.4'};o=C.cvCompute(c,[],null);T('typed levels',o.A.pegs[0].design,100.2,E);T('typed road gradient',o.common.road.grad,1,1e-9);T('typed road dir',o.common.road.dir,'up');
// Method B only when chosen and independent of A
c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:'2'});c.b={prevCh:'2+520',mode:'rl',prevRl:'99.8',prevStaff:'',prevHiSel:'',prevHiMan:'',dist:'',grad:'2',gdir:'up',pick:'',pickEnd:'out'};
o=C.cvCompute(c,[],st);T('B inlet uphill',o.B.pegs[0].target,99.8+0.4,E);T('B uses chainage distance 20 m',o.B.info.dist,20);T('B outlet = inlet - culvert fall',o.B.pegs[1].target,o.B.pegs[0].target-0.12,E);
c.b.dist='25';o=C.cvCompute(c,[],st);T('distance between culverts typed',o.B.pegs[0].target,99.8+0.5,E);T('barrel length not used as distance',Math.abs(o.B.pegs[0].target-(99.8+2*0.06))>0.05,true);
c.b.gdir='down';o=C.cvCompute(c,[],st);T('B downhill',o.B.pegs[0].target,99.8-0.5,E);
c.b.grad='';c.b.gdir='';o=C.cvCompute(c,[],st);T('B gradient from design (labelled)',o.B.info.fromDesign,true);T('B design slope %',o.B.info.designSlope,1,1e-9);T('B design direction',o.B.info.dirUsed,'up');
c.b.grad='4';o=C.cvCompute(c,[],st);T('B typed overrides, design still known',o.B.info.designSlope,1,1e-9);T('not from design',o.B.info.fromDesign,false);
// staff from previous HI and staff reading (2750 is not an RL)
const su=[{id:'S1',hi:103.5,label:'S1'},{id:'S2',hi:104,label:'S2'}];c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:'2'});c.b={prevCh:'2+530',mode:'staff',prevRl:'',prevStaff:'2750',prevHiSel:'S1',prevHiMan:'',dist:'10',grad:'2',gdir:'down',pick:'',pickEnd:'out'};c.p1.hiSel='S2';c.p2.hiSel='S2';
o=C.cvCompute(c,su,st);T('prev invert from HI - staff',o.B.pegs[0].target,103.5-2.75-0.2,1e-9);T('new staff uses the NEW setup HI',o.B.pegs[0].staff,104-(103.5-2.75-0.2),1e-9);
c.p1.hiSel='';c.p2.hiSel='';o=C.cvCompute(c,su,st);T('blank = latest setup',o.A.pegs[0].hi,104);o=C.cvCompute(c,[],st);T('no setup, no staff',o.A.pegs[0].staff,null);T('warns',o.warnings.some(w=>/choose the instrument setup/.test(w)),true);
// 8 comparison of both methods (no tolerance, no winner)
c=mk({orient:'across',ch:'2+540',side:'L',length:'6',cg:'2'});c.b={prevCh:'2+520',mode:'rl',prevRl:'99.8',prevStaff:'',prevHiSel:'',prevHiMan:'',dist:'20',grad:'1',gdir:'up',pick:'',pickEnd:'out'};o=C.cvCompute(c,[],st);
T('compare diff mm',o.compare[0].mm,Math.abs(o.A.pegs[0].target-o.B.pegs[0].target)*1000,1e-6);T('higher',o.compare[0].higher,o.A.pegs[0].target>o.B.pegs[0].target?'A':'B');T('two pegs compared',o.compare.length,2);
// 9 inlet and outlet
let e=C.cvEnds(99.825,6,2,'down');T('outlet down',e.outletRl,99.705,1e-12);e=C.cvEnds(99.825,6,2,'up');T('outlet up',e.outletRl,99.945,1e-12);

// ---- the record of the last three culverts ----
const rec=(ov)=>Object.assign({t:1,name:'',method:'A',orient:'along',flow:'inc',side:'L',off:4.5,ch:2540,ch2:2546,side2:'L',length:6,designRl:100.2,roadGrad:-1,roadDir:'down',cg:1,cgFrom:'typed',inlet:99.725,outlet:99.665,hi1:102.5,hi2:102.5,staff1:2.775,staff2:2.835,bDir:null,bPrevCh:null},ov);
let h=[];for(let i=0;i<5;i++)h=C.cvAddRecord(h,rec({ch:2500+i*20,t:i}));T('keeps the last three only',h.length,3);T('oldest dropped',h[0].ch,2540);T('newest last',h[2].ch,2580);
h=C.cvAddRecord(h,rec({ch:2580,inlet:99.0}));T('same culvert replaced, not duplicated',h.length,3);T('replaced level',h[2].inlet,99.0);

// ---- REGRESSION 1: opposite sides at the same chainage (crossfall) must NOT be read as a rise or fall ----
let prevL=[rec({orient:'across',side:'L',ch:2540,designRl:100.0875,inlet:99.7125,outlet:99.5925})];
let curR=rec({orient:'across',side:'R',ch:2540,designRl:100.02,inlet:99.9,outlet:99.78});   // inlet far higher: would look like a rise if compared
let k=C.cvContinuity(curR,prevL);T('same culvert position other side: one result',k.length,1);T('opposite sides: not comparable',k[0].comparable,false);T('opposite sides: no warning',k[0].issues.length,0);T('opposite sides: says not directly comparable',/not directly comparable/.test(k[0].reasons.join(' ')),true);T('opposite sides: crossfall given as the reason',/crossfall/.test(k[0].reasons.join(' ')),true);
// different side AND different chainage is not comparable either
k=C.cvContinuity(rec({orient:'along',side:'R',ch:2560,designRl:99.5,inlet:99.9}),[rec({side:'L',ch:2540})]);T('different sides, different chainage: not comparable',k[0].comparable,false);T('and no warning',k[0].issues.length,0);
k=C.cvContinuity(rec({side:'L',ch:2560,off:3,designRl:99.5,inlet:99.9}),[rec({side:'L',ch:2540,off:4.5})]);T('different offsets: road progression not comparable',/different distances/.test(k[0].lines[0].t),true);

// ---- REGRESSION 2: different chainages, equal design RLs ----
let a2=[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})];
k=C.cvContinuity(rec({orient:'across',ch:2560,designRl:100.0,inlet:99.625}),a2);T('equal design, equal inverts: comparable',k[0].comparable,true);T('equal design, equal inverts: ok',k[0].ok,true);T('level road named',/is level/.test(k[0].notes[0]),true);
k=C.cvContinuity(rec({orient:'across',ch:2560,designRl:100.0,inlet:99.9}),a2);T('level road: no fabricated higher/lower warning',k[0].issues.length,0);

// ---- REGRESSION 3 and 4: road rises / falls with increasing chainage ----
let rise=C.cvContinuity(rec({orient:'across',ch:2560,designRl:100.2,inlet:99.5}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('road rises, invert lower: warned',rise[0].issues.length,1);T('says LOWER',/LOWER/.test(rise[0].issues[0]),true);T('rise in mm',/200\.0 mm/.test(rise[0].issues[0]),true);
rise=C.cvContinuity(rec({orient:'across',ch:2560,designRl:100.2,inlet:99.825}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('road rises, invert rises with it: ok',rise[0].ok,true);T('follows the road design',/following the road design/.test(rise[0].notes[0]),true);
let fall=C.cvContinuity(rec({orient:'across',ch:2560,designRl:99.8,inlet:99.7}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('road falls, invert higher: warned',fall[0].issues.length,1);T('says HIGHER',/HIGHER/.test(fall[0].issues[0]),true);T('names the 75 mm',/75\.0 mm/.test(fall[0].issues[0]),true);
fall=C.cvContinuity(rec({orient:'across',ch:2560,designRl:99.8,inlet:99.425}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('road falls, invert falls with it: ok',fall[0].ok,true);
// the new culvert may be BEHIND the previous one (lower chainage): the road progression still uses the real orientation
fall=C.cvContinuity(rec({orient:'across',ch:2520,designRl:100.2,inlet:99.825}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('new culvert behind, higher design and higher invert: ok',fall[0].ok,true);
fall=C.cvContinuity(rec({orient:'across',ch:2520,designRl:100.2,inlet:99.4}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('new culvert behind, design higher but invert lower: warned',fall[0].issues.length,1);
// a Method B record involved: a mismatch is a note, not a warning
fall=C.cvContinuity(rec({orient:'across',method:'B',ch:2560,designRl:99.8,inlet:99.7}),[rec({orient:'across',ch:2540,designRl:100.0,inlet:99.625})]);T('Method B mismatch is a note',fall[0].issues.length,0);T('and says so',/Method B follows your gradient/.test(fall[0].notes.join(' ')),true);

// ---- REGRESSION 8: drainage continuity, previous OUTLET against the new INLET on one drain ----
const up=rec({ch:2540,ch2:2546,inlet:99.725,outlet:99.665,designRl:100.2});
let dn=rec({ch:2560,ch2:2566,inlet:99.5,outlet:99.44,designRl:100.0});let kd=C.cvContinuity(dn,[up]);
T('same drain: comparable',kd[0].comparable,true);T('downstream inlet below upstream outlet: ok',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,0);T('falls 165 mm over 14 m',/falls 165\.0 mm over 14 m/.test(kd[0].notes.join(' ')),true);
dn=rec({ch:2560,ch2:2566,inlet:99.7,outlet:99.64,designRl:100.0});kd=C.cvContinuity(dn,[up]);T('downstream inlet ABOVE upstream outlet: uphill warning',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,1);T('uphill in mm',/35\.0 mm LOWER/.test(kd[0].issues.join(' ')),true);T('names both culverts',/2\+546/.test(kd[0].issues.join(' '))&&/2\+560/.test(kd[0].issues.join(' ')),true);
// the new culvert is UPSTREAM of the record: its outlet must be above the recorded inlet
let upNew=rec({ch:2520,ch2:2526,inlet:99.9,outlet:99.84,designRl:100.4});kd=C.cvContinuity(upNew,[up]);T('new culvert upstream, its outlet above the old inlet: ok',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,0);
upNew=rec({ch:2520,ch2:2526,inlet:99.7,outlet:99.64,designRl:100.4});kd=C.cvContinuity(upNew,[up]);T('new culvert upstream but too low: warned',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,1);
// flow towards LOWER chainage reverses upstream and downstream
const upD=rec({flow:'dec',ch:2560,ch2:2554,inlet:99.725,outlet:99.665});kd=C.cvContinuity(rec({flow:'dec',ch:2540,ch2:2534,inlet:99.5,outlet:99.44}),[upD]);T('flow dec: downstream at the lower chainage, ok',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,0);
kd=C.cvContinuity(rec({flow:'dec',ch:2540,ch2:2534,inlet:99.9,outlet:99.84}),[upD]);T('flow dec: uphill warned',kd[0].issues.filter(x=>/UPHILL/.test(x)).length,1);
// not on the same drain
T('across culverts: drainage not comparable',/not directly comparable/.test(C.cvContinuity(rec({orient:'across'}),[rec({ch:2500})])[0].lines.filter(l=>/Drainage/.test(l.t))[0].t),true);
T('opposite flow: drainage not comparable',/opposite directions/.test(C.cvContinuity(rec({flow:'dec',ch:2500,ch2:2494}),[rec({})])[0].reasons.join(' ')),true);
T('overlapping culverts: not comparable',/overlap/.test(C.cvContinuity(rec({ch:2543,ch2:2549}),[rec({})])[0].reasons.join(' ')),true);
// nothing comparable at all
const none=C.cvContinuity(rec({orient:'across',side:'R',ch:2540,designRl:null}),[rec({orient:'across',side:'L',ch:2540,designRl:null})]);T('both parts not comparable -> not directly comparable',none[0].comparable,false);

// ---- REGRESSION 5: a typed culvert gradient that differs from the road design ----
let cA=mk({orient:'along',ch:'2+580',side:'L',length:'6',flow:'inc',cg:''}),oA=C.cvCompute(cA,[],st),rA=C.cvMakeRecord(cA,oA,'A');
let cB=mk({orient:'along',ch:'2+580',side:'L',length:'6',flow:'inc',cg:'3'}),oB=C.cvCompute(cB,[],st),rB=C.cvMakeRecord(cB,oB,'A');
T('road gradient is unchanged by a typed culvert gradient',oB.common.road.grad,oA.common.road.grad,1e-12);T('culvert gradient differs',oB.common.cg.used-oA.common.cg.used,2.5,1e-9);T('inlet unchanged by the override',oB.A.pegs[0].target,oA.A.pegs[0].target,1e-12);
T('outlet follows the typed gradient',oA.A.pegs[0].target-oB.A.pegs[1].target,0.18,1e-9);T('record keeps both gradients',rB.cg+'/'+rB.roadGrad.toFixed(1),'3/-0.5');T('record source typed',rB.cgFrom,'typed');
let nxt=mk({orient:'along',ch:'2+596',side:'L',length:'6',flow:'inc',cg:''}),oN=C.cvCompute(nxt,[],st),rN=C.cvMakeRecord(nxt,oN,'A');kd=C.cvContinuity(rN,[rB]);
T('drain note names the typed gradient',/typed culvert gradient \(3%\)/.test(kd[0].notes.join(' ')),true);T('and the road design gradient',/road design gradient \(0\.5% downhill\)/.test(kd[0].notes.join(' ')),true);
// a record made from a real calculation
c=mk({name:'C3',orient:'along',ch:'2+580',side:'L',length:'6',flow:'inc',cg:''});o=C.cvCompute(c,[],st);let rr=C.cvMakeRecord(c,o,'A');T('record method',rr.method,'A');T('record keeps road gradient',rr.roadGrad,-0.5,1e-9);T('record keeps road direction',rr.roadDir,'down');T('record culvert gradient from design',rr.cgFrom,'design');T('record inlet',rr.inlet,o.A.pegs[0].target,E);T('record staff',rr.staff1,o.A.pegs[0].staff,E);T('record chainage and side',rr.ch+rr.side,'2580L');
T('no record when incomplete',C.cvMakeRecord(C.cvDefaults(),C.cvCompute(C.cvDefaults(),[],st),'A'),null);

// ---- Method B: direction from a signed difference (new minus previous), with a tolerance ----
const flat=[{m:2520,cl:100,sl:-0.025,sr:-0.025},{m:2560,cl:100,sl:-0.025,sr:-0.025}];
const bC=(ch,prev,over)=>{const c=mk(Object.assign({orient:'across',ch:ch,side:'L',length:'6',cg:'2'},over||{}));c.b={prevCh:prev,mode:'rl',prevRl:'99.8',prevStaff:'',prevHiSel:'',prevHiMan:'',dist:'',grad:'',gdir:'',pick:'',pickEnd:'out'};return c;};
let ob=C.cvCompute(bC('2+540','2+520'),[],flat);T('equal design RLs: level, never uphill',ob.B.info.designDir,'level');T('no direction invented',ob.B.info.dirUsed,null);T('B refuses to guess',ob.B.ok,false);T('says the design is level',/design is level/.test(ob.B.errors.join(' ')),true);T('level design: its (near zero) gradient is used as in v10',ob.B.info.fromDesign,true);T('level design: gradient is about zero',ob.B.info.slopeUsed<1e-9,true);
let cl=bC('2+540','2+520');cl.b.grad='1';cl.b.gdir='down';ob=C.cvCompute(cl,[],flat);T('level design, direction typed: works',ob.B.ok,true);T('typed downhill used',ob.B.pegs[0].target,99.8-0.2,1e-9);
const nearly=[{m:2520,cl:100,sl:0,sr:0},{m:2560,cl:100.0004,sl:0,sr:0}];ob=C.cvCompute(bC('2+540','2+520'),[],nearly);T('0.4 mm difference counts as level',ob.B.info.designDir,'level');
const just=[{m:2520,cl:100,sl:0,sr:0},{m:2560,cl:100.0012,sl:0,sr:0}];ob=C.cvCompute(bC('2+540','2+520'),[],just);T('0.6 mm difference is uphill',ob.B.info.designDir,'up');
// REGRESSION 3 and 4 with Method B: orientation is previous -> new, not the chainage direction
const rising=[{m:2520,cl:100,sl:0,sr:0},{m:2600,cl:100.8,sl:0,sr:0}],falling=[{m:2520,cl:100.8,sl:0,sr:0},{m:2600,cl:100,sl:0,sr:0}];
ob=C.cvCompute(bC('2+540','2+520'),[],rising);T('rising road, new ahead of previous: uphill',ob.B.info.dirUsed,'up');ob=C.cvCompute(bC('2+540','2+580'),[],rising);T('rising road, new BEHIND previous: downhill',ob.B.info.dirUsed,'down');
ob=C.cvCompute(bC('2+540','2+520'),[],falling);T('falling road, new ahead: downhill',ob.B.info.dirUsed,'down');ob=C.cvCompute(bC('2+540','2+580'),[],falling);T('falling road, new behind: uphill',ob.B.info.dirUsed,'up');T('signed difference kept',ob.B.info.designDelta>0,true);
T('road dir rises with chainage',C.cvRoad(rising,2540,'L',4.5,null).dir,'up');T('road dir falls with chainage',C.cvRoad(falling,2540,'L',4.5,null).dir,'down');T('flat road',C.cvRoad(flat,2540,'L',4.5,null).dir,'level');

// ---- REGRESSION 6 and 7: Method B shows the BSG reference at both pegs, but its own result stays from the previous culvert ----
let c6=bC('2+540','2+520',{orient:'across',length:'6',cg:'2'});c6.b.grad='1';c6.b.gdir='up';c6.p1={hiSel:'manual',hiMan:'102.5'};c6.p2={hiSel:'manual',hiMan:'102.5'};
let o6=C.cvCompute(c6,[],st);T('A ok',o6.A.ok,true);T('B ok',o6.B.ok,true);
T('B inlet shows the BSG design RL',o6.B.pegs[0].design,100.2-0.1125,1e-9);T('B outlet shows the BSG design RL on its side',o6.B.pegs[1].design,100.2-0.18,1e-9);T('B design not marked as used',o6.B.pegs[0].designUsed,false);
T('A outlet design RL stored, not null',o6.A.pegs[1].design,100.2-0.18,1e-9);T('A outlet design marked as information',o6.A.pegs[1].designUsed,false);T('A inlet design marked as used',o6.A.pegs[0].designUsed,true);
T('design-derived target (reference)',o6.B.pegs[0].refTarget,o6.A.pegs[0].target,1e-12);T('difference in mm (B minus A)',o6.B.pegs[0].refDiffMm,(o6.B.pegs[0].target-o6.A.pegs[0].target)*1000,1e-9);T('outlet reference difference',o6.B.pegs[1].refDiffMm,(o6.B.pegs[1].target-o6.A.pegs[1].target)*1000,1e-9);
T('compare table still gives |A-B| in mm',o6.compare[0].mm,Math.abs(o6.B.pegs[0].refDiffMm),1e-9);
T('B target is the previous culvert plus the gradient',o6.B.pegs[0].target,99.8+0.2*1,1e-9);   // 99.8 + 1% x 20 m
const base=o6.B.pegs[0].target,baseOut=o6.B.pegs[1].target,baseStaff=o6.B.pegs[0].staff;
let c7=JSON.parse(JSON.stringify(c6));c7.adj='900';c7.height='100';o6=C.cvCompute(c7,[],st);T('changing the 475/850 does not change B',o6.B.pegs[0].target,base,1e-12);T('but it does change A',Math.abs(o6.A.pegs[0].target-base)>0.1,true);
const st2=st.map(s=>Object.assign({},s,{cl:s.cl+5}));o6=C.cvCompute(c6,[],st2);T('a different BSG design does not change B',o6.B.pegs[0].target,base,1e-12);T('nor B outlet',o6.B.pegs[1].target,baseOut,1e-12);T('nor B staff',o6.B.pegs[0].staff,baseStaff,1e-12);T('the reference design RL does move',o6.B.pegs[0].design>105,true);
o6=C.cvCompute(c6,[],null);T('no design: B still works',o6.B.ok,true);T('no design: reference is empty, not invented',o6.B.pegs[0].design,null);T('no design: no reference difference',o6.B.pegs[0].refDiffMm,null);
// typed design levels give a reference at the inlet
let c9=JSON.parse(JSON.stringify(c6));c9.a={src:'typed',ch1:'2+520',rl1:'100',ch2:'2+560',rl2:'100.4'};o6=C.cvCompute(c9,[],null);T('typed levels give the inlet reference',o6.B.pegs[0].design,100.2,1e-9);
// the previous culvert from a record carries its own level into B
c6.b.prevRl='99.782';o6=C.cvCompute(c6,[],st);T('B uses the level picked from the record',o6.B.pegs[0].target,99.782+0.2,1e-9);

// ---- the engine inside the app is exactly this engine ----
const fs=require('fs'),path=require('path');let found=null;[path.join(__dirname,'..','index.html'),path.join(__dirname,'FIELD_ENTRY.html'),path.join(__dirname,'index.html')].forEach(p=>{if(!found&&fs.existsSync(p))found=p;});
if(found){const eng=fs.readFileSync(path.join(__dirname,'culvert.js'),'utf8').replace("if (typeof module !== 'undefined') module.exports","if (false) module.exports");T('the app contains this exact engine ('+path.basename(found)+')',fs.readFileSync(found,'utf8').includes(eng),true);}else console.log('(index.html not found next to the tests: engine-in-app check skipped)');
console.log(n+' checks, failures',f);
