import {chests,dist,ground,target,start,sites,HZ,type Action,type Point,type Boss} from '../shared/vale.ts'
import {quartermasters,kits,bonuses,mira,smith,caves,region,exit,plots,items,pools,dens,beasts,wares,recipes,stage,townRank,type Mob,type Member,type Stores} from '../shared/adventure.ts'
import {hurt,training,rollover} from './hall.ts'
import {classes,mobHealth,hunts} from '../shared/guild.ts'
import type {Player} from './main.ts'

function tell(p:Player,msg:string){p.c.send('note',msg)}
function give(p:Player,id:number){
 const gear=p.stats.gear,it=items[id]
 if(p.stats.bag.includes(id)){const worth=3+it.tier*3;p.stats.gold+=worth;return 'Salvaged '+it.name+' · +'+worth+'g'}
 p.stats.bag.push(id)
 if(gear[it.slot]<0){gear[it.slot]=id;p.stats.hp+=it.life;return 'Equipped '+it.name}
 return it.name+' · B to equip'
}
function creature(i:number,instance=0){
 const [x,z,kind,r]=dens[i],hp=beasts[kind].hp
 return {x,z,i,kind,r,hp,max:hp,instance:kind>=10?-1:instance,stacks:0,sunder:0,players:1,yaw:0,wait:0,cd:0,cold:0,credit:new Set<number>()}
}
export const divide=(total:number,n:number,i:number)=>Math.floor(total/n)+Number(i<total%n)
export class Adventure {
 stores:Stores={grain:0,ore:0,core:0,repute:0,fields:plots.map(()=>0)}
 mobs=dens.map((_,i)=>creature(i)).filter(m=>!region(m))
 bosses:Boss[]=[]
 serial=0
 people:Map<string,Player>
 time=0
 constructor(people:Map<string,Player>){this.people=people}
 group(p:Player){
  return p.team?[...this.people.values()].filter(q=>q.team===p.team):[p]
 }
 list(p:Player):Member[]{return p.team?this.group(p).map(q=>[q.id,q.name,q.stats.hp,bonuses(q.stats).life]):[]}
 leave(p:Player){
  const rest=this.group(p).filter(q=>q!==p)
  p.team=0;p.invite=undefined
  if(rest.length)for(const q of rest)q.team=rest.length>1?rest[0].id:0
  for(const q of this.people.values())if(q.invite?.from===p.id){q.invite=undefined;q.c.send('ask',null)}
 }
 social(p:Player,op:string,id:number){
  if(op==='leave'){this.leave(p);return}
  if(op==='no'){p.invite=undefined;return}
  const find=(id:number)=>[...this.people.values()].find(q=>q.id===id)
  let q=find(id)
  if(op==='invite'&&q&&q!==p&&p.nextInvite<=this.time){
   p.nextInvite=this.time+30
   if(p.stats.side!==q.stats.side)return tell(p,'Choose a player from your faction')
   if(dist(p.body,q.body)>45)return tell(p,'Move closer to invite')
   if(q.team&&p.team)return tell(p,'Already in a party')
   const request=!!q.team
   if(request)q=find(q.team)!
   if(this.group(q).length>=5||this.group(p).length>=5)return tell(p,'Party is full')
   if(q.invite&&q.invite.expires>this.time)return tell(p,'They have a pending invitation')
   q.invite={from:p.id,expires:this.time+HZ*25,request}
   q.c.send('ask',[p.name,request,p.id]);tell(p,request?'Join request sent':'Party invitation sent')
  }
  if(op!=='yes'||!p.invite||p.invite.from!==id||!q)return
  const {expires,request}=p.invite;p.invite=undefined
  const lead=request?p:q,guest=request?q:p
  if(this.time>expires||guest.team||this.group(lead).length>=5)return tell(p,'Invitation expired or party full')
  lead.team=lead.team||lead.id;guest.team=lead.team
  for(const peer of this.group(lead))tell(peer,guest.name+' joined the party')
 }
 rewards(contributors:Player[],origin:Point,gold:number,xp:number,tier:number,source:string,kind=-1,legacy=-1){
  const paid=new Set<number>()
  for(const p of contributors){
   if(paid.has(p.id))continue
   const party=this.group(p)
   for(const [index,q] of party.entries()){
    if(paid.has(q.id))continue
    paid.add(q.id)
    const share=divide(gold,party.length,index)
    q.stats.gold+=share
    if(dist(q.body,origin)>80&&!contributors.includes(q)){
      q.c.send('reward',{source:'Party gold · '+source,share,xp:0,id:-1,detail:'',split:party.length})
      continue
    }
    q.stats.xp+=xp
    if(kind>=3||legacy===7||legacy===8)q.stats.counts[2]++
    else if(kind>=0)q.stats.counts[1]++
    if(kind===3||kind===4)q.stats.seals|=1<<(kind-3)
    else if(kind>=0)q.stats.wild++
    if(legacy>=7&&legacy<9)q.stats.kills|=1<<(legacy-7)
    let id=-1,detail=''
    if(tier>=0&&(tier!==0||Math.random()<.57)){
     const pool=pools[tier];id=pool[Math.floor(Math.random()*pool.length)]
     if(kind>=0){
       q.drops.push({id:++this.serial,item:id,x:origin.x,z:origin.z,until:this.time+HZ*90,instance:q.instance})
       if(q.drops.length>30)q.drops.shift()
       detail=items[id].name+' · E to loot'
     }else detail=give(q,id)
    }
    if(legacy>=0){q.stats.hp=bonuses(q.stats).life;q.c.send('loot',[legacy,share])}
    q.c.send('reward',{source,share,xp,id,detail,split:party.length})
   }
  }
 }
 boss(id:number){
  const participants=[...this.people.values()].filter(p=>p.contributions.delete(id))
  if(!participants.length)return
  this.stores.core+=3;this.stores.repute+=12
  this.rewards(participants,sites[id],125,140,3+id,sites[id].title,-1,7+id)
 }
 command(p:Player,op:string,id:number){
  if(p.stats.down||!Number.isInteger(id))return
  const s=p.stats,d=this.stores,at=(pt:Point)=>dist(p.body,pt)<4
  training(p,op,id)
  if(op==='charge')this.charge(p)
  if(op==='loot'){this.loot(p,id);return}
  const shop=at(quartermasters[s.side])
  if(op==='kit'&&shop&&kits[id]){
   for(const item of kits[id])if(!s.bag.includes(item))s.bag.push(item)
   tell(p,'Gear added to backpack · B to equip')
  }
  if(op==='stable'&&(at(smith)||shop)&&(id===1||id===2)&&!(s.mounts&id)){
    const price=id===1?0:100
    if(s.gold<price||id===2&&s.xp<300)return tell(p,'Starstripe needs level 4 and 100 gold')
    s.gold-=price;s.mounts|=id;tell(p,id===1?'Bay horse learned · Press V':'Starstripe learned · Press U')
  }
  if(op==='mount'&&(id===1||id===2)){
    const b=p.body
    if(b.riding||b.cast){b.cast=b.riding=b.summon=0;return}
    if(!(s.mounts&id))return tell(p,'Visit Tomas at the forge to learn this mount')
    if(id===2&&s.xp<300)return tell(p,'Reach level 4 for the Starstripe tiger')
    if(b.vy||b.rush||b.dash||p.regen>0||p.attack||p.instance)return tell(p,'Stand still outside combat and caves')
    b.cast=45;b.summon=id;p.c.send('summon',id)
  }
  if(op==='remove'&&id>=0&&id<5&&s.gear[id]>=0){
    s.gear[id]=-1;s.hp=Math.min(s.hp,bonuses(s).life);s.mana=Math.min(s.mana,bonuses(s).maxMana)
    tell(p,'Returned to backpack')
  }
  if(op==='equip'&&s.bag.includes(id)&&items[id]){
   const before=bonuses(s).life
   s.gear[items[id].slot]=id;s.hp=Math.max(1,Math.min(bonuses(s).life,s.hp+bonuses(s).life-before))
   tell(p,items[id].name+' equipped')
  }
  if(op==='quest'&&at(mira)){
   if(!s.quest){s.quest=1;s.xp+=20;tell(p,'Quest accepted · Follow the golden arrow')}
   else if(stage(s,s.kills)===6){s.quest=2;s.gold+=300;s.xp+=240;tell(p,'Keeper of the vale · +300g · '+give(p,11))}
  }
  if(op==='flask'){
   if(s.flasks<=0||s.hp>=bonuses(s).life)return tell(p,s.flasks?'Already at full health':'Craft more flasks in town')
   s.flasks--;s.hp=Math.min(bonuses(s).life,s.hp+60);tell(p,'Healing flask · '+s.flasks+' left')
  }
  if(op==='buy'&&at(smith)&&wares[id]){
   const w=wares[id]
   if(s.bag.includes(w.id)||s.gold<w.cost)return tell(p,'Already owned or not enough gold')
   s.gold-=w.cost;tell(p,give(p,w.id))
  }
  if(op==='craft'&&at(smith)&&recipes[id]){
   const r=recipes[id]
   if(s.bag.includes(r.id)||s.flasks>=12&&r.id<0)return tell(p,'Already stocked')
   if(d.grain<r.grain||d.ore<r.ore||d.core<r.core)return tell(p,'Village supplies are low')
   d.grain-=r.grain;d.core-=r.core;d.ore-=r.ore;d.repute+=2;s.xp+=15
   if(r.id<0){s.flasks+=3;tell(p,'Brewed three flasks')}
   else tell(p,give(p,r.id))
  }
  if(op==='home'){
   if(p.regen>0||p.attack)return tell(p,'Finish combat before recalling')
   this.teleport(p,0,84)
  }
 }
 teleport(p:Player,x:number,z:number){
  p.focus=-1;p.instance=0
  if(x>1000){
   const r=region({x}),member=this.group(p).find(q=>q!==p&&q.instance&&region(q.body)===r)
   p.instance=member?.instance||++this.serial
   if(!member)dens.forEach(([cx],i)=>{if(region({x:cx})===r)this.mobs.push(creature(i,p.instance))})
  }
  p.body={...start(),x,z,y:ground(x,z)};p.queue.length=0;p.action=null
  p.c.send('warp',p.body)
 }
 loot(p:Player,id=0){
   const index=p.drops.findIndex(d=>d.instance===p.instance&&(!id||id===d.id)&&dist(d,p.body)<5&&d.until>this.time)
   if(index<0){if(id)tell(p,'Move within 5 m of your loot');return false}
   const [d]=p.drops.splice(index,1)
   p.c.send('pickup',d.item);tell(p,give(p,d.item));return true
 }
 interact(p:Player){
  if(this.loot(p))return
  const s=p.stats,d=this.stores
  for(const [i,c] of caves.entries()){
   if(dist(p.body,c)<3.8){this.teleport(p,c.base,24);return}
   if(dist(p.body,exit(i))<4){this.teleport(p,c.x,c.z+3);return}
  }
  if(dist(p.body,quartermasters[s.side])<4){p.c.send('panel','vendor');return}
  if(dist(p.body,mira)<4||dist(p.body,smith)<4){p.c.send('panel',dist(p.body,mira)<4?'quest':'forge');return}
  const plot=plots.findIndex(pt=>dist(p.body,pt)<1.55)
  if(plot>=0){
   const left=d.fields[plot]
   if(left===0){d.fields[plot]=HZ*18;tell(p,'Sunwheat planted · 18s to harvest')}
   else if(left<0){d.fields[plot]=0;d.grain+=3;s.counts[0]++;d.repute+=3;s.xp+=16;s.gold+=6;tell(p,'+3 village wheat · +6g · +16 XP')}
   else tell(p,'Growing · '+Math.ceil(left/HZ)+'s')
   return
  }
  const j=chests.findIndex((c,i)=>!(s.mask&(1<<i))&&dist(p.body,c)<3.5&&Math.abs(p.body.y-ground(c.x,c.z))<4)
  if(j>=0){
   p.c.send('pickup',-1)
   s.mask|=1<<j
   this.rewards([p],chests[j],25,20,j>=7?2:1,'Treasure chest',-1,j<7?j:9+j)
  }
 }
 attackGroup(p:Player){
  return this.group(p).filter(q=>q.instance===p.instance&&!q.stats.down&&dist(q.body,p.body)<24)
 }
 charge(p:Player){
   const b=p.body
   if(p.stats.job!==1||p.cds[2]||b.rush||b.vy||b.dash||p.attack)return tell(p,'Charge needs a Warrior on the ground and a ready cooldown')
   let best=Infinity,point:Point|undefined,r=2.1
   const consider=(pt:Point,id:number,stop:number)=>{
     if(p.focus>=0&&id!==p.focus)return
     const d=dist(pt,b)
     const front=((pt.x-b.x)*Math.sin(b.yaw)-(pt.z-b.z)*Math.cos(b.yaw))/Math.max(.01,d)
     if(front>.28&&d>=8&&d<=25&&d<best){point=pt;best=d;r=stop}
   }
   for(const m of this.mobs)if(m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side)consider(m,m.i+2,2.1)
   for(let i=0;i<sites.length;i++)if(this.bosses[i]?.hp)consider(sites[i],i,sites[i].r+1)
   if(!point)return tell(p,'Face a living enemy 8–25 m away')
   b.tx=b.x+(point.x-b.x)*(1-r/best);b.tz=b.z+(point.z-b.z)*(1-r/best)
   b.cast=b.riding=0;b.rush=Math.ceil((best-r)/39*HZ)+1
   p.cds[2]=HZ*10;p.stats.rage=Math.min(100,p.stats.rage+30)
   p.c.send('rush',b)
 }
 hit(p:Player,a:Action,bosses:Boss[]){
  const b=p.body,s=p.stats,job=s.job,kit=classes[job]
  if(p.attack||b.dash||b.rush)return
  const magic=a==='fire'?0:a==='frost'?1:-1
  if(magic>=0&&p.cds[magic])return
  const sunder=job===1&&magic===0
  if(sunder&&p.focus<0)return tell(p,'Select an enemy for Sunder · Tab')
  const melee=a==='strike'||sunder
  const support=job>0&&magic===1
  if(job===0&&magic===1&&s.xp<100)return tell(p,'Fireburst unlocks at level 2')
  if(job===0&&magic>=0&&s.mana<18)return tell(p,'Not enough mana')
  let j=support||p.focus>=2?-1:target(b,bosses,melee?'strike':a)
  if(p.focus>=0&&p.focus!==j)j=-1
  const dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw)
  const max=melee?4.2:26
  let locked:typeof this.mobs[number]|undefined,score=Infinity
  if(!support&&j<0)for(const m of this.mobs){
   if(!m.hp||m.instance!==p.instance||m.kind===10+p.stats.side||Math.abs(m.x-b.x)>max||p.focus>=0&&p.focus!==m.i+2)continue
   const d=dist(b,m),dot=((m.x-b.x)*dx+(m.z-b.z)*dz)/Math.max(d,.01)
   const value=d+(1-dot)*8
   if(d<max&&(d<2||dot>.33)&&value<score){score=value;locked=m}
  }
  if(!support&&!locked&&j<0){
    if(magic>=0)tell(p,melee?'Move into melee range':'Face a target in range')
    return
  }
  if(sunder&&s.rage<10)return tell(p,'Need 10 rage · Charge or strike')
  if(job===0&&magic>=0)s.mana-=18
  if(magic>=0)p.cds[magic]=Math.ceil(kit.cool[magic]*HZ*(1-.05*s.talents[2]))
  p.attack=a==='strike'?14:a==='throw'?23:22
  b.riding=b.cast=0
  p.throwAt=a==='throw'?j:-1
  if(job===1){
    if(sunder)s.rage-=10
    if(a==='strike'||a==='throw')s.rage=Math.min(100,s.rage+12)
    if(support){s.guard=HZ*6;tell(p,'Bulwark · 55% protection')}
  }
  if(job===2&&magic>=0){
    for(const q of this.attackGroup(p)){
     const before=q.stats.hp
     q.stats.hp=Math.min(bonuses(q.stats).life,before+(support?45:12)+s.talents[0])
     q.c.send('heal',q.stats.hp-before)
    }
  }
  if(support){p.c.send('aura',job);return}
  const attributes=bonuses(s)
  const power=p.id>0?(magic>=0&&job===0?attributes.spell:attributes.physical)+(townRank(this.stores)-1)*2:0
  const raw=((magic>=0?kit.base[magic]:a==='strike'?34:36)+power)*(s.condition?1:.75)
  function hitEnemy(enemy:{stacks:number,sunder:number,hp:number}){
   if(sunder){enemy.stacks=Math.min(5,enemy.stacks+1);enemy.sunder=HZ*12}
   const n=Math.round(raw*(1+enemy.stacks*.05))
   enemy.hp=Math.max(0,enemy.hp-n)
   return n
  }
  if(locked){
   const splash=magic===1&&job===0?this.mobs.filter(m=>m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side&&dist(m,locked!)<8):[locked]
   for(const m of splash){
    const type=beasts[m.kind],elite=m.kind>2
    m.credit.add(p.id)
    const nearby=[...this.people.values()].filter(q=>q.instance===p.instance&&!q.stats.down&&dist(q.body,m)<32&&(m.credit.has(q.id)||p.team&&q.team===p.team))
    const size=Math.max(m.players,nearby.length)
    if(size>m.players){const next=mobHealth(type.hp,size,elite);m.hp=Math.ceil(m.hp*next/m.max);m.max=next;m.players=size}
    const damage=hitEnemy(m)
    if(m===locked)p.c.send('hit',[-1,damage,a,[m.x,m.z]])
    if(job===0&&magic===0)m.cold=HZ*3
    if(m.hp)continue
    const actors=[...this.people.values()].filter(q=>m.credit.has(q.id)&&q.instance===m.instance)
    this.stores.ore+=elite?4:1;this.stores.repute+=elite?7:1
    if(elite)this.stores.core++
    this.rewards(actors,m,type.gold,type.xp,elite?2:0,type.name,m.kind)
    m.credit.clear();m.cd=HZ*(elite?40:21);m.wait=m.cold=0
   }
  }
  if(j<0)return
  p.contributions.add(j)
  const enemy=bosses[j]
  p.c.send('hit',[j,hitEnemy(enemy),a,null])
  if(!enemy.hp){enemy.active=false;enemy.clock=HZ*65;this.boss(j)}
  return j
 }
 tick(all:Player[]){
  this.time++
  this.stores.fields.forEach((n,i)=>{if(n>0)this.stores.fields[i]=n===1?-1:n-1})
  for(const p of all){
   for(let i=0;i<3;i++)if(p.cds[i]>0)p.cds[i]--
   p.stats.xp=Math.min(1800,p.stats.xp)
   if(p.stats.guard)p.stats.guard--
   if(this.time%HZ===0){rollover(p);p.stats.mana=Math.min(bonuses(p.stats).maxMana,p.stats.mana+7);p.drops=p.drops.filter(d=>d.until>this.time&&(!d.instance||all.some(q=>q.instance===d.instance)))}
   if(p.invite&&p.invite.expires<this.time){p.invite=undefined;p.c.send('ask',null)}
  }
  if(this.time%3)return
  if(this.time%HZ===0){const live=new Set(all.map(p=>p.instance));this.mobs=this.mobs.filter(m=>m.instance<=0||live.has(m.instance))}
  for(const m of this.mobs){
   if(m.sunder>0&&(m.sunder-=3)<=0)m.stacks=0
   const [x,z,k,r]=dens[m.i],home={x,z}
   m.cd-=3
   if(!m.hp){
    if(m.cd<=0){Object.assign(m,creature(m.i,m.instance))}
    continue
   }
   if(m.cold>0){m.cold-=3;continue}
   let best:Player|undefined,near= k>=3?22:10
   for(const p of all)if(p.instance===m.instance&&m.kind!==10+p.stats.side&&!p.stats.down&&Math.abs(m.x-p.body.x)<near&&Math.abs(m.z-p.body.z)<near){
    const d=dist(p.body,m)
    if(d<near&&dist(p.body,home)<(k>=3?28:16)){best=p;near=d}
   }
   const radius=k>=10?7:k===3?10:k===4?8:hunts[k-5]?.radius??(k>=3?5:2.65)
   if(m.wait>0){
    m.wait-=3
    if(m.wait<=0){for(const p of all)if(p.instance===m.instance&&m.kind!==10+p.stats.side&&dist(m,p.body)<radius&&(k!==3&&k!==7||p.body.y-ground(p.body.x,p.body.z)<.65))hurt(p,(k>=5?31:k>=3?26:12)+Math.min(10,m.players-1)*2);m.cd=k===4&&m.hp<m.max/2?21:54}
    continue
   }
   const a=this.time*.005+m.i*3.7
   const to=best?.body||{x:x+Math.sin(a)*r,z:z+Math.cos(a)*r}
   const d=dist(m,to)
   if(d>.07)m.yaw=Math.atan2(to.x-m.x,to.z-m.z)
   if(best&&near<radius*.87){if(m.cd<=0)m.wait=k>=3?36:24;continue}
   const step=Math.min(d,best ? .39 : .125)
   m.x+=Math.sin(m.yaw)*step;m.z+=Math.cos(m.yaw)*step
  }
 }
 nearby(p:Player):Mob[]{
  return this.mobs.filter(m=>m.instance===p.instance&&m.hp&&Math.abs(m.x-p.body.x)<85&&Math.abs(m.z-p.body.z)<85)
  .map(m=>[m.i,Math.round(m.x*100)/100,Math.round(m.z*100)/100,m.hp,Math.round(m.yaw*100)/100,m.cold>0?-1:m.wait,m.max,m.stacks,m.players])
 }
}
