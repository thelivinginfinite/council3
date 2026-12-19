import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BATH, CORE, Game, GEAR, PADS, SHOP, SKILLS, TOWERS, WAVE_COUNT } from '../src/game.js'

function until(game, condition, seconds = 20) {
  for (let i = 0; i < seconds * 60; i++) {
    if (condition()) return
    game.update(1 / 60)
  }
  assert.ok(condition(), 'Timed out waiting for simulation state')
}

test('scouts wait for the launch, even in range of a forward tower', () => {
  const game = new Game()
  const scouts = structuredClone(game.enemies)
  assert.ok(scouts.length > 0)
  assert.ok(game.build(0, 'frost'))
  game.update(15)
  assert.deepEqual(game.enemies, scouts)
  assert.ok(game.allies.every(u => u.fear === 0))
  assert.ok(game.startWave())
  assert.equal(game.startWave(), false)
  game.update(1)
  assert.ok(game.enemies.some(u => u.slow > 0))
  assert.equal(game.phase, 'wave')
})

test('commanders use the bridge and route around the towers and buildings', () => {
  const game = new Game()
  const hero = game.heroes[0]
  assert.equal(game.move(hero, 9, 3), false)
  for (const p of [...PADS, CORE, BATH, SHOP]) assert.equal(game.move(hero, p.x, p.z), false)
  for (const [x, z] of [[20, 10], [-15, -11], [19, -10], [-14, 8]]) {
    assert.ok(game.move(hero, x, z))
    let crossedBridge = false
    until(game, () => {
      if (hero.x > 8 && hero.x < 11) {
        assert.ok(Math.abs(hero.z + 4) < 2.6)
        crossedBridge = true
      }
      for (const p of PADS) assert.ok(Math.hypot(hero.x - p.x, hero.z - p.z) > 1.4)
      return hero.action === 'idle'
    })
    assert.ok(crossedBridge)
    assert.ok(Math.hypot(hero.x - x, hero.z - z) < 0.01)
  }
})

test('tower purchases, upgrades and refunds balance the treasury', () => {
  const game = new Game()
  const start = game.gold
  assert.equal(game.build(1, 'unknown'), false)
  assert.ok(game.build(1, 'blast'))
  assert.equal(game.build(1, 'bolt'), false)
  assert.equal(game.gold, start - TOWERS.blast.cost)
  assert.equal(game.build(2, 'blast'), false)
  const first = game.towers[1]
  assert.ok(game.upgrade(1))
  assert.equal(game.gold, start - TOWERS.blast.cost - first.cost)
  assert.ok(game.towers[1].damage > first.damage)
  assert.ok(game.towers[1].range > first.range)
  assert.equal(game.upgrade(1), false)
  const expected = game.gold + game.towers[1].refund
  assert.ok(game.sell(1))
  assert.equal(game.gold, expected)
  assert.equal(game.sell(1), false)
  assert.ok(game.build(1, 'bolt'))
})

test('exposure causes both conditions and nearby allies lose morale until cleanup', () => {
  const game = new Game()
  const [knight, samurai] = game.heroes
  game.startWave()
  until(game, () => game.phase === 'ready', 45)
  assert.ok(samurai.wet > 0 && samurai.soil > 0)
  assert.ok(knight.morale < 100)
  assert.equal(game.guards[0].morale, 100)
  assert.ok(game.visit(samurai, 'bath'))
  assert.ok(game.visit(game.heroes[2], 'bath'))
  until(game, () => samurai.action === 'bath')
  assert.equal(knight.morale, 100)
  assert.ok(samurai.cleaning)
  assert.equal(game.cast(samurai, 1), false)
  assert.ok(game.equip(samurai, 2))
  assert.equal(samurai.stock[2], 0)
  assert.equal(samurai.gear, 2)
  assert.equal(samurai.wet + samurai.soil + samurai.fear, 0)
  until(game, () => samurai.action === 'idle')
  assert.ok(Math.hypot(samurai.x - samurai.home.x, samurai.z - samurai.home.z) < 0.01)
})

test('gear has limited stock, pharmacy resupplies it and leaving a bath costs nothing', () => {
  const game = new Game()
  const h = game.heroes[0]
  const full = GEAR.map(g => g.capacity)
  assert.equal(game.equip(h, 2), false)
  for (const gear of [0, 1, 2]) {
    assert.ok(game.visit(h, 'bath'))
    until(game, () => h.action === 'bath')
    assert.ok(game.equip(h, gear))
    assert.equal(h.stock[gear], full[gear] - 1)
    assert.equal(h.gear, gear)
  }
  assert.ok(game.visit(h, 'bath'))
  until(game, () => h.action === 'bath')
  assert.equal(game.equip(h, 2), false)
  const before = h.stock.slice()
  assert.ok(game.depart(h))
  until(game, () => h.action === 'idle')
  assert.deepEqual(h.stock, before)
  assert.ok(game.visit(h, 'shop'))
  until(game, () => h.action === 'idle')
  assert.deepEqual(h.stock, full)
})

