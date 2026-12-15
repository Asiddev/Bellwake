import {chests,dist,ground,target,start,sites,HZ,DT,clamp,type Action,type Point,type Boss,type Shot,type PetSnap,type GroundFx,type Physics} from '../shared/vale.ts'
import {inWilderness} from '../shared/arena.ts'
import {quartermasters,kits,bonuses,mira,smith,caves,region,exit,plots,items,pools,dens,beasts,wares,recipes,stage,townRank,type Mob,type Member,type Stores} from '../shared/adventure.ts'
import {hurt,training,rollover} from './hall.ts'
import {classes,mobHealth,hunts,needsEnemy,spellbook,druidCatSpells,druidBearSpells} from '../shared/guild.ts'
import type {Player} from './main.ts'

export type ServerShot={
 id:number,kind:number,x:number,y:number,z:number,tx:number,ty:number,tz:number,
 speed:number,color:number,caster:Player,
 targetKind:'boss'|'mob'|'player',targetId:number,
 dmg:number,aoe:number,crit:boolean,chill:boolean,burn:number,knock:number,sunder:boolean,action:Action
}
export type BurnDot={
 targetKind:'boss'|'mob'|'player',targetId:number,ticks:number,dmg:number,caster:Player
}
export type GroundZone={
 id:number,owner:Player,x:number,z:number,r:number,color:number,kind:number,ticks:number,dmg:number,instance:number
}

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
 pvpPool:Player[]=[]
 shots:ServerShot[]=[]
 burns:BurnDot[]=[]
 zones:GroundZone[]=[]
 world?:Physics
 serial=0
 shotSeq=0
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
    const price=id===1?0:5
    if(s.gold<price)return tell(p,'Starstripe tiger costs '+price+' gold')
    s.gold-=price;s.mounts|=id;tell(p,id===1?'Bay horse learned · Press V':'Starstripe sabre tiger learned · Press U')
  }
  if(op==='mount'&&(id===1||id===2)){
    const b=p.body
    if(b.riding||b.cast){b.cast=b.castTotal=b.riding=b.summon=0;b.castAct='';p.casting=null;return}
    if(!(s.mounts&id))return tell(p,'Visit Tomas at the forge to learn this mount')
    if(b.vy||b.rush||b.dash||p.regen>0||p.attack||p.instance)return tell(p,'Stand still outside combat and caves')
    b.cast=45;b.castTotal=45;b.castAct='';b.summon=id;p.c.send('summon',id)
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
  const allies=p.instance===-1?this.pvpPool.filter(q=>q.stats.side===p.stats.side):this.group(p)
  return allies.filter(q=>q.instance===p.instance&&!q.stats.down&&dist(q.body,p.body)<=24)
 }
 charge(p:Player){
   const b=p.body
   if(p.focus<0)return tell(p,'Select an enemy first')
   const bear=p.stats.job===2&&b.form===2,slot=bear?3:2,range=bear?24:28
   if((p.stats.job!==1&&!bear)||p.cds[slot]||b.rush||b.vy||b.dash||b.root||b.stun||p.attack||p.casting||p.stats.down)return tell(p,'Charge requires solid footing and a ready cooldown')
   let best=Infinity,point:Point|undefined,r=2.1
   const consider=(pt:Point,id:number,stop:number)=>{
     if(p.focus>=0&&id!==p.focus)return
     const d=dist(pt,b)
     const front=((pt.x-b.x)*Math.sin(b.yaw)-(pt.z-b.z)*Math.cos(b.yaw))/Math.max(.01,d)
     if(front>.28&&d>=6&&d<=range&&d<best){point=pt;best=d;r=stop}
   }
   for(const m of this.mobs)if(m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side)consider(m,m.i+2,2.1)
   for(let i=0;i<sites.length;i++)if(this.bosses[i]?.hp)consider({x:this.bosses[i].x,z:this.bosses[i].z},i,sites[i].r+1)
   for(const q of this.pvpPool)if(this.canFight(p,q))consider(q.body,10000+q.id,2.0)
   if(!point)return tell(p,'Face a living enemy 6–'+range+' m away')
   b.tx=b.x+(point.x-b.x)*(1-r/best);b.tz=b.z+(point.z-b.z)*(1-r/best)
   b.cast=b.castTotal=b.riding=0;b.castAct='';p.casting=null;b.rush=Math.ceil((best-r)/44*HZ)+1
   p.cds[slot]=HZ*(bear?9:10);p.stats.rage=Math.min(100,p.stats.rage+(bear?25:30))
   p.c.send('rush',b)
   if(p.focus>=2&&p.focus<10000){
    const m=this.mobs.find(q=>q.i+2===p.focus&&q.instance===p.instance&&q.hp>0)
    if(m)m.cold=Math.max(m.cold,Math.round(HZ*1.5))
   }else if(p.focus>=10000){
    const q=this.pvpPool.find(v=>10000+v.id===p.focus)
    if(q&&this.canFight(p,q)&&!q.body.divine&&!q.body.dash){q.body.stun=Math.max(q.body.stun,Math.round(HZ*1.5));if(!p.instance&&!q.stats.skull)p.stats.skull=HZ*90}
   }
 }
 // Recheck eligibility on impact. A projectile can outlive the party, border or session.
 private canFight(p:Player,q:Player){
  if(p===q||p.stats.down||q.stats.down||p.instance!==q.instance)return false
  if(p.instance===-1)return p.stats.side!==q.stats.side&&this.pvpPool.includes(p)&&this.pvpPool.includes(q)
  return !p.instance&&(!p.team||p.team!==q.team)&&inWilderness(p.body)&&inWilderness(q.body)
    &&this.pvpPool.includes(p)&&this.pvpPool.includes(q)
 }
 private findPvpTarget(p:Player,maxRange:number,arcCos=.25){
  if(p.instance!==-1&&!inWilderness(p.body))return undefined
  const b=p.body,dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw)
  if(p.focus>=10000){
   return this.pvpPool.find(v=>10000+v.id===p.focus&&this.canFight(p,v)&&dist(b,v.body)<=maxRange)
  }
  let best:Player|undefined,score=Infinity
  for(const q of this.pvpPool){
   if(!this.canFight(p,q))continue
   const d=dist(b,q.body);if(d>maxRange)continue
   const dot=((q.body.x-b.x)*dx+(q.body.z-b.z)*dz)/Math.max(d,.01)
   if(d<2.4||dot>arcCos){const val=d+(1-dot)*8;if(val<score){score=val;best=q}}
  }
  return best
 }
 private hitPlayer(attacker:Player,victim:Player,raw:number,sunder:boolean,allowCrit:boolean,a:Action,chill:boolean,burn:number,isExecute=false,stunTicks=0,rootTicks=0,knock=0){
  if(!this.canFight(attacker,victim)||victim.body.divine||victim.body.dash)return {dmg:0,crit:false}
  const attrs=bonuses(attacker.stats,attacker.body.form),def=bonuses(victim.stats,victim.body.form)
  let mult=(1-def.mitigation)*(1+victim.expose*.05)*.28
  if(isExecute&&victim.stats.hp<=def.life*.35)mult*=2.2
  const crit=allowCrit&&Math.random()<attrs.critChance
  if(crit)mult*=1.65
  const dmg=Math.max(1,Math.round(raw*mult))
  const kind=(attacker.stats.job===0||attacker.stats.job===4||(attacker.stats.job===2&&!attacker.body.form))?'spell':'phys'
  const hp=victim.stats.hp
  hurt(victim,dmg,kind)
  if(hp===victim.stats.hp)return {dmg:0,crit:false}
  if(sunder){victim.expose=Math.min(5,victim.expose+1);victim.sunder=HZ*12}
  if(!attacker.instance&&!victim.stats.skull)attacker.stats.skull=HZ*90
  if(chill)victim.body.slow=Math.max(victim.body.slow,HZ*3)
  if(stunTicks>0)victim.body.stun=Math.max(victim.body.stun,stunTicks)
  if(rootTicks>0)victim.body.root=Math.max(victim.body.root,rootTicks)
  if(knock>0){
   const d=Math.max(.5,dist(attacker.body,victim.body))
   victim.body.kx=(victim.body.x-attacker.body.x)/d*knock*2.2
   victim.body.kz=(victim.body.z-attacker.body.z)/d*knock*2.2
  }
  if(burn>0&&!victim.stats.down)this.burns.push({targetKind:'player',targetId:victim.id,ticks:3,dmg:Math.max(1,Math.round(burn*.28)),caster:attacker})
  this.pvpBounty(attacker,victim)
  return {dmg:hp-victim.stats.hp,crit}
 }
 private pvpBounty(attacker:Player,victim:Player){
  if(victim.stats.down&&victim.instance===0){
   const bounty=victim.stats.skull?150:75
   attacker.stats.gold+=bounty;attacker.stats.xp+=90
   attacker.c.send('reward',{source:'☠ Wilderness PK · '+victim.name,share:bounty,xp:90,id:-1,detail:'PvP Bounty claimed!',split:1})
   victim.stats.skull=0
  }
 }
 private slotFor(p:Player,a:Action){
  const list=p.stats.job===2?(p.body.form===1?druidCatSpells:p.body.form===2?druidBearSpells:spellbook[2]):(spellbook[p.stats.job]||[])
  return {list,slot:list.findIndex(sp=>sp.action===a)}
 }
 private findTargets(p:Player,a:Action,bosses:Boss[],maxRange:number,arcCos=.25){
  const b=p.body,dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw)
  let j=p.focus>=2?-1:target(b,bosses,a==='strike'?'strike':'fire')
  if(j>=0){
   const bx=bosses[j].x??sites[j].x,bz=bosses[j].z??sites[j].z
   if(dist(b,{x:bx,z:bz})>sites[j].r+maxRange)j=-1
  }
  if(p.focus>=0&&p.focus!==j)j=-1
  let locked:typeof this.mobs[number]|undefined,score=Infinity
  const inRange:typeof this.mobs[number][]=[]
  for(const m of this.mobs){
   if(!m.hp||m.instance!==p.instance||m.kind===10+p.stats.side)continue
   const d=dist(b,m)
   if(d>maxRange)continue
   const dot=((m.x-b.x)*dx+(m.z-b.z)*dz)/Math.max(d,.01)
   if(d<2.4||dot>arcCos){
    inRange.push(m)
    if(p.focus>=0&&p.focus!==m.i+2)continue
    const val=d+(1-dot)*8
    if(val<score){score=val;locked=m}
   }
  }
  if(!locked&&p.focus>=2)locked=this.mobs.find(m=>m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side&&m.i+2===p.focus&&dist(b,m)<=maxRange)
  return {j,locked,inRange}
 }
 private applyEnemyDamage(p:Player,enemy:{stacks:number,sunder:number,hp:number,max:number},raw:number,sunder:boolean,allowCrit:boolean,isExecute=false){
  const attrs=bonuses(p.stats)
  let mult=1+enemy.stacks*.05
  if(isExecute&&enemy.hp<=enemy.max*.35)mult*=2.4
  const crit=allowCrit&&Math.random()<attrs.critChance
  if(crit)mult*=1.75
  if(sunder){enemy.stacks=Math.min(5,enemy.stacks+1);enemy.sunder=HZ*12}
  const n=Math.max(1,Math.round(raw*mult))
  enemy.hp=Math.max(0,enemy.hp-n)
  return {dmg:n,crit}
 }
 private rewardMobKill(m:typeof this.mobs[number]){
  if(m.hp>0)return
  const type=beasts[m.kind],elite=m.kind>2
  const actors=[...this.people.values()].filter(q=>m.credit.has(q.id)&&q.instance===m.instance)
  this.stores.ore+=elite?4:1;this.stores.repute+=elite?7:1
  if(elite)this.stores.core++
  this.rewards(actors,m,type.gold,type.xp,elite?2:0,type.name,m.kind)
  m.credit.clear();m.cd=HZ*(elite?40:21);m.wait=m.cold=0
 }
 private hitMob(p:Player,m:typeof this.mobs[number],raw:number,sunder:boolean,allowCrit:boolean,chill:boolean,burn:number,isExecute=false){
  const type=beasts[m.kind],elite=m.kind>2
  m.credit.add(p.id)
  const nearby=[...this.people.values()].filter(q=>q.instance===p.instance&&!q.stats.down&&dist(q.body,m)<32&&(m.credit.has(q.id)||p.team&&q.team===p.team))
  const size=Math.max(m.players,nearby.length)
  if(size>m.players){const next=mobHealth(type.hp,size,elite);m.hp=Math.ceil(m.hp*next/m.max);m.max=next;m.players=size}
  const res=this.applyEnemyDamage(p,m,raw,sunder,allowCrit,isExecute)
  if(chill)m.cold=Math.max(m.cold,HZ*3)
  if(burn>0&&m.hp>0)this.burns.push({targetKind:'mob',targetId:m.i,ticks:3,dmg:burn,caster:p})
  this.rewardMobKill(m)
  return res
 }
 private hitBoss(p:Player,j:number,bosses:Boss[],raw:number,sunder:boolean,allowCrit:boolean,burn:number,isExecute=false){
  const enemy=bosses[j]
  if(!enemy||!enemy.hp)return {dmg:0,crit:false}
  p.contributions.add(j)
  const res=this.applyEnemyDamage(p,enemy,raw,sunder,allowCrit,isExecute)
  if(burn>0&&enemy.hp>0)this.burns.push({targetKind:'boss',targetId:j,ticks:3,dmg:burn,caster:p})
  if(!enemy.hp){enemy.active=false;enemy.clock=HZ*65;enemy.castName='';this.boss(j)}
  return res
 }
 hit(p:Player,a:Action,bosses:Boss[],fromCast=false){
  const b=p.body,s=p.stats,job=s.job,war=job===1,dru=job===2,hun=job===3,pal=job===4
  if(p.id>0&&p.focus<0&&needsEnemy(job,b.form,a))return tell(p,'Select an enemy first')
  if(!fromCast&&(p.attack||p.casting||b.dash||b.rush||b.stun>0))return
  const {list,slot}=this.slotFor(p,a)
  const sp=slot>=0?list[slot]:undefined
  if(!sp&&a!=='strike'&&a!=='throw'||s.down)return
  if(sp&&p.cds[slot]>0)return
  if(sp?.cast&&!sp.moveCast&&(b.run||b.vy||b.dash))return tell(p,'Stand still to cast '+sp.name)
  const attrs=bonuses(s,b.form)
  if(a==='blink'&&job===0){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   b.root=b.slow=b.frozen=b.stun=0
   const dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw)
   if(this.world){for(let step=0;step<16;step++)this.world.move(b,dx,dz)}
   else{b.x+=dx*16;b.z+=dz*16}
   b.y=ground(b.x,b.z)
   p.c.send('warp',b);p.c.send('fx',['blink',b.x,b.y,b.z]);return
  }
  if(a==='barrier'&&job===0){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   b.shield=140;p.attack=10
   p.c.send('aura',job);tell(p,'Ice Barrier · Absorbs 7,000 dmg')
   return
  }
  if(a==='catform'&&dru){
   b.form=b.form===1?0:1;p.cds[slot]=Math.ceil(1.2*HZ);p.attack=8
   s.hp=Math.min(bonuses(s,b.form).life,s.hp)
   p.c.send('aura',2);tell(p,b.form===1?'Cat Form · +35% speed & crit':'Caster Form')
   return
  }
  if(a==='bearform'&&dru){
   const before=bonuses(s,b.form).life
   b.form=b.form===2?0:2;p.cds[slot]=Math.ceil(1.2*HZ);p.attack=8
   const after=bonuses(s,b.form).life
   s.hp=Math.max(1,Math.min(after,s.hp+Math.max(0,after-before)))
   p.c.send('aura',2);tell(p,b.form===2?'Bear Form · +45% HP & heavy armor':'Caster Form')
   return
  }
  if(a==='regrowth'&&dru){
   if(sp!.costType==='mana'&&s.mana<sp!.cost)return tell(p,'Not enough mana')
   if(sp!.costType==='rage'&&s.rage<sp!.cost)return tell(p,'Need '+sp!.cost+' rage')
   if(!fromCast&&sp!.cast>0){
    const castTicks=Math.max(4,Math.round(sp!.cast*HZ*(1-attrs.haste)))
    b.riding=0;b.cast=castTicks;b.castTotal=castTicks;b.castAct=sp!.name;b.summon=0
    p.casting={action:a,focus:p.focus,total:castTicks,left:castTicks,moveCast:false}
    p.c.send('cast',[sp!.name,castTicks,sp!.color]);return
   }
   if(sp!.costType==='mana')s.mana-=sp!.cost
   if(sp!.costType==='rage')s.rage-=sp!.cost
   p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste));p.attack=12
   const healAmt=Math.round(sp!.base+attrs.spell*1.4)
   for(const q of (b.form===2?[p]:this.attackGroup(p))){
    const before=q.stats.hp
    q.stats.hp=Math.min(bonuses(q.stats,q.body.form).life,before+healAmt)
    q.c.send('heal',q.stats.hp-before)
   }
   p.c.send('aura',2);return
  }
  if(a==='divine'&&pal){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   b.divine=HZ*4;b.root=b.slow=b.frozen=b.stun=0;p.attack=10
   const before=s.hp;s.hp=Math.min(attrs.life,s.hp+sp!.base+attrs.spell)
   p.c.send('heal',s.hp-before);p.c.send('aura',4)
   tell(p,'Divine Shield · Immune for 4s');return
  }
  if(a==='consecrate'&&pal){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste));p.attack=12
   this.zones.push({id:++this.shotSeq,owner:p,x:b.x,z:b.z,r:9,color:0xffdf6b,kind:1,ticks:HZ*5,dmg:Math.round(sp!.base+attrs.spell*.7),instance:p.instance})
   p.c.send('fx',['consecrate',b.x,b.y,b.z]);return
  }
  if(a==='disengage'&&hun){
   p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   const dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw)
   b.kx=-dx*24;b.kz=-dz*24;b.vy=6.0;b.root=b.slow=0
   const {j,locked}=p.focus<0?{j:-1,locked:undefined}:this.findTargets(p,a,bosses,sp!.range,.1)
   const rival=p.focus>=10000?this.findPvpTarget(p,sp!.range,.1):undefined
   if(rival){const r=this.hitPlayer(p,rival,sp!.base+attrs.physical,false,true,a,true,0)
    p.c.send('hit',[-1,r.dmg,a,[rival.body.x,rival.body.z],r.crit?1:0])}
   if(locked){const r=this.hitMob(p,locked,sp!.base+attrs.physical,false,true,true,0);p.c.send('hit',[-1,r.dmg,a,[locked.x,locked.z],r.crit?1:0])}
   if(j>=0){const r=this.hitBoss(p,j,bosses,sp!.base+attrs.physical,false,true,0);p.c.send('hit',[j,r.dmg,a,null,r.crit?1:0])}
   p.c.send('fx',['disengage',b.x,b.y,b.z]);return
  }
  if(a==='tame'&&hun){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   const locked=p.focus>=2?this.findTargets(p,a,bosses,24,.15).locked:undefined
   if(locked&&locked.kind<=3&&!fromCast){
    const castTicks=Math.max(5,Math.round(sp!.cast*HZ*(1-attrs.haste)))
    b.riding=0;b.cast=castTicks;b.castTotal=castTicks;b.castAct='Tame '+beasts[locked.kind].name;b.summon=0
    p.casting={action:a,focus:locked.i+2,total:castTicks,left:castTicks,moveCast:false}
    p.c.send('cast',[b.castAct,castTicks,sp!.color]);return
   }
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   if(locked&&locked.kind<=3){
    const k=locked.kind
    p.pet={kind:k,x:locked.x,z:locked.z,yaw:0,hp:160+k*30,max:160+k*30,cd:0,name:beasts[k].name,targetKind:'',targetId:-1}
    locked.hp=0;locked.cd=HZ*25;p.c.send('fx',['nova',locked.x,ground(locked.x,locked.z),locked.z])
    tell(p,'Tamed '+beasts[k].name+'!')
   }else if(p.pet){
    p.pet.hp=p.pet.max;tell(p,'Mend Pet · '+p.pet.name+' restored')
   }else{
    p.pet={kind:0,x:b.x+2,z:b.z+2,yaw:0,hp:140,max:140,cd:0,name:'Timber Wolf',targetKind:'',targetId:-1}
    tell(p,'Summoned Timber Wolf')
   }
   return
  }
  if(a==='killcmd'&&hun){
   if(!p.pet)return tell(p,'Summon or tame a pet first (6)')
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   const {j,locked}=this.findTargets(p,a,bosses,32,.1)
   const rival=!locked&&j<0?this.findPvpTarget(p,32,.1):undefined
   if(!locked&&j<0&&!rival)return tell(p,'Face an enemy within 32 m')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste));p.attack=12
   const raw=sp!.base+attrs.physical*1.5
   if(rival){
    p.pet.x=rival.body.x-1;p.pet.z=rival.body.z;p.pet.targetKind='player';p.pet.targetId=rival.id
    const r=this.hitPlayer(p,rival,raw,false,true,a,false,0)
    p.c.send('hit',[-1,r.dmg,a,[rival.body.x,rival.body.z],r.crit?1:0])
   }else if(locked){
    p.pet.x=locked.x-1.2;p.pet.z=locked.z-1.2;p.pet.targetKind='mob';p.pet.targetId=locked.i
    const r=this.hitMob(p,locked,raw,false,true,false,0)
    p.c.send('hit',[-1,r.dmg,a,[locked.x,locked.z],r.crit?1:0])
   }else if(j>=0){
    p.pet.x=bosses[j].x-sites[j].r*.8;p.pet.z=bosses[j].z-sites[j].r*.8;p.pet.targetKind='boss';p.pet.targetId=j
    const r=this.hitBoss(p,j,bosses,raw,false,true,0)
    p.c.send('hit',[j,r.dmg,a,null,r.crit?1:0])
   }
   return
  }
  if(a==='dashcat'&&dru&&b.form===1){
   const {j,locked}=this.findTargets(p,a,bosses,22,.2)
   const rival=!locked&&j<0?this.findPvpTarget(p,22,.2):undefined
   const pt=locked||(j>=0?bosses[j]:rival?.body)
   if(!pt)return tell(p,'Face a target within 22 m')
   p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   const dx=pt.x-b.x,dz=pt.z-b.z,d=Math.max(1,Math.hypot(dx,dz))
   b.kx=dx/d*32;b.kz=dz/d*32;b.vy=4.8
   if(rival){const r=this.hitPlayer(p,rival,sp!.base+attrs.physical,false,true,a,true,0)
    p.c.send('hit',[-1,r.dmg,a,[rival.body.x,rival.body.z],r.crit?1:0])}
   if(locked){const r=this.hitMob(p,locked,sp!.base+attrs.physical,false,true,true,0);p.c.send('hit',[-1,r.dmg,a,[locked.x,locked.z],r.crit?1:0])}
   if(j>=0){const r=this.hitBoss(p,j,bosses,sp!.base+attrs.physical,false,true,0);p.c.send('hit',[j,r.dmg,a,null,r.crit?1:0])}
   return
  }
  if(a==='nova'&&job===0){
   if(s.mana<sp!.cost)return tell(p,'Not enough mana')
   s.mana-=sp!.cost;p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   p.attack=12;p.c.send('fx',['nova',b.x,b.y,b.z])
   const dmg=Math.round((sp!.base+attrs.spell)*(s.condition?1:.75))
   for(const m of this.mobs)if(m.hp&&m.instance===p.instance&&m.kind!==10+s.side&&dist(b,m)<=10){
    const res=this.hitMob(p,m,dmg,false,true,true,0)
    p.c.send('hit',[-1,res.dmg,a,[m.x,m.z],res.crit?1:0])
   }
   for(let i=0;i<sites.length;i++)if(bosses[i]?.hp&&dist(b,{x:bosses[i].x,z:bosses[i].z})<=sites[i].r+10){
    const res=this.hitBoss(p,i,bosses,dmg,false,true,0)
    p.c.send('hit',[i,res.dmg,a,null,res.crit?1:0])
   }
   for(const q of this.pvpPool)if(this.canFight(p,q)&&dist(b,q.body)<=10){
    const res=this.hitPlayer(p,q,dmg,false,true,a,true,0,false,0,HZ*3.5)
    p.c.send('hit',[-1,res.dmg,a,[q.body.x,q.body.z],res.crit?1:0])
   }
   return
  }
  const support=war&&a==='frost'
  if(support){
   if(p.cds[slot]>0)return
   p.cds[slot]=Math.ceil(sp!.cool*HZ*(1-attrs.haste))
   b.riding=b.cast=b.castTotal=0;b.castAct=''
   s.guard=HZ*6;p.attack=12;tell(p,'Bulwark · 55% protection')
   p.c.send('aura',job);return
  }
  const sunder=war&&a==='fire'
  const whirlwind=(war&&a==='whirlwind')||(dru&&b.form===2&&a==='frost')
  const execute=(war&&a==='execute')||(dru&&b.form===1&&a==='frost')
  const melee=a==='strike'||sunder||whirlwind||execute||(pal&&a==='fire')||(dru&&b.form>0&&(a==='fire'||a==='frost'))
  if(sunder&&p.focus<0)return tell(p,'Select an enemy for Sunder · Tab')
  if(sp&&sp.costType==='mana'&&s.mana<sp.cost)return tell(p,'Not enough mana')
  if(sp&&sp.costType==='rage'&&s.rage<sp.cost)return tell(p,'Need '+sp.cost+' rage')
  const maxRange=sp?sp.range:(a==='strike'?attrs.meleeRange:hun?38:32)
  const arcCos=whirlwind?-2:melee?0.05:0.25
  const pvpVictim=p.focus>=10000?this.findPvpTarget(p,maxRange,arcCos):undefined
  const {j,locked,inRange}=pvpVictim&&!whirlwind?{j:-1,locked:undefined,inRange:[]}:this.findTargets(p,a,bosses,maxRange,arcCos)
  const wildFallback=whirlwind&&!pvpVictim&&!locked&&j<0?this.findPvpTarget(p,maxRange,arcCos):undefined
  const rival=pvpVictim||wildFallback
  if(!whirlwind&&!locked&&j<0&&!rival){
   tell(p,melee?'Move into melee range ('+maxRange.toFixed(1)+' m)':'Face an enemy within '+maxRange+' m')
   return
  }
  if(whirlwind&&!inRange.length&&j<0&&!rival&&!this.pvpPool.some(q=>this.canFight(p,q)&&dist(b,q.body)<=maxRange))return tell(p,'No enemies within cleave reach')
  if(!fromCast&&sp&&sp.cast>0){
   const castTicks=Math.max(4,Math.round(sp.cast*HZ*(1-attrs.haste)))
   const targetId=rival?10000+rival.id:j>=0?j:locked?locked.i+2:-1
   b.riding=0;b.cast=castTicks;b.castTotal=castTicks;b.castAct=sp.name;b.summon=0
   p.casting={action:a,focus:targetId,total:castTicks,left:castTicks,moveCast:!!sp.moveCast}
   p.c.send('cast',[sp.name,castTicks,sp.color])
   return
  }
  if(sp){
   if(sp.costType==='mana')s.mana-=sp.cost
   if(sp.costType==='rage')s.rage-=sp.cost
   p.cds[slot]=Math.ceil(sp.cool*HZ*(1-attrs.haste))
  }
  p.attack=a==='strike'?12:a==='throw'?16:18
  b.riding=b.cast=b.castTotal=0;b.castAct=''
  p.throwAt=a==='throw'?j:-1
  if((war||(dru&&b.form===2))&&(a==='strike'||a==='throw'||(dru&&b.form===2&&a==='fire')))s.rage=Math.min(100,s.rage+15)
  if(pal&&a==='fire'){const before=s.hp;s.hp=Math.min(attrs.life,s.hp+4);p.c.send('heal',s.hp-before)}
  if(hun&&(locked||j>=0||rival)&&p.pet){
   p.pet.targetKind=rival?'player':j>=0?'boss':'mob';p.pet.targetId=rival?rival.id:j>=0?j:locked!.i
  }
  const useSpellPower=!war&&!hun&&!(dru&&b.form>0)&&a!=='throw'
  const power=p.id>0?(useSpellPower?attrs.spell:attrs.physical)+(townRank(this.stores)-1)*2:0
  const baseDmg=sp?sp.base:(a==='strike'?40:36)
  let raw=(baseDmg+power)*(s.condition?1:.75)
  if(hun&&a==='fire'){
   const td=rival?dist(b,rival.body):j>=0?dist(b,bosses[j]):locked?dist(b,locked):0
   raw*=1+clamp((td-12)/34,0,0.45)
  }
  const allowCrit=!(a==='throw'&&s.xp===0&&attrs.power===0)
  if(whirlwind){
   p.c.send('fx',['whirlwind',b.x,b.y,b.z])
   for(const m of inRange){
    const res=this.hitMob(p,m,raw,false,true,false,0)
    p.c.send('hit',[-1,res.dmg,a,[m.x,m.z],res.crit?1:0])
   }
   for(let i=0;i<sites.length;i++)if(bosses[i]?.hp&&dist(b,{x:bosses[i].x,z:bosses[i].z})<=sites[i].r+maxRange){
    const res=this.hitBoss(p,i,bosses,raw,false,true,0)
    p.c.send('hit',[i,res.dmg,a,null,res.crit?1:0])
   }
   for(const q of this.pvpPool)if(this.canFight(p,q)&&dist(b,q.body)<=maxRange){
    const res=this.hitPlayer(p,q,raw,false,true,a,false,0)
    p.c.send('hit',[-1,res.dmg,a,[q.body.x,q.body.z],res.crit?1:0])
   }
   return
  }
  const isProjectile=!melee&&!whirlwind
  if(isProjectile&&(fromCast||a==='fire'||a==='frost'||a==='pyro'||(a==='throw'&&(hun||dru||pal))||a==='hoj'||rival)){
   const tKind:'boss'|'mob'|'player'=rival?'player':j>=0?'boss':'mob'
   const tId=rival?rival.id:j>=0?j:locked!.i
   const tx=rival?rival.body.x:j>=0?bosses[j].x:locked!.x,tz=rival?rival.body.z:j>=0?bosses[j].z:locked!.z
   const ty=rival?rival.body.y+1.2:ground(tx,tz)+(j>=0?(j?7.6:9.6):1.4)
   const kind=a==='fire'?(dru?4:hun?0:1):a==='frost'?2:a==='pyro'?3:4
   const colHex=parseInt((sp?.color||'#ffe686').slice(1),16)
   this.shots.push({
    id:++this.shotSeq,kind,x:b.x,y:b.y+1.35,z:b.z,tx,ty,tz,
    speed:hun?54:kind===3?28:kind===2?36:44,color:colHex,caster:p,
    targetKind:tKind,targetId:tId,dmg:raw,
    aoe:(job===0&&a==='frost')?8:a==='pyro'?9:0,
    crit:allowCrit,
    chill:(job===0&&a==='fire')||(hun&&a==='frost')||(pal&&a==='frost'),
    burn:((job===0&&(a==='frost'||a==='pyro'))||(dru&&a==='frost'))?Math.round(raw*.2):0,
    knock:a==='pyro'?7:0,sunder:false,action:a
   })
   return j>=0?j:undefined
  }
  if(rival){
   const res=this.hitPlayer(p,rival,raw,sunder,allowCrit,a,false,0,execute)
   p.c.send('hit',[-1,res.dmg,a,[rival.body.x,rival.body.z],res.crit?1:0])
   return
  }
  if(a==='strike'&&war){
   const hitList=locked?[locked,...inRange.filter(m=>m!==locked).slice(0,2)]:[]
   for(const m of hitList){
    const res=this.hitMob(p,m,m===locked?raw:raw*.7,false,true,false,0)
    p.c.send('hit',[-1,res.dmg,a,[m.x,m.z],res.crit?1:0])
   }
   if(!hitList.length&&locked){
    const res=this.hitMob(p,locked,raw,false,true,false,0)
    p.c.send('hit',[-1,res.dmg,a,[locked.x,locked.z],res.crit?1:0])
   }
  }else if(locked){
   const splash=!war&&job===0&&a==='frost'?this.mobs.filter(m=>m.hp&&m.instance===p.instance&&m.kind!==10+s.side&&dist(m,locked!)<8):[locked]
   for(const m of splash){
    const res=this.hitMob(p,m,raw,sunder,allowCrit,!war&&a==='fire',0,execute)
    if(m===locked)p.c.send('hit',[-1,res.dmg,a,[m.x,m.z],res.crit?1:0])
   }
  }
  if(j<0)return
  const res=this.hitBoss(p,j,bosses,raw,sunder,allowCrit,0,execute)
  p.c.send('hit',[j,res.dmg,a,null,res.crit?1:0])
  return j
 }
 tick(all:Player[]){
  this.time++
  this.stores.fields.forEach((n,i)=>{if(n>0)this.stores.fields[i]=n===1?-1:n-1})
  for(const p of all){
   for(let i=0;i<p.cds.length;i++)if(p.cds[i]>0)p.cds[i]--
   p.stats.xp=Math.min(1800,p.stats.xp)
   if(p.stats.guard)p.stats.guard--
   if(p.casting){
    if(p.stats.down||p.body.stun||(!p.casting.moveCast&&(p.body.run||p.body.vy||p.body.dash))){
     p.casting=null;p.body.cast=p.body.castTotal=0;p.body.castAct=''
     p.c.send('interrupt',true);p.c.send('note','Cast interrupted')
    }else if(--p.casting.left<=0){
     const done=p.casting;p.casting=null;p.body.cast=p.body.castTotal=0;p.body.castAct=''
     const prevFocus=p.focus
     if(done.focus>=0)p.focus=done.focus
     this.hit(p,done.action,this.bosses,true)
     p.focus=prevFocus
    }else{
     p.body.cast=p.casting.left
    }
   }
   if(p.stats.skull>0)p.stats.skull--
   if(p.body.shield>0&&this.time%HZ===0&&p.stats.job!==0)p.body.shield=0
   if(p.body.divine>0)p.body.divine--
   if(p.pet){
    const pet=p.pet
    if(pet.cd>0)pet.cd--
    let tgt:{x:number,z:number,hp:number}|undefined
    let pvpTgt:Player|undefined
    if(pet.targetKind==='boss'){const b=this.bosses[pet.targetId];if(b&&b.hp)tgt=b}
    else if(pet.targetKind==='mob'){const m=this.mobs.find(q=>q.i===pet.targetId&&q.instance===p.instance&&q.hp>0);if(m)tgt=m}
    else if(pet.targetKind==='player'){
     pvpTgt=this.pvpPool.find(q=>q.id===pet.targetId&&this.canFight(p,q))
     if(pvpTgt)tgt={x:pvpTgt.body.x,z:pvpTgt.body.z,hp:pvpTgt.stats.hp}
    }
    const goal=tgt||{x:p.body.x-Math.cos(p.body.yaw)*2.1,z:p.body.z-Math.sin(p.body.yaw)*2.1}
    const dx=goal.x-pet.x,dz=goal.z-pet.z,d=Math.hypot(dx,dz)
    if(d>24&&!tgt){pet.x=goal.x;pet.z=goal.z}
    else if(d>(tgt?2.4:1.1)){
     pet.yaw=Math.atan2(dx,dz)
     const spd=tgt?.42:.36
     pet.x+=dx/d*Math.min(d,spd);pet.z+=dz/d*Math.min(d,spd)
    }
    if(tgt&&d<=4.2&&pet.cd<=0){
     pet.cd=36
     const pdmg=Math.round((26+bonuses(p.stats).physical*.9)*(1+pet.kind*.12))
     if(pet.targetKind==='boss'){
      const r=this.hitBoss(p,pet.targetId,this.bosses,pdmg,false,true,0)
      p.c.send('hit',[pet.targetId,r.dmg,'strike',null,r.crit?1:0])
     }else if(pet.targetKind==='mob'){
      const m=tgt as typeof this.mobs[number]
      const r=this.hitMob(p,m,pdmg,false,true,false,0)
      p.c.send('hit',[-1,r.dmg,'strike',[m.x,m.z],r.crit?1:0])
     }else if(pvpTgt){
      const r=this.hitPlayer(p,pvpTgt,pdmg,false,true,'strike',false,0)
      p.c.send('hit',[-1,r.dmg,'strike',[pvpTgt.body.x,pvpTgt.body.z],r.crit?1:0])
     }
    }
   }
   if(this.time%HZ===0){rollover(p);p.stats.mana=Math.min(bonuses(p.stats).maxMana,p.stats.mana+8);p.drops=p.drops.filter(d=>d.until>this.time&&(!d.instance||all.some(q=>q.instance===d.instance)))}
   if(p.invite&&p.invite.expires<this.time){p.invite=undefined;p.c.send('ask',null)}
  }
  // Tick Consecration & ground zones
  for(let i=this.zones.length-1;i>=0;i--){
   const z=this.zones[i];z.ticks--
   if(z.ticks%HZ===0){
    for(const m of this.mobs)if(m.hp&&m.instance===z.instance&&m.kind!==10+z.owner.stats.side&&dist(m,z)<=z.r){
     const r=this.hitMob(z.owner,m,z.dmg,false,true,false,0)
     z.owner.c.send('hit',[-1,r.dmg,'fire',[m.x,m.z],r.crit?1:0])
    }
    for(let j=0;j<sites.length;j++)if(this.bosses[j]?.hp&&dist(this.bosses[j],z)<=sites[j].r+z.r){
     const r=this.hitBoss(z.owner,j,this.bosses,z.dmg,false,true,0)
     z.owner.c.send('hit',[j,r.dmg,'fire',null,r.crit?1:0])
    }
    if(z.instance===z.owner.instance)for(const q of this.pvpPool)if(this.canFight(z.owner,q)&&dist(q.body,z)<=z.r){
     const r=this.hitPlayer(z.owner,q,z.dmg,false,true,'consecrate',false,0)
     z.owner.c.send('hit',[-1,r.dmg,'fire',[q.body.x,q.body.z],r.crit?1:0])
    }
   }
   if(z.ticks<=0)this.zones.splice(i,1)
  }
  for(let i=this.shots.length-1;i>=0;i--){
   const sh=this.shots[i]
   let alive=true
   if(sh.targetKind==='boss'){
    const b=this.bosses[sh.targetId]
    if(!b||!b.hp)alive=false
    else{sh.tx=b.x;sh.tz=b.z;sh.ty=ground(b.x,b.z)+(sh.targetId?7.6:9.6)}
   }else if(sh.targetKind==='mob'){
    const m=this.mobs.find(q=>q.i===sh.targetId&&q.instance===sh.caster.instance)
    if(!m||!m.hp)alive=false
    else{sh.tx=m.x;sh.tz=m.z;sh.ty=ground(m.x,m.z)+1.35}
   }else if(sh.targetKind==='player'){
    const tp=this.pvpPool.find(q=>q.id===sh.targetId&&!q.stats.down)||[...this.people.values()].find(q=>q.id===sh.targetId&&!q.stats.down)
    if(!tp)alive=false
    else{sh.tx=tp.body.x;sh.tz=tp.body.z;sh.ty=tp.body.y+1.2}
   }
   if(!alive){this.shots.splice(i,1);continue}
   const dx=sh.tx-sh.x,dy=sh.ty-sh.y,dz=sh.tz-sh.z,d=Math.hypot(dx,dy,dz),step=sh.speed*DT
   if(d<=step+0.9){
    this.detonateShot(sh)
    this.shots.splice(i,1)
   }else{
    sh.x+=dx/d*step;sh.y+=dy/d*step;sh.z+=dz/d*step
   }
  }
  if(this.time%HZ===0){
   for(let i=this.burns.length-1;i>=0;i--){
    const dot=this.burns[i]
    dot.ticks--
    if(dot.targetKind==='boss'){
     const b=this.bosses[dot.targetId]
     if(b&&b.hp>0){
      b.hp=Math.max(0,b.hp-dot.dmg)
      dot.caster.c.send('hit',[dot.targetId,dot.dmg,'fire',null,2])
      if(!b.hp){b.active=false;b.clock=HZ*65;b.castName='';this.boss(dot.targetId)}
     }else dot.ticks=0
    }else if(dot.targetKind==='mob'){
     const m=this.mobs.find(q=>q.i===dot.targetId&&q.instance===dot.caster.instance&&q.hp>0)
     if(m){
      m.hp=Math.max(0,m.hp-dot.dmg)
      dot.caster.c.send('hit',[-1,dot.dmg,'fire',[m.x,m.z],2])
      this.rewardMobKill(m)
     }else dot.ticks=0
    }else if(dot.targetKind==='player'){
     const tp=this.pvpPool.find(q=>q.id===dot.targetId&&this.canFight(dot.caster,q))
     if(tp&&this.canFight(dot.caster,tp)){
      const hp=tp.stats.hp
      hurt(tp,dot.dmg,'spell')
      this.pvpBounty(dot.caster,tp)
      dot.caster.c.send('hit',[-1,hp-tp.stats.hp,'fire',[tp.body.x,tp.body.z],2])
     }
     else dot.ticks=0
    }
    if(dot.ticks<=0)this.burns.splice(i,1)
   }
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
 private detonateShot(sh:ServerShot){
  const p=sh.caster
  if(sh.targetKind==='player'){
   const tp=this.pvpPool.find(q=>q.id===sh.targetId&&!q.stats.down)||[...this.people.values()].find(q=>q.id===sh.targetId&&!q.stats.down)
   if(!tp)return
   if(sh.kind===5){if(sh.dmg>0)hurt(tp,sh.dmg,'spell');return}
   const res=this.hitPlayer(p,tp,sh.dmg,sh.sunder,sh.crit,sh.action,sh.chill,sh.burn,false,sh.action==='hoj'?HZ*2.5:0,0,sh.knock)
   p.c.send('hit',[-1,res.dmg,sh.action,[tp.body.x,tp.body.z],res.crit?1:0])
   if(sh.aoe&&res.dmg)for(const q of this.pvpPool){
     if(q===tp||!this.canFight(p,q)||dist(q.body,tp.body)>sh.aoe)continue
     const splash=this.hitPlayer(p,q,sh.dmg*.5,false,false,sh.action,false,0)
     p.c.send('hit',[-1,splash.dmg,sh.action,[q.body.x,q.body.z],0])
   }
   return
  }
  if(sh.targetKind==='boss'){
   const res=this.hitBoss(p,sh.targetId,this.bosses,sh.dmg,sh.sunder,sh.crit,sh.burn)
   p.c.send('hit',[sh.targetId,res.dmg,sh.action,null,res.crit?1:0])
   if(sh.aoe>0){
    for(const m of this.mobs)if(m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side&&dist(m,{x:sh.tx,z:sh.tz})<=sh.aoe){
     const r2=this.hitMob(p,m,Math.round(sh.dmg*.6),false,sh.crit,sh.chill,sh.burn)
     p.c.send('hit',[-1,r2.dmg,sh.action,[m.x,m.z],r2.crit?1:0])
    }
   }
   return
  }
  const targetMob=this.mobs.find(q=>q.i===sh.targetId&&q.instance===p.instance&&q.hp>0)
  if(!targetMob)return
  const list=sh.aoe>0?this.mobs.filter(m=>m.hp&&m.instance===p.instance&&m.kind!==10+p.stats.side&&dist(m,targetMob)<=sh.aoe):[targetMob]
  for(const m of list){
   const res=this.hitMob(p,m,m===targetMob?sh.dmg:Math.round(sh.dmg*.7),sh.sunder,sh.crit,sh.chill,sh.burn)
   if(m===targetMob)p.c.send('hit',[-1,res.dmg,sh.action,[m.x,m.z],res.crit?1:0])
   if(sh.knock>0&&m.hp>0){
    const d=Math.max(.5,dist(p.body,m))
    m.x+=(m.x-p.body.x)/d*2.5;m.z+=(m.z-p.body.z)/d*2.5
   }
  }
 }
 activeZones(p:Player):GroundFx[]{
  return this.zones.filter(z=>z.instance===p.instance).map(z=>[z.id,Math.round(z.x*100)/100,Math.round(z.z*100)/100,z.r,z.color,z.kind])
 }
 activePets(all:Player[]):PetSnap[]{
  const out:PetSnap[]=[]
  for(const q of all)if(q.pet&&!q.stats.down)out.push([q.id,q.id,q.pet.kind,Math.round(q.pet.x*100)/100,Math.round(q.pet.z*100)/100,Math.round(q.pet.yaw*100)/100,q.pet.hp,q.pet.max])
  return out
 }
 activeShots(p:Player):Shot[]{
  return this.shots.filter(s=>s.caster.instance===p.instance).map(s=>[s.id,s.kind,Math.round(s.x*100)/100,Math.round(s.y*100)/100,Math.round(s.z*100)/100,Math.round(s.tx*100)/100,Math.round(s.ty*100)/100,Math.round(s.tz*100)/100,s.color])
 }
 nearby(p:Player):Mob[]{
  return this.mobs.filter(m=>m.instance===p.instance&&m.hp&&Math.abs(m.x-p.body.x)<85&&Math.abs(m.z-p.body.z)<85)
  .map(m=>[m.i,Math.round(m.x*100)/100,Math.round(m.z*100)/100,m.hp,Math.round(m.yaw*100)/100,m.cold>0?-1:m.wait,m.max,m.stacks,m.players])
 }
}
