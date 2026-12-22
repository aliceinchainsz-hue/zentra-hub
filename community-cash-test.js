const q=s=>document.querySelector(s);
async function until(p){for(let i=0;i<120;i++){if(await p())return;await new Promise(r=>setTimeout(r,50));}throw Error("Cash UI timeout: "+[q("#entry .formError")?.textContent,q("#financeTitle")?.textContent,busy,financeOpen,ledgerTab,q('#financeBody')?.textContent?.slice(0,150),q("#entry [name=currency]")?.value].join("|"));}
const password='Synthetic cash fixture 73';
if(!(await send({op:'authSetup',username:'cash-check',password,confirmation:password})).ok)throw Error('Setup failed');
locked=false;revealPano();await until(()=>!q('.shell').hidden);await refresh();await new Promise(r=>setTimeout(r,500));q('#ledgerLink').click();await until(()=>financeOpen); await until(()=>ledgerData); const old=await send({op:'ledgerOpen',key:makeKey(),TRY:'100',USD:'0',EUR:'0'});if(!old.ok)throw Error('Opening fixture failed');ledgerOnData(old);
await until(()=>q('[data-do=ledgerDeposit]'));
const addCash=q("[data-do=ledgerDeposit]"), cashCard=addCash.closest(".fdBalanceHero");
await Promise.all(document.getAnimations().filter(a=>a.animationName==="fdFocusOpen").map(a=>a.finished.catch(()=>{})));
const box=addCash.getBoundingClientRect(), parent=cashCard.getBoundingClientRect();
if(box.width<50||box.height<23||box.left<parent.left-1||box.right>parent.right+1||box.top<parent.top-1||box.bottom>parent.bottom+1||addCash.scrollWidth>addCash.clientWidth+1||!addCash.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))throw Error("Cash deposit button clipped or covered: "+JSON.stringify({box,parent,width:innerWidth,height:innerHeight}));
addCash.focus();if(document.activeElement!==addCash)throw Error("Cash deposit button cannot receive keyboard focus");
async function submit(amount){q('[data-do=ledgerDeposit]').click();q('#entry [name=title]').value='Synthetic cash';q('#entry [name=amount]').value=amount;q('#entry [type=submit]').click();}
await submit('120,50');await until(()=>q('#financeTitle')?.textContent===cashFmt(12150,'TRY'));
const r=await send({op:'ledgerRead'});if(r.balance.TRY!==12150||r.book.opening.TRY!==100||r.book.entries.length!==1||r.book.entries[0].kind!=='received'||!r.book.entries[0].confirmed||r.book.plans.length)throw Error('Invalid persisted movement');
q('[data-do=ledgerTab][data-id=journal]').click();
await until(()=>q('#financeBody').textContent.includes('Synthetic cash'));
q('[data-do=ledgerTab][data-id=overview]').click();
await submit('0');await until(()=>q('#entry .formError')?.textContent?.trim());
if((await send({op:'ledgerRead'})).book.entries.length!==1)throw Error('Zero amount mutated ledger');
const req={op:'ledgerDeposit',key:makeKey(),title:'Synthetic concurrent USD',currency:'USD',amount:'250'};
const duplicate=await Promise.all([send(req),send(req)]);
const usd=await send({op:'ledgerRead'});
if(!duplicate.every(x=>x.ok)||usd.book.entries.length!==2||usd.balance.USD!==250||usd.balance.TRY!==12150)throw Error('Concurrency or ISO currency isolation failed');
return ['Confirmed cash entry through native UI','Zero amount rejected','Confirmed receipt visible in journal','Same-request concurrency and independent USD balance preserved'];
