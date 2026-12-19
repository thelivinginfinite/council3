// Combat is deterministic and independent of the scene, camera and UI.
export const CORE = { x: -17, z: 3 }
export const BATH = { x: -14, z: -6 }
export const SHOP = { x: -8, z: -8 }
export const PATH = [
  { x: 25, z: -13 }, { x: 21, z: -12 }, { x: 17, z: -9 },
  { x: 15, z: -5 }, { x: 12, z: -4 }, { x: 6, z: -4 },
  { x: 2, z: -3 }, { x: 0, z: 0 }, { x: -2, z: 3 },
  { x: -6, z: 4 }, { x: -13, z: 4 }, CORE,
]
export const PADS = [
  { x: 17, z: -3 }, { x: 6, z: -8 }, { x: 5, z: 1 },
  { x: -4, z: -2 }, { x: -4, z: 9 }, { x: -11, z: -0.5 }, { x: -11, z: 9 },
]

export const TOWERS = {
  bolt: { name: 'Bolt Spire', desc: 'Rapid bolts strike the leading goblin.', cost: 100, range: 7.2, damage: 22, interval: 0.78 },
  frost: { name: 'Frost Ward', desc: 'Chills a cluster for 2s, reducing speed by 40%.', cost: 125, range: 6.8, damage: 18, interval: 1.2 },
  blast: { name: 'Blast Forge', desc: 'Heavy shells hit all foes within 2.8 units.', cost: 155, range: 6.6, damage: 56, interval: 1.85 },
}

export const GEAR = [
  { name: 'Regular underwear', desc: 'Full movement speed. No absorption.', capacity: 3, speed: 1, leak: 1 },
  { name: 'Pull-up training pants', desc: '45% less buildup. 6% slower movement.', capacity: 2, speed: 0.94, leak: 0.55 },
  { name: 'Heavy-duty briefs', desc: '75% less buildup. 15% slower movement.', capacity: 1, speed: 0.85, leak: 0.25 },
]

export const SKILLS = {
  knight: [
    { name: 'Sun Cleave', cd: 7, range: 5, radius: 5, damage: 110,
      desc: 'Deal 110 damage to every foe within 5 units.' },
    { name: 'Rally', cd: 16, range: 9, radius: 9, relief: 60,
      desc: 'Nearby allies shed 60 fear and take 60% less damage for 6s.' },
    { name: 'Judgment', cd: 24, range: 10, radius: 4.5, damage: 300, stun: 2, remote: true,
      desc: 'Strike the nearest foe within 10 units for 300 area damage and stun for 2s.' },
  ],
  samurai: [
    { name: 'Crimson Arc', cd: 6, range: 5, radius: 5, damage: 95, slow: 4,
      desc: 'Strike foes within 5 units for 95 damage and slow for 4s.' },
    { name: 'Gale Step', cd: 14, range: 0, radius: 1.5, relief: 35,
      desc: 'Double attack speed and movement for 7s. Shed 35 fear.' },
    { name: 'Phoenix Dive', cd: 22, range: 7, radius: 7, damage: 220, stun: 2,
      desc: 'Deal 220 damage to all foes within 7 units and stun for 2s.' },
  ],
  mage: [
    { name: 'Chain Spark', cd: 8, range: 10, radius: 1.5, damage: 100, remote: true,
      desc: 'Lightning jumps between up to 5 foes for 100 damage each.' },
    { name: 'Winter Balm', cd: 15, range: 10, radius: 10, relief: 35,
      desc: 'Restore 45% health and remove 35 fear from allies within 10 units.' },
    { name: 'Astral Nova', cd: 26, range: 13, radius: 4.5, damage: 340, stun: 3, remote: true,
      desc: 'Blast the nearest foe within 13 units for 340 area damage and freeze for 3s.' },
  ],
}

