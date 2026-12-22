
let financeOpen=false;
const financeTabLens=document.createElement('span');
financeTabLens.className='selectionLens';
financeTabLens.dataset.lens='finance';
financeTabLens.setAttribute('aria-hidden','true');
let financeLensFrame=0;
function queueFinanceLens(){
 if(financeLensFrame)return;
 financeLensFrame=requestAnimationFrame(()=>{
  financeLensFrame=0;
  if(!financeOpen)return;
  const nav=financeTabLens.parentElement;
  if(nav)moveLens(financeTabLens,nav,nav.querySelector('[aria-pressed="true"]'));
 });
}
window.addEventListener('resize',queueFinanceLens);
const fr=document.getElementById('financeRoom'),fbody=document.getElementById('financeBody'),panoShell=$('.shell');
function focusableScrollAreas(parent){
 for(const block of parent.querySelectorAll('.scroller'))if(!block.hasAttribute('tabindex')){
   block.tabIndex=0;
   block.setAttribute('role','region');
   block.setAttribute('aria-label',block.id==='managerScroll'?(hubText("Görev ve karar listesi","Task and decision list")):block.id==='overview'?(hubText("Görev ayrıntıları","Task details")):block.id==='history'||block.id==='feed'?(hubText("Gelişmeler","Updates")):block.id==='noteList'?(hubText("Not listesi","Note list")):block.id==='reading'?(hubText("Notun içeriği","Note content")):(hubText("Kaydırılabilir liste","Scrollable list")));
 }
}
const fMoney=(amount)=>cashFmt(amount,ledgerCurrency);
const fDate=date=>new Intl.DateTimeFormat(hubLocale,{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
function financeChart(d){
 const b=d.book,c=ledgerCurrency,t=d.today;
 const before=Array.from({length:5},(_,i)=>shiftDay(t,Math.round((i-4)*financePeriod/4)));const after=[t,shiftDay(t,Math.round(financePeriod/4)),shiftDay(t,Math.round(financePeriod/2)),shiftDay(t,Math.round(financePeriod*.75)),shiftDay(t,financePeriod)];
 const historic=before.map(day=>b.entries.filter(e=>e.currency===c&&e.date<=day).reduce((sum,e)=>sum+e.delta,b.opening[c]||0));
 // Forecast starts at dated cash; future-dated recorded items enter on their date; booked plans are already in entries.
 const projected=after.map(day=>historic.at(-1)+b.entries.filter(e=>e.currency===c&&e.date>t&&e.date<=day).reduce((sum,e)=>sum+e.delta,0)+b.plans.filter(p=>p.currency===c&&!p.booked&&p.date<=day).reduce((sum,p)=>sum+(p.direction==='in'?1:-1)*(p.amount-p.effective),0));
 const data=historic.concat(projected),lo=Math.min(0,...data),hi=Math.max(1,...data),span=Math.max(hi-lo,100);
 const fx=i=>48+i*67,fy=v=>179-(v-lo)/span*146;
 const actual=historic.map((v,i)=>[fx(i),fy(v)]),planned=projected.map((v,i)=>[fx(i+4),fy(v)]);
 const line=pts=>pts.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ');
 const area=line(actual)+' L'+fx(4)+' 180 L'+fx(0)+' 180Z';
 const mark=actual.at(-1);
 return ("<svg viewBox=\"0 0 640 208\" preserveAspectRatio=\"none\" role=\"img\" aria-labelledby=\"cashChartLabel\"><title id=\"cashChartLabel\">"+hubText("Kayıtlı ve planlanan","Recorded and projected")+" ")+esc(currencies[c])+(" "+hubText("bakiyesi. Bugün","balance. Today")+" ")+fMoney(historic.at(-1))+'; '+financePeriod+(" "+hubText("gün sonra","days later")+" ")+fMoney(projected.at(-1))+'.</title><defs><linearGradient id="cashShade" x2="0%" y2="100%"><stop stop-color="#81abd9" stop-opacity=".43"/><stop offset="1" stop-color="#81abd9" stop-opacity=".025"/></linearGradient></defs><path d="M48 35H592 M48 83H592 M48 131H592 M48 179H592" fill="none" stroke="#cadbd4" opacity=".23"/><path class="fArea" d="'+area+'" fill="url(#cashShade)"/><path class="fStroke" pathLength="1" d="'+line(actual)+'" fill="none" stroke="#a7cfff" stroke-width="2.6" vector-effect="non-scaling-stroke"/><path d="'+line(planned)+'" fill="none" stroke="#a7cfff" stroke-width="2.2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/><line x1="'+mark[0]+'" x2="'+mark[0]+'" y1="24" y2="181" stroke="#dbe9e0" opacity=".35" stroke-dasharray="3 4"/><circle cx="'+mark[0]+'" cy="'+mark[1]+'" r="4.5" fill="#f4debd"/><text x="48" y="200" fill="#eee7db" font-size="12">'+fDate(before[0])+'</text><text x="'+(fx(4)-17)+("\" y=\"200\" fill=\"#eef9ed\" font-size=\"12\">"+hubText("Bugün","Today")+"</text><text text-anchor=\"end\" x=\"592\" y=\"200\" fill=\"#e8e1c5\" font-size=\"12\">")+fDate(after.at(-1))+'</text></svg>';
}
function shiftDay(s,n){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function financeOverview(d){
 const plans=d.book.plans.filter(p=>p.currency===ledgerCurrency&&p.effective<p.amount).sort((a,b)=>Number(b.booked)-Number(a.booked)||a.date.localeCompare(b.date));
 const pending=plans.filter(p=>p.booked).length,late=plans.filter(p=>!p.booked&&p.date<d.today).length;
 const manual=d.book.usdTry&&d.book.eurTry;
 const total=manual?d.balance.TRY+Number(d.book.usdTry)*d.balance.USD+Number(d.book.eurTry)*d.balance.EUR:null;
 return ("<div class=\"financeHeroGrid\"><section class=\"glass financeHeroCard\" aria-labelledby=\"financeTitle\"><span class=\"financeEyebrow\">"+hubText("Kayıtlı kasa ·","Recorded cash ·")+" ")+esc(currencies[ledgerCurrency])+'</span><h1 id="financeTitle" tabindex="-1">'+fMoney(d.balance[ledgerCurrency])+("</h1><div class=\"financeFigures\"><div><span>"+hubText("Teyitli","Confirmed")+"</span><b>")+fMoney(d.confirmed[ledgerCurrency])+("</b></div><div><span>"+hubText("Tüm açık planlar dahil","Includes all open plans")+"</span><b>")+fMoney(d.planned[ledgerCurrency])+'</b></div></div><div class="financeGraph">'+financeChart(d)+("</div><div class=\"financeLegend\"><span>"+hubText("— Kayıtlı bakiye","— Recorded balance")+"</span><span>"+hubText("┄ 28 günlük plan","┄ 28-day forecast")+"</span><span>"+hubText("Gerçek transfer yapılmaz","No money is transferred")+"</span></div></section><section class=\"glass financeSummary\"><h2>"+hubText("Kasa özeti","Cash summary")+"</h2><div class=\"financeFigures\"><div><span>"+hubText("Teyit bekliyor","Awaiting confirmation")+"</span><b>")+pending+("</b></div><div><span>"+hubText("Vadesi geçmiş","Overdue")+"</span><b>")+late+("</b></div></div><div class=\"financeBreak\"></div><h2>"+hubText("Yaklaşan ve açık","Upcoming and open")+"</h2><div class=\"financeNear\" tabindex=\"0\" role=\"region\" aria-label=\""+hubText("Yaklaşan ve açık planlar","Upcoming and open plans")+"\">")+(plans.length?plans.slice(0,5).map(p=>'<div class="financeNearItem"><b>'+esc(p.title)+'</b><b>'+fMoney(p.amount-p.effective)+'</b><small>'+esc(fDate(p.date))+' · '+esc(planState(p))+'</small></div>').join(''):("<p>"+hubText("Açık plan yok.","No open plans.")+"</p>"))+'</div><div class="financeActions">'+actionButton('ledgerPlans',(hubText("Planları aç","Open plans")))+(!Object.keys(d.book.opening).length?actionButton('ledgerOpening',(hubText("Açılış bakiyesi","Opening balance"))):'')+'</div><div class="financeBreak"></div><p>'+(total===null?(hubText("Birleşik karşılık için manuel kur gerekli.","Enter exchange rates to see a combined total.")):(hubText("Manuel kurla yaklaşık","Estimated at manual rates")+" ")+cashFmt(total,'TRY'))+'</p></section></div>';
}
function renderFinance(preserve=false){
 if(!financeOpen)return;
 const pos=preserve?fbody.scrollTop:0,active=document.activeElement;
 const d=ledgerData;
 const header=$('#financeHeader');
 if(!header.firstElementChild){
  header.innerHTML='<button type="button" class="financeBack" id="financeBack" data-do="financeBack">'+icon('back',16)+(hubText("Panoya dön","Back to dashboard")+"</button><nav class=\"financeTabs\" aria-label=\""+hubText("Muhasebe bölümleri","Accounting sections")+"\">")+Object.entries(ledgerNames).map(([k,n])=>'<button type="button" aria-pressed="false" data-do="ledgerTab" data-id="'+k+'">'+n+'</button>').join('')+("</nav><div class=\"financeTopControls\"><label class=\"fdSearchWrap\"><span aria-hidden=\"true\">⌕</span><input id=\"fdSearch\" type=\"search\" placeholder=\""+hubText("Hareketlerde ara","Search transactions")+"\" aria-label=\""+hubText("Son hareketlerde ara","Search recent transactions")+"\"></label><select id=\"ledgerCurrency\" aria-label=\""+hubText("Muhasebe para birimi","Accounting currency")+"\">")+options(currencies,ledgerCurrency)+("</select><input id=\"ledgerMonth\" type=\"month\" aria-label=\""+hubText("Rapor ayı","Reporting month")+"\" hidden><button type=\"button\" data-do=\"ledgerAdd\">")+icon('plus',14)+("Plan</button><span class=\"fdProfile\" title=\""+hubText("Yerel yönetici hesabı","Local administrator account")+"\"><b aria-hidden=\"true\">●</b><span>"+hubText("Yerel hesap","Local account")+"</span></span></div>");
  header.querySelector('.financeTabs').prepend(financeTabLens);
 }
 for(const b of header.querySelectorAll('[data-do=ledgerTab]'))b.setAttribute('aria-pressed',String(b.dataset.id===ledgerTab));
 const cur=$('#ledgerCurrency'),month=$('#ledgerMonth');
 if(cur.value!==ledgerCurrency)cur.value=ledgerCurrency;
 month.hidden=ledgerTab!=='reports';
 if(month.value!==ledgerMonth)month.value=ledgerMonth;

 fbody.innerHTML=!d?("<section class=\"glass cashPanel\"><p>"+hubText("Defter açılıyor…","Opening ledger…")+"</p></section>"):ledgerTab==='overview'?financeRoomOverview(d):'<div class="financePages '+(ledgerTab==='calendar'?'financeCalendarLayout':'')+'">'+({plans:ledgerPlans,calendar:showLedgerCalendar,journal:ledgerJournal,reports:ledgerReports,settings:ledgerSettings})[ledgerTab](d)+'</div>';
 fbody.scrollTop=pos;
 queueFinanceLens();
 if(active&&!active.isConnected&&!editor.open&&!confirmBox.open)restoreControl(active,fr);
}
function enterFinance(){
 if(financeOpen||locked)return;
 financeOpen=true;panoShell.hidden=true;panoShell.inert=true;fr.hidden=false;renderFinance();
 $('#financeBack').focus({preventScroll:true});readLedger();
}
function closeFinance(){
 if(!financeOpen||editor.open||confirmBox.open)return;
 financeOpen=false;fr.hidden=true;panoShell.inert=false;panoShell.hidden=false;queueSelections();$('#ledgerLink').focus({preventScroll:true});
}
Object.assign(commands,{
 ledger:enterFinance,financeBack:closeFinance,
 ledgerTab:id=>{if(!(id in ledgerNames)||id===ledgerTab)return;ledgerTab=id;renderFinance()}
});
document.addEventListener('keydown',e=>{
 if(!financeOpen||editor.open||confirmBox.open)return;
 if(e.key==='Escape'){e.preventDefault();closeFinance()}
 if(e.ctrlKey&&(e.key==='n'||e.key==='N')){e.preventDefault();ledgerPlanForm()}
});

let financePeriod=28;
const financeSwatches=['#a7cfff','#b5a3ce','#8ebdbb','#c0a6a9','#879fbf'];
function financeDistribution(d){
 const c=ledgerCurrency,start=shiftDay(d.today,1-financePeriod),totals=new Map();
 for(const e of d.book.entries)if(e.currency===c&&e.confirmed&&e.delta<0&&['paid','commission','import'].includes(e.kind)&&e.date>=start&&e.date<=d.today){
  const k=e.category?.trim()||(hubText("Kategorisiz","Uncategorized"));totals.set(k,(totals.get(k)||0)-e.delta)
 }
 let groups=[...totals].sort((a,b)=>b[1]-a[1]);if(groups.length>5)groups=groups.slice(0,4).concat([[(hubText("Diğer","Other")),groups.slice(4).reduce((sum,x)=>sum+x[1],0)]]);
 const total=groups.reduce((sum,x)=>sum+x[1],0),circ=301.59;let used=0;
 const arcs=groups.map(([k,value],i)=>{const distance=value/total*circ, gap=groups.length>1?Math.min(3,distance*.26):0;const offset=used;used+=distance;
 return '<circle class="fArc" style="--wait:'+(120+i*60)+'ms;--length:'+(distance-gap)+'px;--circ:'+circ+'px" cx="60" cy="60" r="48" stroke="'+financeSwatches[i]+'" stroke-dasharray="'+(distance-gap)+' '+circ+'" stroke-dashoffset="'+(-offset)+'"/>'}).join('');
 return ("<section class=\"finGlass fDistribution\" aria-labelledby=\"distTitle\"><div class=\"fTitleRow\"><div><h2 id=\"distTitle\">"+hubText("Gider dağılımı","Expense breakdown")+"</h2><small>"+hubText("Son","Last")+" ")+financePeriod+(" "+hubText("gün · Teyitli brüt gider","days · Confirmed gross expenses")+"</small></div></div>")+(total?'<div class="fDistBody"><div class="fRing"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="fRingTrack" cx="60" cy="60" r="48"/>'+arcs+'</svg><strong>'+groups.length+("<small>"+hubText("kategori grubu","category groups")+"</small></strong></div><div class=\"fDistLabels\">")+groups.map(([k,v],i)=>'<div><i style="--tone:'+financeSwatches[i]+'"></i><span title="'+esc(k)+'">'+esc(k)+'</span><b>%'+Math.round(v/total*100)+'</b></div>').join('')+'</div></div>':("<div class=\"fDistributionEmpty\">"+hubText("Bu dönemde teyitli gider yok.","No confirmed expenses in this period.")+"</div>"))+'</section>';
}
function financeHistory(d){
 const entries=d.book.entries.filter(e=>e.currency===ledgerCurrency).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
 return ("<section class=\"finGlass fHistory\" aria-labelledby=\"fHistoryTitle\"><div class=\"fTitleRow\"><div><h2 id=\"fHistoryTitle\">"+hubText("Son hareketler","Recent transactions")+"</h2></div><button type=\"button\" data-do=\"ledgerTab\" data-id=\"journal\">"+hubText("Tüm hareketler","All transactions")+" ")+icon('forward',13)+'</button></div>'+(entries.length?("<table><thead><tr><th>"+hubText("Hareket","Transaction")+"</th><th>"+hubText("Tarih","Date")+"</th><th>"+hubText("Durum","Status")+"</th><th>"+hubText("Tutar","Amount")+"</th></tr></thead><tbody>")+entries.map(e=>'<tr><td title="'+esc(e.title)+'">'+esc(e.title)+'</td><td>'+esc(fDate(e.date))+'</td><td>'+esc(!e.confirmed?(hubText("Teyit bekliyor","Awaiting confirmation")):journalNames[e.kind]||e.kind)+'</td><td class="'+(e.delta>0?'gain':'loss')+'">'+fMoney(e.delta)+'</td></tr>').join('')+'</tbody></table>':("<p>"+hubText("Bu para biriminde henüz hareket yok.","No transactions in this currency yet.")+"</p>"))+'</section>';
}
function financeRoomOverview(d){
 const c=ledgerCurrency,b=d.book,plans=b.plans.filter(p=>p.currency===c&&p.effective<p.amount);
 const latest=plans.filter(p=>!p.booked).sort((a,z)=>a.date.localeCompare(z.date))[0],pending=plans.filter(p=>p.booked).length,late=plans.filter(p=>!p.booked&&p.date<d.today).length;
 return ("<div class=\"financeHeroGrid fDashboard\"><section class=\"finGlass fHeroPair\"><div class=\"fBalance\"><span class=\"financeEyebrow\">"+hubText("Kayıtlı kasa ·","Recorded cash ·")+" ")+esc(currencies[c])+'</span><h1 id="financeTitle" tabindex="-1">'+fMoney(d.balance[c])+("</h1><div class=\"financeFigures\"><div><span>"+hubText("Teyitli","Confirmed")+"</span><b>")+fMoney(d.confirmed[c])+("</b></div></div></div><div class=\"fForecast\"><span class=\"financeEyebrow\">"+hubText("Açık planlar sonrası","After open plans")+"</span><h2>")+fMoney(d.planned[c])+'</h2><small>'+pending+(" "+hubText("teyit bekliyor ·","awaiting confirmation ·")+" ")+late+(" "+hubText("vadesi geçmiş","overdue")+"</small>")+fSpark(d)+("</div></section><section class=\"finGlass fQuick\"><div><span class=\"financeEyebrow\">"+hubText("Sıradaki plan","Next plan")+"</span><h2 title=\"")+esc(latest?.title||'')+'">'+esc(latest?.title||(hubText("Açık plan yok","No open plans")))+'</h2>'+(latest?'<small>'+esc(fDate(latest.date))+' · '+fMoney(latest.amount-latest.effective)+'</small>':'')+'</div><div class="fQuickActions">'+actionButton('ledgerPlans',(hubText("Planlar","Plans")))+actionButton(Object.keys(b.opening).length?'ledgerAdd':'ledgerOpening',Object.keys(b.opening).length?(hubText("Yeni plan","New plan")):(hubText("Açılış bakiyesi","Opening balance")))+("</div></section><section class=\"finGlass fChart\" aria-labelledby=\"fChartTitle\"><div class=\"fTitleRow\"><div><h2 id=\"fChartTitle\">"+hubText("Kasa akışı","Cash flow")+"</h2><small>"+hubText("Kayıtlı bakiye ve planlanan hareketler","Recorded balance and projected transactions")+"</small></div><div class=\"fPeriods\" role=\"group\" aria-label=\""+hubText("Grafik dönemi","Chart period")+"\">")+[7,14,28].map(n=>'<button type="button" data-do="financePeriod" data-id="'+n+'" aria-pressed="'+(n===financePeriod)+'">'+n+(" "+hubText("gün","days")+"</button>")).join('')+'</div></div><div class="financeGraph">'+financeChart(d)+("</div><div class=\"financeLegend\"><span>"+hubText("● Kayıtlı bakiye","● Recorded balance")+"</span><span>"+hubText("╌ Planlanan","╌ Projected")+"</span></div></section>")+financeDistribution(d)+financeHistory(d)+'</div>';
}
commands.financePeriod=id=>{const n=Number(id);if(![7,14,28].includes(n)||n===financePeriod)return;financePeriod=n;renderFinance(true);requestAnimationFrame(()=>fbody.querySelector('[data-do=financePeriod][data-id="'+n+'"]')?.focus({preventScroll:true}));};

function fSpark(d){
 const c=ledgerCurrency,past=Array.from({length:8},(_,i)=>shiftDay(d.today,-(7-i)*2)),vals=past.map(t=>(d.book.opening[c]||0)+d.book.entries.filter(e=>e.currency===c&&e.date<=t).reduce((s,e)=>s+e.delta,0));
 if(!vals.every(Number.isFinite)||vals.every(v=>v===vals[0]))return '';
 const lo=Math.min(...vals),span=Math.max(...vals)-lo;
 return ("<span class=\"fSparkLabel\">"+hubText("Kayıtlı kasa · 14 gün","Recorded balance · 14 days")+"</span><svg class=\"fSpark\" viewBox=\"0 0 150 23\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><path d=\"")+vals.map((v,i)=>(i?'L':'M')+(i*21)+' '+(20-(v-lo)/span*16)).join(' ')+'" fill="none" stroke="#d7bb91" stroke-width="1.3" vector-effect="non-scaling-stroke"/></svg>';
}


let fdFilter='all';
function fdWallet(d){
 const b=d.book;
 return ("<section class=\"finGlass fdWallet\" aria-labelledby=\"walletTitle\"><h2 id=\"walletTitle\">"+hubText("Döviz kasaları","Currency balances")+"</h2><table><thead><tr><th>"+hubText("Para birimi","Currency")+"</th><th>"+hubText("Kayıtlı","Recorded")+"</th><th>"+hubText("Teyitli","Confirmed")+"</th></tr></thead><tbody>")+Object.keys(currencies).map(c=>'<tr class="'+(c===ledgerCurrency?'fdSelected':'')+'"><td><button data-do="fdCurrency" data-id="'+c+'" aria-pressed="'+(c===ledgerCurrency)+'">'+c+'</button></td><td>'+cashFmt(d.balance[c],c)+'</td><td>'+cashFmt(d.confirmed[c],c)+'</td></tr>').join('')+'</tbody></table><small>'+((b.usdTry&&b.eurTry)?(hubText("Manuel kurla yaklaşık","Estimated at manual rates")+" ")+cashFmt(d.balance.TRY+Math.round(d.balance.USD*Number(b.usdTry))+Math.round(d.balance.EUR*Number(b.eurTry)),'TRY'):(hubText("Birleşik TL karşılığı için manuel kur gerekli.","Enter exchange rates to see the combined TRY total.")))+'</small>'+(!Object.keys(b.opening).length?actionButton('ledgerOpening',(hubText("Açılış bakiyesi gir","Enter opening balance"))):'')+'</section>';
}
function fdDue(d){
 const c=ledgerCurrency, all=d.book.plans.filter(p=>p.currency===c&&p.effective<p.amount).slice().sort((a,b)=>a.date.localeCompare(b.date)), next=all.slice(0,5);
 return ("<section class=\"finGlass fdDue\" aria-labelledby=\"dueTitle\"><div class=\"fTitleRow\"><div><h2 id=\"dueTitle\">"+hubText("Açık vadeler","Outstanding balances")+"</h2><small>")+all.length+(" "+hubText("açık •","open •")+" ")+all.filter(p=>p.date<d.today).length+(" "+hubText("gecikmiş •","overdue •")+" ")+all.filter(p=>p.booked).length+(" "+hubText("teyit bekliyor","awaiting confirmation")+"</small></div>")+actionButton('ledgerPlans',(hubText("Tüm planlar","All plans")))+'</div>'+(next.length?("<table><thead><tr><th>"+hubText("Vade","Due date")+"</th><th>Plan</th><th>"+hubText("Durum","Status")+"</th><th>"+hubText("Kalan","Remaining")+" ")+c+'</th></tr></thead><tbody>'+next.map(p=>'<tr><td title="'+esc(p.date)+'">'+fDate(p.date)+'</td><td title="'+esc(p.title+' · '+(p.direction==='in'?(hubText("Tahsilat","Received")):(hubText("Ödeme","Payment"))))+'">'+(p.direction==='in'?'↙ ':'↗ ')+esc(p.title)+'</td><td>'+esc(planState(p))+'</td><td>'+fMoney(p.amount-p.effective)+'</td></tr>').join('')+'</tbody></table>':("<p>"+hubText("Açık vade yok.","No outstanding balances.")+"</p>"))+'</section>';
}
function fdHistory(d){
 const source=d.book.entries.filter(e=>e.currency===ledgerCurrency); const needle=(document.getElementById('fdSearch')?.value||'').trim().toLocaleLowerCase(hubLocale);
 const entries=source.filter(e=>!needle||[e.title,e.category,journalNames[e.kind],e.date].join(' ').toLocaleLowerCase(hubLocale).includes(needle)).filter(e=>fdFilter==='all'||(fdFilter==='pending'?!e.confirmed:fdFilter==='in'?e.delta>0:e.delta<0)).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
 return ("<section class=\"finGlass fdHistory\" aria-labelledby=\"fHistoryTitle\"><div class=\"fTitleRow\"><div><h2 id=\"fHistoryTitle\">"+hubText("Son hareketler","Recent transactions")+"</h2><small>")+source.length+(" "+hubText("kayıt ·","transactions ·")+" ")+ledgerCurrency+("</small></div><div class=\"fdTools\"><select id=\"fdFilter\" aria-label=\""+hubText("Son hareketleri filtrele","Filter recent transactions")+"\">")+options({all:(hubText("Tümü","All")),in:(hubText("Giriş","Money in")),out:(hubText("Çıkış","Money out")),pending:(hubText("Teyit bekliyor","Awaiting confirmation"))},fdFilter)+("</select><button type=\"button\" data-do=\"ledgerTab\" data-id=\"journal\">"+hubText("Defteri aç","Open ledger")+"</button></div></div>")+(entries.length?("<table><thead><tr><th>"+hubText("Hareket","Transaction")+"</th><th>"+hubText("Kategori","Category")+"</th><th>"+hubText("Tarih","Date")+"</th><th>"+hubText("Durum","Status")+"</th><th>"+hubText("Tutar","Amount")+"</th></tr></thead><tbody>")+entries.map((e,i)=>'<tr style="--row:'+i+'"><td title="'+esc(e.title)+'">'+esc(e.title)+'</td><td>'+esc(e.category||'—')+'</td><td>'+fDate(e.date)+'</td><td><span class="fdPill">'+esc(!e.confirmed?(hubText("Teyit bekliyor","Awaiting confirmation")):journalNames[e.kind]||e.kind)+'</span></td><td class="'+(e.delta>0?'gain':'loss')+'">'+(e.delta>0?'+':'')+fMoney(e.delta)+'</td></tr>').join('')+'</tbody></table>':("<p>"+hubText("Bu seçimde hareket yok.","No transactions match this selection.")+"</p>"))+'</section>';
}
function financeRoomOverview(d){
 const c=ledgerCurrency,start=shiftDay(d.today,1-financePeriod),base=d.book.entries.filter(e=>e.currency===c&&e.confirmed&&e.date>=start&&e.date<=d.today);
 const inflow=base.filter(e=>e.delta>0&&['received','import'].includes(e.kind)).reduce((s,e)=>s+e.delta,0),outflow=base.filter(e=>e.delta<0&&['paid','commission','import'].includes(e.kind)).reduce((s,e)=>s-e.delta,0);
 const limits=[[(hubText("Teyitli bakiye","Confirmed balance")),d.confirmed[c]],[(hubText("Brüt tahsilat","Gross receipts")),inflow],[(hubText("Brüt ödeme","Gross payments")),outflow],[(hubText("Açık planlar sonrası","After open plans")),d.planned[c]]];
 return ("<div class=\"fdDeck\"><section class=\"finGlass fdChart\" aria-labelledby=\"fChartTitle\"><div class=\"fTitleRow\"><div><span class=\"financeEyebrow\" id=\"fChartTitle\">"+hubText("Kasa akışı ·","Cash flow ·")+" ")+esc(currencies[c])+'</span><h1 id="financeTitle" tabindex="-1">'+fMoney(d.balance[c])+("</h1></div><div class=\"fPeriods\" role=\"group\" aria-label=\""+hubText("Grafik dönemi","Chart period")+"\">")+[7,14,28].map(n=>'<button type="button" data-do="financePeriod" data-id="'+n+'" aria-pressed="'+(n===financePeriod)+'">'+n+(" "+hubText("gün","days")+"</button>")).join('')+'</div></div><div class="fdMetrics">'+limits.map(([k,v])=>'<div><small>'+k+'</small><strong>'+fMoney(v)+'</strong></div>').join('')+'</div><div class="financeGraph">'+financeChart(d)+("</div><div class=\"financeLegend\"><span>"+hubText("━ Kayıtlı","━ Recorded")+"</span><span>"+hubText("┄ Planlanan","┄ Projected")+"</span><span>"+hubText("Tahsilat / ödeme: son","Receipts and payments: last")+" ")+financePeriod+(" "+hubText("gün, kur transferi hariç","days, excluding currency transfers")+"</span></div></section>")+fdWallet(d)+fdDue(d)+fdHistory(d)+'</div>';
}
commands.fdCurrency=id=>{
 const cur=$('#ledgerCurrency');if(!(id in currencies)||cur.value===id)return;
 cur.value=id;cur.dispatchEvent(new Event('change',{bubbles:true}));
 requestAnimationFrame(()=>fbody.querySelector('[data-do=fdCurrency][data-id="'+id+'"]')?.focus({preventScroll:true}));
};
document.addEventListener('change',e=>{if(e.target.id!=='fdFilter')return;fdFilter=e.target.value;renderFinance(true);$('#fdFilter')?.focus({preventScroll:true});});
const previousFinanceRender=renderFinance;
renderFinance=function(preserve){
 const oldView=fr.dataset.view;fr.dataset.view=ledgerTab;
 if(!fr.style.getPropertyValue('--pano-scene')){
   const scene=document.querySelector('.vista');if(scene){const style=getComputedStyle(scene);fr.style.setProperty('--pano-scene',style.backgroundImage);fr.style.setProperty('--pano-size',style.backgroundSize);fr.style.setProperty('--pano-pos',style.backgroundPosition);}
 }
 previousFinanceRender(preserve);
 if(oldView!==ledgerTab&&fbody.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   fbody.getAnimations().forEach(a=>a.cancel());
   fbody.animate([{opacity:.36,transform:'translateY(9px) scale(.987)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.82,.22,1)'});
 }
};


function fdFlow(d){
 const n=financePeriod,c=ledgerCurrency,start=shiftDay(d.today,1-n);
 const bins=Array.from({length:7},(_,i)=>({t:shiftDay(start,Math.floor(i*n/7)),in:0,out:0}));
 for(const e of d.book.entries){
   if(!e.confirmed||e.currency!==c||e.date<start||e.date>d.today)continue;
   const bin=[...bins].reverse().find(b=>e.date>=b.t);
   if(e.delta>0&&['received','import'].includes(e.kind))bin.in+=e.delta;
   if(e.delta<0&&['paid','commission','import'].includes(e.kind))bin.out-=e.delta;
 }
 const max=Math.max(1,...bins.flatMap(b=>[b.in,b.out]));
 return ("<section class=\"finGlass fdFlow\"><div class=\"fTitleRow\"><div><h2>"+hubText("Dönem istatistikleri","Period statistics")+"</h2><small>"+hubText("Teyitli tahsilat ve ödeme ·","Confirmed receipts and payments ·")+" ")+financePeriod+(" "+hubText("gün","days")+"</small></div><div class=\"fdKeys\"><span>"+hubText("Tahsilat","Received")+"</span><span>"+hubText("Ödeme","Payment")+"</span></div></div><div class=\"fdBars\" aria-label=\""+hubText("Dönem bazında tahsilat ve ödeme","Receipts and payments by period")+"\">")+bins.map((b,i)=>'<div class="fdBarGroup" style="--row:'+i+'"><div class="fdBarTrack" tabindex="0" title="'+esc(fDate(b.t)+' – '+fDate(i+1<bins.length?shiftDay(bins[i+1].t,-1):d.today)+(" "+hubText("· Tahsilat","· Receipts")+" ")+fMoney(b.in)+(" "+hubText("· Ödeme","· Payments")+" ")+fMoney(b.out))+'" aria-label="'+esc(fDate(b.t)+' – '+fDate(i+1<bins.length?shiftDay(bins[i+1].t,-1):d.today)+' tahsilat '+fMoney(b.in)+(hubText(", ödeme",", payments")+" ")+fMoney(b.out))+'"><i style="--h:'+b.in/max*100+'%"></i><i style="--h:'+b.out/max*100+'%"></i></div><small>'+fDate(b.t)+'</small></div>').join('')+'</div></section>';
}
function fdOverviewReference(d){
 const c=ledgerCurrency,start=shiftDay(d.today,1-financePeriod),base=d.book.entries.filter(e=>e.currency===c&&e.confirmed&&e.date>=start&&e.date<=d.today);
 const inflow=base.filter(e=>e.delta>0&&['received','import'].includes(e.kind)).reduce((s,e)=>s+e.delta,0),outflow=base.filter(e=>e.delta<0&&['paid','commission','import'].includes(e.kind)).reduce((s,e)=>s-e.delta,0);
 const tiles=[[(hubText("Teyitli bakiye","Confirmed balance")),d.confirmed[c]],[(hubText("Açık planlar sonrası","After open plans")),d.planned[c]],[(hubText("Brüt tahsilat","Gross receipts")),inflow],[(hubText("Brüt ödeme","Gross payments")),outflow]];
 return ("<div class=\"fdDeck fdReference\"><section class=\"finGlass fdTop\" aria-labelledby=\"financeTitle\"><div class=\"fdBalanceBlock\"><div class=\"fdBalanceHero\"><span class=\"financeEyebrow\">"+hubText("Kayıtlı kasa ·","Recorded cash ·")+" ")+esc(currencies[c])+'</span><h1 id="financeTitle" tabindex="-1">'+fMoney(d.balance[c])+'</h1>'+actionButton('ledgerDeposit',hubText("Kasaya para ekle","Add money to cash"))+'</div><div class="fdMetrics">'+tiles.map(([k,v])=>'<div><small>'+k+'</small><strong>'+fMoney(v)+'</strong></div>').join('')+("</div></div><div class=\"fdChart\"><div class=\"fTitleRow\"><h2>"+hubText("Kasa akışı","Cash flow")+"</h2><div class=\"fPeriods\" role=\"group\" aria-label=\""+hubText("Grafik dönemi","Chart period")+"\">")+[7,14,28].map(n=>'<button type="button" data-do="financePeriod" data-id="'+n+'" aria-pressed="'+(n===financePeriod)+'">'+n+' g</button>').join('')+'</div></div><div class="financeGraph">'+financeChart(d)+("</div><div class=\"financeLegend\"><span>"+hubText("━ Kayıtlı","━ Recorded")+"</span><span>"+hubText("┄ Planlanan","┄ Projected")+"</span></div></div></section>")+fdWallet(d)+fdFlow(d)+'<div class="fdSideStats">'+financeDistribution(d)+fdDue(d)+'</div>'+fdHistory(d)+'</div>';
}
financeRoomOverview=fdOverviewReference;


document.addEventListener('input',e=>{
 if(e.target.id!=='fdSearch'||!financeOpen||ledgerTab!=='overview'||!ledgerData)return;
 const history=fbody.querySelector('.fdHistory');if(history)history.outerHTML=fdHistory(ledgerData);
});
const withFinanceTheme=renderFinance;
renderFinance=function(preserve){
 withFinanceTheme(preserve);
 const search=fr.querySelector('.fdSearchWrap'); if(search)search.hidden=ledgerTab!=='overview';
 const profile=fr.querySelector('.fdProfile'); if(!profile){const host=fr.querySelector('.financeTopControls');if(host){const tag=document.createElement('span');tag.className='fdProfile';tag.title=(hubText("Yerel yönetici hesabı","Local administrator account"));tag.innerHTML='<b>A</b><span>admin</span>';host.append(tag);}}
};
