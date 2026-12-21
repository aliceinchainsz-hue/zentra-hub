
const presentAuthError=value=>{
 if(!uiEnglish)return value||'';
 const localized={
  "Parola 12-128 karakter olmalı; kontrol karakteri kullanmayın.":"Use a password with 12–128 characters and no control characters.",
  "Parola 12–128 karakter olmalı; kontrol karakteri kullanmayın.":"Use a password with 12–128 characters and no control characters.",
  "Kullanıcı adı 3–32 karakter olmalı; harf, sayı, nokta, tire veya alt çizgi kullanın.":"Use 3–32 characters: letters, digits, period, hyphen or underscore.",
  "Parolalar aynı değil.":"The passwords do not match.",
  "Kullanıcı adı veya parola doğrulanamadı.":"The username or password was not accepted.",
  "Bir süre bekleyip yeniden deneyin.":"Wait before trying again.",
  "Bu aşamada bu işlem kullanılamıyor.":"That action is not available right now.",
  "Yerel oturum dosyası doğrulanamadı. Kayıtlar değiştirilmedi.":"The local sign-in file was not verified. Records were not changed."
 };
 return localized[value]||(value?"Sign-in could not be completed.":"");
};
if(uiEnglish){
 document.querySelector('#localUserLabel').textContent='Username';
 document.querySelector('#localPasswordLabel').textContent='Password';
 document.querySelector('#localConfirmLabel').textContent='Confirm password';
}

