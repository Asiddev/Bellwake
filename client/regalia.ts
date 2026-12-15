import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {piece,glow,flat,v} from './land'
import {items,colors} from '../shared/adventure'

const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.66,metalness:.15})
const gold=0xf6bc55
const dye=[0x6a4030,0x156257,0x224c9f,0x522481,0x98211f]
const gem=new T.OctahedronGeometry(1)
function curve(path:T.Vector3[],r:number){
 return new T.TubeGeometry(new T.CatmullRomCurve3(path),18,r,6,false)
}
function bowMesh(style:number){
 const parts:T.BufferGeometry[]=[]
 function append(geometry:T.BufferGeometry,color:number){
  const g=geometry.index?geometry.toNonIndexed():geometry
  const a=new Float32Array(g.attributes.position.count*3),c=new T.Color(color)
  for(let i=0;i<a.length;i+=3)c.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  parts.push(g)
 }
 for(const s of [-1,1]){
  const end=v(0,s*(.57+style*.055),-.195)
  const path=[v(),v(0,s*.14,.01),v(0,s*.35,-.056),v(0,s*.52,-.206),end]
  if(!style)path.splice(3,1)
  append(curve(path,.022+.005*style),style?dye[style+1]:0x7c4021)
  append(curve([end,v(0,0,-.275)],.0037),0xbbecff)
  append(curve([v(0,s*.09,0),v(0,s*.15,0),v(0,s*.2,-.012)],.032+style*.005),gold)
  for(let i=0;i<style*2;i++){
   const y=.18+i*.054
   append(new T.OctahedronGeometry(1).scale(.035,.095,.056).rotateX(s*.58).translate(0,s*y,.03-(y-.18)*.43),i%2?gold:0x70caff)
  }
  if(style)append(curve([end,v(0,s*.66,-.132),v(0,s*(.68+.04*style),-.05)],.015),gold)
 }
 return mergeGeometries(parts)
}
const bows=[0,1,2].map(bowMesh)

function makeCape(tier:number){
 const points=[],tints=[],index=[]
 for(let i=0;i<=24;i++)for(let j=0;j<=20;j++){
   const t=i/24,x=j/10-1,fx=Math.abs(x),edge=fx>.85||i>22||i===21||j===3||j===17
   const crest=Math.abs(fx+Math.abs(t-.44)*2-.51)<.086||fx<.09&&t>.31&&t<.73
   const f=Math.sin(x*12+t)*(.019+.012*t)
   points.push(x*(.24+.174*t),.31-t*(1.07+.145*(1-fx)+.054*Math.cos(x*12)),-.19-.23*t+f-.024*fx)
   tints.push(...new T.Color(edge||crest?gold:dye[tier]).multiplyScalar(.85+f*5).toArray())
   if(i&&j){const k=i*21+j;index.push(k-22,k-1,k,k,k-21,k-22)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tints,3));g.setIndex(index);g.computeVertexNormals()
 return g
}
const capes=dye.map((_,i)=>makeCape(i))
const wing=new T.ConeGeometry(.032,.19,7)
const plate=new T.SphereGeometry(1,14,7,0,Math.PI*2,0,1.62)
const bezel=new T.TorusGeometry(.165,.013,6,22).rotateX(Math.PI/2)
const metal=new T.MeshStandardMaterial({color:0xffc456,metalness:.45,roughness:.38})
export function wardrobe(spine:T.Object3D,head:T.Object3D,hand:T.Object3D,helm:T.Group){
 const mask=helm.clone()
 mask.scale.set(.273,.232,.205);mask.position.set(0,.105,.02)
 head.add(mask)
 const cape=piece(spine,capes[0],cloth,0,0,0)
 const bow=piece(hand,bows[0],cloth,0,.055,.018)
 bow.rotation.set(0,Math.PI/2,Math.PI/2)
 const accent=glow(0x6ee7ff)
 const painted=new T.MeshStandardMaterial({metalness:.48,roughness:.33,side:T.DoubleSide})
 const amulet=piece(spine,gem,accent,0,.155,.187,.058,.09,.044)
 const charm=piece(spine,gem,accent,0,-.175,-.446,.05,.09,.033)
 const crown=new T.Group();head.add(crown)
 const mantle=new T.Group();spine.add(mantle)
 for(const s of [-1,1]){
   for(let i=0;i<3;i++){
    const k=piece(crown,wing,i===1?accent:metal,s*(.117+.041*i),.265+i*.03,-.02,.85,1+i*.28,.91)
    k.rotation.set(-.6,0,-s*(.6+i*.17))
   }
   for(let i=0;i<2;i++){
    const x=s*(.231+.043*i),y=.235-i*.075
    const pad=piece(mantle,plate,painted,x,y,0,.166,.143,.204)
    pad.rotation.z=-s*.25
    piece(mantle,bezel,metal,x,y,0,1,1,1.22).rotation.z=-s*.25
   }
   for(let i=0;i<3;i++)piece(mantle,wing,i===1?accent:metal,s*(.313+i*.039),.344-.021*i,-.014,.92,1.1,.95).rotation.z=-s*(.58+i*.27)
   piece(mantle,gem,accent,s*.254,.229,.184,.05,.07,.03)
 }
 return {bow,mask,cape,accent,wear(ids:number[],job:number){
   const [,hat,back,trinket,weapon]=ids,t=items[back]?.tier??0
   cape.visible=back>=0;cape.geometry=capes[t];mantle.visible=back>=0
   painted.color.setHex(dye[t])
   mask.visible=hat>=0&&hat!==1
   crown.visible=mask.visible&&items[hat].tier>=2
   amulet.visible=charm.visible=trinket>=0
   accent.color.set(colors[items[trinket]?.tier??items[hat]?.tier??2])
   bow.geometry=bows[weapon<0?0:items[weapon].tier>2?2:1]
 }}
}
