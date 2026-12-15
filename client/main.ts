import './style.css'
import './hall.css'
import {crossing} from './arena'
import {inWilderness} from '../shared/arena'
import {enter} from './entry'
import {targets} from './focus'
import {classes,points,spellbook,druidCatSpells,druidBearSpells,type Board} from '../shared/guild'
import {initHall} from './hall'
import {lighting} from './lighting'
import './adventure.css'
import './realm.css'
import {village} from './village'
import {cavesAndWilds} from './wild'
import {novice,bonuses,region,colors,items,plots,houses,caves} from '../shared/adventure'
import {track,route,panels,adventureHud} from './journal'
import * as T from 'three'
import { Client, type Room } from '@colyseus/sdk'
import {
  createIcons,
  ScrollText, Flame,Snowflake,Backpack,FlaskRound,House,Feather,
  Users,
  Plus,
  Swords,
  Coins,
  Box,
  Sword,
  Disc,
  Wind,
  Bird,
  Volume2,
  VolumeX,
  Settings,
  X,
} from 'lucide'
import {
  ready,
  collision,
  move,
  start,
  DT,
  dist,
  sites,
  ground,
  clamp,
  chests,
  zone,
  fresh,
  type Input,
  type Snap,
  type Body,
  type Action,
} from '../shared/vale'
import { land, piece, glow, flat, cube, v } from './land'
import { titan } from './titans'
import { hero, crowd } from './actors'
import { drawMap, compass } from './atlas'
import './armory.css'
import {needsEnemy} from '../shared/guild'
import {speak,toggleMusic,musicOn,score,skillSound,sample} from './audio'
import { toggle, tone, muted, wake } from './audio'
const $ = (s: string) => document.getElementById(s)!
const input = (s: string) => $(s) as HTMLInputElement
const canvas = (s: string) => $(s) as HTMLCanvasElement
const sheet = $('sheet') as HTMLDialogElement
const icons = () =>
  createIcons({
    icons: {
      ScrollText,Flame,Snowflake,Backpack,FlaskRound,House,Feather,
      Users,
      Plus,
      Swords,
      Coins,
      Treasure: Box,
      Sword,
      Disc,
      Wind,
      Bird,
      Volume2,
      VolumeX,
      Settings,
      X,
    },
  })
let previewTurn=0,previewTarget=0
$('rotateHero').onclick=()=>{previewTarget+=Math.PI*.5}
$('music').onclick=()=>{toggleMusic();soundIcon()}
function soundIcon() {
  $('music').setAttribute('aria-pressed',String(musicOn))
  $('audio').innerHTML = muted ? '<i data-lucide="volume-x"></i>' : '<i data-lucide="volume-2"></i>'
  icons()
}
soundIcon()
const surface = canvas('world')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(56, 1, 0.07, 700)
const renderer = new T.WebGLRenderer({
  canvas: surface,
  antialias: true,
  powerPreference: 'high-performance',
})
const drawScene=lighting(renderer,camera)
renderer.shadowMap.type = T.PCFShadowMap
let high = localStorage.bellwakeQuality !== '0'
function resize() {
  renderer.setPixelRatio(high ? Math.min(1.55, devicePixelRatio) : 0.78)
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.shadowMap.enabled = high
}
window.onresize = resize
resize()
input('quality').value = high ? '1' : '0'
$('quality').onchange = () => {
  localStorage.bellwakeQuality = input('quality').value
  high = input('quality').value === '1'
  resize()
}
const api = new Client(location.origin.replace(/^http/, 'ws'))
const config = fetch('/config').then((r) => r.json())
await ready
const physics = collision(),
  drawLand = await land(scene),
  monsters = sites.map((_, i) => titan(scene, i)),
  drawOthers = crowd(scene),drawTown=village(scene),drawWild=cavesAndWilds(scene)
const battlefield=crossing(scene)
let user='Rowan',skin=0,side=0,job=1,entry=true,creating=false
let avatar = hero(skin)
scene.add(avatar.pivot)
const roster = new Map<number, [string, number]>()
let room: Room<any, any> | undefined,
  connected = false,
  password = '',
  busy = false,
  seq = 0,
  pending: Input[] = [],
  owner = false
let body = start(),
  prevBody = start(),
  recon = { x: 0, y: 0, z: 0 },
  contextLost = false,
  lastHudMap = 0,
  snap: Snap = {
    body: start(),
    ack: 0,
    bosses: sites.map((_, i) => fresh(i)),
    shots: [],
    pets: [],
    zones: [],
    count: 1,
    bots: 0,
    peers: [],
    party:[],drops:[],mobs:[],cds:[0,0,0,0,0,0],village:{grain:0,core:0,ore:0,repute:0,fields:plots.map(()=>0)},
    stats: { ...novice(),hp: 100, gold: 0, mask: 0, kills: 0, down: 0, skull: 0 },
  }
let yaw = 0,
  tilt = 0.135,
  zoom = 7.15,
  lock = false,
  clock = 0,
  toastUntil = 0,
  shake = 0,
  casting = 0,
  hidden = false,
  raidCam = 0
let lastB = [0, 0],
  hurtUntil = 0,
  frame = 0
const keys = new Set<string>(),
  pressed = new Set<string>()
let mouseBoth=false
let dragging = false,
  right = false,
  drag = 0
function clear() {
  autoRun=mouseBoth=orbit=autoStrike=false;queue=''
  keys.clear()
  pressed.clear()
  dragging = false
  right = false
}
function toast(message: string, t = 2.1) {
  $('toast').textContent = message
  toastUntil = clock + t
}
function tab(id: string) {
  if (id === 'invite' && !room) id = 'join'
  for (const n of document.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
    n.hidden = n.dataset.tab === 'invite' && !room
    const sel = n.dataset.tab === id
    n.classList.toggle('selected', sel)
    $(n.dataset.tab!).hidden = !sel
  }
  $('notice').textContent = ''
  input('sharePass').value = password
  input('sharePass').type = 'password'
  $('reveal').textContent = 'Show password'
  input('code').value = room?.roomId || ''
}
function show(id: string) {
  const floating=['bag','quest','hall'].includes(id)
  if(!floating)clear()
  if(sheet.open&&sheet.classList.contains('floating')!==floating)sheet.close()
  sheet.classList.toggle('floating',floating)
  for (const n of document.querySelectorAll<HTMLElement>('section')) n.hidden = n.id !== id
  $('notice').textContent = ''
  if (id === 'realm') tab(room ? 'invite' : 'join')
  if (id === 'character') {
    input('jobSelect').value=String(snap.stats.job)
    input('username').value = user
    choose(skin)
  }
  if(id==='hall'){hall.open();hall.render(snap)}
  panels(snap)
  if (!sheet.open)floating?sheet.show():sheet.showModal()
}
function close() {
  if (!entry) sheet.close()
}
sheet.oncancel = (e) => {
  if (entry) e.preventDefault()
}
surface.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  contextLost = true
  toast('Graphics paused · restoring…', 5)
})
surface.addEventListener('webglcontextrestored', () => {
  contextLost = false
  toast('Graphics restored', 2)
})
$('close').onclick = close
$('resume').onclick = close
$('rehearse').onclick = () => {
  if (!owner) return
  const on = !snap.bots
  room?.send('rehearse', on)
  close()
  toast(on ? '99 allies  ✦  Hit a titan to lead the raid' : 'Rehearsal ended  ✦  Encounters reset', 4)
}
$('help').onclick = () => show('guide')
$('mini').onclick = () => show('atlas')
$('party').onclick = () => show('realm')
$('profile').onclick = () => show('character')
$('audio').onclick = () => {
  toggle()
  soundIcon()
  tone(630)
}
$('reveal').onclick = () => {
  const show = input('sharePass').type === 'password'
  input('sharePass').type = show ? 'text' : 'password'
  $('reveal').textContent = show ? 'Hide password' : 'Show password'
}
$('copy').onclick = async () => {
  if (!room) return
  const link = location.origin + '/?realm=' + encodeURIComponent(room.roomId)
  try {
    await navigator.clipboard.writeText(link)
    $('notice').textContent = 'Link copied. Share the password separately.'
  } catch {
    $('notice').textContent = link
    input('code').select()
  }
}
for (const n of document.querySelectorAll<HTMLButtonElement>('[data-tab]'))
  n.onclick = () => tab(n.dataset.tab!)
