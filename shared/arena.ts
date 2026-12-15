export const teams=['Humans','Iron Legion']
export const colors=[0x328fea,0xe4472a]
export const inside=(p:{x:number})=>p.x>1800
export const home=(side:number)=>({x:2000,z:side?-51:51})
export const WILD_Z=-120
export const inWilderness=(p:{x:number,z:number})=>p.x<1000&&p.z<WILD_Z
export const wildLevel=(p:{x:number,z:number})=>inWilderness(p)?Math.min(30,1+Math.floor((WILD_Z-p.z)/15)):0
export const contested=(p:{x:number,z:number})=>inWilderness(p)||(p.x<1000&&Math.hypot(p.x,p.z-78)>37&&Math.hypot(p.x-78,p.z-116)>30)
export const posts=[[-12,-43],[12,-43],[-12,43],[12,43],[-11,-8],[11,8],[-23,14],[23,-14]]
export type Flag={x:number,z:number,carrier:number,drop:number}
export type Match={scores:number[],flags:Flag[],clock:number,players:[number,string,number,number,number,number,number,number][],practice:boolean}
export function heights(x:number,z:number){
 return Math.min(1,(Math.abs(z)/38)**2)*4+Math.sin((x-2000)*.14)**2*(1.6+Math.cos(z*.16))
}
