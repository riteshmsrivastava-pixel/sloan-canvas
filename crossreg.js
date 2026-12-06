/* Graduate MIT IAP/Spring and Harvard Spring catalogs; saved historical keys remain resolvable. */
'use strict';
function harvardCalendarCourse(c){
  if(!['HKS','HBS'].includes(c.school))return c;
  const minute=(hour,min,ampm)=>(Number(hour)%12)*60+Number(min)+(ampm==='p'?720:0);
  const meetings=[];let pending=false;
  if(c.school==='HKS'){
    for(const block of c.sourceMeetings||[]){
      const match=block.times?.match(/^(\d{1,2}):(\d{2})([ap])m\s*-\s*(\d{1,2}):(\d{2})([ap])m$/);
      const days=[...new Set(block.days||[])].filter(d=>['M','T','W','Th','F'].includes(d));
      if(!match||!days.length){pending=true;continue;}
      const start=minute(match[1],match[2],match[3]),end=minute(match[4],match[5],match[6]);
      if(end<=start){pending=true;continue;}
      meetings.push(...days.map(day=>[day,start,end]));
    }
  }else{
    const pattern=(c.sched||'').split(' · ').slice(2).join(' · ');
    for(const part of pattern.split(';')){
      const match=part.trim().match(/^((?:Th|[MTWF])+)\s+(\d{1,2}):(\d{2})([ap])?-(\d{1,2}):(\d{2})([ap])$/);
      if(!match){pending=true;continue;}
      const start=minute(match[2],match[3],match[4]||match[7]),end=minute(match[5],match[6],match[7]);
      if(end<=start){pending=true;continue;}
      meetings.push(...match[1].match(/Th|[MTWF]/g).map(day=>[day,start,end]));
    }
  }
  const m=[...new Map(meetings.map(meeting=>[JSON.stringify(meeting),meeting])).values()];
  const rotating=c.school==='HBS'&&/^[XY] Schedule$/.test(c.scheduleType||'');
  const dates=[...new Set((c.sourceMeetings||[]).map(b=>b.dateRange).filter(Boolean))];
  const label=[c.school,c.period,rotating?c.scheduleType:''].filter(Boolean).join(' · ');
  const calendarNote=rotating?'Published X/Y meeting pattern; individual dates vary. Check the official HBS calendar.':dates.join('; ');
  return {...c,m,calendarPartial:pending,calendarPattern:rotating,calendarLabel:label,calendarNote,
    note:(c.note||'').replace(' Check the official dated schedule; Harvard modules do not align with MIT halves.','').replace(' Check the official dated calendar; HBS quarters and X/Y schedules differ from MIT.','')};
}
function externalWithMeetings(c){
  if(!c?.meetingOptions?.length)return c;
  const choices=degreeState().meetingChoices?.[c.key]||{};
  const m=[...(c.m||[])],cal=[...(c.cal||[])];let pending=!!c.scheduleUnparsed?.length;
  c.meetingOptions.forEach((component,i)=>{
    if(component.options.length<2)return;
    const choice=choices[i],option=Number.isInteger(choice)?component.options[choice]:null;
    if(option){m.push(...option.m);cal.push(...option.cal);}else pending=true;
  });
  return {...c,m,cal,calendarPartial:pending};
}
function externalMeetingChoice(key,component,value){
  const options=EXTERNAL_IDX[key]?.meetingOptions?.[component]?.options;
  if(!options||!(value===''||Number.isInteger(Number(value))&&options[Number(value)]))return;
  const d=degreeState();d.meetingChoices=d.meetingChoices||{};d.meetingChoices[key]=d.meetingChoices[key]||{};
  if(value==='')delete d.meetingChoices[key][component];else d.meetingChoices[key][component]=Number(value);
  persistYear();pushIf();
}
window.externalScheduleControls=function(c){
  const choices=degreeState().meetingChoices?.[c.key]||{};
  return (c.meetingOptions||[]).map((component,i)=>component.options.length<2?'':
    `<label class="year-field external-meeting">${esc(component.type)} option for ${esc(c.id)}<select aria-label="${attr(component.type+' option for '+c.key)}" onchange="externalMeetingChoice('${attr(c.key)}',${i},this.value)"><option value="">Choose a meeting time</option>${component.options.map((o,j)=>`<option value="${j}" ${choices[i]===j?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`
  ).join('');
};
function openMitCourses(term='SPRING'){
  externalFilter.mit.term=term==='IAP'?'IAP':'SPRING';externalFilter.mit.limit=60;
  setTab('mit');const select=document.getElementById('ext-mit-term');if(select)select.value=externalFilter.mit.term;
  renderExternal('mit');
}
function externalViewPlan(kind){setTab(kind==='mit'&&externalFilter.mit.term==='IAP'?'iap':'spring');}
function externalMatches(kind){
  const f=externalFilter[kind],q=f.q.trim().toLowerCase();
  return EXTERNAL[kind].filter(c=>c.graduate===true&&(!f.term||c.term===f.term)&&
    (!q||(c.id+' '+c.title+' '+(c.fac||'')+' '+(c.department||'')).toLowerCase().includes(q))&&
    (!f.school||c.school===f.school)&&(!f.department||c.department===f.department||c.alsoListedIn?.includes(f.department))&&
    (kind!=='mit'||f.irregular||!(c.irregular||c.notOfferedRegularly)));
}
const EXTERNAL={harvard:(window.HARVARD_SPRING_COURSES||[]).map(harvardCalendarCourse),mit:[...(window.MIT_SPRING_COURSES||[]),...(window.MIT_IAP_COURSES||[])]};
const EXTERNAL_IDX=Object.fromEntries([...(window.MIT_ARCHIVED_COURSES||[]),...(window.HARVARD_ARCHIVED_COURSES||[]),...EXTERNAL.harvard,...EXTERNAL.mit].map(c=>[c.key,c]));
window.CROSSLIST_GROUPS={};
for(const c of EXTERNAL.mit){if(c.creditGroup)for(const id of [c.id,...(c.aliases||c.equivalentIds||[])])window.CROSSLIST_GROUPS[id]=c.creditGroup;}
const baseYearLookup=window.yearLookup;
window.yearLookup=k=>externalWithMeetings(EXTERNAL_IDX[k])||baseYearLookup(k);
const externalFilter={harvard:{q:'',school:'',limit:60},mit:{q:'',term:'SPRING',department:'',irregular:false,limit:60}};
function externalSelected(key){
  const c=EXTERNAL_IDX[key];if(!c||c.archived)return;
  state.plan=state.plan.filter(k=>{const old=byKey(k);return !(old?.term===c.term&&old.id===c.id&&k!==key);});
  add(key);
}
function initCrossreg(){
  document.getElementById('tab-harvard').textContent='HKS & HBS · Spring';
  document.getElementById('tab-mit').textContent='MIT · IAP & Spring';
  for(const kind of ['harvard','mit']){
    const mit=kind==='mit',courses=EXTERNAL[kind],depts=[...new Set(courses.flatMap(c=>[c.department,...(c.alsoListedIn||[])]).filter(Boolean))].sort();
    document.getElementById('view-'+kind).classList.add('year-section');
    document.getElementById('view-'+kind).innerHTML=`<div class="panel year-panel"><div class="ph"><div><div class="year-kicker">${mit?'IAP & Spring 2027 · across MIT':'Spring 2027 · cross-registration'}</div><h1>${mit?'MIT graduate courses':'HKS & HBS Spring courses'}</h1></div><button class="btn" id="ext-${kind}-plan" onclick="externalViewPlan('${kind}')">View my Spring plan</button></div><p class="year-muted">${mit?'Graduate courses across MIT departments and programs outside Sloan. Select IAP or Spring, then add courses and choose any meeting options to build your calendar.':'Graduate Spring courses at Harvard Kennedy School and Harvard Business School listed as available for cross-registration. School approval, course applications and any lotteries still apply.'}</p><div class="year-note">${mit?'Only G (graduate) subjects are included. Check prerequisites and department restrictions. Irregular offerings are hidden by default. Arranged-unit courses need your approved unit value in My degree.':'Harvard credits are converted to MIT units using the Registrar’s table. HBS: 3 credits = 12 MIT units; HKS: 4 credits = 12 MIT units. Confirm your approved registration and timetable before counting a course as completed.'}</div><div class="spring-filters"><label class="year-field search">Search ${mit?'MIT graduate':'HKS and HBS Spring'} courses<input type="search" id="ext-${kind}-q" placeholder="Course, topic or faculty" oninput="externalFilter.${kind}.q=this.value;externalFilter.${kind}.limit=60;renderExternal('${kind}')"></label>${mit?`<label class="year-field">Term<select id="ext-mit-term" onchange="externalFilter.mit.term=this.value;externalFilter.mit.limit=60;renderExternal('mit')"><option value="SPRING">Spring 2027</option><option value="IAP">IAP 2027</option></select></label><label class="year-field">Department<select onchange="externalFilter.mit.department=this.value;externalFilter.mit.limit=60;renderExternal('mit')"><option value="">All departments</option>${depts.map(d=>`<option value="${attr(d)}">${esc(d)}</option>`).join('')}</select></label>`:`<label class="year-field">School<select onchange="externalFilter.harvard.school=this.value;externalFilter.harvard.limit=60;renderExternal('harvard')"><option value="">HKS and HBS</option><option value="HKS">Harvard Kennedy School</option><option value="HBS">Harvard Business School</option></select></label>`}</div>${mit?'<label class="year-check"><input type="checkbox" onchange="externalFilter.mit.irregular=this.checked;externalFilter.mit.limit=60;renderExternal(\'mit\')">Include irregular offerings (consult the department)</label>':''}<div class="ph"><h2>${mit?'MIT graduate catalog':'Harvard Spring catalog'}</h2><span class="count" id="ext-${kind}-count"></span></div><div id="ext-${kind}-list"></div><div id="ext-${kind}-more" class="year-actions"></div><p class="year-source">${mit?'<a href="https://student.mit.edu/catalog/index.cgi" target="_blank" rel="noopener">MIT IAP/Spring 2027 Subject Listing &amp; Schedule</a>':'<a href="https://coursecatalog.mba.hbs.edu/?srcdb=792154&eligible_xreg=Y" target="_blank" rel="noopener">HBS course catalog</a> · <a href="https://my.harvard.edu/school/hks" target="_blank" rel="noopener">HKS course catalog</a> · <a href="https://registrar.mit.edu/registration-academics/registration-information/cross-registration/harvard/converting-harvard" target="_blank" rel="noopener">MIT credit conversions</a>'} · Checked Dec 1, 2026.</p></div>`;
  }
}
function renderExternal(kind){
  const el=document.getElementById('ext-'+kind+'-list');if(!el)return;
  const f=externalFilter[kind],q=f.q.trim().toLowerCase();
  const courses=externalMatches(kind);
  document.getElementById('ext-'+kind+'-plan').textContent='View my '+(f.term==='IAP'?'IAP':'Spring')+' plan';
  document.getElementById('ext-'+kind+'-count').textContent=courses.length+(kind==='harvard'?' sections':courses.length===1?' course':' courses');
  el.innerHTML=courses.slice(0,f.limit).map(source=>{
    const c=externalWithMeetings(source);
    const added=state.plan.includes(c.key),irregular=c.irregular||c.notOfferedRegularly;
    return `<article class="spring-course"><div class="spring-top"><div><span class="code">${esc(c.id)}${c.sec?' · '+esc(c.sec):''}</span> <span class="year-pill">${esc(c.school||c.department||'MIT')}</span> ${irregular?'<span class="year-pill amber">Consult department</span>':''}</div><button class="btn ${added?'':'year-primary'}" aria-label="${added?'Remove':'Add'} ${attr(c.key)}" onclick="${added?'remove':'externalSelected'}('${attr(c.key)}')">${added?'Added ✓':'Add'}</button></div><h3>${esc(c.title)}</h3><div class="meta"><span class="year-pill green">${c.units==null?'Units arranged':c.units+' MIT units'}</span><span class="year-pill">G · Graduate</span><span class="year-pill">${c.term==='IAP'?'IAP 2027':'Spring 2027'}</span>${c.nativeCredits!=null?`<span class="year-pill">${c.nativeCredits} Harvard credits</span>`:''}${c.period?`<span class="year-pill">${esc(c.period)}</span>`:''}</div><div class="fac">${esc(c.fac||'Faculty to be confirmed')}</div><div class="source-schedule">${esc(c.sched||'Meeting times to be confirmed')}</div>${c.calendarNote?`<p class="year-muted">${esc(c.calendarNote)}</p>`:''}${window.externalScheduleControls(c)}${c.prerequisites?`<p class="year-muted">Prerequisites: ${esc(c.prerequisites)}</p>`:''}${c.note?`<p class="year-muted">${esc(c.note)}</p>`:''}<div class="year-actions">${classmatesButton(c)}</div><a class="year-source" href="${attr(c.sourceUrl)}" target="_blank" rel="noopener">Official course details</a></article>`;
  }).join('')||'<div class="year-empty">No graduate courses match these filters for this term.</div>';
  document.getElementById('ext-'+kind+'-more').innerHTML=courses.length>f.limit?`<button class="btn" onclick="externalFilter.${kind}.limit+=60;renderExternal('${kind}')">Show more courses</button><span class="year-muted">Showing ${f.limit} of ${courses.length}</span>`:'';
}
renderHarvard=function(){if(window.yearActiveTab==='harvard')renderExternal('harvard');};
buildMit=function(){};
renderMit=function(){if(window.yearActiveTab==='mit')renderExternal('mit');};
const baseRenderYear=window.renderYear;
window.renderYear=function(){baseRenderYear();if(['harvard','mit'].includes(window.yearActiveTab))renderExternal(window.yearActiveTab);};
