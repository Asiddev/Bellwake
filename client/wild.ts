import * as T from 'three'
import {hunts} from '../shared/guild'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {model} from './rigs'
import {batch,cube,cone,rock,glow,flat,piece,v} from './land'
import {ground,random,dist} from '../shared/vale'
import {caves,beasts,dens,region,type Mob} from '../shared/adventure'
const wild=await Promise.all(['wolf','silt_ooze','bat','golem'].map(async (type,i)=>{
 const anim=[['Walk','Gallop'],['Walk','Bite_Front'],['Bat_Flying','Bat_Attack'],['Flying_Idle','Punch']][i]
 const [body,a,b]=await Promise.all([model('creatures/'+type),...anim.map(n=>model('animations/'+type+'/'+n))])
 return {src:body.scene,walk:a.animations[0],attack:b.animations[0]}
}))
export function cavesAndWilds(scene:T.Scene){
 const rand=random(983)
 const outer=new T.Group();scene.add(outer)
 const out=batch(outer,rock,400),beam=batch(outer,cube,100)
 const rooms=caves.map(({base,x,z},i)=>{
  const y=ground(x,z),tone=i?0xff8232:0x61dfff
  out(x,y+3,z-4,4.8,4,2.9,0x17111f)
  for(let n=0;n<80;n++){
   const a=rand()*Math.PI,r=5+rand()*6
   out(x+Math.cos(a)*r,y+Math.sin(a)*r*.83,z-rand()*7-1.6,1.8+rand()*2,2+rand()*2,2.8,i?0x5c3d3c:0x444657,rand(),rand())
  }
  for(const sign of [-1,1]){
   beam(x+sign*2.62,y+2,z+1.1,.45,6,.55,0x603829)
   out(x+sign*3,y+1,z+2,.45,1.48,.45,tone,1,.32)
   piece(scene,rock,glow(0xffb74d),x+sign*2.59,y+2.4,z+1.43,.24,.48,.24)
  }
  beam(x,y+4.34,z+1.1,6.52,.6,.67,0x784937)
  const g=new T.Group();scene.add(g);g.position.x=base;g.scale.set(1.78,1.29,1.94)
  const rocks=batch(g,rock,750,false),crystal=batch(g,new T.OctahedronGeometry(1),330,false)
  const stone=i?0x57373e:0x3b4460
  piece(g,cube,flat(stone),0,-.55,0,52,1,52)
  piece(g,cube,flat(0x18182e),0,17,0,54,1,52)
  for(const s of [-1,1]){
   piece(g,cube,flat(stone),s*21,7,0,2,21,48)
   piece(g,cube,flat(stone),0,7,s*22,48,21,2)
  }
  for(let n=0;n<230;n++){
   const side=n%2?-1:1,x=rand()*38-19,h=rand()*14
   rocks(n%4<2?x:side*19,h,n%4<2?side*21:x,rand()*3+2,3+rand()*3,rand()*3+2,n%3?stone:0x282336,x,rand())
   const a=rand()*31-15,b=rand()*34-17
   rocks(a,-.09,b,rand()*1.25,.18,rand()*1.43,stone,b)
   if(n%2)crystal(a,15,b,.65,1+rand()*4,.68,stone,b)
  }
  for(let n=0;n<40;n++){
   const x=(rand()-.5)*28,z=rand()*33-16
   if(Math.abs(x)<9&&Math.abs(z)<14)continue
   const h=.74+rand()*3
   for(let k=0;k<5;k++)crystal(x+rand(),.62,z+rand(),.52,h*(k?.6:1),.51,k?tone:0xffffff,rand(),rand()-.5)
   if(n%3===0)piece(g,rock,glow(tone),x,h*.62,z,.22,.62,.2)
  }
  for(const [x,z] of [[-9,-4],[9,6],[0,-14],[0,13]]){
   const l=new T.PointLight(tone,270,38);l.position.set(x,4,z);g.add(l)
  }
  const gate=piece(g,new T.TorusGeometry(2,.21,8,36),glow(0xffd584),0,1.6,16.7)
  piece(g,new T.CircleGeometry(1.96,36),new T.MeshBasicMaterial({color:0x84ecff,side:T.BackSide,transparent:true,opacity:.65}),0,1.6,16.7)
  return g
 })
 const life=new Map<number,{group:T.Group,flash:T.Mesh,mixer:T.AnimationMixer,walk:T.AnimationAction,attack:T.AnimationAction,attacking:boolean,bar:T.Mesh,fx:number,fz:number,tx:number,tz:number,fy:number,ty:number,t0:number,t1:number}>()
 function create(n:number){
  const k=dens[n][2],variant=hunts[k-5],asset=wild[k===10?3:k===11?0:variant?.model??(k===4?2:k)],src=clone(asset.src)
  const group=new T.Group();scene.add(group)
  src.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(src,true),size=bounds.getSize(v())
  const scale=([2.65,1.66,2.8,8.2,11.4][k]??7.5)/Math.max(size.x,size.z,size.y,.01)
  src.scale.multiplyScalar(scale);src.position.y+=-bounds.min.y*scale+(k===2||k===4?1.1:.03)
  src.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.frustumCulled=false}})
  if(variant){
   const tint=[0xffcd75,0xff684a,0x8feaff,0xd598ff,0x6affe2][k-5]
   src.traverse(o=>{if(o instanceof T.Mesh){o.material=o.material.clone();o.material.emissive?.set(tint).multiplyScalar(.17)}})
   piece(group,new T.TorusGeometry(2,.05,5,48),glow(tint),0,3.5,-.6)
   for(let n=0;n<9;n++){
    const a=n*Math.PI/8
    piece(group,new T.OctahedronGeometry(.21),glow(tint),2.16*Math.cos(a),3.5+2.16*Math.sin(a),-.6,1,1.7,1)
   }
  }
  group.add(src)
  const mixer=new T.AnimationMixer(src),walk=mixer.clipAction(asset.walk),attack=mixer.clipAction(asset.attack)
  walk.play()
  const flash=piece(group,new T.RingGeometry(.9,1,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff502b,side:T.DoubleSide}),0,.17,0)
  flash.scale.setScalar(k>=10?7:k===3?10:k===4?8:variant?.radius??(k>=3?5:2.65))
  const bar=piece(group,cube,glow(0xff634e),0,Math.min(7,size.y*scale+src.position.y*.5+1.13),0,1.67,.075,.06)
  piece(bar,cube,glow(0x231b27),0,0,-.7,1.04,1.6,.25)
  const state={group,flash,mixer,walk,attack,attacking:false,bar,fx:dens[n][0],fz:dens[n][1],tx:dens[n][0],tz:dens[n][1],fy:0,ty:0,t0:0,t1:0.1};life.set(n,state);return state
 }
 let lastMobs:Mob[]=[],lastT=0,mobClock=0
 return (mobs:Mob[],p:T.Vector3,cam:T.Camera,dt:number)=>{
  mobClock+=dt
  const zone=region(p)
  outer.visible=!zone;rooms.forEach((g,i)=>g.visible=zone===i+1)
  if(lastMobs!==mobs){
   lastMobs=mobs
   const span=Math.max(0.032,Math.min(0.14,mobClock-(lastT||mobClock-0.05)))
   lastT=mobClock
   for(const [n,x,z,,yaw] of mobs){
    const m=life.get(n)||create(n)
    const u=Math.min(1,Math.max(0,(mobClock-m.t0)/Math.max(0.001,m.t1-m.t0)))
    const cx=m.fx+(m.tx-m.fx)*u,cz=m.fz+(m.tz-m.fz)*u
    if(Math.hypot(cx-x,cz-z)>6){m.fx=m.tx=x;m.fz=m.tz=z;m.fy=m.ty=yaw}
    else{m.fx=cx;m.fz=cz;m.fy=m.fy+Math.atan2(Math.sin(m.ty-m.fy),Math.cos(m.ty-m.fy))*u;m.tx=x;m.tz=z;m.ty=yaw}
    m.t0=mobClock;m.t1=mobClock+span
   }
  }
  for(const m of life.values())m.group.visible=false
  for(const [n,,,hp,,w,max] of mobs){
   const m=life.get(n)||create(n),g=m.group
   g.visible=true
   const u=Math.min(1.06,Math.max(0,(mobClock-m.t0)/Math.max(0.001,m.t1-m.t0)))
   const ix=m.fx+(m.tx-m.fx)*u,iz=m.fz+(m.tz-m.fz)*u
   g.position.set(ix,ground(ix,iz),iz)
   g.rotation.y=m.fy+Math.atan2(Math.sin(m.ty-m.fy),Math.cos(m.ty-m.fy))*Math.min(1,u)
   const attack=w>0
   if(attack!==m.attacking){(attack?m.walk:m.attack).fadeOut(.14);(attack?m.attack:m.walk).reset().fadeIn(.1).play();m.attacking=attack}
   m.mixer.update(w<0?0:dt)
   m.flash.visible=w!==0;(m.flash.material as T.MeshBasicMaterial).color.setHex(w<0?0x74eaff:0xff4630)
   const k=dens[n][2];m.bar.visible=dist(g.position,p)<24||hp<max
   m.bar.scale.x=hp/max*(k>2?4:1.64)
   m.bar.quaternion.copy(g.quaternion).invert().multiply(cam.quaternion)
  }
 }
}
