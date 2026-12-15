import { Client, type Room } from '@colyseus/sdk'
import { randomBytes } from 'node:crypto'
import { HZ, sites, dist, type Snap } from '../shared/vale.ts'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const url = 'ws://127.0.0.1:' + Number(process.env.PORT || 2567),
  pw = randomBytes(16).toString('hex')
const count = Number(process.argv[2] || 100),
  secs = Number(process.argv[3] || 55)
const bots: { room: Room<any, any>; snap?: Snap; seq: number; prev: number; loot: number }[] = []
const gaps: number[] = []
let max = 0,
  near = 0,
  received = 0,
  seconds = 0,
  highest = 0
async function join(i: number) {
  const client = new Client(url),
    options = { password: pw, name: 'Runner ' + i, hostKey: process.env.HOST_KEY }
  const room =
    i === 0 ? await client.create('vale', options) : await client.joinById(bots[0].room.roomId, options)
  const bot: (typeof bots)[number] = { room, seq: 0, prev: 0, loot: 0 }
  bots.push(bot)
  room.send('focus',0)
  room.onMessage('*', (t, s) => {
    if (t === 'loot' && s[0] === 7) bot.loot++
    if (t !== 's') return
    const now = performance.now()
    if (bot.prev) gaps.push(now - bot.prev)
    bot.prev = now
    bot.snap = s
    received++
    max = Math.max(max, s.count)
    near = Math.max(near, s.peers.length)
    highest = Math.max(highest, s.bosses[0].max)
  })
}
try {
  await join(0)
  await assert.rejects(() => new Client(url).joinById(bots[0].room.roomId, { password: 'incorrect' }))
  for (let i = 1; i < count; i += 10)
    await Promise.all(Array.from({ length: Math.min(count - i, 10) }, (_, j) => join(j + i)))
  if (count === 100)
    await assert.rejects(() => new Client(url).joinById(bots[0].room.roomId, { password: pw }))
  console.log('Joined', bots.length, 'password check passed')
  const begin = performance.now()
  while ((seconds = (performance.now() - begin) / 1000) < secs) {
    for (const [idx, bot] of bots.entries()) {
      if (!bot.snap) continue
      const p = bot.snap.body,
        t = idx * 2.4 + seconds * 0.23,
        r = 12 + (idx % 14),
        dx = (p.z>53 ? 0 : r * Math.sin(t)) - p.x,
        dz = r * Math.cos(t) - p.z
      const len = Math.max(1, Math.hypot(dx, dz)),
        range = dist(p, sites[0])
      bot.room.send('i', [
        ++bot.seq,
        dx / len,
        dz / len,
        Math.atan2(-p.x, p.z),
        false,
        false,
        bot.snap.bosses[0].clock <= 6 && bot.snap.bosses[0].clock > 0,
        true,
      ])
      if (range < 36 && bot.seq % 25 === idx % 25) bot.room.send('a', 'throw')
    }
    await wait(1000 / HZ)
  }
  gaps.sort((a, b) => a - b)
  const won = bots.filter((b) => b.loot).length
  console.log({
    seconds,
    max,
    near,
    received,
    highest,
    won,
    framesPerBotPerSecond: received / count / seconds,
    p50: gaps[Math.floor(gaps.length * 0.5)],
    p95: gaps[Math.floor(gaps.length * 0.95)],
    p99: gaps[Math.floor(gaps.length * 0.99)],
    worst: gaps.at(-1),
  })
  assert.equal(max, count)
  assert.equal(near, count - 1)
  assert.ok(bots.every((b) => b.snap && b.snap.ack > HZ * seconds * 0.7))
  if (secs >= 50) {
    assert.ok(won > 0)
    assert.ok(bots.every((b) => b.loot === 1))
  }
} finally {
  await Promise.allSettled(bots.map((b) => b.room.leave()))
}
