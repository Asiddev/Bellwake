import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { arches, chests, dist, ground, random, road, trees, sites, clamp, mills } from '../shared/vale.ts'

export const load = new GLTFLoader()
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function piece(
  p: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  d = 1,
) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  p.add(o)
  return o
}
export const rock = new T.DodecahedronGeometry(1),
  cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(1, 1, 8),
  ball = new T.SphereGeometry(1, 16, 12)
export const flat = (color: T.ColorRepresentation) => new T.MeshLambertMaterial({ color, flatShading: true })
export const glow = (color: T.ColorRepresentation) => new T.MeshBasicMaterial({ color })
export function branch(
  p: T.Object3D,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
  s: number,
  mat: T.Material,
  edges = 7,
) {
  const n = b.clone().sub(a),
    m = a.clone().lerp(b, 0.5)
  const o = piece(p, new T.CylinderGeometry(s, r, n.length(), edges), mat, m.x, m.y, m.z)
  o.quaternion.setFromUnitVectors(v(0, 1, 0), n.normalize())
  return o
}
export function batch(p: T.Object3D, g: T.BufferGeometry, n: number, shade = true) {
  const obj = new T.InstancedMesh(g, new T.MeshLambertMaterial({ flatShading: true }), n)
  obj.castShadow = shade
  obj.receiveShadow = true
  obj.count = 0
  p.add(obj)
  const m = new T.Object3D()
  return (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: T.ColorRepresentation,
    ry = 0,
    rz = 0,
    rx = 0,
  ) => {
    if (obj.count >= n) return
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.scale.set(sx, sy, sz)
    m.updateMatrix()
    obj.setMatrixAt(obj.count, m.matrix)
    obj.setColorAt(obj.count++, new T.Color(color))
  }
}
function skyDome(scene: T.Scene) {
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray;uniform float time;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 dir=normalize(ray);float h=max(0.,dir.y);
 vec3 col=mix(vec3(.84,.95,.93),vec3(.055,.43,.83),smoothstep(.015,.34,h));
 col=mix(col,vec3(.028,.15,.43),smoothstep(.34,1.,h));
 float sun=max(dot(dir,normalize(vec3(-.52,.37,-1.))),0.);
 col+=vec3(.62,.4,.18)*pow(sun,12.)+vec3(1.,.84,.44)*pow(sun,300.)+smoothstep(.9992,.9995,sun);
 if(dir.y>0.){vec2 p=dir.xz/(h+.08)*2.4+vec2(time*.013,26.);
 float n=noise(p)*.56+noise(p*2.43)*.25+noise(p*5.8)*.12+noise(p*14.)*.05+noise(p*35.)*.02;
 float a=smoothstep(.55,.65,n)*smoothstep(.02,.18,h);
 vec3 cloud=mix(vec3(.56,.76,.9),vec3(1.,.995,.94),smoothstep(.56,.68,n+.025*noise(p*21.)));
 col=mix(col,cloud+vec3(.24,.12,.015)*pow(sun,4.),a);}
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
  const dome = piece(scene, new T.SphereGeometry(580, 36, 16), sky, 0, 0, 0)
  dome.renderOrder = -10
  return (t: number, cam: T.Camera) => {
    dome.position.copy(cam.position)
    sky.uniforms.time.value = t
  }
}
export async function land(scene: T.Scene) {
  const rand = random(179),
    mix = (a: number, b: number) => a + rand() * (b - a)
  const sky = skyDome(scene)
  scene.fog = new T.FogExp2(0xb4def2, 0.0056)
  const light = new T.DirectionalLight(0xffebc5, 2.22),
    fill = new T.HemisphereLight(0xfffaff, 0x8fa6b5, 1.78)
  light.position.set(-42, 65, 29)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, { left: -43, right: 43, bottom: -43, top: 43, near: 0.5, far: 180 })
  light.shadow.bias = -0.00024
  light.shadow.normalBias = 0.055
  scene.add(light, light.target, fill)
  const plane = new T.PlaneGeometry(1240, 1240, 560, 560).rotateX(-Math.PI / 2),
    pos = plane.getAttribute('position'),
    cols = []
  const leaf = new T.Color(),
    bright = new T.Color(0xa9cd48),
    cool = new T.Color(0x368c5a),
    roadCol = new T.Color(0xe2b578),
    lilac = new T.Color(0x786ac2)
  function paint(x: number, z: number) {
    const a =
      0.5 +
      0.23 * Math.sin(x * 0.15 + z * 0.13) +
      0.13 * Math.sin(x * 0.53 - z * 0.25) +
      0.12 * Math.cos(z * 0.76)
    leaf
      .copy(cool)
      .lerp(bright, clamp(a, 0, 1))
      .lerp(lilac, clamp((58 - Math.hypot(x - 84, z + 72)) / 36, 0, 1))
    if(z< -160)leaf.lerp(new T.Color(0xd7edfa),clamp((-160-z)/65,0,.95))
    else if(x>165)leaf.lerp(new T.Color(0xc26236),clamp((x-165)/50,0,.88))
    else if(x< -180)leaf.lerp(new T.Color(0xd98d25),clamp((-180-x)/58,0,.75))
    if(Math.abs(x)<27&&Math.abs(z-78)<18)leaf.lerp(new T.Color(0xc39a69),.8)
    return leaf
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    pos.setY(i, ground(x, z) - 0.045)
    const c = paint(x, z).lerp(roadCol, clamp(2.45 - road(x, z) + rand() * 0.6, 0, 1) * 0.91)
    c.multiplyScalar(mix(0.92, 1.055))
    cols.push(c.r, c.g, c.b)
  }
  plane.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  plane.computeVertexNormals()
  // Keep normals continuous across terrain tiles while culling them independently.
  const terrain = new T.MeshLambertMaterial({ vertexColors: true })
  const tiles: {obj:T.Object3D,x:number,z:number}[]=[]
  const indices=plane.index!.array
  for(let row=0;row<10;row++)for(let col=0;col<10;col++){
    const tile = new T.BufferGeometry(), index=new Uint32Array(56*56*6)
    for(const name of ['position','normal','color'])tile.setAttribute(name,plane.attributes[name])
    for(let y=0;y<56;y++){
      const at=((row*56+y)*560+col*56)*6
      index.set(indices.subarray(at,at+56*6),y*56*6)
    }
    tile.setIndex(new T.BufferAttribute(index,1))
    const x=(col-4.5)*124,z=(row-4.5)*124
    tile.boundingSphere=new T.Sphere(v(x,20,z),99)
    const obj=piece(scene,tile,terrain,0,0,0)
    obj.receiveShadow=true
    tiles.push({obj,x,z})
  }
  // Snow fields on broken ridgelines, with successive ranges fading into the air.
  const peaks = batch(scene, new T.ConeGeometry(1, 1, 7), 260, false)
  for (let i = 0; i < 112; i++) {
    const a = i * 2.4,
      r = mix(632, 710),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r
    const w = mix(39, 84),
      h = mix(68,167),
      angle = rand() * 3
    peaks(x, h / 2 - 6, z, w, h, w, rand() < 0.5 ? 0x526e88 : 0x496a80, angle)
    const q = mix(0.18, 0.4)
    peaks(x, h * (1 - q / 2) - 6, z, w * q * 1.025, h * q, w * q * 1.025, 0xf5fbff, angle)
  }
  const trunks = batch(scene, new T.CylinderGeometry(0.48, 1, 1, 6), 2300),
    crowns = batch(scene, rock, 6200)
  const pine = batch(scene, cone, 1600),
    stones = batch(scene, rock, 1800)
  const dark = new T.Color()
  function oak(x: number, z: number, s: number, k: number) {
    const y = ground(x, z) - 0.22
    const pink = k < 0.14 || Math.hypot(x - 84, z + 72) < 40
    trunks(x, y + s * 0.35, z, s * 0.07, s * 0.8, s * 0.07, 0x553745, k)
    if (k > 0.65 && !pink) {
      for (let i = 0; i < 4; i++)
        pine(
          x,
          y + s * (0.47 + i * 0.17),
          z,
          s * (0.265 - i * 0.041),
          s * 0.48,
          s * (0.265 - i * 0.041),
          [0x15565b, 0x217566, 0x329268, 0x67af60][i],
          k + i,
        )
    } else {
      const tint = pink ? 0xee7295 : k > 0.42 ? 0x95bf32 : k > 0.22 ? 0x3ba151 : 0xf09a39
      for (let j = 0; j < 10; j++) {
        const rad = j < 7 ? s * mix(0.12, 0.295) : s * 0.12,
          a = j * 2.4,
          r = s * mix(0.2, 0.34)
        const ox = Math.sin(a) * rad,
          oz = Math.cos(a) * rad
        if (j < 4)
          trunks(
            x + ox * 0.55,
            y + s * 0.52,
            z + oz * 0.55,
            0.036 * s,
            0.4 * s,
            0.036 * s,
            0x633f36,
            a - Math.PI / 2,
            -0.72,
          )
        dark.set(tint).multiplyScalar(j < 7 ? mix(0.62, 0.98) : mix(1, 1.24))
        crowns(
          x + ox,
          y + s * (j < 7 ? mix(0.59, 0.74) : mix(0.76, 0.89)),
          z + oz,
          r,
          r * 0.78,
          r,
          dark,
          a,
          0.1,
        )
      }
    }
  }
  for (const { x, z, s, k } of trees) if(Math.max(Math.abs(x),Math.abs(z))<155)oak(x, z, s, k)
 const outer=new Map<string,ReturnType<typeof batch>[]>()
 for(const {x,z,s,k} of trees){
  if(Math.max(Math.abs(x),Math.abs(z))<155)continue
  const key=Math.floor(x/120)+'_'+Math.floor(z/120)
  if(!outer.has(key)){
    const obj=new T.Group()
    scene.add(obj);tiles.push({obj,x:Math.floor(x/120)*120+60,z:Math.floor(z/120)*120+60})
    outer.set(key,[batch(obj,new T.CylinderGeometry(.4,1,1,6),170),batch(obj,cone,540),batch(obj,rock,400)])
  }
  const [stem,needles,crown]=outer.get(key)!,y=ground(x,z)
  if(x>180&&z> -150){crown(x,y,z,s*.28,s*.75,s*.28,0x593e3c,x,z*.015);continue}
  stem(x,y+s*.35,z,s*.06,s*.78,s*.06,0x5b4137)
  for(let j=0;j<3;j++){
   if(z< -160||k>.52)needles(x,y+s*(.46+j*.23),z,s*(.32-j*.065),s*.65,s*(.32-j*.065),z< -160?[0x204b53,0x97c5c3,0xeaffff][j]:[0x19564d,0x2a8662,0x64a757][j],x)
   else crown(x+Math.cos(j*2)*s*.19,y+s*(.66+j*.1),z+Math.sin(j*2)*s*.18,s*.39,s*.33,s*.38,x< -160?[0xad4226,0xe87c2d,0xf3be3a][j]:[0x1c804a,0x50a439,0x90bd3e][j],x)
  }
 }
  oak(-72, -51, 26, 0.04)
  // Bell Keep rises along the northern ridge.
  const masonry = batch(scene, new T.CylinderGeometry(0.88, 1, 1, 10), 100, false)
  const details = batch(scene, cube, 850, false)
  const roofs = batch(scene, cone, 120, false)
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      r = i ? mix(5, 28) : 0,
      x = 73 + r * Math.sin(a),
      z = -162 + r * Math.cos(a)
    const h = ground(x,z)+(i ? mix(19, 37) - r * 0.3 : 47),
      w = i ? mix(2, 5) : 6.2
    masonry(x, h / 2 - 6, z, w, h + 12, w, 0xebe3cb)
    masonry(x, h - 1, z, w * 1.1, 2, w * 1.1, 0xb2957c)
    roofs(x, h + w * 1.03, z, w * 1.29, w * 2.3, w * 1.29, 0x245377)
    roofs(x, h + w * 2.3, z, w * 0.19, 2.6, w * 0.19, 0xffc753)
    details(x + 0.96, h + w * 2.3 + 0.6, z, 2, 0.87, 0.13, 0xd84b37)
    for (let k = 0; k < 8; k++) {
      const b = (k * Math.PI) / 4
      details(x + Math.sin(b) * w * 0.91, h - 4, z + Math.cos(b) * w * 0.91, 0.57, 2.8, 0.27, 0x2e455d, b)
    }
  }
  const sails: T.Group[] = []
  for (const [x, z, s] of mills) {
    const y = ground(x, z)
    masonry(x, y + s * 4.1, z, s * 2.03, 9 * s, s * 2.03, 0xe8dbb6)
    masonry(x, y + 7.6 * s, z, s * 2.12, 0.6 * s, s * 2.12, 0x874932)
    roofs(x, y + s * 10, z, 2.45 * s, s * 3.64, 2.45 * s, 0xa03929)
    const wheel = new T.Group()
    wheel.position.set(x, y + 7.8 * s, z + 2.19 * s)
    wheel.scale.setScalar(s)
    scene.add(wheel)
    sails.push(wheel)
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      const arm = new T.Group()
      arm.rotation.z = a
      wheel.add(arm)
      piece(arm, cube, flat(0x71391e), 0, 2.9, 0, 0.14, 5.8, 0.16)
      piece(arm, cube, flat(0xffebbb), 0.57, 3.8, 0, 1.06, 4, 0.1)
      piece(arm, cube, flat(0xb84321), 0.56, 5.42, 0.06, 1.06, 0.26, 0.1)
    }
    piece(wheel, rock, flat(0x773e26), 0, 0, 0, 0.54, 0.54, 0.43)
  }
  const flock = batch(scene, new T.ConeGeometry(0.23, 1.7, 4), 24, false)
  for (let i = 0; i < 12; i++) {
    const x = mix(-65, 58),
      z = mix(-65, -25),
      y = mix(20, 33)
    for (const side of [-1, 1]) flock(x + side * 0.72, y, z, 1, 1, 0.43, 0x334151, 0, side * 1.26)
  }
  // Varied undergrowth and broken clusters of stone at the edges of clearings.
  const scrub = batch(scene, rock, 4100, false)
  for (const t of trees.slice(0,510))
    for (let j = 0; j < 8; j++) {
      const x = t.x + mix(-3, 3),
        z = t.z + mix(-3, 3),
        s = mix(0.15, 1.05)
      scrub(
        x,
        ground(x, z),
        z,
        s,
        s * 0.84,
        s * 0.87,
        [0x4e942c, 0x338454, 0x6fab2a, 0x34745c][j % 4],
        mix(0, 6),
      )
    }
  for (const [x, z, s] of [
    [-7, 52, 2.2],
    [-8, 48, 1.6],
    [9, 52, 1.2],
    [-12, 42, 2.3],
    [14, 36, 1.98],
  ]) {
    for (let j = 0; j < 12; j++) {
      const u = x + mix(-2, 2),
        w = z + mix(-2, 2),
        h = mix(0.16, s)
      scrub(u, ground(u, w) - 0.2, w, h, h * 0.68, h * 0.73, j % 2 ? 0x589528 : 0x378344, mix(0, 6))
    }
  }
  for (let i = 0; i < 1300; i++) {
    const x = mix(-157, 157),
      z = mix(-157, 157),
      s = 0.06 + rand() ** 4 * 1.1
    if (road(x, z) < 3 || sites.some((a) => dist(a, { x, z }) < 25) || (Math.abs(x) < 10 && z > 0 && z < 66))
      continue
    stones(x, ground(x, z) - s * 0.21, z, s * 1.3, s, s, rand() < 0.5 ? 0x64767c : 0x839496, x, 0.32)
  }
  // A field of wind-blown leaves and wildflowers, rendered in one draw call near the camera.
  const blades = new T.BufferGeometry()
  const pts: number[] = [],
    colors: number[] = [],
    tips: number[] = [],
    anchor: number[] = []
  const flower = new T.Color(),
    blade = new T.Color()
  for (let i = 0; i < 47500; i++) {
    const x = mix(-27, 27),
      z = mix(-27, 27)
    const b = rand() > 0.94,
      w = b ? 0.092 : mix(0.022, 0.075),
      h = b ? mix(0.29, 0.52) : mix(0.1, 0.38)
    const a = rand() * 6.28,
      dx = Math.cos(a) * w,
      dz = Math.sin(a) * w
    for (let j = 0; j < (b ? 12 : 3); j++) anchor.push(x, z)
    pts.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + w, h, z + w)
    blade.set(b ? 0x6b9530 : rand() < 0.4 ? 0x6da531 : 0x91be35).multiplyScalar(mix(0.7, 1.18))
    const top = blade.clone().lerp(new T.Color(0xe3ed6b), mix(0.16, 0.66))
    colors.push(...blade.toArray(), ...blade.toArray(), ...top.toArray())
    tips.push(0, 0, 1)
    if (b) {
      flower.set([0xfffaf2, 0xffc430, 0xc2a1ff, 0xff9065][i % 4])
      for (let k = 0; k < 3; k++) {
        const th = k * 2.094,
          ox = Math.cos(th) * 0.092,
          oz = Math.sin(th) * 0.092
        pts.push(
          x + w,
          h - 0.036,
          z + w,
          x + w + ox - oz * 0.7,
          h + 0.042,
          z + w + oz + ox * 0.7,
          x + w + ox + oz * 0.7,
          h + 0.055,
          z + w + oz - ox * 0.7,
        )
        for (let n = 0; n < 3; n++) {
          colors.push(...flower.toArray())
          tips.push(1)
        }
      }
    }
  }
  blades.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  blades.setAttribute('anchor', new T.Float32BufferAttribute(anchor, 2))
  blades.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  blades.setAttribute('tip', new T.Float32BufferAttribute(tips, 1))
  const grassMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { time: { value: 0 }, center: { value: new T.Vector2() } },
    vertexShader: `varying vec3 tint;uniform float time;uniform vec2 center;attribute float tip;attribute vec2 anchor;
 float hill(vec2 p,float w){return exp(-dot(p,p)/(w*w));}
 float ground(vec2 p){
 float x=p.x,z=p.y,r=length(p),d=length(p-vec2(84.,-72.));
 float h=4.8+2.5*sin(x*.061+z*.032)+2.*sin(z*.084-x*.035)+1.25*cos(x*.14+z*.063)
 +8.*hill(p-vec2(0.,61.),18.)+15.*hill(p+vec2(70.,50.),24.)+9.*hill(p-vec2(84.,45.),18.);
 float wild=.4+h*(1.-.91*hill(p,28.))*.99*(1.-.94*hill(p-vec2(84.,-72.),28.))*clamp(min(r,d)/20.,0.,1.)+clamp((r-130.)/92.,0.,1.)*(16.+9.*sin(x*.023)+8.*cos(z*.037)+12.*cos((z+x)*.019));
 return mix(9.,wild,smoothstep(19.,34.,max(abs(x)*.72,abs(z-80.))));}
 void main(){
 vec2 offset=mod(anchor-center+27.,54.)-27.;vec2 p=center+offset+position.xz-anchor;
 float path=min(abs(p.x-3.*sin(p.y*.092)),p.y<10.?abs(p.x+p.y*1.17+3.*cos(p.y*.12))*.72:500.);
 if(abs(p.x)<30.&&abs(p.y-79.)<20.||p.y< -155.||p.x>160.)path=0.;
 float f=smoothstep(1.45,2.85,path)*(1.-smoothstep(17.,26.,length(offset)));
 float wind=sin(p.x*.46+p.y*.27+time*2.);
 tint=color*(.87+.12*wind); if(length(p-vec2(84.,-72.))<38.)tint=tint.bgr;
 vec3 q=vec3(p.x+.11*wind*tip,ground(p)+position.y*f-.13*(1.-f)-.03,p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
 }`,
    fragmentShader: `varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);
 #include <colorspace_fragment>
 }`,
  })
  const grass = piece(scene, blades, grassMat, 0, 0, 0)
  grass.frustumCulled = false
  const [chest, arch, pillar, banner] = await Promise.all(
    ['chest_gold', 'wall_arched.gltf', 'pillar_decorated.gltf', 'banner_patternA_red.gltf'].map((n) =>
      load.loadAsync('/art/' + n + '.glb'),
    ),
  )
  function place(src: T.Group, x: number, z: number, width: number, dy = 0) {
    const o = src.clone(),
      b = new T.Box3().setFromObject(o),
      s = width / b.getSize(v()).x
    o.scale.setScalar(s)
    o.position.set(x, ground(x, z) - b.min.y * s + dy, z)
    o.traverse((t) => {
      t.castShadow = true
      t.receiveShadow = true
    })
    scene.add(o)
    return o
  }
  for (const a of arches) {
    place(arch.scene, a.x, a.z, 6, -0.4)
    for (const u of [-1, 1]) {
      place(pillar.scene, a.x + u * 2.56, a.z, 1.46, -0.3)
      place(banner.scene, a.x + u * 2.56, a.z + 0.67, 1.1, 2.2)
    }
  }
  const boxes = chests.map((c) => {
    const o = place(chest.scene, c.x, c.z, 1.54),
      lid = o.getObjectByName('chest_gold_lid')
    const signal = piece(scene, new T.OctahedronGeometry(0.22), glow(0xffe391), c.x, o.position.y + 2, c.z)
    const shaft = piece(
      scene,
      new T.CylinderGeometry(0.1, 0.44, 4, 12),
      new T.MeshBasicMaterial({
        color: 0xffd766,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      c.x,
      o.position.y + 2,
      c.z,
    )
    return { o, lid, signal, shaft }
  })
  const dust = new T.BufferGeometry(),
    bits = []
  for (let i = 0; i < 3500; i++) bits.push(mix(-130, 130), mix(1, 19), mix(-130, 130))
  dust.setAttribute('position', new T.Float32BufferAttribute(bits, 3))
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({ size: 0.085, color: 0xffec98, transparent: true, opacity: 0.9 }),
  )
  scene.add(motes)
  // RuneScape-style Wilderness Obsidian Ditch & Warning Braziers along z = -120
  const ditch = batch(scene, cube, 180, false)
  const brazierGlow = batch(scene, rock, 60, false)
  for (let x = -280; x <= 280; x += 14) {
    const y = ground(x, -120)
    ditch(x, y + 0.12, -120, 14, 0.35, 1.35, 0x1d1621)
    if (Math.abs(x) % 28 === 0) {
      ditch(x, y + 1.4, -120, 0.72, 2.8, 0.72, 0x2a1f2d)
      brazierGlow(x, y + 3.05, -120, 0.44, 0.65, 0.44, 0xff3b22)
      const cap = piece(scene, rock, glow(0xff4a26), x, y + 3.15, -120, 0.32, 0.48, 0.32)
      cap.frustumCulled = false
    }
  }
  return (t: number, cam: T.Camera, p: T.Vector3, mask: number) => {
    sky(t, cam)
   const inside=p.x>1000&&p.x<1800
   const wild=!inside&&p.x<1000&&p.z<-120
   for(const tile of tiles)tile.obj.visible=!inside&&(p.x-tile.x)**2+(p.z-tile.z)**2<455**2
   grass.visible=p.x<1000
   light.intensity=inside?.36:wild?1.55:2.22;fill.intensity=inside?.75:wild?1.2:1.78
   const fog=scene.fog as T.FogExp2
   fog.density=inside?.029:wild?.0082:.0056
   fog.color.setHex(inside?0x181939:wild?0x5e2830:0xb4def2)
    light.position.set(-42, 65, 29).add(p)
    light.target.position.copy(p)
    sails.forEach((w, i) => (w.rotation.z = t * (0.34 + 0.04 * i) + 0.51))
    grassMat.uniforms.time.value = t
    grassMat.uniforms.center.value.set(p.x, p.z)
    motes.position.set(Math.sin(t * 0.33) * 3, Math.sin(t * 0.73) * 1.4, t % 20)
    boxes.forEach(({ o, lid, signal, shaft }, j) => {
      const open = (mask & (1 << j)) !== 0
      if (lid) lid.rotation.x = T.MathUtils.lerp(lid.rotation.x, open ? -1.5 : 0, 0.14)
      signal.visible = shaft.visible = !open
      signal.position.y = o.position.y + 2 + 0.17 * Math.sin(t * 2)
      signal.rotation.y = t * 2
    })
  }
}
