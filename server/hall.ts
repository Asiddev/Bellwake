import type {Player} from './main.ts'
import {classes,points,talents,day,cost,contracts,type Board} from '../shared/guild.ts'
import {mira,smith,town,bonuses,items} from '../shared/adventure.ts'
import {dist} from '../shared/vale.ts'
const near=(p:Player)=>dist(p.body,town)<32
const tell=(p:Player,text:string)=>p.c.send('note',text)
export function rollover(p:Player){
 const s=p.stats
 if(s.day!==day()){s.day=day();s.claims=0;s.counts=[0,0,0]}
}
export function hurt(p:Player,amount:number,kind:'phys'|'spell'='phys'){
 const s=p.stats
 if(s.down||p.body.dash||p.body.divine>0)return
 const attrs=bonuses(s,p.body.form)
 if(amount<40&&Math.random()<attrs.dodgeChance){
  p.c.send('combat',['DODGE','#a6f3ff'])
  return
 }
 const armorMult=kind==='spell'?1-attrs.spellReduction*.35:1-attrs.armorReduction*.35
 let reduced=Math.max(1,Math.ceil(amount*(s.guard>0?.45:1)*armorMult))
 if(p.body.shield>0){
  const absorbed=Math.min(p.body.shield,reduced)
  p.body.shield-=absorbed;reduced-=absorbed
  if(!reduced){p.c.send('combat',['ABSORB','#86ecff']);return}
 }
 s.hp=Math.max(0,s.hp-reduced)
 p.regen=150
 if(!p.body.castAct){p.body.cast=p.body.castTotal=0;p.body.riding=0}
 else p.body.riding=0
 if(s.job===1||(s.job===2&&p.body.form===2))s.rage=Math.min(100,s.rage+8)
 s.condition=Math.max(0,s.condition-(s.hp?2:15))
 if(!s.hp){s.down=120;p.casting=null;p.body.cast=p.body.castTotal=0;p.body.castAct='';p.body.form=0;p.body.shield=0;p.body.divine=0}
 p.c.send('hurt',s.hp)
}
export function training(p:Player,op:string,id:number){
 const s=p.stats,life=bonuses(s).life
 if(op==='class'&&classes[id]){
   if(!near(p)||p.attack||p.regen>0)return tell(p,'Change class in Bellhaven outside combat')
   s.job=id;s.guard=0;p.body.form=0;p.body.shield=0;p.body.divine=0;p.cds.fill(0);s.mana=bonuses(s,0).maxMana
   if(id===3&&!p.pet)p.pet={kind:0,x:p.body.x+2,z:p.body.z+2,yaw:0,hp:140,max:140,cd:0,name:'Timber Wolf',targetKind:'',targetId:-1}
   if(id!==3)p.pet=null
   tell(p,classes[id].name+' trained')
 }else if(op==='learn'&&talents[id]){
   if(points(s)<1||s.talents[id]>=talents[id].cap)return tell(p,'Earn more talent points by leveling up')
   s.talents[id]++;tell(p,talents[id].name+' · Rank '+s.talents[id])
 }else if(op==='reset'&&near(p)&&p.regen<=0){
   s.talents.fill(0);tell(p,'Talent points refunded')
 }else if(op==='repair'&&dist(p.body,smith)<4){
   const due=cost(s.condition)
   if(due>s.gold)return tell(p,'Not enough gold')
   s.gold-=due;s.condition=100;tell(p,'Repaired all gear · '+due+'g')
 }else if(op==='daily'&&contracts[id]&&dist(p.body,mira)<4){
   rollover(p)
   const task=contracts[id]
   if((s.claims&(1<<id))||s.counts[id]<task.target)return tell(p,'No reward available')
   s.claims|=1<<id;s.gold+=task.gold;s.xp+=task.xp
   tell(p,task.title+' · +'+task.gold+'g · +'+task.xp+' XP')
 }else return
 const max=bonuses(s).life
 s.hp=Math.max(1,Math.min(max,s.hp+max-life))
}
// Transactions run synchronously in the realm's simulation process.
// One reservation per item. Every purchase validates both inventories at settlement.
export class Hall {
 guilds=new Map<number,string>()
 offers:Board['offers']=[]
 serial=0
 people:Map<string,Player>
 constructor(people:Map<string,Player>){this.people=people}
 send(p:Player){
  const peers=[...this.people.values()]
  const data:Board={self:p.id,peers:peers.map(q=>[q.id,q.name]),
    guilds:[...this.guilds].map(([id,name])=>({id,name,roster:peers.filter(q=>q.stats.guild===id).map(q=>q.name)})),
    offers:this.offers.filter(o=>!o.to||o.to===p.id||o.seller===p.id)}
  p.c.send('board',data)
 }
 refresh(){
   for(const id of this.guilds.keys())if(![...this.people.values()].some(q=>q.stats.guild===id))this.guilds.delete(id)
   for(const q of this.people.values())if(q.viewing)this.send(q)
 }
 remove(p:Player){
   this.offers=this.offers.filter(o=>o.seller!==p.id&&o.to!==p.id)
   this.refresh()
 }
 action(p:Player,data:unknown,tick:number){
   if(!Array.isArray(data))return
   const [op,id,price,to]=data,s=p.stats
   if(op==='close'){p.viewing=false;return}
   if(p.boardAt>tick)return
   p.boardAt=tick+3
   if(op==='board'){p.viewing=true;this.send(p);return}
   if(s.down)return
   const find=(i:number)=>[...this.people.values()].find(q=>q.id===i)
   if(op==='create'&&!s.guild&&typeof id==='string'){
     const name=id.trim()
     if(!/^[a-zA-Z0-9][a-zA-Z0-9 -]{2,21}$/.test(name))return tell(p,'Use 3–22 letters, numbers, spaces or hyphens')
     if([...this.guilds.values()].some(v=>v.toLowerCase()===name.toLowerCase()))return tell(p,'Guild name taken')
     s.guild=++this.serial;this.guilds.set(s.guild,name);tell(p,'Founded '+name)
   }else if(op==='guild'&&Number.isSafeInteger(id)&&(id===0||this.guilds.has(id)&&!s.guild)){
     s.guild=id;tell(p,id?'Joined '+this.guilds.get(id):'Left guild')
   }else if(op==='cancel'){
     this.offers=this.offers.filter(o=>o.id!==id||o.seller!==p.id)
   }else if(!near(p)){return tell(p,'Return to Bellhaven to trade')}
   else if(op==='list'){
     if(id>=19)return tell(p,'Quartermaster gear is bound')
     if(!s.bag.includes(id)||!Number.isSafeInteger(price)||price<0||price>9999||!Number.isSafeInteger(to)||to===p.id||to&&!find(to))return tell(p,'Check item, recipient and price')
     if(this.offers.some(o=>o.seller===p.id&&o.item===id))return tell(p,'Cancel the current listing first')
     if(this.offers.filter(o=>o.seller===p.id).length>=4)return tell(p,'Four active listings per player')
     this.offers.push({id:++this.serial,seller:p.id,name:p.name,item:id,price,to})
     if(to)tell(find(to)!,p.name+' offered '+items[id].name+' · K → Market')
     tell(p,to?'Private offer sent':'Item listed')
   }else if(op==='purchase'){
     const offer=this.offers.find(o=>o.id===id)
     if(!offer||offer.to&&offer.to!==p.id)return tell(p,'Offer unavailable')
     const {seller,item,price}=offer,q=find(seller)
     if(!q||q===p||!q.stats.bag.includes(item)||s.bag.includes(item)||q.stats.down||q.regen>0)return tell(p,'Seller unavailable or item already owned')
     if(s.gold<price)return tell(p,'Not enough gold')
     const t=q.stats,slot=items[item].slot
     this.offers=this.offers.filter(o=>o.id!==id)
     t.bag.splice(t.bag.indexOf(item),1)
     if(t.gear[slot]===item)t.gear[slot]=-1
     t.hp=Math.min(t.hp,bonuses(t).life)
     t.gold+=price;s.gold-=price;s.bag.push(item)
     if(s.gear[slot]<0){s.gear[slot]=item;s.hp+=items[item].life}
     tell(p,'Received '+items[item].name);tell(q,items[item].name+' sold · +'+price+'g')
   }else return
   this.refresh()
 }
}
