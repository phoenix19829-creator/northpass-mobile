'use strict';
const el=id=>document.getElementById(id);
const main=el('app'),help=el('help'),live=location.protocol==='http:';
let state,role,room='',seat='',pair=false,local=false,busy=false,lost=false,epoch=0;
let noteTimer=0,observing=false,serial=0,applied=0;
function connection(value){
 lost=value;
 document.getElementById('line-alert').hidden=!lost;
 if(state)draw()
}
function leaving(){
 if(local){home();return}
 const x=document.getElementById('confirm');
 x.querySelector('p').textContent=role==='B'?'离开后位置让给下一位扳道员。本局保留。只想刷新时请选「继续值班」。':'离开会关闭当前房间，双方都将结束本班。';
 x.showModal()
}
const dispatch=['晨雾线','月台线','曙光线'];
function hint(text){el('hint').textContent=text;el('hint').className='on';clearTimeout(noteTimer);noteTimer=setTimeout(()=>el('hint').className='',3000)}
function logo(){
 return '<div class="logo"><svg aria-hidden="true" viewBox="0 0 50 42" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M2 32 14 12 20 22 30 4 48 32ZM9 34h32m-26 5h20M10 20l4 2 3-3m7-3 5 3 6-5"/></svg><div><h1>雪线夜班</h1><div class="small">NORTHPASS</div></div></div>'
}
const btn=(id,text,ok=true,cl='')=>'<button data-do="'+id+'" class="'+cl+'" '+(ok?'':'disabled')+'>'+text+'</button>';
function header(){
 return '<header>'+logo()+'<nav>'+(room?'<span class="room" id="code">房号 '+room+'</span>':'')+btn('help','玩法')+(state?btn('home','离桌'):'')+'</nav></header>'
}
function home(){
 epoch++;document.getElementById('line-alert').hidden=true;state=undefined;room=seat='';role='';pair=false;local=false;busy=false;lost=false;try{sessionStorage.removeItem('northpass')}catch{}
 main.innerHTML=header()+'<section class="panel lobby"><div class="k">WINTER SERVICE &nbsp; / &nbsp; 1936</div><h2>山口封雪之前</h2><p>最后八班列车驶向山口。选好车次，拨动道岔，让金色线路接通车票上的终点。</p><div class="links">'+btn('solo','一人值两岗 · 练习',true,'gold')+(live?'<div class="sep">双人协作</div>'+btn('new','站长 · 创建房间')+'<div class="join"><input id="codebox" maxlength="6" placeholder="六位房号" aria-label="六位房号" spellcheck="false" autocomplete="off">'+btn('join','扳道员加入')+'</div>':'<div class="sep">离线练习版</div><p>双人协作请在工程包内运行本机服务。</p>')+'</div></section>'
}
function network(s){
 let p=Yard.lane(s), svg='<svg viewBox="0 0 470 213" role="img" aria-label="金色进路通往 '+Yard.stations[p]+'，第 '+(p+1)+' 道"><defs><filter id="gl"><feGaussianBlur stdDeviation="4"/></filter></defs>';
 function rail(d,on){let hue=on?'#f5c76e':'#7ca1a5';
 svg+='<g fill="none" stroke-linecap="round">'+(on?'<path d="'+d+'" stroke="#f8ab49" stroke-width="13" opacity=".45" filter="url(#gl)"/>':'')+'<path d="'+d+'" stroke="#001b26" stroke-width="13"/><path d="'+d+'" stroke="'+hue+'" stroke-width="8"/><path d="'+d+'" stroke="'+(on?'#85502b':'#153842')+'" stroke-width="3" stroke-dasharray="3 5"/></g>'}
 rail('M12 106H94',true);
 for(let i=0;i<2;i++){
  let y=58+96*i; rail('M92 106 C140 106 138 '+y+' 194 '+y+' H224',s.ptr[0]===i);
  for(let j=0;j<2;j++){let index=i*2+j,yy=34+48*index,lit=index===p;
   rail('M219 '+y+' C264 '+y+' 277 '+yy+' 320 '+yy+' H344',lit);
   svg+='<g transform="translate(346 '+yy+')"><circle r="7" stroke="#031924" stroke-width="3" fill="'+(lit?(s.locked?'#90ffd7':'#ffda76'):'#708c90')+'"/><text x="17" y="6" fill="'+(lit?'#ffe4a8':'#c0d3cf')+'" font-size="18" font-weight="bold">'+(index+1)+' · '+Yard.stations[index]+'</text></g>';
  }
 }
 for(const [i,x,y] of [[0,92,106],[1,219,58],[2,219,154]]){
  svg+='<g transform="translate('+x+' '+y+')"><circle r="18" stroke="#d5b57b" stroke-width="2" fill="#09262f"/><text x="0" y="6" text-anchor="middle" fill="#f8e3b0" font-size="17" font-weight="bold">'+['甲','乙','丙'][i]+'</text></g>'
 }
 return svg+'<text x="12" y="23" fill="#b6d2c7" font-size="13" letter-spacing="2">山口西站</text><text x="12" y="194" fill="#e2c487" font-size="13" letter-spacing="2">进站方向 →</text></svg>';
}
function draw(){
 let s=state,cur=Yard.current(s),track=Yard.lane(s),done=s.history.length,str='<section class="desk panel" data-rev="'+s.rev+'">';
 let a=pair&&(role==='A'||local), b=pair&&(role==='B'||local),match=cur&&track===cur.goal;
 let todo=!pair?'等待扳道员输入房号 '+room:!cur?'站长选车。扳道员可预排进路。':!s.locked?'扳道员接通 '+(cur.goal+1)+' 道 · '+Yard.stations[cur.goal]+'，确认后锁闭。':match?'进路正确，站长可以发车。':'终点与进路不符，请站长退回。';
 let points=Yard.score(s);
 str+='<div class="status"><h2>'+dispatch[s.shift]+'　'+(local?'双岗练习':Yard.human[role])+'　'+done+' / 8</h2><strong aria-live="polite">'+(done===8?'八班车均已抵达。':todo)+'</strong><b>'+points+' 分</b></div>';
 if(done===8){
 str+='<div class="fin"><div class="k">END OF SHIFT</div><h2>'+(points>=Yard.medals[s.shift]?'金牌调度':'平安交班')+'</h2><p>拨道 '+s.thrown+' 次　久候 '+s.late+' 次　拦停 '+s.errors+' 次</p><div class="book">'+s.history.map(t=>'<div>'+t.no+'<br>'+Yard.stations[t.track]+'</div>').join('')+'</div>'+btn('again',local?'下一班值勤':s.votes.includes(role)?'等待搭档确认':'同意换班',!s.votes.includes(role),'gold')+'</div>';
 }else{
 let tix=s.deck.slice(0,2).map(t=>{
 let sel=s.chosen===t.id;
 return '<button class="ticket '+(sel?'sel':cur?'unpick':'')+'" data-do="choose" data-v="'+t.id+'" '+(!a||cur?'disabled':'')+'><div><div class="tno">'+t.no+' · '+t.name+'</div><div class="station">'+Yard.stations[t.goal]+'</div><div class="sub">'+(t.wait?'已候 '+t.wait+' 班 · 优先':'正点候车')+'</div></div><div class="stamp"><b>'+(t.goal+1)+'道</b>'+(sel?'已选定':cur?'候车':'待调度')+'</div></button>'
 }).join('')+(s.deck.length===1?'<div class="empty">末班车</div>':'');
 let sticks=s.ptr.map((v,i)=>'<button data-do="flip" data-v="'+i+'" '+(!b||s.locked?'disabled':'')+'>'+['甲','乙','丙'][i]+'　'+(v?'下 ↓':'上 ↑')+'</button>').join('');
 let commands=(!cur?'<p>'+(a?'点选一张车票':'等待站长选车')+'</p>':'')+(b&&!s.locked?btn('lock',cur?'锁闭进路':'尚未选车',!!cur,'gold'):'')+(a&&s.locked?btn('go','发车',true,'gold')+btn('back','退回重排'):'');
 str+='<div class="board"><div class="tix">'+tix+'</div><div class="map">'+network(s)+'<div class="paddles">'+sticks+'</div></div><div class="docket"><div><div class="k">SIGNAL · 0'+(track+1)+'</div><h3>'+Yard.stations[track]+'　<span class="'+(s.locked&&!match?'warn':'ready')+'">'+(s.locked?'锁闭':'开放')+'</span></h3></div><p>'+(cur?cur.no+' 目标为 '+Yard.stations[cur.goal]+'。':'甲选上下半区，乙丙各选一路。')+' 每次拨道扣 12 分。'+(s.locked||!b?'':'<br>金线为当前通路。')+'</p><div class="stack">'+commands+'</div></div></div>';
 }
 str+='<div class="ticker"><div class="k">夜班簿</div><span id="log">'+s.notes[0]+'</span><div>拨道 '+s.thrown+'　久候 '+s.late+'　拦停 '+s.errors+'　金牌 '+Yard.medals[s.shift]+' 分</div></div></section>';
 let prev=document.activeElement?.dataset;
 main.innerHTML=header()+str;
 if(lost)main.querySelectorAll('.desk button').forEach(x=>x.disabled=true);
 if(prev?.do)main.querySelector('[data-do="'+prev.do+'"]'+(prev.v?'[data-v="'+prev.v+'"]':''))?.focus({preventScroll:true});
}
async function request(op,extra={}){
 const id=epoch, seq=++serial;
 try{
  const result=await fetch('/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,room,seat,...extra}),signal:AbortSignal.timeout(3500)});
  let v=await result.json();if(epoch!==id||seq<applied)return;applied=seq;
  if(op==='leave'&&v.left){home();return}
  if(v.error)hint(v.error);
  if(!v.state){if(op==='see'&&v.error)home();return}
  if(v.seat){clearTimeout(noteTimer);el('hint').textContent='';el('hint').className='';room=v.room;seat=v.seat;role=v.role;try{sessionStorage.setItem('northpass',JSON.stringify({room,seat}))}catch{}}
  if(state&&v.state.rev<state.rev)return;
  let redraw=!state||v.state.rev!==state.rev||pair!==v.pair||lost;
  if(lost){hint('重新连上车站。');document.getElementById('line-alert').hidden=true}lost=false;
  role=v.role;state=v.state;pair=v.pair;
  if(redraw)draw();
 }catch{
  if(id!==epoch||seq<applied)return;
  if(!lost){if(!state&&!seat){home();hint('请先启动本机车站服务。')}else connection(true)}
 }
}
main.addEventListener('click',async e=>{
 let t=e.target.closest('button[data-do]');if(!t||t.disabled)return;
 let k=t.dataset.do,arg=t.dataset.v==null?null:Number(t.dataset.v);
 if(k==='help'){el('target').textContent=state?'本班金牌为 '+Yard.medals[state.shift]+' 分。':'三班金牌依次为 668、644、656 分。';help.showModal();return}
 if(k==='home'){leaving();return}
 if(busy)return;
 if(k==='solo'){document.getElementById('line-alert').hidden=true;lost=false;local=pair=true;role='A';state=Yard.start();draw();return}
 if(local){
  let err=Yard.move(state,['flip','lock'].includes(k)?'B':'A',state.rev,k,arg);
  if(k==='again'&&!err)Yard.move(state,'B',state.rev,k,arg);
  if(err)hint(err);draw();return
 }
 busy=true;
 try{
  if(k==='new')await request('new');
  else if(k==='join'){let code=el('codebox').value.trim().toUpperCase();if(!/^[A-F0-9]{6}$/.test(code)){hint('房号由六位数字或 A 至 F 组成。');return}await request('join',{room:code})}
  else if(state)await request('act',{at:state.rev,kind:k,arg});
 }finally{busy=false}
});
document.getElementById('confirm').addEventListener('click',async e=>{
 let act=e.target.dataset.do;if(!act)return;
 document.getElementById('confirm').close();
 if(act==='leave-ok')await request('leave');
});
el('ok').onclick=()=>help.close();
if(live){try{let memo=JSON.parse(sessionStorage.getItem('northpass'));if(memo&&memo.room&&memo.seat){room=memo.room;seat=memo.seat;request('see')}else home()}catch{home()}
 setInterval(async()=>{if(seat&&!observing&&!busy&&!local){observing=true;try{await request('see')}finally{observing=false}}},400)
}else home();
