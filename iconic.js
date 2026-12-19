/* Curated discovery uses the same course keys and saved plan as the MIT browser. */
'use strict';
const iconicFilter={q:'',category:'',access:''};
const iconicVariants={};
function iconicCourse(p){
  // Reuse a saved cross-list, including the engineering version of 15.783.
  if(p.also){
    const saved=state.plan.map(byKey).find(c=>c?.term==='SPRING'&&!c.component&&[p.id,...p.also].includes(c.id));
    if(saved)return saved;
  }
  const selected=p.variants.find(v=>state.plan.includes(v.key));
  return byKey(iconicVariants[p.id]||selected?.key||p.key);
}
function iconicText(s){
  return s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
}
function iconicMatches(courses=window.ICONIC_COURSES){
  const q=iconicText(iconicFilter.q);
  return courses.filter(p=>{
    if(iconicFilter.category&&p.category!==iconicFilter.category)return false;
    if(iconicFilter.access&&p.access!==iconicFilter.access)return false;
    const text=[p.id,p.title,p.former,p.category,p.department,p.faculty,p.details,p.fit,p.time,...(p.also||[]),...(p.keywords||[]),...(p.variants||[]).map(v=>v.id)];
    return !q||iconicText(text.join(' ')).includes(q);
  });
}
function iconicAdd(id){
  const p=window.ICONIC_COURSES.find(p=>p.id===id);if(!p)return;
  const c=iconicCourse(p);if(!c||state.plan.includes(c.key))return;
  if(p.reviewCredit&&!Object.hasOwn(degreeState().graduate,c.key))degreeState().graduate[c.key]=false;
  // The three HST versions share lectures: select one workload/credit version.
  for(const v of p.variants)if(v.key!==c.key&&state.plan.includes(v.key))remove(v.key);
  if(SPRING_IDX[c.key])springSelect(c.key);
  else externalSelected(c.key);
}
function initIconic(){
 const categories=[...new Set([...window.ICONIC_COURSES,...window.ICONIC_SEMINARS].map(p=>p.category))];
 const access=[...new Set([...window.ICONIC_COURSES,...window.ICONIC_SEMINARS].map(p=>p.access))];
 document.getElementById('view-iconic').innerHTML=`<div class="panel year-panel iconic-panel"><div class="ph"><div><div class="year-kicker">Spring 2027 · MIT courses and seminars</div><h1>Cool &amp; Iconic</h1></div><button class="btn" onclick="setTab('spring')">View my Spring plan →</button></div><p class="iconic-intro">Explore ${window.ICONIC_COURSES.length} graduate electives plus ${window.ICONIC_SEMINARS.length} exploratory ESG seminars across design, music, food, science and more.</p><div class="year-note">Add a graduate course to plan your units and calendar. Registration is separate: prerequisites, seat limits, applications and instructor approval still apply. Confirm degree credit with your SFMBA advisor.</div><div class="spring-filters"><label class="year-field search">Search courses<input id="iconic-search" type="search" placeholder="Try Kitchen Chemistry, Human 2.0 or DJ" oninput="iconicFilter.q=this.value;renderIconic()"></label><label class="year-field">Category<select id="iconic-category" onchange="iconicFilter.category=this.value;renderIconic()"><option value="">All categories</option>${categories.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><label class="year-field">Registration / preparation<select id="iconic-access" onchange="iconicFilter.access=this.value;renderIconic()"><option value="">All options</option>${access.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label></div><div id="iconic-seminars-section"><div class="ph"><h2>Explore ESG seminars</h2><span id="iconic-seminar-count" class="count" aria-live="polite"></span></div><p class="year-note">These are undergraduate P/D/F seminars open to MIT students. Their listed units do not enter your SFMBA graduation total here. Check graduate enrollment and degree credit with ESG and your advisor.</p><div id="iconic-seminars" class="iconic-grid"></div></div><details id="iconic-pending" class="iconic-pending"><summary id="iconic-pending-label"></summary><div id="iconic-topics"></div></details><div class="ph"><h2>Graduate Spring electives</h2><span id="iconic-count" class="count" aria-live="polite"></span></div><div id="iconic-list" class="iconic-grid"></div><p class="year-source">Updated Dec 18, 2026. “Likely appeal” and SFMBA fit are editorial guidance, not student reviews.</p></div>`;
}
function renderIconicSeminars(){
 const profiles=iconicMatches(window.ICONIC_SEMINARS);
 const section=document.getElementById('iconic-seminars-section');
 section.hidden=!profiles.length;
 document.getElementById('iconic-seminar-count').textContent=profiles.length+(profiles.length===1?' seminar':' seminars');
 document.getElementById('iconic-seminars').innerHTML=profiles.map(p=>`<article class="spring-course iconic-card"><div class="spring-top"><span class="year-kicker">${esc(p.category)}</span><span class="year-pill">Undergraduate · P/D/F</span></div><div class="code">${esc(p.id)}</div><h3>${esc(p.title)}</h3><div class="meta"><span class="year-pill amber">${p.units==='To confirm'?'Units to confirm':esc(p.units)+' units'}</span><span class="year-pill">${esc(p.time)}</span></div><p>${esc(p.details)}</p><div class="fac">${esc(p.faculty)}</div><div class="year-note">${esc(p.registration)}</div><a href="${attr(p.url)}" target="_blank" rel="noopener">ESG subject offerings ↗</a></article>`).join('');
}
function renderIconicTopics(){
 const box=document.getElementById('iconic-pending');
 const topics=iconicMatches(window.ICONIC_PENDING);
 box.hidden=!topics.length;
 if(!topics.length)return;
 if(iconicFilter.q.trim())box.open=true;
 else if(box.dataset.searched)box.open=false;
 box.dataset.searched=iconicFilter.q.trim();
 document.getElementById('iconic-pending-label').textContent=topics.length+(topics.length===1?' topic':' topics')+' awaiting Spring confirmation';
 document.getElementById('iconic-topics').innerHTML='<p>MIT reuses special subject numbers. These topics are for reference only and cannot be added to a plan.</p>'+
   topics.map(p=>`<article><a href="${attr(p.url)}" target="_blank" rel="noopener">${esc(p.title)} ↗</a><p>${esc(p.history)}</p></article>`).join('');
}
function renderIconic(){
 const el=document.getElementById('iconic-list');if(!el)return;
 const opened=new Set([...el.querySelectorAll('details[open]')].map(x=>x.dataset.course));
 renderIconicSeminars();
 renderIconicTopics();
 const profiles=iconicMatches();document.getElementById('iconic-count').textContent=profiles.length+(profiles.length===1?' course profile':' course profiles');
 el.innerHTML=profiles.map(p=>{
  const c=iconicCourse(p),added=state.plan.includes(c.key);
  const field=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
  return `<article class="spring-course iconic-card"><div class="spring-top"><span class="year-kicker">${esc(p.category)}</span><span class="year-pill">${esc(p.access)}</span></div><div class="code">${esc(p.variants.length?'HST.936 / .937 / .938':[p.id,...(p.also||[])].join(' / '))}</div><h3>${esc(p.title)}</h3>${p.former?`<div class="year-muted">Formerly ${esc(p.former)}</div>`:''}${p.reviewCredit?`<div class="year-note">Confirm P/D/F credit with SFMBA. ${added&&degreeState().graduate[c.key]===false?'Excluded from unit totals until you check “Approved graduate credit” in My degree.':'Review your credit setting in My degree.'}</div>`:''}<div class="meta"><span class="year-pill green">${esc(p.levelUnits)}</span><span class="year-pill">${esc(p.department)}</span></div><p>${esc(p.details)}</p><div class="fac">${esc(p.faculty)}</div><details data-course="${attr(p.id)}" ${opened.has(p.id)?'open':''}><summary>Course details &amp; how to register</summary><dl>${field('Prerequisites / registration',p.prereqs)}${field('Application / how to register',p.registration)}${field('Likely appeal · editorial',p.appeal)}${field('Signature projects / examples',p.projects)}${field('SFMBA fit / notes',p.fit)}</dl><div class="iconic-sources">${p.urls.map((u,i)=>`<a href="${attr(u)}" target="_blank" rel="noopener">${i?esc(p.linkLabel||'Course / department site'):'Official MIT listing'} ↗</a>`).join('')}</div></details>${p.variants.length?`<label class="year-field">Choose one credit version<select aria-label="Global health credit version" onchange="iconicVariants['${p.id}']=this.value;renderIconic()">${p.variants.map(v=>`<option value="${attr(v.key)}" ${v.key===c.key?'selected':''}>${esc(v.id)} · ${v.units} units</option>`).join('')}</select></label>`:''}<div class="source-schedule">${esc(c.sched||'Meeting times to be confirmed')}</div>${window.externalScheduleControls(c)}<div class="year-actions iconic-actions"><button class="btn ${added?'':'year-primary'}" aria-label="${added?'Remove':'Add'} ${attr(p.id)} ${added?'from':'to'} Spring plan" onclick="${added?`remove('${attr(c.key)}')`:`iconicAdd('${attr(p.id)}')`}">${added?'Added ✓ · Remove':'Add to Spring plan'}</button>${classmatesButton(c)}</div></article>`;
 }).join('')||'<div class="year-empty">No confirmed Spring electives match these filters.</div>';
}
const iconicBaseRenderYear=window.renderYear;
window.renderYear=function(){iconicBaseRenderYear();if(window.yearActiveTab==='iconic')renderIconic();};