const roster = {
  knight:  { name: 'Xenaria III', role: 'Knight', hp: 480, range: 2.6, leash: 2.5, damage: 38, interval: 0.96, speed: 6.5 },
  samurai: { name: 'Aya Koriki', role: 'Samurai', hp: 350, range: 3.3, leash: 2.6, damage: 32, interval: 0.72, speed: 7.3 },
  mage:    { name: 'Lyra', role: 'Arcanist', hp: 280, range: 8.3, leash: 0, damage: 45, interval: 1.36, speed: 6.2 },
  guard:   { name: 'City Guard', role: 'Guard', hp: 150, range: 2.3, leash: 2.0, damage: 12, interval: 1.2, speed: 5.8 },
}

const horde = {
  raider: { hp: 110, speed: 2.35, damage: 15, interval: 1.35, range: 2.1, bounty: 4, breach: 75 },
  archer: { hp: 85, speed: 1.95, damage: 18, interval: 1.65, range: 6.6, bounty: 5, breach: 70 },
  brute:  { hp: 250, speed: 1.78, damage: 28, interval: 1.55, range: 2.7, bounty: 8, breach: 140 },
  boss:   { hp: 1200, speed: 1.42, damage: 45, interval: 1.65, range: 3.5, bounty: 40, breach: 400 },
}

// Groups are separated by a brief lull. The last two assaults mix fast
// raiders with slow elites to force a choice of target for area spells.
const troops = { r: 'raider', a: 'archer', b: 'brute', K: 'boss' }
const waves = [
  'rrrrrr rrrrr',
  'rrarar rrarraa',
  'brrr arrbra rra',
  'rrarra brrba arrrra',
  'brrar Krrara rrbr',
  'rrrrr bbaarr rrbarrr bbr',
  'rabarr brrraa bbbra rrrarr',
  'brbaara rrbrb rrrrar bbarbr',
  'bbrrrar aarbrb rrrrraar bbrbrrr',
  'rrbrbra bbaarb Krraarrr brrbba rrarr',
]
export const WAVE_COUNT = waves.length

const clamp = (x, min = 0, max = 100) => Math.min(max, Math.max(min, x))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const lerp = (a, b, t) => a + (b - a) * t
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
const pos = ({ x, z }) => ({ x, z })
const supplies = () => GEAR.map(g => g.capacity)
const combatReady = a => !a.dead && (a.action === 'idle' || a.action === 'battle' || a.action === 'move')

// Travel along the road by distance, with eased bends and three lanes.
const road = [{ ...PATH[0], distance: 0 }]
for (let i = 0; i < PATH.length - 1; ++i) {
  const [a, b, c, d] = [-1, 0, 1, 2].map(n => PATH[clamp(i + n, 0, PATH.length - 1)])
  for (let j = 1; j <= 16; ++j) {
    const t = j / 16
    const curve = k => lerp(b[k], c[k], t * t * (3 - 2 * t))
      + 0.5 * t * (1 - t) * ((c[k] - a[k]) * (1 - t) - (d[k] - b[k]) * t)
    const p = { x: curve('x'), z: curve('z') }
    p.distance = road.at(-1).distance + dist(road.at(-1), p)
    road.push(p)
  }
}

function advance(u, dt) {
  u.distance += dt * u.speed * (u.slow > 0 ? 0.6 : 1)
  while (road[u.segment]?.distance < u.distance) u.segment++
  const a = road[u.segment - 1], b = road[u.segment]
  if (!b) return false
  const heading = face(a, b)
  const t = (u.distance - a.distance) / (b.distance - a.distance)
  u.x = lerp(a.x, b.x, t) + u.lane * Math.cos(heading)
  u.z = lerp(a.z, b.z, t) - u.lane * Math.sin(heading)
  u.yaw = heading
  u.moving = true
  return true
}

