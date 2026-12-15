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
 return {id,body:start(),stats:{...novice(),hp:100,gold:0,kills:0,mask:0,down:0,skull:0},attack:0,regen:0,expose:0,sunder:0,team:0,cds:[0,0,0,0,0,0],focus:-1,drops:[],instance:0,boardAt:0,contributions:new Set(),queue:[],actions:[],casting:null,pet:null,name:'Rider '+id,c:{send(){}}} as unknown as Player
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
   hurt(a,40);assert.equal(b.riding,0)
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
 b.body.z=10;b.focus=0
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
 hurt(a,40);a.body.x=smith.x;a.body.z=smith.z;training(a,'repair',0)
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
test('Mage cast time + flying projectile, Ice Barrier, Druid forms, Hunter pet tame, Paladin divine',()=>{
 const {a,world,bosses}=simulation()
 // Mage cast bar -> projectile flies to Orrun and deals damage on arrival
 a.stats.job=0;a.body.x=0;a.body.z=24;a.body.y=ground(0,24);a.focus=0
 world.hit(a,'fire',bosses)
 assert.ok(a.casting&&a.casting.left>0)
 const castLen=a.casting.left
 for(let n=0;n<castLen;n++)world.tick([a])
 assert.equal(a.casting,null)
 assert.ok(world.shots.length>0)
 for(let n=0;n<40;n++)world.tick([a])
 assert.ok(bosses[0].hp<bosses[0].max)
 // Ice Barrier absorbs damage
 a.attack=0;world.hit(a,'barrier',bosses);assert.ok(a.body.shield>0)
 const hpBefore=a.stats.hp;hurt(a,10,'phys');assert.equal(a.stats.hp,hpBefore)
 // Druid Cat & Bear shapeshifts
 a.attack=0;a.cds.fill(0);a.stats.job=2;world.hit(a,'catform',bosses);assert.equal(a.body.form,1)
 a.attack=0;world.hit(a,'bearform',bosses);assert.equal(a.body.form,2)
 // Hunter taming a wolf in the valley
 a.attack=0;a.cds.fill(0);a.stats.job=3
 const wolf=world.mobs.find(m=>m.kind===0&&m.hp>0)!
 a.body.x=wolf.x;a.body.z=wolf.z+5;a.body.yaw=0;a.focus=wolf.i+2
 world.hit(a,'tame',bosses)
 for(let n=0;n<50;n++)world.tick([a])
 assert.ok(a.pet&&a.pet.kind===0)
 // Paladin Divine Shield immunity
 a.attack=0;a.cds.fill(0);a.stats.job=4;world.hit(a,'divine',bosses);assert.ok(a.body.divine>0)
 const pHp=a.stats.hp;hurt(a,50,'phys');assert.equal(a.stats.hp,pHp)
})
test('Wilderness PvP border blocks safe-zone PvP and allows Wilderness targeting, skull, and bounty',t=>{
 const {a,b,world,bosses}=simulation()
 world.pvpPool=[a,b]
 a.body.x=0;a.body.z=-100;b.body.x=0;b.body.z=-105;b.body.yaw=Math.PI
 t.mock.method(Math,'random',()=>.99)
 b.focus=10000+a.id;b.stats.job=1
 // Safe zone south of z=-120: cannot PvP
 world.hit(b,'strike',bosses)
 assert.equal(a.stats.hp,100)
 assert.equal(b.stats.skull,0)
 // Cross Wilderness Ditch north of z=-120: open PvP, skull, damage
 a.body.z=-140;b.body.z=-144;b.body.y=ground(0,-144);a.body.y=ground(0,-140)
 world.hit(b,'strike',bosses)
 assert.ok(a.stats.hp<100)
 assert.ok(b.stats.skull>0)
 b.attack=0;a.stats.hp=1;a.stats.skull=2
 world.hit(b,'strike',bosses)
 assert.equal(b.stats.gold,150);assert.equal(a.stats.skull,0)
 b.attack=0;world.hit(b,'strike',bosses);assert.equal(b.stats.gold,150)
})
test('Wilderness projectiles cannot hit across the border, after logout, or after joining a party',()=>{
 for(const event of ['border','party','leave']){
  const {a,b,world,bosses}=simulation()
  world.pvpPool=[a,b]
  a.body.z=-125;b.body.z=-135;b.body.yaw=Math.PI
  b.focus=10000+a.id
  world.hit(b,'throw',bosses)
  assert.equal(world.shots.length,1)
  if(event==='party')a.team=b.team=4
  if(event==='border')a.body.z=-119
  if(event==='leave')world.pvpPool=[a]
  for(let i=0;i<20;i++)world.tick(world.pvpPool)
  assert.equal(a.stats.hp,100)
  assert.equal(b.stats.skull,0)
 }
})
