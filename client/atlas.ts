import {hunts} from '../shared/guild'
import { ground, trees, road, sites, chests, type Body, type Peer, type Boss } from '../shared/vale'
import {caves,houses,region,plots} from '../shared/adventure'
const map = document.createElement('canvas')
map.width = map.height = 720
const ctx = map.getContext('2d')!
for (let u = 0; u < 720; u += 2)
  for (let v = 0; v < 720; v += 2) {
    const x = (u - 360)*1.7,
      z = (v - 360)*1.7,
      h = ground(x, z)
    const c = ground(x - 1, z - 1) - h
    ctx.fillStyle = 'hsl(' + (148 - 2 * h) + ' 29% ' + (32 + h * 1.25 + c * 11) + '%)'
    if (Math.hypot(x - 84, z + 72) < 39) ctx.fillStyle = 'hsl(260 26% ' + (45 + c * 13) + '%)'
    if (h % 0.9 < 0.1) ctx.fillStyle = '#395e43'
    if (road(x, z) < 2.5) ctx.fillStyle = '#d3b277'
    if (Math.abs(x)>590||Math.abs(z)>590) ctx.fillStyle = '#143844'
    ctx.fillRect(u, v, 2, 2)
  }
for (const t of trees) {
  const x = 360 + t.x / 1.7,
    z = 360 + t.z / 1.7
  ctx.beginPath()
  ctx.arc(x, z, t.s * 0.33, 0, Math.PI * 2)
  ctx.fillStyle = '#173930b0'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x - 1, z - 1, t.s * 0.25, 0, Math.PI * 2)
  ctx.fillStyle = t.k < 0.14 ? '#c68886' : '#679249'
  ctx.fill()
}
export function drawMap(
  canvas: HTMLCanvasElement,
  p: Body,
  bs: Boss[],
  mask: number,
  peers: Peer[],
  large = false,goal?:{x:number,z:number},
) {
  const ctx = canvas.getContext('2d')!,
    s = canvas.width,
    half = s / 2,
    interior=region(p),unit=interior?s/76:large?s/1224:s/121
  const x = (n: number) => half + unit * (n - (interior&&large?caves[interior-1].base:large?0:p.x)),
    z = (n: number) => half + unit * (n - (large?0:p.z))
  ctx.fillStyle = '#183f4b'
  ctx.fillRect(0, 0, s, s)
  ctx.drawImage(map,x(-612),z(-612),1224*unit,1224*unit)
  if(interior){ctx.fillStyle='#504363';ctx.fillRect(x(caves[interior-1].base-25),z(-31),50*unit,62*unit)}
  else if(p.x<1000){
   const wy=z(-120)
   if(wy>0){
    ctx.fillStyle='rgba(195, 36, 44, 0.24)'
    ctx.fillRect(0,0,s,Math.min(s,wy))
    ctx.strokeStyle='#ff483b';ctx.lineWidth=large?3:2;ctx.setLineDash([8,5])
    ctx.beginPath();ctx.moveTo(0,wy);ctx.lineTo(s,wy);ctx.stroke();ctx.setLineDash([])
   }
  }
  ctx.fillStyle='#d07945'
  for(const [u,w] of houses)ctx.fillRect(x(u-3.5),z(w-3),unit*7,unit*6)
  ctx.fillStyle='#f2d765'
  for(const plot of plots)ctx.fillRect(x(plot.x-1),z(plot.z-1),2*unit,2*unit)
  for(const cv of caves){ctx.fillStyle='#352d3e';ctx.beginPath();ctx.arc(x(cv.x),z(cv.z),large?8:10,0,6.29);ctx.fill();ctx.strokeStyle='#dfbdff';ctx.lineWidth=3;ctx.stroke()}
  if(large&&!interior){
   ctx.font='bold 19px Georgia';ctx.fillStyle='#fff8da';ctx.textAlign='center';ctx.strokeStyle='#112328';ctx.lineWidth=5
   for(const [n,u,w] of [['Bellhaven',-12,111],['Emberwatch',106,156],['Crownwood',-266,-45],['South Downs',116,315],['☠ WILDERNESS (Open PvP)',4,-235],['Cinder Spine',290,70],['Moonstone',-143,81],['Cinder Vault',174,24]] as const){ctx.strokeText(n,x(u),z(w));ctx.fillText(n,x(u),z(w))}
  }
  if(large&&!interior)for(const h of hunts){ctx.strokeText('★ '+h.name,x(h.x),z(h.z)-19);ctx.fillStyle='#ffcc81';ctx.fillText('★ '+h.name,x(h.x),z(h.z)-19)}
  if(goal){ctx.lineWidth=3;ctx.strokeStyle='#ffdc6a';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x(p.x),z(p.z));ctx.lineTo(x(goal.x),z(goal.z));ctx.stroke();ctx.setLineDash([])}
  
  ctx.lineWidth = large ? 4 : 3
  ctx.strokeStyle = '#203438'
  for (const [i, c] of chests.entries()) {
    if (mask & (1 << i)) continue
    const size = large ? 11 : 8
    ctx.fillStyle = '#ffd466'
    ctx.fillRect(x(c.x) - size, z(c.z) - size * 0.7, size * 2, size * 1.5)
    ctx.strokeRect(x(c.x) - size, z(c.z) - size * 0.7, size * 2, size * 1.5)
    ctx.fillStyle = '#663817'
    ctx.fillRect(x(c.x) - 2, z(c.z) - 2, 4, 5)
  }
  for (const [i, b] of sites.entries()) {
    if (!bs[i].hp) continue
    ctx.save()
    ctx.translate(x(b.x), z(b.z))
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#c33d35'
    ctx.strokeStyle = '#ffdb99'
    ctx.fillRect(-11, -11, 22, 22)
    ctx.strokeRect(-11, -11, 22, 22)
    ctx.fillStyle = '#ffedbf'
    ctx.fillRect(-4, -4, 8, 8)
    ctx.restore()
    if (large) {
      ctx.fillStyle = '#fff5da'
      ctx.textAlign = 'center'
      ctx.font = '600 22px Cinzel'
      ctx.lineWidth = 6
      ctx.strokeText(b.title, x(b.x), z(b.z) - 25)
      ctx.fillText(b.title, x(b.x), z(b.z) - 25)
    }
  }
  for (const q of peers) {
    const inWild = q[3] / 100 < -120
    ctx.fillStyle = q[12] || inWild ? '#ff5347' : '#60fffd'
    ctx.beginPath()
    ctx.arc(x(q[1] / 100), z(q[3] / 100), inWild ? 5.5 : 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.translate(x(p.x), z(p.z))
  ctx.rotate(p.yaw)
  ctx.beginPath()
  ctx.moveTo(0, -21)
  ctx.lineTo(14, 16)
  ctx.lineTo(0, 9)
  ctx.lineTo(-14, 16)
  ctx.closePath()
  ctx.fillStyle = '#fffef3'
  ctx.lineWidth = 4
  ctx.strokeStyle = '#112632'
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
let compassGrad: CanvasGradient | undefined
export function compass(canvas: HTMLCanvasElement, yaw: number, p: Body, bs: Boss[]) {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 800, 98)
  if (!compassGrad) {
    compassGrad = ctx.createLinearGradient(0, 0, 800, 0)
    compassGrad.addColorStop(0, '#fff2')
    compassGrad.addColorStop(0.3, '#fff')
    compassGrad.addColorStop(0.7, '#fff')
    compassGrad.addColorStop(1, '#fff2')
  }
  ctx.fillStyle = compassGrad
  ctx.fillRect(0, 55, 800, 2)
  ctx.font = 'bold 26px Georgia'
  ctx.textAlign = 'center'
  const at = (angle: number) => 400 + Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw)) * 290
  for (let i = 0; i < 72; i++) {
    const x = at((i * Math.PI) / 36)
    ctx.fillRect(x, 55, 2, i % 9 ? 9 : 16)
    if (i % 9 === 0) ctx.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i / 9], x, 43)
  }
  ctx.fillStyle = '#ffdf8f'
  ctx.beginPath()
  ctx.moveTo(390, 86)
  ctx.lineTo(400, 70)
  ctx.lineTo(410, 86)
  ctx.fill()
  sites.forEach((s, i) => {
    if (!bs[i].hp) return
    const a = at(Math.atan2(s.x - p.x, p.z - s.z))
    ctx.save()
    ctx.translate(a, 55)
    ctx.rotate(0.785)
    ctx.fillStyle = '#fdd985'
    ctx.fillRect(-8, -8, 16, 16)
    ctx.fillStyle = '#a33522'
    ctx.fillRect(-4, -4, 8, 8)
    ctx.restore()
  })
}
