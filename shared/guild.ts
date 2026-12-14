export const classes=[
 {name:'Mage',role:'Ranged damage',skills:['Frostbolt','Fireburst'],info:['Freeze creatures for 3s. Titans take cold damage.','Level 2 · Blast enemies within 8 m of the target.'],base:[88,112],cool:[2,5],color:['#8aeeff','#ff9532']},
 {name:'Warrior',role:'Front line',skills:['Sunder','Bulwark'],info:['Melee · Cost 10 rage. Adds 5% damage per stack for 12s, up to 5. Strike for rage. 3 charges 8–25 m and grants 30 rage.','Take 55% less damage for 6s.'],base:[58,0],cool:[1.2,12],color:['#ff8046','#ffda73']},
 {name:'Dawncaller',role:'Party healing',skills:['Sunlance','Bloom'],info:['Pierce one enemy and heal your nearby party for 12.','Restore 45 health to your party within 24 m.'],base:[94,0],cool:[4,10],color:['#ffdf71','#5cffc1']}
]
export const talents=[
 {name:'Momentum',cap:7,info:'+3 power for every attack'},
 {name:'Resolve',cap:6,info:'+600 maximum health'},
 {name:'Attunement',cap:6,info:'Class abilities recharge 5% faster'}
]
export const contracts=[
 {title:'Bread for Bellhaven',task:'Harvest sunwheat',target:3,gold:36,xp:70},
 {title:'Clear the trails',task:'Defeat roaming creatures',target:5,gold:60,xp:90},
 {title:'The great hunt',task:'Defeat an elite or titan',target:1,gold:85,xp:120}
]
export const bracket=(xp:number)=>xp<400?0:xp<900?1:2
export const day=()=>Math.floor(Date.now()/86400000)
export const training=()=>({job:0,mana:100,side:0,mounts:0,rage:0,talents:[0,0,0],condition:100,guard:0,guild:0,day:day(),counts:[0,0,0],claims:0})
export const cost=(condition:number)=>Math.ceil((100-condition)/4)
export function points(s:{xp:number,talents:number[]}){return Math.min(18,Math.floor(s.xp/100))-s.talents.reduce((a,b)=>a+b,0)}
export const hunts=[
 {x:-307,z:191,name:'Crownfang',zone:'Amberwood',hp:740,model:0,radius:6},
 {x:336,z:242,name:'Magmabloom',zone:'Cinder Spine',hp:930,model:1,radius:8},
 {x:-145,z:-302,name:'The Glass King',zone:'Frostfell',hp:1160,model:3,radius:7},
 {x:223,z:-274,name:'Vesper',zone:'White Spires',hp:880,model:2,radius:6},
 {x:4,z:408,name:'Thornmaw',zone:'South Downs',hp:1050,model:0,radius:7},
]
export type Board={
 self:number, guilds:{id:number,name:string,roster:string[]}[],
 peers:[number,string][],
 offers:{id:number,seller:number,name:string,price:number,item:number,to:number}[]
}
export function mobHealth(base:number,players:number,elite:boolean){
 return Math.round(base*(1+(Math.max(1,players)-1)*(elite?.62:.42)))
}
