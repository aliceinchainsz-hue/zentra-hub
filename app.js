
'use strict';
const $=s=>document.querySelector(s);
const paths={
 chat:'<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3.5 2v-6.8A7.5 7.5 0 0 1 10 4h2.5a7.5 7.5 0 0 1 7.5 7.5Z"/><path d="M8 11.5h7"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 folder:'<path d="M3 7V6a2 2 0 0 1 2-2h5l2.4 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18"/>',
 note:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 8h16M8 12h8m-8 4h5"/>',
 app:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
 design:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4.2 9 5 9-5M3 16.5l9 5 9-5"/>',
 web:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 profiles:'<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20v-1.5a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5V20m0-15.5a3.6 3.6 0 0 1 0 7M18 14q4 1 3.5 6"/>',
 cloud:'<path d="M6.5 18.5a5 5 0 0 1-.4-10 6.5 6.5 0 0 1 12.4 1.6 4.25 4.25 0 0 1-1 8.4Z"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 arrow:'<path d="m9 6 6 6-6 6"/>',
 back:'<path d="m10 5-7 7 7 7m-7-7h18"/>',
 clock:'<path d="M3 11a9 9 0 1 1 2 7m-2-7v-6m0 6h5m4-4v5l3 2"/>',
 save:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
 local:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4m-3-11 2 2 4-4"/>',
 keys:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1m3.8 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.8 0h.1m3.9 0h.1m3.9 0h.1M8 15h8"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 verified:'<path d="m3 12 4 4 8-9m-4 8 2 2 8-10"/>',
 edit:'<path d="m4 16 12-12a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1 1-5Zm10-10 4 4"/>',
 x:'<path d="m6 6 12 12M18 6 6 18"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
 sort:'<path d="M3 6h18M3 12h12M3 18h6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 list:'<path d="m3 6 1.5 1.5L7 4.5M11 6h10M3 12l1.5 1.5 2.5-3M11 12h10m-18 6 1.5 1.5 2.5-3M11 18h10"/>',
 active:'<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 6a6 6 0 0 1 0 12Z"/>',
 waiting:'<circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/>',
 blocked:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
 flag:'<path d="M5 21V4c5-3 9 3 15 0v10c-6 3-10-3-15 0"/>',
 calendar:'<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/>',
 step:'<path d="M4 5v6q0 3 3 3h13m-5-5 5 5-5 5"/>',
 time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon=(key,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">${paths[key]||paths.folder}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states={active:(hubText("Aktif","Active")),waiting:(hubText("Bekleyen","Waiting")),blocked:(hubText("Engellenen","Blocked")),done:(hubText("Tamamlanan","Completed"))};
const priorities={high:(hubText("Yüksek","High")),normal:'Normal',low:(hubText("Düşük","Low"))};
const pageNames={home:(hubText("Genel bakış","Overview")),projects:(hubText("Projeler","Projects")),notes:(hubText("Notlarım","My notes")),detail:(hubText("Proje","Project")),ledger:(hubText("Muhasebe","Accounting")),manager:(hubText("Yönetici","Manager"))};
const editor=$('#editor'), confirmBox=$('#confirm'), query=$('#query');
let previousPage='', page='home', filter='open', sort='priority', projectId='', taskId='', noteId='', noteScope='', data;
let pending=new Map(),serial=0,dirty=false,busy=false,toastTimer,lastTrigger,reading=false;
const native=window.chrome.webview;
native.addEventListener('message',e=>{
 const {id,result}=e.data, call=pending.get(id);
 if(!call)return;
 pending.delete(id);if(result && typeof result.error==="string" && !call.auth) result.error=presentBackendError(result.error);call(result);
});
function send(request){
 return new Promise(resolve=>{
  const id=++serial;
  resolve.auth=request.op.startsWith("auth");pending.set(id,resolve);
  native.postMessage({id,request});
  setTimeout(()=>{if(pending.delete(id))resolve({ok:false,error:(hubText("Yanıt gecikti. Yeniden denemeden önce kayıtları kontrol edin.","No response yet. Check your records before trying again."))})},20000);
 });
}
function markDirty(on){
 if(dirty!==on){dirty=on;native.postMessage({dirty});}
}
function toast(message){
 const t=$('#toast');clearTimeout(toastTimer);t.textContent=message;t.hidden=false;
 toastTimer=setTimeout(()=>t.hidden=true,3400);
}
const lookup=id=>data.projects.find(p=>p.id===id);
const projectName=id=>lookup(id)?.name||(hubText("Genel","General"));
const color=id=>['app','design','web','profiles','cloud'].includes(id)?id:'misc';
const pict=(id,size=19)=>`<span class="pict ${color(id)}">${lookup(id)?.icon?renderProjectIcon(lookup(id).icon,size):icon(color(id),size)}</span>`;
const norm=s=>String(s).toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i');
const matches=(...fields)=>norm(query.value).trim().split(/\s+/).every(x=>norm(fields.join(' ')).includes(x));
const stamp=x=>x?new Date(x).valueOf():0;
const recent=(a,b)=>stamp(b.date)-stamp(a.date);
const day=x=>x?new Date(x).toLocaleDateString(hubLocale,{day:'numeric',month:'long',year:'numeric'}):(hubText("Başlangıç kayıtları","Initial records"));
const time=x=>x?new Date(x).toLocaleTimeString(hubLocale,{hour:'2-digit',minute:'2-digit'}):'';
const dayTime=x=>x?`${day(x)}  ${time(x)}`:(hubText("Başlangıç kaydı","Initial record"));
const facts=(pid,tid)=>data.milestones.filter(m=>m.projectId===pid&&(!tid||m.taskId===tid)).sort(recent);
const byPriority=(a,b)=>Object.keys(priorities).indexOf(a.priority)-Object.keys(priorities).indexOf(b.priority);
function sorted(tasks){
 const compare=sort==='project'?(a,b)=>projectName(a.projectId).localeCompare(projectName(b.projectId),hubLocale):sort==='status'?(a,b)=>['blocked','active','waiting','done'].indexOf(a.status)-['blocked','active','waiting','done'].indexOf(b.status):byPriority;
 return [...tasks].sort((a,b)=>(a.status==='done')-(b.status==='done')||compare(a,b)||byPriority(a,b));
}
function empty(text,key='list',extra=''){return `<div class="empty">${icon(key,30)}<span>${esc(text)}</span>${extra}</div>`}
function flag(t){return `<span class="priority ${t.priority}">${icon('flag',14)}${priorities[t.priority]}</span>`}
function status(t){return `<span class="status ${t.status}">${icon(t.status==='done'?'check':t.status,15)}${states[t.status]}</span>`}


const selectionRoots=['#nav','#favorites','#filters'];
const sidebar=$('aside');
const filterRail=$('#filters');
const addLens=(owner,label)=>{
 const lens=document.createElement('span');
 lens.className='selectionLens';
 lens.dataset.lens=label;
 lens.setAttribute('aria-hidden','true');
 owner.prepend(lens);
 return lens;
};
const sidebarLens=addLens(sidebar,'sidebar');
const filterLens=addLens(filterRail,'filter');
let selectionFrame=0;
function moveLens(lens,owner,selection,clip){
 if(!selection||!owner.clientWidth){lens.classList.remove('visible');return}
 const rect=selection.getBoundingClientRect(),frame=owner.getBoundingClientRect();
 const bounds=clip?.getBoundingClientRect();
 if(bounds&&(rect.bottom<=bounds.top||rect.top>=bounds.bottom)){lens.classList.remove('visible');return}
 const top=bounds?Math.max(rect.top,bounds.top):rect.top;
 const bottom=bounds?Math.min(rect.bottom,bounds.bottom):rect.bottom;
 const geometry=[rect.left-frame.left+owner.scrollLeft-owner.clientLeft,top-frame.top+owner.scrollTop-owner.clientTop,rect.width,bottom-top];
 const [x,y,w,h]=geometry.map(n=>Math.round(n*100)/100);
 const target=[x,y,w,h].join('|');
 if(lens.dataset.target!==target){
  lens.style.width=w+'px';lens.style.height=h+'px';
  lens.style.translate=x+'px '+y+'px';
  lens.dataset.target=target;
 }
 lens.classList.add('visible');
}
function positionSelections(){
 selectionFrame=0;
 const selected=sidebar.querySelector('#nav [aria-current="page"],#favorites [aria-current="page"]');
 moveLens(sidebarLens,sidebar,selected,selected?.closest('#favorites'));
 moveLens(filterLens,filterRail,filterRail.querySelector('[aria-pressed="true"]'));
}
function queueSelections(){
 if(!selectionFrame)selectionFrame=requestAnimationFrame(positionSelections);
}
function renderSelection(rail,html){
 for(const child of Array.from(rail.children))if(child!==filterLens)child.remove();
 rail.insertAdjacentHTML('beforeend',html);
 queueSelections();
}
if(typeof ResizeObserver==='function'){
 const observer=new ResizeObserver(queueSelections);
 observer.observe(sidebar);
 selectionRoots.forEach(selector=>observer.observe($(selector)));
}
$('#favorites').addEventListener('scroll',queueSelections,{passive:true});
window.addEventListener('resize',queueSelections);

let previousDetail='',previousNote='';
function restoreControl(previous,root){
 if(!previous)return;
 const target=Array.from(root.querySelectorAll('[data-do],select')).find(el=>(
  previous.id ? el.id===previous.id : !!previous.dataset.do&&el.dataset.do===previous.dataset.do&&el.dataset.id===previous.dataset.id
 ));
 target?.focus({preventScroll:true});
}

function renderSide(){
 renderSelection($('#nav'),['home','projects','notes'].map((id,i)=>`<button title="${i===0?(hubText("Pano","Dashboard")):pageNames[id]}" aria-label="${i===0?(hubText("Pano","Dashboard")):pageNames[id]}" data-do="${id}" ${page===id?'aria-current="page"':''}>${icon(['grid','folder','note'][i],20)}<span>${i===0?(hubText("Pano","Dashboard")):pageNames[id]}</span></button>`).join(''));
 renderSelection($('#favorites'),data.projects.map(p=>`<button data-do="project" data-id="${esc(p.id)}" title="${esc(p.name)}" ${page==='detail'&&p.id===projectId?'aria-current="page"':''}>${pict(p.id,17)}<span class="clip">${esc(p.name)}</span></button>`).join(''));
}
function renderHead(){
 const p=page==='detail';
 $('#eyebrow').innerHTML=p?`<button class="back" data-do="back">${icon('back',16)}${returnPage==='projects'?(hubText("Projeler","Projects")):(hubText("Panoya dön","Back to dashboard"))}</button>`:`${icon('calendar',15)}${new Date().toLocaleDateString(hubLocale,{day:'numeric',month:'long',weekday:'long',year:'numeric'})}`;
 const title=$('#title');title.textContent=p?projectName(projectId):pageNames[page]; title.title=title.textContent;
 const main=$('#primary');
 main.dataset.do=page==='ledger'?'ledgerAdd':page==='notes'?'addNote':page==='projects'?'addProject':'addTask';
 main.innerHTML=icon('plus',19)+(page==='ledger'?(hubText("Plan ekle","Add plan")):page==='notes'?(hubText("Not ekle","Add note")):page==='projects'?(hubText("Proje ekle","Add project")):(hubText("Görev ekle","Add task")));
 main.title=page==='ledger'?(hubText("Plan ekle","Add plan")):page==='notes'?'Ctrl + Shift + N':page==='projects'?(hubText("Proje ekle","Add project")):'Ctrl + N';
 query.placeholder=page==='manager'?(hubText("Görev ara","Search tasks")):page==='ledger'?(hubText("Defterde ara","Search ledger")):page==='notes'?(hubText("Notlarda ara","Search notes")):page==='projects'?(hubText("Proje ara","Search projects")):p?(hubText("Görev ara","Search tasks")):(hubText("Panoda ara","Search dashboard"));
 $('#filters').hidden=page!=='home';
}
const count=(status,tasks=data.tasks)=>tasks.filter(t=>status==='open'?t.status!=='done':t.status===status).length;
function renderFilters(){
 renderSelection($('#filters'),['open',...Object.keys(states)].map(s=>`<button class="filter ${s}" data-do="filter" data-id="${s}" aria-pressed="${s===filter}">${s==='open'?(hubText("Açık işler","Open work")):icon(s==='done'?'check':s,16)+states[s]}<b>${count(s)}</b></button>`).join(''));
}
function taskMatches(t){return matches(projectName(t.projectId),t.title,t.next,t.blocker,priorities[t.priority],states[t.status],...facts(t.projectId,t.id).map(m=>m.title+' '+m.evidence))}
function taskRow(t,compact=false){
 const latest=facts(t.projectId,t.id)[0], next=t.status==='blocked'&&t.blocker?t.blocker:t.next;
 return `<button class="task${compact?' slim':''}" data-do="task" data-id="${esc(t.id)}">
 ${pict(t.projectId,23)}
 <span class="taskData">
 <span class="meta"><span class="projectLabel clip">${esc(projectName(t.projectId))}</span>${flag(t)}${status(t)}</span>
 <strong class="taskTitle">${esc(t.title)}</strong>
 ${next&&t.status!=='done'?`<span class="nextLine">${icon(t.status==='blocked'?'blocked':'step',16)}<span>${esc(next)}</span></span>`:''}
 ${latest?`<span class="factLine" title="${hubText("Son doğrulanmış gelişme","Latest verified update")} • ${esc(latest.evidence)}">${icon('check',15)}<span>${esc(latest.title)}</span></span>`:''}
 </span><span class="chevron">${icon('arrow',17)}</span></button>`;
}
function timeline(items,history=false){
 let group='';
 return items.map(m=>{
  const date=day(m.date);
  const heading=date!==group?`<div class="day">${esc(date)}</div>`:'';
  group=date;
  return heading+`<${history?'div':'button'} class="event ${m.manual?'manual':''}" ${history?'':`data-do="event" data-id="${esc(m.id)}"`}>
  <span class="bullet ${m.manual?'misc':color(m.projectId)}">${history?icon(m.manual?'edit':'check',15):icon(color(m.projectId),16)}</span>
  <span class="eventBody">
  <span class="eventMeta"><b class="clip">${history?(m.manual?(hubText("Görev değişikliği","Task change")):(hubText("Doğrulanmış kayıt","Verified record"))):esc(projectName(m.projectId))}</b><time>${time(m.date)}</time></span>
  <span class="eventTitle">${esc(m.title)}</span>
  ${history&&!m.manual?`<span class="evidence">${esc(m.evidence)}</span>`:''}</span></${history?'div':'button'}>`;
 }).join('');
}
function dashboard(){
 const tasks=sorted(data.tasks.filter(t=>(filter==='open'?t.status!=='done':t.status===filter)&&taskMatches(t)));
 const events=[...data.milestones].filter(m=>matches(m.title,m.evidence,projectName(m.projectId))).sort(recent);
 return `<div class="split">
 <section class="glass pane queue"><div class="paneHead"><h2>${icon('list',21)}${hubText("Görevler","Tasks")}</h2>
 <label class="sort">${icon('sort',16)}${{priority:(hubText("Öncelik","Priority")),project:(hubText("Proje","Project")),status:(hubText("Durum","Status"))}[sort]}${icon('down',14)}<select id="sort" aria-label="${hubText("Görevleri sırala","Sort tasks")}">${options({priority:(hubText("Öncelik","Priority")),project:(hubText("Proje","Project")),status:(hubText("Durum","Status"))},sort)}</select></label>
 <button class="link" data-do="manager">${hubText("Yönetici","Manager")}</button></div><div class="scroller" id="tasks">${tasks.map(t=>taskRow(t)).join('')||empty(query.value?(hubText("Aramanızla eşleşen görev yok.","No tasks match your search.")):filter==='blocked'?(hubText("Engeli olan görev yok.","No blocked tasks.")):(hubText("Bu görünümde görev yok.","No tasks in this view.")),'list',`<button class="link" data-do="reset">${hubText("Açık işleri göster","Show open work")}</button>`)}</div></section>
 <section class="glass pane feed"><div class="paneHead"><h2>${icon('clock',20)}${hubText("Son gelişmeler","Latest updates")}</h2></div>
 <div class="scroller stream" id="feed">${timeline(events)||empty((hubText("Eşleşen gelişme yok.","No matching updates.")),'clock')}</div></section>
 </div>`;
}

function projects(){
 const items=data.projects.filter(p=>matches(p.name,...data.tasks.filter(t=>t.projectId===p.id).map(t=>t.title)));
 return `<section class="glass pane"><div class="paneHead"><h2>${icon('folder',21)}${hubText("Proje listesi","Project list")}</h2><span>${items.length} proje</span></div>
 <div class="scroller directory" id="directory">${items.map(p=>{
  const tasks=data.tasks.filter(t=>t.projectId===p.id),f=facts(p.id)[0];
  return `<button class="projectRow" data-do="project" data-id="${esc(p.id)}">${pict(p.id,22)}<span class="grow"><strong>${esc(p.name)}</strong>
   <span class="projectSub">${esc(f?.title||(hubText("Henüz doğrulanmış kayıt yok.","No verified records yet.")))}</span></span>
   <span class="summary">${count('open',tasks)} ${hubText("açık görev","open")}<br>${count('done',tasks)} ${hubText("tamamlandı","completed")}</span>${icon('arrow',17)}</button>`;
 }).join('')||empty((hubText("Eşleşen proje yok.","No matching projects.")),'folder')}</div></section>`;
}
function detail(){
 const tasks=sorted(data.tasks.filter(t=>t.projectId===projectId));
 const active=tasks.find(t=>t.id===taskId)||tasks[0];
 taskId=active?.id||'';
 const notes=data.notes.filter(n=>n.projectId===projectId);
 const logs=[...facts(projectId),...data.history.filter(x=>tasks.some(t=>t.id===x.taskId)).map(x=>({...x,manual:true}))].sort(recent);
 const saved=active&&facts(projectId,active.id)[0];
 const matching=tasks.filter(taskMatches);
 return `<div class="split detail"><div class="scroller detailScroll" id="overview"><section class="glass info"><div class="paneHead"><h2>${pict(projectId,19)}${hubText("Proje","Project")}</h2><button class="link" type="button" data-do="editProject" data-id="${esc(projectId)}">${icon('edit',16)}${hubText("Projeyi düzenle","Edit project")}</button></div></section>
 <section class="glass info">
 <div class="paneHead"><h2>${pict(projectId,19)}${hubText("Seçili görev","Selected task")}</h2>${active?`<button class="link" data-do="editTask" data-id="${esc(taskId)}">${icon('edit',16)}${hubText("Düzenle","Edit")}</button>`:''}</div>
 ${!active?empty((hubText("Bu projede henüz görev yok.","This project has no tasks yet.")),'list',("<button class=\"link\" data-do=\"addTask\">"+hubText("Görev ekle","Add task")+"</button>")):`<div class="infoContent">
 <div class="tags">${status(active)}${flag(active)}</div><h2>${esc(active.title)}</h2>
 <div class="infoBlock"><h3>${icon('step',16)}${hubText("Sonraki adım","Next step")}</h3><p>${esc(active.status==='done'&&!active.next?(hubText("Görev tamamlandı.","Task completed.")):active.next||(hubText("Adım belirtilmedi.","No next step specified.")))}</p></div>
 <div class="infoBlock"><h3>${icon('blocked',16)}${hubText("Engeller","Blockers")}</h3><p>${esc(active.blocker||(hubText("Kayıtlı engel yok.","No blockers recorded.")))}</p></div>
 <div class="infoBlock"><h3>${icon('check',16)}${hubText("Son doğrulanmış gelişme","Latest verified update")}</h3>${saved?`<p>${esc(saved.title)}</p><small>${esc(saved.evidence)}</small>`:("<p>"+hubText("Henüz doğrulanmış kayıt yok.","No verified records yet.")+"</p>")}</div>
 </div>`}</section>${active?managerDetail(active):''}
 <section class="glass info"><div class="paneHead"><h2>${icon('list',19)}${hubText("Proje görevleri","Project tasks")}</h2><span>${matching.length} ${hubText("görev","in total")}</span></div>
 ${matching.map(t=>`<button data-do="selectTask" data-id="${esc(t.id)}" class="mini ${t.id===taskId?'chosen':''}"><b>${esc(t.title)}</b>${status(t)}${icon('arrow',15)}</button>`).join('')||`<p class="hint">${tasks.length?(hubText("Eşleşen görev yok.","No matching tasks.")):(hubText("Henüz görev yok.","No tasks yet."))}</p>`}</section>
 <section class="glass info"><div class="paneHead"><h2>${icon('note',19)}${hubText("Proje notlarım","My project notes")}</h2><button class="link" data-do="addNote">${icon('plus',16)}${hubText("Not ekle","Add note")}</button></div>
 ${notes.map(n=>`<button class="mini" data-do="showNote" data-id="${esc(n.id)}"><b>${esc(n.title)}</b>${icon('arrow',15)}</button>`).join('')||("<p class=\"hint\">"+hubText("Bu projeye henüz kişisel not eklemediniz.","You haven’t added a personal note to this project yet.")+"</p>")}</section>
 </div>
 <section class="glass pane feed"><div class="paneHead"><h2>${icon('clock',20)}${hubText("Proje geçmişi","Project history")}</h2><button aria-label="${hubText("Proje notlarını aç","Open project notes")}" title="${hubText("Proje notlarını aç","Open project notes")}" class="bare" data-do="projectNotes">${icon('note',18)}</button></div><div id="history" class="scroller stream">${timeline(logs,true)||empty((hubText("Henüz gelişme yok.","No updates yet.")),'clock')}</div></section></div>`;
}
function notes(){
 const list=data.notes.filter(n=>(!noteScope||noteScope===n.projectId)&&matches(n.title,n.body,projectName(n.projectId))).sort((a,b)=>stamp(b.updated)-stamp(a.updated));
 const n=list.find(n=>n.id===noteId)||list[0]; noteId=n?.id||'';
 return `<div class="split notebook">
 <section class="glass pane">
 <div class="paneHead"><select id="scope" aria-label="${hubText("Notları projeye göre süz","Filter notes by project")}">${projectOptions(noteScope,(hubText("Tüm projeler","All projects")))}</select></div>
 <div class="scroller" id="noteList">${list.map(a=>`<button class="noteRow ${a===n?'chosen':''}" data-do="chooseNote" data-id="${esc(a.id)}"><span class="clip">${esc(projectName(a.projectId))}</span><b class="clip">${esc(a.title)}</b><small class="clip">${esc(a.body.slice(0,140))}</small><time>${dayTime(a.updated)}</time></button>`).join('')||empty(data.notes.length?(hubText("Bu görünümde not yok.","No notes in this view.")):(hubText("Henüz not yok.","No notes yet.")),'note')}</div>
 </section>
 <section class="glass pane paper">${n?`<div class="paneHead"><span class="clip">${esc(projectName(n.projectId))}</span>
 <button class="link" data-do="editNote" data-id="${esc(n.id)}">${icon('edit',16)}${hubText("Düzenle","Edit")}</button>
 <button class="bare danger" aria-label="${hubText("Notu sil","Delete note")}" title="${hubText("Notu sil","Delete note")}" data-do="deleteNote" data-id="${esc(n.id)}">${icon('trash',17)}</button></div>
 <article id="reading" class="scroller"><button class="link" data-do="taskFromNote" data-id="${esc(n.id)}">${hubText("Nottan görev oluştur","Create task from note")}</button><h2>${esc(n.title)}</h2><time>${dayTime(n.updated)}</time><p>${esc(n.body)}</p></article>`:empty((hubText("Kişisel notlarınız yalnızca bu bilgisayarda saklanır.","Your personal notes are stored only on this computer.")),'note',("<button class=\"blue\" data-do=\"addNote\">"+hubText("Not ekle","Add note")+"</button>"))}</section></div>`;
}
let returnPage='home',returnQuery='',returnScroll=0;
function renderBody(preserve=false){
 const root=$('#body'), focus=root.contains(document.activeElement)?document.activeElement:null;
 const positions=preserve?[...document.querySelectorAll('#body .scroller')].map(el=>[el.id,el.scrollTop]):[];
 const oldPage=previousPage;
 root.innerHTML=({home:dashboard,projects,detail,notes,ledger:ledgerPage,manager:managerSection})[page]();
 const detailKey=page==='detail'?projectId+'|'+taskId:'';
 const noteKey=page==='notes'?noteId:'';
 if(oldPage!==page){root.firstElementChild.classList.add('enter');previousPage=page}
 else if(detailKey&&detailKey!==previousDetail){
  (detailKey.split('|')[0]===previousDetail.split('|')[0]?root.querySelector('.infoContent'):root.firstElementChild)?.classList.add('contextArrival');
 }else if(noteKey&&noteKey!==previousNote){root.querySelector('#reading')?.classList.add('contextArrival')}
 previousDetail=detailKey;previousNote=noteKey;focusableScrollAreas(root);restoreControl(focus,root);
 positions.forEach(([id,v])=>{if(id&&document.getElementById(id))document.getElementById(id).scrollTop=v});
}
function render(preserve=false){
 const active=document.activeElement;
 renderSide();renderHead();renderFilters();renderBody(preserve);
 if(active&&!active.isConnected&&!$('#editor').open&&!$('#confirm').open)restoreControl(active,$('.shell'));
}
function go(to){
 page=to;query.value='';noteScope='';if(to==='home')filter='open';render();
}
function openProject(id,tid=''){
 if(page!=='detail'){
  returnPage=page==='projects'?'projects':'home';
  returnQuery=page===returnPage?query.value:'';
  returnScroll=($('#tasks')||$('#directory'))?.scrollTop||0;
 }
 projectId=id;taskId=tid;go('detail');
}
function options(obj,selected){
 return Object.entries(obj).map(([k,v])=>`<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(v)}</option>`).join('');
}
function projectOptions(pid,empty){
 return (empty?`<option value="">${esc(empty)}</option>`:'')+data.projects.map(p=>`<option value="${esc(p.id)}" ${p.id===pid?'selected':''}>${esc(p.name)}</option>`).join('');
}
function showDialog(title,body,action=(hubText("Kaydet","Save"))){
 lastTrigger=document.activeElement;
 editor.innerHTML=`<form id="entry"><div class="dialogHead"><h2>${esc(title)}</h2><button class="bare" type="button" aria-label="${hubText("Kapat","Close")}" data-do="close">${icon('x',20)}</button></div>
 <div class="fields">${body}</div><div class="formError" role="alert"></div>
 ${action?`<div class="dialogFoot"><button type="button" class="cancel" data-do="close">${hubText("Vazgeç","Cancel")}</button><button class="blue" type="submit">${esc(action)}</button></div>`:''}</form>`;
 editor.showModal();
 const input=editor.querySelector('[autofocus]');input?.focus();
}
function ask(title,explanation,verb,fn){
 confirmBox.innerHTML=`<h2>${esc(title)}</h2><p>${esc(explanation)}</p><div class="dialogFoot"><button class="cancel" data-do="cancelConfirm" autofocus>${hubText("Vazgeç","Cancel")}</button><button class="red" id="yes">${esc(verb)}</button></div>`;
 $('#yes').onclick=()=>{confirmBox.close();fn()};
 confirmBox.showModal();
}
function dismiss(){
 editor.close();markDirty(false);editor.innerHTML='';if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});
}
function closeEditor(){
 if(busy)return;
 if(dirty)ask((hubText("Kaydetmeden kapatılsın mı?","Close without saving?")),(hubText("Yaptığınız değişiklikler kaybolacak.","Your changes will be lost.")),(hubText("Kaydetmeden kapat","Close without saving")),dismiss);
 else dismiss();
}
editor.oncancel=e=>{e.preventDefault();closeEditor()};
editor.addEventListener('input',()=>markDirty(true));
async function save(request,done){
 if(busy)return;
 busy=true;
 const submit=editor.querySelector('[type=submit]');
 const submitLabel=submit?.textContent;
 if(submit){
  submit.disabled=true;editor.setAttribute('aria-busy','true');
  submit.innerHTML='<span class="saveOrb" aria-hidden="true"></span><span>Kaydediliyor…</span>';
 }
 let r=await send(request);
 busy=false;
 if(submit){submit.disabled=false;submit.textContent=submitLabel;editor.removeAttribute('aria-busy')}
 if(!r.ok){
  if(editor.open){$('.formError').textContent=r.error;submit?.focus({preventScroll:true})}
  else{showDialog((hubText("İşlem tamamlanamadı","Could not complete the action")),`<p>${esc(r.error)}</p>`,null)}
  return;
 }
 data=r.data;if(editor.open)dismiss();
 done(r);
}
function form(handler){
 $('#entry').onsubmit=e=>{e.preventDefault();if(busy||confirmBox.open)return;const values=Object.fromEntries(new FormData(e.target));handler(values)};
}
function taskForm(id,sourceNote){
 const t=data.tasks.find(x=>x.id===id);
 const pid=t?.projectId||sourceNote?.projectId||(page==='detail'?projectId:data.projects[0].id);
 showDialog(t?(hubText("Görevi düzenle","Edit task")):(hubText("Yeni görev","New task")),`
 <label>${hubText("Başlık","Title")}<input autofocus required name="title" maxlength="160" value="${esc(t?.title)}" placeholder="${hubText("Ne yapılacak?","What needs to be done?")}"></label>
 <label>${hubText("Proje","Project")}<select name="projectId" ${t?'disabled':''}>${projectOptions(pid)}</select></label>
 <div class="pair"><label>${hubText("Durum","Status")}<select name="status">${options(states,t?.status||'active')}</select></label>
 <label>${hubText("Öncelik","Priority")}<select name="priority">${options(priorities,t?.priority||'normal')}</select></label></div>
 <label>${hubText("Sonraki adım","Next step")}<textarea name="next" rows="2" maxlength="2000" placeholder="${hubText("İlk yapılacak iş","First action")}">${esc(t?.next)}</textarea></label>
 <label>${hubText("Engeller","Blockers")}<textarea name="blocker" rows="2" maxlength="2000" placeholder="${hubText("Varsa işi durduran neden","Blocker, if any")}">${esc(t?.blocker)}</textarea></label>`);
 form(vals=>save({op:'saveTask',task:{...t,...vals}},async r=>{
  if(sourceNote){const m=await send({op:'managerSave',taskId:r.taskId,version:'0',noteId:sourceNote.id});if(m.ok)managerData=m.data;else toast((hubText("Görev kaydedildi, not bağlantısı yazılamadı.","Task saved, but the note link could not be written.")));}
  query.value='';if(page==='detail'&&(projectId===vals.projectId||t)){
   taskId=r.taskId;render(true);
   const el=Array.from(document.querySelectorAll('[data-do="selectTask"]')).find(x=>x.dataset.id===r.taskId);
   el?.classList.add('savedTask');el?.focus({preventScroll:true});
  }else{
   page='home';filter=vals.status==='done'?'done':'open';render(true);
   const el=Array.from(document.querySelectorAll('.task')).find(x=>x.dataset.id===r.taskId);
   el?.classList.add('savedTask');el?.scrollIntoView({block:'nearest'});el?.focus({preventScroll:true});
  }
  toast(t?(hubText("Görev güncellendi.","Task updated.")):(hubText("Görev eklendi.","Task added.")));
 }));
}
function noteForm(id){
 const n=data.notes.find(x=>x.id===id);
 showDialog(n?(hubText("Notu düzenle","Edit note")):(hubText("Yeni not","New note")),`
 <label>${hubText("Başlık","Title")}<input autofocus required name="title" maxlength="160" value="${esc(n?.title)}" placeholder="${hubText("Not başlığı","Note title")}"></label>
 <label>${hubText("Proje","Project")}<select name="projectId">${projectOptions(n?n.projectId:page==='detail'?projectId:noteScope,(hubText("Genel","General")))}</select></label>
 <label>${hubText("Not","Note")}<textarea name="body" rows="10" maxlength="50000" placeholder="${hubText("Buraya yazın…","Write here…")}">${esc(n?.body)}</textarea></label>`);
 form(vals=>save({op:'saveNote',note:{...n,...vals}},r=>{
  noteId=r.noteId;
  if(page==='detail'&&projectId===vals.projectId){render(true);const link=[...document.querySelectorAll('[data-do=showNote]')].find(el=>el.dataset.id===r.noteId);link?.scrollIntoView({block:'nearest'})}
  else go('notes');
  toast((hubText("Not bu bilgisayara kaydedildi.","Note saved to this computer.")));
 }));
}

