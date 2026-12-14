import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {flat,glow,piece,cube,v,rock,cone} from './land'
import {colors,items} from '../shared/adventure'
import {sentinel} from './sentinel'
import {rider} from './riding'
import {outfit} from './outfit'
import {ground} from '../shared/vale'
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export function model(id:string){return loader.loadAsync('/models/'+id+'.glb')}
const moves=['Idle_Loop','Sword_Combo_A','Sword_Combo_B','Sword_Combo_C','Throw','Interact','Idle_Talking_Loop','Roll','Death01','Jog_Fwd_Loop','Leap','Spell_Simple_Shoot','Walk_Loop','Sprint_Loop','Yes','Idle_FoldArms_Loop']
const library=Promise.all(moves.map(f=>model('animations/universal/'+f)))
const rigs=await Promise.all(['man','woman'].map(async sex=>{
 const [base,...packs]=await Promise.all([model('characters/'+sex),...['hair','peasant','ranger'].map(n=>model('wear/'+sex+'/'+n))])
 const root=base.scene
 const bones=new Map<string,T.Bone>()
 root.traverse(o=>{if(o instanceof T.Bone)bones.set(o.name,o)})
 for(const pack of packs){
  const garments:T.SkinnedMesh[]=[]
  pack.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)garments.push(o)})
  for(const m of garments){
   const old=m.skeleton
   const targets=old.bones.map(b=>bones.get(b.name)!)
   if(targets.some(b=>!b))continue
   m.userData.part=m.parent!.name==='Armature'?m.name:m.parent!.name
   m.bind(new T.Skeleton(targets,old.boneInverses),m.bindMatrix)
   root.add(m)
  }
 }
 root.traverse(o=>{
  if(o instanceof T.SkinnedMesh){
   o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false
   const mat=o.material as T.MeshStandardMaterial
   mat.roughness=.81;mat.metalness=.06
  }
 })
 return root
}))
const clips=(await library).map((source,i)=>{
 const clip=source.animations[0].clone()
 clip.name=moves[i]
 clip.tracks=clip.tracks.filter(t=>t.name.endsWith('quaternion')||t.name==='pelvis.position')
 const hips=clip.tracks.find(t=>t.name==='pelvis.position')
 if(hips)for(let j=0;j<hips.values.length;j+=3){
  hips.values[j]*=.65;hips.values[j+1]=.043+(hips.values[j+1]-.05)*.52;hips.values[j+2]+=.033
 }
 return clip
})
const bladeShape=new T.OctahedronGeometry(1),hoop=new T.TorusGeometry(.18,.018,5,24)
const shade=new T.CircleGeometry(.42,22).rotateX(-Math.PI/2)
const shadow=new T.MeshBasicMaterial({color:0x111e20,transparent:true,opacity:.29,depthWrite:false})
export function adventurer(skin:number,traveler=true,side=0){
 const body=clone(rigs[skin===1?1:0]),pivot=new T.Group()
 pivot.add(body);body.scale.setScalar(1.28)
 const mixer=new T.AnimationMixer(body)
 const actions=Object.fromEntries(clips.map(a=>[a.name,mixer.clipAction(a)]))
 const hand=body.getObjectByName('hand_r')!,spine=body.getObjectByName('spine_02')!
 if(side){body.scale.setScalar(1.46);sentinel(body)}
 const animateOutfit=traveler&&!side?outfit(spine,skin):null
 body.traverse(m=>{
  if(m instanceof T.SkinnedMesh&&m.userData.part?.includes("Hair_")){
    m.material=m.material.clone()
    m.material.color.set([0x7e4233,0xe8ae62,0x4b3547][skin])
  }
 })
 const sword=new T.Group()
 hand.add(sword);sword.position.y=.065;sword.rotation.set(0,0,Math.PI/2)
 const edge=flat(0xc4cfd2),guard=flat(0xcc9343)
 const steel=piece(sword,bladeShape,edge,0,.57,0,.061,.58,.024)
 piece(sword,cube,guard,0,.112,0,.32,.048,.074)
 piece(sword,cube,flat(0x533329),0,0,0,.037,.29,.041)
 piece(sword,rock,guard,0,-.15,0,.051,.063,.05)
 const spark=piece(sword,cube,glow(0xfff3bf),0,.55,0,.008,.8,.035)
 const seal=piece(spine,hoop,glow(0xf2cd60),0,.122,-.341)
 seal.scale.setScalar(.75);seal.rotation.x=-.13
 piece(seal,bladeShape,glow(0xffed97),0,0,.005,.061,.13,.025)
 const shadeObj=piece(pivot,shade,shadow,0,.06,0)
 const wing=new T.Group();pivot.add(wing);wing.position.set(0,1.7,0)
 for(const s of [-1,1])for(let i=0;i<5;i++){
  const f=piece(wing,rock,flat([0x173557,0x218189,0xf3cb6b,0x23918c,0x15404d][i]),s*(.62+.36*i),.18+.16*i,-.12-i*.18,.65,.09,1.04-i*.11)
  f.rotation.z=.37*s;f.rotation.y=.48*s
 }
 let last='',timer=0,forced='',current:T.AnimationAction|undefined,combo=0
 function equip(ids:number[]){
  const str=ids.join()
  if(last===str)return
  last=str
  const [,head,cloak,,blade]=ids
  const ranger=cloak>=0
  const hair=['Hair_Man_TiedUp','Hair_Woman_Long','Hair_Man_SidePart'][skin]
  const hood=head===9?'Penitent_Cowl':head===5?'Ranger_Hood':'Wayfarer_Hood'
  body.traverse(m=>{
   if(side&&m instanceof T.SkinnedMesh){m.visible=false;return}
   const part=m.userData.part
   if(!part)return
   m.visible=part===hair&&head<0||part==='Beard_Short'&&skin===2||part===hood&&head>=0||
    (ranger?/^Ranger_(Arms|Body|Pauldron|Belt_1|Feet|Legs|Bracers)$/.test(part):part.startsWith('Peasant_'))
  })
  seal.visible=ids[0]>=0
  edge.color.set(blade<0?'#98a7b0':colors[items[blade].tier]);spark.visible=blade>=0
  steel.scale.x=blade<0?.048:.084
  sword.scale.setScalar(blade<0?.79:1.05)
 }
 equip([-1,-1,-1,-1,-1])
 function event(name:string,duration:number){
  const map:Record<string,string>={Cheer:'Yes','1H_Melee_Attack_Slice_Horizontal':'Sword_Combo_'+['A','B','C'][combo%3],Spell:'Spell_Simple_Shoot'}
  if(name.startsWith('1H'))combo++
  forced=map[name]||name;timer=duration
  actions[forced]?.reset().setDuration(duration)
 }
 const ride=rider(pivot,body,sword)
 function step(dt:number,state:number,heading:number,air:boolean,riding=0){
  timer-=dt
  animateOutfit?.(dt,state===1||state===3||state===4)
  const name=riding?'Idle_Loop':state===5?'Death01':state===4?'Roll':timer>0?forced:state===3||air?'Leap':state===2?'Throw':state===1?'Jog_Fwd_Loop':state===7?'Idle_Talking_Loop':state===8?'Idle_FoldArms_Loop':'Idle_Loop'
  const next=actions[name]||actions.Idle_Loop
  if(next!==current){
   current?.fadeOut(.12)
   if(name==='Roll')next.setDuration(.34)
   if(name==='Jog_Fwd_Loop')next.setDuration(.61)
   if(name==='Death01'){next.setLoop(T.LoopOnce,1);next.clampWhenFinished=true}
   next.reset().fadeIn(.115).play();current=next
  }
  const delta=Math.PI-heading-body.rotation.y
  body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*21))
  wing.visible=state===3;wing.rotation.y=body.rotation.y
  shadeObj.position.y=ground(pivot.position.x,pivot.position.z)-pivot.position.y+.08
  mixer.update(dt)
  ride(riding,dt,state===1,air)
 }
 return {pivot,body,sword,event,step,skin,side,equip}
}
