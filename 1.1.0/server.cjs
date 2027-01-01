'use strict';
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const Yard=require('./rules.js');
const html=fs.readFileSync(path.join(__dirname,'station.html'));
const rooms=new Map();
const key=()=>crypto.randomBytes(16).toString('hex');
function update(q){
 for(const [k,r] of rooms)if(Date.now()-r.last>7200000)rooms.delete(k);
 if(q.op==='new'){
  if(rooms.size>=32)return {error:'本机房间已满。'};
  let room;do{room=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(room));
  const seat=key();rooms.set(room,{s:Yard.start(),A:seat,B:null,last:Date.now()});
  return {seat,role:'A',room,state:rooms.get(room).s,pair:false};
 }
 const r=rooms.get(q.room);
 if(!r)return {error:'房间不存在或已过期。'};
 if(q.op==='join'){
  if(r.B)return {error:'两席均已入座。'};
  r.B=key();r.last=Date.now();if(r.s.rev>0){r.s.rev++;r.s.notes=['扳道员已补位，原进路和分数保留。',...r.s.notes].slice(0,3)}return {seat:r.B,role:'B',room:q.room,state:r.s,pair:true};
 }
 const role=q.seat&&q.seat===r.A?'A':q.seat&&q.seat===r.B?'B':null;
 if(!role)return {error:'请重新入座。'};
 r.last=Date.now();
 if(q.op==='leave'){
  if(role==='A')rooms.delete(q.room);
  else{r.B=null;r.s.rev++;r.s.votes=r.s.votes.filter(x=>x!=='B');r.s.notes=['扳道员离桌，进路保留，等待补位。',...r.s.notes].slice(0,3)}
  return {left:true}
 }
 const error=q.op==='act'?(!r.B?'等待搭档入座。':Yard.move(r.s,role,q.at,q.kind,q.arg)):'';
 return {state:r.s,role,pair:Boolean(r.B),error};
}
function create(){return http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(code,x)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(x))};
 let addr='127.0.0.1:'+req.socket.localPort;
 if(req.headers.host!==addr || (req.headers.origin&&req.headers.origin!=='http://'+addr))return send(403,{error:'请使用本机地址。'});
 if(req.url==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(html)}
 if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(req.url!=='/table'||req.method!=='POST'||req.headers['content-type']!=='application/json')return send(404,{error:'无效操作。'});
 try{let b='';for await(const chunk of req){b+=chunk;if(b.length>2048)return send(413,{error:'内容过长。'})}
   const q=JSON.parse(b);if(!q||typeof q!=='object')throw Error();
   send(200,update(q));
 }catch{send(400,{error:'路单格式有误。'})}
})}
if(require.main===module){const port=+(process.argv[2]||8284);create().listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))}
module.exports={create};