function projectEditor(id){
 const entry=id?lookup(id):null;
 if(id&&!entry)return;
 let chosen=entry?.icon, closePicker=null;
 const initial=chosen||({app:'activity',design:'layers',web:'globe',profiles:'people',cloud:'cloud'}[id]||'folder');
 const triggerMarkup=()=>renderProjectIcon(chosen||initial,19)+'<span>'+esc(projectIconLabel(chosen||initial))+(" "+hubText("· Simge seç","· Choose icon")+"</span>");
 showDialog(entry?(hubText("Projeyi düzenle","Edit project")):(hubText("Yeni proje","New project")),("<label>"+hubText("Proje adı","Project name")+"<input autofocus required name=\"name\" maxlength=\"80\" value=\"")+esc(entry?.name)+("\" placeholder=\""+hubText("Proje adı","Project name")+"\"></label><div class=\"ryn-icons-field\"><button class=\"link\" type=\"button\" id=\"projectIconTrigger\" aria-haspopup=\"true\" aria-expanded=\"false\">")+triggerMarkup()+'</button><div id="projectIconMount"></div></div>',entry?(hubText("Kaydet","Save")):(hubText("Proje ekle","Add project")));
 const trigger=$('#projectIconTrigger'),mount=$('#projectIconMount');
 const sync=()=>trigger.setAttribute('aria-expanded',String(!!mount.firstElementChild));
 const mo=new MutationObserver(sync);mo.observe(mount,{childList:true});
 trigger.onclick=()=>{
  if(mount.firstElementChild){closePicker?.();return}
  closePicker=showProjectIconPicker(chosen||initial,key=>{chosen=key;trigger.innerHTML=triggerMarkup();markDirty(true);},mount,trigger);
 };
 form(vals=>{
  const request={op:entry?'editProject':'addProject',name:vals.name};
  if(entry)request.id=entry.id;
  if(chosen)request.icon=chosen;
  save(request,r=>{openProject(r.projectId);toast(entry?(hubText("Proje güncellendi.","Project updated.")):(hubText("Proje eklendi.","Project added.")))});
 });
}
function newProject(){projectEditor('')}

