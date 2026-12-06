// The expedition's rules and state, with no drawing in it: ship flight with fuel
// gravity slingshots, planet landings and rover surface runs, anomaly events,
// the discovery codex, tech upgrades and the 12-core win. step() advances one
// fixed step and returns what happened as bit flags for sound and announcements.
import { MAP, ROVER, SHIP, WORLD } from './config.js';
import { ANOMALIES, TECH, buildBadges, buildCodex, buildStars, buildUniverse, countBadges } from './data.js';
import { createRandom } from './random.js';

export const EVENT_SLINGSHOT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_ALARM = 4;
export const EVENT_LAND = 8;
export const EVENT_BUY = 16;
export const EVENT_CORE = 32;
export const EVENT_END = 64;

export const MODE_MAP = 'map';
export const MODE_SURFACE = 'surface';
export const MODE_CODEX = 'codex';
export const MODE_FAIL = 'fail';
export const MODE_WIN = 'win';

const SURFACE = { x: 40, y: 110, width: 860, height: 560 };

export function createWorld(random) {
  const universe = buildUniverse(random);
  const codex = buildCodex();
  const badges = buildBadges();
  const stars = buildStars(createRandom(777));

  const state = {
    mode: MODE_MAP,
    time: 0,
    galaxies: universe.galaxies,
    planets: universe.planets,
    stations: universe.stations,
    stars,
    codex,
    badges,
    ship: { x: 480, y: 700, vx: 0, vy: 0, angle: -0.6, thrust: false, trail: [] },
    waypoint: null,
    camera: { x: 480, y: 620, zoom: 0.82 },
    fuel: 100,
    fuelMax: 100,
    shield: 100,
    shieldMax: 100,
    ore: 0,
    ice: 0,
    sample: 0,
    landed: new Set(),
    visitedGalaxies: new Set([0]),
    cores: new Set(),
    codexUnlocked: new Set(),
    newCodex: null,
    techOwned: new Set(),
    log: [],
    floaters: [],
    particles: [],
    anomaly: null,
    anomalyTimer: 16,
    front: { x: -500, speed: 55, inside: false, overhead: false, eta: 99, cycle: 0 },
    salvage: [],
    salvageGot: 0,
    score: 0,
    riderUntil: -1,
    anomalyCount: 0,
    slingCooldown: new Map(),
    lastSlingshot: null,
    lastRefund: 0,
    fuelRefillFlash: 0,
    shieldFlash: 0,
    nearPlanet: null,
    nearStation: null,
    surface: null,
    rover: { x: 0, y: 0, angle: 0, moving: false },
    stats: { landings: 0, slingshots: 0, cores: 0, codex: 0, anomalies: 0, pickups: 0, tech: 0, galaxies: 1, distance: 0, resources: 0, salvage: 0 },
    badgesEarned: 0,
    failReason: '',
    dockedStation: null,
  };

  function refreshBadges() {
    state.stats.cores = state.cores.size;
    state.stats.codex = state.codexUnlocked.size;
    state.stats.tech = state.techOwned.size;
    state.stats.galaxies = state.visitedGalaxies.size;
    state.badgesEarned = countBadges(badges, state.stats);
  }

  function addLog(text, kind = 'info') {
    state.log.unshift({ text, kind, at: state.time });
    if (state.log.length > 40) state.log.length = 40;
  }

  function addFloater(x, y, text, color, size = 40, space = 'world') {
    state.floaters.push({ x, y, text, color, size, space, age: 0, life: 1.6 });
    if (state.floaters.length > 14) state.floaters.shift();
  }

  function burst(x, y, color, count = 14, space = 'world') {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const sp = 40 + random() * 150;
      state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: 0.5 + random() * 0.6, color, space });
    }
  }

  function reset() {
    const start = state.planets[1];
    state.mode = MODE_MAP;
    state.time = 0;
    state.ship.x = start.x - 260;
    state.ship.y = start.y + 150;
    state.ship.vx = 60;
    state.ship.vy = -30;
    state.ship.angle = -0.5;
    state.ship.trail = [];
    state.waypoint = null;
    state.fuel = 100;
    state.fuelMax = 100;
    state.shield = 100;
    state.shieldMax = 100;
    state.ore = 0;
    state.ice = 0;
    state.sample = 0;
    state.landed.clear();
    state.visitedGalaxies = new Set([0]);
    state.cores.clear();
    state.codexUnlocked.clear();
    state.newCodex = null;
    state.techOwned.clear();
    state.log = [];
    state.floaters = [];
    state.particles = [];
    state.anomaly = null;
    state.anomalyTimer = 16;
    state.front = { x: -500, speed: 55, inside: false, overhead: false, eta: 99, cycle: 0 };
    state.salvageGot = 0;
    state.score = 0;
    state.riderUntil = -1;
    spawnSalvage();
    state.anomalyCount = 0;
    state.slingCooldown.clear();
    state.lastSlingshot = null;
    state.fuelRefillFlash = 0;
    state.shieldFlash = 0;
    state.nearPlanet = null;
    state.nearStation = null;
    state.surface = null;
    state.stats = { landings: 0, slingshots: 0, cores: 0, codex: 0, anomalies: 0, pickups: 0, tech: 0, galaxies: 1, distance: 0, resources: 0, salvage: 0 };
    state.failReason = '';
    state.dockedStation = null;
    addLog('Expedition launched — chart all 12 galaxy cores!', 'good');
    addLog('Skim a gravity ring to slingshot: +speed, +fuel.', 'info');
    refreshBadges();
    updateCamera(1);
  }

  function gravityRing(planet) {
    return planet.r * 2.7;
  }

  function hasTech(id) {
    return state.techOwned.has(id);
  }

  function triggerSlingshot(planet, dist, events) {
    const ring = gravityRing(planet);
    const closeness = 1 - (dist - planet.r) / Math.max(1, ring - planet.r);
    let pct = Math.round(20 + closeness * 35);
    if (hasTech('tuner')) pct += 10;
    const ship = state.ship;
    const rx = (ship.x - planet.x) / dist;
    const ry = (ship.y - planet.y) / dist;
    let tx = -ry;
    let ty = rx;
    if (tx * ship.vx + ty * ship.vy < 0) { tx = -tx; ty = -ty; }
    const speed = Math.hypot(ship.vx, ship.vy);
    const boosted = Math.max(speed, 130) * (1 + pct / 100);
    ship.vx = tx * boosted;
    ship.vy = ty * boosted;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    const refund = SHIP.slingshotFuel + pct * 0.22;
    state.fuel = Math.min(state.fuelMax, state.fuel + refund);
    state.fuelRefillFlash = 1;
    state.lastRefund = Math.round(refund);
    state.lastSlingshot = { planetId: planet.id, pct, age: 0, x: ship.x, y: ship.y };
    state.slingCooldown.set(planet.id, state.time + SHIP.slingshotCooldown);
    state.stats.slingshots += 1;
    addFloater(ship.x, ship.y - 102, `SLINGSHOT +${pct}%`, '#e05d00', 48);
    addFloater(ship.x + 190, ship.y - 58, `+${Math.round(refund)} FUEL`, '#1fae54', 34);
    burst(ship.x, ship.y, '#ffb03a', 16);
    addLog(`Slingshot around ${planet.name}: +${pct}% speed, +${Math.round(refund)} fuel.`, 'good');
    // Storm-rider eligibility is judged at the skim moment, before the
    // pushback below moves the front away from the ship.
    const nearFront = ship.x < state.front.x + 140;
    if (state.front.inside) {
      state.front.x -= 420;
      state.front.inside = false;
      addLog('Slingshot outran the storm front: +8s of clear sky!', 'good');
    }
    // Storm-rider: a slingshot skimmed along the front's edge doubles
    // expedition score for 12 s — the front is a scoring lane, not just a threat.
    if (nearFront) {
      state.riderUntil = state.time + 12;
      addFloater(ship.x + 70, ship.y - 154, 'STORM RIDER ×2', '#c98a00', 42);
      addLog('Storm-rider slingshot: expedition score ×2 for 12s!', 'good');
    }
    state.score += state.time < state.riderUntil ? 20 : 10;
    if (state.anomaly) {
      addLog(`Escaped the ${state.anomaly.type.name.toLowerCase()} by slingshot!`, 'good');
      state.anomaly = null;
      state.stats.anomalies += 1;
      state.anomalyTimer = 20 + random() * 14;
    }
    refreshBadges();
    return events | EVENT_SLINGSHOT;
  }

  // The storm front: a wall of weather sweeping the chart left → right.
  // Behind its line the shield drains; slingshots buy time by outrunning it,
  // stations block it entirely. It never stops — route choice is time choice.
  function tickFront(dt) {
    const f = state.front;
    f.x += f.speed * dt;
    if (f.x > WORLD.width + 240) {
      f.x = -500;
      f.cycle += 1;
      f.speed += 3;
      f.inside = false;
      f.overhead = false;
      spawnSalvage();
      addLog('Storm front passed — skies clear… for now.', 'info');
      addLog('New salvage beacons lit in the storm zone.', 'info');
    }
    const refX = state.mode === MODE_SURFACE && state.surface ? state.surface.planet.x : state.ship.x;
    f.eta = Math.max(0, (refX - f.x) / f.speed);
    return f;
  }

  // Salvage beacons: high-value cores that can only be recovered while the
  // front's weather covers them (inside the storm zone, shield draining).
  // A fresh set lights each front cycle, so the risky dive is always on the
  // chart: dive in, grab the core, slingshot out before the shield fails.
  function spawnSalvage() {
    state.salvage = [];
    for (let i = 0; i < 6; i += 1) {
      state.salvage.push({
        x: 520 + i * 560 + random() * 240,
        y: 360 + (i % 3) * 640 + random() * 200,
        taken: false,
      });
    }
  }

  function spawnAnomaly() {
    const type = ANOMALIES[state.anomalyCount % ANOMALIES.length];
    state.anomalyCount += 1;
    state.anomaly = {
      type,
      x: state.ship.x + (random() - 0.5) * 240,
      y: state.ship.y + (random() - 0.5) * 240,
      r: 270,
      age: 0,
      dur: 16,
    };
    addLog(`⚠ ${type.name} detected nearby!`, 'bad');
    addFloater(state.ship.x, state.ship.y - 90, type.name, '#d92b2b', 42);
    return EVENT_ALARM;
  }

  function unlockCodex(planet) {
    const idx = planet.codexIdx;
    if (!state.codexUnlocked.has(idx)) {
      state.codexUnlocked.add(idx);
      state.newCodex = codex[idx];
      addLog(`New ${codex[idx].kind.toLowerCase()} logged: ${codex[idx].name}!`, 'good');
      refreshBadges();
      return true;
    }
    return false;
  }

  function buildSurface(planet) {
    const rng = createRandom(planet.seed + 41);
    const lander = { x: SURFACE.x + 70, y: SURFACE.y + SURFACE.height - 60 };
    const ruin = { x: SURFACE.x + SURFACE.width - 210, y: SURFACE.y + 190, visited: false };
    const coreNode = planet.core && !state.cores.has(planet.galaxy)
      ? { x: SURFACE.x + SURFACE.width / 2 + 40, y: SURFACE.y + 140, taken: false }
      : null;
    const hazards = [];
    for (let i = 0; i < 3; i += 1) {
      let hx = 0;
      let hy = 0;
      let hr = 60;
      for (let tries = 0; tries < 60; tries += 1) {
        hx = SURFACE.x + 140 + rng() * (SURFACE.width - 280);
        hy = SURFACE.y + 120 + rng() * (SURFACE.height - 240);
        hr = 52 + rng() * 26;
        if (hazards.some((h) => Math.hypot(h.x - hx, h.y - hy) < 200)) continue;
        if (coreNode && Math.hypot(coreNode.x - hx, coreNode.y - hy) < hr + 80) continue;
        if (Math.hypot(ruin.x - hx, ruin.y - hy) < hr + 90) continue;
        if (Math.hypot(lander.x - hx, lander.y - hy) < hr + 80) continue;
        break;
      }
      hazards.push({ x: hx, y: hy, r: hr });
    }
    const clearOf = (x, y) => {
      if (x > 725 && y < 218) return false; // minimap corner
      if (Math.hypot(x - ruin.x, y - ruin.y) < 115) return false;
      if (Math.hypot(x - lander.x, y - lander.y) < 100) return false;
      if (coreNode && Math.hypot(x - coreNode.x, y - coreNode.y) < 125) return false;
      for (const h of hazards) if (Math.hypot(x - h.x, y - h.y) < h.r + 72) return false;
      return true;
    };
    const nodes = [];
    const kinds = ['ore', 'ice', 'sample'];
    for (let i = 0; i < 12; i += 1) {
      let best = { x: SURFACE.x + 200, y: SURFACE.y + 200 };
      let bestScore = -Infinity;
      for (let tries = 0; tries < 140; tries += 1) {
        const x = SURFACE.x + 70 + rng() * (SURFACE.width - 140);
        const y = SURFACE.y + 70 + rng() * (SURFACE.height - 140);
        let score = 999;
        if (x > 725 && y < 218) score = 0;
        score = Math.min(score, Math.hypot(x - ruin.x, y - ruin.y) - 115);
        score = Math.min(score, Math.hypot(x - lander.x, y - lander.y) - 100);
        if (coreNode) score = Math.min(score, Math.hypot(x - coreNode.x, y - coreNode.y) - 125);
        for (const h of hazards) score = Math.min(score, Math.hypot(x - h.x, y - h.y) - h.r - 72);
        for (const n of nodes) score = Math.min(score, Math.hypot(x - n.x, y - n.y) - 92);
        if (score > bestScore) { bestScore = score; best = { x, y }; }
        if (score >= 0) break;
      }
      nodes.push({
        x: best.x, y: best.y,
        kind: kinds[i % 3],
        amount: 6 + Math.floor(rng() * 14),
        taken: false,
        wobble: rng() * Math.PI * 2,
      });
    }
    // One surface node is a salvage core: the farthest from the lander, so
    // grabbing it is a race against the front's ETA (double points late).
    let salvageNode = null;
    let salvageDist = -1;
    for (const n of nodes) {
      const d = Math.hypot(n.x - lander.x, n.y - lander.y);
      if (d > salvageDist) { salvageDist = d; salvageNode = n; }
    }
    if (salvageNode) salvageNode.salvage = true;
    return {
      planet,
      nodes,
      hazards,
      lander,
      ruin,
      coreNode,
      craters: Array.from({ length: 9 }, () => ({ x: SURFACE.x + rng() * SURFACE.width, y: SURFACE.y + rng() * SURFACE.height, r: 14 + rng() * 30 })),
      deco: Array.from({ length: 18 }, () => ({ x: SURFACE.x + 30 + rng() * (SURFACE.width - 60), y: SURFACE.y + 30 + rng() * (SURFACE.height - 60), s: 6 + rng() * 9 })),
    };
  }

  function land(planet) {
    state.mode = MODE_SURFACE;
    state.surface = buildSurface(planet);
    state.rover.x = state.surface.lander.x + 56;
    state.rover.y = state.surface.lander.y;
    state.rover.angle = 0;
    state.waypoint = null;
    if (!state.landed.has(planet.id)) {
      state.landed.add(planet.id);
      state.stats.landings += 1;
      state.visitedGalaxies.add(planet.galaxy);
      unlockCodex(planet);
    }
    addLog(`Landed on ${planet.name} (${planet.biome.name}). Drive the rover!`, 'info');
    refreshBadges();
    return EVENT_LAND;
  }

  function dock(station) {
    state.mode = MODE_CODEX;
    state.dockedStation = station;
    state.fuel = state.fuelMax;
    state.shield = state.shieldMax;
    if (state.anomaly) {
      state.anomaly = null;
      state.stats.anomalies += 1;
      state.anomalyTimer = 22;
    }
    addLog(`Docked at ${station.name}: fuel & shield restored.`, 'good');
    refreshBadges();
    return EVENT_LAND;
  }

  function buyTech(index) {
    const tech = TECH[index];
    if (!tech || state.techOwned.has(tech.id)) return 0;
    for (const [res, amt] of Object.entries(tech.cost)) if (state[res] < amt) return 0;
    for (const [res, amt] of Object.entries(tech.cost)) state[res] -= amt;
    state.techOwned.add(tech.id);
    if (tech.id === 'tank') { state.fuelMax += 50; state.fuel += 50; }
    if (tech.id === 'shield') { state.shieldMax += 50; state.shield += 50; }
    addLog(`Tech installed: ${tech.name} (${tech.desc}).`, 'good');
    refreshBadges();
    return EVENT_BUY;
  }

  function updateCamera(snap = 0) {
    const halfW = MAP.width / state.camera.zoom / 2;
    const halfH = MAP.height / state.camera.zoom / 2;
    const tx = Math.min(WORLD.width - halfW, Math.max(halfW, state.ship.x));
    const ty = Math.min(WORLD.height - halfH, Math.max(halfH, state.ship.y));
    if (snap) { state.camera.x = tx; state.camera.y = ty; }
    else {
      state.camera.x += (tx - state.camera.x) * 0.12;
      state.camera.y += (ty - state.camera.y) * 0.12;
    }
  }

  function ageEffects(dt) {
    for (const f of state.floaters) f.age += dt;
    state.floaters = state.floaters.filter((f) => f.age < f.life);
    for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
    state.particles = state.particles.filter((p) => p.age < p.life);
    if (state.lastSlingshot) state.lastSlingshot.age += dt;
    state.fuelRefillFlash = Math.max(0, state.fuelRefillFlash - dt * 0.5);
    state.shieldFlash = Math.max(0, state.shieldFlash - dt * 0.7);
  }

  function fail(reason) {
    state.mode = MODE_FAIL;
    state.failReason = reason;
    addLog(reason, 'bad');
    return EVENT_END;
  }

  function stepMap(dt, input) {
    let events = 0;
    const ship = state.ship;
    let ax = 0;
    let ay = 0;
    if (input.dx !== 0 || input.dy !== 0) {
      ax = input.dx * SHIP.accel;
      ay = input.dy * SHIP.accel;
      state.waypoint = null;
    } else if (state.waypoint) {
      const dx = state.waypoint.x - ship.x;
      const dy = state.waypoint.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 58) state.waypoint = null;
      else { ax = (dx / d) * SHIP.accel; ay = (dy / d) * SHIP.accel; }
    }
    ship.thrust = ax !== 0 || ay !== 0;

    // Gravity wells pull, and crossing a ring at speed slingshots.
    state.nearPlanet = null;
    for (const planet of state.planets) {
      const dx = planet.x - ship.x;
      const dy = planet.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const ring = gravityRing(planet);
      if (dist < planet.r + 46 && state.nearPlanet === null) state.nearPlanet = planet;
      if (dist < ring && dist > 1) {
        const pull = SHIP.gravityPull * (1 - dist / ring) + 18;
        ax += (dx / dist) * pull;
        ay += (dy / dist) * pull;
        const speed = Math.hypot(ship.vx, ship.vy);
        const cooled = (state.slingCooldown.get(planet.id) ?? 0) <= state.time;
        if (dist > planet.r + 8 && speed > 55 && cooled) events = triggerSlingshot(planet, dist, events);
      }
      if (dist < planet.r + 10 && dist > 0.01) {
        // Slide around the surface: kill the inward radial velocity, keep the tangential part.
        ship.x = planet.x - (dx / dist) * (planet.r + 10);
        ship.y = planet.y - (dy / dist) * (planet.r + 10);
        const rx = -dx / dist;
        const ry = -dy / dist;
        const radial = ship.vx * rx + ship.vy * ry;
        if (radial < 0) { ship.vx -= radial * rx; ship.vy -= radial * ry; }
        ship.vx *= 0.85;
        ship.vy *= 0.85;
      }
    }
    state.nearStation = null;
    for (const station of state.stations) {
      if (Math.hypot(station.x - ship.x, station.y - ship.y) < 58) { state.nearStation = station; break; }
    }

    const drag = state.anomaly && Math.hypot(state.anomaly.x - ship.x, state.anomaly.y - ship.y) < state.anomaly.r
      ? state.anomaly.type.drag : 0;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    const damp = Math.exp(-(0.35 + drag) * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const maxSpeed = SHIP.maxSpeed * (hasTech('engine') ? 1.25 : 1) * (state.lastSlingshot && state.lastSlingshot.age < 1.2 ? 1.6 : 1);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed) { ship.vx = (ship.vx / speed) * maxSpeed; ship.vy = (ship.vy / speed) * maxSpeed; }
    ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x + ship.vx * dt));
    ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y + ship.vy * dt));
    if (speed > 8) ship.angle = Math.atan2(ship.vy, ship.vx);
    state.stats.distance += (speed * dt) / 10;
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 42) ship.trail.shift();

    // Straight flight burns fuel; drifting on momentum is cheaper but still costs.
    const drain = (ship.thrust ? SHIP.fuelDrainBase : 0.35) + speed * SHIP.fuelDrainSpeed;
    state.fuel -= drain * dt;
    if (state.anomaly && Math.hypot(state.anomaly.x - ship.x, state.anomaly.y - ship.y) < state.anomaly.r) {
      state.fuel -= state.anomaly.type.fuelDrain * dt;
    }
    if (hasTech('repair') && !state.anomaly) state.shield = Math.min(state.shieldMax, state.shield + 1.6 * dt);

    // Anomalies.
    if (!state.anomaly) {
      state.anomalyTimer -= dt;
      if (state.anomalyTimer <= 0) events |= spawnAnomaly();
    } else {
      state.anomaly.age += dt;
      const inside = Math.hypot(state.anomaly.x - ship.x, state.anomaly.y - ship.y) < state.anomaly.r;
      if (inside) {
        state.shield -= state.anomaly.type.shieldDrain * dt;
        state.shieldFlash = 1;
        if (random() < 0.3) burst(ship.x, ship.y, '#ffb03a', 2);
      } else if (state.anomaly.age > 2) {
        addLog(`Outran the ${state.anomaly.type.name.toLowerCase()}.`, 'good');
        state.anomaly = null;
        state.stats.anomalies += 1;
        state.anomalyTimer = 20 + random() * 14;
        refreshBadges();
      }
      if (state.anomaly && state.anomaly.age > state.anomaly.dur) {
        addLog(`The ${state.anomaly.type.name.toLowerCase()} dissipated.`, 'info');
        state.anomaly = null;
        state.anomalyTimer = 20 + random() * 14;
      }
    }

    // Storm front pressure.
    tickFront(dt);
    {
      const f = state.front;
      const inside = ship.x < f.x;
      if (inside && !f.inside) {
        f.inside = true;
        addLog('⚠ Storm front overtook you — slingshot or dock!', 'bad');
        events |= EVENT_ALARM;
      }
      if (!inside && f.inside) {
        f.inside = false;
        addLog('Outran the storm front.', 'good');
      }
      if (inside) {
        state.shield -= 7 * dt;
        state.fuel -= 1.5 * dt;
        state.shieldFlash = 1;
        if (random() < 0.3) burst(ship.x, ship.y, '#ff7a1a', 2);
      }
    }

    // Salvage recovery: beacons pay out only inside the storm zone.
    {
      const f = state.front;
      for (const b of state.salvage) {
        if (b.taken) continue;
        if (b.x < f.x + 60 && ship.x < f.x && Math.hypot(b.x - ship.x, b.y - ship.y) < 54) {
          b.taken = true;
          state.salvageGot += 1;
          state.stats.salvage += 1;
          const pts = state.time < state.riderUntil ? 80 : 40;
          state.score += pts;
          state.fuel = Math.min(state.fuelMax, state.fuel + 18);
          addFloater(b.x, b.y - 42, `SALVAGE +${pts}`, '#c98a00', 42);
          burst(b.x, b.y, '#ffd968', 16);
          addLog(`Salvage core recovered from the storm zone (+${pts})!`, 'good');
          events |= EVENT_PICKUP;
          refreshBadges();
        }
      }
    }

    if (input.interact) {
      if (state.nearStation) events |= dock(state.nearStation);
      else if (state.nearPlanet) events |= land(state.nearPlanet);
    }

    if (state.fuel <= 0) { state.fuel = 0; return fail('Out of fuel — the ship drifts in the dark between stars.'); }
    if (state.shield <= 0) { state.shield = 0; return fail('Shield collapsed — the hull could not hold.'); }
    updateCamera();
    return events;
  }

  function stepSurface(dt, input) {
    let events = 0;
    const surf = state.surface;
    const rover = state.rover;
    const speed = ROVER.speed * (hasTech('wheels') ? 1.4 : 1);
    rover.moving = input.dx !== 0 || input.dy !== 0;
    if (rover.moving) rover.angle = Math.atan2(input.dy, input.dx);
    rover.x = Math.min(SURFACE.x + SURFACE.width - 20, Math.max(SURFACE.x + 20, rover.x + input.dx * speed * dt));
    rover.y = Math.min(SURFACE.y + SURFACE.height - 20, Math.max(SURFACE.y + 20, rover.y + input.dy * speed * dt));

    // The front keeps coming while you drill: overhead means shield drain.
    tickFront(dt);
    {
      const f = state.front;
      const overhead = surf.planet.x < f.x;
      if (overhead && !f.overhead) {
        f.overhead = true;
        addLog('⚠ Storm front overhead — return to the ship!', 'bad');
        events |= EVENT_ALARM;
      }
      if (!overhead) f.overhead = false;
      if (overhead) {
        state.shield -= 4 * dt;
        state.shieldFlash = 1;
        if (random() < 0.25) burst(rover.x, rover.y, '#ff7a1a', 2, 'surface');
      }
    }

    for (const node of surf.nodes) {
      if (node.taken) continue;
      if (Math.hypot(node.x - rover.x, node.y - rover.y) < 30) {
        node.taken = true;
        const amount = Math.round(node.amount * (hasTech('scoop') ? 1.5 : 1));
        state[node.kind] += amount;
        state.stats.pickups += 1;
        state.stats.resources += amount;
        const label = node.kind.toUpperCase();
        const color = node.kind === 'ore' ? '#c96a00' : node.kind === 'ice' ? '#0b7ea4' : '#7a3fd1';
        addFloater(node.x, node.y - 26, `+${amount} ${label}`, color, 38, 'surface');
        burst(node.x, node.y, color, 10, 'surface');
        if (node.salvage) {
          const pts = state.front.eta < 15 ? 120 : 60;
          state.score += pts;
          state.salvageGot += 1;
          state.stats.salvage += 1;
          addFloater(node.x, node.y - 66, `SALVAGE +${pts}`, '#c98a00', 40, 'surface');
          burst(node.x, node.y, '#ffd968', 14, 'surface');
          addLog(`Salvage core secured on ${surf.planet.name} (+${pts})!`, 'good');
        }
        addLog(`Rover collected +${amount} ${label.toLowerCase()} on ${surf.planet.name}.`, 'info');
        events |= EVENT_PICKUP;
        refreshBadges();
      }
    }

    if (surf.coreNode && !surf.coreNode.taken && Math.hypot(surf.coreNode.x - rover.x, surf.coreNode.y - rover.y) < 34) {
      surf.coreNode.taken = true;
      state.cores.add(surf.planet.galaxy);
      const bonus = hasTech('resonator') ? 20 : 8;
      state.sample += bonus;
      state.stats.resources += bonus;
      addFloater(surf.coreNode.x, surf.coreNode.y - 40, 'GALAXY CORE CHARTED!', '#c98a00', 44, 'surface');
      addLog(`★ Galaxy core charted: ${state.galaxies[surf.planet.galaxy].name} (${state.cores.size}/12)!`, 'good');
      burst(surf.coreNode.x, surf.coreNode.y, '#f2b01e', 26, 'surface');
      events |= EVENT_CORE;
      refreshBadges();
      if (state.cores.size >= 12) {
        state.mode = MODE_WIN;
        return events | EVENT_END;
      }
    }

    if (!surf.ruin.visited && Math.hypot(surf.ruin.x - rover.x, surf.ruin.y - rover.y) < 44) {
      surf.ruin.visited = true;
      state.sample += 10;
      state.stats.resources += 10;
      addFloater(surf.ruin.x, surf.ruin.y - 40, '+10 SAMPLE — RUIN', '#7a3fd1', 34, 'surface');
      addLog(`Ancient ruin surveyed on ${surf.planet.name}: +10 samples.`, 'good');
      unlockCodex(surf.planet);
      events |= EVENT_PICKUP;
    }

    for (const hazard of surf.hazards) {
      if (Math.hypot(hazard.x - rover.x, hazard.y - rover.y) < hazard.r) {
        state.shield -= (hasTech('wheels') ? 6 : 12) * dt;
        state.shieldFlash = 1;
        if (random() < 0.25) burst(rover.x, rover.y, '#e5534b', 2, 'surface');
      }
    }
    if (state.shield <= 0) { state.shield = 0; return fail('The rover\'s shield failed on the surface.'); }

    const nearLander = Math.hypot(surf.lander.x - rover.x, surf.lander.y - rover.y) < 56;
    if (input.interact && nearLander) {
      state.mode = MODE_MAP;
      state.ship.x = surf.planet.x + surf.planet.r + 40;
      state.ship.y = surf.planet.y;
      state.ship.vx = 40;
      state.ship.vy = 0;
      state.surface = null;
      addLog(`Lifted off from ${surf.planet.name}.`, 'info');
      updateCamera(1);
      events |= EVENT_LAND;
    }
    return events;
  }

  /**
   * One fixed step. input: {dx, dy, interact, codex, buy} where buy is a tech
   * index or -1. Returns EVENT_* flags.
   */
  function step(dt, input) {
    state.time += dt;
    let events = 0;
    ageEffects(dt);
    if (state.mode === MODE_MAP) {
      if (input.codex) { state.mode = MODE_CODEX; state.dockedStation = null; }
      else events |= stepMap(dt, input);
    } else if (state.mode === MODE_SURFACE) {
      events |= stepSurface(dt, input);
    } else if (state.mode === MODE_CODEX) {
      if (input.buy >= 0) events |= buyTech(input.buy);
      if (input.codex || input.interact) {
        state.mode = MODE_MAP;
        if (state.dockedStation) {
          state.ship.x = state.dockedStation.x + 60;
          state.ship.y = state.dockedStation.y;
          state.dockedStation = null;
          updateCamera(1);
        }
      }
    }
    return events;
  }

  function setWaypoint(x, y) {
    if (state.mode !== MODE_MAP) return;
    state.waypoint = { x: Math.min(WORLD.width, Math.max(0, x)), y: Math.min(WORLD.height, Math.max(0, y)) };
  }

  /** Staging helper for screenshots: run a real slingshot at a fixed +pct. */
  function forceSlingshot(planet, pct) {
    const ship = state.ship;
    const dist = Math.hypot(ship.x - planet.x, ship.y - planet.y) || planet.r + 30;
    ship.vx = 150;
    ship.vy = -40;
    state.slingCooldown.delete(planet.id);
    const before = state.fuel;
    triggerSlingshot(planet, dist, 0);
    // Pin the staged numbers to the requested readout.
    state.lastSlingshot.pct = pct;
    state.fuel = Math.min(state.fuelMax, before + 18);
    state.lastRefund = 18;
    state.fuelRefillFlash = 1;
    const logEntry = state.log.find((e) => e.text.startsWith('Slingshot around'));
    if (logEntry) logEntry.text = `Slingshot around ${planet.name}: +${pct}% speed, +18 fuel.`;
    const floater = state.floaters.find((f) => f.text.startsWith('SLINGSHOT'));
    if (floater) { floater.text = `SLINGSHOT +${pct}%`; floater.age = 0.22; }
    const fuelFloater = state.floaters.find((f) => f.text.includes('FUEL'));
    if (fuelFloater) { fuelFloater.text = '+18 FUEL'; fuelFloater.age = 0.22; }
    // Pre-age an arc trail around the planet so the still frame shows the curve.
    ship.trail = [];
    const a0 = Math.atan2(ship.y - planet.y, ship.x - planet.x);
    for (let i = 10; i >= 0; i -= 1) {
      const a = a0 - i * 0.09;
      ship.trail.push({ x: planet.x + Math.cos(a) * dist, y: planet.y + Math.sin(a) * dist });
    }
    state.lastSlingshot.age = 0.25;
    for (const p of state.particles) p.age = 0.15;
  }

  reset();
  return { state, reset, step, setWaypoint, land, dock, forceSlingshot, addLog, addFloater, burst, refreshBadges, gravityRing, SURFACE };
}
