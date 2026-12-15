import * as T from 'three'
import {batch,cube,cone,rock,glow,flat,piece,v} from './land'
import {ground,random,dist} from '../shared/vale'
import {quartermasters,houses,mira,smith,plots,caves,region,type Stores} from '../shared/adventure'
import {adventurer,model} from './rigs'
import {mount} from './riding'
const [anvil,guardian]=await Promise.all(['anvil','guardian'].map(model))

const brown=0x59372b,trim=0x754332,clay=0xbc5037,brass=0xe9b65d,dark=0x283b47
const sides=[-1,1]
export function village(scene:T.Scene){
 const root=new T.Group();scene.add(root)
 const camp=new T.Group();scene.add(camp)
 const wardens=quartermasters.map((p,i)=>{
  const person=adventurer(2,true,i)
  person.equip([14,5,10,13,18])
  person.pivot.position.set(p.x,ground(p.x,p.z),p.z)
  camp.add(person.pivot)
  return person
 })
 const stables=[mount(2),mount(1)]
 stables.forEach(({root:animal},i)=>{
  const x=i?5.5:-4.8,z=i?78.7:79
  animal.position.set(x,ground(x,z),z);animal.rotation.y=i?-.92:1.04
  root.add(animal)
 })
 for(const [source,x,z,scale,angle] of [[anvil,4.15,71.2,.69,.6],[guardian,-4,62,1.9,.55],[guardian,4,62,1.9,-.55]] as const){
   const prop=source.scene.clone()
   prop.position.set(x,ground(x,z)+scale*.92,z);prop.scale.setScalar(scale);prop.rotation.y=angle
   prop.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
   root.add(prop)
 }
 const logs=batch(camp,cube,800),tents=batch(camp,cone,170),stonework=batch(camp,rock,330)
 for(let j=0;j<106;j++){
   const a=j*.0593,x=78+Math.sin(a)*16,z=116+Math.cos(a)*15
   if(Math.abs(x-78)<4||Math.abs(z-116)<2)continue
   const h=ground(x,z)+1.15
   logs(x,h,z,.73,3.62,.69,j%3?0x704129:0x563126,a)
   tents(x,h+2.2,z,.49,.85,.49,0x9c633a,a)
   logs(x,h+.92,z,.83,.16,.8,0x33353a,a)
 }
 for(const sign of [-1,1]){
   for(const u of [-1,1]){
    const x=78+sign*9,z=116+u*8,y=ground(x,z)
    tents(x,y+2.3,z,5.2,6.4,5.2,0x852b1e)
    tents(x,y+3.6,z,3.52,4.5,3.52,0xc34c25)
    logs(x,y+3,z,.19,8,.21,0x53321e)
    logs(x+1.12,y+6.63,z,2.22,1.12,.07,0xec6525)
    for(let k=0;k<16;k++){
     const a=k*.3927
     stonework(x+Math.sin(a)*4.1,y+.21,z+Math.cos(a)*4.1,.83,.58,.77,0x534340)
    }
   }
 }
 for(const p of quartermasters){
   const h=ground(p.x,p.z)
   logs(p.x+1,h+2.3,p.z,.108,4.6,.124,0x704525)
   logs(p.x+1.82,h+3.55,p.z,1.54,1.76,.07,p.x>60?0xb32e28:0x184581)
   logs(p.x+1.82,h+3.55,p.z,.58,.58,.1,0xffc35b,0,.78)
 }
 const box=batch(root,cube,14800), stone=batch(root,rock,2500)
 const pillar=batch(root,new T.CylinderGeometry(1,1,1,10),1450)
 const groundBits=batch(root,cube,3900,false), bushes=batch(root,rock,1800,false)
 const rand=random(791),pick=(a:number[])=>a[Math.floor(rand()*a.length)]
 const chimneys:T.Vector3[]=[]
 for(let row=0;row<88;row++)for(let col=0;col<38;col++){
  const x=(col-19)*.66+(row%2)*.33,z=59+row*.445
  const edge=Math.abs(x)-4.32-Math.sin(z*.45)*.57
  if(edge>0&&Math.abs(z-71.8)>1.6&&Math.abs(z-85.4)>1.38&&(edge>1.4||rand()<.5))continue
  const pal=Math.abs(edge)<.33?[0x786259,0x90786c]:[0xcda882,0xbf9e7d,0xb69677,0xcfae8d,0xa78568,0xe1bd92]
  groundBits(x,ground(x,z)-.069,z,.615+rand()*.035,.148+rand()*.018,.405+rand()*.022,pick(pal),rand()*.05)
 }
 function lantern(x:number,y:number,z:number){
  pillar(x,y,z,.17,.48,.17,0xffdb7f)
  for(const s of sides)box(x,y+s*.25,z,.39,.085,.39,0x4f4340)
  for(const s of sides)box(x+s*.14,y,z,.04,.49,.04,brown)
 }
 function barrel(x:number,z:number,r=.4){
  const y=ground(x,z)
  pillar(x,y+r*1.47,z,r,2.91*r,r,0x996039)
  for(const h of [.3,1.14,2.66])pillar(x,y+r*h,z,r*1.045,.115*r,r*1.045,0x4e4444)
  pillar(x,y+2.95*r,z,r*.93,.06,r*.93,0xbb8350)
 }
 function pot(x:number,z:number){
  const y=ground(x,z)
  pillar(x,y+.24,z,.32,.49,.32,clay)
  pillar(x,y+.48,z,.375,.108,.375,0xe29160)
  for(let j=0;j<22;j++){
    const a=rand()*6.28,r=rand()*.42
    bushes(x+Math.sin(a)*r,y+.62+rand()*.19,z+Math.cos(a)*r,.13,.165,.13,j<13?pick([0x438240,0x80a13d]):pick([0xff7056,0xffcc60,0xfff9ee]),a)
  }
 }
 for(const [x,z,s,k] of houses){
  const y=ground(x,z),roof=[0x984034,0x215567,0x664367][k],paint=[0xffe1aa,0xffefcf,0xf0b77f][k]
  const g=new T.Group()
  root.add(g);g.position.set(x,y,z);g.scale.setScalar(s);g.rotation.y=x<0?Math.PI/2:x>0?-Math.PI/2:Math.PI
  const b=batch(g,cube,1050),shingles=batch(g,cube,450,false)
  b(0,2.5,0,7.1,6.3,7.36,paint)
  b(0,.17,0,7.28,1.2,7.48,0x756258)
  b(0,4.24,0,7.6,2.52,7.53,paint)
  for(let i=0;i<18;i++){
   b(0,5.57+i*.161,0,7.45-i*.403,.181,7.43,paint)
  }
  for(const h of [.64,2.98,3.27,5.5])b(0,h,0,7.78,.18,7.76,brown)
  for(const j of [-3.57,-1.1,1.1,3.57]){
   for(const dir of sides){
    b(j,3,dir*3.78,.19,5.72,.2,trim)
    b(dir*3.77,4.24,j,.2,2.52,.19,trim)
    b(dir*3.53,1.61,j,.2,2.92,.19,trim)
   }
  }
  for(const d of sides){
   b(d*1.13,6.55,3.8,.19,2.21,.2,trim)
   b(d*2.44,6.09,3.8,.17,1.14,.2,trim)
   b(d*2.2,7,0,5.53,.3,8.52,roof,0,-d*.68)
   for(let i=0;i<12;i++){
    const w=i*.37
    for(let j=0;j<12;j++){
     const col=new T.Color(roof).multiplyScalar(.84+rand()*.41)
     shingles(d*w,8.99-.807*w,j*.69-3.91+(i%2)*.1,.71,.14,.687,col,0,-d*.62)
    }
   }
   for(const end of sides)b(2.18*d,7.03,end*4.28,5.72,.24,.21,brown,0,-d*.68)
   b(4.24*d,5.29,0,.24,.2,8.86,trim)
   b(0,6.95,d*3.8,.2,3.39,.19,brown)
   for(const h of [1.74,4.35]){
    for(const dir of sides){
     b(d*2.28,h,dir*3.86,1.29,1.38,.11,brown)
     b(d*2.28,h,dir*3.94,1.06,1.17,.09,0xffc467)
     b(d*2.28,h,dir*4,.071,1.3,.09,brown)
     b(d*2.28,h,dir*4,1.13,.073,.09,brown)
     b(dir*(h<2?3.6:3.86),h,d*2, .14,1.4,1.25,brown)
     b(dir*(h<2?3.7:3.96),h,d*2,.1,1.19,1.02,0xffc763)
     b(dir*(h<2?3.77:4.03),h,d*2,.08,.075,1.15,brown)
     b(dir*(h<2?3.77:4.03),h,d*2,.08,1.19,.065,brown)
    }
    for(const u of sides)b(d*2.28+u*.92,h,3.86,.45,1.34,.14,roof)
    b(d*2.28,h-.8,4.07,1.72,.31,.47,trim)
    for(let u=0;u<13;u++)b(d*2.28+rand()*1.6-.8,h-.55+rand()*.19,4.14,.185,.22,.2,u<8?0x608931:pick([0xffba36,0xf0483f,0xfff0b0]),rand())
   }
  }
  b(0,1.36,3.83,1.94,2.84,.2,brown)
  for(let i=0;i<7;i++)b(-.72+i*.24,1.26,4,.224,2.54,.13,i%2?0x955737:trim)
  b(.54,1.21,4.12,.13,.13,.15,brass)
  b(0,2.91,4.27,2.56,.13,1.18,roof,0,0,.23)
  for(let i=0;i<2;i++)b(0,.08+i*.18,4.4-i*.25,2.24,.16,.78,0xa18b79)
  b(1.96,7,-1.34,.88,4.12,.93,0xaf7358);b(1.96,9,-1.34,1.14,.25,1.14,0x91513a)
  chimneys.push(g.localToWorld(v(1.96,9,-1.34)))
  const u=x<0?1:-1
  pot(x+u*4.65*s,z+2);barrel(x+u*4.65*s,z-2.4)
 }
 // Market booths, canvas scallops and crates of fruit.
 for(const [x,z,tint] of [[-5.65,73,0xd04e37],[6.9,66.4,0x247982],[-18,84,0xc78731],[23,68,0x4d985c]]){
  const y=ground(x,z)
  for(const side of sides)for(const q of sides)box(x+side*1.88,y+1.54,z+q*.87,.115,3.16,.12,brown)
  for(let j=0;j<9;j++){
   const col=j%2?0xffeac2:tint
   box(x-1.96+j*.49,y+3.09,z,.49,.105,2.5,col,0,0,.15)
   box(x-1.96+j*.49,y+2.73,z+1.21,.49,.39,.09,col)
   stone(x-1.96+j*.49,y+2.55,z+1.22,.251,.145,.058,col)
  }
  box(x,y+.53,z,3.89,1.06,1.55,0x895232)
  for(let j=0;j<5;j++)box(x,y+.14+j*.2,z+.77,3.92,.178,.09,j%2?0xba7545:0xab633a)
  for(let j=0;j<4;j++){
   box(x-1.42+j*.95,y+1.12,z,.91,.14,1.32,brown)
   for(let k=0;k<23;k++)stone(x-1.41+j*.95+rand()*.68-.34,y+1.18+rand()*.18,z+rand()-.5,.13,.136,.13,[0xe8472f,0xe79529,0x8bac20,0x794483][j])
  }
  barrel(x+2.46,z);pot(x-2.16,z+1)
 }
 for(const z of [62,74,96]){
  for(const x of [-5,5]){
   box(x,12.1,z,.16,6.2,.16,trim);box(x,15.24,z,.35,.19,.35,brass)
   lantern(x,13.16,z+.18)
  }
  for(let i=0;i<21;i++){
   const x=-5+i*.5,h=14.08+x*x*.042,a=Math.atan(x*.084)
   box(x,h,z,.52,.038,.04,brown,0,a)
   if(i%2===1&&Math.abs(x)>1.65){
    const col=pick([0xe15438,0xffca5b,0x138a8b,0x257397])
    box(x,h-.31,z,.68,.63,.037,col,0,a)
    box(x,h-.61,z,.47,.47,.03,col,0,.785)
    box(x,h-.37,z+.03,.2,.2,.02,0xffe59c,0,.785)
   }
  }
 }
 for(let j=0;j<46;j++){
  const a=j*Math.PI*2/46
  box(Math.cos(a)*2.2,9.42,94+Math.sin(a)*2.2,.34,.85,.5,0xa09284,-a)
 }
 pillar(0,9.57,94,2,.21,2,0x47aab9);pillar(0,10.3,94,.39,2.53,.39,0xbca484)
 stone(0,11.75,94,.62,.86,.62,brass)
 for(let i=0;i<6;i++)for(const side of sides){
  const z=57+i*1.38
  box(side*4.3,ground(side*4.3,z)+.57,z,.18,1.16,.18,brown)
  if(i<5)box(side*4.3,ground(side*4.3,z)+.81,z+.69,.1,.16,1.42,trim)
 }
 const field=plots.map(({x,z})=>{
  const y=ground(x,z)
  box(x,y+.03,z,2.49,.13,2.58,0x774832)
  for(const s of sides)box(x+s*1.25,y+.13,z,.1,.18,2.7,0xbb8353)
  const stems=new T.Group();stems.position.set(x,y,z);root.add(stems)
  const straw=batch(stems,cube,32,false),seed=batch(stems,rock,32,false)
  for(let i=0;i<30;i++){
   const u=(i%6)*.38-1,w=Math.floor(i/6)*.45-.88,h=.6+rand()*.53
   straw(u,h*.5,w,.055,h,.04,0x96b842);seed(u,h,w,.105,.24,.082,0xffc451,0,rand()*.56-.28)
  }
  return stems
 })
 const folk=[mira,smith,{x:5,z:85},{x:-15,z:86},{x:17,z:81},{x:-4,z:92}].map((loc,i)=>{
  const person=adventurer([1,2,0,1,2,1][i],false);person.sword.visible=false
  person.equip([-1,-1,i<2?2:-1,-1,-1])
  if(i===0)person.body.traverse(o=>{if(o instanceof T.SkinnedMesh&&o.userData.part?.includes("Ranger_Body")){o.material=o.material.clone();o.material.color.set(0xffb893)}});person.pivot.position.set(loc.x,ground(loc.x,loc.z),loc.z)
  root.add(person.pivot);return person
 })

 const puffs=new T.InstancedMesh(rock,new T.MeshLambertMaterial({color:0xfff4db,transparent:true,opacity:.24,depthWrite:false}),chimneys.length*4)
 puffs.frustumCulled=false;root.add(puffs)
 const tr=new T.Object3D()
 return (clock:number,dt:number,player:T.Vector3,d:Stores)=>{
  camp.visible=dist(player,{x:40,z:96})<145
  if(camp.visible)for(const person of wardens){
   const p=person.pivot.position
   person.step(dt,8,Math.atan2(player.x-p.x,p.z-player.z),false)
  }
  root.visible=dist(player,{x:0,z:78})<145
  if(!root.visible)return
  for(const stable of stables){
    stable.root.visible=dist(stable.root.position,player)<53
    if(stable.root.visible)stable.step(clock,dt,false,false)
  }
  folk.forEach((human,i)=>{
   const p=human.pivot.position
   if(i>=2){p.x=[4,-15,17,-4][i-2]+Math.sin(clock*.68+i)*2.5;p.y=ground(p.x,p.z)}
   human.step(dt,i<2?i?8:7:1,i<2?Math.atan2(player.x-p.x,p.z-player.z):Math.sign(Math.cos(clock*.68+i))*1.571,false)
  })
  field.forEach((g,i)=>{const t=d.fields[i];g.visible=!!t;g.scale.y=t<0?1:.1+(1-t/540)*.7})
  chimneys.forEach((p,i)=>{
   for(let j=0;j<4;j++){
    const f=(clock*.18+j*.25+i*.43)%1
    tr.position.copy(p).add(v(f*f*3,5*f,Math.sin(f*5)*.27))
    tr.scale.setScalar(.21+f*.83);tr.updateMatrix();puffs.setMatrixAt(i*4+j,tr.matrix)
   }
  })
  puffs.instanceMatrix.needsUpdate=true
 }
}
