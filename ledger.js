const cashFmt=(n,c)=>new Intl.NumberFormat(hubLocale,{style:'currency',currency:c}).format(n/100);
const cashInput=(s,blank=false)=>{
 s=String(s??'').trim().replace(',','.');
 if(!s&&blank)return '0';
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(s))throw Error((hubText("Tutarı kuruşa kadar yazın; örnek: 120,50","Enter up to two decimal places, for example 120.50")));
 const [a,b='']=s.split('.');return String(Number(a)*100+Number(b.padEnd(2,'0')));
};
const currencies={TRY:(hubText("Türk lirası","Turkish lira")),USD:(hubText("ABD doları","US dollar")),EUR:'Euro'};
let ledgerData=null,ledgerTab='overview',ledgerCurrency='TRY',ledgerMonth='',ledgerRequestKey='',ledgerImport=null,ledgerReading=false;
const actionButton=(verb,label)=>'<button class="link" data-do="'+verb+'">'+esc(label)+'</button>';
const dateField=(name,label,val)=>'<label>'+label+'<input type="date" name="'+name+'" value="'+esc(val)+'" required></label>';
const textField=(name,label,max,value='')=>'<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'" required></label>';
const moneyField=(name,label,value='',required=true)=>'<label>'+label+'<input name="'+name+'" inputmode="decimal" maxlength="14" value="'+esc(value)+'" '+(required?'required':'')+' placeholder="'+hubText("0,00","0.00")+'"></label>';
const currencyField=(name='currency',value=ledgerCurrency)=>("<label>"+hubText("Para birimi","Currency")+"<select name=\"")+name+'">'+options(currencies,value)+'</select></label>';
const metadataFields=()=>("<div class=\"pair\"><label>"+hubText("Proje","Project")+"<select name=\"project\">")+projectOptions('',(hubText("Genel","General")))+("</select></label><label>"+hubText("Kategori","Category")+"<input name=\"category\" maxlength=\"80\"></label></div>");
const makeKey=()=>typeof crypto?.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16))).map(n=>n.toString(16).padStart(2,'0')).join('');
const ledgerNames={overview:(hubText("Kasa","Cash")),plans:(hubText("Planlar","Plans")),calendar:(hubText("Takvim","Calendar")),journal:(hubText("Hareketler","Transactions")),reports:(hubText("Raporlar","Reports")),settings:(hubText("Ayarlar","Settings"))};
const planState=p=>p.booked?(hubText("Teyit bekliyor","Awaiting confirmation")):p.effective===p.amount?(hubText("Kapandı","Closed")):p.overdue?(hubText("Açık kalan","Outstanding")):p.date<(ledgerData?.today||'')?(hubText("Vadesi geçmiş","Overdue")):(hubText("Planlandı","Scheduled"));
function ledgerGraph(entries,c){
 const ds=entries.filter(e=>e.currency===c&&e.date.slice(0,7)===ledgerMonth&&e.confirmed&&!['reversal','correction'].includes(e.kind)).sort((a,b)=>a.date.localeCompare(b.date));
 if(!ds.length)return ("<p class=\"hint\">"+hubText("Bu görünümde teyitli hareket yok.","No confirmed transactions in this view.")+"</p>");
 const totals=Array(6).fill(0), past=Array(6).fill(0),today=ledgerMonth+'-31';
 for(const e of ds){if(e.date>today||e.date.slice(0,7)!==ledgerMonth)continue;const i=Math.min(5,Math.floor((Number(e.date.slice(8))-1)/5));(e.delta>0?totals:past)[i]+=Math.abs(e.delta)}
 const peak=Math.max(...totals,...past,1);
 const bars=(arr,off,cls)=>arr.map((n,i)=>{const h=n/peak*75;return '<rect x="'+(15+i*48+off)+'" y="'+(95-h)+'" width="10" height="'+h.toFixed(2)+'" rx="4" class="'+cls+'"/>'}).join('');
 return ("<div class=\"cashGraph\"><svg viewBox=\"0 0 310 117\" role=\"img\" aria-label=\""+hubText("Seçili ayın teyitli tahsilat ve ödemeleri","Confirmed receipts and payments for the selected month")+"\"><path d=\"M6 95H304 M6 55H304 M6 15H304\" stroke=\"currentColor\" opacity=\".16\"/>")+bars(totals,0,'moneyIn')+bars(past,12,'moneyOut')+'</svg></div>';
}
function ledgerOverview(d){
 const rates=d.book.usdTry&&d.book.eurTry;
 const total=rates?d.balance.TRY+(Number(d.book.usdTry)*d.balance.USD)+(Number(d.book.eurTry)*d.balance.EUR):null;
 const due=d.book.plans.filter(p=>p.booked).length,late=d.book.plans.filter(p=>!p.booked&&p.effective<p.amount&&p.date<d.today).length;
 const opt=d.book.opening[ledgerCurrency]||0;
 return ("<section class=\"glass cashHero\"><span>"+hubText("Kayıtlı","Recorded")+" ")+currencies[ledgerCurrency]+(" "+hubText("kasası","balance")+"</span><strong>")+cashFmt(d.balance[ledgerCurrency],ledgerCurrency)+("</strong><div class=\"cashFigures\"><div><span>"+hubText("Teyitli bakiye","Confirmed balance")+"</span><b>")+cashFmt(d.confirmed[ledgerCurrency],ledgerCurrency)+("</b></div><div><span>"+hubText("Planlanan bakiye","Projected balance")+"</span><b>")+cashFmt(d.planned[ledgerCurrency],ledgerCurrency)+'</b></div></div>'+(!Object.keys(d.book.opening).length?actionButton('ledgerOpening',(hubText("Açılış bakiyelerini gir","Enter opening balances"))):("<small>"+hubText("Açılış bakiyesi","Opening balance")+" ")+cashFmt(opt,ledgerCurrency)+'</small>')+("</section><section class=\"glass cashPanel\"><h2>"+hubText("Ay içi nakit akışı","Monthly cash flow")+"</h2>")+ledgerGraph(d.book.entries,ledgerCurrency)+("<p class=\"cashLegend\">"+hubText("Teyitli tahsilat ve ödeme, para birimi ayrı.","Confirmed receipts and payments, separated by currency.")+"</p></section><section class=\"glass cashPanel\"><h2>"+hubText("İşlem gerektirenler","Needs attention")+"</h2><div class=\"cashRows\"><p><b>")+due+("</b> "+hubText("otomatik kayıt teyit bekliyor","automatic entries awaiting confirmation")+"</p><p><b>")+late+("</b> "+hubText("planın vadesi geçmiş","plans overdue")+"</p></div>")+actionButton('ledgerPlans',(hubText("Planları incele","Review plans")))+("</section><section class=\"glass cashPanel\"><h2>"+hubText("Toplam görünüm","Combined balance")+"</h2><p>")+(total===null?(hubText("Manuel USD ve EUR kuru girilene kadar birleşik kasa gösterilmez.","Enter USD and EUR exchange rates to see a combined balance.")):(hubText("Manuel kurlarla gösterge toplamı:","Estimated total at manual rates:")+" ")+cashFmt(total,'TRY'))+("</p><small>"+hubText("Bu karşılık deftere yeni bir hareket yazmaz.","This estimate does not create a ledger entry.")+"</small></section>");
}
function ledgerPlans(d,calendar=false) {
 const list=d.book.plans.filter(p=>p.currency===ledgerCurrency&&(!calendar||p.date.slice(0,7)===ledgerMonth)&&matches(p.title,p.category,planState(p)));
 if(calendar)list.sort((a,b)=>a.date.localeCompare(b.date));
 else list.sort((a,b)=>Number(b.booked)-Number(a.booked)||a.date.localeCompare(b.date));
 return '<section class="glass cashPanel"><div class="cashHead"><h2>'+(calendar?(hubText("Plan takvimi","Plan schedule")):(hubText("Gelir ve ödeme planları","Receipt and payment plans")))+'</h2>'+actionButton('ledgerAdd',(hubText("Plan ekle","Add plan")))+'</div>'+(!list.length?("<p class=\"hint\">"+hubText("Bu görünümde plan yok.","No plans in this view.")+"</p>"):list.map(p=>'<article class="cashRow"><div><strong>'+esc(p.title)+'</strong><span>'+esc(p.date)+' · '+esc(planState(p))+(p.installments>1?' · '+p.installment+'/'+p.installments:'')+'</span>'+(p.detail?'<span>Belge: '+esc(p.detail)+'</span>':'')+'</div><b>'+cashFmt(p.amount,ledgerCurrency)+'</b><div class="cashActions">'+(p.effective<p.amount?'<button class="link" data-do="ledgerSettle" data-id="'+esc(p.id)+'">'+(p.direction==='in'?(hubText("Tahsil et","Record receipt")):p.booked?(hubText("Ödemeyi teyit et","Confirm payment")):(hubText("Ödemeyi kaydet","Record payment")))+'</button>':'')+(p.booked?'<button class="link danger" data-do="ledgerReject" data-id="'+esc(p.id)+("\">"+hubText("Gerçekleşmedi","Did not occur")+"</button>"):'')+'</div></article>').join(''))+'</section>';
}
const journalNames={automatic:(hubText("Otomatik düşüm","Automatic debit")),paid:(hubText("Teyitli ödeme","Confirmed payment")),received:(hubText("Teyitli tahsilat","Confirmed receipt")),reversal:(hubText("Ters kayıt","Reversal")),correction:(hubText("Düzeltme","Adjustment")),'fx-out':(hubText("Döviz çıkışı","Currency sold")),'fx-in':(hubText("Döviz girişi","Currency bought")),commission:(hubText("Kur komisyonu","Exchange fee")),import:(hubText("İçe aktarma","Import"))};
function ledgerJournal(d) {
 const list=d.book.entries.filter(e=>e.currency===ledgerCurrency&&matches(e.title,e.category,journalNames[e.kind])).slice().reverse();
 return ("<section class=\"glass cashPanel\"><div class=\"cashHead\"><h2>"+hubText("Hareket defteri","Transaction ledger")+"</h2>")+actionButton('ledgerFx',(hubText("Döviz dönüşümü","Currency conversion")))+'</div>'+(!list.length?("<p class=\"hint\">"+hubText("Henüz hareket yok.","No transactions yet.")+"</p>"):list.map(e=>'<article class="cashRow"><div><strong>'+esc(e.title)+'</strong><span>'+esc(e.date)+' · '+esc(journalNames[e.kind]||e.kind)+'</span></div><b class="'+(e.delta>0?'gain':'loss')+'">'+cashFmt(e.delta,e.currency)+'</b>'+(e.confirmed&&!['correction','reversal'].includes(e.kind)&&!d.book.entries.some(x=>x.kind==='correction'&&x.reference===e.id)?'<button class="link" data-do="ledgerCorrection" data-id="'+esc(e.id)+("\">"+hubText("Ters kayıt","Reversal")+"</button>"):'')+'</article>').join(''))+'</section>';
}
function ledgerReports(d){
 const entries=d.book.entries.filter(e=>e.currency===ledgerCurrency&&e.date.slice(0,7)===ledgerMonth&&e.confirmed);
 const inSum=entries.filter(e=>e.delta>0&&['received','fx-in','import'].includes(e.kind)).reduce((a,e)=>a+e.delta,0);
 const outSum=entries.filter(e=>e.delta<0&&['paid','fx-out','commission','import'].includes(e.kind)).reduce((a,e)=>a-e.delta,0);
 const budgets=d.book.budgets.filter(b=>b.currency===ledgerCurrency&&b.month===ledgerMonth);
 const net=entries.filter(e=>e.kind!=='reversal').reduce((a,e)=>a+e.delta,0);
 return ("<section class=\"glass cashPanel\"><h2>"+hubText("Gerçekleşen brüt nakit akışı","Actual gross cash flow")+"</h2>")+ledgerGraph(entries,ledgerCurrency)+("<p>"+hubText("Tahsilat","Received")+" ")+cashFmt(inSum,ledgerCurrency)+("</p><p>"+hubText("Ödeme","Payment")+" ")+cashFmt(outSum,ledgerCurrency)+("</p><p>"+hubText("Düzeltmeler dahil net","Net including adjustments")+" ")+cashFmt(net,ledgerCurrency)+("</p></section><section class=\"glass cashPanel\"><div class=\"cashHead\"><h2>"+hubText("Aylık bütçe","Monthly budget")+"</h2>")+actionButton('ledgerBudget',(hubText("Bütçe gir","Enter budget")))+'</div>'+(!budgets.length?("<p class=\"hint\">"+hubText("Seçili ay ve para birimi için bütçe yok.","No budget for the selected month and currency.")+"</p>"):budgets.map(b=>{
 const spend=entries.filter(e=>(e.kind==='paid'||e.kind==='commission'||e.kind==='import'||e.kind==='correction')&&(!b.project||b.project===e.project)&&(!b.category||b.category===e.category)).reduce((a,e)=>a-e.delta,0);
 return '<article class="cashRow"><div><strong>'+esc(b.category||(hubText("Tüm kategoriler","All categories")))+'</strong><span>'+esc(projectName(b.project))+'</span></div><b>'+cashFmt(spend,b.currency)+' / '+cashFmt(b.amount,b.currency)+'</b></article>';
 }).join(''))+'</section>';
}
function ledgerSettings(d){
 return ("<section class=\"glass cashPanel\"><h2>"+hubText("Yerel defter ayarları","Local ledger settings")+"</h2><p>"+hubText("Otomatik ödeme yazımı: İstanbul saati","Automatic payment entries: Istanbul time")+" ")+esc(d.book.automaticAt)+(hubText(". Bu bir banka transferi değildir.",". This is not a bank transfer.")+"</p><p>"+hubText("Uygulama kapalıysa geciken düşümler sonraki açılışta, yalnız bir kez işlenir.","If the app is closed, overdue debits are recorded once when it next opens.")+"</p><p>"+hubText("Manuel USD kuru:","Manual USD rate:")+" ")+esc(d.book.usdTry||(hubText("Girilmedi","Not set")))+("<br>"+hubText("Manuel EUR kuru:","Manual EUR rate:")+" ")+esc(d.book.eurTry||(hubText("Girilmedi","Not set")))+'</p><div class="cashActions">'+actionButton('ledgerOptions',(hubText("Saat ve kur","Time and rates")))+actionButton('ledgerBackup',(hubText("Defteri yedekle","Back up ledger")))+actionButton('ledgerImport',(hubText("CSV önizle","Preview CSV")))+actionButton('ledgerExport',(hubText("CSV dışa aktar","Export CSV")))+("</div><p id=\"backupLedger\" role=\"status\"></p><small>"+hubText("Bu defter mevcut finans yazılımı veya eski dosyalarla eşitlenmez.","This ledger does not sync with existing finance software or older files.")+"</small></section>");
}
function ledgerPage(){
 const d=ledgerData;
 if(!d)return ("<section class=\"glass cashPanel\"><p>"+hubText("Defter açılıyor…","Opening ledger…")+"</p></section>");
 return ("<div class=\"cashPage scroller\" id=\"cashScroll\"><div class=\"cashTools\"><nav aria-label=\""+hubText("Muhasebe görünümü","Accounting view")+"\">")+Object.entries(ledgerNames).map(([k,n])=>'<button class="filter" aria-pressed="'+(ledgerTab===k)+'" data-do="ledgerTab" data-id="'+k+'">'+n+'</button>').join('')+("</nav><div><select id=\"ledgerCurrency\" aria-label=\""+hubText("Muhasebe para birimi","Accounting currency")+"\">")+options(currencies,ledgerCurrency)+("</select><input id=\"ledgerMonth\" type=\"month\" aria-label=\""+hubText("Rapor ayı","Reporting month")+"\" value=\"")+esc(ledgerMonth)+'"></div></div>'+({overview:ledgerOverview,plans:ledgerPlans,calendar:showLedgerCalendar,journal:ledgerJournal,reports:ledgerReports,settings:ledgerSettings})[ledgerTab](d)+'</div>';
}
function ledgerOnData(result){ledgerData=result;if(!ledgerMonth)ledgerMonth=result.today.slice(0,7);if(financeOpen)renderFinance(true)}
async function readLedger(){
 if(locked||ledgerReading)return;ledgerReading=true;
 try {
  const result=await send({op:'ledgerRead'});
  if(result.ok){
   const prev=ledgerData?.book?.revision;
   const auto=result.book.plans.filter(p=>p.booked).length;
   const oldAuto=ledgerData?.book.plans.filter(p=>p.booked).length||0;
   if(!ledgerData||prev!==result.book.revision||ledgerData.today!==result.today)ledgerOnData(result);
   if(result.notifications>0)toast(result.notifications+(" "+hubText("yeni otomatik ödeme kaydı teyit bekliyor.","new automatic payment entries awaiting confirmation.")));
  }else if(financeOpen)toast(result.error);
 } finally {ledgerReading=false;}
}
async function ledgerMutation(op,payload,done){
 if(busy)return;
 const button=editor.querySelector('[type=submit]');busy=true;
 const label=button?.textContent;
 if(button){button.disabled=true;button.textContent='Kaydediliyor…';editor.setAttribute('aria-busy','true')}
 try{
 const response=await send({op,key:ledgerRequestKey,...payload});
 if(!response.ok){const error=$('.formError');if(error)error.textContent=response.error;button?.focus();return}
 if(editor.open)dismiss();ledgerOnData(response);toast((hubText("Defter kaydı güncellendi.","Ledger updated.")));done?.(response);
 }finally{busy=false;if(button){button.disabled=false;button.textContent=label;editor.removeAttribute('aria-busy')}}
}
function ledgerForm(title,fields,op,convert,verb=(hubText("Kaydet","Save"))){
 ledgerRequestKey=makeKey();showDialog(title,fields,verb);
 form(v=>{try{ledgerMutation(op,convert(v));}catch(e){$('.formError').textContent=e.message}});
}
function ledgerPlanForm(){
 if(!ledgerData)return;
 ledgerForm((hubText("Yeni plan","New plan")),("<label>"+hubText("Hareket yönü","Transaction direction")+"<select name=\"direction\"><option value=\"out\">"+hubText("Ödenecek","Money out")+"</option><option value=\"in\">"+hubText("Tahsil edilecek","Money in")+"</option></select></label>")+textField('title',(hubText("Başlık","Title")),150)+'<div class="pair">'+moneyField('amount',(hubText("Tutar","Amount")))+currencyField()+'</div>'+dateField('date',(hubText("Vade","Due date")),ledgerData.today)+metadataFields()+("<label>"+hubText("Belge referansı veya dosya konumu","Document reference or file path")+"<input name=\"detail\" maxlength=\"400\"></label><div class=\"pair\"><label>"+hubText("Tekrar","Repeat")+"<select name=\"series\"><option value=\"\">"+hubText("Tek sefer","Once")+"</option><option value=\"monthly\">"+hubText("Aylık tekrar","Repeat monthly")+"</option><option value=\"installments\">"+hubText("Toplamı aylık taksitlere böl","Split total into monthly installments")+"</option></select></label><label>"+hubText("Adet","Count")+"<input type=\"number\" name=\"count\" min=\"1\" max=\"60\" value=\"1\" required></label></div><label class=\"cashChoice\"><input name=\"automatic\" type=\"checkbox\" checked>"+hubText("Vadesinde gideri otomatik yaz (gelire uygulanmaz)","Record expense automatically on the due date (not for income)")+"</label>"),'ledgerPlan',v=>({...v,count:v.series?v.count:'1',amount:cashInput(v.amount),automatic:v.automatic==='on'}));
}
Object.assign(commands,{
 ledger:()=>{go('ledger');readLedger()},
 ledgerTab:id=>{if(!(id in ledgerNames)||id===ledgerTab)return;ledgerTab=id;renderBody(true)},
 ledgerPlans:()=>{ledgerTab='plans';renderFinance()},
 ledgerAdd:ledgerPlanForm,
 ledgerDeposit:()=>ledgerForm(hubText("Kasaya para ekle","Add money to cash"),textField("title",hubText("Açıklama","Description"),150)+moneyField("amount",hubText("Tutar","Amount"))+currencyField(),"ledgerDeposit",v=>({...v,amount:cashInput(v.amount)}),hubText("Para ekle","Add money")),
 ledgerOpening:()=>ledgerForm((hubText("Açılış bakiyesi","Opening balance")),Object.keys(currencies).map(c=>moneyField(c,currencies[c],'0')).join('')+("<p>"+hubText("Bir kez kaydedilir. Sonraki farklar defter hareketi olarak girilir.","Set once. Record later differences as ledger transactions.")+"</p>"),'ledgerOpen',v=>Object.fromEntries(Object.entries(v).map(([c,s])=>[c,cashInput(s)]))),
 ledgerOptions:()=>ledgerForm((hubText("Otomatik kayıt saati ve manuel kur","Automatic entry time and manual exchange rates")),("<label>"+hubText("İstanbul saati","Istanbul time")+"<input name=\"automaticAt\" type=\"time\" required value=\"")+esc(ledgerData.book.automaticAt)+("\"></label><label>"+hubText("1 USD kaç TL?","TRY per USD")+"<input name=\"usdTry\" inputmode=\"decimal\" value=\"")+esc(ledgerData.book.usdTry)+("\"></label><label>"+hubText("1 EUR kaç TL?","TRY per EUR")+"<input name=\"eurTry\" inputmode=\"decimal\" value=\"")+esc(ledgerData.book.eurTry)+'"></label>','ledgerSettings',v=>({...v,usdTry:v.usdTry.replace(',','.'),eurTry:v.eurTry.replace(',','.')})),
 ledgerSettle:id=>{const p=ledgerData.book.plans.find(x=>x.id===id);ledgerForm(p.direction==='in'?(hubText("Tahsilatı kaydet","Record receipt")):(hubText("Ödemeyi teyit et","Confirm payment")),'<p>'+esc(p.title)+(" "+hubText("· Kalan","· Remaining")+" ")+cashFmt(p.amount-p.effective,p.currency)+'</p>'+moneyField('amount',(hubText("Gerçekte gerçekleşen","Actual amount")),String((p.amount-p.effective)/100)),'ledgerSettle',v=>({id,amount:cashInput(v.amount)}),(hubText("Teyit et","Confirm")))},
 ledgerReject:id=>ledgerForm((hubText("Ödeme gerçekleşmedi","Payment did not occur")),("<p>"+hubText("Otomatik düşüm ters hareketle geri alınır. Plan, ödeme bekleyenler arasında kalır.","A reversal cancels the automatic debit. The plan stays in the pending payments list.")+"</p>"),'ledgerReject',()=>({id}),(hubText("Gerçekleşmedi","Did not occur"))),
 ledgerFx:()=>ledgerForm((hubText("Gerçekleşen döviz dönüşümü","Completed currency conversion")),textField('title',(hubText("Açıklama","Description")),150)+'<div class="pair">'+currencyField('from','TRY')+moneyField('outgoing',(hubText("Çıkan tutar","Amount sold")))+'</div><div class="pair">'+currencyField('to','USD')+moneyField('incoming',(hubText("Giren tutar","Amount bought")))+'</div><div class="pair">'+currencyField('feeCurrency','TRY')+moneyField('fee',(hubText("Ayrı komisyon","Separate fee")),'',false)+'</div>','ledgerFx',v=>({...v,outgoing:cashInput(v.outgoing),incoming:cashInput(v.incoming),fee:cashInput(v.fee,true)})),
 ledgerCorrection:id=>ledgerForm((hubText("Ters kayıt oluştur","Create a reversal")),("<p>"+hubText("Eski hareket silinmez. Aynı para biriminde karşı hareket yazılır.","The original transaction is kept. An offsetting transaction is posted in the same currency.")+"</p>")+textField('title',(hubText("Düzeltme gerekçesi","Reason for adjustment")),150),'ledgerCorrection',v=>({id,title:v.title}),(hubText("Ters kayıt yaz","Post reversal"))),
 ledgerBudget:()=>ledgerForm((hubText("Para birimine özel aylık bütçe","Monthly budget by currency")),("<label>"+hubText("Ay","Month")+"<input type=\"month\" name=\"month\" value=\"")+esc(ledgerMonth)+'" required></label>'+currencyField()+moneyField('amount',(hubText("Aylık sınır","Monthly limit")))+metadataFields(),'ledgerBudget',v=>({...v,amount:cashInput(v.amount)})),
 ledgerBackup:async()=>{const result=await send({op:'ledgerBackup'});if(!result.ok){toast(result.error);return}const verify=await send({op:'ledgerValidateBackup',name:result.backup});const el=$('#backupLedger');if(el)el.textContent=verify.ok?(hubText("Yedek yazıldı ve doğrulandı:","Backup written and verified:")+" ")+result.backup:(hubText("Yedek doğrulanamadı.","Could not verify the backup."));toast(verify.ok?(hubText("Defter yedeği doğrulandı.","Ledger backup verified.")):(hubText("Yedek doğrulanamadı.","Could not verify the backup.")))},
});
document.addEventListener('change',e=>{
 if(financeOpen&&e.target.id==='ledgerCurrency'){ledgerCurrency=e.target.value;renderFinance(true);$('#ledgerCurrency')?.focus()}
 if(financeOpen&&e.target.id==='ledgerMonth'&&e.target.value){ledgerMonth=e.target.value;renderFinance(true);$('#ledgerMonth')?.focus()}
});
setInterval(readLedger,30000);
window.addEventListener('focus',readLedger);

