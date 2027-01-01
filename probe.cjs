const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const v=process.argv[2]||'1.1.0';assert(['0.8.0','0.9.0','1.0.0','1.1.0'].includes(v));const folder=path.join(__dirname,v),dest=path.join(__dirname,'rerun',v);fs.mkdirSync(dest,{recursive:true});
const srv=require(path.join(folder,'server.cjs')).create(),stats={version:v,kind:'Chromium desktop and touch emulation, two isolated contexts',cases:[],errors:[],external:0};
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
const mark=(id,s)=>{let info={id,...s};console.log(id,JSON.stringify(s).slice(0,190));stats.cases.push(info)};
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+srv.address().port+'/';
 const browser=await chromium.launch({channel:'chrome',headless:true});
 stats.browser=browser.version();
 try{
 const a=await browser.newPage({viewport:{width:1360,height:820}}),b=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),c=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
 for(const p of [a,b,c]){p.setDefaultTimeout(5500);p.on('pageerror',e=>stats.errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url)&&/^https?:/.test(r.url()))stats.external++});await p.goto(url)}
 const snap=async(p,name)=>{await p.screenshot({path:path.join(dest,name+'.png'),fullPage:true})};
 const button=k=>'[data-do="'+k+'"]';
 const start=async()=>{await a.click(button('new'));await a.waitForFunction(()=>role==='A'&&room.length===6&&!!state);let code=await a.evaluate(()=>room);await b.fill('#codebox',code);await b.tap(button('join'));await Promise.all([a.waitForFunction(()=>pair),b.waitForFunction(()=>pair&&role==='B')]);return code};
 let code=await start();
 await c.fill('#codebox',code);await c.tap(button('join'));await c.waitForFunction(()=>document.querySelector('#hint').textContent.includes('两席'));mark('third',{seat:await c.evaluate(()=>role),warning:await c.innerText('#hint')});
 const pad=button('flip')+'[data-v="0"]';
 let blocked=0,touched=0,sent=0,gate=null;
 await b.evaluate(()=>{window.taps=0;document.addEventListener('click',e=>{if(e.target.closest('[data-do=flip]'))window.taps++},true)});
 await b.route('**/table',async route=>{
  let data=route.request().postDataJSON();
  if(data.op==='act')sent++;
  if(data.op==='see'&&gate){let g=gate;gate=null;g();await wait(560)}
  await route.continue().catch(()=>{});
 });
 const trials=[];
 for(let i=0;i<4;i++){
  const at=await b.evaluate(()=>state.rev);
  const ready=new Promise(ok=>gate=ok);await ready;
  await b.tap(pad);await wait(735);
  const q=await b.evaluate(()=>({rev:state.rev,switch:state.ptr[0],taps:window.taps,points:Yard.score(state)}));if(q.rev===at)blocked++;
  trials.push({before:at,...q});
 }
 mark('during-poll',{delay_ms:560,clicks:await b.evaluate(()=>window.taps),sent,blocked,trials});await b.unroute('**/table');
 await a.waitForFunction(n=>state.rev===n,await b.evaluate(()=>state.rev));await a.click(button('choose'));await b.waitForFunction(()=>state?.chosen===0);await snap(b,'before-drop');
 await b.context().setOffline(true);await wait(4370);
 const beforeDrop=await b.evaluate(()=>({text:document.body.innerText.includes('已断开')||document.body.innerText.includes('未连接'),enabled:!document.querySelector('[data-do=flip]').disabled,rev:state.rev}));
 await snap(b,'offline');await b.context().setOffline(false);await b.waitForFunction(()=>!lost);await wait(550);
 mark('offline',{elapsed_ms:4370,...beforeDrop,restored:await b.evaluate(()=>[state.rev,role,state.chosen])});
 await b.reload();await b.waitForFunction(()=>state?.chosen===0);mark('reload',{state:await b.evaluate(()=>[state.rev,role,state.chosen,state.ptr.join('')])});
 const beforeConflict=await b.evaluate(()=>state.rev);
 if(await b.evaluate(()=>state.ptr[0]===0))await b.tap(pad);
 await b.waitForFunction(()=>state.ptr[0]===1);await a.waitForFunction(()=>state.ptr[0]===1);
 await b.tap(button('lock'));await a.waitForFunction(()=>state.locked);await a.click(button('go'));await b.waitForFunction(()=>state.history.length===1);
 const viewed=p=>p.evaluate(()=>({rev:state.rev,role,history:state.history.map(x=>x.no),score:Yard.score(state),route:state.ptr.join('')}));
 mark('handoff',{a:await viewed(a),b:await viewed(b)});await snap(a,'arrived');
 await b.tap(button('home'));await wait(400);
 let confirmation=await b.evaluate(()=>!!document.querySelector('dialog[open]'));
 if(confirmation){await b.click(button('leave-ok'));await wait(750)}
 await c.fill('#codebox',code);await c.tap(button('join'));await wait(900);
 const fill=await c.evaluate(()=>({joined:role==='B',turn:state?.rev??null,feedback:document.querySelector('#hint').getClientRects().length?document.querySelector('#hint').innerText:'',log:document.querySelector('#log')?.innerText??null}));
 mark('replace',{confirmation,...fill,sourceRev:(await viewed(a)).rev});await snap(c,'replacement');
 let mobileTests=[];
 for(let [width,height]of [[320,568],[360,800],[390,844],[412,915],[668,375],[844,390],[960,540],[1280,720]]){
  await a.setViewportSize({width,height});mobileTests.push(await a.evaluate(()=>({width:innerWidth,height:innerHeight,doc:document.documentElement.scrollWidth,right:Math.round(document.querySelector('.desk').getBoundingClientRect().right),baseline:Math.round(document.querySelector('.board').getBoundingClientRect().bottom),labelwrap:[...document.querySelectorAll('.stamp b')].some(e=>e.offsetHeight>parseFloat(getComputedStyle(e).lineHeight)*1.6)})))}
 mark('layout',{views:mobileTests});
 assert(!stats.external&&!stats.errors.length);fs.writeFileSync(path.join(dest,'observations.json'),JSON.stringify(stats,null,2)+'\n')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>srv.close())
