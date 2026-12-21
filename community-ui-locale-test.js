const q=s=>document.querySelector(s), wait=ms=>new Promise(r=>setTimeout(r,ms)), checks=[];
const want=(tr,en)=>uiEnglish?en:tr;
const ok=(value,name)=>{if(!value)throw Error(name);checks.push(name);};
const text=(sel,expected,name)=>ok(q(sel)?.textContent.includes(expected),name+' ['+expected+']');
ok(document.documentElement.lang===(uiEnglish?'en':'tr'),'Windows language passed to the HTML document');
const before=await send({op:'authStatus'});
ok(before.ok&&before.setup,'clean first launch requests a local account');
text('#welcomeTitle',want('Hesabını oluştur','Create your account'),'first-run heading');
ok((await send({op:'authSetup',username:'test-workspace',password:'Sample only passphrase @203',confirmation:'Sample only passphrase @203'})).ok,'local account created');
locked=false;revealPano();await wait(470);await refresh();await wait(100);
text('#title',want('Genel bakış','Overview'),'dashboard heading');
text('#favorites',want('Çalışma alanım','My workspace'),'default workspace localized');
ok(data.tasks.length===0&&data.notes.length===0&&data.milestones.length===0,'no seeded user data');
q('[data-do=projects]').click();
text('#title',want('Projeler','Projects'),'projects heading');
q('#primary').click();
text('#editor h2',want('Yeni proje','New project'),'project editor');
q('[name=name]').value='Proje Türkçe kalır';
q('#entry [type=submit]').click();await wait(250);
text('#favorites','Proje Türkçe kalır','user-entered project name not translated');
q('[data-do=notes]').click();
text('#title',want('Notlarım','My notes'),'notes heading');
q('#primary').click();
text('#editor h2',want('Yeni not','New note'),'note editor');
dismiss();
go('home');
q('#primary').click();
text('#editor h2',want('Yeni görev','New task'),'task editor');
ok(q('#entry [name=status] option[value=active]').textContent===want('Aktif','Active'),'language-independent status ID');
dismiss();
const bad=await send({op:'addProject',name:''});
ok(!bad.ok&&(uiEnglish?/^(A required field|Fill in|Could not)/.test(bad.error):/[ıüşçğ]/.test(bad.error)),'native validation translated');
ok(window.projectIconIds.length===88&&projectIconLabel('folder')===want('Klasör','Folder'),'icon catalog localized');
const taskPreview=await send({op:'agentPreview',target:'workspace',raw:JSON.stringify({schema:'zentra-hub.proposal.v1',kind:'tasks',items:[{id:'522d0bf6-0f1e-4157-8f08-acb2b5ec5f93',title:'Synthetic workflow',next:'Verify synthetic fixture',priority:'normal'}]})});
ok(taskPreview.ok,'task preview succeeds');
const task='ai-522d0bf60f1e41578f08acb2b5ec5f93';
ok((await send({op:'agentApply',token:taskPreview.token,checked:[task],verified:false})).ok,'task persisted');
const milestonePreview=await send({op:'agentPreview',target:task,raw:JSON.stringify({schema:'zentra-hub.proposal.v1',kind:'milestones',items:[{id:'1e4aa964-bd58-4cf5-993d-2b61392a0941',title:'Synthetic milestone',evidence:'Synthetic QA evidence'}]})});
ok(milestonePreview.ok,'milestone preview succeeds');
ok((await send({op:'agentApply',token:milestonePreview.token,checked:['ai-1e4aa964bd584cf5993d2b61392a0941'],verified:true})).ok,'reviewed milestone persisted');
await refresh(); await wait(150);
ok(q('.factLine').title.startsWith(want('Son doğrulanmış gelişme','Latest verified update')),'populated milestone tooltip translated');
q('[data-do=manager]').click(); await wait(250);
text('#managerScroll',want('Bugünün özeti','Today at a glance'),'manager view translated');
go('home');
q('#agentLink').click();
text('#editor h2',want('Yapay zekâdan aktar','Import from AI'),'AI form localized independently of English prompt');
dismiss();
q('#ledgerLink').click();await wait(450);
ok(q('.shell').hidden&&!q('#financeRoom').hidden,'accounting is separate from main navigation');
ok(getComputedStyle(q('.financeTabs'),'::before').content.includes(want('Muhasebe','Accounting')),'visible accounting rail label translated');
ok(q('.financeTabs').getAttribute('aria-label')===want('Muhasebe bölümleri','Accounting sections'),'accounting tab accessibility label');
for(const [id,label,phrase] of [
 ['overview',want('Kasa','Cash'),want('Kasa akışı','Cash flow')],
 ['plans',want('Planlar','Plans'),want('Gelir ve ödeme planları','Receipt and payment plans')],
 ['calendar',want('Takvim','Calendar'),want('Vade ve plan durumu','Due dates and plan status')],
 ['journal',want('Hareketler','Transactions'),want('Hareket defteri','Transaction ledger')],
 ['reports',want('Raporlar','Reports'),want('Aylık bütçe','Monthly budget')],
 ['settings',want('Ayarlar','Settings'),want('Yerel defter ayarları','Local ledger settings')]]){
 const b=q('[data-do=ledgerTab][data-id='+id+']');ok(b.textContent===label,'accounting '+id+' tab');
 b.click();text('#financeBody',phrase,'accounting '+id+' content');
}
ok(cashFmt(123450,'USD')===new Intl.NumberFormat(uiEnglish?'en-US':'tr-TR',{style:'currency',currency:'USD'}).format(1234.5),'currency formatting uses interface locale');
ok(cashInput('120,50')==='12050'&&cashInput('120.50')==='12050','both decimal separators preserve minor units');
const legacy='referans;tarih;para;yön;tutar;açıklama\nSYNTHETIC-001;'+ledgerData.today+';TRY;giriş;120,50;Sentetik satır';
const rows=importRows(legacy);
ok(rows[0].direction==='in'&&rows[0].amount==='12050','legacy CSV unchanged');
const prior=await send({op:'ledgerRead'}), imp=await send({op:'ledgerImport',key:makeKey(),rows});
ok(imp.ok&&imp.balance.TRY===prior.balance.TRY+12050,'ledger import uses unchanged balance arithmetic');
ledgerOnData(imp);commands.ledgerExport();
const exported=importRows(q('#editor textarea').value);
ok(exported.length===1&&exported[0].direction==='in'&&exported[0].amount==='12050'&&exported[0].title==='Sentetik satır','export re-import preserves dialect, values and user text');
dismiss();
const backup=await send({op:'ledgerBackup'});ok(backup.ok&&!!backup.backup,'ledger backup generated');
ok((await send({op:'backup'})).ok,'board snapshot created');
q('#financeBack').click();ok(!q('.shell').hidden&&q('#financeRoom').hidden,'return to dashboard');
return checks;
