import {posts,heights,inside,type Match} from './arena.ts'
import R from '@dimforge/rapier3d-compat'
import {houses,caves,region,vaults,type Progress,type Member,type Mob,type Stores} from './adventure.ts'

export const HZ = 30,
  DT = 1 / HZ,
  LIMIT = 100,
  EDGE = 590
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export type Point = { x: number; z: number }
export const spawn = { x: 0, z: 84 }
export const sites = [
  { x: 0, z: 0, r: 6, title: 'Orrun', epithet: 'The Walking Grove', life: 1450 },
  { x: 84, z: -72, r: 5, title: 'Vaela', epithet: 'The Stormwing', life: 1960 },
]
export const chests = [
  { x: 5, z: 48 },
  { x: -38, z: 20 },
  { x: 39, z: -30 },
  { x: 105, z: -88 },
  { x: -78, z: -54 },
  { x: 70, z: 68 },
  { x: -48, z: 98 },
  ...vaults,
  {x:-307,z:191},{x:336,z:242},{x:-145,z:-302},{x:223,z:-274},{x:4,z:408},
]
export const arches = [
  { x: -35, z: 19 },
  { x: 39, z: -34 },
  { x: 74, z: 66 },
  { x: -49, z: 95 },
]
export const mills = [
  [-41, -27, 1],
  [53, 28, 0.8],
  [-67, 71, 1.23],
]
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
const hill = (x: number, z: number, w: number) => Math.exp(-(x * x + z * z) / (w * w))
export function ground(x: number, z: number) {
  if(x>1800)return heights(x,z)
  if(x>1000)return 0
  const r = Math.hypot(x, z),
    d = Math.hypot(x - 84, z + 72)
  const hills =
    4.8 +
    2.5 * Math.sin(x * 0.061 + z * 0.032) +
    2 * Math.sin(z * 0.084 - x * 0.035) +
    1.25 * Math.cos(x * 0.14 + z * 0.063) +
    8 * hill(x, z - 61, 18) +
    15 * hill(x + 70, z + 50, 24) +
    9 * hill(x - 84, z - 45, 18)
  const h = hills * (1 - 0.91 * hill(x, z, 28)) * 0.99 * (1 - 0.94 * hill(x - 84, z + 72, 28))
  const wild=0.4+h*clamp(Math.min(r,d)/20,0,1)+clamp((r-130)/92,0,1)*(16+9*Math.sin(x*.023)+8*Math.cos(z*.037)+12*Math.cos((z+x)*.019))
  const blend=clamp((Math.max(Math.abs(x)*.72,Math.abs(z-80))-19)/15,0,1)
  return 9+(wild-9)*blend*blend*(3-2*blend)
}
export const road = (x: number, z: number) =>
  Math.min(
    Math.abs(x - 3 * Math.sin(z * 0.092)),
    x<28&&x>-58?Math.abs(z-78-Math.min(x+30,0)*.28):500,
    z < 10 ? Math.abs(x + z * 1.17 + 3 * Math.cos(z * 0.12)) * 0.72 : 500,
  )
