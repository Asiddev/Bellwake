import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {load,v} from './land'

const [warhorse,sabre]=await Promise.all(['destrier','starstripe'].map(name=>
 load.setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/'+name+'.glb')))
for(const model of [warhorse,sabre])model.scene.traverse(o=>{
 if(!(o instanceof T.Mesh))return
 o.castShadow=o.receiveShadow=true
 o.frustumCulled=false
 const m=o.material as T.MeshStandardMaterial
 if(m.name==='Fur'){
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float stripe=1.-smoothstep(.02,.19,diffuseColor.r);
      vec3 coat=mix(vec3(.086,.066,.28),vec3(.34,.33,.70),smoothstep(.35,.95,diffuseColor.r));
      diffuseColor.rgb=mix(coat,vec3(.508,.81,1.),stripe);
      totalEmissiveRadiance+=vec3(.06,.22,.38)*stripe;
    `)
   }
 }
 if(m.name==='Eye_Ice'){m.emissive.set(0x62efff);m.emissiveIntensity=2}
 if(m.name==='Nose_Rose')m.color.set(0x3a1937)
 if(m.name==='Coat')m.color.set(0x483848)
 if(m.name==='Hair')m.color.set(0x171627)
 if(m.name==='Caparison')m.color.set(0xcf826d)
 if(m.metalness>.6)m.metalness=.55
})
export function mount(id:number){
 const root=new T.Group(),cat=id===2,source=cat?sabre:warhorse
 const animal=clone(source.scene)
 const scale=cat?1.81:1.28
 animal.scale.setScalar(scale)
 // Centre the seat on the rider's pelvis, allowing for the glTF forward axis.
 animal.position.z=cat?.115:.085
 root.add(animal)
 const mixer=new T.AnimationMixer(animal)
 const clips=['Idle',cat?'Run':'Gallop'].map(n=>mixer.clipAction(source.animations.find(a=>a.name===n)!))
 let last=-1
 const spine=animal.getObjectByName('Spine')!
 const baseline=spine.getWorldPosition(v()).y
 return {root,saddle:cat?2.03:2.16,step(t:number,dt:number,moving:boolean,air:boolean){
   const k=moving||air?1:0
   if(k!==last){clips[last]?.fadeOut(.18);clips[k].reset().fadeIn(.18).play();last=k}
   mixer.update(dt*(air?.24:moving?1.21:1))
   animal.rotation.x+=((air?-.13:0)-animal.rotation.x)*(1-Math.exp(-10*dt))
   // Read vertical gait movement in rider space, independent of terrain height.
   let node:T.Object3D|null=spine
   const pos=v()
   while(node&&node!==root){
     node.updateMatrix();pos.applyMatrix4(node.matrix);node=node.parent
   }
   this.saddle=(cat?2.03:2.16)+pos.y-baseline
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
    last=id;body.position.y=0
   }
   if(!current)return
   current.root.rotation.y=body.rotation.y
   current.step(t,dt,moving,air)
   body.position.y=current.saddle-1.13
   body.getWorldQuaternion(r)
   for(const {s,bones} of rig){
    point(bones[0],s*.37,-.22,.34)
    point(bones[1],s*.035,-.46,-.18)
    point(bones[2],s*.085,-.33,.19)
    point(bones[3],-s*.13,.01,.34)
   }
 }
}
