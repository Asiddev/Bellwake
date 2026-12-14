import * as T from 'three'
import {piece,flat,glow,rock,cube,ball,cone} from './land'
const alloy=new T.MeshStandardMaterial({color:0x788795,roughness:.38,metalness:.44})
const shell=flat(0x202c3b),white=flat(0xc1ced6),energy=glow(0xff5225),light=glow(0xffebae)
export function sentinel(body:T.Object3D){
 const root=(name:string)=>body.getObjectByName(name)!
 const head=root('Head'),chest=root('spine_03'),waist=root('pelvis')
 for(const [name,scale] of [['spine_01',.135],['spine_02',.15],['pelvis',.185]] as const){
    piece(root(name),rock,shell,0,.04,0,scale,.107,.11)
    piece(root(name),cube,alloy,0,.055,.087,.18,.05,.066)
 }
 piece(chest,rock,alloy,0,.031,0,.281,.18,.158)
 piece(chest,rock,shell,0,.013,.1,.22,.125,.082)
 piece(chest,rock,energy,0,.055,.181,.045,.065,.018)
 piece(chest,cube,light,0,.054,.199,.009,.061,.006)
 piece(head,rock,alloy,0,.126,.01,.125,.162,.115)
 piece(head,cube,shell,0,.104,.099,.194,.077,.075)
 piece(head,cube,energy,0,.105,.139,.177,.02,.012)
 piece(head,cube,light,0,.105,.15,.061,.025,.01)
 piece(head,rock,shell,0,.038,.065,.081,.065,.09)
 for(let i=-2;i<=2;i++)piece(head,cube,alloy,.023*i,.038,.145,.012,.038,.018)
 for(const n of ['l','r']){
   const sign=n==='l'?1:-1
   piece(chest,rock,shell,sign*.176,.054,.024,.136,.142,.149)
   piece(head,cube,alloy,sign*.122,.107,0,.037,.1,.096)
   piece(head,cube,energy,sign*.129,.178,-.015,.013,.132,.015)
   for(const [bone,len,r] of [['upperarm',.28,.064],['lowerarm',.24,.069],['thigh',.41,.087],['calf',.39,.082]] as const){
    const p=root(bone+'_'+n)
    piece(p,ball,shell,0,0,0,r*1.16,r*1.16,r*1.16)
    piece(p,cube,alloy,0,len*.5,0,r*.92,len,r*.95)
    for(const s of [-1,1])piece(p,cube,white,s*r*.7,len*.5,0,r*.3,len,r*.27)
    piece(p,rock,alloy,0,len*.39,0,r*1.15,len*.34,r*1.17)
    piece(p,cube,energy,0,len*.32,r*1.14,r*.62,len*.22,.009)
   }
   const arm=root('upperarm_'+n)
   piece(arm,rock,alloy,0,.021,0,.14,.125,.15)
   piece(root('hand_'+n),rock,shell,0,.074,0,.062,.107,.06)
   piece(root('foot_'+n),rock,alloy,0,.075,0,.085,.152,.082)
 }
}