export const trees = (() => {
  const rand = random(483),
    list: { x: number; z: number; s: number; k: number }[] = []
  for (let i = 0; i < 540; i++) {
    const x = rand() * 310 - 155,
      z = rand() * 310 - 155
    if (
      road(x, z) < 5 ||
      (z > 0 && z < 70 && Math.abs(x) < 9 + z * 0.04) ||
      sites.some((s) => dist(s, { x, z }) < 27) ||
      [...chests, ...arches].some((c) => dist(c, { x, z }) < 6)
    )
      continue
    list.push({ x, z, s: 3 + rand() * 6, k: rand() })
  }
  // Keep the path from Orrun's southern approach to the second arena unobstructed.
  for(let i=0;i<5700;i++){
    const x=rand()*1180-590,z=rand()*1180-590
    if(Math.max(Math.abs(x),Math.abs(z))<150||road(x,z)<5||chests.some(c=>dist(c,{x,z})<5))continue
    list.push({x,z,s:5+rand()*11,k:rand()})
  }
  return list.filter((t) => !(dist(t, sites[1]) < 46 && Math.abs(t.x + 0.81 * t.z - 26) < 8)
    && dist(t,{x:78,z:116})>14
      && !(Math.abs(t.x)<33&&Math.abs(t.z-80)<28)
    && !caves.some(c=>dist(t,c)<14))
})()
export const ready = R.init()
// Static geometry only. Raiders can pass one another so a crowd cannot block a route.
export function collision() {
  const w = new R.World({ x: 0, y: 0, z: 0 })
  function post(x: number, z: number, r: number, h: number) {
    w.createCollider(R.ColliderDesc.cylinder(h / 2, r).setTranslation(x, ground(x, z) + h / 2, z))
  }
  for (const t of trees) post(t.x, t.z, t.s * 0.052, t.s * 0.7)
  for (const a of arches) for (const side of [-1, 1]) post(a.x + side * 2.55, a.z, 0.62, 6)
  for (const [x, z, s] of mills) post(x, z, s * 2, 10 * s)
  for(const [x,z,s] of houses)w.createCollider(R.ColliderDesc.cuboid(3.9*s,9,3.5*s).setTranslation(x,ground(x,z)+4,z))
  for(const c of caves)post(c.x,c.z-5.7,5.5,20)
  for(const [x,z] of posts)post(2000+x,z,2.35,12)
  post(0,94,2.4,2)
  post(-72, -51, 1.5, 19)
  for (const a of sites) post(a.x, a.z, a.r * 0.65, 9)
  const body = w.createCollider(R.ColliderDesc.capsule(0.53, 0.33))
  const controller = w.createCharacterController(0.015)
  controller.enableAutostep(0.55, 0.25, true)
  controller.enableSnapToGround(0.35)
  w.step()
  const statics: { x: number; z: number; r: number; top: number }[] = [
    ...trees.map((t) => ({ x: t.x, z: t.z, r: t.s * 0.052, top: ground(t.x, t.z) + t.s * 0.7 })),
    ...sites.map((a) => ({ x: a.x, z: a.z, r: a.r * 0.65, top: ground(a.x, a.z) + 9 })),
    { x: 0, z: 94, r: 2.4, top: ground(0, 94) + 2 },
    { x: -72, z: -51, r: 1.5, top: ground(-72, -51) + 19 },
  ]
  return {
    move(p: Body, dx: number, dz: number) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
        Object.assign(p, spawn, { y: ground(spawn.x, spawn.z), vx: 0, vy: 0, vz: 0 })
      }
      if (!Number.isFinite(dx) || !Number.isFinite(dz)) return
      // Push out cleanly if a jump or warp landed inside a cylindrical collider.
      for (const s of statics) {
        if (p.y > s.top + 0.1) continue
        const ox = p.x - s.x,
          oz = p.z - s.z,
          d = Math.hypot(ox, oz),
          min = s.r + 0.34
        if (d < min - 0.03) {
          const nx = d > 0.001 ? ox / d : 0,
            nz = d > 0.001 ? oz / d : 1
          p.x = s.x + nx * min
          p.z = s.z + nz * min
        }
      }
      body.setTranslation({ x: p.x, y: p.y + 0.9, z: p.z })
      controller.computeColliderMovement(body, { x: dx, y: 0, z: dz })
      const v = controller.computedMovement()
      const place=region(p)
      if(inside(p)){
        p.x=clamp(p.x+v.x,1965,2035)
        p.z=clamp(p.z+v.z,-60,60)
      }else if(place){
        const base=caves[place-1].base
        p.x=clamp(p.x+v.x,base-25,base+25)
        p.z=clamp(p.z+v.z,-31,31)
      }else{
        p.x = clamp(p.x + v.x, -EDGE, EDGE)
        p.z = clamp(p.z + v.z, -EDGE, EDGE)
      }
    },
    dispose() {
      w.free()
    },
  }
}
export type Physics = ReturnType<typeof collision>
export type Body = Point & {
  y: number
  vy: number
  vx:number
  vz:number
  kx:number
  kz:number
  riding:number
  form:number
  frozen:number
  slow:number
  root:number
  stun:number
  shield:number
  divine:number
  summon:number
  cast:number
  castTotal:number
  castAct:string
  rush:number
  tx:number
  tz:number
  yaw: number
  stamina: number
  dash: number
  cool: number
  glide: boolean
  run: boolean
}
export const start = (): Body => ({
  ...spawn,
  y: ground(spawn.x, spawn.z),
  vy: 0,vx:0,vz:0,kx:0,kz:0,riding:0,form:0,frozen:0,slow:0,root:0,stun:0,shield:0,divine:0,summon:0,cast:0,castTotal:0,castAct:'',rush:0,tx:0,tz:0,
  yaw: 0,
  stamina: 100,
  dash: 0,
  cool: 0,
  glide: false,
  run: false,
})
// Sequence, world movement, facing, jump edge, jump held, dodge, sprint.
export type Input = [number, number, number, number, boolean, boolean, boolean, boolean]
export function valid(i: unknown): i is Input {
  return (
    Array.isArray(i) &&
    i.length === 8 &&
    Number.isSafeInteger(i[0]) &&
    i[0] >= 0 &&
    i.slice(1, 4).every((v) => Number.isFinite(v) && Math.abs(v) <= 7) &&
    i.slice(4).every((v) => typeof v === 'boolean')
  )
}
export function move(p: Body, i: Input, scene: Physics) {
  const [, x, z, yaw, jump, hold, roll, fast] = i
  const feet = p.y <= ground(p.x, p.z) + 0.02,
    speed = Math.hypot(x, z)
  p.cool = Math.max(0, p.cool - 1)
  if(p.slow>0)p.slow--
  if(p.root>0)p.root--
  if(p.stun>0){p.stun--;p.run=false;p.vy=0;p.y=ground(p.x,p.z);return}
  if(p.kx||p.kz){
    scene.move(p,p.kx*DT,p.kz*DT)
    p.kx*=0.84;p.kz*=0.84
    if(Math.hypot(p.kx,p.kz)<0.25)p.kx=p.kz=0
  }
  if(p.frozen>0){p.frozen--;p.run=false;p.yaw=yaw;p.vy=0;p.y=ground(p.x,p.z);return}
  if(p.cast){
    if(speed>.01||jump||roll||!feet){p.cast=0;p.castTotal=0;p.summon=0;p.castAct=''}
    else if(!p.castAct&&!--p.cast){p.riding=p.summon;p.summon=0;p.castTotal=0}
  }
  if(p.rush>0){
    const dx=p.tx-p.x,dz=p.tz-p.z,d=Math.hypot(dx,dz)
    const travel=Math.min(d,44*DT)
    if(d>.01){
      p.yaw=Math.atan2(dx,-dz)
      scene.move(p,dx*travel/d,dz*travel/d)
    }
    p.y=ground(p.x,p.z)
    p.vx=p.vz=p.vy=0;p.run=true
    if(d<=travel+.01)p.rush=0
    else p.rush--
    return
  }
  if (roll && !p.riding && !p.root && feet && p.cool === 0 && p.stamina >= 22) {
    p.cool = 24
    p.dash = 10
    p.stamina -= 22
    p.yaw = speed > 0.01 ? Math.atan2(x, -z) : yaw
  }
  if (jump && feet && !p.dash && !p.root) p.vy = 9.35
  const sprint = fast && !p.riding && !p.root && p.stamina > 1 && feet && speed > 0.01 && !p.dash
  p.glide = !p.riding&&!feet && hold && p.vy < 0 && p.stamina > 1
  const backpedal=x*Math.sin(yaw)-z*Math.cos(yaw)<-.45
  const chill=p.slow>0?.55:1
  const catBoost=p.form===1&&!p.riding?1.35:1
  const rate = p.root?0:(p.riding===1?12:p.riding===2?15:sprint ? 11 : p.glide ? 10 : 7.5)*catBoost*(backpedal?.64:1)*chill
  p.run = speed > 0.01 && !p.root
  if (p.dash) {
    scene.move(p, Math.sin(p.yaw) * DT * 18, -Math.cos(p.yaw) * DT * 18)
    p.dash--
  } else {
    p.yaw = yaw
    // Preserve launch momentum until landing or opening the glider.
    if(feet||p.glide){
      p.vx=x*rate/Math.max(speed,1)
      p.vz=z*rate/Math.max(speed,1)
    }
    if(p.vx||p.vz)scene.move(p,p.vx*DT,p.vz*DT)
  }
  p.vy = p.glide ? -2.1 : p.vy - 22 * DT
  p.y += p.vy * DT
  const floor = ground(p.x, p.z)
  if (p.y <= floor || (feet && p.vy < 0 && p.y - floor < 0.35)) {
    p.y = floor
    p.vy = 0
    p.glide = false
  }
  p.stamina = clamp(p.stamina + (p.glide ? -10 : sprint ? -12 : p.cool ? 0 : 19) * DT, 0, 100)
}
export type Boss = {
  sunder:number
  stacks:number
  hp: number
  max: number
  clock: number
  kind: number
  x: number
  z: number
  yaw: number
  tx: number
  tz: number
  active: boolean
  phase: number
  castName: string
  castMax: number
}
export const fresh = (id: number): Boss => ({
  sunder:0,stacks:0,
  hp: sites[id].life,
  max: sites[id].life,
  clock: 0,
  kind: 0,
  x: sites[id].x,
  z: sites[id].z,
  yaw: 0,
  tx: sites[id].x,
  tz: sites[id].z,
  active: false,
  phase: 1,
  castName: '',
  castMax: 0,
})
export function zone(b: Boss, id: number) {
  const bx = b.x ?? sites[id].x, bz = b.z ?? sites[id].z
  return b.kind === 1
    ? { x: b.tx, z: b.tz, r: id ? 11 : 8 }
    : { x: bx, z: bz, r: b.kind === 0 ? (id ? 21 : 14) : 42 }
}
export function endangered(p: Body, b: Boss, id: number) {
  const a = zone(b, id)
  return dist(a, p) < a.r && !p.dash && (b.kind !== 2 || p.y - ground(p.x, p.z) < 0.65)
}
export type Action =
  | 'throw' | 'strike' | 'open' | 'fire' | 'frost'
  | 'nova' | 'blink' | 'pyro' | 'barrier'
  | 'whirlwind' | 'execute'
  | 'regrowth' | 'catform' | 'bearform' | 'dashcat'
  | 'disengage' | 'killcmd' | 'tame'
  | 'hoj' | 'consecrate' | 'divine'
