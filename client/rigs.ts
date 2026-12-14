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
function buildBeastForm(kind: 1 | 2) {
 const root = new T.Group()
 const cat = kind === 1
 const fur = flat(cat ? 0x3b2c4e : 0x5c3b28)
 const belly = flat(cat ? 0x67527f : 0x8f6647)
 const armor = flat(cat ? 0xd99b42 : 0x62707d)
 const eye = glow(cat ? 0x7eff8c : 0xffaa44)
 // Torso & chest
 piece(root, rock, fur, 0, cat ? 0.72 : 1.05, 0, cat ? 0.36 : 0.62, cat ? 0.34 : 0.56, cat ? 0.85 : 0.95)
 piece(root, rock, belly, 0, cat ? 0.58 : 0.86, 0.1, cat ? 0.28 : 0.5, cat ? 0.22 : 0.4, cat ? 0.65 : 0.72)
 if (!cat) piece(root, rock, armor, 0, 1.32, 0.24, 0.66, 0.25, 0.55)
 // Head
 const head = new T.Group()
 root.add(head); head.position.set(0, cat ? 0.92 : 1.24, cat ? 0.82 : 0.86)
 piece(head, rock, fur, 0, 0, 0, cat ? 0.28 : 0.42, cat ? 0.25 : 0.38, cat ? 0.31 : 0.44)
 piece(head, rock, belly, 0, -0.08, cat ? 0.22 : 0.32, cat ? 0.14 : 0.2, cat ? 0.1 : 0.16, cat ? 0.14 : 0.18)
 for (const s of [-1, 1]) {
  piece(head, cone, fur, s * (cat ? 0.16 : 0.26), cat ? 0.22 : 0.28, -0.05, cat ? 0.08 : 0.1, cat ? 0.16 : 0.14, 0.08)
  piece(head, rock, eye, s * (cat ? 0.11 : 0.17), 0.05, cat ? 0.23 : 0.33, 0.05, 0.035, 0.04)
 }
 // Tail
 const tail = piece(root, cube, fur, 0, cat ? 0.82 : 0.96, cat ? -0.9 : -0.85, cat ? 0.07 : 0.14, cat ? 0.07 : 0.14, cat ? 0.8 : 0.28)
 tail.rotation.x = cat ? -0.4 : 0.3
 // Four articulated legs
 const legs = [-1, 1].flatMap((s) =>
  [-1, 1].map((front) => {
   const leg = new T.Group()
   root.add(leg)
   leg.position.set(s * (cat ? 0.24 : 0.42), cat ? 0.66 : 0.92, front * (cat ? 0.55 : 0.52))
   piece(leg, cube, fur, 0, -(cat ? 0.32 : 0.45), 0, cat ? 0.12 : 0.24, cat ? 0.62 : 0.86, cat ? 0.14 : 0.26)
   if (!cat) piece(leg, rock, armor, 0, -0.1, 0, 0.27, 0.22, 0.28)
   return { leg, s, front }
  }),
 )
 let phase = 0
 return {
  root,
  step(dt: number, moving: boolean, yaw: number, atk: boolean) {
   root.rotation.y = yaw
   phase += dt * (moving ? (cat ? 14 : 9) : 2.5)
   legs.forEach(({ leg, s, front }) => {
    leg.rotation.x = moving ? Math.sin(phase + front * 1.5 + s * 0.5) * (cat ? 0.65 : 0.48) : 0
   })
   head.rotation.x = atk ? -0.35 : Math.sin(phase * 0.5) * 0.06
   if (cat) tail.rotation.y = Math.sin(phase * 0.7) * 0.45
  },
 }
}
export function adventurer(skin:number,traveler=true,side=0){
 const body=clone(rigs[skin===1?1:0]),pivot=new T.Group()
 pivot.add(body);body.scale.setScalar(1.28)
 const mixer=new T.AnimationMixer(body)
 const actions=Object.fromEntries(clips.map(a=>[a.name,mixer.clipAction(a)]))
 const hand=body.getObjectByName('hand_r')!,handL=body.getObjectByName('hand_l')!,spine=body.getObjectByName('spine_02')!,headBone=body.getObjectByName('Head')!
 if(side){body.scale.setScalar(1.46);sentinel(body)}
 const animateOutfit=traveler&&!side?outfit(spine,skin):null
 body.traverse(m=>{
  if(m instanceof T.SkinnedMesh&&m.userData.part?.includes("Hair_")){
    m.material=m.material.clone()
    m.material.color.set([0x7e4233,0xe8ae62,0x4b3547][skin])
  }
 })
 // Warrior Greatsword (default weapon)
 const sword=new T.Group()
 hand.add(sword);sword.position.y=.065;sword.rotation.set(0,0,Math.PI/2)
 const edge=flat(0xc4cfd2),guard=flat(0xcc9343)
 const steel=piece(sword,bladeShape,edge,0,.57,0,.061,.58,.024)
 piece(sword,cube,guard,0,.112,0,.32,.048,.074)
 piece(sword,cube,flat(0x533329),0,0,0,.037,.29,.041)
 piece(sword,rock,guard,0,-.15,0,.051,.063,.05)
 const spark=piece(sword,cube,glow(0xfff3bf),0,.55,0,.008,.8,.035)
 // Mage / Druid Staff
 const staff=new T.Group();hand.add(staff);staff.position.y=.05;staff.rotation.set(0,0,Math.PI/2)
 piece(staff,new T.CylinderGeometry(.026,.022,1.65,7),flat(0x5c3624),0,.45,0)
 piece(staff,new T.TorusGeometry(.11,.018,5,16),flat(0xe5b85c),0,1.32,0)
 const staffGem=piece(staff,bladeShape,glow(0x6ae8ff),0,1.32,0,.07,.12,.07)
 // Paladin Warhammer
 const hammer=new T.Group();hand.add(hammer);hammer.position.y=.065;hammer.rotation.set(0,0,Math.PI/2)
 piece(hammer,new T.CylinderGeometry(.028,.026,1.15,7),flat(0x6b4528),0,.38,0)
 piece(hammer,cube,flat(0xd6a649),0,.96,0,.38,.2,.22)
 piece(hammer,bladeShape,glow(0xfff3a3),0,.96,.12,.08,.11,.03)
 // Hunter Longbow & Quiver
 const bow=new T.Group();handL.add(bow);bow.position.set(0,.05,.04);bow.rotation.set(0,Math.PI/2,Math.PI/2)
 piece(bow,new T.TorusGeometry(.42,.024,5,18,Math.PI),flat(0x704224),0,0,0)
 piece(bow,cube,glow(0xc9f3ff),0,-.02,0,.008,.82,.008)
 const quiver=new T.Group();spine.add(quiver);quiver.position.set(-.12,.08,-.23);quiver.rotation.z=.32
 piece(quiver,new T.CylinderGeometry(.065,.05,0.44,7),flat(0x61361f),0,0,0)
 for(const a of [-.02,0,.02])piece(quiver,cone,glow(0xfce699),a,.26,a,.02,.08,.02)
 // Class Shoulder / Head Accents
 const mageRobe=new T.Group();spine.add(mageRobe)
 for(const s of [-1,1])piece(mageRobe,rock,glow(0x4f9bff),s*.22,.22,0,.1,.14,.14)
 const warPlate=new T.Group();spine.add(warPlate)
 for(const s of [-1,1])piece(warPlate,rock,flat(0x6a788a),s*.24,.24,0,.14,.16,.18)
 const druidHorns=new T.Group();headBone.add(druidHorns)
 for(const s of [-1,1])piece(druidHorns,cone,flat(0xb99464),s*.15,.26,0,.04,.24,.04).rotation.z=-s*.45
 const paladinHalo=new T.Group();headBone.add(paladinHalo)
 piece(paladinHalo,new T.TorusGeometry(.19,.016,5,20),glow(0xffeb88),0,.32,-.04).rotation.x=Math.PI/2
 // Magic Barrier / Divine Shield bubble
 const bubbleMat=new T.MeshBasicMaterial({color:0x66e6ff,transparent:true,opacity:.26,wireframe:true})
 const bubble=new T.Mesh(new T.IcosahedronGeometry(1.18,1),bubbleMat);bubble.position.y=1.1;pivot.add(bubble);bubble.visible=false
 // Druid 3D Shapeshift forms
 const catForm=buildBeastForm(1),bearForm=buildBeastForm(2)
 pivot.add(catForm.root,bearForm.root);catForm.root.visible=bearForm.root.visible=false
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
 let curJob=1,curForm=0,curShield=false,curDivine=false
 function setClass(job:number,form=0,shield=false,divine=false){
  curJob=job;curForm=form;curShield=shield;curDivine=divine
  const shifted=job===2&&(form===1||form===2)
  body.visible=!shifted
  catForm.root.visible=job===2&&form===1
  bearForm.root.visible=job===2&&form===2
  sword.visible=job===1
  staff.visible=job===0||job===2
  ;(staffGem.material as T.MeshBasicMaterial).color.setHex(job===2?0x68ff7a:0x6ae8ff)
  hammer.visible=job===4
  bow.visible=quiver.visible=job===3
  mageRobe.visible=job===0
  warPlate.visible=job===1
  druidHorns.visible=job===2
  paladinHalo.visible=job===4
  bubble.visible=shield||divine
  bubbleMat.color.setHex(divine?0xffe875:0x66e6ff)
 }
 setClass(1)
 function equip(ids:number[]){
  const str=ids.join()+'|'+curJob
  if(last===str)return
  last=str
  const [,head,cloak,,blade]=ids
  const ranger=cloak>=0||curJob===3||curJob===4||curJob===1
  const hair=['Hair_Man_TiedUp','Hair_Woman_Long','Hair_Man_SidePart'][skin]
  const hood=head===9?'Penitent_Cowl':(head===5||curJob===3)?'Ranger_Hood':'Wayfarer_Hood'
  body.traverse(m=>{
   if(side&&m instanceof T.SkinnedMesh){m.visible=false;return}
   const part=m.userData.part
   if(!part)return
   m.visible=part===hair&&head<0&&curJob!==3||part==='Beard_Short'&&skin===2||part===hood&&(head>=0||curJob===3)||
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
  if(staff.visible)staffGem.rotation.y+=dt*3
  if(bubble.visible)bubble.rotation.y+=dt*1.8
  if(curJob===2&&curForm===1&&!riding){
   catForm.step(dt,state===1,Math.PI-heading,timer>0)
   shadeObj.position.y=ground(pivot.position.x,pivot.position.z)-pivot.position.y+.08
   return
  }
  if(curJob===2&&curForm===2&&!riding){
   bearForm.step(dt,state===1,Math.PI-heading,timer>0)
   shadeObj.position.y=ground(pivot.position.x,pivot.position.z)-pivot.position.y+.08
   return
  }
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
  if(curJob!==1)sword.visible=false
 }
 return {pivot,body,sword,event,step,skin,side,equip,setClass}
}