// A visibility graph lets units round the buildings and cross the bridge
// without snapping through scenery. Empty foundations also block movement.
const obstacles = [
  ...PADS.map(p => ({ ...p, radius: 1.42 })),
  ...[CORE, BATH, SHOP].map(p => ({ ...p, radius: 2.2 })),
]
function door(unit, place) {
  // Give each visitor room to stand on the steps instead of stacking units.
  const building = place === 'bath' ? BATH : SHOP
  const guard = unit.kind === 'guard'
  const offset = guard ? ((unit.id % 4) - 1.5) * 1.1 : [0, -1.2, 1.2][unit.id]
  return { x: building.x + offset, z: building.z + (guard ? 3.6 : 2.4) }
}
function clear(a, b) {
  if (b.x < -16 || b.x > 21 || b.z < -12 || b.z > 11) return false
  const dx = b.x - a.x, dz = b.z - a.z
  if (Math.min(a.x, b.x) < 11.4 && Math.max(a.x, b.x) > 7.6) {
    const enter = dx ? clamp((7.6 - a.x) / dx, 0, 1) : 0
    const exit = dx ? clamp((11.4 - a.x) / dx, 0, 1) : 1
    if (Math.max(Math.abs(4 + a.z + enter * dz), Math.abs(4 + a.z + exit * dz)) > 2.1) return false
  }
  const len2 = dx * dx + dz * dz
  for (const o of obstacles) {
    const t = len2 ? clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / len2, 0, 1) : 0
    if ((a.x + dx * t - o.x) ** 2 + (a.z + dz * t - o.z) ** 2 < o.radius ** 2) return false
  }
  return true
}
const waypoints = [
  { x: 7.5, z: -6 }, { x: 7.5, z: -2 }, { x: 11.5, z: -6 }, { x: 11.5, z: -2 },
]
for (const o of obstacles) {
  for (let i = 0; i < 10; ++i) {
    const angle = i * Math.PI / 5
    const x = o.x + (o.radius + 0.2) * Math.cos(angle)
    const z = o.z + (o.radius + 0.2) * Math.sin(angle)
    if (clear({ x, z }, { x, z })) waypoints.push({ x, z })
  }
}
const neighbors = waypoints.map(p => waypoints.flatMap((q, i) =>
  p !== q && clear(p, q) ? [{ i, length: dist(p, q) }] : []))

function route(a, b) {
  if (clear(a, b)) return [b]
  const costs = waypoints.map(p => clear(a, p) ? dist(a, p) : Infinity)
  const estimates = waypoints.map((p, i) => costs[i] + dist(p, b))
  const previous = []
  for (;;) {
    let current = -1, best = Infinity
    for (let i = 0; i < estimates.length; i++) {
      if (estimates[i] < best) {
        best = estimates[i]
        current = i
      }
    }
    if (current < 0) return []
    if (clear(waypoints[current], b)) {
      const path = [b]
      for (let j = current; j !== undefined; j = previous[j]) path.unshift(waypoints[j])
      return path
    }
    estimates[current] = Infinity
    for (const { i, length } of neighbors[current]) {
      const cost = costs[current] + length
      if (cost < costs[i]) {
        costs[i] = cost
        estimates[i] = cost + dist(waypoints[i], b)
        previous[i] = current
      }
    }
  }
}

function walk(a, point, dt) {
  const speed = a.speed * GEAR[a.gear].speed * (a.haste > 0 ? 2 : 1)
  const d = dist(a, point)
  if (d <= 0.01) return true
  a.moving = true
  a.yaw = face(a, point)
  const t = Math.min(1, dt * speed / d)
  a.x = lerp(a.x, point.x, t)
  a.z = lerp(a.z, point.z, t)
  return t === 1
}

function actor(id, kind, x, z) {
  const stats = roster[kind] || horde[kind]
  return {
    id, kind, x, z, ...stats, maxHp: stats.hp, yaw: roster[kind] ? 1 : -1,
    attack: 0, cast: 0, moving: false, dead: false, delay: 0, slow: 0, stun: 0,
    fear: 0, wet: 0, soil: 0, gear: 0, morale: 100, cleaning: false,
  }
}
function ally(id, kind, x, z) {
  return {
    ...actor(id, kind, x, z), home: { x, z }, action: 'idle', path: [],
    cd: [0, 0, 0], stock: supplies(), shield: 0, haste: 0, respawn: 0,
    wetDelay: 0, soilDelay: 0, service: 0,
  }
}
function tower(index, type, level = 1, spent = 0) {
  const t = TOWERS[type]
  return {
    ...PADS[index], type, level, spent, delay: 0, yaw: 0,
    range: t.range + (level - 1) * 0.65, interval: t.interval,
    damage: Math.round(t.damage * [0, 1, 1.65, 2.5][level]),
    cost: level === 3 ? 0 : Math.round(t.cost * level * 0.8),
    refund: Math.floor(spent * 0.7),
  }
}

