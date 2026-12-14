import {home,teams,type Match} from '../shared/arena.ts'
import {start,dist,ground,HZ,type Input,type Action} from '../shared/vale.ts'
import type {Player} from './main.ts'
import {bracket} from '../shared/guild.ts'
import {bonuses} from '../shared/adventure.ts'
import {hurt} from './hall.ts'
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
 state():Match{return {scores:this.scores,clock:Math.ceil(this.clock/HZ),flags:this.flags,practice:this.tier===0,
 players:this.roster.map(p=>[p.id,p.name,p.stats.side,p.body.x,p.body.z,p.stats.hp,bonuses(p.stats).life,p.expose])}}
 spawn(p:Player,out=false){
  const side=p.stats.side,point=out?{x:0,z:84}:{x:2000+(side?-1:1)*(3+p.id%3),z:side?-45:45}
  p.body={...start(),...point,y:ground(point.x,point.z),yaw:!out&&side?Math.PI:0}
  p.instance=out?0:-1;p.focus=-1;p.attack=p.regen=p.expose=p.sunder=0;p.action=null;p.queue.length=0
  p.stats.hp=bonuses(p.stats).life;p.stats.down=p.stats.guard=p.stats.rage=0;p.cds.fill(0)
  p.c.send('warp',p.body)
 }
 join(p:Player,bot:Player){
   if(this.roster.includes(p)||this.waiting.includes(p)){this.leave(p);return}
   if(p.stats.down||p.instance||p.regen>0||p.attack)return note(p,'Finish combat and exit the cave before queuing')
   if(!bracket(p.stats.xp))return note(p,'Skyreach opens at level 5 · Hunt or harvest for XP')
   if(this.clock&&(this.tier!==bracket(p.stats.xp)||this.bots.length>=11)){
      this.waiting.push(p);note(p,'Queued for your level bracket · Enter cancels');return
   }
   if(!this.clock){
     this.scores=[0,0];this.flags=[banner(0),banner(1)];this.clock=HZ*420
     this.tier=bracket(p.stats.xp)
   }
   bot.stats.side=1;bot.stats.xp=(this.tier===1?400:1000);bot.stats.job=bot.id%2
   this.bots.push(bot);this.roster.push(p,bot)
   this.spawn(p);this.spawn(bot);this.say('Skyreach Crossing · First to three captures')
 }
 drop(p:Player){
   for(const f of this.flags)if(f.carrier===p.id){f.carrier=0;f.drop=15*HZ;f.x=p.body.x;f.z=p.body.z}
 }
 leave(p:Player){
  if(this.waiting.includes(p)){this.waiting=this.waiting.filter(q=>q!==p);note(p,'Queue cancelled');return}
  if(!this.roster.includes(p))return
  this.drop(p);this.roster=this.roster.filter(q=>q!==p)
  this.spawn(p,true)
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
  if(!q||p.stats.job!==1||p.attack||p.cds[2]||b.frozen||b.dash||b.vy)return
  const d=dist(b,q.body)
  if(d<8||d>25)return note(p,'Charge range · 8–25 m')
  b.tx=b.x+(q.body.x-b.x)*(1-1.9/d);b.tz=b.z+(q.body.z-b.z)*(1-1.9/d)
  b.rush=Math.ceil(d/39*HZ);p.cds[2]=300;p.stats.rage=Math.min(100,p.stats.rage+30)
  p.c.send('rush',b)
 }
 hit(p:Player,a:Action,pool=this.roster){
  const b=p.body,s=p.stats,war=s.job===1
  if(a==='open'||p.attack||b.rush||b.dash)return
  if(a==='fire'&&war&&p.focus<0&&!s.side)return note(p,'Select a target for Sunder')
  const skill=a==='fire'?0:a==='frost'?1:-1
  if(skill>=0&&p.cds[skill])return
  if(!war&&(skill===1&&s.xp<100||skill>=0&&s.mana<18))return
  if(war&&skill===1){s.guard=180;p.cds[1]=360;p.attack=18;p.c.send('aura',1);return}
  const q=this.enemy(p,pool)
  if(!q)return
  const d=dist(q.body,b),sunder=skill===0&&war
  if(d>(a==='strike'||sunder?4.2:26))return
  const front=(q.body.x-b.x)*Math.sin(b.yaw)-(q.body.z-b.z)*Math.cos(b.yaw)
  if(d>2.5&&front<d*.25)return
  if(sunder){if(s.rage<10)return note(p,'Need 10 rage');s.rage-=10;q.expose=Math.min(5,q.expose+1);q.sunder=360}
  if(skill>=0)p.cds[skill]=Math.ceil((skill===1?210:war?36:120)*(1-.05*s.talents[2]))
  else if(war)s.rage=Math.min(100,s.rage+12)
  if(!war&&skill>=0)s.mana-=18
  if(!war&&skill===0)q.body.frozen=36
  p.attack=a==='strike'?14:23
  const attrs=bonuses(s),defense=bonuses(q.stats)
  const damage=Math.round((1-defense.mitigation)*((skill===0?war?19:21:skill===1?29:a==='strike'?13:10)+Math.min(18,(skill>=0&&!war?attrs.spell:attrs.physical)*.25))*(1+q.expose*.05))
  hurt(q,damage);p.regen=150
  p.c.send('hit',[-1,damage,a,[q.body.x,q.body.z]])
  if(q.stats.down&&p.instance===-1){this.drop(q);this.say(p.name+' defeated '+q.name)}
 }
 steer(p:Player):Input{
  const side=p.stats.side,goal=this.flags[1-side],ours=this.flags[side],enemy=this.enemy(p)
  const carrying=goal.carrier===p.id,near=enemy?dist(p.body,enemy.body):999
  const dest=ours.carrier?ours:carrying?home(side):ours.drop?ours:goal.carrier&&enemy?enemy.body:goal
  const dx=dest.x-p.body.x,dz=dest.z-p.body.z,r=Math.max(1,Math.hypot(dx,dz))
  const face=near<22&&enemy?enemy.body:dest
  if(near<22&&(this.clock+p.id)%38===0)p.action=near<4?'strike':'throw'
  if(this.clock%HZ===0)p.stats.mana=Math.min(100,p.stats.mana+7)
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