function localInfo(){
 showDialog((hubText("Yerel veriler","Local data")),`<p>${hubText("Görevleriniz, doğrulanmış gelişmeler ve kişisel notlarınız bu bilgisayarda ayrı dosyalarda saklanır.","Tasks, verified updates and personal notes are saved separately on this computer.")}</p>
 <p>${hubText("Yedek, kişisel notlarınız dâhil üç dosyanın güncel kopyasını içerir. Geri yükleme adımları uygulama kılavuzunda yer alır.","The backup contains current copies of three files, including your personal notes. See the app guide for restore instructions.")}</p>
 <div class="backupResult" role="status"></div>
 <button type="button" class="blue" data-do="backup">${icon('save')}${hubText("Yedek oluştur","Create backup")}</button>`,null);
}
function keyHelp(){
 showDialog((hubText("Klavye kısayolları","Keyboard shortcuts")),Object.entries({'Ara':'Ctrl + K','Görev ekle':'Ctrl + N','Not ekle':'Ctrl + Shift + N','Kaydet':'Ctrl + S','Panoyu aç':'Ctrl + 1','Projeleri aç':'Ctrl + 2','Notları aç':'Ctrl + 3','Kapat veya geri dön':'Esc'}).map(([k,v])=>`<div class="shortcut"><span>${k}</span><kbd>${v}</kbd></div>`).join(''),null);
}

