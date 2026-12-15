import {sites,dist,ground,type Snap,type Body} from '../shared/vale'
import {dens,beasts} from '../shared/adventure'
import {inWilderness,wildLevel} from '../shared/arena'
import {classes} from '../shared/guild'
import {v,glow,piece} from './land'
import * as T from 'three'

export function targets(scene:T.Scene,send:(id:number)=>void,names?:Map<number,[string,number]>){
 const ring=piece(scene,new T.RingGeometry(.925,1,58).rotateX(-Math.PI/2),glow(0xffab63),0,0,0)
 let selected=-1
 function list(s:Snap){
   const rivals=(s.match?.players??s.rivals??[]).filter(p=>p[2]!==s.stats.side&&p[5]>0).map(([id,name,side,x,z,hp,max,stacks])=>({id:10000+id,name,x,z,hp,max,stacks,size:0,r:1.2,pvp:true}))
   const wildRivals=inWilderness(s.body)?s.peers.filter(q=>{
    const px=q[1]/100,pz=q[3]/100,hp=q[6]
    const inParty=s.party.some(m=>m[0]===q[0])
    return q[0]>0&&hp>0&&!inParty&&inWilderness({x:px,z:pz})
   }).map(([id,px,,pz,,,hp,,,,,jobPack=0,skull=0])=>{
    const cls=classes[jobPack&7]?.name||'Player'
    const nm=names?.get(id)?.[0]||(id>=700000?'Wilderness PK':'Player #'+id)
    return {id:10000+id,name:(skull?'☠ ':'')+nm+' ('+cls+' · Wild '+wildLevel({x:px,z:pz})+')',x:px,z:pz,hp,max:Math.max(hp,140),stacks:0,size:0,r:1.2,pvp:true}
   }):[]

   return [...rivals,...wildRivals,...s.mobs.filter(m=>dens[m[0]][2]!==10).map(([n,x,z,hp,_,w,max,stacks,size])=>({id:n+2,x,z,hp,max,stacks,size,name:beasts[dens[n][2]].name,r:dens[n][2]>2?2.4:1.1,pvp:false})),
   ...s.bosses.map((b,i)=>({...sites[i],id:i,hp:b.hp,max:b.max,stacks:b.stacks,size:0,name:sites[i].title,pvp:false}))].filter(t=>t.hp&&dist(t,s.body)<65)
 }
 function select(id:number){
   if(id!==selected){selected=id;send(id)}
 }
 function cycle(s:Snap){
   const p=s.body,all=list(s)
   const facing=all.filter(t=>((t.x-p.x)*Math.sin(p.yaw)-(t.z-p.z)*Math.cos(p.yaw))>dist(t,p)*.54)
   const options=(facing.length?facing:all).sort((a,b)=>dist(a,s.body)-dist(b,s.body))
   const next=options[(options.findIndex(t=>t.id===selected)+1)%options.length]
   select(next?.id??-1)
   return next
 }
 const current=(s:Snap)=>list(s).find(t=>t.id===selected)
 function pick(s:Snap,x:number,y:number,cam:T.Camera){
   const dx=(px:number,py:number,pz:number)=>{
     const pos=v(px,ground(px,pz)+py,pz),depth=pos.distanceTo(cam.position)
     pos.project(cam)
     if(pos.z>1||pos.z< -1)return Infinity
     return Math.hypot((pos.x+1)*innerWidth*.5-x,(1-pos.y)*innerHeight*.5-y)*depth/innerHeight
   }
   for(const [id,,a,b] of s.drops)if(dx(a,.8,b)<1)return {loot:id}
   const found=list(s).filter(t=>dx(t.x,t.id<2?7:t.r,t.z)<t.r*1.3).sort((a,b)=>dist(a,s.body)-dist(b,s.body))[0]
   if(found){select(found.id);return {target:found}}
   return {}
 }
 function draw(s:Snap,p:Body,auto:boolean){
   const enemy=current(s),tag=document.getElementById('targetFrame')!
   ring.visible=!!enemy;tag.hidden=!enemy
   if(!enemy){if(selected>=0)select(-1);return}
   ring.position.set(enemy.x,ground(enemy.x,enemy.z)+.16,enemy.z)
   ring.scale.setScalar(enemy.r*1.28)
   ;(ring.material as T.MeshBasicMaterial).color.setHex(enemy.pvp?0xff362b:0xffab63)
   tag.style.setProperty('--life',100*enemy.hp/enemy.max+'%')
   tag.innerText=enemy.name+'   ·   '+Math.round(dist(enemy,p))+' m'+(auto?'   ⚔':'')+'\n'+enemy.hp*50+' / '+enemy.max*50+(enemy.size>1?'  ·  '+enemy.size+' hunters':'')+(enemy.stacks?'  ·  Sunder ×'+enemy.stacks:'')
 }
 return {select,cycle,current,pick,draw}
}
