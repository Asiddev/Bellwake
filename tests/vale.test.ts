import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  collision,
  dist,
  endangered,
  fresh,
  ground,
  HZ,
  move,
  ready,
  sites,
  start,
  target,
  valid,
} from '../shared/vale.ts'

await ready
const world = collision()
after(() => world.dispose())
test('malformed movement input cannot enter the simulation', () => {
  assert.equal(valid([1, 1, 0, 0, false, false, false, false]), true)
  for (const bad of [
    [],
    null,
    [1, 10, 0, 0, false, false, false, false],
    [NaN, 1, 0, 0, false, false, false, false],
    [1, 0, 0, 0, 1, 0, 0, 0],
  ]) {
    assert.equal(valid(bad), false)
  }
})
test('diagonal movement and oversized vectors respect run speed', () => {
  const p = start()
  for (let i = 0; i < HZ; i++) move(p, [i, 6, -6, 0, false, false, false, false], world)
  assert.ok(dist(p, start()) <= 7.5001 && dist(p, start()) > 7)
})
test('jump, glide, landing and stamina', () => {
  const p = start()
  for (let i = 0; i < HZ; i++) move(p, [i, 0, 0, 0, i === 0, true, false, false], world)
  assert.equal(p.glide, true)
  assert.ok(p.stamina < 100 && p.y > start().y)
  for (let i = 0; i < HZ; i++) move(p, [i, 0, 0, 0, false, false, false, false], world)
  assert.equal(p.y, ground(p.x, p.z))
  assert.equal(p.glide, false)
})
test('the guardian cannot be walked through', () => {
  const p = start()
  for (let i = 0; i < HZ * 13; i++) move(p, [i, 0, -1, 0, false, false, false, false], world)
  assert.ok(p.z > 3.8 && p.z < 4.5)
})
test('ranged throw, close attack, facing, death and shockwave defense', () => {
  const p = start(),
    b = fresh(0)
  assert.equal(target(p, [b, fresh(1)], 'throw'), -1)
  p.z = 22
  p.y = ground(0, 22)
  assert.equal(target(p, [b, fresh(1)], 'throw'), 0)
  assert.equal(target(p, [b, fresh(1)], 'strike'), -1)
  p.yaw = Math.PI
  assert.equal(target(p, [b, fresh(1)], 'throw'), -1)
  p.z = 6
  p.y = ground(0, 6)
  assert.equal(target(p, [b, fresh(1)], 'strike'), 0)
  b.hp = 0
  assert.equal(target(p, [b, fresh(1)], 'strike'), -1)
  b.kind = 2
  assert.equal(endangered(p, b, 0), true)
  p.dash = 4
  assert.equal(endangered(p, b, 0), false)
  p.dash = 0
  p.y += 1
  assert.equal(endangered(p, b, 0), false)
  assert.equal(dist(p, sites[0]), 6)
})
