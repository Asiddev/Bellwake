import {home,teams,type Match} from '../shared/arena.ts'
import {start,dist,ground,HZ,type Input,type Action} from '../shared/vale.ts'
import type {Player} from './main.ts'
import {bracket} from '../shared/guild.ts'
import {bonuses} from '../shared/adventure.ts'
import {hurt} from './hall.ts'
import {classes,spellbook,druidCatSpells,druidBearSpells} from '../shared/guild.ts'
const banner=(side:number)=>({...home(side),carrier:0,drop:0})
const note=(p:Player,text:string)=>p.c.send('note',text)
export class Crossing{
 roster:Player[]=[]
 waiting:Player[]=[]
 scores=[0,0]
 clock=0
 flags=[banner(0),banner(1)]
 bots:Player[]=[]
 tier=0
 say(text:string){for(const p of this.roster)note(p,text)}
 state():Match{
  const humans=this.roster.filter(q=>q.id<800000).length
  return {scores:this.scores,clock:Math.ceil(this.clock/HZ),flags:this.flags,practice:humans<2,
  players:this.roster.map(p=>[p.id,p.name,p.stats.side,p.body.x,p.body.z,p.stats.hp,bonuses(p.stats,p.body.form).life,p.expose])}
 }
 spawn(p:Player,out=false){
  const side=p.stats.side,point=out?{x:0,z:84}:{x:2000+(side?-1:1)*(3+p.id%3),z:side?-45:45}
  p.body={...start(),...point,y:ground(point.x,point.z),yaw:!out&&side?Math.PI:0}
  p.instance=out?0:-1;p.focus=-1;p.attack=p.regen=p.expose=p.sunder=0;p.action=null;p.queue.length=0;p.casting=null
  p.stats.hp=bonuses(p.stats,0).life;p.stats.down=p.stats.guard=p.stats.rage=0;p.cds.fill(0)
  p.c.send('warp',p.body)
 }
 join(p:Player,bot:Player,extraBots:Player[]=[]){
   if(this.roster.includes(p)||this.waiting.includes(p)){this.leave(p);return}
   if(p.stats.down||p.instance||p.regen>0||p.attack)return note(p,'Finish combat and exit the cave before queuing')
   const t=bracket(p.stats.xp)
   if(!extraBots.length&&this.clock&&(this.tier!==t||this.bots.length>=11)){
      this.waiting.push(p);note(p,'Queued for your level bracket · Enter cancels');return
   }
   if(!this.clock){
     this.scores=[0,0];this.flags=[banner(0),banner(1)];this.clock=HZ*420
     this.tier=t
   }
   bot.stats.side=1;bot.stats.xp=(this.tier<=1?400:1000);bot.stats.job=bot.id%5
   this.bots.push(bot);this.roster.push(p,bot)
   this.spawn(p);this.spawn(bot)
   for(const b of extraBots){
    b.stats.xp=(this.tier<=1?400:1000);b.stats.job=b.id%5
    this.bots.push(b);this.roster.push(b);this.spawn(b)
   }
   this.say(extraBots.length?'Skyreach 5v5 Bot Brawl · Capture 3 flags!':'Skyreach Crossing · First to three captures')
 }
 drop(p:Player){
   for(const f of this.flags)if(f.carrier===p.id){f.carrier=0;f.drop=15*HZ;f.x=p.body.x;f.z=p.body.z}
 }
 leave(p:Player){
  if(this.waiting.includes(p)){this.waiting=this.waiting.filter(q=>q!==p);note(p,'Queue cancelled');return}
  if(!this.roster.includes(p))return
  this.drop(p);this.roster=this.roster.filter(q=>q!==p)
  this.spawn(p,true)
  const humans=this.roster.filter(q=>q.id<800000).length
  if(!humans){
   for(const b of this.bots){this.drop(b);this.roster=this.roster.filter(q=>q!==b)}
   this.bots=[];this.finish(-1);return
  }
  const last=this.bots.pop()
  if(last){this.drop(last);this.roster=this.roster.filter(q=>q!==last)}
  if(!this.bots.length)this.finish(-1)
 }
 finish(winner:number){
  for(const p of this.roster){
    if(winner>=0&&p.stats.side===winner&&!p.stats.side){p.stats.gold+=50;p.stats.xp+=100}
    this.spawn(p,true);note(p,winner<0?'Match ended':teams[winner]+' wins'+(p.stats.side===winner?' · +50g +100 XP':''))
  }
  this.roster=[];this.bots=[];this.clock=0
 }
 enemy(p:Player,pool=this.roster){
   return pool.filter(q=>q.stats.side!==p.stats.side&&!q.stats.down&&(p.focus===-1||p.focus===10000+q.id))
    .sort((a,b)=>dist(a.body,p.body)-dist(b.body,p.body))[0]
 }
 charge(p:Player,pool=this.roster){
  const q=this.enemy(p,pool),b=p.body
  if(!q||(p.stats.job!==1&&!(p.stats.job===2&&b.form===2))||p.attack||p.cds[2]||b.frozen||b.stun||b.dash||b.vy)return
  const d=dist(b,q.body)
  if(d<6||d>28)return note(p,'Charge range · 6–28 m')
  b.tx=b.x+(q.body.x-b.x)*(1-1.9/d);b.tz=b.z+(q.body.z-b.z)*(1-1.9/d)
  b.rush=Math.ceil(d/44*HZ);p.cds[2]=300;p.stats.rage=Math.min(100,p.stats.rage+30)
  p.c.send('rush',b)
 }
 hit(p:Player,a:Action,pool=this.roster){
  const b=p.body,s=p.stats,job=s.job,war=job===1,dru=job===2,hun=job===3,pal=job===4
  if(a==='open'||p.attack||b.rush||b.dash||b.stun>0)return
  if(a==='blink'&&job===0){
   if(p.cds[4]>0||s.mana<14)return
   p.cds[4]=300;s.mana-=14;b.root=b.slow=b.frozen=b.stun=0
   b.x=Math.max(1965,Math.min(2035,b.x+Math.sin(b.yaw)*15));b.z=Math.max(-58,Math.min(58,b.z-Math.cos(b.yaw)*15))
   b.y=ground(b.x,b.z);p.c.send('warp',b);return
  }
  if(a==='barrier'&&job===0){if(p.cds[5]>0||s.mana<18)return;p.cds[5]=420;s.mana-=18;b.shield=120;p.c.send('aura',0);return}
  if(a==='catform'&&dru){b.form=b.form===1?0:1;p.cds[4]=35;p.c.send('aura',2);return}
  if(a==='bearform'&&dru){b.form=b.form===2?0:2;p.cds[5]=35;p.c.send('aura',2);return}
  if(a==='divine'&&pal){if(p.cds[5]>0||s.mana<20)return;p.cds[5]=540;s.mana-=20;b.divine=120;s.hp=Math.min(bonuses(s).life,s.hp+55);p.c.send('aura',4);return}
  if(a==='disengage'&&hun){if(p.cds[2]>0)return;p.cds[2]=270;b.kx=-Math.sin(b.yaw)*22;b.kz=Math.cos(b.yaw)*22;b.vy=5.5;return}
  if(a==='regrowth'&&dru){if(p.cds[2]>0||s.mana<16)return;p.cds[2]=180;s.mana-=16;const bf=s.hp;s.hp=Math.min(bonuses(s,b.form).life,s.hp+45);p.c.send('heal',s.hp-bf);return}
  if(a==='fire'&&war&&p.focus<0&&!s.side)return note(p,'Select a target for Sunder')
  const list=dru?(b.form===1?druidCatSpells:b.form===2?druidBearSpells:spellbook[2]):(spellbook[job]||[])
  const slot=list.findIndex(sp=>sp.action===a)
  if(slot>=0&&p.cds[slot]>0)return
  if(war&&a==='frost'){s.guard=180;p.cds[1]=360;p.attack=18;p.c.send('aura',1);return}
  const q=this.enemy(p,pool)
  if(!q)return
  const d=dist(q.body,b),sunder=slot===0&&war
  const melee=a==='strike'||sunder||(pal&&a==='fire')||(dru&&b.form>0&&(a==='fire'||a==='frost'))||a==='whirlwind'||a==='execute'
  const maxR=melee?5.8:hun&&a==='fire'?46:34
  if(d>maxR)return
  const front=(q.body.x-b.x)*Math.sin(b.yaw)-(q.body.z-b.z)*Math.cos(b.yaw)
  if(a!=='whirlwind'&&d>2.5&&front<d*.2)return
  if(sunder){if(s.rage<10)return note(p,'Need 10 rage');s.rage-=10;q.expose=Math.min(5,q.expose+1);q.sunder=360}
  const sp=slot>=0?list[slot]:undefined
  if(sp?.costType==='mana'){if(s.mana<sp.cost)return;s.mana-=sp.cost}
  if(sp?.costType==='rage'&&!sunder){if(s.rage<sp.cost)return;s.rage-=sp.cost}
  if(slot>=0)p.cds[slot]=Math.ceil((sp?.cool??3)*HZ*(1-bonuses(s,b.form).haste))
  else if(war)s.rage=Math.min(100,s.rage+12)
  if(job===0&&a==='fire')q.body.frozen=36
  if(pal&&a==='hoj')q.body.stun=75
  if(hun&&a==='frost')q.body.slow=90
  p.attack=a==='strike'?14:20
  const attrs=bonuses(s,b.form),defense=bonuses(q.stats,q.body.form)
  let baseDmg=sp?Math.round(sp.base*.24):(a==='strike'?14:11)
  if(a==='execute'&&q.stats.hp<defense.life*.35)baseDmg=Math.round(baseDmg*2.2)
  if(hun&&a==='fire')baseDmg=Math.round(baseDmg*(1+Math.min(.45,Math.max(0,(d-12)/34))))
  const damage=Math.round((1-defense.mitigation)*(baseDmg+Math.min(22,(slot>=0&&!war&&!hun?attrs.spell:attrs.physical)*.28))*(1+q.expose*.05))
  hurt(q,damage,(!war&&!hun)?'spell':'phys');p.regen=150
  p.c.send('hit',[-1,damage,a,[q.body.x,q.body.z],0])
  if(q.stats.down&&p.instance===-1){this.drop(q);this.say(p.name+' defeated '+q.name)}
 }
 steer(p:Player):Input{
  const side=p.stats.side,goal=this.flags[1-side],ours=this.flags[side],enemy=this.enemy(p)
  const carrying=goal.carrier===p.id,near=enemy?dist(p.body,enemy.body):999
  const dest=ours.carrier?ours:carrying?home(side):ours.drop?ours:goal.carrier&&enemy?enemy.body:goal
  const dx=dest.x-p.body.x,dz=dest.z-p.body.z,r=Math.max(1,Math.hypot(dx,dz))
  const face=near<26&&enemy?enemy.body:dest
  if(near<26&&(this.clock+p.id)%34===0){
   const m=(this.clock+p.id)%3
   p.action=near<5?(m===0?'fire':'strike'):(m===0?'frost':'throw')
  }
  if(this.clock%HZ===0)p.stats.mana=Math.min(100,p.stats.mana+8)
  return [1,dx/r,dz/r,Math.atan2(face.x-p.body.x,p.body.z-face.z),false,false,false,false]
 }
 tick(){
  if(!this.clock)return
  if(!--this.clock){this.finish(this.scores[0]===this.scores[1]?-1:this.scores[0]>this.scores[1]?0:1);return}
  for(let i=0;i<2;i++){
    const f=this.flags[i]
    if(f.drop>0&&!--f.drop)this.flags[i]=banner(i)
    if(f.carrier){
      const p=this.roster.find(q=>q.id===f.carrier)
      if(!p||p.stats.down){this.flags[i]=banner(i);continue}
      f.x=p.body.x;f.z=p.body.z
    }
  }
  for(const p of this.roster){
    if(p.sunder&&!--p.sunder)p.expose=0
    if(p.stats.down)continue
    const side=p.stats.side,enemy=this.flags[1-side],own=this.flags[side]
    if(own.drop&&dist(p.body,own)<3)this.flags[side]=banner(side)
    if(!enemy.carrier&&dist(p.body,enemy)<3){
     enemy.carrier=p.id;enemy.drop=0;this.say(p.name+' took the '+teams[1-side]+' flag')
    }
    if(enemy.carrier===p.id&&!own.carrier&&!own.drop&&dist(p.body,home(side))<3){
     this.flags[1-side]=banner(1-side);this.scores[side]++
     this.say(teams[side]+' captures!')
     if(this.scores[side]===3){this.finish(side);return}
    }
  }
 }
}
