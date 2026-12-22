const q = sel => document.querySelector(sel), checks = [];
const ok = (value, name) => { if (!value) throw Error(name); checks.push(name); };
async function until(test, name) {
  for (let tries=0; tries<80; tries++) { if (test()) return; await new Promise(r=>setTimeout(r,50)); }
  throw Error(name);
}
const parts = color => color.match(/[\d.]+/g).slice(0,3).map(Number);
const linear = n => n/255 <= .04045 ? n/255/12.92 : ((n/255+.055)/1.055)**2.4;
const luminance = color => parts(color).reduce((sum,n,i)=>sum+linear(n)*[.2126,.7152,.0722][i],0);
const contrast = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const ratios = {};
await until(()=>!q('#welcomeEnter').disabled,'local setup ready');
ok(!q('#localUserWrap').hidden,'actual Windows welcome offers first account');
const pass='Synthetic-QA-'+Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x.toString(16).padStart(2,'0')).join('');
q('#localUsername').value='visual-review';
q('#authPassword').value=pass;
q('#authConfirmation').value=pass;
q('#welcomeForm').requestSubmit();
await until(()=>!q('.shell').hidden && q('#favorites button'),'native first-account flow reached dashboard');
ok(q('#welcome').hidden,'real form completed and reached dashboard');

q('#plus').click();
q('#projectIconTrigger').click();
const select=q('.ryn-icons-option[aria-pressed=true]'), idle=q('.ryn-icons-option[aria-pressed=false]');
ok(q('.ryn-icons-option .ryn-project-icon') && q('.ryn-icons-picker').contains(document.activeElement),'visible icon picker and keyboard focus');
for (const [key,option] of [['pickerIdle',idle],['pickerSelected',select]]) {
  const background=getComputedStyle(option).backgroundColor, ink=getComputedStyle(option).color;
  const stroke=getComputedStyle(option.querySelector('svg')).stroke;
  ratios[key]=Math.min(contrast(background,ink),contrast(background,stroke));
  ok(ratios[key]>=4.5,key+' labels and strokes have at least 4.5:1 contrast');
}
const option=[...document.querySelectorAll('.ryn-icons-option')].find(el=>el.getAttribute('aria-label')===projectIconLabel('code'));
option.click();
q('#entry [name=name]').value='Synthetic visual project';
q('#entry').requestSubmit();
await until(()=>data.projects.some(item=>item.name==='Synthetic visual project'&&item.icon==='code'),'selected icon persisted');
q('[data-do=projects]').click();
for (const [key,node] of [['sidebar',q('#favorites button[title="Synthetic visual project"] .pict')],['projectCard',[...document.querySelectorAll('.projectRow')].find(x=>x.textContent.includes('Synthetic visual project'))?.querySelector('.pict')]]) {
  ok(node?.querySelector('.ryn-project-icon'),key+' renders the saved icon');
  const ink=getComputedStyle(node.querySelector('svg')).stroke;
  const ends=getComputedStyle(node).backgroundImage.match(/rgb\([^)]*\)/g);
  ratios[key]=Math.min(...ends.map(end=>contrast(end,ink)));
  ok(ratios[key]>=4.5,key+' icon tile has at least 4.5:1 contrast');
}
for (const group of ['app','web','design','profiles','cloud','misc']) {
  const tile=document.createElement('span');
  tile.className='pict '+group; tile.style.display='none'; document.body.append(tile);
  const css=getComputedStyle(tile), ends=css.backgroundImage.match(/rgb\([^)]*\)/g);
  ratios['palette-'+group]=Math.min(...ends.map(end=>contrast(end,css.color)));
  tile.remove();
  ok(ratios['palette-'+group]>=4.5,group+' project icon palette remains legible');
}
const scene = style => [style.backgroundImage,style.backgroundSize,style.backgroundPosition,style.backgroundRepeat,style.top,style.left,style.right,style.bottom];
const board=scene(getComputedStyle(q('.vista')));
ok(board[0].startsWith('url("data:image/svg+xml;base64,'),'dashboard uses the abstract source scene');
q('#ledgerLink').click();
await until(()=>!q('#financeRoom').hidden && q('.financeTabs button'),'native accounting entrance rendered');
await new Promise(r=>setTimeout(r,700));
ok(q('.shell').hidden && q('.financeTabs').querySelectorAll('button').length===6,'accounting stays separate with its six tabs');
ok(JSON.stringify(scene(getComputedStyle(q('#financeRoom'),'::before')))===JSON.stringify(board),'accounting uses the exact dashboard wallpaper, position, scale and extent');
ok(getComputedStyle(q('#financeRoom'),'::after').content==='none','no independent room, photo or tint overlay');
q('#financeBack').click();
ok(!q('.shell').hidden&&q('#financeRoom').hidden,'back-to-dashboard navigation unchanged');
q('#ledgerLink').click();
await until(()=>!q('#financeRoom').hidden && q('.financeTabs button'),'accounting ready for capture');
await new Promise(r=>setTimeout(r,700));
return {checks,ratios:Object.fromEntries(Object.entries(ratios).map(([key,value])=>[key,Number(value.toFixed(2))]))};