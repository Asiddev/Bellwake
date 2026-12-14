import * as T from 'three'
import {piece,flat,glow,rock,cube,cone} from './land'
const plate=new T.MeshStandardMaterial({color:0x38455c,metalness:.42,roughness:.42})
const rim=new T.MeshStandardMaterial({color:0x99aec7,metalness:.37,roughness:.3})
const brass=new T.MeshStandardMaterial({color:0xdba654,roughness:.31,metalness:.29})
const gem=glow(0x65edff),lamp=glow(0xffc757)
const jewel=new T.OctahedronGeometry(1)
const curved=new T.SphereGeometry(1,14,10)
const ring=new T.TorusGeometry(.036,.008,5,10)
export function armor(root:T.Group,horse?:T.Group){
 const saddle=horse?1.91:1.65
 const metal=horse?brass:rim
 function attach(name:string,o:T.Object3D){
    if(horse)horse.getObjectByName(name)?.attach(o)
 }
 if(horse){
   horse.updateMatrixWorld(true)
   const colors:Record<string,number>={Main:0x24202a,Main_Light:0x403943,Main_Dark:0x171320,Muzzle:0x322929,Hooves:0x6f5a44,Hair:0x12101a}
   horse.traverse(m=>{if(m instanceof T.Mesh&&colors[m.material.name]){m.material=m.material.clone();m.material.color.setHex(colors[m.material.name])}})
   const mask=new T.Group();root.add(mask)
   piece(mask,curved,rim,0,2.255,1.55,.211,.185,.207)
   piece(mask,curved,plate,0,2.25,1.572,.214,.162,.211)
   for(const s of [-1,1]){
    piece(mask,cone,brass,s*.077,2.433,1.51,.044,.176,.049).rotation.z=-s*.22
    piece(mask,cube,brass,s*.069,2.116,1.677,.028,.451,.029).rotation.x=-.58
   }
   piece(mask,rock,rim,0,2.11,1.674,.082,.27,.045).rotation.x=-.58
   piece(mask,jewel,brass,0,2.29,1.79,.065,.094,.024)
   attach('Head',mask)
   for(let i=0;i<5;i++){
    const g=new T.Group();root.add(g)
    const w=.395-i*.03
    g.position.set(0,1.64+.143*i,.82+.112*i)
    piece(g,curved,metal,0,0,0,w,.177,w*1.14)
    piece(g,curved,plate,0,.027,0,w*.986,.18,w*1.15)
    piece(g,cone,metal,0,.154,-w*.87,.046,.161,.045).rotation.x=-.4
    attach(i<=1?'Neck1':i<=3?'Neck2':'Neck3',g)
   }
 }
 const y=horse?1.55:1.26
 for(const s of [-1,1]){
   const pauldron=new T.Group();root.add(pauldron)
   pauldron.position.set(s*(horse?.36:.465),y,.77)
   for(let i=0;i<3;i++){
     piece(pauldron,rock,metal,0,.17-i*.16,0,.128,.216,.356-.034*i)
     piece(pauldron,rock,plate,s*.018,.197-i*.16,0,.136,.21,.34-.034*i)
   }
   piece(pauldron,jewel,metal,s*.173,.108,0,.057,.2,.167)
   piece(pauldron,jewel,horse?brass:gem,s*.212,.108,0,.041,.123,.097)
   for(let k=0;k<5;k++)piece(pauldron,rock,metal,s*.117,-.034+k*.056,-.194,.021,.022,.022)
   attach('Torso3',pauldron)
   piece(root,cube,metal,s*.475,saddle-.254,-.33,.077,.063,.35)
   piece(root,jewel,horse?brass:gem,s*.51,saddle-.307,-.33,.027,.071,.047)
   for(let n=0;n<14;n++)piece(root,ring,metal,s*.518,saddle-.43-.179*Math.sin(n*Math.PI/13),.47-.062*n).rotation.y=n%2?1.5:.31
 }
 const light=new T.Group();root.add(light)
 light.position.set(-.62,saddle-.44,-.588)
 piece(light,cube,horse?lamp:gem,0,0,0,.139,.224,.13)
 for(const s of [-1,1]){
   piece(light,cube,metal,0,s*.129,0,.2,.041,.192)
   piece(light,cube,plate,s*.068,0,0,.023,.23,.162)
 }
 piece(light,ring,brass,0,.19,0)
 if(!horse){
   piece(root,cube,plate,-.411,1.941,-.744,.04,1.59,.04).rotation.x=-.19
   piece(root,jewel,gem,-.411,2.786,-.899,.06,.183,.06)
   const cloth=piece(root,new T.PlaneGeometry(1.08,.46,12,3),new T.MeshStandardMaterial({color:0x194598,side:T.DoubleSide}),-.411,2.41,-1.42)
   cloth.rotation.y=Math.PI/2
   const pos=cloth.geometry.attributes.position
   return (t:number)=>{
     light.rotation.z=.18*Math.sin(t*5)
     for(let i=0;i<pos.count;i++){
       const x=pos.getX(i)
       pos.setZ(i,.141*Math.sin(x*5-t*6)*(x+.54))
       pos.setY(i,(.5-Math.floor(i/13)/3)*(.45-.24*(x+.54))+.06*Math.sin(x*6-t*5))
     }
     pos.needsUpdate=true
   }
 }
 return (t:number)=>{light.rotation.z=.18*Math.sin(t*5)}
}
export function whiteFur(){
 const fur=new T.MeshStandardMaterial({color:0xe3ecfb,roughness:.87})
 fur.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 localPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPosition=position;')
   s.fragmentShader='varying vec3 localPosition;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=localPosition;
    float waves=p.z*24.+sin(p.y*5.+p.z*8.)*1.05+sin(7.*p.x+p.z*12.)*.4;
    float stripe=smoothstep(.67,.83,cos(waves)+sin(p.y*8.+p.z*10.)*.18);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.051,.062,.095),stripe*smoothstep(-.78,.1,p.y));
    diffuseColor.rgb*=.93+.07*sin(315.*p.y+15.*p.z);
   `)
 }
 return fur
}