function back(){
 page=returnPage;query.value=returnQuery;render();const el=$('#tasks')||$('#directory');if(el)el.scrollTop=returnScroll;
}
const commands={
 home:()=>go('home'),projects:()=>go('projects'),notes:()=>go('notes'),
 project:id=>openProject(id),back,
 task:id=>openProject(data.tasks.find(t=>t.id===id).projectId,id),
 event:id=>{const f=data.milestones.find(m=>m.id===id);openProject(f.projectId,f.taskId);
  const hit=[...document.querySelectorAll('#history .event')].find(el=>el.querySelector('.eventTitle').textContent===f.title&&el.querySelector('.evidence')?.textContent===f.evidence);
  if(hit){hit.scrollIntoView({block:'nearest'});hit.classList.add('chosen')}},
 selectTask:id=>{taskId=id;query.value='';renderBody(true)},
 showNote:id=>{noteId=id;go('notes')},
 projectNotes:()=>{page='notes';noteScope=projectId;query.value='';render()},
 chooseNote:id=>{noteId=id;renderBody(true);$('#reading').scrollTop=0},
 filter:id=>{if(filter===id)return;const old=document.activeElement;filter=id;renderFilters();renderBody();restoreControl(old,$('#filters'));$('#tasks').classList.add('reveal')},
 reset:()=>go('home'),
 addProject:newProject,editProject:projectEditor,addTask:()=>taskForm(),addNote:()=>noteForm(),
 editTask:taskForm,editNote:noteForm,
 deleteNote:id=>{const n=data.notes.find(n=>n.id===id);ask((hubText("Not silinsin mi?","Delete this note?")),`“${n.title}${hubText("” adlı kişisel not panodan silinecek. Önceki yedekler korunacak.","” will be deleted. Previous backups will be kept.")}`,(hubText("Notu sil","Delete note")),()=>save({op:'deleteNote',id,version:n.version},()=>{render();toast((hubText("Not silindi.","Note deleted.")))}))},
 close:closeEditor,cancelConfirm:()=>confirmBox.close(),
 help:keyHelp,local:localInfo,
 dot:async()=>{
  const trigger=$('#dotLink');if(trigger.disabled)return;
  trigger.disabled=true;
  const result=await send({op:'openDot'});
  trigger.disabled=false;
  if(!result.ok)toast((hubText("Dot sohbeti açılamadı. Varsayılan tarayıcıyı kontrol edip yeniden deneyin.","Could not open the assistant. Check your default browser and try again.")));
 },
 backup:async()=>{
  if(busy)return;busy=true;
  const el=$('.backupResult');el.textContent=(hubText("Yedek oluşturuluyor…","Creating backup…"));
  const r=await send({op:'backup'});busy=false;
  el.innerHTML=r.ok?`${hubText("Yedek oluşturuldu.","Backup created.")}<code>${esc(r.backupPath)}</code>`:esc(r.error);
 }
};
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]');if(!el||el.disabled||!data)return;
 commands[el.dataset.do]?.(el.dataset.id);
});
document.addEventListener('change',e=>{
 if(e.target.id==='sort'){sort=e.target.value;renderBody()}
 if(e.target.id==='scope'){noteScope=e.target.value;renderBody()}
});
query.oninput=()=>{if(data)renderBody()};
document.addEventListener('keydown',e=>{
 if(financeOpen||!data||confirmBox.open||!document.getElementById('welcome').hidden)return;
 const key=e.key.toLowerCase();
 if(e.ctrlKey&&!e.altKey){
  if(!['k','n','s','1','2','3'].includes(key))return;
  e.preventDefault();
  if(editor.open){if(key==='s'&&editor.querySelector('[type="submit"]'))$('#entry').requestSubmit();return}
  if(key==='k'){query.focus();query.select()}
  else if(key==='n'){if(page==='ledger') ledgerPlanForm(); else e.shiftKey?noteForm():taskForm()}
  else if('123'.includes(key))go(['home','projects','notes'][Number(key)-1]);
  return;
 }
 if(editor.open)return;
 if(e.key==='Escape'){
  if(query.value){query.value='';renderBody()}
  else if(page==='detail')back();
  else query.blur();
 }else if(e.key==='Enter'&&document.activeElement===query){
  $('#body .task, #body .projectRow, #body .mini[data-do="selectTask"], #body .noteRow')?.click();
 }
});
async function refresh(){
 if(locked||reading||busy||document.hidden)return;
 reading=true;
 try{
  const r=await send({op:'read'});
  const error=$('#error');
  if(!r.ok){error.textContent=r.error;error.hidden=false;return}
  error.hidden=true;
  if(!data||r.data.revision!==data.revision){
   const old=data;
   if(old&&r.data.revision<old.revision)return;
   data=r.data;render(!!old);
   if(old)toast(data.milestones.length>old.milestones.length?(hubText("Yeni gelişme kaydedildi.","New update saved.")):(hubText("Yerel kayıtlar güncellendi.","Local records updated.")));
  }
 }finally{reading=false}
}
$('#plus').innerHTML=icon('plus',17);
$('#magnify').innerHTML=icon('search',18);
$('#foot').innerHTML=`<button id="dotLink" type="button" data-do="dot" aria-label="${hubText("Dot’la konuş","Open assistant")}" title="${hubText("Dot’la konuş (varsayılan tarayıcıda)","Open assistant in the default browser")}">${icon('chat',19)}<span>${hubText("Dot’la konuş","Open assistant")}</span></button><button id="ledgerLink" type="button" data-do="ledger" aria-label="${hubText("Muhasebe","Accounting")}" title="${hubText("Muhasebe","Accounting")}">${icon('calendar',19)}<span>${hubText("Muhasebe","Accounting")}</span></button><button data-do="help" title="${hubText("Klavye kısayolları","Keyboard shortcuts")}">${icon('keys',19)}<span>${hubText("Kısayollar","Shortcuts")}</span></button><button data-do="local" title="${hubText("Yerel veriler ve yedekleme","Local data and backups")}">${icon('local',19)}<span>${hubText("Yerel veriler","Local data")}</span></button>`;
setInterval(refresh,4000);
window.addEventListener('focus',refresh);
document.addEventListener('visibilitychange',refresh);
setInterval(()=>{if(data&&page!=='detail')renderHead()},60000);