test('heavier protection reduces both meters under equal exposure', () => {
  const readings = GEAR.map((gear, i) => {
    const game = new Game()
    const h = game.heroes[2]
    game.visit(h, 'bath')
    until(game, () => h.action === 'bath')
    game.equip(h, i)
    until(game, () => h.action === 'idle')
    game.startWave()
    game.update(19)
    return [h.wet, h.soil]
  })
  for (const i of [0, 1]) {
    assert.ok(readings[0][i] > readings[1][i])
    assert.ok(readings[1][i] > readings[2][i])
    assert.ok(readings[2][i] > 0)
  }
})

test('a guard short on stock leaves combat, resupplies, changes and returns without orders', () => {
  const game = new Game()
  const guard = game.guards[0]
  game.startWave()
  until(game, () => guard.action === 'toShop')
  game.events.length = 0
  until(game, () => guard.action === 'move')
  const events = game.events.filter(e => e.unit === guard).map(e => e.type)
  assert.deepEqual(events, ['shop', 'bath', 'clean'])
  assert.equal(guard.wet + guard.soil, 0)
  assert.equal(guard.gear, 1)
  assert.equal(guard.stock[1], GEAR[1].capacity - 1)
  until(game, () => guard.action === 'idle')
  assert.ok(Math.hypot(guard.x - guard.home.x, guard.z - guard.home.z) < 0.01)
})

test('abilities require targets, activate buffs and respect cooldowns', () => {
  const game = new Game()
  const [knight, samurai, mage] = game.heroes
  assert.equal(game.cast(knight, 0), false)
  assert.equal(knight.cd[0], 0)
  game.startWave()
  assert.ok(game.cast(knight, 1))
  assert.ok(knight.shield > 0 && samurai.shield > 0)
  assert.equal(game.cast(knight, 1), false)
  assert.ok(game.cast(samurai, 1))
  assert.ok(samurai.haste > 0)
  game.update(5)
  assert.ok(game.cast(mage, 0))
  assert.equal(mage.cd[0], SKILLS.mage[0].cd)
  assert.ok(game.events.some(e => e.type === 'attack' && e.chain))
  assert.equal(game.cast(mage, 0), false)
  game.update(SKILLS.mage[0].cd + 0.1)
  assert.equal(mage.cd[0], 0)
})

test('frame rate and fast forward preserve combat outcomes', () => {
  const slow = new Game(), fast = new Game()
  slow.startWave()
  fast.startWave()
  for (let i = 0; i < 18 * 144; i++) slow.update(1 / 144)
  fast.update(18)
  assert.deepEqual(slow.enemies, fast.enemies)
  assert.deepEqual(slow.allies, fast.allies)
  assert.equal(slow.gold, fast.gold)
})

test('an unattended city falls and a new game resets all combat state', () => {
  const game = new Game()
  for (let i = 0; i < WAVE_COUNT && !game.ended; i++) {
    game.startWave()
    game.update(80)
  }
  assert.equal(game.hp, 0)
  assert.equal(game.phase, 'defeat')
  assert.ok(game.events.some(e => e.type === 'respawn'))
  assert.equal(game.startWave(), false)
  assert.equal(game.build(0, 'bolt'), false)
  const fresh = new Game()
  assert.equal(fresh.hp, fresh.maxHp)
  assert.equal(fresh.wave, 1)
  assert.equal(fresh.kills, 0)
  assert.equal(fresh.events.length, 0)
})

test('a combined defense can win all ten waves, including both bosses', () => {
  const game = new Game()
  let bosses = 0
  for (let wave = 1; wave <= WAVE_COUNT; wave++) {
    assert.equal(game.wave, wave)
    const plan = [[2, 'blast'], [1, 'frost'], [4, 'bolt'], [0, 'bolt'], [5, 'blast'], [6, 'frost']]
    for (const [i, type] of plan) if (!game.towers[i]) game.build(i, type)
    for (let level = 1; level < 3; level++) {
      for (const i of [2, 1, 3, 4, 0, 5, 6]) {
        if (game.towers[i]?.level === level) game.upgrade(i)
      }
    }
    assert.ok(game.startWave())
    for (let i = 0; game.phase === 'wave' && i < 320; ++i) {
      game.update(0.25)
      for (const h of game.heroes) {
        if (h.fear > 60 || h.hp < 0.8 * h.maxHp) game.cast(h, 1)
        game.cast(h, 0)
        game.cast(h, 2)
      }
    }
    assert.equal(game.phase, wave === WAVE_COUNT ? 'victory' : 'ready')
    bosses += game.events.filter(e => e.type === 'kill' && e.unit.kind === 'boss').length
    game.events.length = 0
    game.update(5)
  }
  assert.equal(bosses, 2)
  assert.equal(game.remaining, 0)
  assert.ok(game.hp > 0)
  assert.equal(game.startWave(), false)
})