const csvQuote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
function csvFields(src){
 const rows=[];let row=[],token='',quoted=false,ended=false;
 for(let i=0;i<src.length;i++){
  const c=src[i];
  if(c==='"'){
   if(quoted){if(src[i+1]==='"'){token+='"';i++;}else{quoted=false;ended=true}}
   else if(!token&&!ended)quoted=true;else throw Error((hubText("CSV tırnak biçimi geçersiz.","Invalid CSV quoting.")));
   continue;
  }
  if(quoted){token+=c;continue}
  if(c===';'){row.push(token);token='';ended=false;continue}
  if(c==='\r'&&src[i+1]==='\n')continue;
  if(c==='\n'){row.push(token);if(row.some(Boolean))rows.push(row);row=[];token='';ended=false;continue}
  if(ended)throw Error((hubText("CSV sınırlayıcısı noktalı virgül olmalı.","Use semicolons as CSV delimiters.")));
  token+=c;
 }
 if(quoted)throw Error((hubText("CSV tırnağı kapanmamış.","Missing closing quote in CSV.")));
 row.push(token);if(row.some(Boolean))rows.push(row);return rows;
}
function importRows(raw){
 const table=csvFields(raw.trim().replace(/^\uFEFF/,''));
 if(table.shift()?.join(';')!=='referans;tarih;para;yön;tutar;açıklama')throw Error((hubText("Başlıklar eşleşmiyor.","The column headers do not match.")));
 if(!table.length||table.length>200)throw Error((hubText("1–200 kayıt gerekli.","Use 1 to 200 records.")));
 if(table.some(row=>row.length!==6))throw Error((hubText("Her satırda 6 alan olmalı.","Each row must have six fields.")));
 return table.map(([reference,date,currency,dir,amount,title])=>{
  const direction={giriş:'in',çıkış:'out'}[dir];
  if(!/^[A-Za-z0-9_.:-]{1,80}$/.test(reference)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!(currency in currencies)||!direction||!title||title.length>150)throw Error((hubText("Geçersiz CSV satırı:","Invalid CSV row:")+" ")+reference);
  return {reference,date,currency,direction,amount:cashInput(amount),title};
 });
}
Object.assign(commands,{
 ledgerImport:()=>{
  ledgerRequestKey=makeKey();
  showDialog((hubText("CSV önizle","Preview CSV")),("<p>"+hubText("Excel’den UTF-8, noktalı virgüllü CSV olarak kaydedin. Yön: giriş veya çıkış. Referans her hareket için benzersiz olmalı.","Save as UTF-8 semicolon-delimited CSV. Use giriş or çıkış in the direction column. Each transaction needs a unique reference.")+"</p><code>referans;tarih;para;yön;tutar;açıklama</code><label>"+hubText("CSV metni","CSV text")+"<textarea name=\"csv\" rows=\"7\" maxlength=\"75000\" required></textarea></label><p class=\"importPreview\" role=\"status\"></p>"),(hubText("Önizle","Preview")));
  let preview=null;
  form(v=>{
   try{
    if(preview?.raw===v.csv){ledgerMutation('ledgerImport',{rows:preview.rows});return;}
    const rows=importRows(v.csv);preview={raw:v.csv,rows};const known=new Set(ledgerData.book.entries.filter(e=>e.kind==='import').map(e=>e.reference));
    const distinct=new Set(rows.map(x=>x.reference));
    $('.importPreview').textContent=rows.length+(" "+hubText("satır ·","rows ·")+" ")+distinct.size+(" "+hubText("farklı referans ·","distinct references ·")+" ")+[...distinct].filter(x=>known.has(x)).length+(" "+hubText("mevcut. Henüz kayıt yok. İlk satır:","already exist. Nothing has been saved yet. First row:")+" ")+rows[0].title+' · '+cashFmt(Number(rows[0].amount),rows[0].currency);
    $('#entry [type=submit]').textContent=(hubText("Deftere aktar","Import into ledger"));$('.formError').textContent='';
   }catch(e){$('.formError').textContent=e.message}
  });
 },
 ledgerExport:()=>{
  const sep=';';
  const scrub=s=>/^[=+\-@\t\r]/.test(s)?'\''+s:s;
  const lines=['referans;tarih;para;yön;tutar;açıklama',...ledgerData.book.entries.map(e=>[e.id,e.date,e.currency,e.delta>0?'giriş':'çıkış',(Math.abs(e.delta)/100).toFixed(2).replace('.',','),scrub(e.title)].map(csvQuote).join(sep))];
  showDialog((hubText("Excel uyumlu CSV","Excel-compatible CSV")),("<p>"+hubText("Defterin hareket dökümü. Metni kopyalayıp UTF-8 .csv dosyası olarak kaydedebilirsiniz. Bu dışa aktarım bir yedek yerine geçmez.","Copy the transaction list and save it as a UTF-8 .csv file. This export is not a backup.")+"</p><label>"+hubText("CSV metni","CSV text")+"<textarea rows=\"10\" readonly>")+esc(lines.join('\n'))+'</textarea></label>',null);
 },
});

