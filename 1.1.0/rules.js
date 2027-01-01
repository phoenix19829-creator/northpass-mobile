'use strict';
const Yard=(()=>{
 const stations=['云松镇','灯塔湾','北星湖','白石岭'];
 const trains=['雾松号','夜邮车','冰川号','远山号','启明星','霜花号','曙光号','极昼号'];
 const routes=[[2,1,3,0,2,3,1,0],[3,0,1,2,0,3,2,1],[1,3,2,0,1,2,0,3]];
 function start(shift=0) {
   const deck=routes[shift].map((goal,i)=>({id:i,goal,wait:0,name:trains[i],no:'N'+(37+i*4+shift*100)}));
   return {shift,rev:0,deck,ptr:[0,0,0],chosen:null,locked:false,thrown:0,late:0,errors:0,history:[],notes:['冬令时刻表启用，两列车正等候调度。'],votes:[]};
 }
 const lane=s=>s.ptr[0]*2+s.ptr[1+s.ptr[0]];
 const score=s=>100*s.history.length-12*s.thrown-40*s.late-25*s.errors;
 const current=s=>s.deck.find(t=>s.chosen===t.id);
 const human={A:'站长',B:'扳道员'};
 function move(s,role,at,kind,arg){
   if(at!==s.rev)return '搭档已更新路单，请核对后再行动。';
   if(!['A','B'].includes(role))return '座位无效。';
   let text='',cur=current(s),track=lane(s),allowed=role==='A';
   if(!s.deck.length){
    if(kind!=='again'||s.votes.includes(role))return '已交班。';
    s.votes.push(role);
    if(s.votes.length===2){let r=s.rev;Object.assign(s,start((s.shift+1)%routes.length));s.rev=r;text='双方就位，新一班开始。'}
    else text=human[role]+'已准备换班。';
   }else if(kind==='choose'&&allowed&&!cur){
    let t=s.deck.slice(0,2).find(t=>t.id===arg);
    if(!t)return '请从到站车次中选车。';
    s.chosen=t.id;text='指定 '+t.no+'，开往'+stations[t.goal]+'。';
   }else if(kind==='flip'&&!allowed&&!s.locked&&[0,1,2].includes(arg)){
    s.ptr[arg]^=1;s.thrown++;text='扳动 '+['甲','乙','丙'][arg]+'，指向'+stations[lane(s)]+'。';
   }else if(kind==='lock'&&!allowed&&cur&&!s.locked){
    s.locked=true;text='进路已锁，站长复核 '+(track+1)+' 道。';
   }else if(kind==='back'&&allowed&&s.locked){
    s.locked=false;text='退回扳道员复核。';
   }else if(kind==='go'&&allowed&&s.locked&&cur){
    if(track!==cur.goal){s.errors++;s.locked=false;text='信号联锁拦停，车次未走。请改道。'}
    else {
      let other=s.deck.slice(0,2).find(t=>t.id!==cur.id);
      let delay=other&&++other.wait>1?1:0;s.late+=delay;
      s.deck=s.deck.filter(t=>t.id!==cur.id);
      s.history.push({id:cur.id,no:cur.no,goal:cur.goal,track,delay,at:s.rev+1});
      s.chosen=null;s.locked=false;
      text=cur.no+' 已抵达'+stations[track]+'。'+(delay?'有列车久候，扣 40 分。':'');
    }
   }else return '请核对岗位和当前交班步骤。';
   s.notes=[text,...s.notes].slice(0,3);s.rev++;return '';
 }
 return {medals:[668,644,656],start,lane,score,current,stations,move,human};
})();
if(typeof module!=='undefined')module.exports=Yard;