function closest(origin, units, range, allowed = () => true) {
  let best
  for (const unit of units) {
    if (unit.dead || !allowed(unit)) continue
    const d = dist(origin, unit)
    if (d <= range) {
      best = unit
      range = d
    }
  }
  return best
}

function dispatch(a, destination, action) {
  const path = route(a, destination)
  if (!path.length) return false
  a.path = path
  a.action = action
  a.cleaning = false
  a.attack = 0
  return true
}

function animate(u, dt) {
  u.moving = false
  u.delay = Math.max(0, u.delay - dt)
  if (u.attack > 0) {
    u.attack += dt / 0.41
    if (u.attack >= 1) u.attack = 0
  }
  if (u.cast > 0) {
    u.cast += dt / 0.55
    if (u.cast >= 1) u.cast = 0
  }
}

export class Game {
  constructor() {
    this.phase = 'ready'
    this.wave = 1
    this.time = 0
    this.accumulator = 0
    this.kills = 0
    this.hp = this.maxHp = 1000
    this.gold = 280
    this.total = this.remaining = waves[0].replaceAll(' ', '').length
    this.events = []
    this.heroes = [
      ally(0, 'knight', -6, 3.4),
      ally(1, 'samurai', -1, 1.4),
      ally(2, 'mage', 0, -2.7),
    ]
    this.guards = [
      ally(3, 'guard', 12.4, -5.2), ally(4, 'guard', 13.7, -3.1),
      ally(5, 'guard', 5.8, -5.2), ally(6, 'guard', -10.5, 5.1),
    ]
    // One guard has used her last pull-up and will restock on her first trip.
    this.guards[0].stock[1] = 0
    this.allies = this.heroes.concat(this.guards)
    this.enemies = []
    this.nextId = this.allies.length
    this.pads = PADS
    this.towers = PADS.map((p, i) => i === 3 ? tower(i, 'bolt', 1, 100) : null)
    // Three scouts are visible on the bend during opening deployment.
    for (const distance of [11.1, 9.2, 11.7]) this.createEnemy('raider', distance)
  }

  get ended() { return this.phase === 'victory' || this.phase === 'defeat' }

  emit(type, unit, extra) {
    this.events.push({ type, unit, ...pos(unit), ...extra })
  }

  hero(ref) {
    if (Number.isInteger(ref)) return this.heroes[ref]
    return this.heroes.includes(ref) ? ref : undefined
  }

  startWave() {
    if (this.phase !== 'ready') return false
    this.phase = 'wave'
    this.queue = [...waves[this.wave - 1].slice(this.enemies.length)]
    this.spawnDelay = 0
    this.emit('wave', PATH[0], { wave: this.wave })
    return true
  }

  move(ref, x, z) {
    const h = this.hero(ref)
    if (this.ended || !h || h.dead || !Number.isFinite(x) || !Number.isFinite(z)) return false
    const p = { x: clamp(x, -16, 21), z: clamp(z, -12, 11) }
    if (!clear(p, p) || !dispatch(h, p, 'move')) return false
    h.home = p
    this.emit('move', h, p)
    return true
  }

  visit(ref, place) {
    const h = this.hero(ref)
    if (this.ended || !h || h.dead || (place !== 'bath' && place !== 'shop')) return false
    if (h.action === place) return false
    const action = place === 'bath' ? 'toBath' : 'toShop'
    const destination = door(h, place)
    if (!dispatch(h, destination, action)) return false
    this.emit('move', h, destination)
    return true
  }

  depart(ref) {
    const h = this.hero(ref)
    if (this.ended || !h || h.dead || combatReady(h)) return false
    return dispatch(h, h.home, 'move')
  }

  equip(ref, gear) {
    const h = this.hero(ref)
    if (this.ended || !h || h.action !== 'bath' || !Number.isInteger(gear) || !(h.stock[gear] > 0)) return false
    this.clean(h, gear)
    return true
  }

