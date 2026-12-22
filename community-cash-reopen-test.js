const password='Synthetic cash fixture 73';
if(!(await send({op:'authLogin',username:'cash-check',password})).ok)throw Error('Fresh process could not enter test account');
const r=await send({op:'ledgerRead'});
if(r.balance.TRY!==12150||r.balance.USD!==250||r.book.opening.TRY!==100||r.book.entries.length!==2)throw Error('Cash movements not persisted across reopen');
return ['Fresh process read both confirmed cash entries and original opening balance'];
