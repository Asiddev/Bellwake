import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sites, ground, zone, random, type Boss } from '../shared/vale.ts'
import { piece, rock, cube, flat, branch, glow, cone, v, ball } from './land'

function group(p: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  p.add(g)
  return g
}
// Batch the stonework and luminous inlays separately within each moving limb.
function bake(node: T.Group) {
  const sets: T.BufferGeometry[][] = [[], []]
  for (const m of [...node.children])
    if (m instanceof T.Mesh) {
      m.updateMatrix()
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      geo.applyMatrix4(m.matrix)
      geo.deleteAttribute('uv')
      geo.computeVertexNormals()
      const a = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < a.length; i += 3) m.material.color.toArray(a, i)
      geo.setAttribute('color', new T.BufferAttribute(a, 3))
      sets[+!!m.material.isMeshBasicMaterial].push(geo)
      m.removeFromParent()
    }
  sets.forEach((geos, i) => {
    if (!geos.length) return
    const geo = mergeGeometries(geos)
    geos.forEach((g) => g.dispose())
    const obj = piece(
      node,
      geo,
      i ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }),
      0,
      0,
      0,
    )
    obj.castShadow = !i
    obj.receiveShadow = !i
  })
}
const slate = flat(0x244052),
  indigo = flat(0x364960),
  dark = flat(0x162439),
  brass = flat(0xc2853b),
  ivory = flat(0xffdfac),
  gold = glow(0xffcc53),
  light = glow(0xfff8bc),
  mint = glow(0x57fbed),
  teal = flat(0x128484)
