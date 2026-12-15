import { Room, Server, ServerError, type Client } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import express from 'express'
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto'
import {
  ready,
  collision,
  valid,
  start,
  move,
  dist,
  target,
  chests,
  sites,
  fresh,
  ground,
  endangered,
  HZ,
  LIMIT,
  type Action,
  type Input,
  type Peer,
  type Stats,
} from '../shared/vale.ts'

import {contested,inWilderness,WILD_Z} from '../shared/arena.ts'
import {bracket} from '../shared/guild.ts'
import {Crossing} from './arena.ts'
import {Hall,hurt} from './hall.ts'
import {Adventure} from './adventure.ts'
import {novice,bonuses,region} from '../shared/adventure.ts'
await ready
const secret = randomBytes(32)
const digest = (value: unknown) =>
  createHmac('sha256', secret)
    .update(typeof value === 'string' ? value : '')
    .digest()
const same = (a: Buffer, b: unknown) => timingSafeEqual(a, digest(b))
const sessionKey = process.env.HOST_KEY
const clean = (s: unknown) =>
  typeof s === 'string'
    ? s
        .trim()
        .replace(/[^a-zA-Z0-9 _-]/g, '')
        .slice(0, 16)
    : ''
let rooms = 0
const ALL_ACTIONS = new Set<Action>([
  'throw','strike','open','fire','frost','nova','blink','pyro','barrier',
  'whirlwind','execute','regrowth','catform','bearform','dashcat',
  'disengage','killcmd','tame','hoj','consecrate','divine'
])
const makePlayer = (id: number, c: Pick<Client, 'send'>, name: string, skin: number) => ({
  id,
  c,
  body: start(),
  skin,
  name,
  queue: [] as Input[],
  lastInput: null as Input | null,
  staleTicks: 0,
  ack: 0,
  action: null as Action | null,
  actions: [] as Action[],
  team:0,nextInvite:0, invite:undefined as {from:number,expires:number,request:boolean}|undefined,cds:[0,0,0,0,0,0], instance:0,focus:-1,viewing:false,boardAt:0,
  casting: null as { action: Action; focus: number; total: number; left: number; moveCast: boolean } | null,
  pet: null as { kind: number; x: number; z: number; yaw: number; hp: number; max: number; cd: number; name: string; targetKind: 'boss'|'mob'|'player'|''; targetId: number } | null,
 drops:[] as {id:number,item:number,x:number,z:number,until:number,instance:number}[],
 stats: { ...novice(),hp: 100, gold: 25, mask: 0, kills: 0, down: 0, skull: 0 } as Stats,
  attack: 0,
  regen: 0,sunder:0,expose:0,
  last: 0,
  contributions: new Set<number>(),
  throwAt: -1,
})
export type Player = ReturnType<typeof makePlayer>
class Vale extends Room {
  maxClients = LIMIT
  maxMessagesPerSecond = 240
  people = new Map<string, Player>()
  adventure=new Adventure(this.people)
 hall=new Hall(this.people)
 crossing=new Crossing()
 bots: Player[] = []
 pkers: Player[] = []
  engaged = -1
  bosses = sites.map((_, i) => fresh(i))
  next = 0
  pass!: Buffer
  world!: ReturnType<typeof collision>
  ticks = 0
  serialBot=800000
  machine(){const id=++this.serialBot;return makePlayer(id,{send(){}},'Sentinel '+(id-800000),0)}
  onCreate(o: any) {
    if (sessionKey && !same(digest(sessionKey), o?.hostKey))
      throw new ServerError(403, 'A host key is required')
    if (typeof o?.password !== 'string' || o.password.length < 6 || o.password.length > 96)
      throw new ServerError(400, 'Use 6–96 characters')
    if (rooms >= 12) throw new ServerError(503, 'Realm limit reached')
    this.pass = digest(o.password)
    this.setPrivate(true)
    this.world = collision()
    this.adventure.world = this.world
    // Spawn 5 named Wilderness PK Champions patrolling z < -135
    const pkProfiles: [string, number, number, number, number][] = [
      ['Vex Pyre', 0, -35, -165, 0],
      ['Krag Ironjaw', 1, 28, -195, 2],
      ['Sylva Claw', 2, -62, -230, 1],
      ['Talon Eye', 3, 55, -265, 1],
      ['Lord Valen', 4, 0, -295, 2],
    ]
    this.pkers = pkProfiles.map(([nm, jb, px, pz, sk], idx) => {
      const pk = makePlayer(700001 + idx, { send() {} }, nm, sk)
      pk.stats.job = jb; pk.stats.xp = 400; pk.stats.skull = 999999
      pk.stats.hp = bonuses(pk.stats).life
      pk.body.x = px; pk.body.z = pz; pk.body.y = ground(px, pz)
      return pk
    })
    rooms++
    this.onMessage('rehearse', (c, on) => {
      const owner = this.people.get(c.sessionId)
      if (
        !owner ||owner.instance!==0||this.crossing.waiting.includes(owner)||
        owner.id !== 1 ||
        this.people.size !== 1 ||
        typeof on !== 'boolean' ||
        on === !!this.bots.length
      )
        return
      this.engaged = -1
      if (!on) {
        this.bots = []
        this.bosses = sites.map((_, i) => fresh(i))
        owner.contributions.clear()
      } else {
        this.bots = Array.from({ length: LIMIT - 1 }, (_, i) => {
          const ally = makePlayer(-i - 1, { send() {} }, 'Echo ' + (i + 1), i % 3)
          const r = 8 + (i % 19),
            theta = i * 2.4
          ally.body.x = owner.body.x + Math.sin(theta) * r
          ally.body.z = owner.body.z + Math.cos(theta) * r
          ally.body.y = ground(ally.body.x, ally.body.z)
          return ally
        })
      }
    })
    this.onMessage('battle',(c, mode)=>{
      const p=this.people.get(c.sessionId)
      if(!p||this.bots.length)return
      if (mode === 'bots' && !this.crossing.clock) {
        const extras: Player[] = []
        for (let k = 0; k < 4; k++) { const b = this.machine(); b.stats.side = 0; extras.push(b) }
        for (let k = 0; k < 4; k++) { const b = this.machine(); b.stats.side = 1; extras.push(b) }
        const foe=this.machine()
        // Give each team every class, with the player filling their own role.
        const roles=[0,1,2,3,4].filter(job=>job!==p.stats.job)
        extras.forEach((b,i)=>b.stats.job=i<4?roles[i]:i-4)
        foe.stats.job=4
        this.crossing.join(p,foe,extras)
      } else {
        this.crossing.join(p,this.machine())
      }
    })
    this.onMessage('hall',(c,msg)=>{const p=this.people.get(c.sessionId);if(p)this.hall.action(p,msg,this.ticks)})
    this.onMessage('focus',(c,id)=>{const p=this.people.get(c.sessionId);if(p&&Number.isSafeInteger(id)&&id>=-1&&id<2000000)p.focus=id})
    this.onMessage('social',(c,data)=>{
  const p=this.people.get(c.sessionId)
  if(p&&Array.isArray(data))this.adventure.social(p,data[0],data[1])
 })
 this.onMessage('do',(c,data)=>{
  const p=this.people.get(c.sessionId)
  if(p&&Array.isArray(data)&&p.instance===-1&&data[0]==='charge'){this.adventure.charge(p);return}
  if(p&&Array.isArray(data)&&p.instance!==-1){this.adventure.bosses=this.bosses;this.adventure.command(p,data[0],data[1])}
 })
 this.onMessage('i', (c, i) => {
      const p = this.people.get(c.sessionId)
      if (p && valid(i) && i[0] > p.last) {
        p.last = i[0]
        if (p.queue.length > 12) p.queue.shift()
        p.queue.push(i)
      }
    })
    this.onMessage('a', (c, a) => {
      const p = this.people.get(c.sessionId)
      if (p && typeof a === 'string' && ALL_ACTIONS.has(a as Action)) {
        if (p.actions.length < 4) p.actions.push(a as Action)
        p.action = a as Action
      }
    })
    this.onMessage('look', (c, v) => {
      const p = this.people.get(c.sessionId)
      if (
        !p ||
        !v ||
        !clean(v.name) ||
        ![0, 1, 2].includes(v.skin) ||
        this.ticks < (this.changes.get(p.id) ?? 0)
      )
        return
      this.changes.set(p.id, this.ticks + HZ)
      p.name = clean(v.name)
      p.skin = v.skin
      this.broadcast('who', [p.id, p.name, p.skin])
    })
    this.setFixedTimestep(() => this.update(), HZ)
  }
  changes = new Map<number, number>()
  onAuth(_client: Client, options: any) {
    if (!same(this.pass, options?.password)) throw new ServerError(403, 'Incorrect realm password')
    if (this.bots.length) throw new ServerError(403, 'Rehearsal in progress')
    return true
  }
  onJoin(c: Client, o: any) {
    const id = ++this.next
    const p = makePlayer(id, c, clean(o.name) || 'Rider ' + id, [0, 1, 2].includes(o.skin) ? o.skin : 0)
    p.stats.side=0;p.stats.job=[0,1,2,3,4].includes(o.job)?o.job:0;p.stats.hp=bonuses(p.stats).life
    if (p.stats.job === 3) p.pet = { kind: 0, x: p.body.x + 2, z: p.body.z + 2, yaw: 0, hp: 140, max: 140, cd: 0, name: 'Timber Wolf', targetKind: '', targetId: -1 }
    if (id > 1) {
      p.body.x = Math.sin(id * 2.4) * ((id % 7) + 1) * 0.65
      p.body.z += Math.cos(id * 2.4) * ((id % 7) + 1) * 0.65
      p.body.y = ground(p.body.x, p.body.z)
    }
    this.people.set(c.sessionId, p)
    c.send('welcome', { id, roster: [...[...this.people.values(), ...this.pkers].map((q) => [q.id, q.name, q.skin])] })
    this.broadcast('who', [p.id, p.name, p.skin])
  }
  async onDrop(c: Client) {
    try {
      await this.allowReconnection(c, 25)
    } catch {}
  }
  onReconnect(c: Client) {
    const p = this.people.get(c.sessionId)
    if (!p) return
    p.c = c
    p.queue.length = 0
    c.send('welcome', { id: p.id, roster: [...this.people.values()].map((q) => [q.id, q.name, q.skin]) })
  }
  onLeave(c: Client) {
    const p = this.people.get(c.sessionId)
    if (p) {
      this.crossing.leave(p);this.adventure.leave(p);this.changes.delete(p.id)
      this.people.delete(c.sessionId)
      this.hall.remove(p)
      this.broadcast('gone', p.id)
    }
  }
  onDispose() {
    if (this.world) {
      rooms--
      this.world.dispose()
    }
  }
  use(p:Player,a:Action){
 if(p.instance===-1&&a==='open'){this.adventure.loot(p);return}
 if(a==='open'){this.adventure.interact(p);return}
 const j=this.adventure.hit(p,a,this.bosses)
 if(j!==undefined&&this.bots.length){
 if(!this.bosses[j].hp)this.engaged=-1
 else if(p.id===1)this.engaged=j
 }
 }
  monster(j: number, all: Player[]) {
    const b = this.bosses[j],
      site = sites[j]
    if(b.sunder>0&&!--b.sunder)b.stacks=0
    if (!b.hp) {
      if (--b.clock <= 0) this.bosses[j] = fresh(j)
      return
    }
    const close = all.filter(
      (p) => !p.stats.down && dist(p.body, site) < 46 && (p.id > 0 || this.engaged === j),
    )
    if (!close.length) {
      b.active = false
      b.clock = 0
      b.castName = ''
      b.castMax = 0
      b.x += (site.x - b.x) * 0.08
      b.z += (site.z - b.z) * 0.08
      if (this.ticks % HZ === 0) b.hp = Math.min(b.max, b.hp + Math.ceil(b.max * 0.025))
      if (b.hp === b.max && b.max > site.life) this.bosses[j] = fresh(j)
      return
    }
    // Peak participation scales the encounter without undoing progress on a late join.
    const life = Math.round(site.life * (1 + (close.length - 1) * 0.61))
    if (life > b.max) {
      b.hp = Math.ceil((b.hp * life) / b.max)
      b.max = life
    }
    b.phase = b.hp < b.max * 0.6 ? 2 : 1
    const aggro = close[0]
    // Boss stalks toward primary target within its clearing leash
    const toTargetX = aggro.body.x - b.x, toTargetZ = aggro.body.z - b.z
    const td = Math.hypot(toTargetX, toTargetZ)
    if (td > 0.2) {
      const targetYaw = Math.atan2(toTargetX, toTargetZ)
      const dyaw = Math.atan2(Math.sin(targetYaw - b.yaw), Math.cos(targetYaw - b.yaw))
      b.yaw += dyaw * 0.14
    }
    const stopDist = j ? 9.5 : 7.5
    if (td > stopDist && b.clock <= 0) {
      const spd = (j ? 0.22 : 0.14) * (b.phase === 2 ? 1.25 : 1)
      const nx = b.x + (toTargetX / td) * spd, nz = b.z + (toTargetZ / td) * spd
      const leash = j ? 16 : 12
      if (dist({ x: nx, z: nz }, site) <= leash) {
        b.x = nx; b.z = nz
      }
    }
    if (!b.active) {
      b.active = true
      b.kind = 1
      b.clock = 90
      b.castMax = 90
      b.castName = j ? 'Storm Orbs' : 'Root Eruption'
      b.tx = aggro.body.x
      b.tz = aggro.body.z
    }
    if (--b.clock === 0) {
      b.castName = ''
      for (const p of close) {
        if (endangered(p.body, b, j)) {
          hurt(p, b.kind === 2 ? 23 : b.kind === 3 ? 34 : 30)
          if (b.kind === 0 || b.kind === 2 || b.kind === 3) {
            const ox = p.body.x - b.x, oz = p.body.z - b.z, od = Math.max(0.5, Math.hypot(ox, oz))
            const force = b.kind === 2 ? 14 : 11
            p.body.kx = (ox / od) * force
            p.body.kz = (oz / od) * force
            if (p.body.vy === 0) p.body.vy = 5.2
          } else if (b.kind === 1 && j === 0 && p.id > 0) {
            p.body.root = Math.max(p.body.root, 45)
          }
        }
      }
      // Vaela launches Storm Orbs projectiles at nearby heroes
      if (j === 1 && (b.kind === 1 || b.kind === 3)) {
        const targets = close.filter(p => p.id > 0).slice(0, b.kind === 3 ? 5 : 2)
        for (const p of targets) {
          this.adventure.shots.push({
            id: ++this.adventure.shotSeq, kind: 5,
            x: b.x, y: ground(b.x, b.z) + 7.5, z: b.z,
            tx: p.body.x, ty: p.body.y + 1.2, tz: p.body.z,
            speed: 26, color: 0x62f5ff, caster: p,
            targetKind: 'player', targetId: p.id,
            dmg: 14, aoe: 0, crit: false, chill: false, burn: 0, knock: 0, sunder: false, action: 'fire'
          })
        }
      }
      b.clock = -1
    } else if (b.clock < -(b.phase === 2 ? 28 : 58)) {
      const cycle = b.phase === 2 ? 4 : 3
      b.kind = (b.kind + 1) % cycle
      b.clock = b.kind === 2 ? 75 : b.kind === 3 ? 65 : 59
      b.castMax = b.clock
      b.castName = j
        ? ['Tempest Dive', 'Storm Orbs', 'Gale Shockwave', 'Skyfury Nova'][b.kind]
        : ['Titan Slam', 'Root Eruption', 'Earthquake', 'Call of the Grove'][b.kind]
      const q = close[Math.floor(Math.random() * close.length)]
      b.tx = q.body.x
      b.tz = q.body.z
    }
  }
  steerWild(p: Player, humans: Player[]): Input {
    const idx = p.id - 700001
    const home = { x: [-35, 28, -62, 55, 0][idx] || 0, z: [-165, -195, -230, -265, -295][idx] || -180 }
    const prey = humans
      .filter((h) => !h.instance && !h.stats.down && inWilderness(h.body) && dist(h.body, p.body) < 38)
      .sort((a, b) => dist(a.body, p.body) - dist(b.body, p.body))[0]
    if (prey) {
      p.focus = 10000 + prey.id
      const dx = prey.body.x - p.body.x, dz = prey.body.z - p.body.z, d = Math.max(.5, Math.hypot(dx, dz))
      const yaw = Math.atan2(dx, -dz)
      const melee = p.stats.job === 1 || p.stats.job === 4
      if ((this.ticks + idx * 7) % 34 === 0) {
        if (p.stats.job === 2 && !p.body.form && d < 14) p.action = 'catform'
        else p.action = d < 5.5 ? 'fire' : d < 32 ? ((this.ticks % 68 === 0) ? 'frost' : 'throw') : null
      }
      if (d <= (melee ? 4.2 : 16)) return [this.ticks, 0, 0, yaw, false, false, false, false]
      const nz = p.body.z + (dz / d) * 0.25
      if (nz > WILD_Z - 12) return [this.ticks, 0, 0, yaw, false, false, false, false]
      return [this.ticks, dx / d, dz / d, yaw, false, false, false, d > 14]
    }
    p.focus = -1
    const a = this.ticks * 0.012 + idx * 1.3
    const tx = home.x + Math.sin(a) * 10, tz = home.z + Math.cos(a) * 10
    const dx = tx - p.body.x, dz = tz - p.body.z, d = Math.max(1, Math.hypot(dx, dz))
    return [this.ticks, dx / d, dz / d, Math.atan2(dx, -dz), false, false, false, false]
  }
  steerBot(p: Player, leader: Player): Input {
    const i = -p.id,
      enemy = this.engaged,
      site = sites[enemy],
      center = site || leader.body
    const a = i * 2.4 + this.ticks * (site ? 0.003 : 0.00065)
    const r = site ? 9 + (i % 22) : 10 + (i % 18)
    const dx = center.x + Math.sin(a) * r - p.body.x,
      dz = center.z + Math.cos(a) * r - p.body.z
    const d = Math.max(1, Math.hypot(dx, dz)),
      b = this.bosses[enemy]
    if (b && this.ticks % 36 === i % 36 && dist(center, p.body) < 38) {p.focus=enemy;p.action='throw'}
    const yaw = site ? Math.atan2(site.x - p.body.x, p.body.z - site.z) : Math.atan2(dx, -dz)
    const dodge = b && b.clock === 5 && i % 4 !== 0
    return [this.ticks, dx / d, dz / d, yaw, false, false, !!dodge, d > 12]
  }
  update() {
    this.ticks++
    const humans = [...this.people.values()]
    if (!humans.length) return
    this.adventure.pvpPool = [...humans, ...this.pkers, ...this.crossing.bots]
    this.adventure.tick(this.adventure.pvpPool)
 this.crossing.tick()
 const all = [...humans, ...this.bots, ...this.pkers]
 if(this.crossing.waiting.length&&this.crossing.bots.length<11){
   const next=this.crossing.waiting[0]
   if(!this.crossing.clock||this.crossing.tier===bracket(next.stats.xp)){
     this.crossing.waiting.shift()
     this.crossing.join(next,this.machine())
   }
 }
 all.push(...this.crossing.bots)
    for (const p of all) {
      if(!p.instance&&p.sunder&&!--p.sunder)p.expose=0
      if (p.attack > 0) p.attack--
      const isPk = p.id >= 700001 && p.id < 800000
      const i = p.id >= 800000 ? this.crossing.steer(p) : isPk ? this.steerWild(p, humans) : p.id < 0 ? this.steerBot(p, humans[0]) : p.queue.shift()
      if (i) {
        p.ack = i[0]
        p.lastInput = i
        p.staleTicks = 0
      }
      if (p.stats.down) {
        if (!--p.stats.down) {
          if(p.instance===-1){this.crossing.spawn(p);continue}
          if (isPk) {
            const idx = p.id - 700001
            p.body = { ...start(), x: [-35, 28, -62, 55, 0][idx] || 0, z: [-165, -195, -230, -265, -295][idx] || -180 }
            p.body.y = ground(p.body.x, p.body.z); p.stats.skull = 999999
          } else {
            p.body = start()
            p.instance=0;p.focus=-1;p.c.send('warp',p.body)
          }
          p.stats.hp = bonuses(p.stats).life
        }
      } else {
        if (i) {
          move(p.body, i, this.world)
          // Drain extra burst input smoothly if network packets clumped.
          if (p.queue.length > 4) {
            const extra = p.queue.shift()!
            p.ack = extra[0]
            p.lastInput = extra
            move(p.body, extra, this.world)
          }
        } else if (p.id > 0 && p.lastInput && p.staleTicks < 3 && p.body.run) {
          // Carry movement forward briefly across 1-2 ticks of network jitter instead of slamming brakes.
          p.staleTicks++
          const carry: Input = [p.ack, p.lastInput[1], p.lastInput[2], p.lastInput[3], false, p.lastInput[5], false, p.lastInput[7]]
          move(p.body, carry, this.world)
        } else if ((p.body.root || p.body.stun || p.body.frozen || p.body.slow || p.body.kx || p.body.kz || p.body.dash || p.body.cast || p.body.rush || p.body.vy || p.body.cool || p.body.stamina < 100 || p.body.run))
          move(p.body, [0, 0, 0, p.body.yaw, false, false, false, false], this.world)
        if (p.actions.length) {
          for (const act of p.actions.splice(0, 2)) this.use(p, act)
        } else if (p.action) this.use(p, p.action)
        if (--p.regen <= 0 && this.ticks % HZ === 0) p.stats.hp = Math.min(bonuses(p.stats).life, p.stats.hp + 4)
      }
      p.action = null
    }
    for (let j = 0; j < this.bosses.length; j++) this.monster(j, all)
    // Send full 30 Hz snapshots for normal sessions; scale to 15/10 Hz in huge 50-100 player raids.
    const cadence = humans.length > 40 ? 3 : humans.length > 15 ? 2 : 1
    if (this.ticks % cadence) return
    // Bounded to 99 other players. Keep all participants in a shared fight visible.
    const poses: Peer[] = all.map(({ id, body: b, attack, stats, throwAt }) => [
      id,
      Math.round(b.x * 100),
      Math.round(b.y * 100),
      Math.round(b.z * 100),
      Math.round(b.yaw * 100),
      stats.down ? 5 : b.castAct ? 9 : b.dash ? 4 : b.glide ? 3 : attack ? 2 : b.run ? 1 : 0,
      stats.hp,
      throwAt >= 0 && attack ? throwAt * 32 + attack : 0,
 stats.gear.reduce((bits,item,i)=>bits|((item+1)<<(5*i)),0),b.riding,stats.side,
 stats.job | (b.form << 3) | (b.shield > 0 ? 32 : 0) | (b.divine > 0 ? 64 : 0),
 stats.skull || 0,
    ])
    const pets = this.adventure.activePets(all)
    for (const p of humans) {
      const peers = poses.filter(
        (v,index) =>
          all[index].instance===p.instance&&v[0] !== p.id && (p.instance===-1||Math.abs(v[1] - p.body.x * 100) < 9500 && Math.abs(v[3] - p.body.z * 100) < 9500),
      )
      p.c.send('s', {
        body: p.body,waiting:this.crossing.waiting.includes(p),match:p.instance===-1?this.crossing.state():undefined,drops:p.drops.filter(d=>d.instance===p.instance).map(d=>[d.id,d.item,d.x,d.z]),
        stats: p.stats,
        ack: p.ack,
        peers,
        bosses: this.bosses,
        shots: this.adventure.activeShots(p),
        pets,
        zones: this.adventure.activeZones(p),
        count: humans.length+this.bots.length,
        bots:this.bots.length,party:this.adventure.list(p),mobs:this.adventure.nearby(p),village:this.adventure.stores,cds:p.cds,
      })
    }
  }
}
const allowedOrigin = process.env.PUBLIC_ORIGIN
const transport = new WebSocketTransport({
  maxPayload: 8192,
  beforeUpgrade(request) {
    const origin = request.headers.get('origin')
    if (origin && allowedOrigin && origin !== allowedOrigin)
      return new Response('Origin denied', { status: 403 })
  },
})
const game = new Server({
  transport,
  greet: false,
  express(app) {
    app.disable('x-powered-by')
    app.use(express.static('dist', { index: 'index.html' }))
    app.get('/config', (_req, res) => res.json({ locked: !!sessionKey }))
  },
})
game.define('vale', Vale)
const port = Number(process.env.PORT || 2567)
const host = process.env.HOST || '127.0.0.1'
if (!['localhost', '127.0.0.1', '::1'].includes(host) && (!sessionKey || !allowedOrigin))
  throw Error('Set HOST_KEY and PUBLIC_ORIGIN before using a network interface.')
await game.listen(port, host)
console.log('Bellwake ready at http://' + host + ':' + port)