let managerData=null,managerFilter='today',managerReading=false;
const metaOf=id=>managerData?.items?.find(x=>x.taskId===id)||{};
const dateLocal=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());
function managerSection(){
 if(!managerData)return ("<div class=\"glass cashPanel\">"+hubText("Yönetici görünümü açılıyor…","Opening manager view…")+"</div>");
 const today=dateLocal(),tasks=data.tasks.filter(t=>t.status!=='done'),depends=t=>(metaOf(t.id).depends||[]).some(id=>data.tasks.find(x=>x.id===id)?.status!=='done');
 const relevant=t=>!depends(t)&&t.status==='active'&&!!t.next;
 const groups={today:tasks.filter(t=>metaOf(t.id).focus===today||t.status==='blocked'||depends(t)||!!metaOf(t.id).review&&metaOf(t.id).review<=today),
 overdue:tasks.filter(t=>!!metaOf(t.id).review&&metaOf(t.id).review<today), actionable:tasks.filter(relevant),missing:tasks.filter(t=>!t.next),
 decision:data.tasks.filter(t=>!!metaOf(t.id).decision),focus:tasks.filter(t=>metaOf(t.id).focus===today)};
 const labels={today:(hubText("Bugün müdahale","Needs attention today")),overdue:(hubText("Geciken kontrol","Overdue review")),actionable:(hubText("Uygulanabilir","Actionable")),missing:(hubText("Adımı eksik","Missing next step")),decision:(hubText("Kararlar","Decisions")),focus:(hubText("Günlük odak","Daily focus"))};
 const logs=data.milestones.filter(m=>m.date&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date(m.date))===today);
 return ("<div class=\"cashPage scroller\" id=\"managerScroll\"><section class=\"glass cashPanel\"><div class=\"cashHead\"><h2>"+hubText("Bugünün özeti","Today at a glance")+"</h2><button class=\"link\" data-do=\"managerBackup\">"+hubText("Yedeği doğrula","Verify backup")+"</button></div><p>")+tasks.length+(" "+hubText("açık görev ·","open ·")+" ")+logs.length+(" "+hubText("doğrulanmış gelişme ·","verified ·")+" ")+groups.overdue.length+(" "+hubText("geciken kontrol","overdue")+"</p><div class=\"cashTools\"><nav aria-label=\""+hubText("Yönetici filtreleri","Manager filters")+"\">")+Object.keys(labels).map(k=>'<button class="filter" aria-pressed="'+(managerFilter===k)+'" data-do="managerFilter" data-id="'+k+'">'+labels[k]+' <b>'+groups[k].length+'</b></button>').join('')+'</nav></div></section><section class="glass cashPanel"><h2>'+labels[managerFilter]+'</h2>'+(groups[managerFilter].map(t=>taskRow(t)+((managerFilter==='decision'&&metaOf(t.id).decision)?'<p class="hint">'+esc(metaOf(t.id).decision)+'</p>':'')).join('')||("<p class=\"hint\">"+hubText("Bu görünümde görev yok.","No tasks in this view.")+"</p>"))+("</section><section class=\"glass cashPanel\"><h2>"+hubText("Proje hazırlığı","Project readiness")+"</h2>")+data.projects.map(p=>{
 const all=data.tasks.filter(t=>t.projectId===p.id),open=all.filter(t=>t.status!=='done');
 const needs=open.filter(t=>t.status==='blocked'||depends(t)||!t.next).length;
 return '<article class="cashRow"><div><strong>'+esc(p.name)+'</strong><span>'+(all.length-open.length)+(" "+hubText("tamamlandı ·","complete ·")+" ")+open.length+(" "+hubText("açık ·","open ·")+" ")+needs+(" "+hubText("müdahale","need attention")+"</span></div><button class=\"link\" data-do=\"project\" data-id=\"")+esc(p.id)+("\">"+hubText("Aç","Open")+"</button></article>");
 }).join('')+("</section><section class=\"glass cashPanel\"><h2>"+hubText("Bugünün doğrulanmış gelişmeleri","Today’s verified updates")+"</h2>")+(timeline(logs)||("<p class=\"hint\">"+hubText("Bugün yeni doğrulama yok.","No newly verified updates today.")+"</p>"))+'</section></div>';
}
function managerDetail(task){
 const m=metaOf(task.id);
 const note=data.notes.find(n=>n.id===m.noteId);
 const deps=(m.depends||[]).map(id=>data.tasks.find(t=>t.id===id)).filter(Boolean);
 const record=[[(hubText("Sonraki kontrol","Next review")),m.review],[(hubText("Son doğrulama","Last verified")),m.verified],[(hubText("Günlük odak","Daily focus")),m.focus],[(hubText("Karar","Decision")),m.decision]].filter(([,v])=>v).map(([n,v])=>'<p><strong>'+n+'</strong><br>'+esc(v)+'</p>').join('');
 const log=[...data.history.filter(x=>x.taskId===task.id).map(x=>({...x,manual:true})),...facts(task.projectId,task.id)].sort(recent);
 return ("<section class=\"glass info\"><div class=\"paneHead\"><h2>"+hubText("Görev yönetimi","Task management")+"</h2><button class=\"link\" data-do=\"managerEdit\" data-id=\"")+esc(task.id)+("\">"+hubText("Düzenle","Edit")+"</button></div><div class=\"infoContent\">")+(record||("<p class=\"hint\">"+hubText("Henüz yönetici ayrıntısı yok.","No management details yet.")+"</p>"))+pointerMarkup(m)+(note?'<button class="link" data-do="showNote" data-id="'+esc(note.id)+("\">"+hubText("Bağlı notu aç:","Open linked note:")+" ")+esc(note.title)+'</button>':'')+deps.map(d=>'<button class="link" data-do="task" data-id="'+esc(d.id)+'">'+esc(d.title)+' · '+esc(states[d.status])+'</button>').join('')+("</div></section><section class=\"glass info\"><div class=\"paneHead\"><h2>"+hubText("Görev geçmişi","Task history")+"</h2></div><div class=\"infoContent\">")+(timeline(log,true)||("<p class=\"hint\">"+hubText("Henüz bu göreve ait geçmiş yok.","No history for this task yet.")+"</p>"))+'</div></section>';
}
async function readManager(){
 if(managerReading)return;managerReading=true;
 try{const result=await send({op:'managerRead'});if(result.ok&&managerData?.version!==result.data.version){
  managerData=result.data;if(page==='manager'||page==='detail')renderBody(true);
 }}finally{managerReading=false}
}
Object.assign(commands,{
 manager:()=>{go('manager');readManager()},
 managerFilter:id=>{managerFilter=id;renderBody(true)},
 managerBackup:async()=>{const r=await send({op:'managerBackup'});toast(r.ok?(hubText("Yönetici yedeği doğrulandı.","Manager backup verified.")):r.error)},
 managerEdit:id=>{
  const t=data.tasks.find(x=>x.id===id),m=metaOf(id);if(!t)return;
  showDialog((hubText("Görev yönetimi","Task management")),("<label>"+hubText("Bekleyen işi kontrol tarihi","Review date")+"<input type=\"date\" name=\"review\" value=\"")+esc(m.review)+("\"></label><label>"+hubText("Son doğrulama","Last verified")+"<input type=\"date\" name=\"verified\" value=\"")+esc(m.verified)+("\"></label><label>"+hubText("Günlük odak tarihi","Daily focus date")+"<input type=\"date\" name=\"focus\" value=\"")+esc(m.focus)+("\"></label><label>"+hubText("Karar","Decision")+"<textarea name=\"decision\" maxlength=\"1000\">")+esc(m.decision)+("</textarea></label><label>"+hubText("Bağlı not","Linked note")+"<select name=\"noteId\"><option value=\"\">"+hubText("Yok","None")+"</option>")+data.notes.map(n=>'<option value="'+esc(n.id)+'" '+(n.id===m.noteId?'selected':'')+'>'+esc(n.title)+'</option>').join('')+("</select></label><label>"+hubText("Dosya işaretçileri","File pointers")+"<textarea name=\"files\" maxlength=\"1400\">")+esc(m.files)+("</textarea></label><label>"+hubText("Önce tamamlanacak görevler","Prerequisite tasks")+"<select name=\"deps\" multiple size=\"4\">")+data.tasks.filter(x=>x.id!==id).map(x=>'<option value="'+esc(x.id)+'" '+((m.depends||[]).includes(x.id)?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label>');
  form(async v=>{
   if(busy)return;
   busy=true;let result;
   const deps=Array.from(editor.querySelector('[name=deps]').selectedOptions).map(o=>o.value).join('\n');
   delete v.deps;
   try{result=await send({op:'managerSave',taskId:id,version:String(m.version||0),...v,depends:deps})}finally{busy=false}
   if(!result.ok){$('.formError').textContent=result.error;return}
   managerData=result.data;dismiss();renderBody(true);toast((hubText("Görev yönetimi güncellendi.","Task management updated.")));
  });
 },
 taskFromNote:id=>{
  const n=data.notes.find(x=>x.id===id);if(!n)return;
  taskForm('',n);
 }
});
setInterval(()=>{if(!locked)readManager()},30000);
function pointerLines(m){ return (m.files||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean); }
function pointerMarkup(m){
 const lines=pointerLines(m);
 return lines.length?("<section><h3>"+hubText("Dosya işaretçileri","File pointers")+"</h3>")+lines.map((p,i)=>'<div class="cashRow"><span class="pointerItem">'+esc(p)+'</span><button class="link" type="button" data-do="copyPointer" data-id="'+i+("\">"+hubText("Konumu kopyala","Copy path")+"</button></div>")).join('')+'</section>':'';
}
commands.copyPointer=async id=>{
 const p=pointerLines(metaOf(taskId))[Number(id)];
 if(!p)return;
 const r=await send({op:'copyPointer',pointer:p});
 toast(r.ok?(hubText("Dosya konumu kopyalandı.","File path copied.")):(hubText("Kopyalanamadı. Konumu görev yönetiminden elle alabilirsiniz.","Could not copy the path. You can copy it from Task management.")));
};

let entryPending=false,loginReady=false,locked=true,makingAccount=false;
const authForm=$('#welcomeForm'),authButton=$('#welcomeEnter'),authPassword=$('#authPassword'),authConfirm=$('#authConfirmation');
function revealPano(){
 const welcome=$('#welcome'),shell=$('.shell');
 if(entryPending||welcome.hidden)return;
 entryPending=true;
 const finish=()=>{
  welcome.hidden=true;shell.hidden=false;shell.classList.add('welcomeArrived');
  $('#title').tabIndex=-1;$('#title').focus({preventScroll:true});
  queueSelections();refresh();readLedger();readManager();
 };
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
 welcome.classList.add('exiting');
 const card=welcome.querySelector('.welcomeCard');let finished=false;
 const once=e=>{if(e&&e.animationName!=='welcomeOut')return;if(finished)return;finished=true;finish()};
 card.addEventListener('animationend',once);setTimeout(once,175);
}
const authError=s=>$('#authError').textContent=s||'';
async function initAuth(){
 const a=await send({op:'authStatus'});if(!a.ok){authError(presentAuthError(a.error));return}
 makingAccount=a.setup;authButton.disabled=false;$("#localUserWrap").hidden=!makingAccount;$("#localUsername").required=makingAccount;$("#localUsername").value=a.username||"";
 $('#authConfirmationWrap').hidden=!makingAccount;authConfirm.required=makingAccount;
 $("#welcomeTitle").textContent=makingAccount?hubText("Hesabını oluştur","Create your account"):hubText("Hoş geldiniz","Welcome");
 $("#welcomeSubtitle").hidden=true;
 authButton.textContent=makingAccount?hubText("Hesabı oluştur","Create account"):hubText("Giriş yap","Sign in");
 loginReady=true;(makingAccount?$("#localUsername"):authPassword).focus({preventScroll:true});
}
authForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!loginReady||!locked||authButton.disabled)return;
 authButton.disabled=true;authError('');
 try{
  const data={op:makingAccount?'authSetup':'authLogin',username:$("#localUsername").value.trim(),password:authPassword.value};
  if(makingAccount)data.confirmation=authConfirm.value;
  const r=await send(data);data.password='';data.confirmation='';
  authPassword.value='';authConfirm.value='';
  if(!r.ok){authError(presentAuthError(r.error)+(r.wait?' '+r.wait+hubText(" saniye bekleyin."," seconds remaining."):''));if(r.wait){setTimeout(()=>{authButton.disabled=false},r.wait*1000);return}authButton.disabled=false;authPassword.focus({preventScroll:true});return;}
  locked=false;revealPano();
 }catch{authPassword.value='';authConfirm.value='';authError(hubText("Yerel oturum açılamadı.","Could not open the local session."));authButton.disabled=false}
});
initAuth();
