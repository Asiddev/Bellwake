import {Client,type Room} from '@colyseus/sdk'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {plots,mira,smith,caves,exit,stage} from '../shared/adventure.ts'
import {dist,type Point,type Snap} from '../shared/vale.ts'
const origin='ws://127.0.0.1:'+Number(process.env.PORT||2567)
async function until(fn:()=>boolean,desc:string,limit=9000){
 const t=Date.now()
 while(!fn()){
  if(Date.now()-t>limit)throw Error('Timed out: '+desc)
  await wait(38)
 }
}
const password=randomUUID()
async function join(name:string,id?:string){
 const c=new Client(origin)
 const r=id?await c.joinById(id,{name,password}):await c.create('vale',{name,password,hostKey:process.env.HOST_KEY})
 let snap:Snap,seq=0
 const events:any[]=[]
 r.onMessage('*',(type,message)=>{if(type==='s')snap=message;else events.push([type,message])})
 await until(()=>!!snap,'join')
 async function walk(t:Point,distance=.8){
  const start=Date.now()
  while(dist(snap.body,t)>distance){
   if(Date.now()-start>13000)throw Error('Movement blocked '+JSON.stringify([snap.body,t]))
   const dx=t.x-snap.body.x,dz=t.z-snap.body.z,d=Math.max(Math.hypot(dx,dz),1.4)
   r.send('i',[++seq,dx/d,dz/d,Math.atan2(dx,-dz),false,false,false,true]);await wait(34)
  }
  await wait(145)
 }
 return {r,events,state:()=>snap!,walk,act:(a:string)=>r.send('a',a),do:(op:string,id=0)=>r.send('do',[op,id])}
}
const a=await join('Hunter'),b=await join('Farmer',a.r.roomId)
try{
 a.r.send('social',['invite',2]);await until(()=>b.events.some(e=>e[0]==='ask'),'invite')
 b.r.send('social',['yes',1]);await until(()=>a.state().party.length===2,'party')
 console.log('Party formed')
 await b.walk({x:0,z:71});await b.walk({x:18,z:71});await b.walk(plots[0],.42)
 b.act('open');await until(()=>a.state().village.fields[0]>0,'plant')
 console.log('Shared crop planted')
 await a.walk(mira)
 a.do('quest');await until(()=>a.state().stats.quest===1,'quest')
 await a.walk({x:-2,z:71.8});await a.walk({x:-27,z:71.8})
 const deadline=Date.now()+8500
 while(a.state().stats.wild<2&&Date.now()<deadline){
  const pt=a.state().body
  const target=a.state().mobs.filter(m=>m[3]>0).sort((m,n)=>Math.hypot(m[1]-pt.x,m[2]-pt.z)-Math.hypot(n[1]-pt.x,n[2]-pt.z))[0]
  if(target)a.r.send('focus',target[0]+2)
  a.act('fire');await wait(780);a.act('throw');await wait(810)
 }
 assert.ok(a.state().stats.wild>=2)
 assert.equal(a.state().stats.wild,b.state().stats.wild)
 assert.ok(b.state().stats.gold>=12)
 console.log('Kills shared, village ore',b.state().village.ore)
 await a.walk({x:-56,z:71})
 a.act('open');await until(()=>a.state().body.x>1300,'cave')
 console.log('Entered Moonstone Grotto')
 await until(()=>b.state().village.fields[0]<0,'maturity',20000)
 b.act('open');await until(()=>a.state().village.grain===3,'harvest')
 await b.walk({x:18,z:71});await b.walk(smith)
 b.do('craft',0);await until(()=>b.state().stats.gear[4]===15,'crafted sword')
 assert.equal(a.state().village.grain,0);b.do('craft',0)
 await wait(200);assert.equal(b.state().stats.bag.filter(x=>x===15).length,1)
 console.log('Crafted and equipped a single Harvest Edge')
 await a.walk(exit(0),.9);a.act('open');await until(()=>a.state().body.x<300,'exit')
 b.r.send('social',['leave',0]);await until(()=>!a.state().party.length,'disband')
 console.log('Exit and party cleanup passed')
}finally{await Promise.all([a.r.leave(),b.r.leave()])}
