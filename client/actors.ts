import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { v, glow } from './land'
import {ground,sites,type Peer} from '../shared/vale'
import {adventurer as hero} from './rigs'
export {hero}
const skins=[0,1,2]
function simple(skin:number){
 const a=hero(skin);a.step(.3,1,0,false);a.pivot.updateMatrixWorld(true)
 const parts:T.BufferGeometry[]=[]
 a.body.traverseVisible(q=>{
  if(!(q instanceof T.SkinnedMesh))return
  const g=q.geometry.index?q.geometry.toNonIndexed():q.geometry.clone(),point=v(),pos=g.attributes.position
  const part=q.userData.part||q.name
  const color=new T.Color(part.includes('Hair')?0x412523:part.includes('Body')?[0x924735,0x137570,0x526997][skin]:part.includes('Legs')?0x3e4160:part.includes('Feet')?0x382922:0xb67a61)
  const colors=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
   q.getVertexPosition(q.geometry.index?.getX(i)??i,point)
   point.applyMatrix4(q.matrixWorld);pos.setXYZ(i,point.x,point.y,point.z);color.toArray(colors,i*3)
  }
  for(const attr of Object.keys(g.attributes))if(attr!=='position')g.deleteAttribute(attr)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.computeVertexNormals();parts.push(g)
 })
 const out=new T.InstancedMesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true}),100)
 out.frustumCulled=false;out.count=0
 return out
}
export function crowd(scene: T.Scene) {
  const full = new Map<number, ReturnType<typeof hero>>(),
    pool = new Map<string, ReturnType<typeof hero>[]>(),
    interp = new Map<number, { fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; fyaw: number; tyaw: number; t0: number; t1: number }>(),
    cheap = skins.map((_, i) => simple(i))
  scene.add(...cheap)
  const tr = new T.Object3D(),
    ray = new T.Ray(),
    relative = v(),
    temp = v()
  const discs = new T.InstancedMesh(new T.TorusGeometry(0.31, 0.05, 4, 14), glow(0xffe184), 100)
  discs.frustumCulled = false
  scene.add(discs)
  const labels = Array.from({ length: 6 }, () => {
    const tag = document.createElement('span')
    tag.className = 'ally'
    document.getElementById('overlay')!.append(tag)
    return tag
  })
  let lastSnapshot = 0,
    prevSnapshot = 0,
    snapSpan = 0.05
  let ranking: Peer[] = [],
    last: Peer[] = []
  function acquire(skin: number, side: number) {
    const key = skin + ':' + side
    const arr = pool.get(key)
    if (arr?.length) {
      const a = arr.pop()!
      scene.add(a.pivot)
      return a
    }
    const a = hero(skin, true, side)
    scene.add(a.pivot)
    return a
  }
  function release(actor: ReturnType<typeof hero>) {
    actor.pivot.removeFromParent()
    const key = actor.skin + ':' + actor.side
    let arr = pool.get(key)
    if (!arr) { arr = []; pool.set(key, arr) }
    if (arr.length < 16) arr.push(actor)
  }
  return (
    dt: number,
    time: number,
    peers: Peer[],
    center: T.Vector3,
    names: Map<number, [string, number]>,
    camera: T.Camera,
  ) => {
    camera.updateMatrixWorld()
    relative
      .copy(center)
      .add(v(0, 1, 0))
      .sub(camera.position)
    const reach = relative.length()
    ray.set(camera.position, relative.normalize())
    if (last !== peers) {
      last = peers
      prevSnapshot = lastSnapshot || time - 0.05
      lastSnapshot = time
      snapSpan = Math.max(0.032, Math.min(0.14, lastSnapshot - prevSnapshot))
      const d = (p: Peer) => (p[1] * 0.01 - center.x) ** 2 + (p[3] * 0.01 - center.z) ** 2
      ranking = [...peers].sort((a, b) => d(a) - d(b))
      const seen = new Set<number>()
      for (const p of peers) {
        const id = p[0], tx = p[1] * 0.01, ty = p[2] * 0.01, tz = p[3] * 0.01, tyaw = p[4] * 0.01
        seen.add(id)
        const cur = interp.get(id)
        if (!cur || Math.hypot(cur.tx - tx, cur.tz - tz) > 6) {
          interp.set(id, { fx: tx, fy: ty, fz: tz, tx, ty, tz, fyaw: tyaw, tyaw, t0: time, t1: time + snapSpan })
        } else {
          const u = Math.min(1, Math.max(0, (time - cur.t0) / Math.max(0.001, cur.t1 - cur.t0)))
          const cx = cur.fx + (cur.tx - cur.fx) * u
          const cy = cur.fy + (cur.ty - cur.fy) * u
          const cz = cur.fz + (cur.tz - cur.fz) * u
          const da = Math.atan2(Math.sin(cur.tyaw - cur.fyaw), Math.cos(cur.tyaw - cur.fyaw))
          cur.fx = cx; cur.fy = cy; cur.fz = cz
          cur.fyaw = cur.fyaw + da * u
          cur.tx = tx; cur.ty = ty; cur.tz = tz; cur.tyaw = tyaw
          cur.t0 = time; cur.t1 = time + snapSpan
        }
      }
      for (const id of interp.keys()) if (!seen.has(id)) interp.delete(id)
      for (const [id, actor] of full)
        if (
          !ranking.slice(0, 10).some((a) => a[0] === id) ||
          actor.skin !== (id < 0 ? (-id - 1) % 3 : names.get(id)?.[1])
        ) {
          release(actor)
          full.delete(id)
        }
    }
    cheap.forEach((o) => (o.count = 0))
    discs.count = 0
    labels.forEach((l) => (l.hidden = true))
    ranking.forEach(([id, x, y, z, yaw, state, hp, flight,gear,ride,side,jobPack=0,skull=0], i) => {
      const skin = id < 0 ? (-id - 1) % 3 : (names.get(id)?.[1] ?? 0)
      const job = jobPack & 7, form = (jobPack >> 3) & 3, shield = !!(jobPack & 32), divine = !!(jobPack & 64)
      const slot = interp.get(id)
      const u = slot ? Math.min(1.08, Math.max(0, (time - slot.t0) / Math.max(0.001, slot.t1 - slot.t0))) : 1
      const ix = slot ? slot.fx + (slot.tx - slot.fx) * u : x * 0.01
      const iy = slot ? slot.fy + (slot.ty - slot.fy) * u : y * 0.01
      const iz = slot ? slot.fz + (slot.tz - slot.fz) * u : z * 0.01
      const iyaw = slot ? slot.fyaw + Math.atan2(Math.sin(slot.tyaw - slot.fyaw), Math.cos(slot.tyaw - slot.fyaw)) * Math.min(1, u) : yaw * 0.01
      const dest = v(ix, iy, iz)
      const mid = temp.copy(dest).add(v(0, 1.28, 0))
      const near = mid.distanceTo(camera.position)
      const blocks =
        id > 0 ? near < 2 || (near < reach - .5 && ray.distanceSqToPoint(mid)<.76) :
        near < reach + 1 && (near < 5 || ray.distanceSqToPoint(mid) < 4.3 || mid.y > center.y + 1.65)
      if (blocks) {
        const model = full.get(id)
        if (model) model.pivot.visible = false
        return
      }
      if (i < labels.length && id > 0 && near < 32) {
        const pos = temp.copy(dest)
        pos.y += 2.95
        pos.project(camera)
        if (pos.z < 1 && Math.abs(pos.x) < 0.9 && Math.abs(pos.y) < 0.72) {
          const label = labels[i]
          label.hidden = false;label.dataset.id=String(id)
          label.textContent = (skull ? '☠ ' : '') + (names.get(id)?.[0] || 'Ally') + '  ·  ' + hp*50
          label.style.color = skull ? '#ff7d6b' : '#cbffed'
          label.style.left = (pos.x + 1) * 50 + '%'
          label.style.top = (1 - pos.y) * 50 + '%'
        }
      }
      if (flight && i < 46) {
        const j = flight >> 5,
          b = sites[j],
          age = Math.min(1, (23 - (flight % 32) + (time - lastSnapshot) * 30) / 23)
        const s = Math.sin(age * Math.PI)
        tr.position.copy(dest)
        tr.position.y += 1.25
        tr.position.lerp(v(b.x, ground(b.x, b.z) + (j ? 7.6 : 9), b.z), s)
        tr.position.y += Math.sin(s * Math.PI) * 2.8
        tr.rotation.set(0.95, time * 11 + id, 0)
        tr.updateMatrix()
        discs.setMatrixAt(discs.count++, tr.matrix)
      }
      if (i < 10) {
        let actor = full.get(id)
        if (!actor) {
          actor = acquire(skin, side)
          full.set(id, actor)
          actor.pivot.position.copy(dest)
        }
        actor.setClass(job, form, shield, divine)
        actor.equip([0,1,2,3,4].map(i=>((gear>>(i*5))&31)-1))
        actor.pivot.visible = true
        actor.pivot.position.copy(dest)
        actor.step(dt, state, iyaw, false,ride)
      } else {
        tr.position.copy(dest)
        tr.position.y += state === 1 ? 0.09 * Math.sin(time * 14 + id) : 0
        tr.rotation.set(state === 5 ? 1.53 : 0, -iyaw, 0)
        tr.updateMatrix()
        const m = cheap[skin]
        m.setMatrixAt(m.count++, tr.matrix)
      }
    })
    cheap.forEach((o) => {
      o.instanceMatrix.needsUpdate = true
    })
    discs.instanceMatrix.needsUpdate = true
  }
}
