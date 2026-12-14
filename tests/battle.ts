import {Client} from '@colyseus/sdk'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {type Snap} from '../shared/vale.ts'
const address='ws://127.0.0.1:'+Number(process.env.PORT||2567),password=randomUUID()
async function join(side:number,id?:string){
 const client=new Client(address),options={password,side,job:side,name:side?'Drok':'Reed',hostKey:process.env.HOST_KEY}
 const room=id?await client.joinById(id,options):await client.create('vale',options)
 let s:Snap,seq=0
 room.onMessage('*',(t,x)=>{if(t==='s')s=x})
 return {room,snap:()=>s,step:(z:number)=>room.send('i',[++seq,0,z,z===-1?0:Math.PI,false,false,false,true])}
}
async function until(test:()=>boolean,why:string,act?:()=>void){
 for(let i=0;i<390;i++){
  if(test())return
  act?.()
  await wait(34)
 }
 throw Error(why)
}
const a=await join(0),b=await join(1,a.room.roomId)
try{
 await until(()=>!!a.snap()&&!!b.snap(),'load')
 assert.ok(a.snap().body.x<5&&b.snap().body.x>72)
 a.room.send('battle',true);await until(()=>!!a.snap().waiting,'queue')
 b.room.send('battle',true);await until(()=>!!a.snap().match&&!!b.snap().match,'match')
 assert.equal(a.snap().match?.practice,false)
 assert.equal(b.snap().match?.players.length,2)
 console.log('Separate faction starts, queue and two-player match passed')
 await until(()=>a.snap().body.z<9,'blue advances',()=>a.step(-1))
 await until(()=>b.snap().body.z> -9,'red advances',()=>b.step(1))
 b.room.send('focus',10001);b.room.send('do',['charge',0])
 await until(()=>b.snap().stats.rage===30&&Math.abs(b.snap().body.z-a.snap().body.z)<3,'charge')
 b.room.send('a','fire')
 await until(()=>a.snap().stats.hp<100,'sunder')
 assert.equal(a.snap().match?.players.find(p=>p[0]===1)?.[7],1)
 console.log('Server-authoritative PvP Charge and Sunder passed')
 await until(()=>a.snap().match?.flags[1].carrier===1,'take banner',()=>a.step(-1))
 await until(()=>b.snap().match?.scores[0]===1,'capture',()=>a.step(1))
 console.log('Banner theft and capture synced')
 a.room.send('battle',true)
 await until(()=>!a.snap().match&&!b.snap().match,'leave')
 console.log('Both players returned to the world')
}finally{await Promise.allSettled([a.room.leave(),b.room.leave()])}
