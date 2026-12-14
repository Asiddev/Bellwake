import {training,hunts} from './guild.ts'
// All coordinate markers and progression data are shared by prediction, server and UI.
export const town={x:0,z:78}
export const mira={x:-2.35,z:76.2}
export const outpost={x:78,z:116}
export const quartermasters=[{x:2.85,z:82.4},{x:80.85,z:114.4}]
export const smith={x:5.6,z:70.4}
export const houses=[
 [-11,78,1,0], [12,78,1,1],[-12,65,1.1,2],[14,65,.94,0],
 [-19,90,1,1],[15,92,1,2],[-27,65,.83,0],[0,103,1.24,2],
 [-32,91,.79,2],[28,84,.8,0],[26,65,.86,1],
]
export const caves=[
 {x:-57,z:70,base:1400,name:'Moonstone Grotto',guardian:'Shardback'},
 {x:82,z:17,base:1500,name:'Cinder Vault',guardian:'Ashwing'}
]
export const region=(p:{x:number})=>p.x<1000||p.x>1800?0:p.x<1450?1:2
export const exit=(index:number)=>({x:caves[index].base,z:29})
export const vaults=caves.map(c=>({x:c.base+14,z:-24}))
export const chestCount=7+vaults.length
export const tiers=['Common','Uncommon','Rare','Epic','Legendary']
export const colors=['#e4ddce','#85e594','#78bbff','#d5a0ff','#ffbb56']
export const slots=['Sun ring','Head','Cloak','Charm','Sword']
export type Item={name:string,slot:number,tier:number,power:number,life:number}
export const kits=[[19,20,21,22,23],[24,25,26,27,28]]
export const items:Item[]=[
 {name:'Copper Loop',slot:0,tier:0,power:3,life:0},
 {name:'Wayfarer’s Hood',slot:1,tier:0,power:0,life:8},
 {name:'Mossweave',slot:2,tier:1,power:1,life:12},
 {name:'Honey Amber',slot:3,tier:1,power:4,life:5},
 {name:'Thornwheel',slot:0,tier:1,power:7,life:0},
 {name:'Cobalt Crown',slot:1,tier:2,power:4,life:18},
 {name:'Riverglass',slot:3,tier:2,power:7,life:10},
 {name:'Gale Mantle',slot:2,tier:2,power:5,life:18},
 {name:'Nightbloom',slot:0,tier:3,power:17,life:6},
 {name:'Crown of Roots',slot:1,tier:3,power:7,life:28},
 {name:'Starfall Cape',slot:2,tier:3,power:8,life:30},
 {name:'Heart of Dawn',slot:3,tier:4,power:14,life:28},
 {name:'Eclipse',slot:0,tier:4,power:24,life:12},
 {name:'Ember Sigil',slot:3,tier:3,power:11,life:18},
 {name:'Forged Halo',slot:0,tier:2,power:11,life:3},
 {name:'Harvest Edge',slot:4,tier:1,power:6,life:4},
 {name:'Frostbloom',slot:4,tier:2,power:13,life:8},
 {name:'Solaris',slot:4,tier:4,power:26,life:15},
 {name:'Dusksong',slot:4,tier:3,power:18,life:12},
 ...['Vanguard','Arena champion'].flatMap((set,i)=>['Seal','Helm','Mantle','Medal','Glaive'].map((name,slot)=>({
  name:set+' '+name,slot,tier:i?3:1,power:(i?2:1)*[4,1,2,3,7][slot],life:(i?2:1)*[4,12,14,8,2][slot]
 }))),
]
export const wares=[{id:4,cost:35},{id:5,cost:90},{id:14,cost:120},{id:10,cost:280}]
export const pools=[
 [0,0,1,1,2,3,4,6], // wild
 [2,3,4,5,6,7,14,8], // chests
 [5,6,7,8,13,16], // caves
 [9,9,8,11], // Orrun
 [10,10,13,12,18], // Vaela
]
export type Progress=ReturnType<typeof training>&{
 xp:number, quest:number, wild:number, seals:number, bag:number[],gear:number[],flasks:number
}
export const novice=():Progress=>({...training(),xp:0,quest:0,wild:0,seals:0,bag:[],gear:[-1,-1,-1,-1,-1],flasks:2})
export const plots=Array.from({length:12},(_,i)=>({x:18+(i%4)*2.8,z:73.5+Math.floor(i/4)*3}))
export const recipes=[
 {label:'Harvest Edge',grain:3,ore:0,core:0,id:15},
 {label:'Frostbloom',grain:4,ore:2,core:0,id:16},
 {label:'Dusksong',grain:6,ore:4,core:1,id:18},
 {label:'Solaris',grain:12,ore:8,core:3,id:17},
 {label:'3 healing flasks',grain:2,ore:0,core:0,id:-1}
]
export type Stores={grain:number,ore:number,core:number,repute:number,fields:number[]}
export const townRank=(stores:Stores)=>1+Number(stores.repute>=15)+Number(stores.repute>=60)+Number(stores.repute>=150)
export type Member=[number,string,number,number]
export function level(xp:number){return Math.min(19,1+Math.floor(xp/100))}
export function bonuses(p:Progress,form=0){
 let life=100+5*(level(p.xp)-1)+12*p.talents[1]+(p.job===1?25:p.job===4?20:0),power=level(p.xp)-1+3*p.talents[0]
 for(const id of p.gear)if(items[id]){life+=items[id].life;power+=items[id].power}
 if(p.job===2&&form===2)life=Math.round(life*1.45)
 const rank=level(p.xp),war=p.job===1,pal=p.job===4,hun=p.job===3,dru=p.job===2
 const strength=war||pal?24+rank*3+power*3:dru&&form===2?22+rank*3+power*2:8+rank+power
 const agility=hun||dru&&form===1?24+rank*3+power*3:14+rank*2+Math.floor(power*1.2)+(war?4:0)
 const intellect=war||hun?8+rank:26+rank*3+power*3
 const stamina=life-80
 const armor=Math.round(((war||pal?1100:dru&&form===2?1450:hun?650:430)+stamina*(war||pal?14:dru&&form===2?16:7))*(1+p.talents[1]*.03))
 const magicResist=Math.round((war?260:pal?460:520)+intellect*6+power*12)
 const resilience=p.gear.reduce((sum,id)=>sum+(id>=24?64:id>=19?27:0),0)
 const mitigation=Math.min(.45,armor/(armor+12500)+resilience/2400)
 const armorReduction=Math.min(.62,armor/(armor+7500))
 const spellReduction=Math.min(.55,magicResist/(magicResist+6500))
 const critChance=Math.min(.48,.07+agility*.0018+(war?0:intellect*.0012)+p.talents[0]*.02+(dru&&form===1?.1:0))
 const haste=Math.min(.42,p.talents[2]*.05+rank*.008+power*.0025)
 const dodgeChance=Math.min(.25,.03+agility*.0014+(war?.02:dru&&form===1?.06:0))
 const meleeRange=war||pal?5.8:dru&&form===2?5.8:dru&&form===1?5.2:3.8
 const maxMana=war?0:100+Math.floor((intellect-28)*.35)
 const physical=power+Math.max(0,Math.floor(((hun||dru&&form===1?agility:strength)-10)/10)),spell=power+Math.floor((intellect-10)/9)
 const attackPower=Math.round((hun||dru&&form===1?agility:strength)*2.2+power*6),spellPower=Math.round(intellect*2.4+power*7)
 return {
  life,power,stamina,strength,agility,intellect,armor,magicResist,resilience,mitigation,
  armorReduction,spellReduction,critChance,haste,dodgeChance,meleeRange,maxMana,physical,spell,
  attackPower,spellPower
 }
}
export const beasts=[
 {name:'Bramble wolf',hp:84,gold:16,xp:30},
 {name:'Dewdrop',hp:58,gold:12,xp:24},
 {name:'Duskwing',hp:99,gold:18,xp:34},
 {name:'Shardback',hp:720,gold:80,xp:90},
 {name:'Ashwing',hp:900,gold:100,xp:110},
 ...hunts.map(h=>({name:h.name,hp:h.hp,gold:125,xp:150})),
 {name:'Highwarden Aster',hp:540,gold:35,xp:40},{name:'Warchief Drok',hp:540,gold:35,xp:40}
]
// Home coordinates, creature type, patrol radius
export const dens=[
 [-29,78,1,3],[-37,75,0,3],[-40,83,1,3],[-47,74,0,3],
 [43,81,0,6],[58,70,1,5],[63,48,0,6],[73,30,2,4],
 [-80,49,0,7],[-74,41,1,5],[-53,25,2,5],[-72,-26,1,7],
 [-27,-68,2,6],[8,-73,0,6],[33,-87,2,4],
 [-45,115,0,5],[50,121,1,7],[100,99,1,4],[-90,-98,2,5],
 [1395,14,2,3],[1407,9,1,3],[1400,-19,3,2],[1387,-2,0,4],[1415,-6,2,5],
 [1494,12,2,3],[1506,9,0,4],[1500,-20,4,3],[1485,-4,2,4],[1511,0,0,3],
 [1994,47,10,2],[2006,-47,11,2],
 ...hunts.map((h,i)=>[h.x+6,h.z-7,i+5,4]),
 ...Array.from({length:52},(_,i)=>[Math.sin(i*2.4)*(488+i%3*38),Math.cos(i*2.4)*(488+i%3*38),i%3,10]),
 ...Array.from({length:86},(_,i)=>[Math.sin(i*2.4)*(165+i%8*35),Math.cos(i*2.4)*(165+i%8*35),i%3,9])
]
export type Mob=[number,number,number,number,number,number,number,number,number] // index, x, z, hp, yaw, warning ticks, maximum, sunder, participants
export const tracks=[
 {name:'A bell in the dark',detail:'Meet Mira at the market'},
 {name:'The west road',detail:'Defeat two roaming beasts'},
 {name:'Below the orchard',detail:'Defeat Shardback in Moonstone Grotto'},
 {name:'The Walking Grove',detail:'Defeat Orrun in the valley'},
 {name:'The Stormwing',detail:'Defeat Vaela in Violet Hollow'},
 {name:'Embers in the deep',detail:'Defeat Ashwing in Cinder Vault'},
 {name:'Home to Bellhaven',detail:'Return to Mira for your reward'},
 {name:'Keeper of the vale',detail:'Explore, find treasure and hunt again'}
]
export function stage(p:Progress,kills:number){
 if(p.quest===0)return 0
 if(p.quest===2)return 7
 return p.wild<2?1:!(p.seals&1)?2:!(kills&1)?3:!(kills&2)?4:!(p.seals&2)?5:6
}
