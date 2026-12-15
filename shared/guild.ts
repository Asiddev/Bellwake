export type SpellDef={
 key:string,action:string,name:string,cast:number,cool:number,cost:number,costType:'mana'|'rage'|'none',
 range:number,base:number,info:string,color:string,moveCast?:boolean
}
export function needsEnemy(job:number,form:number,action:string){
 if(action==='strike'||action==='charge'||action==='throw')return true
 if(action==='fire')return true
 if(action==='frost')return job!==1&&!(job===2&&form===2)
 return ['pyro','execute','killcmd','dashcat','hoj'].includes(action)
}
export const spellbook:Record<number,SpellDef[]>={
 0:[
  {key:'1',action:'fire',name:'Frostbolt',cast:1.0,cool:1.5,cost:14,costType:'mana',range:36,base:88,color:'#7ce8ff',info:'1.0s cast · Fires a homing frost lance that chills enemies (-45% speed for 4s).'},
  {key:'2',action:'frost',name:'Fireball',cast:1.4,cool:3.0,cost:18,costType:'mana',range:36,base:124,color:'#ff8e36',info:'1.4s cast · Launches a blazing comet that explodes in an 8 m AoE and burns for 3s.'},
  {key:'3',action:'nova',name:'Frost Nova',cast:0,cool:10,cost:20,costType:'mana',range:10,base:76,color:'#a8f3ff',moveCast:true,info:'Instant · Shatters ice in a 10 m ring, rooting all nearby enemies for 3.5s.'},
  {key:'4',action:'pyro',name:'Pyroblast',cast:2.0,cool:10,cost:26,costType:'mana',range:38,base:215,color:'#ff4c1f',info:'2.0s cast · Conjures a massive molten meteor that crushes and knocks back targets.'},
  {key:'5',action:'blink',name:'Blink',cast:0,cool:10,cost:14,costType:'mana',range:16,base:0,color:'#8ecbff',moveCast:true,info:'Instant · Teleport 16 m forward through terrain, breaking roots and stuns.'},
  {key:'6',action:'barrier',name:'Ice Barrier',cast:0,cool:14,cost:18,costType:'mana',range:0,base:0,color:'#6ce6ff',moveCast:true,info:'Instant · Arcane frost shield absorbing heavy damage for 10s.'},
 ],
 1:[
  {key:'1',action:'fire',name:'Sunder',cast:0,cool:1.2,cost:10,costType:'rage',range:5.8,base:68,color:'#ff8046',moveCast:true,info:'Instant melee (5.8 m) · Cost 10 rage. +5% damage taken per stack (up to 5) for 12s.'},
  {key:'2',action:'frost',name:'Bulwark',cast:0,cool:12,cost:0,costType:'rage',range:0,base:0,color:'#ffda73',moveCast:true,info:'Instant · Take 55% less damage and boost parry/armor for 6s.'},
  {key:'3',action:'charge',name:'Charge',cast:0,cool:10,cost:0,costType:'rage',range:28,base:35,color:'#ffb85c',moveCast:true,info:'Instant (6–28 m) · Rush into combat, stagger target 1.5s, and gain +30 rage.'},
  {key:'4',action:'throw',name:'Shatter Throw',cast:0,cool:0.8,cost:0,costType:'rage',range:32,base:36,color:'#ffe48f',moveCast:true,info:'Instant · Hurl your sun-blade up to 32 m to pull enemies and build +12 rage.'},
  {key:'5',action:'whirlwind',name:'Whirlwind',cast:0.45,cool:6,cost:25,costType:'rage',range:6.8,base:118,color:'#ff9a44',moveCast:true,info:'0.45s spin · Cost 25 rage. Cleaves every enemy within 6.8 m in a 360° cyclone.'},
  {key:'6',action:'execute',name:'Execute',cast:0.55,cool:7,cost:20,costType:'rage',range:6.0,base:125,color:'#ff3b3b',moveCast:true,info:'0.55s slam · Cost 20 rage. Deals 2.4× lethal damage to targets under 35% HP.'},
 ],
 2:[
  {key:'1',action:'fire',name:'Wrath',cast:0.95,cool:1.2,cost:10,costType:'mana',range:34,base:86,color:'#8bff66',info:'0.95s cast · Fires a solar nature bolt that streaks to your target.'},
  {key:'2',action:'frost',name:'Moonfire',cast:0,cool:2.5,cost:14,costType:'mana',range:34,base:72,color:'#c2a6ff',moveCast:true,info:'Instant · Strikes with lunar radiance and burns with arcane DoT for 4s.'},
  {key:'3',action:'regrowth',name:'Regrowth',cast:1.0,cool:6,cost:20,costType:'mana',range:24,base:120,color:'#69ffad',info:'1.0s cast · Restores heavy health to you and nearby party allies.'},
  {key:'4',action:'throw',name:'Starfire',cast:1.5,cool:3.5,cost:16,costType:'mana',range:36,base:155,color:'#99b8ff',info:'1.5s cast · Calls down an astral star blast onto your target.'},
  {key:'5',action:'catform',name:'Cat Form',cast:0,cool:1.5,cost:0,costType:'none',range:0,base:0,color:'#ffa74d',moveCast:true,info:'Shapeshift · Become a swift Panther (+35% speed, Shred & Ferocious Bite).'},
  {key:'6',action:'bearform',name:'Bear Form',cast:0,cool:1.5,cost:0,costType:'none',range:0,base:0,color:'#b8794d',moveCast:true,info:'Shapeshift · Become an armored Dire Bear (+50% HP & Armor, Mangle & Thrash).'},
 ],
 3:[
  {key:'1',action:'fire',name:'Sniper Shot',cast:1.4,cool:4.0,cost:16,costType:'mana',range:46,base:135,color:'#ffd46e',moveCast:false,info:'1.4s cast · 46 m extreme range! Deals up to +45% bonus damage from afar.'},
  {key:'2',action:'frost',name:'Arcane Shot',cast:0,cool:1.8,cost:12,costType:'mana',range:38,base:88,color:'#93d9ff',moveCast:true,info:'Instant (castable mid-jump!) · Magic arrow that chills target for 3s.'},
  {key:'3',action:'disengage',name:'Disengage',cast:0,cool:9,cost:0,costType:'none',range:14,base:45,color:'#7cff9c',moveCast:true,info:'Instant · Vault 14 m backward out of melee while firing a concussive shot!'},
  {key:'4',action:'throw',name:'Quick Shot',cast:0,cool:0.65,cost:0,costType:'none',range:38,base:46,color:'#ffe49c',moveCast:true,info:'Instant (usable while jumping!) · Rapid bow shot building momentum.'},
  {key:'5',action:'killcmd',name:'Kill Command',cast:0,cool:7,cost:14,costType:'mana',range:32,base:120,color:'#ff6f42',moveCast:true,info:'Instant · Command your pet to leap onto the target and maul them!'},
  {key:'6',action:'tame',name:'Tame / Mend Pet',cast:1.2,cool:8,cost:12,costType:'mana',range:24,base:0,color:'#7affc8',info:'Tame targeted wild beast as your companion, or heal your active pet!'},
 ],
 4:[
  {key:'1',action:'fire',name:'Crusader Strike',cast:0,cool:1.5,cost:8,costType:'mana',range:5.8,base:82,color:'#ffe066',moveCast:true,info:'Instant melee (5.8 m) · Strikes with holy might and restores +200 HP.'},
  {key:'2',action:'frost',name:'Judgement',cast:0,cool:3.5,cost:14,costType:'mana',range:28,base:108,color:'#ffeb7a',moveCast:true,info:'Instant · Hurls a flying hammer of light that slows enemies.'},
  {key:'3',action:'hoj',name:'Hammer Justice',cast:0,cool:12,cost:16,costType:'mana',range:14,base:55,color:'#fff099',moveCast:true,info:'Instant · Stuns the target in place for 2.5s!'},
  {key:'4',action:'throw',name:'Exorcism',cast:0.9,cool:3,cost:14,costType:'mana',range:30,base:115,color:'#ffd580',info:'0.9s cast · Blasts the target with radiant holy fire.'},
  {key:'5',action:'consecrate',name:'Consecration',cast:0,cool:10,cost:22,costType:'mana',range:9,base:48,color:'#ffdf6b',moveCast:true,info:'Instant · Sanctifies 9 m of ground under you, pulsing AoE damage for 5s.'},
  {key:'6',action:'divine',name:'Divine Shield',cast:0,cool:18,cost:20,costType:'mana',range:0,base:110,color:'#fff9ba',moveCast:true,info:'Instant · 4s full damage immunity + instant golden heal!'},
 ],
}
export const druidCatSpells:SpellDef[]=[
 {key:'1',action:'fire',name:'Shred',cast:0,cool:1.0,cost:10,costType:'mana',range:5.2,base:98,color:'#ff9947',moveCast:true,info:'Instant melee · Savage claw strike with +15% crit chance.'},
 {key:'2',action:'frost',name:'Ferocious Bite',cast:0,cool:3.5,cost:16,costType:'mana',range:5.2,base:155,color:'#ff4c3b',moveCast:true,info:'Instant finisher · Massive bite dealing extra damage to wounded targets.'},
 {key:'3',action:'dashcat',name:'Pounce Dash',cast:0,cool:8,cost:0,costType:'none',range:22,base:60,color:'#ffd56b',moveCast:true,info:'Instant · Lunges forward at lightning speed!'},
 {key:'4',action:'throw',name:'Moonfire',cast:0,cool:2.5,cost:14,costType:'mana',range:34,base:72,color:'#c2a6ff',moveCast:true,info:'Instant · Lunar strike + DoT.'},
 {key:'5',action:'catform',name:'Leave Cat',cast:0,cool:1.0,cost:0,costType:'none',range:0,base:0,color:'#8bff66',moveCast:true,info:'Return to Druid humanoid form.'},
 {key:'6',action:'bearform',name:'Bear Form',cast:0,cool:1.5,cost:0,costType:'none',range:0,base:0,color:'#b8794d',moveCast:true,info:'Shapeshift directly into Armored Dire Bear Form.'},
]
export const druidBearSpells:SpellDef[]=[
 {key:'1',action:'fire',name:'Mangle',cast:0,cool:1.4,cost:0,costType:'none',range:5.8,base:88,color:'#ff8f5c',moveCast:true,info:'Instant melee · Heavy bear maul generating +15 rage.'},
 {key:'2',action:'frost',name:'Thrash',cast:0,cool:4.0,cost:15,costType:'rage',range:7.0,base:105,color:'#d97742',moveCast:true,info:'Instant AoE · Cleaves every enemy within 7 m.'},
 {key:'3',action:'regrowth',name:'Frenzied Regen',cast:0,cool:9,cost:20,costType:'rage',range:0,base:140,color:'#69ffad',moveCast:true,info:'Instant · Converts rage into instant healing!'},
 {key:'4',action:'charge',name:'Wild Charge',cast:0,cool:9,cost:0,costType:'none',range:24,base:45,color:'#e39d66',moveCast:true,info:'Instant (6–24 m) · Bear rush + stagger + +25 rage.'},
 {key:'5',action:'catform',name:'Cat Form',cast:0,cool:1.5,cost:0,costType:'none',range:0,base:0,color:'#ffa74d',moveCast:true,info:'Shapeshift directly into Cat Form.'},
 {key:'6',action:'bearform',name:'Leave Bear',cast:0,cool:1.0,cost:0,costType:'none',range:0,base:0,color:'#8bff66',moveCast:true,info:'Return to Druid humanoid form.'},
]
export const classes=[
 {name:'Mage',role:'Ranged spellcaster',skills:['Frostbolt','Fireball'],info:['1.0s cast · Chills enemies (-45% speed).','1.4s cast · Explodes in 8 m AoE + Burn DoT.'],base:[88,124],cool:[1.5,3],color:['#7ce8ff','#ff8e36']},
 {name:'Warrior',role:'Front-line berserker',skills:['Sunder','Bulwark'],info:['Melee (5.8 m) · Cost 10 rage. Stacks +5% vulnerability up to 5×.','Take 55% less damage for 6s.'],base:[68,0],cool:[1.2,12],color:['#ff8046','#ffda73']},
 {name:'Druid',role:'Shapeshifter & nature',skills:['Wrath','Moonfire'],info:['0.95s nature bolt · Cat Form & Bear Form shapeshifting.','Instant lunar DoT + healing.'],base:[86,72],cool:[1.2,2.5],color:['#8bff66','#c2a6ff']},
 {name:'Hunter',role:'Marksman & Beastmaster',skills:['Sniper Shot','Arcane Shot'],info:['1.4s cast · 46 m extreme range bonus!','Instant shot castable mid-jump + Tameable Pet!'],base:[135,88],cool:[4,1.8],color:['#ffd46e','#93d9ff']},
 {name:'Paladin',role:'Holy crusader',skills:['Crusader Strike','Judgement'],info:['Melee (5.8 m) · Strikes + self-heal.','28 m flying hammer + Consecration + Divine Shield.'],base:[82,108],cool:[1.5,3.5],color:['#ffe066','#fff9ba']}
]
export const talents=[
 {name:'Momentum',cap:7,info:'+5 power & +2% crit per rank'},
 {name:'Resolve',cap:6,info:'+600 max health & +3% armor'},
 {name:'Attunement',cap:6,info:'+5% haste (faster casts & cooldowns)'}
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
