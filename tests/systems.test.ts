import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Adventure} from '../server/adventure.ts'
import {Hall,training,hurt} from '../server/hall.ts'
import type {Player} from '../server/main.ts'
import {novice,dens,beasts,smith,mira} from '../shared/adventure.ts'
import {start,move,ground,dist,sites,fresh,ready,HZ,type Physics} from '../shared/vale.ts'
import {points,mobHealth} from '../shared/guild.ts'
await ready
const flat:Physics={move(p,x,z){p.x+=x;p.z+=z},dispose(){}}
function player(id:number){
 return {id,body:start(),stats:{...novice(),hp:100,gold:0,kills:0,mask:0,down:0},attack:0,regen:0,team:0,cds:[0,0,0],focus:-1,drops:[],instance:0,boardAt:0,contributions:new Set(),queue:[],name:'Rider '+id,c:{send(){}}} as unknown as Player
}
function simulation(){
 const a=player(1),b=player(2),c=player(3)
 const people=new Map([['a',a],['b',b],['c',c]])
 const world=new Adventure(people)
 const bosses=[fresh(0),fresh(1)]
 world.bosses=bosses
 return {a,b,c,world,bosses,hall:new Hall(people)}
}
test('jump preserves momentum through a midair turn and braking resumes on landing',()=>{
 const b=start();move(b,[1,0,-1,0,true,false,false,false],flat)
 for(let n=0;n<14;n++)move(b,[n,1,0,Math.PI/2,false,false,false,false],flat)
 assert.equal(b.x,0);assert.ok(b.z<81);assert.ok(b.y>10.5)
 for(let n=0;n<21;n++)move(b,[n,0,0,0,false,false,false,false],flat)
 assert.equal(b.vy,0);assert.equal(b.vz,0)
})
test('cast interrupted by movement, low and epic mount speed, damage dismounts',()=>{
 const {a,world}=simulation(),b=a.body
 a.stats.gold=5
 a.body.x=smith.x;a.body.z=smith.z
 world.command(a,'stable',2);assert.equal(a.stats.mounts,2);assert.equal(a.stats.gold,0)
 a.stats.mounts=3
 world.command(a,'mount',1);assert.equal(b.cast,45)
 move(b,[1,0,1,0,false,false,false,false],flat);assert.equal(b.cast,0)
 for(const id of [1,2]){
   a.regen=0
   world.command(a,'mount',id)
   for(let n=0;n<45;n++)move(b,[n,0,0,0,false,false,false,false],flat)
   assert.equal(b.riding,id)
   move(b,[1,0,-1,0,false,false,false,false],flat)
   assert.equal(b.vz,id===1?-12:-15)
   hurt(a,5);assert.equal(b.riding,0)
 }
})
test('Warrior Charge resolves in melee, spends rage, stacks Sunder, boosts allies',()=>{
 const {a,b,world,bosses}=simulation()
 training(a,'class',1)
 a.body.z=20;a.body.y=ground(0,20);a.focus=0
 world.command(a,'charge',0)
 assert.equal(a.stats.rage,30)
 for(let n=0;n<20;n++)move(a.body,[n,0,0,0,false,false,false,false],flat)
 assert.ok(Math.abs(dist(a.body,sites[0])-7)<.01)
 world.hit(a,'fire',bosses)
 assert.equal(a.stats.rage,20);assert.equal(bosses[0].stacks,1)
 b.body.z=10
 const hp=bosses[0].hp
 world.hit(b,'throw',bosses);assert.equal(hp-bosses[0].hp,38)
 for(let n=0;n<6;n++){a.cds[0]=0;a.attack=0;a.stats.rage=20;world.hit(a,'fire',bosses)}
 assert.equal(bosses[0].stacks,5)
})
test('solo cave is isolated, party joins the same instance and scales its own guardian',()=>{
 const {a,b,c,world,bosses}=simulation()
 a.team=b.team=1
 for(const p of [a,b,c])world.teleport(p,1400,0)
 assert.equal(a.instance,b.instance);assert.notEqual(a.instance,c.instance)
 const n=dens.findIndex(d=>d[2]===3)
 a.focus=n+2
 world.hit(a,'throw',bosses)
 const guard=(p:Player)=>world.nearby(p).find(m=>m[0]===n)!
 assert.equal(guard(c)[3],beasts[3].hp)
 assert.equal(guard(a)[6],mobHealth(beasts[3].hp,2,true))
 assert.equal(guard(b)[3],guard(a)[3])
})
test('daily claim is single use, talent spending is bounded and repair costs gold',()=>{
 const {a}=simulation()
 a.body.x=mira.x;a.body.z=mira.z;a.stats.counts[2]=1
 training(a,'daily',2);training(a,'daily',2)
 assert.equal(a.stats.gold,85);assert.equal(points(a.stats),1)
 training(a,'learn',1);training(a,'learn',1);assert.equal(a.stats.talents[1],1)
 hurt(a,4);a.body.x=smith.x;a.body.z=smith.z;training(a,'repair',0)
 assert.equal(a.stats.condition,100);assert.equal(a.stats.gold,84)
})
test('open guilds and private sales enforce recipient, balance and one settlement',()=>{
 const {a,b,c,hall}=simulation()
 hall.action(a,['create','Windrunners'],0);hall.action(b,['guild',a.stats.guild],0)
 assert.ok(a.stats.guild);assert.equal(b.stats.guild,a.stats.guild)
 a.stats.bag=[3];a.stats.gear[3]=3;b.stats.gold=c.stats.gold=20
 hall.action(a,['list',3,15,b.id],4)
 const id=hall.offers[0].id
 hall.action(c,['purchase',id],10);assert.equal(c.stats.bag.length,0)
 hall.action(b,['purchase',id],15);hall.action(b,['purchase',id],20)
 assert.equal(a.stats.gold,15);assert.equal(b.stats.gold,5);assert.deepEqual(b.stats.bag,[3]);assert.equal(a.stats.gear[3],-1)
})
test('monster drop is private, requires proximity and can be collected once',()=>{
 const {a,world}=simulation()
 const pt={x:0,z:70}
 world.rewards([a],pt,15,30,2,'Test',3);assert.equal(a.drops.length,1)
 assert.equal(world.loot(a),false)
 a.body.z=70;assert.equal(world.loot(a),true);assert.equal(world.loot(a),false)
 assert.equal(a.stats.bag.length,1)
})
