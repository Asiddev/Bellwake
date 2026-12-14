import * as T from 'three'
import {inside,posts,home,teams,colors} from '../shared/arena'
import {ground,dist,random,type Snap} from '../shared/vale'
import {v,batch,rock,cone,cube,flat,glow,piece} from './land'
export function crossing(scene:T.Scene){
 const valley=new T.Group();scene.add(valley)
 const rand=random(842)
 const floor=new T.PlaneGeometry(140,180,140,180).rotateX(-Math.PI/2)
 const pos=floor.attributes.position,col=new Float32Array(pos.count*3)
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i)
   pos.setY(i,ground(2000+x,z)-.04)
   const road=Math.min(Math.abs(x),Math.abs(Math.abs(x)-22*Math.cos(z*.031)))
   const c=new T.Color(0xa0bb43).lerp(new T.Color(0x388457),.43+.23*Math.sin(x*.31)+.21*Math.cos(z*.27)).lerp(new T.Color(0xe6b774),T.MathUtils.clamp(3.9-road+rand(),0,1))
   c.multiplyScalar(.88+rand()*.18).toArray(col,i*3)
 }
 floor.setAttribute('color',new T.BufferAttribute(col,3));floor.computeVertexNormals()
 piece(valley,floor,new T.MeshLambertMaterial({vertexColors:true}),2000,0,0).receiveShadow=true
 const stones=batch(valley,rock,950),wood=batch(valley,cube,900),tree=batch(valley,cone,1450),columns=batch(valley,new T.CylinderGeometry(.96,1,1,12),100)
 for(let i=0;i<410;i++){
  const sign=i%2?1:-1
  const x=2000+(i%4<2?sign*(39+rand()*19):rand()*94-47)
  const z=i%4<2?rand()*146-73:sign*(64+rand()*15)
  const h=rand()*16+6
  stones(x,h*.3,z,5,h*.64,6,rand()<.5?0x4a5763:0x657681,x,.1)
  for(let j=0;j<3;j++)tree(x,1+h+j*2,z,3.4-j*.66,7-j,3.4-j*.66,[0x184946,0x266858,0x3e9570][j])
 }
 for(const [u,z] of posts){
  const x=2000+u,y=ground(x,z),team=z>0?0:1,h=Math.abs(z)>30?11:6
  columns(x,y+h/2-.5,z,2.43,h+1,2.43,0x998877)
  for(let i=0;i<4;i++)columns(x,y+i*h/3,z,2.61,.44,2.61,0x554954)
  tree(x,y+h+2.5,z,3.46,5.5,3.46,colors[team])
  for(let i=0;i<8;i++){
    const a=i*.7854
    wood(x+Math.sin(a)*2.36,y+h*.77,z+Math.cos(a)*2.36,.4,1.34,.3,0x282434,a)
  }
  wood(x,y+h+6,z,.12,3,.15,0x6a4631)
  wood(x+1.57,y+h+6.57,z,3.2,1.58,.1,colors[team])
 }
 const flags=colors.map((color,side)=>{
   const f=new T.Group();valley.add(f)
   const h=home(side)
   wood(2000,6,h.z+(side?-8:8),28,5,1.5,0x644431)
   for(let i=0;i<17;i++)wood(1987.2+i*1.6,8,h.z+(side?-8:8),1.34,2.4,1.7,0x956137)
   const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide})
   piece(valley,new T.RingGeometry(2.8,3.1,48).rotateX(-Math.PI/2),mat,2000,4.16,h.z)
   piece(f,cube,flat(0x583727),0,2.9,0,.13,5.8,.13)
   piece(f,cube,flat(color),1.65,4.49,0,3.3,2.15,.08)
   piece(f,cube,glow(0xffdf85),1.57,4.49,0,.92,.92,.11).rotation.z=.785
   piece(f,rock,glow(0xffe7a1),0,5.96,0,.24,.37,.24)
   return f
 })
 const hud=document.getElementById('score')!,canvas=document.getElementById('radar') as HTMLCanvasElement
 return (s:Snap,clock:number)=>{
   valley.visible=inside(s.body)
   const m=s.match
   hud.hidden=!m&&!s.waiting
   hud.textContent=s.waiting?'Queued · Enter to cancel':''
   if(!m)return
   const side=s.stats.side,own=m.flags[side],enemy=m.flags[1-side]
   const player=m.players.find(p=>p[0]===enemy.carrier)
   const carrying=player&&Math.hypot(player[3]-s.body.x,player[4]-s.body.z)<.02
   const goal=own.carrier||own.drop?own:enemy.carrier?home(side):enemy
   const msg=own.carrier?'Intercept their carrier':own.drop?'Return your banner':carrying?'Bring the banner home':enemy.carrier?'Cover your carrier':'Take the enemy banner'
   hud.textContent=(m.practice?'Practice · ':'')+'Skyreach Crossing   '+Math.floor(m.clock/60)+':'+String(m.clock%60).padStart(2,'0')+'\n'+teams[0]+'   '+m.scores[0]+'  /  '+m.scores[1]+'   '+teams[1]+'\n'+msg+'  ·  '+Math.round(dist(s.body,goal))+' m'
   const ctx=canvas.getContext('2d')!
   ctx.fillStyle='#203e36';ctx.fillRect(0,0,320,320)
   const px=(x:number)=>160+(x-2000)*2.35,pz=(z:number)=>160+z*2.35
   ctx.fillStyle='#517150';ctx.fillRect(77,18,166,284)
   ctx.fillStyle='#897453';ctx.fillRect(149,28,22,264)
   m.flags.forEach((pt,i)=>{
     const f=flags[i];f.position.set(pt.x,ground(pt.x,pt.z)+(pt.carrier?1.5:0),pt.z)
     f.rotation.y=.28*Math.sin(clock*3);f.scale.setScalar(pt.carrier?.63:1)
     ctx.fillStyle=i?'#ff8b75':'#73c7ff';ctx.fillRect(px(pt.x)-10,pz(pt.z)-10,20,20)
   })
   for(const [,n,team,x,z] of m.players){
    ctx.beginPath();ctx.arc(px(x),pz(z),7,0,6.29);ctx.fillStyle=team?'#cf432a':'#3b8aff';ctx.fill()
   }
   ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(px(s.body.x),pz(s.body.z),6,0,6.29);ctx.fill()
 }
}
