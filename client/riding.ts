import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {load,flat,glow,piece,rock,cube,v} from './land'
const horse=await load.setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/creatures/horse.glb')
function mount(id:number){
 const root=new T.Group()
 const saddle=id===1?1.99:1.72
 const leather=flat(0x572e1c),gold=flat(0xebae4e),cloth=flat(id===1?0x9c3022:0x422677)
 piece(root,rock,cloth,0,saddle-.2,0,.535,.21,.66)
 piece(root,rock,leather,0,saddle-.08,0,.411,.167,.5)
 for(const s of [-1,1]){
  piece(root,cube,cloth,s*.45,saddle-.35,0,.07,.57,.68)
  piece(root,cube,gold,s*.45,saddle-.58,0,.08,.05,.69)
  piece(root,rock,leather,s*.44,saddle-.33,-.31,.17,.225,.18)
 }
 if(id===1){
  const animal=clone(horse.scene);root.add(animal)
  animal.scale.setScalar(.55)
  animal.traverse(q=>{if(q instanceof T.Mesh){q.castShadow=true;q.frustumCulled=false}})
  const mixer=new T.AnimationMixer(animal)
  const clips=['Idle','Gallop','Gallop_Jump'].map(n=>mixer.clipAction(horse.animations.find(a=>a.name===n)!))
  let last=-1
  const step=(t:number,dt:number,moving:boolean,air:boolean)=>{
    const k=air?2:moving?1:0
    if(k!==last){clips[last]?.fadeOut(.15);clips[k].reset().fadeIn(.14).play();last=k}
    mixer.update(dt*(moving?1.3:1))
  }
  return {root,saddle,step}
 }
 const hide=flat(0xe8882c),dark=flat(0x2b2234),cream=flat(0xffdfae),magic=glow(0x77ffff)
 const ember=glow(0xffb347),soul=glow(0x66f6ff)
 const sphere=new T.SphereGeometry(1,13,9)
 const shape=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{
     const o=piece(p,sphere,m,x,y,z,a,b,c);o.castShadow=true;return o
 }
 // Massive spectral body: broad chest, deep haunches, armored spine plates.
 shape(root,hide,0,1.135,0,.52,.55,1.32)
 shape(root,cream,0,.9,0,.43,.33,.98)
 shape(root,hide,0,1.32,.72,.44,.42,.62)
 for(let j=0;j<9;j++)shape(root,dark,0,1.62-.05*j,.95-j*.31,.09,.16,.13).rotation.x=-.5+j*.06
 // Glowing tiger stripes wrapping the flanks.
 for(const s of [-1,1])for(let j=0;j<7;j++)shape(root,dark,s*.375,1.284,1.01-j*.333,.121,.277,.049).rotation.x=.3*Math.sin(j)
 for(const s of [-1,1])for(let j=0;j<5;j++)shape(root,ember,s*.44,1.02-j*.02,.72-j*.36,.05,.16,.05).rotation.x=.4*Math.sin(j)
 // Head: heavy brow, glowing eyes, spectral fangs, swept mane blades.
 const head=new T.Group();root.add(head);head.position.set(0,1.56,1.26)
 shape(head,hide,0,0,0,.5,.48,.5)
 shape(head,dark,0,-.062,.512,.11,.078,.074)
 for(const s of [-1,1]){
   shape(head,cream,s*.145,-.138,.44,.18,.155,.14)
   shape(head,dark,s*.34,.36,-.05,.12,.16,.095)
   shape(head,dark,s*.235,.09,.415,.135,.072,.07).rotation.z=.33*s
   shape(head,soul,s*.238,.086,.462,.086,.036,.05)
   piece(head,new T.ConeGeometry(.062,.34,7),cream,s*.224,-.34,.437).rotation.x=3.02
   piece(head,new T.ConeGeometry(.045,.26,6),soul,s*.12,-.36,.47).rotation.x=2.85
   for(let i=0;i<3;i++)shape(head,dark,s*.43,.21-.106*i,.11,.06,.04,.21).rotation.x=-.28
   for(let i=0;i<4;i++){
     const f=piece(head,new T.ConeGeometry(.075,.5+.14*i,6),i%2?dark:hide,s*.36,.3-.1*i,-.16-.14*i)
     f.rotation.set(-2.2-.12*i,0,.55*s)
   }
 }
 // Crown of soulfire between the ears.
 const crest=Array.from({length:5},(_,i)=>piece(head,new T.ConeGeometry(.055,.34,6),soul,0,.42+.05*Math.sin(i),.14-.11*i))
 crest.forEach(c=>c.rotation.x=-.7)
 // Spectral mane along the neck.
 const mane=Array.from({length:8},(_,i)=>{
   const o=piece(root,new T.ConeGeometry(.09,.42,6),i%2?dark:hide,0,1.5,1.05-i*.16)
   o.rotation.x=-2.1
   return o
 })
 // Long serpentine tail ending in a soulfire tip.
 const tail=Array.from({length:14},(_,i)=>shape(root,i===13?soul:i%2?hide:dark,0,1,-1,.084,.096,.142))
 // Legs with ember-glow claws and soulfire hooves.
 const legs=[-1,1].flatMap(s=>[-1,1].map(front=>{
   const leg=new T.Group();root.add(leg);leg.position.set(s*.34,1.18,front*.84)
   shape(leg,hide,0,-.23,0,.235,.47,.3)
   shape(leg,dark,0,-.42,0,.23,.07,.265)
   const ankle=new T.Group();leg.add(ankle);ankle.position.y=-.56
   shape(ankle,hide,0,-.192,0,.14,.32,.165)
   shape(ankle,gold,0,-.372,0,.16,.11,.172)
   shape(ankle,cream,0,-.49,.074,.182,.14,.25)
   for(let k=0;k<3;k++)piece(ankle,new T.ConeGeometry(.035,.16,5),ember,(k-1)*.09,-.53,.24).rotation.x=1.9
   return {s,front,leg,ankle}
 }))
 // Soulfire aura: additive halo sprites orbiting the mount.
 const aura=new T.Group();root.add(aura)
 const halo=new T.Mesh(new T.RingGeometry(.9,1.35,28),new T.MeshBasicMaterial({color:0x66f6ff,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 halo.rotation.x=-Math.PI/2;halo.position.y=.12;aura.add(halo)
 const sparks=Array.from({length:10},(_,i)=>{
   const o=piece(aura,new T.OctahedronGeometry(.07),i%2?soul:ember,0,1,0)
   o.castShadow=false
   return o
 })
 return {root,saddle,step(t:number,dt:number,moving:boolean,air:boolean){
   head.rotation.x=.08*Math.sin(t*(moving?12:2))
   head.rotation.y=.1*Math.sin(t*1.7)
   crest.forEach((c,i)=>c.scale.setScalar(1+.25*Math.sin(t*9+i)))
   mane.forEach((o,i)=>{o.rotation.z=.3*Math.sin(t*4+i*.8);o.scale.y=1+.18*Math.sin(t*6+i)})
   legs.forEach(({s,front,leg,ankle})=>{
     const a=t*13+front*1.53+s*.57
     leg.rotation.x=moving?.62*Math.cos(a):0
     ankle.rotation.x=moving?.8*Math.max(0,Math.sin(a)):0
   })
   tail.forEach((o,i)=>o.position.set(.5*Math.sin(t*3-i*.16)*i/14,1.31-.46*Math.sin(i*.3),-1.08-i*.135))
   tail[13].scale.setScalar(1+.3*Math.sin(t*7))
   sparks.forEach((o,i)=>{
     const a=t*2.2+i*.628
     o.position.set(Math.cos(a)*1.05,1.1+.5*Math.sin(t*3+i),Math.sin(a)*1.5)
     o.rotation.y=t*4+i
     o.scale.setScalar(.8+.35*Math.sin(t*5+i*2))
   })
   halo.scale.setScalar(1+.08*Math.sin(t*3))
   ;(halo.material as T.MeshBasicMaterial).opacity=.12+.06*Math.sin(t*3)
 }}
}
export function rider(root:T.Group,body:T.Object3D,sword:T.Group){
 let current:ReturnType<typeof mount>|undefined,last=0,t=0
 const cache=new Map<number,ReturnType<typeof mount>>()
 const rig=['l','r'].map((s,i)=>({s:i?-1:1,bones:['thigh','calf','upperarm','lowerarm'].map(n=>body.getObjectByName(n+'_'+s)!)}))
 const up=v(0,1,0),q=new T.Quaternion(),r=new T.Quaternion(),to=v(),axis=v()
 function point(bone:T.Object3D,x:number,y:number,z:number){
    bone.parent!.getWorldQuaternion(q)
    to.set(x,y,z).applyQuaternion(r).applyQuaternion(q.invert()).normalize()
    axis.copy(up).applyQuaternion(bone.quaternion)
    bone.quaternion.premultiply(q.setFromUnitVectors(axis,to))
 }
 return (id:number,dt:number,moving:boolean,air:boolean)=>{
   if(!id&&!last)return
   t+=dt
   if(id!==last){
    if(current)root.remove(current.root)
    current=id?(cache.get(id)??(() => { const m=mount(id); cache.set(id,m); return m })()):undefined
    if(current)root.add(current.root)
    sword.visible=!id;last=id;body.position.y=0
   }
   if(!current)return
   current.root.rotation.y=body.rotation.y
   current.step(t,dt,moving,air)
   body.position.y=current.saddle-1.04+(moving?.065*Math.sin(t*13):.015*Math.sin(t*2))
   body.getWorldQuaternion(r)
   for(const {s,bones} of rig){
    point(bones[0],s*.32,-.22,.33)
    point(bones[1],s*.035,-.46,-.18)
    point(bones[2],s*.085,-.33,.19)
    point(bones[3],-s*.13,.01,.34)
   }
 }
}