let nextSkin = 0
const looks = [...document.querySelectorAll<HTMLButtonElement>('#looks button')]
function choose(i: number) {
  nextSkin = i
  looks.forEach((n, j) => n.classList.toggle('selected', j === i))
}
looks.forEach((n, i) => (n.onclick = () => choose(i)))
$('details').onsubmit = (e) => {
  e.preventDefault()
  const value = input('username').value.trim()
  if (!value) return
  user = localStorage.bellwakeUser = value
  skin = nextSkin
  localStorage.bellwakeSkin = String(skin)
  avatar.pivot.removeFromParent()
  avatar = hero(skin,true,side)
  avatar.setClass(Number(input('jobSelect').value))
  scene.add(avatar.pivot)
  room?.send('look', { name: user, skin })
  const job=Number(input('jobSelect').value)
  if(job!==snap.stats.job)command('class',job)
  close()
}
const returning = piece(scene, new T.TorusGeometry(0.43, 0.068, 7, 28), glow(0xffdb64), 0, 0, 0)
const trail = piece(scene, new T.TorusGeometry(0.38, 0.018, 6, 26), glow(0xffffeb), 0, 0, 0)
const arc = piece(scene, new T.TorusGeometry(1.44, 0.062, 5, 30, 2.6), glow(0xffebb0), 0, 0, 0)
const from = v(),
  to = v(),
  sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.09), glow(0xffe686), 52),
  matrix = new T.Matrix4()
scene.add(sparks)
sparks.frustumCulled = false
let fly = -1,
  swing = -1,
  impact = -1,
  launch = false,
  impactAt = v()
