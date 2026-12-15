import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const dye=[0xc13621,0x087d8c,0x324980]
const bright=[0xff7245,0x60e6ca,0x739fec]
const canvas=0xd8b581, brass=0xedb953,leather=0x4a281d
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.85})
// Small, rigid attachments in the local space of the animated rib cage.
function pack(skin:number){
 const parts:T.BufferGeometry[]=[]
 function add(g:T.BufferGeometry,c:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){
   const geom=g.index?g.toNonIndexed():g
   geom.rotateZ(rz).rotateY(ry).rotateX(rx).translate(x,y,z)
   const col=new T.Color(c),n=geom.getAttribute('position').count,colors=new Float32Array(n*3)
   for(let i=0;i<n;i++)col.toArray(colors,i*3)
   geom.setAttribute('color',new T.BufferAttribute(colors,3))
   geom.deleteAttribute('uv')
   parts.push(geom)
 }
 function box(w:number,h:number,d:number,c:number,x:number,y:number,z:number,r=.01,rz=0){
   add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,0,0,rz)
 }
 box(.31,.342,.142,leather,0,.079,-.196,.036)
 box(.296,.322,.14,0x95532c,0,.08,-.208,.04)
 box(.315,.158,.059,0xa95d2c,0,.138,-.26,.024)
 box(.32,.025,.051,brass,0,.085,-.269)
 box(.132,.117,.044,0x713620,0,-.005,-.282)
 box(.038,.163,.022,leather,0,.087,-.299)
 box(.038,.038,.019,brass,0,.095,-.312,.004,Math.PI/4)
 for(const s of [-1,1]){
   box(.03,.31,.037,leather,.102*s,.086,-.279)
   box(.046,.041,.023,brass,.102*s,.066,-.296)
   box(.026,.018,.026,leather,.102*s,.066,-.301)
   box(.038,.32,.037,leather,.168*s,.15,-.097,.009,-s*.14)
   box(.088,.14,.102,0x6a3926,.165*s,.012,-.195)
   box(.091,.025,.11,0xb77940,.165*s,.055,-.195)
 }
 add(new T.CylinderGeometry(.067,.067,.444,12),canvas,0,.263,-.213,0,0,Math.PI*.5)
 for(const s of [-1,1]){
   for(const d of [.108,.197])add(new T.CylinderGeometry(.07,.07,.026,12),d>.17?0xa3714b:leather,s*d,.263,-.213,0,0,Math.PI*.5)
   add(new T.TorusGeometry(.04,.006,4,12),0x996239,s*.222,.263,-.213,0,Math.PI*.5)
 }
 add(new T.SphereGeometry(.056,8,6),0x258895,.179,-.039,-.25)
 box(.053,.052,.048,brass,.179,.016,-.25)
 for(let i=0;i<3;i++){
   const roll=new T.TorusGeometry(.135-i*.014,.038,6,19).scale(1,.91,1)
   add(roll,i===1?bright[skin]:dye[skin],0,.355+i*.028,0,1.42,0,0)
 }
 return mergeGeometries(parts)
}
const packs=dye.map((_,i)=>pack(i))
const cloth=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
export function outfit(spine:T.Object3D,skin:number){
 const gear=new T.Mesh(packs[skin],fabric)
 gear.castShadow=true
 spine.add(gear)
 const ribbon=new T.PlaneGeometry(.102,.64,1,9),p=ribbon.attributes.position
 const colors=new Float32Array(p.count*3)
 for(let i=0;i<p.count;i++)new T.Color(Math.floor(i/2)===8?brass:i%2?bright[skin]:dye[skin]).toArray(colors,i*3)
 ribbon.setAttribute('color',new T.BufferAttribute(colors,3))
 const scarf=new T.Mesh(ribbon,cloth)
 scarf.frustumCulled=false
 spine.add(scarf)
 let time=skin
 return (dt:number,running:boolean,cloak:boolean)=>{
   gear.visible=scarf.visible=!cloak
   if(cloak)return
   time+=dt*5
   for(let i=0;i<p.count;i++){
     const t=Math.floor(i/2)/9,w=i%2-.5
     p.setXYZ(i,-.092-t*.209+w*.096+Math.sin(time-t*5)*t*.05,
       .404-t*(running?.27:.58)+t*t*(w*.066+Math.sin(time*1.6-3*t)*.047),
       -.097-Math.sin(t*2.4)*.232-t*(running?.58:.079))
   }
   p.needsUpdate=true
   ribbon.computeVertexNormals()
 }
}
