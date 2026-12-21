
const first=await send({op:"authStatus"}); if(first.setup||first.username!=="yerel-deneme")throw Error("Local account not persisted");
if(!document.querySelector("#localUserWrap").hidden)throw Error("Sign-in should not show setup-only field");
const login=await send({op:"authLogin",username:"yerel-deneme",password:"Zentra test passphrase 19! only"});if(!login.ok)throw Error("Reopen login failed");
locked=false;revealPano();await new Promise(r=>setTimeout(r,420));await refresh();
if(!data.tasks.some(x=>x.id==="ai-e87ca79938fd4efe-a3b270f03cb2c0ea".replace(/-/g,"").replace(/^ai/,"ai-")))throw Error("Task not persisted");
if(data.milestones.length!==1||data.notes.length!==0)throw Error("Milestone not persisted");
return ["local account persisted","normal login works","task and milestone stored after reopen","notes untouched"];