export function target(p: Body, bs: Boss[], action: Action) {
  let best = -1,
    range = Infinity
  sites.forEach((site, j) => {
    const bx = bs[j]?.x ?? site.x, bz = bs[j]?.z ?? site.z
    const d = dist(p, { x: bx, z: bz })
    const facing = ((bx - p.x) * Math.sin(p.yaw) - (bz - p.z) * Math.cos(p.yaw)) / Math.max(0.01, d)
    if (
      bs[j].hp > 0 &&
      d < range &&
      d < site.r + (action === 'strike' ? 5.8 : 38) &&
      (facing > 0.25 || d < 10)
    ) {
      range = d
      best = j
    }
  })
  return best
}
export type Stats = { hp: number; gold: number; mask: number; kills: number; down: number; skull: number } & Progress
// [id, x, y, z, yaw, state, hp, flight, gear, ride, side, jobFormPack, skull]
export type Peer = [number, number, number, number, number, number, number, number, number, number, number, number, number]
// [id, kind, x, y, z, tx, ty, tz, colorHex]
export type Shot = [number, number, number, number, number, number, number, number, number]
// [id, ownerId, kind(0=wolf,1=ooze,2=bat,3=golem), x, z, yaw, hp, max]
export type PetSnap = [number, number, number, number, number, number, number, number]
// [id, x, z, radius, colorHex, kind]
export type GroundFx = [number, number, number, number, number, number]
export type Snap = {
  rivals?:Match['players']
  match?:Match
  waiting?:boolean
  body: Body
  stats: Stats
  ack: number
  peers: Peer[]
  bosses: Boss[]
  shots: Shot[]
  pets: PetSnap[]
  zones: GroundFx[]
  count: number
  bots: number
  mobs:Mob[]
  party:Member[]
  village:Stores
  cds:number[]
  drops:[number,number,number,number][]
}