let selectedCashDay='';
const localMonth=d=>d.today.slice(0,7);
const keyDate=(date,status)=>date+'|'+status;
function calendarStatus(p,d){return p.booked?'booked':p.effective===p.amount?'confirmed':p.direction==='in'?'incoming':'outgoing'}
function showLedgerCalendar(d){
 const year=Number(ledgerMonth.slice(0,4)),month=Number(ledgerMonth.slice(5,7));
 if(!year||!month)return ledgerPlans(d,true);
 const max=new Date(Date.UTC(year,month,0)).getUTCDate();
 const before=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
 const asKey=n=>ledgerMonth+'-'+String(n).padStart(2,'0');
 if(!selectedCashDay.startsWith(ledgerMonth+'-'))selectedCashDay=localMonth(d)===ledgerMonth?d.today:asKey(1);
 const m=new Intl.DateTimeFormat(hubLocale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month-1,1)));
 const plans=d.book.plans.filter(p=>p.currency===ledgerCurrency&&matches(p.title,p.category,planState(p)));
 const marker=(n,dir)=>n?'<span class="calChip '+dir+'" aria-hidden="true">'+n+'</span>':'';
 const grid=Array.from({length:before+max},(_,i)=>{
  const n=i-before+1;if(n<1)return '<span class="calEmpty" aria-hidden="true"></span>';
  const day=asKey(n),items=plans.filter(p=>p.date===day),groups={outgoing:0,incoming:0,booked:0,confirmed:0};
  for(const p of items)groups[calendarStatus(p,d)]++;
  const counts=Object.keys(groups).map((k,j)=>groups[k]?groups[k]+' '+[(hubText("ödeme planı","payment plans")),(hubText("tahsilat planı","receipt plans")),(hubText("teyit bekleyen ödeme","payments awaiting confirmation")),(hubText("kapanmış plan","closed plans"))][j]:'').filter(Boolean);
  return '<button type="button" class="calDay" data-do="ledgerDay" data-id="'+day+'" aria-pressed="'+(day===selectedCashDay)+'" '+(day===d.today?'aria-current="date" ':'')+'aria-label="'+day+(counts.length?', '+counts.join(', '):(hubText(", plan yok",", no plans")))+'"><span>'+n+'</span><span class="calMarks">'+Object.keys(groups).map(k=>marker(groups[k],k)).join('')+'</span></button>';
 }).join('');
 const items=plans.filter(p=>p.date===selectedCashDay);
 const moves=d.book.entries.filter(e=>e.currency===ledgerCurrency&&e.date===selectedCashDay&&e.confirmed&&!['reversal','correction'].includes(e.kind));
 return '<section class="glass cashPanel"><div class="cashHead"><h2>'+esc(m)+("</h2><div class=\"cashActions\"><button class=\"link calMove\" aria-label=\""+hubText("Önceki ay","Previous month")+"\" data-do=\"ledgerMonthMove\" data-id=\"-1\">‹</button><button class=\"link\" data-do=\"ledgerToday\">"+hubText("Bugün","Today")+"</button><button class=\"link calMove\" aria-label=\""+hubText("Sonraki ay","Next month")+"\" data-do=\"ledgerMonthMove\" data-id=\"1\">›</button></div></div>")+
 '<div class="calWeek" aria-hidden="true">'+[(hubText("Pzt","Mon")),(hubText("Sal","Tue")),(hubText("Çar","Wed")),(hubText("Per","Thu")),(hubText("Cum","Fri")),(hubText("Cmt","Sat")),(hubText("Paz","Sun"))].map(s=>'<span>'+s+'</span>').join('')+("</div><div class=\"calGrid\" aria-label=\""+hubText("Aylık takvim","Monthly calendar")+"\">")+grid+("</div><p class=\"calLegend\"><span>"+hubText("○ Ödeme","○ Payments")+"</span><span>"+hubText("＋ Tahsilat","＋ Receipts")+"</span><span>"+hubText("◐ Teyit bekliyor","◐ Awaiting confirmation")+"</span><span>"+hubText("✓ Kapandı","✓ Closed")+"</span></p></section>")+
 '<section class="glass cashPanel"><div class="cashHead"><h2 id="cashSelectedHeading">'+esc(selectedCashDay)+'</h2>'+actionButton('ledgerAdd',(hubText("Plan ekle","Add plan")))+("</div><h3>"+hubText("Vade ve plan durumu","Due dates and plan status")+"</h3>")+
 (items.length?items.map(p=>'<article class="cashRow"><div><strong>'+esc(p.title)+'</strong><span>'+esc(planState(p))+(p.detail?(" "+hubText("· Belge:","· Document:")+" ")+esc(p.detail):'')+'</span></div><b>'+cashFmt(p.amount,p.currency)+'</b></article>').join(''):("<p class=\"hint\">"+hubText("Bu güne plan konmamış.","No plans scheduled for this day.")+"</p>"))+
 ("<h3 class=\"calRecorded\">"+hubText("Teyitli nakit hareketleri","Confirmed cash transactions")+"</h3>")+
 (moves.length?moves.map(e=>'<article class="cashRow"><div><strong>'+esc(e.title)+'</strong><span>'+esc(journalNames[e.kind]||e.kind)+'</span></div><b class="'+(e.delta>0?'gain':'loss')+'">'+cashFmt(e.delta,e.currency)+'</b></article>').join(''):("<p class=\"hint\">"+hubText("Bu gün teyitli hareket yok.","No confirmed transactions on this day.")+"</p>"))+'</section>';
}
function focusCal(day,selector){
 renderFinance(true);
 if(selector)$(selector)?.focus({preventScroll:true});
 else Array.from(document.querySelectorAll('[data-do=ledgerDay]')).find(e=>e.dataset.id===day)?.focus({preventScroll:true});
}
function moveLedgerDay(day,units){
 const d=new Date(day+'T00:00:00Z');
 if(!Number.isFinite(+d))return;
 d.setUTCDate(d.getUTCDate()+units);const k=d.toISOString().slice(0,10);
 if(k<'2000-01-01'||k>'2199-12-31')return;
 selectedCashDay=k;ledgerMonth=k.slice(0,7);focusCal(k);
}
Object.assign(commands,{
 ledgerDay:id=>{selectedCashDay=id;focusCal(id)},
 ledgerToday:()=>{ledgerMonth=localMonth(ledgerData);selectedCashDay=ledgerData.today;focusCal(selectedCashDay,'[data-do=ledgerToday]')},
 ledgerMonthMove:id=>{const prior=new Date(ledgerMonth+'-01T00:00:00Z');prior.setUTCMonth(prior.getUTCMonth()+Number(id));const month=prior.toISOString().slice(0,7);if(month<'2000-01'||month>'2199-12')return;ledgerMonth=month;selectedCashDay=month+'-01';focusCal(selectedCashDay,'[data-do=ledgerMonthMove][data-id="'+id+'"]')}
});
document.addEventListener('keydown',e=>{
 if(!financeOpen||ledgerTab!=='calendar'||e.altKey||e.ctrlKey||e.metaKey||!e.target.matches?.('[data-do=ledgerDay]'))return;
 const units=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7})[e.key];if(!units)return;
 e.preventDefault();moveLedgerDay(e.target.dataset.id,units);
});
