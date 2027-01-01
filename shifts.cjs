const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const v=process.argv[2]||'1.1.0';assert(['1.0.0','1.1.0'].includes(v));const folder=path.join(__dirname,v),dest=path.join(__dirname,'rerun',v);fs.mkdirSync(dest,{recursive:true});
const srv=require(path.join(folder,'server.cjs')).create();
const Y=require(path.join(folder,'rules.js'));
function best(q,ptr=[0,0,0],score=0,steps=[]){
 if(!q.length)return {score,steps};
 let plan=null;
 for(let i=0;i<Math.min(q.length,2);i++){
  let t=q[i],d=t.goal>>1,p=ptr.slice(),flips=[],next=q.map(t=>({...t}));
  for(let [id,b] of [[0,d],[1+d,t.goal&1]])if(p[id]!==b){flips.push(id);p[id]=b}
  const late=next.length>1&&++next[1-i].wait>1?1:0;
  next.splice(i,1);
  const branch=best(next,p,score+100-40*late-12*flips.length,[...steps,{id:t.id,goal:t.goal,flips,late}]);
  if(!plan||plan.score<branch.score)plan=branch
 }return plan
}
const run={version:v,medals:[],plan:[],events:[],sync:[],errors:[],outside:0};
(async()=>{
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+srv.address().port+'/';
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 run.chrome=browser.version();const a=await browser.newPage({viewport:{width:1360,height:820}}),b=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 for(const p of [a,b]){p.setDefaultTimeout(5200);p.on('pageerror',e=>run.errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url)&&/^https?:/.test(r.url()))run.outside++});await p.goto(url)}
 const snap=async(p,name)=>p.screenshot({path:path.join(dest,name+'.png'),fullPage:true});
 const sel=(k,i)=>'[data-do="'+k+'"]'+(i==null?'':'[data-v="'+i+'"]');
 await snap(a,'entry');await a.click(sel('new'));await a.waitForFunction(()=>role==='A'&&room.length===6&&!!state);let code=await a.evaluate(()=>room);
 await b.fill('#codebox',code);await b.tap(sel('join'));await Promise.all([a.waitForFunction(()=>pair),b.waitForFunction(()=>pair&&role==='B')]);
 const observe=p=>p.evaluate(()=>({rev:state.rev,shift:state.shift,role,count:state.history.length,ids:state.history.map(x=>x.id),points:Yard.score(state),route:Yard.lane(state),ptr:state.ptr.join(''),chosen:state.chosen,locked:state.locked,throws:state.thrown,late:state.late,errors:state.errors}));
 const turn=async(p,k,i)=>{
   const was=await observe(p);await p[p===a?'click':'tap'](sel(k,i));
   await p.waitForFunction(x=>state.rev>x,was.rev);
   const y=await observe(p);assert.equal(y.rev,was.rev+1);run.events.push({role:y.role,action:k,arg:i??null,before:was,after:y});
 };
 const sync=async()=>{
  const n=run.events.at(-1).after.rev;
  await Promise.all([a,b].map(p=>p.waitForFunction(x=>state.rev===x,n)));
  const aa=await observe(a),bb=await observe(b);assert.equal(aa.role,'A');assert.equal(bb.role,'B');assert.deepEqual({...aa,role:'B'},bb);run.sync.push({a:aa,b:bb});return aa
 };
 for(let shift=0;shift<3;shift++){
  let plan=best(Y.start(shift).deck);console.log('shift',shift,plan.score,plan.steps.map(x=>x.id));run.plan.push(plan);
  for(let [ix,job] of plan.steps.entries()){
   await turn(a,'choose',job.id);await sync();
   if(shift===0&&ix===0){await snap(a,'first');await snap(b,'paddles');
    await turn(b,'lock');await sync();await turn(a,'back');await sync();
    await turn(b,'lock');await sync();await turn(a,'go');let failure=await sync();assert.equal(failure.errors,1);assert.equal(failure.count,0);await snap(a,'interlock');
   }
   for(let j of job.flips)await turn(b,'flip',j);
   await turn(b,'lock');let before=await sync();assert.equal(before.route,job.goal);
   if(shift===0&&ix===2){await snap(a,'lit');await snap(b,'confirmed');await b.reload();await b.waitForFunction(()=>state?.locked);await sync()}
   await turn(a,'go');let reached=await sync();assert.equal(reached.count,ix+1);
  }
  let end=await observe(a);assert.equal(end.points,plan.score-(shift?0:25));assert.equal(new Set(end.ids).size,8);
  let award=await a.locator('.fin h2').innerText();let awardB=await b.locator('.fin h2').innerText();assert.equal(award,awardB);run.medals.push({shift,points:end.points,award,awardB});if(v==='1.1.0')assert.equal(award,shift?'金牌调度':'平安交班');await snap(a,'end'+shift);if(shift!==2){await turn(a,'again');await sync();await turn(b,'again');await sync()}
 }
 await snap(b,'done');
 assert(!run.errors.length&&!run.outside);
 fs.writeFileSync(path.join(dest,'three-shifts.json'),JSON.stringify(run,null,2)+'\n');
 console.log('PASS shifts',run.events.length,'moves',run.sync.length,'paired observations',run.plan.map(x=>x.score));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>srv.close())
