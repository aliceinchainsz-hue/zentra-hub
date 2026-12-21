const state=await send({op:'authStatus'});
if(!state.ok)throw Error('Could not read clean test account state');
const username='restore-check',password='Restore profile sample 29!';
const auth=state.setup?await send({op:'authSetup',username,password,confirmation:password}):await send({op:'authLogin',username,password});
if(!auth.ok)throw Error('Restore test account did not open');
const work=await send({op:'read'}), books=await send({op:'ledgerRead'});
if(!work.ok||!work.data.projects.some(p=>p.name==='Proje Türkçe kalır')||work.data.milestones.length!==1)throw Error('Board backup was not restored');
if(!books.ok||books.balance.TRY!==12050||books.book.entries.length!==1||books.book.entries[0].title!=='Sentetik satır')throw Error('Ledger backup was not restored');
return ['fresh local restore account','board snapshot accepts restored project and milestone','ledger snapshot retains transaction and 12050 minor units'];
