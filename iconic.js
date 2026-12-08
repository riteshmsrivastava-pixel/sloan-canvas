/* Curated discovery uses the same course keys and saved plan as the MIT browser. */
'use strict';
const iconicFilter={q:'',category:'',access:''};
const iconicVariants={};
function iconicCourse(p){
  const selected=p.variants.find(v=>state.plan.includes(v.key));
  return byKey(iconicVariants[p.id]||selected?.key||p.key);
}
function iconicMatches(){
  const q=iconicFilter.q.trim().toLowerCase();
  return window.ICONIC_COURSES.filter(p=>(!iconicFilter.category||p.category===iconicFilter.category)&&(!iconicFilter.access||p.access===iconicFilter.access)&&(!q||[p.id,p.title,p.category,p.department,p.faculty,p.details,p.fit].join(' ').toLowerCase().includes(q)));
}
function iconicAdd(id){
  const p=window.ICONIC_COURSES.find(p=>p.id===id);if(!p)return;
  const c=iconicCourse(p);if(!c)return;
  // The three HST versions share lectures: select one workload/credit version.
  for(const v of p.variants)if(v.key!==c.key&&state.plan.includes(v.key))remove(v.key);
  externalSelected(c.key);
}
function initIconic(){
 const categories=[...new Set(window.ICONIC_COURSES.map(p=>p.category))];
 const access=[...new Set(window.ICONIC_COURSES.map(p=>p.access))];
 document.getElementById('view-iconic').innerHTML=`<div class="panel year-panel iconic-panel"><div class="ph"><div><div class="year-kicker">Spring 2027 · graduate electives across MIT</div><h1>Cool &amp; Iconic</h1></div><button class="btn" onclick="setTab('spring')">View my Spring plan →</button></div><p class="iconic-intro">Explore 40 course profiles across music, media, anthropology, design, the Media Lab, space and more.</p><div class="year-note">Add a course to plan your units and calendar. Registration is separate: prerequisites, seat limits, applications and instructor approval still apply. Confirm degree credit with your SFMBA advisor.</div><div class="spring-filters"><label class="year-field search">Search courses<input id="iconic-search" type="search" placeholder="Try DJ, AI, photography or space" oninput="iconicFilter.q=this.value;renderIconic()"></label><label class="year-field">Category<select id="iconic-category" onchange="iconicFilter.category=this.value;renderIconic()"><option value="">All categories</option>${categories.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><label class="year-field">Registration / preparation<select id="iconic-access" onchange="iconicFilter.access=this.value;renderIconic()"><option value="">All options</option>${access.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label></div><div class="ph"><h2>Find your next elective</h2><span id="iconic-count" class="count" aria-live="polite"></span></div><div id="iconic-list" class="iconic-grid"></div><p class="year-source">Official course sources checked Dec 8, 2026. “Likely appeal” and SFMBA fit are editorial guidance, not student reviews. Coffee 3.000 is undergraduate; no graduate-credit Spring wine course was verified.</p></div>`;
}
function renderIconic(){
 const el=document.getElementById('iconic-list');if(!el)return;
 const opened=new Set([...el.querySelectorAll('details[open]')].map(x=>x.dataset.course));
 const profiles=iconicMatches();document.getElementById('iconic-count').textContent=profiles.length+(profiles.length===1?' course profile':' course profiles');
 el.innerHTML=profiles.map(p=>{
  const c=iconicCourse(p),added=state.plan.includes(c.key);
  const field=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
  return `<article class="spring-course iconic-card"><div class="spring-top"><span class="year-kicker">${esc(p.category)}</span><span class="year-pill">${esc(p.access)}</span></div><div class="code">${esc(p.variants.length?'HST.936 / .937 / .938':p.id)}</div><h3>${esc(p.title)}</h3><div class="meta"><span class="year-pill green">${esc(p.levelUnits)}</span><span class="year-pill">${esc(p.department)}</span></div><p>${esc(p.details)}</p><div class="fac">${esc(p.faculty)}</div><details data-course="${attr(p.id)}" ${opened.has(p.id)?'open':''}><summary>Course details &amp; how to register</summary><dl>${field('Prerequisites / registration',p.prereqs)}${field('Application / how to register',p.registration)}${field('Likely appeal · editorial',p.appeal)}${field('Signature projects / examples',p.projects)}${field('SFMBA fit / notes',p.fit)}</dl><div class="iconic-sources">${p.urls.map((u,i)=>`<a href="${attr(u)}" target="_blank" rel="noopener">${i?'Course / department site':'Official MIT listing'} ↗</a>`).join('')}</div></details>${p.variants.length?`<label class="year-field">Choose one credit version<select aria-label="Global health credit version" onchange="iconicVariants['${p.id}']=this.value;renderIconic()">${p.variants.map(v=>`<option value="${attr(v.key)}" ${v.key===c.key?'selected':''}>${esc(v.id)} · ${v.units} units</option>`).join('')}</select></label>`:''}<div class="source-schedule">${esc(c.sched||'Meeting times to be confirmed')}</div>${window.externalScheduleControls(c)}<div class="year-actions iconic-actions"><button class="btn ${added?'':'year-primary'}" aria-label="${added?'Remove':'Add'} ${attr(p.id)} ${added?'from':'to'} Spring plan" onclick="${added?`remove('${attr(c.key)}')`:`iconicAdd('${attr(p.id)}')`}">${added?'Added ✓ · Remove':'Add to Spring plan'}</button>${classmatesButton(c)}</div></article>`;
 }).join('')||'<div class="year-empty">No courses match. Try another topic or category.</div>';
}
const iconicBaseRenderYear=window.renderYear;
window.renderYear=function(){iconicBaseRenderYear();if(window.yearActiveTab==='iconic')renderIconic();};
