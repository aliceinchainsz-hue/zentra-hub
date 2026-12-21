const fs = require("fs"), path = require("path");
process.chdir(__dirname);
// Keep embedded assets byte-identical across Windows and Unix checkouts.
const read=f=>fs.readFileSync(f,"utf8").replace(/\r\n/g,"\n");
const inline=(mime,s)=>'data:'+mime+';base64,'+Buffer.from(s).toString("base64");
const html=read("shell.html").replace("/*STYLE*/",()=>read("style.css")+read("glass.css")+read("ledger.css")+read("icons.css"))
.replace("LANDSCAPE",()=>inline('image/svg+xml',require("./smoke.cjs")))
.replaceAll("LOGO",()=>inline('image/svg+xml',read("mark.svg"))).replace("/*JS*/",()=>read("i18n.js")+read("icons.js")+read("app.js")+read("ledger.js")+read("manager.js")+read("room.js"));
fs.writeFileSync("index.html",html);
console.log(html.length+" chars");