function showAgentImport(){
 if(editor.open||busy||!data)return;
 const p=data.projects.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
 const t=data.tasks.map(x=>'<option value="'+esc(x.id)+'">'+esc(data.projects.find(y=>y.id===x.projectId)?.name||'')+' / '+esc(x.title)+'</option>').join('');
 showDialog((hubText("Yapay zekâdan aktar","Import from AI")), ("<p>"+hubText("Öneriyi yapıştır veya JSON dosyasını seç. Aktarım yapılmadan önce hangi kayıtların ekleneceğini göreceksin.","Paste the proposal or select a JSON file. Review the records before importing them.")+"</p>")+
  ("<label>"+hubText("Aktarım türü","Import type")+"<select id=\"agentKind\"><option value=\"tasks\">"+hubText("Yeni görevler","New tasks")+"</option><option value=\"milestones\">"+hubText("Doğrulanmış gelişmeler","Verified updates")+"</option></select></label>")+
  ("<label id=\"agentProjectWrap\">"+hubText("Hedef proje","Target project")+"<select id=\"agentProject\"><option value=\"\">"+hubText("Proje seç","Select a project")+"</option>")+p+'</select></label>'+
  ("<label id=\"agentTaskWrap\" hidden>"+hubText("Hedef görev","Target task")+"<select id=\"agentTask\"><option value=\"\">"+hubText("Görev seç","Select a task")+"</option>")+t+'</select></label>'+
  ("<label>"+hubText("JSON dosyası","JSON file")+"<input type=\"file\" id=\"agentFile\" accept=\".json,application/json\"></label>")+
  ("<label>"+hubText("Öneri metni","Proposal text")+"<textarea id=\"agentRaw\" maxlength=\"32768\" rows=\"6\" spellcheck=\"false\" autocomplete=\"off\"></textarea></label>")+
  ("<div id=\"agentReview\" aria-live=\"polite\"></div><div class=\"dialogFoot\"><button type=\"button\" class=\"blue\" id=\"agentPreview\">"+hubText("Önizle","Preview")+"</button></div>"),null);
 let token=null, loading=false;
 const review=$('#agentReview'),raw=$('#agentRaw'),kind=$('#agentKind'),err=editor.querySelector('.formError');
 function reset(){token=null;review.replaceChildren();err.textContent='';}
 kind.addEventListener('change',()=>{reset();$('#agentProjectWrap').hidden=kind.value!=='tasks';$('#agentTaskWrap').hidden=kind.value!=='milestones';});
 for(const n of ['#agentProject','#agentTask','#agentRaw'])$(n).addEventListener('input',reset);
 $('#agentFile').addEventListener('change',async e=>{
   reset();const f=e.target.files?.[0];if(!f)return;
   if(f.size>65536){err.textContent=(hubText("Dosya 64 KB sınırını aşıyor.","The file exceeds 64 KB."));return;}
   try{const txt=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(!raw.isConnected)return;if(txt.length>32768)throw Error();raw.value=txt;}
   catch{if(raw.isConnected)err.textContent=(hubText("Dosya UTF-8 JSON olmalı veya metin sınırını aşıyor.","Use a UTF-8 JSON file within the size limit."));}
 });
 $('#agentPreview').onclick=async()=>{
   if(loading)return;reset();loading=true;const btn=$('#agentPreview');btn.disabled=true;
   try{
    const target=$(kind.value==='tasks'?'#agentProject':'#agentTask').value;if(!target){err.textContent=(hubText("Bir hedef seç.","Select a target."));return;}
    const entered=raw.value,chosen=kind.value;
    const r=await send({op:'agentPreview',raw:entered,target});
    if(!raw.isConnected||entered!==raw.value||chosen!==kind.value||target!==$(kind.value==='tasks'?'#agentProject':'#agentTask').value)return;
    if(!r.ok){err.textContent=r.error;return;}
    if(r.kind!==chosen){err.textContent=(hubText("JSON türü ile seçtiğin aktarım türü eşleşmiyor.","The JSON type does not match the selected import type."));return;}
    token=r.token;
    review.innerHTML=("<h3>"+hubText("Önizleme ·","Preview ·")+" ")+esc(r.target)+("</h3><p>"+hubText("Panoya kaydetmek istediğin satırları işaretle.","Select the rows you want to add to the dashboard.")+"</p>")+
    r.rows.map(x=>'<label class="agentRow"><input type="checkbox" data-agent-row value="'+esc(x.id)+'"><span><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail||'')+(r.kind==='tasks'?' · '+esc(({high:(hubText("Yüksek","High")),normal:'Normal',low:(hubText("Düşük","Low"))})[x.priority]||x.priority):'')+'</small></span></label>').join('')+
    (r.kind==='milestones'?("<label class=\"agentRow\"><input type=\"checkbox\" id=\"agentVerified\"><span>"+hubText("Seçtiğim gelişmelerin doğruluğunu kontrol ettim.","I checked the selected updates against their evidence.")+"</span></label>"):'')+
    ("<div class=\"dialogFoot\"><button type=\"button\" class=\"blue\" id=\"agentApply\">"+hubText("Seçilenleri uygula","Apply selected")+"</button></div>");
    $('#agentApply').onclick=async()=>{
      if(!token||loading)return;
      err.textContent='';
      const ids=[...review.querySelectorAll('[data-agent-row]:checked')].map(x=>x.value);
      if(!ids.length){err.textContent=(hubText("En az bir kayıt seç.","Select at least one record."));return;}
      if(r.kind==='milestones'&&!$('#agentVerified').checked){err.textContent=(hubText("Önce gelişmelerin doğruluğunu kontrol ettiğini işaretle.","Confirm that you checked the updates against their evidence."));return;}
      loading=true;
      const apply=$('#agentApply');apply.disabled=true;const consumed=token;token=null;
      try{
        const saved=await send({op:'agentApply',token:consumed,checked:ids,verified:r.kind==='milestones'&&document.getElementById("agentVerified").checked});
        if(!raw.isConnected)return;
        if(!saved.ok){err.textContent=saved.error;return;}
        markDirty(false);dismiss();await refresh();toast(saved.added+(" "+hubText("kayıt eklendi","added"))+(saved.skipped?', '+saved.skipped+(" "+hubText("kayıt zaten vardı.","already present.")):'.'));
      }catch{if(raw.isConnected)err.textContent=(hubText("Aktarım sonucu alınamadı. Panoyu kontrol etmeden yeniden deneme.","No import result was received. Check the dashboard before trying again."));}
      finally{loading=false;}
    };
   }catch{if(raw.isConnected)err.textContent=(hubText("Öneri doğrulanamadı.","Could not validate the proposal."));}
   finally{loading=false;if(btn.isConnected)btn.disabled=false;}
 };
 editor.addEventListener('close',()=>{token=null;void send({op:'agentCancel'});},{once:true});
}
commands.agentImport=showAgentImport;
document.getElementById('foot').insertAdjacentHTML('afterbegin',("<button id=\"agentLink\" type=\"button\" data-do=\"agentImport\" title=\""+hubText("Yapay zekâ önerisini aktar","Import AI proposal")+"\">")+icon('local',19)+("<span>"+hubText("AI ile aktar","AI import")+"</span></button>"));
