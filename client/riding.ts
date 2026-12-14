import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {load,flat,glow,piece,rock,cube,v} from './land'
const horse=await load.setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/creatures/horse.glb')
function mount(id:number){
 const root=new T.Group()
 const saddle=id===1?1.99:1.66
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
 const sphere=new T.SphereGeometry(1,13,9)
 const shape=(p:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{
    const o=piece(p,sphere,m,x,y,z,a,b,c);o.castShadow=true;return o
 }
 shape(root,hide,0,1.135,0,.49,.51,1.25)
 shape(root,cream,0,.91,0,.418,.32,.94)
 const head=new T.Group();root.add(head);head.position.set(0,1.54,1.22)
 shape(head,hide,0,0,0,.48,.46,.48)
 shape(head,dark,0,-.062,.492,.106,.075,.071)
 for(const s of [-1,1]){
   shape(head,cream,s*.14,-.134,.422,.173,.148,.133)
   shape(head,dark,s*.32,.34,-.052,.111,.15,.088)
   shape(head,dark,s*.223,.083,.395,.128,.068,.067).rotation.z=.33*s
   shape(head,magic,s*.226,.08,.439,.08,.032,.046)
   piece(head,new T.ConeGeometry(.059,.31,7),cream,s*.214,-.326,.417).rotation.x=3.02
   for(let i=0;i<3;i++)shape(head,dark,s*.41,.202-.102*i,.11,.058,.038,.204).rotation.x=-.28
   for(let j=0;j<7;j++)shape(root,dark,s*.365,1.274,1.01-j*.333,.121,.277,.049).rotation.x=.3*Math.sin(j)
 }
 const tail=Array.from({length:12},(_,i)=>shape(root,i===11?magic:i%2?hide:dark,0,1,-1,.084,.096,.142))
 const legs=[-1,1].flatMap(s=>[-1,1].map(front=>{
   const leg=new T.Group();root.add(leg);leg.position.set(s*.32,1.16,front*.81)
   shape(leg,hide,0,-.23,0,.219,.455,.279)
   shape(leg,dark,0,-.41,0,.215,.066,.25)
   const ankle=new T.Group();leg.add(ankle);ankle.position.y=-.55
   shape(ankle,hide,0,-.192,0,.135,.313,.159)
   shape(ankle,gold,0,-.372,0,.154,.105,.166)
   shape(ankle,cream,0,-.49,.074,.176,.135,.244)
   return {s,front,leg,ankle}
 }))
 return {root,saddle,step(t:number,dt:number,moving:boolean,air:boolean){
  head.rotation.x=.08*Math.sin(t*(moving?12:2))
  legs.forEach(({s,front,leg,ankle})=>{
    const a=t*13+front*1.53+s*.57
    leg.rotation.x=moving?.62*Math.cos(a):0
    ankle.rotation.x=moving?.8*Math.max(0,Math.sin(a)):0
  })
  tail.forEach((o,i)=>o.position.set(.45*Math.sin(t*3-i*.16)*i/12,1.29-.44*Math.sin(i*.32),-1.04-i*.14))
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
