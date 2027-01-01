'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=__dirname,uri=pathToFileURL(path.join(root,'1.1.0','station.html')).href;
const rerun=path.join(root,'rerun');fs.mkdirSync(rerun,{recursive:true});
const plans=JSON.parse(fs.readFileSync(path.join(root,'checks','1.1.0','three-shifts.json'),'utf8')).plan;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}), errors=[], external=[], rows=[];
 try{
 for (const [width,height] of [[320,568],[390,844],[412,915],[844,390]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1, reducedMotion:'reduce'});p.setDefaultTimeout(4500);
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url().slice(0,40))});
  const r={width,height,first:null,blocked:null,scores:[],arrivals:[],taps:0,maxOverflow:0,signals:[]};rows.push(r);
  const read=()=>p.evaluate(()=>({rev:state.rev,shift:state.shift,chosen:state.chosen,locked:state.locked,points:Yard.score(state),count:state.history.length,route:Yard.lane(state)+1,errors:state.errors}));
  const tap=async(k,v)=>{
   await p.locator('[data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).tap();r.taps++;
   const gap=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);r.maxOverflow=Math.max(r.maxOverflow,gap);
   if(gap>1)throw Error('Overflow '+width+' '+k+' '+gap);
  };
  await p.goto(uri);await tap('solo');await tap('choose',0);await tap('lock');await tap('go');r.blocked=await read();
  assert.equal(r.blocked.errors,1);assert.equal(r.blocked.count,0);assert.equal(r.blocked.locked,false);assert.equal(r.blocked.points,-25);assert.equal(r.blocked.chosen,0);
  await p.reload();await tap('solo');await tap('choose',0);await tap('flip',0);await tap('lock');await tap('go');r.first=await read();
  assert.equal(r.first.count,1);assert.equal(r.first.route,3);assert.equal(r.first.points,88);
  if(width===390)await p.screenshot({path:path.join(rerun,'mobile-first.png'),fullPage:true});
  await p.reload();await tap('solo');
  for(let [i,plan] of plans.entries()){
   for(const [j,t] of plan.steps.entries()){
    await tap('choose',t.id);for(const f of t.flips)await tap('flip',f);await tap('lock');await tap('go');const s=await read();
    assert.equal(s.count,j+1);assert.equal(s.route,t.goal+1);assert.equal(s.errors,0);assert.equal(s.shift,i);
    r.arrivals.push({shift:i,train:t.id,route:s.route,score:s.points});
   }
   assert.equal((await read()).points,plan.score);r.scores.push(plan.score);
   assert.equal(await p.locator('.fin h2').textContent(),'金牌调度');
   if(i<2)await tap('again');
  }
  assert.deepEqual(r.scores,[668,644,656]);await tap('again');assert.equal((await read()).shift,0);assert.equal((await read()).count,0);
  console.log('PASS',width,height,r.taps,r.scores,r.maxOverflow);await p.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 fs.writeFileSync(path.join(rerun,'mobile-run.json'),JSON.stringify({chrome:browser.version(),node:process.version,playwright:require('playwright/package.json').version,rows,errors,external},null,2));console.log('PASS 96 arrivals, 4 views, interlock -25, N37 88, no external requests');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message,e.stack);process.exitCode=1});
