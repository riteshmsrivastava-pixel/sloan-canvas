const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Y=require('./year-model.js');
const c=(id,units,term='FALL',extra={})=>({key:id+term,id,units,term,graduate:true,outcome:'planned',...extra});
test('official targets: standard, waiver and longer System Dynamics',()=>{assert.deepEqual(Y.requirements(),{total:171,core:75,elective:96,maxElective:129});assert.deepEqual(Y.requirements({finWaiver:true,sdOption:'15.873'}),{total:174,core:69,elective:105,maxElective:129});});
test('planned and waitlist credits are never earned',()=>{const t=Y.calculate([c('A',9,'FALL',{outcome:'completed'}),c('B',6),c('C',12,'SPRING',{outcome:'waitlist'}),c('D',9,'IAP',{outcome:'excluded'})]);assert.equal(t.earned,9);assert.equal(t.projected,15);assert.equal(t.gap,156);});
test('Summer must be explicitly confirmed; passing core totals 60',()=>{assert.equal(Y.calculate(Y.SUMMER.map(c=>({...c,outcome:'unconfirmed'}))).earned,0);assert.equal(Y.calculate(Y.SUMMER.map(c=>({...c,outcome:'completed'}))).coreEarned,60);});
test('duplicates across sections and terms only count once, completed first',()=>{const t=Y.calculate([c('15.071',12,'SPRING'),c('15.071',12,'FALL',{outcome:'completed'}),c('15.071',12,'SPRING',{key:'other-section'})]);assert.equal(t.projected,12);assert.equal(t.earned,12);assert.equal(t.byTerm.SPRING.planned,0);});
test('recitations, undergraduate and unknown units do not inflate totals',()=>{const t=Y.calculate([c('A',12,'SPRING',{component:true}),c('B',9,'SPRING',{graduate:false}),c('C',null)]);assert.equal(t.projected,0);assert.ok(t.warnings.some(x=>x.includes('approved units')));});
test('split Fall/IAP labs add only their correct allocation',()=>{const t=Y.calculate([c('15.777',9),c('15.777',6,'IAP')]);assert.equal(t.projected,15);});
test('independent study limited to 12 per term but counted across terms',()=>{const t=Y.calculate([c('15.960',9),c('15.961',6),c('15.961',6,'IAP'),c('15.960',12,'SPRING')]);assert.equal(t.byTerm.FALL.planned,12);assert.equal(t.projected,30);assert.ok(t.warnings.some(x=>x.includes('independent study')));});
test('thesis spans multiple terms, with a 24-unit total cap',()=>{const t=Y.calculate([c('15.THG',12,'FALL'),c('15.THG',15,'SPRING')],{degree:'SM'});assert.equal(t.thesisUnits,24);assert.equal(t.projected,24);assert.equal(t.thesisTerms.length,2);assert.ok(Y.calculate([c('15.THG',24,'SPRING')]).warnings.some(x=>x.includes('two terms')));});
test('H3 and H4 do not conflict; full-term courses overlap both',()=>{const m=[['M',600,690]],courses=[c('A',6,'SPRING',{half:'H3',m}),c('B',6,'SPRING',{half:'H4',m}),c('C',9,'SPRING',{half:'F',m}),c('D',9,'FALL',{half:'F',m})];assert.equal(Y.conflicts(courses).length,2);assert.equal(Y.conflicts(courses,'H3').length,1);});
test('earned 171 alone is insufficient without required core',()=>{const t=Y.calculate([c('X',171,'FALL',{outcome:'completed'})]);assert.equal(t.unitTargetMet,false);});
test('all 294 source sections load without credit-bearing components',()=>{const ctx={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('./spring-data.js'),'utf8'),ctx);const cs=ctx.window.SPRING_COURSES;assert.equal(cs.length,294);assert.equal(new Set(cs.map(c=>c.key)).size,294);assert.equal(cs.filter(c=>c.component&&c.units>0).length,0);assert.ok(cs.some(c=>c.id==='15.871'&&c.sec==='C'));});
test('GO-Lab has 15 Spring units and dated, nonweekly meetings',()=>{
 const ctx=appContext(),run=s=>vm.runInContext(s,ctx);
 assert.equal(run('SPRING_IDX["SPRING:15.708·000"].units'),15);
 assert.equal(run('SPRING_IDX["SPRING:15.708·000"].m.length'),0);
 assert.match(run('SPRING_IDX["SPRING:15.708·000"].sched'),/Jan 22.*Feb 5.*Feb 19.*Apr 2.*Apr 23.*Mar 14–20/);
 assert.match(run('SPRING_IDX["SPRING:15.708·000"].programNote'),/Sloan Fellows.*pilot/);
 const before=run('degreeTotals().byTerm.SPRING.planned');
 run('state.plan.push("SPRING:15.708·000")');
 assert.equal(run('degreeTotals().byTerm.SPRING.planned'),before+15);
 assert.match(run('springCalendarHTML([SPRING_IDX["SPRING:15.708·000"]],new Set())'),/These sessions do not repeat every Friday/);
});
function appContext(){
  const html=fs.readFileSync(__dirname+'/index.html','utf8');
  const main=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('const COURSES='));
  const storage=new Map([['sloanCanvas_fall_v1',JSON.stringify({plan:['15.414','IAP:15.960'],bids:{},won:[],custom:{},status:{}})]]);
  const ctx={console,document:{addEventListener:()=>{}},crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},addEventListener:()=>{}};ctx.window=ctx;vm.createContext(ctx);
  vm.runInContext(main,ctx);
  for(const file of ['spring-data.js','year-model.js','year.js','mit-spring-data.js','harvard-spring-data.js','crossreg.js','email-auth.js','iconic-data.js','iconic.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+file,'utf8'),ctx,{filename:file});
  return ctx;
}
test('curated graduate profiles resolve to Spring courses, preserve plans and replace HST credit versions',()=>{
 const ctx=appContext();
 assert.equal(new Set(ctx.ICONIC_COURSES.map(p=>p.key)).size,51);
 assert.equal(vm.runInContext('ICONIC_COURSES.every(p=>{const c=byKey(p.key);return c?.term==="SPRING"&&(c.graduate===true||c.restrictions==="G")&&c.units===p.units})',ctx),true);
 assert.ok(ctx.ICONIC_COURSES.every(p=>['category','title','department','faculty','levelUnits','prereqs','registration','details','appeal','projects','fit'].every(k=>p[k])));
 vm.runInContext('save=()=>{};render=()=>{};pushIf=()=>{};iconicAdd("MAS.552");iconicAdd("MAS.552");',ctx);
 assert.equal(vm.runInContext('state.plan.filter(k=>k===ICONIC_COURSES.find(p=>p.id==="MAS.552").key).length',ctx),1);
 assert.equal(vm.runInContext('state.plan.includes("15.414")&&state.plan.includes("IAP:15.960")',ctx),true);
 vm.runInContext('iconicAdd("HST.936");iconicVariants["HST.936"]=ICONIC_COURSES.find(p=>p.id==="HST.936").variants[2].key;iconicAdd("HST.936");',ctx);
 assert.equal(vm.runInContext('ICONIC_COURSES.find(p=>p.id==="HST.936").variants.filter(v=>state.plan.includes(v.key)).length',ctx),1);
 assert.equal(vm.runInContext('iconicCourse(ICONIC_COURSES.find(p=>p.id==="HST.936")).units',ctx),12);
 assert.equal(vm.runInContext('iconicCourse(ICONIC_COURSES.find(p=>p.id==="4.033")).units',ctx),null);
 assert.equal(vm.runInContext('iconicFilter.q="DJ";iconicMatches()[0].id',ctx),'CMS.803');
 assert.equal(vm.runInContext('iconicFilter.q="";iconicFilter.access="Audition";iconicMatches()[0].id',ctx),'21M.517');
});
test('ESG discoveries stay separate from graduate credit and preserve schedule uncertainty',()=>{
 const ctx=appContext(),run=s=>vm.runInContext(s,ctx);
 assert.equal(ctx.ICONIC_SEMINARS.length,7);
 assert.ok(ctx.ICONIC_SEMINARS.every(p=>['id','title','units','time','details','registration'].every(k=>p[k])));
 assert.equal(run('iconicFilter.q="Kitchen Chemistry";iconicMatches(ICONIC_SEMINARS)[0].id'),'ES.011');
 assert.equal(run('iconicFilter.q="";iconicFilter.access="P/D/F seminar";iconicMatches(ICONIC_SEMINARS).length'),7);
 const before=run('degreeTotals().projected');
 run('iconicAdd("ES.011")');
 assert.equal(run('degreeTotals().projected'),before);
 assert.equal(run('ICONIC_SEMINARS.find(p=>p.id==="ES.S92").units'),'To confirm');
 assert.match(run('ICONIC_SEMINARS.find(p=>p.id==="ES.S10").time'),/day to confirm/);
});
test('curated aliases use existing Spring registrations, and pending titles cannot add a plan entry',()=>{
 const ctx=appContext(),run=s=>vm.runInContext(s,ctx);
 run('save=()=>{};render=()=>{};pushIf=()=>{}');
 for(const [q,id] of [['Human 2.0','MAS.600'],['MAS.859','16.859'],['Product Design & Development','2.739'],['15.783','2.739'],['Interactive Intelligence','4.044'],['How to Grow Almost Anything','MAS.885']]){
   assert.equal(run('iconicFilter.q='+JSON.stringify(q)+';iconicMatches()[0]?.id'),id);
 }
 for(const p of ctx.ICONIC_PENDING){
   const before=run('state.plan.length');
   run('iconicFilter.q='+JSON.stringify(p.title)+';iconicAdd(iconicFilter.q)');
   assert.equal(run('iconicMatches().length'),0);
   assert.equal(run('iconicMatches(ICONIC_PENDING).length'),1);
   assert.equal(run('state.plan.length'),before);
 }
 run('iconicAdd("2.739");iconicAdd("2.739")');
 assert.equal(run('state.plan.filter(k=>byKey(k)?.id==="15.783").length'),1);
 assert.equal(run('byKey("SPRING:15.783·000").m.length'),2);
 run('externalSelected("SPRING:MIT:MAS.859");iconicAdd("16.859")');
 assert.equal(run('state.plan.includes("SPRING:MIT:16.859")'),false);
 const baseline=run('degreeTotals().projected');
 run('iconicAdd("MAS.712");iconicAdd("4.044")');
 assert.equal(run('degreeTotals().projected'),baseline);
 run('setGraduate("SPRING:MIT:MAS.712",true);setApprovedUnits("SPRING:MIT:4.044",6)');
 assert.equal(run('degreeTotals().projected'),baseline+18);
});
test('TeleAbsence uses the registrar Tuesday section and awaits unit approval',()=>{
 const ctx=appContext(),run=s=>vm.runInContext(s,ctx);
 assert.equal(run('ICONIC_COURSES.find(p=>p.title.startsWith("TeleAbsence")).key'),'SPRING:MIT:MAS.S62');
 assert.equal(run('byKey("SPRING:MIT:MAS.S62").units'),null);
 assert.equal(run('byKey("SPRING:MIT:MAS.S62").m[0][0]'),'T');
 const before=run('degreeTotals().projected');
 run('save=()=>{};render=()=>{};pushIf=()=>{};iconicAdd("MAS.S62")');
 assert.equal(run('state.plan.includes("SPRING:MIT:MAS.S62")'),true);
 assert.equal(run('degreeTotals().projected'),before);
});
test('application restores legacy plans and resolves all new catalog keys',async()=>{
  const ctx=appContext();
  assert.equal(vm.runInContext('state.plan.length',ctx),2);
  assert.equal(vm.runInContext("byKey('SPRING:15.281·A').units",ctx),9);
  assert.equal(vm.runInContext('degreeTotals().earned',ctx),0);
  assert.equal(vm.runInContext('degreeTotals().target.total',ctx),171);
  assert.equal(vm.runInContext('Object.values(EXTERNAL_IDX).filter(c=>!byKey(c.key)).length',ctx),0);
  assert.equal(vm.runInContext('Object.values(EXTERNAL_IDX).filter(c=>!["SPRING","IAP"].includes(c.term)).length',ctx),0);
  assert.equal(vm.runInContext("Object.values(SPRING_IDX).filter(c=>c.id==='15.786'&&!c.component).every(c=>c.units===6)",ctx),true);
  assert.equal(vm.runInContext("IAP_IDX['IAP:15.089'].cal.filter(s=>s.dom.includes(5)).map(s=>s.s+'-'+s.e).join(',')",ctx),'690-780,960-1080');
  const modal={classList:{add(){},contains(){return true;}}},box={innerHTML:''};
  ctx.document.getElementById=id=>id==='matesModal'?modal:box;
  vm.runInContext("session={user:{id:'me'}};roster={'IAP:15.453':[{uid:'iap-person',name:'IAP <peer>',status:'enrolled'}]};",ctx);
  await vm.runInContext("showClassmates('IAP:15.453')",ctx);
  assert.ok(box.innerHTML.includes('IAP &lt;peer&gt;'));
  assert.ok(box.innerHTML.includes('Enrolled'));
  assert.ok(box.innerHTML.includes('IAP 2027'));
  await vm.runInContext("showClassmates(Object.values(SPRING_IDX).find(c=>c.id==='15.453'&&!c.component).key)",ctx);
  assert.ok(box.innerHTML.includes('Spring 2027'));
  assert.ok(box.innerHTML.includes('No classmates here yet'));
  assert.ok(!box.innerHTML.includes('IAP &lt;peer&gt;'));

  // Fall additions are completed records; split labs use only the Fall units.
  box.value='15.777';
  vm.runInContext('persistYear=()=>{};pushIf=()=>{};addFallCompleted();addFallCompleted();',ctx);
  assert.equal(vm.runInContext("state.plan.filter(k=>k==='15.777').length",ctx),1);
  assert.equal(vm.runInContext("degreeState().outcomes['15.777']",ctx),'completed');
  assert.equal(vm.runInContext('degreeTotals().byTerm.FALL.earned',ctx),9);
  assert.ok(vm.runInContext("state.plan.includes('IAP:15.960')",ctx));
  assert.equal(vm.runInContext("fallChoices().some(c=>c.id==='15.777')",ctx),false);
  vm.runInContext('renderFall()',ctx);
  assert.ok(box.innerHTML.includes('Fall course record'));
  assert.ok(box.innerHTML.includes('Add completed course'));
  assert.ok(!box.innerHTML.includes('Weekly Schedule'));

});

test('IAP and Spring lab portions each count, without duplicated full-course units',()=>{const t=Y.calculate([c('15.453',6,'IAP'),c('15.453',12,'SPRING'),c('15.786',3,'IAP'),c('15.786',9,'SPRING')]);assert.equal(t.projected,21);assert.equal(t.byTerm.IAP.planned,9);assert.equal(t.byTerm.SPRING.planned,12);});

test('Fall lab continuations load from old plans, stay planned and respect removals',()=>{
  const ctx=appContext();
  vm.runInContext("state={plan:['15.389','15.830'],custom:{},bids:{},status:{},degree:{outcomes:{'15.389':'completed','15.830':'completed'}}};save=()=>{};render=()=>{};pushIf=()=>{};",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.FALL.earned',ctx),15);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.planned',ctx),6);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.earned',ctx),0);
  assert.equal(vm.runInContext('state.plan.length',ctx),2); // no destructive saved-plan migration
  vm.runInContext("add('IAP:15.389');",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.planned',ctx),6); // no duplicate
  vm.runInContext("remove('IAP:15.830');state=normalizeYearState(JSON.parse(JSON.stringify(state)));",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.planned',ctx),3);
  vm.runInContext("add('IAP:15.830');degreeState().outcomes['IAP:15.830']='completed';",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.earned',ctx),3);
  vm.runInContext("remove('15.389');",ctx);
  assert.equal(vm.runInContext("planned().filter(c=>c.key==='IAP:15.389').length",ctx),1); // explicit IAP preserved
  vm.runInContext("state.plan=['15.389'];state.degree={outcomes:{'15.389':'waitlist'}};",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.IAP.planned',ctx),0);
  vm.runInContext("degreeState().outcomes['15.389']='completed';remove('15.389');",ctx);
  assert.equal(vm.runInContext("planned().filter(c=>c.term==='IAP').length",ctx),0);
});

test('Spring core is counted once before and after C/D assignment',()=>{
  const ctx=appContext(),box={innerHTML:''};ctx.document.getElementById=()=>box;
  vm.runInContext("state={plan:[],custom:{},bids:{},status:{}};persistYear=()=>{};pushIf=()=>{};",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.SPRING.planned',ctx),6);
  const core=vm.runInContext('springCoreHTML()',ctx);
  assert.equal((core.match(/<option/g)||[]).length,3); // unassigned plus C and D
  assert.ok(core.includes('Hazhir Rahmandad'));
  vm.runInContext("setSpringCore('SPRING:15.871·C')",ctx);
  assert.equal(vm.runInContext('degreeTotals().byTerm.SPRING.planned',ctx),6);
  vm.runInContext("setSpringCore('SPRING:15.871·D')",ctx);
  assert.equal(vm.runInContext("state.plan.join(',')",ctx),'SPRING:15.871·D');
  assert.equal(vm.runInContext('degreeTotals().byTerm.SPRING.planned',ctx),6);
  assert.equal(vm.runInContext("yearRecords().find(c=>c.id==='15.871').m[0][1]",ctx),780);
  vm.runInContext("setSpringCore('SPRING:15.871·A')",ctx);
  assert.equal(vm.runInContext("state.plan.join(',')",ctx),'SPRING:15.871·D');
  vm.runInContext("springFilter.q='15.871';renderSpringResults();",ctx);
  assert.ok(box.innerHTML.includes('Add 15.871 C'));
  assert.ok(!box.innerHTML.includes('Add 15.871 A'));
  assert.ok(!box.innerHTML.includes('Add 15.871 B'));
});

test('IAP limit includes lab portions without discarding graduation credit',()=>{
  const t=Y.calculate([c('15.389',3,'IAP'),c('15.830',3,'IAP'),c('15.675',6,'IAP'),c('15.960',3,'IAP')]);
  assert.equal(t.byTerm.IAP.planned,15);
  assert.ok(t.warnings.some(w=>w.includes('12-unit limit')));
});

test('external browsers contain only graduate courses in the requested terms',()=>{
  const ctx=appContext();
  assert.equal(vm.runInContext('EXTERNAL.mit.every(c=>c.graduate===true&&!c.id.startsWith("15.")&&["SPRING","IAP"].includes(c.term))',ctx),true);
  assert.equal(vm.runInContext('EXTERNAL.harvard.every(c=>c.graduate===true&&c.term==="SPRING"&&["HKS","HBS"].includes(c.school))',ctx),true);
  assert.equal(vm.runInContext('new Set(EXTERNAL.mit.map(c=>c.key)).size===EXTERNAL.mit.length',ctx),true);
  assert.equal(vm.runInContext('MIT_SPRING_SOURCE.sourcePageCount',ctx),94);
  assert.equal(vm.runInContext('MIT_SPRING_COURSES.length',ctx),1464);
  assert.equal(vm.runInContext('MIT_IAP_COURSES.length',ctx),271);
  assert.equal(vm.runInContext('HARVARD_SPRING_COURSES.length',ctx),140);
  vm.runInContext('externalFilter.mit.term="IAP";externalFilter.mit.irregular=true;',ctx);
  assert.equal(vm.runInContext('externalMatches("mit").length',ctx),271);
  vm.runInContext('externalFilter.mit.term="SPRING";',ctx);
  assert.equal(vm.runInContext('externalMatches("mit").length',ctx),1464);
});

test('MIT IAP additions retain graduate credits and do not replace a saved Spring course',()=>{
  const ctx=appContext();
  vm.runInContext('state={plan:["SPRING:MIT:9.990"],custom:{},bids:{},status:{}};save=()=>{};render=()=>{};pushIf=()=>{};externalSelected("IAP:MIT:9.990");externalSelected("IAP:MIT:9.901");',ctx);
  assert.equal(vm.runInContext('state.plan.includes("SPRING:MIT:9.990")&&state.plan.includes("IAP:MIT:9.990")',ctx),true);
  assert.equal(vm.runInContext('yearRecords().find(c=>c.key==="IAP:MIT:9.901").graduate',ctx),true);
  assert.equal(vm.runInContext('degreeTotals().records.find(c=>c.key==="IAP:MIT:9.901").credit',ctx),2);
  assert.equal(vm.runInContext('degreeTotals().earned',ctx),0);
});

test('MIT January dates respect published bounds and exclude the holiday',()=>{
  const ctx=appContext();
  assert.equal(vm.runInContext('byKey("IAP:MIT:9.901").cal.flatMap(x=>x.dom).sort((a,b)=>a-b).join(",")',ctx),'11,12,13,14,15');
  assert.equal(vm.runInContext('byKey("IAP:MIT:1.254").cal.flatMap(x=>x.dom).sort((a,b)=>a-b).join(",")',ctx),'25,26,27,28,29');
  assert.equal(vm.runInContext('byKey("IAP:MIT:21G.991").cal.flatMap(x=>x.dom).includes(18)',ctx),false);
  assert.equal(vm.runInContext('Math.max(...byKey("IAP:MIT:21G.991").cal.flatMap(x=>x.dom))',ctx),27);
  assert.equal(vm.runInContext('byKey("IAP:MIT:EM.412").cal.length',ctx),0); // a partial, week-specific timetable is not guessed
});

test('MIT lecture alternatives plot only the chosen option and persist in backups',()=>{
  const ctx=appContext();
  vm.runInContext('persistYear=()=>{};pushIf=()=>{};',ctx);
  assert.equal(vm.runInContext('byKey("SPRING:MIT:21T.502").m.length',ctx),0);
  vm.runInContext('externalMeetingChoice("SPRING:MIT:21T.502",0,"1");',ctx);
  assert.equal(vm.runInContext('JSON.stringify(byKey("SPRING:MIT:21T.502").m)',ctx),JSON.stringify([['T',780,900],['Th',780,900]]));
  assert.equal(vm.runInContext('byKey("SPRING:MIT:21T.502").calendarPartial',ctx),false);
  vm.runInContext('state=normalizeYearState(JSON.parse(JSON.stringify(state)));',ctx);
  assert.equal(vm.runInContext('byKey("SPRING:MIT:21T.502").m.length',ctx),2);
  vm.runInContext('externalMeetingChoice("SPRING:MIT:21T.502",0,"999");',ctx);
  assert.equal(vm.runInContext('byKey("SPRING:MIT:21T.502").m[0][1]',ctx),780);
  vm.runInContext('externalMeetingChoice("SPRING:MIT:21T.502",0,"");',ctx);
  assert.equal(vm.runInContext('byKey("SPRING:MIT:21T.502").m.length',ctx),0);
});

test('refreshed MIT cross-lists count once, half-term classes use the correct Spring half',()=>{
  const ctx=appContext();
  vm.runInContext('state={plan:["SPRING:MIT:6.5410","SPRING:MIT:18.405"],custom:{},bids:{},status:{}};',ctx);
  assert.equal(vm.runInContext('degreeTotals().records.filter(c=>["6.5410","18.405"].includes(c.id)).reduce((n,c)=>n+c.credit,0)',ctx),12);
  assert.equal(vm.runInContext('byKey("SPRING:MIT:9.980").half',ctx),'H4');
  assert.equal(vm.runInContext('byKey("SPRING:MIT:9.981").half',ctx),'H3');
  assert.equal(vm.runInContext('JSON.stringify(byKey("SPRING:MIT:6.5410").m)',ctx),JSON.stringify([['T',900,990],['Th',900,990]]));
});

test('removed external offerings stay resolvable without reappearing in browsing',()=>{
  const ctx=appContext();
  assert.equal(vm.runInContext('byKey("SPRING:MIT:6.5230").archived',ctx),true);
  assert.equal(vm.runInContext('EXTERNAL.mit.some(c=>c.key==="SPRING:MIT:6.5230")',ctx),false);
  assert.equal(vm.runInContext('byKey("SPRING:HKS:DPI681:T").archived',ctx),true);
  assert.equal(vm.runInContext('EXTERNAL.harvard.some(c=>c.key==="SPRING:HKS:DPI681:T")',ctx),false);
});

test('Harvard modules and quarters appear alongside full-term courses in the calendar',()=>{
  const ctx=appContext();
  vm.runInContext('state={plan:[],custom:{},bids:{},status:{}};save=()=>{};render=()=>{};pushIf=()=>{};',ctx);
  const keys=['SPRING:HKS:API233M:001','SPRING:HKS:DPI643M:001','SPRING:HBS:CEOJourn1146:00','SPRING:HBS:NEG2240:03','SPRING:HBS:BSGP1588:00'];
  for(const key of keys)vm.runInContext('externalSelected('+JSON.stringify(key)+')',ctx);
  const html=vm.runInContext('springCalendarHTML(yearRecords().filter(c=>c.term==="SPRING"),new Set())',ctx);
  for(const key of keys)assert.ok(html.includes('data-key="'+key+'"'),key);
  assert.equal(vm.runInContext('state.plan.length',ctx),5);
  assert.ok(html.includes('HKS · Spring 2'));
  assert.ok(html.includes('HBS · Quarter 4'));
  assert.ok(html.includes('X Schedule'));
  assert.ok(html.includes('dates vary by week'));
  assert.equal(vm.runInContext('JSON.stringify(byKey("SPRING:HBS:CHANGING1305:02").m)',ctx),JSON.stringify([['Th',710,790],['F',710,790],['W',710,790]]));
});

test('an unannounced HKS recitation does not hide its published lectures',()=>{
  const ctx=appContext();
  assert.equal(vm.runInContext('JSON.stringify(byKey("SPRING:HKS:API112:001").m)',ctx),JSON.stringify([['M',540,615],['W',540,615]]));
  assert.equal(vm.runInContext('byKey("SPRING:HKS:API112:001").calendarPartial',ctx),true);
  assert.equal(vm.runInContext('byKey("SPRING:HKS:API129:001").m.length',ctx),0);
  assert.equal(vm.runInContext('byKey("SPRING:HKS:API129:001").calendarPartial',ctx),true);
});

test('nonoverlapping Harvard modules and quarters do not produce conflicts',()=>{
  const m=[['M',600,690]];
  for(const [school,first,last] of [['HKS','Spring 1','Spring 2'],['HBS','Quarter 3','Quarter 4']]){
    const courses=[c('A',6,'SPRING',{school,period:first,m,half:'F'}),c('B',6,'SPRING',{school,period:last,m,half:'F'})];
    assert.equal(Y.conflicts(courses).length,0);
    courses[1].period=first;assert.equal(Y.conflicts(courses).length,1);
  }
});