let spell='',pickupUntil=0
const orb=piece(scene,new T.IcosahedronGeometry(.42,1),glow(0xff8931),0,0,0)
const streak=new T.InstancedMesh(new T.IcosahedronGeometry(.24),glow(0xffbe60),15)
scene.add(streak);streak.frustumCulled=false
// Pooled server-tracked projectiles, ground magic zones, and Hunter pets
const shotGeo = new T.IcosahedronGeometry(.34, 1)
const shotPool = Array.from({ length: 32 }, () => {
  const m = new T.Mesh(shotGeo, new T.MeshBasicMaterial({ color: 0xffffff }))
  m.visible = false; scene.add(m); return m
})
const shotTrail = new T.InstancedMesh(new T.OctahedronGeometry(.14), new T.MeshBasicMaterial({ color: 0xffffff }), 160)
shotTrail.frustumCulled = false; scene.add(shotTrail)
const zoneRingGeo = new T.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2)
const zonePool = Array.from({ length: 10 }, () => {
  const m = new T.Mesh(zoneRingGeo, new T.MeshBasicMaterial({ color: 0xffdf6b, transparent: true, opacity: .45, side: T.DoubleSide }))
  m.visible = false; scene.add(m); return m
})
const fxRings: { mesh: T.Mesh; age: number; max: number; r: number }[] = []
function spawnRing(x: number, y: number, z: number, r: number, color: number, dur = .55) {
  const m = new T.Mesh(zoneRingGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .85, side: T.DoubleSide }))
  m.position.set(x, y + .25, z); m.scale.setScalar(.5); scene.add(m)
  fxRings.push({ mesh: m, age: 0, max: dur, r })
}
const petGeo = new T.DodecahedronGeometry(.55)
const petMeshes = new Map<number, { group: T.Group; body: T.Mesh; head: T.Mesh }>()
function drawServerFx(dt: number) {
  // Render live flying projectiles + glowing trails
  let tIdx = 0
  const shots = snap.shots || []
  const cTmp = new T.Color()
  for (let i = 0; i < shotPool.length; i++) {
    const mesh = shotPool[i]
    const s = shots[i]
    if (!s) { mesh.visible = false; continue }
    const [, kind, x, y, z, tx, ty, tz, col] = s
    mesh.visible = true
    mesh.position.set(x, y, z)
    mesh.rotation.y += dt * 14; mesh.rotation.x += dt * 9
    mesh.scale.setScalar(kind === 3 ? 1.55 : kind === 5 ? 1.25 : .95)
    ;(mesh.material as T.MeshBasicMaterial).color.setHex(col || 0xffe686)
    const dx = tx - x, dy = ty - y, dz = tz - z, d = Math.max(.1, Math.hypot(dx, dy, dz))
    cTmp.setHex(col || 0xffe686)
    for (let k = 1; k <= 4 && tIdx < 160; k++) {
      const sc = Math.max(.2, 1 - k * .2) * (kind === 3 ? 1.5 : 1)
      matrix.makeScale(sc, sc, sc).setPosition(x - dx / d * k * .55, y - dy / d * k * .55, z - dz / d * k * .55)
      shotTrail.setMatrixAt(tIdx, matrix)
      shotTrail.setColorAt(tIdx++, cTmp)
    }
  }
  shotTrail.count = tIdx
  shotTrail.instanceMatrix.needsUpdate = true
  if (shotTrail.instanceColor) shotTrail.instanceColor.needsUpdate = true
  // Ground zones (Paladin Consecration etc.)
  const zones = snap.zones || []
  for (let i = 0; i < zonePool.length; i++) {
    const m = zonePool[i], z = zones[i]
    if (!z) { m.visible = false; continue }
    m.visible = true
    m.position.set(z[1], ground(z[1], z[2]) + .22, z[2])
    m.scale.setScalar(z[3])
    ;(m.material as T.MeshBasicMaterial).color.setHex(z[4])
    m.rotation.z = clock * 1.4
  }
  // Hunter Pets
  const seenPets = new Set<number>()
  for (const [id, , kind, x, z, pyaw] of snap.pets || []) {
    seenPets.add(id)
    let pm = petMeshes.get(id)
    if (!pm) {
      const g = new T.Group()
      const pal = [0x8b6e56, 0x4cc99b, 0x5d447a, 0x738494][kind] || 0x8b6e56
      const b = piece(g, petGeo, flat(pal), 0, .55, 0, .9, .75, 1.35)
      const h = piece(g, petGeo, flat(pal), 0, .82, .72, .52, .48, .55)
      piece(h, cube, glow(0xffe178), .16, .08, .22, .08, .06, .08)
      piece(h, cube, glow(0xffe178), -.16, .08, .22, .08, .06, .08)
      scene.add(g); pm = { group: g, body: b, head: h }; petMeshes.set(id, pm)
    }
    const targetPos = v(x, ground(x, z), z)
    pm.group.position.lerp(targetPos, 1 - Math.exp(-dt * 16))
    pm.group.rotation.y = pyaw
    pm.body.position.y = .55 + Math.abs(Math.sin(clock * 8 + id)) * .08
  }
  for (const [id, pm] of petMeshes) {
    if (!seenPets.has(id)) { pm.group.removeFromParent(); petMeshes.delete(id) }
  }
  // Expanding AoE rings
  for (let i = fxRings.length - 1; i >= 0; i--) {
    const f = fxRings[i]; f.age += dt
    const u = Math.min(1, f.age / f.max)
    f.mesh.scale.setScalar(.6 + u * f.r)
    ;(f.mesh.material as T.MeshBasicMaterial).opacity = (1 - u) * .8
    if (f.age >= f.max) { f.mesh.removeFromParent(); (f.mesh.material as T.Material).dispose(); fxRings.splice(i, 1) }
  }
}
function effect(id: number, amount: number, a: Action,monster?:number[]) {
  if (a !== 'strike') {
    spell=a==='throw'?'':a
    const ice=a==='frost'
    const hue=classes[snap.stats.job].color[ice?1:0]
    ;(orb.material as T.MeshBasicMaterial).color.set(hue)
    ;(streak.material as T.MeshBasicMaterial).color.set(hue)
    if(spell)tone(ice?1700:480,.55,.24,ice?760:66,0,'triangle')
    fly = 0
    from.copy(avatar.pivot.position)
    from.y += 1.2
    if (id >= 0) {
      const b = sites[id]
      to.set(b.x, ground(b.x, b.z) + (id ? 7.6 : 9.8), b.z + 2)
    } else if(monster)to.set(monster[0],ground(monster[0],monster[1])+1.4,monster[1])
    else to.copy(from).add(v(Math.sin(body.yaw) * 16, 0.15, -Math.cos(body.yaw) * 16))
    launch = amount > 0
    tone(280, 0.3, 0.17, 1024, 0, 'triangle')
  } else {
    swing = 0
    tone(260, 0.18, 0.25, 43, 0, 'triangle')
    if (amount) {
      impact = 0
      impactAt.copy(avatar.pivot.position).add(v(Math.sin(body.yaw) * 1.8, 1.2, -Math.cos(body.yaw) * 1.8))
      tone(110, 0.24, 0.33, 34)
    }
  }
}
function drawFx(dt: number) {
  returning.visible = trail.visible = fly >= 0&&!spell
  streak.visible=orb.visible=fly>=0&&!!spell&&fly<.51
  arc.visible = swing >= 0
  if (fly >= 0) {
    fly += dt * 1.48
    const d = Math.sin(Math.PI * Math.min(1, fly))
    returning.position.lerpVectors(from, to, d)
    returning.position.y += Math.sin(d * Math.PI) * 2
    returning.position.x += Math.sin(fly * 6.28) * 1.21
    orb.position.copy(returning.position)
    if(spell){
     for(let n=0;n<15;n++){
      const k=Math.max(0,d-n*.013),s=1.4-n*.078
      matrix.makeScale(s,s,s).setPosition(from.clone().lerp(to,k).add(v(Math.sin(fly*6.28)*1.21,Math.sin(k*Math.PI)*2,0)))
      streak.setMatrixAt(n,matrix)
     }
     streak.instanceMatrix.needsUpdate=true
    }
    returning.rotation.set(1.2, fly * 22, fly * 4.2)
    trail.position.copy(returning.position).add(v(0, 0.16, 0))
    trail.rotation.copy(returning.rotation)
    if (fly > 0.45 && launch) {
      impact = 0
      impactAt.copy(to)
      launch = false
      tone(780, 0.34, 0.18, 300)
      tone(140, 0.29, 0.26, 50)
    }
    if (fly >= 1) fly = -1
  }
  if (swing >= 0) {
    swing += dt * 4
    arc.position.copy(avatar.pivot.position).add(v(0, 1, 0))
    arc.rotation.order = 'YXZ'
    arc.rotation.set(-1.45, -body.yaw, swing * 2.9 - 1.25)
    if (swing > 1) swing = -1
  }
  sparks.visible = impact >= 0
  if (impact >= 0) {
    impact += dt * 2
    for (let i = 0; i < 52; i++) {
      const u = i * 2.4,
        r = impact * ((i % 7) + 1)
      matrix
        .makeScale(1.2 - impact, 1.2 - impact, 1.2 - impact)
        .setPosition(
          impactAt.x + r * Math.sin(u),
          impactAt.y + Math.cos(i) * r - impact * impact,
          impactAt.z + r * Math.cos(u),
        )
      sparks.setMatrixAt(i, matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
    if (impact > 1) impact = -1
  }
}
async function connect(code: string, pw: string, hostKey = '') {
  if (busy) return
  busy = true
  $('notice').textContent = 'Connecting…'
  try {
    const o = { name: user, skin, password: pw, hostKey,side,job }
    const next = code ? await api.joinById(code, o) : await api.create('vale', o)
    const old = room
    track(-1);target.select(-1);heading=yaw=0
    room = next
    password = pw
    connected = true
    if (old) void old.leave()
    roster.clear()
    seq = 0
    pending = []
    body = start()
    prevBody = { ...body }
    recon = { x: 0, y: 0, z: 0 }
    snap.peers = []
    snap.stats.mask = 0
    snap.stats.down = 0
    avatar.pivot.position.set(body.x, body.y, body.z)
    yaw = 0
    lock = false
    const who = ([id, n, s]: [number, string, number]) => roster.set(id, [n, s])
    next.onMessage('welcome', (v) => {
      owner = v.id === 1
      v.roster.forEach(who)
    })
    next.onMessage('who', who)
    next.onMessage('gone', (id) => roster.delete(id))
    next.onMessage('s', (s: Snap) => {
      if (room !== next) return
      if(s.body.riding!==snap.body.riding)void sample('battle-sword-unsheathe2',.42,s.body.riding?.75:1.2)
      snap = s
      const oldX = body.x + recon.x, oldY = body.y + recon.y, oldZ = body.z + recon.z
      pending = pending.filter((i) => i[0] > s.ack)
      body = { ...s.body }
      if (!s.stats.down) for (const i of pending) move(body, i, physics)
      const errX = oldX - body.x, errY = oldY - body.y, errZ = oldZ - body.z
      if (Math.hypot(errX, errZ) < 4) {
        recon.x = errX; recon.y = errY; recon.z = errZ
      } else {
        recon.x = recon.y = recon.z = 0
      }
      prevBody = { ...body }
      s.bosses.forEach((b, i) => {
        if (b.active && b.clock < 0 && lastB[i] > 0 && dist(body, sites[i]) < 43) {
          shake = 0.21
          tone(139, 0.75, 0.55, 28, 0, 'triangle')
        }
        lastB[i] = b.clock
      })
    })
    next.onMessage('board',d=>hall.receive(d))
    next.onMessage('interrupt',()=>{casting=0;queue='';avatar.event('Spell',0)})
    next.onMessage('rush',b=>{skillSound(1,'charge');avatar.event('Sword_Dash',.46);body={...b};heading=yaw=b.yaw;autoStrike=true;shake=.1;tone(120,.55,.3,730)})
    next.onMessage('summon',id=>{avatar.event('Spell',1.5);tone(310,1.45,.2,720)})
    next.onMessage('heal',n=>{if(n>0)floatText('+'+n*50,'#80f9b5')})
    next.onMessage('aura',job=>{auraTime=clock+.82;aura.material.color.set(classes[job]?.color[1]||'#ffdf71');tone(498,.55,.22,842)})
    next.onMessage('cast',([name,ticks,col])=>{
      const sec=ticks/30
      casting=sec
      $('casting').style.setProperty('--castCol',col||'#d68f2d')
      const a=activeSpells().find(s=>s.name===name)?.action||'fire'
      avatar.event(a==='execute'?'Sword_Slam':a==='whirlwind'?'Spin_Whirlwind_Loop':snap.stats.job===3?'Throw':'Spell',sec)
      skillSound(snap.stats.job,a)
    })
    next.onMessage('fx',([kind,x,y,z])=>{
      if(kind==='nova')spawnRing(x,y,z,10,0x88eeff,.6)
      else if(kind==='blink')spawnRing(x,y,z,3.5,0xa6d4ff,.45)
      else if(kind==='whirlwind')spawnRing(x,y,z,6.8,0xffa344,.45)
      else if(kind==='consecrate')spawnRing(x,y,z,9,0xffdf6b,.6)
      else if(kind==='disengage')spawnRing(x,y,z,4,0x7cff9c,.45)
    })
    next.onMessage('combat',([txt,col])=>{floatText(txt,col,true)})
    next.onMessage('hit', ([id, d, a,point,flag]) => {
      effect(id, d, a,point)
      if(d){
        const crit=flag===1,burn=flag===2
        floatText((crit?'CRIT ':'')+d*50+(crit?'!':''),crit?'#ffd147':burn?'#ff6e42':'#ffe1a0',crit)
        if(crit)shake=Math.max(shake,.08)
      }
    })
    next.onMessage('note',text=>{if(sheet.open)$('notice').textContent=text;else toast(text,2.5)})
    next.onMessage('panel',name=>show(name))
    next.onMessage('ask',ask=>{
      $('partyAsk').hidden=!ask
      if(!ask)return
      $('question').textContent=ask[0]+(ask[1]?' wants to join.':' invited you to a party.')
      $('accept').onclick=()=>{next.send('social',['yes',ask[2]]);$('partyAsk').hidden=true}
      $('reject').onclick=()=>{next.send('social',['no',ask[2]]);$('partyAsk').hidden=true}
    })
    next.onMessage('reward',r=>{
      const box=$('pickup')
      const label=document.createElement('small')
      label.textContent='+'+r.share+' gold'+(r.split>1?' · split '+r.split+' ways':'')+'   +'+r.xp+' XP'
      box.textContent=r.detail||r.source
      box.style.color=colors[items[r.id]?.tier??0];box.append(label);pickupUntil=clock+3.5
      tone(588,.53,.18,880)
    })
    next.onMessage('warp',b=>{
     body={...b};prevBody={...b};recon={x:0,y:0,z:0};pending=[];lock=false;target.select(-1);heading=yaw=b.yaw;clear();casting=0;fly=-1
     tone(310,.54,.15,957)
    })
    next.onMessage('hurt', () => {
      hurtUntil = clock + 0.33
      shake = 0.26
      tone(150, 0.38, 0.45, 40, 0, 'sawtooth')
    })
    next.onMessage('loot', ([id, gold]) => {
      const boss = id ===7||id===8
      if (boss) lock = false
      toast(
        boss ? sites[id - 7].title + ' defeated  ✦  +' + gold + ' gold' : 'Chest opened  ✦  Health restored',
        3.5,
      )
      avatar.event(boss ? 'Cheer' : 'Interact', boss ? 1.5 : 0.6)
      ;[392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.87, 0.25, f, i * 0.095))
    })
    next.onDrop(() => {
      if (next === room) {
        connected = false
        clear()
        toast('Reconnecting…', 25)
      }
    })
    next.onReconnect(() => {
      if (next === room) {
        connected = true
        pending = []
        toast('Reconnected')
      }
    })
    next.onLeave(() => {
      if (next === room) {
        connected = false
        room = undefined
        input('joinCode').value = next.roomId
        show('realm')
        $('close').hidden = true
        $('notice').textContent = 'Disconnected. Rejoin or host another realm.'
      }
    })
    $('close').hidden = false
    input('hostKey').value = ''
    input('hostPass').value = ''
    input('joinPass').value = ''
    history.replaceState({}, '', '/')
    sheet.close()
    clear()
  } catch (e) {
    if (!sheet.open) show('realm')
    $('notice').textContent = 'Could not enter. Check the realm code, password and available seats.'
    console.warn(e)
  } finally {
    busy = false
  }
}
$('host').onsubmit = (e) => {
  e.preventDefault()
  void connect('', input('hostPass').value, input('hostKey').value)
}
$('join').onsubmit = (e) => {
  e.preventDefault()
  let code = input('joinCode').value.trim()
  if (code.includes('?')) code = new URLSearchParams(code.split('?')[1]).get('realm') || ''
  if (!/^[\w-]{5,64}$/.test(code)) {
    $('notice').textContent = 'Enter a realm code or invite link.'
    return
  }
  void connect(code, input('joinPass').value)
}
function activeSpells(){
 const j=snap.stats.job
 if(j===2)return body.form===1?druidCatSpells:body.form===2?druidBearSpells:spellbook[2]
 return spellbook[j]||spellbook[0]
}
function rejectSkill(reason:Parameters<typeof speak>[0],message:string){
  speak(reason,skin);toast(message,1.4)
}
function checkSkill(which:string){
 const {job,mana,rage}=snap.stats,sp=activeSpells().find(s=>s.action===which)
 if(needsEnemy(job,body.form,which)){
   const enemy=target.current(snap)
   if(!enemy){rejectSkill('target','Select an enemy · Click or Tab');return false}
   const distance=dist(body,enemy),max=sp?.range??bonuses(snap.stats,body.form).meleeRange
   if(distance>max+(enemy.id<2&&which!=='charge'?enemy.r:0)||which==='charge'&&distance<6){
    rejectSkill('range',which==='charge'?'Charge requires 6–'+max+' m':'Out of range · '+max+' m');return false
   }
 }
 if(sp?.costType==='mana'&&mana<sp.cost){rejectSkill('mana','Not enough mana');return false}
 if(sp?.costType==='rage'&&rage<sp.cost){rejectSkill('rage','Need '+sp.cost+' rage');return false}
 if(sp?.cast&&!sp.moveCast&&(body.run||body.vy)){rejectSkill('move','Stand still to cast '+sp.name);return false}
 return true
}
function act(which: Action) {
  if(!connected||snap.stats.down||body.dash||body.stun>0)return
  if(which!=='open'&&(casting>0||body.cast>0||body.rush)){
    if(casting<.38||body.cast<12||autoStrike||body.rush){queue=which;queueUntil=clock+.85}
    return
  }
  const sp=activeSpells().find(s=>s.action===which)
  const slot=activeSpells().findIndex(s=>s.action===which)
  if(slot>=0&&snap.cds[slot]>0)return rejectSkill('busy',sp!.name+' · '+(snap.cds[slot]/30).toFixed(1)+'s')
  if(which!=='open'&&!checkSkill(which))return
  if(sp&&sp.cast>0){
    // Server starts authoritative cast bar on 'a'
    room?.send('a',which)
    return
  }
  if (which !== 'open') {
    const melee=which==='strike'||(snap.stats.job===1&&which==='fire')||which==='whirlwind'||which==='execute'||(snap.stats.job===2&&body.form>0)||(snap.stats.job===4&&which==='fire')
    casting = which==='throw'?.55:melee?.42:.35
    skillSound(snap.stats.job,which)
    avatar.event(which==='fire'&&snap.stats.job===1?'Sword_Lunge':which==='frost'&&snap.stats.job===1?'Shield_Block':melee?'1H_Melee_Attack_Slice_Horizontal':which==='throw'||snap.stats.job===3?'Throw':'Spell', casting)
  }
  room?.send('a', which)
}
function slotAct(index:number){
 const sp=activeSpells()[index]
 if(!sp)return
 if(index===3)repeatAt=clock+.46
 if(sp.action==='charge')charge()
 else act(sp.action as Action)
}
const buttons = [...document.querySelectorAll<HTMLButtonElement>('#hotbar button')]
buttons.forEach((b) => {
  b.onclick = () => {
    const actName = b.dataset.act
    const slotIdx = b.dataset.slot
    if (actName === 'strike') act('strike')
    else if (actName === 'fire') slotAct(0)
    else if (actName === 'frost') slotAct(1)
    else if (slotIdx === '2') slotAct(2)
    else if (actName === 'throw') slotAct(3)
    else if (slotIdx === '4') slotAct(4)
    else if (slotIdx === '5') slotAct(5)
    else if (actName === 'dodge') pressed.add('ShiftLeft')
    else if (actName === 'jump') pressed.add('Space')
    b.blur()
  }
})
const command=(op:string,id=0)=>room?.send('do',[op,id])
const hall=initHall(data=>room?.send('hall',data),command,close)
sheet.onclose=()=>room?.send('hall',['close'])
$('hallButton').onclick=()=>show('hall')
function charge(){
 if(snap.stats.job!==1&&!(snap.stats.job===2&&body.form===2))return
 if(!checkSkill('charge'))return
 if(snap.cds[body.form===2?3:2])return rejectSkill('busy','Charge is cooling down')
 command('charge')
}
$('rush').onclick=()=>slotAct(2)
$('bagButton').onclick=()=>show('bag')
$('drink').onclick=()=>command('flask')
$('home').onclick=()=>command('home')
document.querySelector<HTMLElement>('.hunt')!.onclick=()=>show('quest')
$('people').onclick=e=>{if((e.target as HTMLElement).id==='leave')room?.send('social',['leave',0])}
sheet.addEventListener('click',e=>{
 const btn=(e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')
 if(!btn)return
 const op=btn.dataset.cmd!
 if(op==='quest'||op==='close')track(-1)
 if(op!=='close')command(op,Number(btn.dataset.id||0))
 if(op==='quest'||op==='close')close()
})
function peerMenu(id:number,x:number,y:number){
 if(id<1||!roster.has(id))return
 const menu=$('peerMenu');menu.hidden=false
 menu.style.left=Math.min(innerWidth-217,x)+'px';menu.style.top=Math.min(innerHeight-151,y)+'px'
 $('peerName').textContent=roster.get(id)![0]
 $('requestGroup').onclick=()=>{room?.send('social',['invite',id]);menu.hidden=true}
 $('dismiss').onclick=()=>menu.hidden=true
}
$('overlay').addEventListener('contextmenu',e=>{
 const id=Number((e.target as HTMLElement).dataset.id)
 if(id){e.preventDefault();peerMenu(id,e.clientX,e.clientY)}
})
window.addEventListener('pointerdown', wake, { once: true })
window.addEventListener('keydown', wake, { once: true })
function battle(bots=false){
 if(!connected||sheet.open)return
 if(snap.bots){toast('End the raid rehearsal first');return}
 room?.send('battle',bots?'bots':true)
}
$('battleKey').onclick=()=>battle(true)
$('battleKey').title='Click or Shift+Enter for a 5v5 bot brawl. Enter for a standard match.'
window.addEventListener('keydown', (e) => {
  if(entry)return
  if (sheet.open) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (
      (e.code === 'KeyK' || e.code === 'KeyP' || e.code === 'KeyN') && !$('hall').hidden ||
      e.code === 'KeyM' && !$('atlas').hidden ||
      (e.code === 'KeyB' || e.code === 'KeyI' || e.code === 'KeyC') && !$('bag').hidden ||
      (e.code === 'KeyJ' || e.code === 'KeyL') && !$('quest').hidden ||
      e.code === 'KeyO' && !$('realm').hidden
    ) {close();return}
    if(!sheet.classList.contains('floating'))return
    if(e.code==='Escape'){close();e.preventDefault();return}
  }
  if (e.repeat) return
  if (['Space', 'Tab', 'ShiftLeft', 'Escape'].includes(e.code)) e.preventDefault()
  keys.add(e.code)
  pressed.add(e.code)
  if(e.code==='Enter')battle(e.shiftKey)
  if(e.code==='KeyH'){hidden=!hidden;$('overlay').hidden=hidden}
  if(e.code==='KeyB'||e.code==='KeyI')show('bag')
  if(e.code==='KeyL')show('quest')
  if(e.code==='KeyO')show('realm')
  if(e.code==='KeyP'||e.code==='KeyN'){hall.training();show('hall')}
  if(e.code==='KeyJ')show('quest')
  if(e.code==='KeyG'){const goal=route(snap);turn(goal.x,goal.z)}
  if(e.code==='KeyK')show('hall')
  if(e.code==='KeyC')show('bag')
  if(e.code==='KeyV'||e.code==='KeyU')command('mount',e.code==='KeyU'?2:1)
  if(e.code==='NumLock'||e.code==='KeyY')autoRun=!autoRun
  if(e.code==='KeyW'||e.code==='KeyS')autoRun=false
  if(e.code==='KeyF')command('flask')
  if(e.code==='KeyT')command('home')
  if(e.code==='Digit1')slotAct(0)
  if(e.code==='Digit2')slotAct(1)
  if(e.code==='Digit3')slotAct(2)
  if(e.code==='Digit4')slotAct(3)
  if(e.code==='Digit5')slotAct(4)
  if(e.code==='Digit6')slotAct(5)
  if (e.code === 'KeyM') show('atlas')
  if(e.code==='Escape'){
    if(target.current(snap)){target.select(-1);lock=autoStrike=false}
    else show('guide')
  }
  if (e.code === 'KeyZ'&&e.altKey) {
    hidden = !hidden
    $('overlay').hidden = hidden
  }
  if (e.code === 'Tab') {
    const enemy=target.cycle(snap)
    if(enemy){turn(enemy.x,enemy.z);lock=true;autoStrike=false}
    else toast('No target within 65 m')
  }
  if(e.code==='KeyE'&&!$('prompt').hidden)act('open')
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', clear)
surface.oncontextmenu = (e) => e.preventDefault()
let repeatAt=0
let orbit=false,autoRun=false,autoStrike=false,heading=0,preferredZoom=zoom,queue='',queueUntil=0
const target=targets(scene,id=>room?.send('focus',id),roster)
function turn(x:number,z:number){lock=false;orbit=false;heading=yaw=Math.atan2(x-body.x,body.z-z)}
function approach(angle:number,goal:number,speed:number){
 return angle+Math.atan2(Math.sin(goal-angle),Math.cos(goal-angle))*speed
}
surface.onpointerdown = (e) => {
  if (e.button !== 0 && e.button !== 2) return
  $('peerMenu').hidden=true;surface.setPointerCapture(e.pointerId)
  dragging = true
  mouseBoth=e.buttons===3;right = !!(e.buttons&2)
  if(right)heading=yaw
  drag = e.buttons===3?100:0
}
surface.onpointermove = (e) => {
  if (!dragging) return
  mouseBoth=e.buttons===3;right=!!(e.buttons&2)
  drag += Math.abs(e.movementX) + Math.abs(e.movementY)
  if(e.buttons===3)drag=100
  if (drag > 3) {
    lock = false
    yaw += e.movementX * 0.0045
    if(right)heading=yaw
    orbit=!right
    tilt = clamp(tilt + e.movementY * 0.0038, -0.58, 1.19)
  }
}
surface.onpointerup = (e) => {
  if(dragging&&drag<5){
   let best=Infinity,pick=0
   if(right&&!snap.match&&!inWilderness(body))for(const [id,x,y,z] of snap.peers){
    if(id<=0||id>=700000||snap.rivals?.some(q=>q[0]===id))continue
    const point=v(x/100,y/100+1.3,z/100),depth=point.distanceTo(camera.position)
    point.project(camera)
    const radius=Math.max(13,innerHeight/depth)
    const d=Math.hypot(((point.x+1)*innerWidth*.5-e.clientX)*1.65,(1-point.y)*innerHeight*.5-e.clientY)
    if(point.z<1&&d<radius*1.4&&d<best){pick=id;best=d}
   }
   if(pick)peerMenu(pick,e.clientX,e.clientY)
   else {
    const hit=target.pick(snap,e.clientX,e.clientY,camera)
    if(hit.loot)command('loot',hit.loot)
    else if(hit.target){
      turn(hit.target.x,hit.target.z)
      autoStrike=right
      lock=true
    }else if(!right){target.select(-1);autoStrike=lock=false;queue=''}
   }
  }
  mouseBoth=false
  dragging = false
  right = false
  orbit=false
}
surface.onpointercancel = clear
surface.onwheel = (e) => {
  preferredZoom = clamp(preferredZoom + e.deltaY * 0.007, 3, 24)
}
const down = (k: string) => keys.has(k)
function tick() {
  if (!connected || snap.stats.down) return
  if (pending.length > 32) pending.splice(0, pending.length - 16)
  prevBody = { ...body }
  const tracking=target.current(snap)
  if(lock&&tracking&&!dragging)heading=yaw=Math.atan2(tracking.x-body.x,body.z-tracking.z)
  if(!tracking){lock=false;autoStrike=false}
  const both=right&&drag>80&&mouseBoth
  const f = +(down('KeyW')||both||autoRun) - +down('KeyS')
  const turnKeys=+down('KeyD')-+down('KeyA')
  const strafe=right||lock||down('AltLeft')
  const s = (strafe?turnKeys:0)+ +down('KeyX')- +down('KeyZ')+ +down('KeyE')- +down('KeyQ')
  if(right)heading=yaw
  const x = Math.sin(heading) * f + Math.cos(heading) * s,
    z = -Math.cos(heading) * f + Math.sin(heading) * s
  const direction = heading
  const i: Input = [
    ++seq,
    x,
    z,
    Math.atan2(Math.sin(direction), Math.cos(direction)),
    pressed.has('Space'),
    down('Space'),
    pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
    down('KeyR'),
  ]
  if (i[4] && body.vy === 0) tone(165, 0.22, 0.13, 359)
  if (i[6] && !body.cool) tone(279, 0.23, 0.25, 72)
  pressed.clear()
  pending.push(i)
  room!.send('i', i)
  move(body, i, physics)
  if(queue&&clock>queueUntil)queue=''
  if(queue&&casting<=0&&!body.cast&&!body.rush){const skill=queue as Action;queue='';act(skill)}
  else if(down('Digit4')&&tracking&&!snap.cds[3]&&!body.cast&&casting<=0&&clock>repeatAt){repeatAt=clock+.3;slotAct(3)}
  else if(autoStrike&&tracking&&dist(tracking,body)<(tracking.id<2?tracking.r+bonuses(snap.stats,body.form).meleeRange:bonuses(snap.stats,body.form).meleeRange+.4)&&casting<=0&&!body.cast&&!body.rush)act('strike')
}
const groundLoot=new T.InstancedMesh(new T.OctahedronGeometry(.28),glow(0xffdf78),30)
scene.add(groundLoot);groundLoot.frustumCulled=false
let auraTime=0
const aura=new T.Mesh(new T.RingGeometry(.88,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe572,transparent:true,side:T.DoubleSide}))
scene.add(aura)
let floatIdx=0
function floatText(msg:string,color:string,crit=false){
 const pool=$('floatPool')
 const el=document.createElement('div')
 el.className='fnum'+(crit?' crit':'')
 el.textContent=msg;el.style.color=color
 const ox=((floatIdx++%5)-2)*28
 el.style.left=(51+ox*0.07)+'%'
 pool.append(el)
 el.animate([{opacity:1,transform:'translateY(0) scale('+(crit?1.2:1)+')'},{opacity:0,transform:'translateY(-88px) scale(.92)'}],{duration:980,fill:'forwards'}).onfinish=()=>el.remove()
}
function hudSkills(){
 const s=snap.stats,job=classes[s.job]||classes[0],spells=activeSpells()
 const useRage=s.job===1||(s.job===2&&body.form===2)
 const labels=[$('spellOne'),$('spellTwo'),$('spellThree'),$('spellFour'),$('spellFive'),$('spellSix')]
 const cds=[$('fireCD'),$('frostCD'),$('chargeCD'),$('throwCD'),$('fiveCD'),$('sixCD')]
 $('rush').hidden=false
 spells.forEach((sp,i)=>{
  if(labels[i]){labels[i].textContent=sp.name;labels[i].parentElement!.title=sp.info}
  if(cds[i])cds[i].innerText=snap.cds[i]?String(Math.ceil(snap.cds[i]/30)):''
 })
 $('hallButton').innerHTML=job.name+(s.job===2&&body.form?(body.form===1?' (Cat)':' (Bear)'):'')+' · '+(points(s)>0?points(s)+' talent pts':'Hall')+' <kbd>K</kbd>'
 $('name').textContent=user
 const resource=useRage?s.rage:s.mana*50
 $('xp').textContent+=' · '+resource+(useRage?' rage':' mana')
 $('stamina').style.width=(useRage?resource:s.mana/Math.max(1,bonuses(s,body.form).maxMana)*100)+'%'
 $('stamina').style.background=useRage?'linear-gradient(#ff9776,#a92f17)':'linear-gradient(#7aaefa,#1752ba)'
 $('experience').firstElementChild!.setAttribute('style','width:'+(s.xp>=1900?100:s.xp%100)+'%')
 $('experience').title=s.xp+' experience'
 $('spellTwo').parentElement!.style.opacity='1'
 $('overlay').classList.toggle('battle',!!snap.match)
 $('battleKey').textContent=snap.match?'Leave match · Enter':snap.waiting?'Cancel queue · Enter':'⚔  5v5 Bot Brawl   ·   Shift + Enter'
 const cast=$('casting')
 const activeCast=body.cast>0
 cast.hidden=!activeCast&&!s.guard&&!body.shield&&!body.divine&&!body.riding&&!autoRun&&!!s.condition
 if(activeCast){
  const tot=body.castTotal||(body.summon?45:30)
  cast.style.setProperty('--life',(100-100*body.cast/tot)+'%')
  cast.textContent=(body.castAct?body.castAct:'Calling '+(body.summon===2?'Starstripe':'warhorse'))+' · '+(body.cast/30).toFixed(1)+'s'
 }else{
  cast.style.setProperty('--life','0%')
  cast.textContent=body.divine?'Divine Shield · '+Math.ceil(body.divine/30)+'s':body.shield?'Ice Barrier · '+Math.round(body.shield*50)+' absorb':s.guard?'Bulwark · '+Math.ceil(s.guard/30)+'s':!s.condition?'Broken gear · repair at Tomas':body.riding?'V / U · Dismount':'Y · Auto-run'
 }
}
function ui() {
  const st = snap.stats,
    bs = snap.bosses
  $('name').textContent = user
  const max=bonuses(st,body.form).life
  $('life').textContent = st.hp*50 + ' / '+max*50
  $('hp').style.width = st.hp/max*100 + '%'
  $('pickup').hidden=clock>pickupUntil
  if(sheet.open){panels(snap);hall.render(snap)}
  $('found').textContent = st.mask.toString(2).replaceAll('0', '').length + ' / ' + chests.length
  $('count').textContent = snap.bots ? '1 + 99 bots' : snap.count + ' / 100'
  $('gold').textContent = String(st.gold)
  $('rehearse').hidden = !owner || (!snap.bots && snap.count !== 1)
  $('rehearse').textContent = snap.bots ? 'End rehearsal and reset bosses' : 'Rehearse with 99 bots'
  $('copy').hidden = !!snap.bots
  document.querySelector('#invite p')!.textContent = snap.bots
    ? 'Bot rehearsal in progress. End rehearsal to let other players join.'
    : 'Share the link and password with your party. Up to 100 adventurers can fight together.'
  $('toast').style.opacity = toastUntil > clock ? '1' : '0'
  $('hurt').style.opacity = hurtUntil > clock ? '1' : '0'
  $('death').hidden = !st.down
  $('respawn').textContent = 'Returning in ' + Math.ceil(st.down / 30)
  const enemy = sites.findIndex((s, i) => bs[i].hp && dist(body, s) < 44)
  const quest = enemy >= 0 ? enemy : st.kills & 1 ? 1 : 0,
    b = bs[quest],
    site = sites[quest]
  $('boss').hidden = enemy < 0
  $('north').hidden = enemy >= 0
  $('subtitle').textContent = site.epithet + (b.phase === 2 ? ' · Phase II Enrage' : '')
  $('bossname').textContent = site.title
  $('remaining').textContent = (b.hp*50).toLocaleString() + ' / ' + (b.max*50).toLocaleString() + (b.stacks ? '  ·  Sunder ×' + b.stacks : '')
  $('bossbar').style.width = (100 * b.hp) / b.max + '%'
  const bc=$('bossCast')
  bc.hidden=enemy<0||!b.castName||b.clock<=0
  if(!bc.hidden){
   const pct=100-100*b.clock/Math.max(1,b.castMax||60)
   bc.style.setProperty('--life',pct+'%')
   bc.textContent=b.castName+' · '+(b.clock/30).toFixed(1)+'s'
  }
  const a = zone(b, quest)
  const cue = ['Ground slam  ·  Dodge', 'Marked ground  ·  Move', 'Shockwave  ·  Jump'][b.kind]
  $('danger').textContent =
    enemy >= 0 && b.active && b.clock > 0 && dist(a, body) < a.r
      ? cue + (b.clock < 14 ? ' now' : '  ·  ' + (b.clock / 30).toFixed(1))
      : ''
  buttons.forEach((el, i) =>
    el.classList.toggle(
      'active',
      [casting>0&&swing>=0,!!snap.cds[0],!!snap.cds[1],!!snap.cds[2],!!snap.cds[3],!!snap.cds[4],!!snap.cds[5],body.cool>0,body.glide][i],
    ),
  )
  adventureHud(snap,yaw,camera)
  target.draw(snap,body,autoStrike)
  hudSkills()
  if (clock - lastHudMap >= 0.065) {
    lastHudMap = clock
    drawMap(canvas('radar'), body, bs, st.mask, snap.peers,false,route(snap))
    if (sheet.open && !$('atlas').hidden) drawMap(canvas('map'), body, bs, st.mask,snap.peers,true,route(snap))
    if (enemy < 0) compass(canvas('compass'), yaw, body, bs)
  }
}
let prev = performance.now(),
  acc = 0
function render(now: number) {
  requestAnimationFrame(render)
  if (contextLost) return
  try {
  const dt = Math.max(0, Math.min((now - prev) / 1000, 0.12))
  prev = now
  clock += dt
  acc += dt
  casting -= dt
  if (!entry && connected && (!sheet.open||sheet.classList.contains('floating')) && !snap.stats.down) {
    const turnKeys = +down('KeyD') - +down('KeyA')
    const strafe = right || lock || down('AltLeft')
    if (!strafe && turnKeys) heading += turnKeys * 2.87 * dt
    const f = +(down('KeyW') || (right && drag > 80 && mouseBoth) || autoRun) - +down('KeyS')
    const s = (strafe ? turnKeys : 0) + +down('KeyX') - +down('KeyZ') + +down('KeyE') - +down('KeyQ')
    if (!orbit && !right && (f || s || turnKeys || lock)) yaw = approach(yaw, heading, 1 - Math.exp(-dt * 12))
  }
  while (acc >= DT) {
    tick()
    acc -= DT
  }
  const decay = Math.exp(-dt * 16)
  recon.x *= decay; recon.y *= decay; recon.z *= decay
  const alpha = clamp(acc / DT, 0, 1)
  const dest = v(
    prevBody.x + (body.x - prevBody.x) * alpha + recon.x,
    prevBody.y + (body.y - prevBody.y) * alpha + recon.y,
    prevBody.z + (body.z - prevBody.z) * alpha + recon.z,
  ),
    p = avatar.pivot.position
  p.copy(dest)
  const state = snap.stats.down ? 5 : body.dash ? 4 : body.glide ? 3 : body.run ? 1 : 0
  if(!entry){
   avatar.setClass(snap.stats.job,body.form,body.shield>0,body.divine>0)
   avatar.equip(snap.stats.gear)
   void score(snap.match||inWilderness(body)||snap.bosses.some(b=>b.active&&dist(b,body)<50)?'hope':'dungeon')
  }
  const visYaw = body.dash || body.rush ? body.yaw : heading
  const sideSpeed=body.vx*Math.cos(visYaw)+body.vz*Math.sin(visYaw)
  const forward=body.vx*Math.sin(visYaw)-body.vz*Math.cos(visYaw)
  const backwards=forward<-.4
  const lean=state===1?Math.atan2(sideSpeed,Math.abs(forward))*(backwards?.72:-.72):0
  avatar.step(dt,state,entry?Math.PI-previewTurn:visYaw,Math.abs(body.vy)>.5,body.riding,Math.hypot(body.vx,body.vz),lean,backwards)
  const near = sites.reduce((r, s, i) => (snap.bosses[i].hp ? Math.min(r, dist(body, s)) : r), 999)
  raidCam += (clamp((42 - near) / 30, 0, 1) - raidCam) * (1 - Math.exp(-dt * 3))
  const pitch = tilt - raidCam * 0.21
  zoom+=(preferredZoom-zoom)*(1-Math.exp(-dt*13))
  const shoulder = 0
  const aim = p.clone().add(v(shoulder, 2.32 + raidCam * 2.5+(body.riding?.95:0),0))
  const back = v(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  let radius=zoom+raidCam*9
  if(region(body)){
    radius=Math.min(radius,6)
    const cx=caves[region(body)-1].base
    for(let i=1;i<=radius;i+=.3)if(Math.abs(aim.x+back.x*i-cx)>15.5||Math.abs(aim.z+back.z*i)>17.85){radius=i;break}
  }else if(Math.abs(p.x)<46&&Math.abs(p.z-78)<45){
    for(let i=1;i<=radius;i+=.33)if(houses.some(([x,z,s])=>Math.abs(aim.x+back.x*i-x)<4.45*s&&Math.abs(aim.z+back.z*i-z)<4.38*s)){radius=Math.max(1.3,i-.4);break}
  }
  camera.position.copy(aim).addScaledVector(back,radius)
  camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 0.62)
  shake = Math.max(0, shake - dt)
  camera.position.y += Math.sin(clock * 80) * shake
  camera.lookAt(aim)
  drawLand(clock, camera, p, snap.stats.mask)
  drawTown(clock,dt,p,snap.village)
  drawWild(snap.mobs,p,camera,dt)
  monsters.forEach((fn, i) => fn(clock, snap.bosses[i]))
  drawOthers(dt, clock, snap.peers, p, roster, camera)
  drawFx(dt)
  drawServerFx(dt)
  groundLoot.count=0
  for(const [id,item,x,z] of snap.drops){
    matrix.makeRotationY(clock*2).setPosition(x,ground(x,z)+.91+.13*Math.sin(clock*3),z)
    groundLoot.setColorAt(groundLoot.count,new T.Color(colors[items[item].tier]))
    groundLoot.setMatrixAt(groundLoot.count++,matrix)
  }
  groundLoot.instanceMatrix.needsUpdate=true
  if(groundLoot.instanceColor)groundLoot.instanceColor.needsUpdate=true
  aura.visible=clock<auraTime||!!body.cast||!!body.rush
  if(aura.visible){
   aura.position.copy(p);aura.position.y+=.17
   aura.material.opacity=body.cast||body.rush?.8:Math.min(.8,auraTime-clock)
   aura.scale.setScalar(body.cast?1.5+Math.sin(clock*6)*.25:body.rush?1.45:1+(.82-auraTime+clock)*9)
  }
  if(entry){
    if(creating&&!$('makeHero').hidden){
      avatar.pivot.position.set(0,ground(0,84),84)
      previewTurn+=(previewTarget-previewTurn)*(1-Math.exp(-dt*8))
      avatar.body.rotation.y=previewTurn+.12
      const narrow=innerWidth<=520,distance=narrow?6.7:3.85
      camera.position.set(0,10.56,84+distance)
      camera.lookAt(0,narrow?8.41:9.96,84)
      camera.setViewOffset(innerWidth,innerHeight,narrow?0:innerWidth*.23,0,innerWidth,innerHeight)
    }else{
      if(camera.view?.enabled)camera.clearViewOffset()
      camera.position.set(-15+Math.sin(clock*.12)*6,24,47)
      camera.lookAt(12,11,0)
    }
    drawLand(clock,camera,avatar.pivot.position,0)
  }else{
    if (frame++ % 2 === 0) ui()
    battlefield(snap,clock)
  }
  drawScene(scene,high)
  } catch (err) {
    console.error('Render error:', err)
  }
}
const requested = new URLSearchParams(location.search).get('realm')
const locked = (await config).locked
$('keyLabel').hidden = !locked
$('scope').textContent =
  (['127.0.0.1', 'localhost'].includes(location.hostname) ? 'Local server · same computer only. ' : '') +
  'Loot lasts for this session. Switching realms resets it.'
$('overlay').hidden=true
$('loading').hidden=true
requestAnimationFrame(render)
const chosen=await enter(c=>{
 creating=true
 avatar.pivot.removeFromParent()
 avatar=hero(c.skin,true,c.side);avatar.setClass(c.job);avatar.equip([-1,-1,-1,-1,-1]);scene.add(avatar.pivot)
 previewTarget=0
})
user=chosen.name;skin=chosen.skin;side=chosen.side;job=chosen.job
camera.clearViewOffset();entry=false;avatar.body.rotation.y=Math.PI
$('overlay').hidden=false
if (requested || locked) {
  input('joinCode').value = requested || ''
  show('realm')
  $('close').hidden = true
} else {
  const random = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  await connect('', random)
}