function ring(p: T.Object3D, x: number, y: number, z: number, r: number, w: number, m: T.Material) {
  return piece(p, new T.TorusGeometry(r, w, 6, 48), m, x, y, z)
}
function guardian(root: T.Group) {
  const seed = random(39),
    torso = group(root, 0, 10),
    face = group(torso, 0, 5, 1.55)
  const arms: T.Group[] = [],
    legs: T.Group[] = [],
    moss = flat(0x6e9d42),
    bark = flat(0x754e39)
  piece(torso, rock, dark, 0, 0, 0, 5, 4, 3.5)
  piece(torso, rock, slate, 0, 2, 0, 5, 3.3, 3.2)
  piece(torso, rock, indigo, 0, -2, 0, 3.6, 3, 2.5)
  piece(torso, rock, dark, 0, -3.26, 0, 4.34, 2.28, 2.88)
  piece(torso, new T.CylinderGeometry(3.61, 3.5, 0.48, 10), brass, 0, -2.48, 0)
  piece(torso, new T.OctahedronGeometry(1), brass, 0, -3.51, 2.65, 1.27, 1.53, 0.54)
  piece(torso, new T.OctahedronGeometry(1), mint, 0, -3.51, 3.07, 0.4, 0.75, 0.19)
  for (const k of [-1, 1]) {
    const leg = group(root, k * 2.7)
    legs.push(leg)
    for (let i = 0; i < 4; i++) {
      piece(leg, rock, i % 2 ? slate : indigo, 0, i * 2 + 0.94, 0.3, 2.25 - i * 0.14, 1.84, 2.32).rotation.y =
        i * 0.48
      if (i !== 3)
        piece(
          leg,
          new T.CylinderGeometry(1.92 - i * 0.13, 1.92 - i * 0.13, 0.28, 8),
          i === 1 ? brass : mint,
          0,
          i * 2 + 2,
          0.3,
        )
    }
    piece(leg, rock, dark, 0, 0.68, 1.3, 2.64, 1.48, 3.42)
    bake(leg)
    for (let n = 0; n < 3; n++) {
      const cx = k * (2.25 - n * 0.25),
        cy = 1.8 - n * 1.32
      piece(torso, rock, n % 2 ? slate : indigo, cx, cy, 2.24, 2.13, 0.92, 1.23).rotation.z = k * 0.46
      branch(
        torso,
        v(k * 1.5, cy - 0.68, 3.07),
        v(k * 3.5, cy + 0.47, 2.72),
        0.09,
        0.19,
        n === 1 ? mint : brass,
      )
    }
    const arm = group(torso, 5.2 * k, 2.2)
    arms.push(arm)
    piece(arm, rock, dark, 0, -2.8, 0.1, 1.54, 3.8, 1.75)
    piece(arm, rock, indigo, k * 0.39, 0.2, 0.32, 3.25, 2.74, 3.43)
    piece(arm, rock, slate, k * 0.2, 0.18, 1.45, 2.75, 2.18, 2.42)
    piece(arm, rock, moss, 0, 1.95, 0.15, 3.34, 1.08, 3.05)
    for (let i = 0; i < 8; i++) {
      const x = (seed() - 0.5) * 4,
        z = (seed() - 0.5) * 3,
        h = 1.2 + seed() * 3.15
      branch(arm, v(x, 2, z), v(x, 2 + h, z), 0.12, 0.07, bark)
      for (let j = 0; j < 3; j++)
        piece(
          arm,
          cone,
          flat([0x145459, 0x268667, 0x73ad4b][j]),
          x,
          2 + h * (0.53 + 0.24 * j),
          z,
          h * (0.31 - j * 0.05),
          h * 0.74,
          h * (0.31 - j * 0.05),
        )
    }
    for (let n = 0; n < 3; n++) {
      piece(arm, rock, n % 2 ? slate : indigo, k * 1.13, -4.3 - n * 1.35, 0.87, 2.15, 1.9, 2.05).rotation.z =
        -k * 0.1
      piece(
        arm,
        new T.CylinderGeometry(1.92, 1.99, 0.29, 8),
        n === 1 ? gold : brass,
        k * 1.13,
        -4.9 - n * 1.35,
        0.87,
      )
    }
    piece(arm, rock, dark, k * 1.24, -8, 1.22, 2.1, 1.86, 1.94)
    for (let f = -1; f <= 1; f++) piece(arm, rock, slate, k * 1.25 + f, -8.85, 2.04, 0.73, 1.42, 0.96)
    ring(arm, k * 0.25, 0.18, 3.48, 1.01, 0.14, brass)
    piece(arm, new T.OctahedronGeometry(1), mint, k * 0.25, 0.18, 3.62, 0.4, 0.8, 0.4)
    bake(arm)
    // Crown of branched amber horns.
    const points = [
      v(k * 1.35, 1.1, 0),
      v(k * 3.25, 2.55, 0.15),
      v(k * 4.3, 4.87, 0),
      v(k * 4.32, 6.25, -0.55),
    ]
    for (let i = 0; i < 3; i++)
      branch(
        face,
        points[i],
        points[i + 1],
        0.62 - 0.17 * i,
        Math.max(0.02, 0.44 - 0.21 * i),
        i === 2 ? gold : brass,
      )
    branch(face, points[1], v(k * 2.7, 4.8, 0), 0.34, 0.03, gold)
    branch(face, points[2], v(k * 5.72, 5.88, 0), 0.26, 0.025, gold)
    branch(face, points[1], v(k * 5.2, 3.34, 0), 0.26, 0.04, ivory)
    piece(face, rock, ivory, k * 1.25, 0.23, 1.45, 0.74, 1.96, 0.61).rotation.z = -k * 0.45
    piece(face, rock, light, k * 0.76, 0.24, 1.96, 0.66, 0.19, 0.19).rotation.z = k * 0.36
    branch(face, v(k * 1.84, 0, 0.44), v(k * 2.44, -2.25, 0.66), 0.46, 0.03, brass)
  }
  piece(face, rock, dark, 0, 0.48, 0, 2.4, 2.64, 2.03)
  piece(face, new T.OctahedronGeometry(1), brass, 0, 0.33, 1.79, 0.7, 2.94, 0.68)
  piece(face, new T.OctahedronGeometry(1), mint, 0, 1.73, 2.18, 0.32, 0.63, 0.25)
  ring(torso, 0, 0, 3.58, 1.7, 0.33, brass)
  ring(torso, 0, 0, 3.82, 1.33, 0.1, mint)
  piece(torso, ball, dark, 0, 0, 3.46, 1.48, 1.48, 0.63)
  piece(torso, new T.OctahedronGeometry(), light, 0, 0, 4.24, 0.66, 1.15, 0.44)
  const halo = group(torso, 0, 6, -2.8)
  ring(halo, 0, 0, 0, 5.85, 0.095, gold)
  ring(halo, 0, 0, 0, 5.52, 0.047, light)
  for (let j = 0; j < 28; j++) {
    const a = (j * Math.PI) / 14
    piece(
      halo,
      new T.OctahedronGeometry(),
      j % 4 ? gold : light,
      Math.sin(a) * 5.85,
      Math.cos(a) * 5.85,
      0,
      0.14,
      j % 4 ? 0.3 : 0.85,
      0.14,
    ).rotation.z = -a
  }
  bake(halo)
  bake(torso)
  bake(face)
  return (time: number, wind: number, smash: number, walk: number, kind: number, phase: number) => {
    const jumpArc = kind === 2 ? Math.sin(wind * Math.PI) * 5.2 : 0
    const stride = walk > 0.05 ? Math.sin(time * 5.5) * 0.42 * walk : 0
    legs.forEach((leg, idx) => { leg.rotation.x = idx ? -stride : stride })
    torso.position.y = 10 + 0.23 * Math.sin(time * 1.6) + wind * 0.8 + jumpArc - smash * 1.6
    torso.rotation.y = 0.09 * Math.sin(time * 0.79) + (kind === 3 ? wind * 0.45 : 0)
    face.rotation.x = 0.15 + 0.07 * Math.sin(time * 1.2) - wind * 0.36
    halo.rotation.z = time * (phase === 2 ? 0.65 : 0.12)
    arms.forEach((a, j) => {
      a.rotation.x = -0.18 + Math.cos(time * 1.36 + j * 2) * 0.09 - wind * 2.1 + smash * 0.35 + (j ? stride : -stride) * 0.35
      a.rotation.z = (j ? 1 : -1) * (0.12 + wind * 0.44)
    })
  }
}
function ray(root: T.Group) {
  const body = group(root),
    wings: T.Group[] = []
  const purple = flat(0x523877),
    blue = flat(0x3170ad)
  piece(body, rock, purple, 0, 0, 0, 3, 2.25, 5.1)
  piece(body, rock, ivory, 0, -0.6, 0.2, 2.74, 1.92, 5.15)
  for (const s of [-1, 1]) {
    const wing = group(body, s * 1.1, 0)
    wings.push(wing)
    for (let i = 0; i < 9; i++) {
      const x = s * (1 + i * 1.16),
        z = -i * 0.4
      piece(wing, rock, i % 2 ? blue : teal, x, 0, z, 2.1, 0.91 - i * 0.068, 5.3 - i * 0.41).rotation.y =
        s * 0.38
      piece(wing, rock, i % 2 ? mint : gold, x, 0.3, z - 4 + i * 0.28, 0.31, 0.32, 2.72).rotation.y = s * 0.38
    }
    piece(body, ball, mint, 1.34 * s, 0.25, 4, 0.59, 0.3, 0.47)
    branch(body, v(s * 1, 0.5, 2), v(s * 3.7, 3.88, 1), 0.72, 0.01, brass)
    bake(wing)
  }
  for (let i = 0; i < 10; i++)
    piece(
      body,
      rock,
      i % 2 ? blue : mint,
      0,
      0.27 + i * 0.1,
      -4 - i * 0.94,
      1.14 - i * 0.09,
      0.8 - i * 0.06,
      1.4,
    )
  bake(body)
  return (t: number, wind: number, smash: number, _walk: number, kind: number, phase: number) => {
    const dive = kind === 0 ? -3.8 * smash + 3.2 * wind : kind === 3 ? 5.5 * wind : 4 * wind - 3.2 * smash
    body.position.y = 7.6 + Math.sin(t * (phase === 2 ? 2.5 : 1.8)) * 1.3 + dive
    body.rotation.y = 0.35 * Math.sin(t * 0.61)
    body.rotation.x = kind === 0 && smash > 0.05 ? 0.45 * smash : -0.18 * wind
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.52 * Math.sin(t * (phase === 2 ? 3.2 : 2.34)) + wind * 0.48)))
  }
}
export function titan(scene: T.Scene, id: number) {
  const site = sites[id],
    base = group(scene, site.x, ground(site.x, site.z), site.z),
    model = group(base)
  const animate = id === 0 ? guardian(model) : ray(model)
  const floor = new T.RingGeometry(0.01, 1, 80, 16).rotateX(-Math.PI / 2),
    original = floor.attributes.position.clone()
  const mat = new T.MeshBasicMaterial({
    color: 0xff452d,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const field = piece(scene, floor, mat, 0, 0, 0)
  field.frustumCulled = false
  const rim = piece(
    scene,
    new T.RingGeometry(0.967, 1, 96).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffb164, transparent: true, opacity: 0.95, side: T.DoubleSide }),
    0,
    0,
    0,
  )
  const halo = piece(scene, new T.TorusGeometry(1, 0.019, 5, 96), glow(0xffecae), 0, 0, 0)
  halo.rotation.x = Math.PI / 2
  const spikes = new T.Group()
  scene.add(spikes)
  const spikeMat = flat(0x523c35)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const s = piece(spikes, cone, spikeMat, Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4, 0.85, 3.6, 0.85)
    s.rotation.z = -Math.cos(a) * 0.25; s.rotation.x = Math.sin(a) * 0.25
  }
  spikes.visible = false
  let prev = '',
    heading = 0,
    prevX = site.x,
    prevZ = site.z,
    walkSmooth = 0
  return (t: number, b: Boss) => {
    const alive = b.hp > 0,
      maxC = b.castMax || 62,
      wind = b.clock > 0 && b.active ? Math.max(0, 1 - b.clock / maxC) : 0,
      smash = b.active && b.clock < 0 ? Math.max(0, 1 + b.clock / 18) : 0
    const bx = b.x ?? site.x, bz = b.z ?? site.z
    base.position.x = T.MathUtils.lerp(base.position.x, bx, 0.16)
    base.position.z = T.MathUtils.lerp(base.position.z, bz, 0.16)
    base.position.y = ground(base.position.x, base.position.z)
    const moveDist = Math.hypot(base.position.x - prevX, base.position.z - prevZ)
    prevX = base.position.x; prevZ = base.position.z
    walkSmooth = T.MathUtils.lerp(walkSmooth, Math.min(1, moveDist * 14), 0.18)
    if (b.active && b.yaw !== undefined) heading = b.yaw
    else if (b.active && b.kind === 1) heading = Math.atan2(b.tx - bx, b.tz - bz)
    if (!b.active) heading = 0
    const turn = heading - model.rotation.y
    model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.12
    model.scale.y = T.MathUtils.lerp(model.scale.y, alive ? 1 : 0.01, 0.085)
    model.visible = alive || model.scale.y > 0.02
    animate(t, wind, smash, walkSmooth, b.kind, b.phase || 1)
    spikes.visible = alive && id === 0 && b.active && b.kind === 1 && smash > 0.02
    if (spikes.visible) {
      spikes.position.set(b.tx, ground(b.tx, b.tz) - (1 - smash) * 2.2, b.tz)
      spikes.scale.setScalar(0.6 + smash * 0.65)
    }
    field.visible = rim.visible = halo.visible = alive && b.active && (b.clock > 0 || smash > 0.04)
    if (!field.visible) return
    const { x, z, r } = zone(b, id),
      key = [Math.round(x * 4), Math.round(z * 4), r].join(',')
    if (key !== prev) {
      prev = key
      for (let i = 0; i < original.count; i++) {
        const u = x + original.getX(i) * r,
          w = z + original.getZ(i) * r
        floor.attributes.position.setXYZ(i, u, ground(u, w) + 0.15, w)
      }
      floor.attributes.position.needsUpdate = true
      rim.position.set(x, ground(x, z) + 0.36, z)
      rim.scale.setScalar(r)
    }
    mat.opacity = smash ? 0.77 * smash : 0.15 + 0.23 * wind + 0.065 * Math.sin(t * 12)
    mat.color.set(b.kind === 3 ? 0xc03aff : b.kind === 2 ? 0xff9120 : 0xff2721)
    halo.position.set(x, ground(x, z) + 0.45, z)
    halo.scale.setScalar(r * (smash ? 1.5 - smash * 0.6 : wind))
  }
}