  clean(a, gear) {
    a.gear = gear
    a.stock[gear]--
    a.fear = a.wet = a.soil = a.wetDelay = a.soilDelay = 0
    a.hp = a.maxHp
    this.emit('clean', a)
    dispatch(a, a.home, 'move')
  }

  build(index, type) {
    if (this.ended || !Number.isInteger(index) || !PADS[index] || this.towers[index] || !Object.hasOwn(TOWERS, type)) return false
    const price = TOWERS[type].cost
    if (this.gold < price) return false
    this.gold -= price
    this.towers[index] = tower(index, type, 1, price)
    this.emit('build', this.towers[index], { index })
    return true
  }

  upgrade(index) {
    const t = this.towers[index]
    if (this.ended || !Number.isInteger(index) || !t?.cost || this.gold < t.cost) return false
    this.gold -= t.cost
    this.towers[index] = tower(index, t.type, t.level + 1, t.spent + t.cost)
    this.emit('build', this.towers[index], { index })
    return true
  }

  sell(index) {
    const t = this.towers[index]
    if (this.ended || !Number.isInteger(index) || !t) return false
    this.gold += t.refund
    this.towers[index] = null
    this.emit('sell', t, { index, amount: t.refund })
    return true
  }

  cast(ref, slot) {
    const h = this.hero(ref)
    if (this.ended || !h || !combatReady(h) || !Number.isInteger(slot) || h.cd[slot] !== 0) return false
    const mage = h.kind === 'mage'
    const samurai = h.kind === 'samurai'
    const skill = SKILLS[h.kind][slot]
    const { range, radius } = skill
    const target = slot !== 1 && this.phase === 'wave' && closest(h, this.enemies, range)
    if (!target && slot !== 1) return false
    const center = skill.remote ? target : h
    h.cd[slot] = skill.cd
    h.cast = 0.001
    if (target) h.yaw = face(h, target)
    this.emit('cast', h, { slot, tx: center.x, tz: center.z, radius })
    if (slot === 1) {
      if (samurai) h.haste = 7
      for (const u of this.allies) {
        if (!combatReady(u) || dist(u, h) > radius || (samurai && u !== h)) continue
        u.fear = clamp(u.fear - skill.relief)
        if (h.kind === 'knight') u.shield = 6
        if (mage) {
          const amount = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * 0.45))
          u.hp += amount
          if (amount > 0) this.emit('heal', u, { amount })
        }
      }
    } else if (slot === 0 && mage) {
      const struck = new Set()
      let source = h, next = target
      while (next && struck.size < 5) {
        this.emit('attack', source, { target: next, tx: next.x, tz: next.z, chain: true })
        this.hit(next, skill.damage)
        struck.add(next)
        source = next
        next = closest(source, this.enemies, 5, u => !struck.has(u))
      }
    } else {
      for (const u of this.enemies) {
        if (u.dead || dist(u, center) > radius) continue
        if (skill.slow) u.slow = Math.max(u.slow, skill.slow)
        if (skill.stun) u.stun = Math.max(u.stun, skill.stun)
        this.hit(u, skill.damage)
      }
    }
    return true
  }

  hit(u, amount) {
    const dealt = Math.min(u.hp, Math.round(amount * (u.shield > 0 ? 0.4 : 1)))
    u.hp -= dealt
    if (u.action && !u.shield) u.fear = clamp(u.fear + 6)
    this.emit('hit', u, { amount: dealt })
    if (u.hp > 0) return
    u.dead = true
    u.moving = false
    u.attack = u.cast = 0
    this.emit('death', u)
    if (u.bounty) {
      this.kills++
      this.remaining--
      this.gold += u.bounty
      this.emit('kill', u, { amount: u.bounty })
    } else {
      u.action = 'dead'
      u.respawn = u.kind === 'guard' ? 15 : 11
    }
  }

  attack(u, target, damage, interval) {
    u.delay = interval
    u.attack = 0.001
    this.emit('attack', u, { target, tx: target.x, tz: target.z })
    this.hit(target, damage)
  }

  fire(t, dt) {
    t.delay -= dt
    if (t.delay > 0) return
    let target
    for (const u of this.enemies) {
      if (!u.dead && (!target || u.distance > target.distance) && dist(t, u) <= t.range) target = u
    }
    if (!target) return
    t.yaw = face(t, target)
    this.attack(t, target, t.damage, t.interval)
    if (t.type === 'bolt') return
    const frost = t.type === 'frost'
    for (const u of this.enemies) {
      if (u.dead || dist(u, target) > (frost ? 2.2 : 2.8)) continue
      if (frost) u.slow = Math.max(2, u.slow)
      if (u !== target) this.hit(u, t.damage)
    }
  }

  spawn(dt) {
    if (!this.queue.length) return
    this.spawnDelay -= dt
    if (this.spawnDelay > 0) return
    const code = this.queue.shift()
    this.spawnDelay = 1.05 - 0.035 * this.wave
    if (code === ' ') return
    this.createEnemy(troops[code])
  }

  createEnemy(kind, distance = 0) {
    const u = actor(this.nextId++, kind, PATH[0].x, PATH[0].z)
    u.hp = u.maxHp = Math.round(u.hp * (1 + (this.wave - 1) * 0.23))
    u.damage = Math.round(u.damage * (1 + (this.wave - 1) * 0.1))
    u.distance = distance
    u.segment = 1
    u.lane = u.kind === 'boss' ? 0 : [-0.95, 0.95, 0][u.id % 3]
    advance(u, 0)
    u.moving = false
    this.enemies.push(u)
  }

  invade(u, dt) {
    animate(u, dt)
    u.slow = Math.max(0, u.slow - dt)
    u.stun = Math.max(0, u.stun - dt)
    if (u.stun > 0) return
    if (!advance(u, dt)) {
      u.dead = true
      this.hp = Math.max(0, this.hp - u.breach)
      this.remaining--
      this.emit('breach', u, { amount: u.breach })
      if (this.hp === 0) {
        this.phase = 'defeat'
        this.emit('defeat', CORE)
      }
      return
    }
    const target = closest(u, this.allies, u.range, combatReady)
    if (!target) return
    if (u.attack || !u.delay) u.yaw = face(u, target)
    if (!u.delay) this.attack(u, target, u.damage, u.interval)
  }

  composure(a, dt) {
    // Morale falls only when a nearby commander is visibly affected. Use
    // the strongest penalty, so standing by multiple commanders is viable.
    a.morale = 100
    for (const h of this.heroes) {
      if (h === a || !combatReady(h) || dist(h, a) > 6.5) continue
      const penalty = Math.min(40, h.wet * 0.3 + h.soil * 0.45)
      a.morale = Math.min(a.morale, 100 - Math.ceil(penalty))
    }
    let threat = 0
    if (this.phase === 'wave') {
      for (const u of this.enemies) {
        const boss = u.kind === 'boss'
        if (u.dead || dist(a, u) > (boss ? 11 : 8)) continue
        threat += boss ? 5 : u.kind === 'brute' ? 2 : 1
      }
    }
    const pressure = threat ? 5 + Math.min(15, 2.5 * threat) + (100 - a.morale) * 0.1 : -9
    a.fear = clamp(a.fear + dt * pressure * (a.shield && pressure > 0 ? 0.25 : 1))
    a.wetDelay = Math.max(0, a.wetDelay - dt)
    a.soilDelay = Math.max(0, a.soilDelay - dt)
    if (!threat) return
    const leak = GEAR[a.gear].leak
    if (a.fear >= 40 && a.wet < 100 && !a.wetDelay) {
      const amount = Math.min(100 - a.wet, leak * (12 + a.fear * 0.12))
      a.wet += amount
      a.wetDelay = 1.8
      this.emit('wet', a, { amount })
    }
    if (a.fear >= 70 && a.soil < 100 && !a.soilDelay) {
      const amount = Math.min(100 - a.soil, leak * (9 + a.fear * 0.11))
      a.soil += amount
      a.soilDelay = 2.2
      this.emit('soil', a, { amount })
    }
    if (a.kind === 'guard' && a.wet + a.soil >= 70 + (a.id % 3) * 15) {
      if (a.stock[1]) dispatch(a, door(a, 'bath'), 'toBath')
      else dispatch(a, door(a, 'shop'), 'toShop')
    }
  }

  travel(a, dt) {
    if (!walk(a, a.path[0], dt)) return
    a.path.shift()
    if (a.path.length) return
    if (a.action === 'toBath') {
      a.action = 'bath'
      a.cleaning = true
      a.service = 2.5
      this.emit('bath', a)
    } else if (a.action === 'toShop') {
      a.action = 'shop'
      a.service = 1.25
    } else {
      a.action = 'idle'
      a.yaw = 1
    }
  }

  service(a, dt) {
    a.service = Math.max(0, a.service - dt)
    if (a.service > 0) return
    if (a.action === 'shop') {
      a.stock = supplies()
      this.emit('shop', a)
      if (a.kind === 'guard') dispatch(a, door(a, 'bath'), 'toBath')
      else dispatch(a, a.home, 'move')
    } else if (a.kind === 'guard') {
      this.clean(a, 1)
    }
    // A commander waits at the bath for the player's gear selection.
  }

  defend(a, dt) {
    animate(a, dt)
    for (let i = 0; i < 3; ++i) a.cd[i] = Math.max(0, a.cd[i] - dt)
    a.shield = Math.max(0, a.shield - dt)
    a.haste = Math.max(0, a.haste - dt)
    if (a.dead) {
      a.respawn = Math.max(0, a.respawn - dt)
      if (a.respawn > 0) return
      a.dead = false
      a.fear = 0
      a.hp = a.maxHp
      a.x = -14.5
      a.z = 3
      dispatch(a, a.home, 'move')
      this.emit('respawn', a)
    }
    if (this.phase === 'ready') a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.07 * dt)
    if (combatReady(a)) this.composure(a, dt)
    if (a.path.length) {
      this.travel(a, dt)
      return
    }
    if (!combatReady(a)) {
      this.service(a, dt)
      return
    }
    const target = this.phase === 'wave' &&
      closest(a, this.enemies, a.range + a.leash, u => dist(a.home, u) <= a.range + a.leash)
    if (!target) {
      a.action = 'idle'
      if (dist(a.home, a) > 0.01) {
        if (clear(a, a.home)) walk(a, a.home, dt)
        else dispatch(a, a.home, 'move')
      }
      return
    }
    a.action = 'battle'
    a.yaw = face(a, target)
    const d = dist(a, target)
    if (d > a.range + 0.01) {
      const distance = d - a.range
      const p = { x: a.x + Math.sin(a.yaw) * distance, z: a.z + Math.cos(a.yaw) * distance }
      if (clear(a, p) && dist(a.home, p) <= a.leash + 0.01) walk(a, p, dt)
    } else if (!a.delay) {
      const interval = a.interval * (a.haste ? 0.5 : 1) * (a.fear >= 70 ? 1.25 : 1)
      this.attack(a, target, a.damage * a.morale / 100, interval)
    }
  }

  finishWave() {
    if (this.wave === WAVE_COUNT) {
      this.phase = 'victory'
      this.emit('victory', CORE)
      return
    }
    const amount = 45 + this.wave * 5
    this.gold += amount
    this.emit('clear', CORE, { wave: this.wave, amount })
    this.phase = 'ready'
    this.wave++
    this.total = this.remaining = waves[this.wave - 1].replaceAll(' ', '').length
  }

  tick(dt) {
    this.time += dt
    if (this.phase === 'wave') this.spawn(dt)
    for (const a of this.allies) this.defend(a, dt)
    if (this.phase !== 'wave') return
    for (const t of this.towers) if (t) this.fire(t, dt)
    for (const u of this.enemies) {
      if (!u.dead) this.invade(u, dt)
      if (this.ended) break
    }
    this.enemies = this.enemies.filter(u => !u.dead)
    if (!this.remaining && !this.ended) this.finishWave()
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return
    // Keep combat and cooldowns identical at different frame rates and speeds.
    this.accumulator += dt * 60
    const steps = Math.floor(this.accumulator + 1e-8)
    this.accumulator -= steps
    for (let i = 0; i < steps && !this.ended; ++i) this.tick(1 / 60)
  }
}
