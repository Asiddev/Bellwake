import {home,teams,type Match} from '../shared/arena.ts'
import {start,dist,ground,HZ,type Input} from '../shared/vale.ts'
import type {Player} from './main.ts'
import {bracket} from '../shared/guild.ts'
import {bonuses} from '../shared/adventure.ts'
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
  p.actions.length=0;p.pet=null;p.stats.mana=bonuses(p.stats,0).maxMana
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
   bot.stats.side=1;bot.stats.xp=(this.tier<=1?400:1000);if(!extraBots.length)bot.stats.job=bot.id%5
   this.bots.push(bot);this.roster.push(p,bot)
   this.spawn(p);this.spawn(bot)
   for(const b of extraBots){
    b.stats.xp=(this.tier<=1?400:1000)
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
 steer(p:Player):Input{
  p.focus=-1
  const side=p.stats.side,goal=this.flags[1-side],ours=this.flags[side],enemy=this.enemy(p)
  const carrying=goal.carrier===p.id,near=enemy?dist(p.body,enemy.body):999
  const dest=carrying?home(side):ours.carrier||ours.drop?ours:goal.carrier&&enemy?enemy.body:goal
  const dx=dest.x-p.body.x,dz=dest.z-p.body.z,r=Math.max(1,Math.hypot(dx,dz))
  const face=near<38&&enemy?enemy.body:dest,job=p.stats.job
  let stay=!!p.casting
  if(enemy&&near<34&&!p.attack&&!p.casting&&!p.stats.down&&!p.body.stun&&(this.clock+p.id)%12===0){
    const low=p.stats.hp<bonuses(p.stats).life*.45
    p.focus=10000+enemy.id
    switch(job){
     case 0:p.action=near<=9&&!p.cds[2]?'nova':low&&!p.cds[5]?'barrier':!p.cds[0]?'fire':'frost';break
     case 1:p.action=near>5.8?'throw':p.stats.rage>=25&&!p.cds[4]?'whirlwind':p.stats.rage>=10&&!p.cds[0]?'fire':'strike';break
     case 2:p.action=low&&!p.cds[2]?'regrowth':!p.cds[1]?'frost':near<9?'strike':'fire';break
     case 3:p.action=!p.pet?'tame':!p.cds[4]&&near<32?'killcmd':!p.cds[1]?'frost':'throw';break
     default:p.action=low&&!p.cds[5]?'divine':near<=8&&!p.cds[4]?'consecrate':near<14&&!p.cds[2]?'hoj':near<5.8?'fire':'frost'
    }
    if(carrying||p.stats.mana<15&&job!==1)p.action=near<5?'strike':job===3||job===1?'throw':null
    stay=!carrying&&!!p.action&&(job===0||job===2||p.action==='whirlwind')
  }
  return [1,stay?0:dx/r,stay?0:dz/r,Math.atan2(face.x-p.body.x,p.body.z-face.z),false,false,false,false]
 }
 tick(){
  if(!this.clock)return
  if(!--this.clock){this.finish(this.scores[0]===this.scores[1]?-1:this.scores[0]>this.scores[1]?0:1);return}
  for(let i=0;i<2;i++){
    const f=this.flags[i]
    if(f.drop>0&&!--f.drop)this.flags[i]=banner(i)
    if(f.carrier){
      const p=this.roster.find(q=>q.id===f.carrier)
      if(!p){this.flags[i]=banner(i);continue}
      if(p.stats.down){this.drop(p);this.say(p.name+' dropped the flag');continue}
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
