// The screenshot scenes behind ?shot=cover|storm|surface|codex. Each one stages a
// deterministic state through the real world rules (real slingshot trigger, real
// anomaly spawn, real landing and pickups) with effects pre-aged, so a still
// frame shows the arc, floating text and sparks mid-flight.
import { MAP } from './config.js';
import { ANOMALIES } from './data.js';
import { MODE_CODEX } from './world.js';
import { SCREEN_PLAY } from './render.js';

function seedProgress(state, world) {
  state.ore = 84;
  state.ice = 57;
  state.sample = 33;
  state.stats.slingshots = 14;
  state.stats.landings = 9;
  state.stats.pickups = 38;
  state.stats.anomalies = 3;
  state.stats.distance = 2100;
  state.stats.resources = 174;
  state.salvageGot = 2;
  state.stats.salvage = 2;
  state.score = 340;
  for (const id of [1, 2, 4]) state.cores.add(id);
  for (let i = 0; i < 11; i += 1) state.codexUnlocked.add(i);
  for (let i = 0; i < 9; i += 1) state.landed.add(i * 3);
  state.visitedGalaxies = new Set([0, 1, 2, 3, 4]);
  world.refreshBadges();
}

function placeShipAtSlingshot(state, planet) {
  const angle = -2.25; // upper-left of the planet, sweeping clockwise
  const dist = planet.r + 38;
  state.ship.x = planet.x + Math.cos(angle) * dist;
  state.ship.y = planet.y + Math.sin(angle) * dist;
  state.ship.vx = 130;
  state.ship.vy = 70;
  state.ship.angle = Math.atan2(state.ship.vy, state.ship.vx);
  state.camera.x = planet.x + 20;
  state.camera.y = planet.y - 60;
  const halfW = MAP.width / state.camera.zoom / 2;
  const halfH = MAP.height / state.camera.zoom / 2;
  state.camera.x = Math.min(3800 - halfW, Math.max(halfW, state.camera.x));
  state.camera.y = Math.min(2600 - halfH, Math.max(halfH, state.camera.y));
}

function stageCover(world) {
  const state = world.state;
  world.reset();
  seedProgress(state, world);
  const planet = state.planets[0]; // Auric Veil core planet, the big one
  state.fuel = 62;
  state.shield = 88;
  state.camera.zoom = 0.74; // wider chart: forecast lines + salvage in frame
  placeShipAtSlingshot(state, planet);
  world.addLog(`New species logged: ${state.codex[4].name}!`, 'good');
  state.front.x = state.ship.x - state.front.speed * 3;
  state.front.eta = 3;
  world.addLog('⚠ Storm front 0:03 behind — slingshot to outrun it!', 'bad');
  world.forceSlingshot(planet, 38);
  // The skim along the front's edge lit the storm-rider multiplier.
  state.riderUntil = state.time + 9;
  world.addLog('Storm-rider slingshot: expedition score ×2 for 12s!', 'good');
  // A lit salvage beacon inside the storm zone, one dormant ahead of the arc.
  state.salvage[0].x = state.front.x - 250;
  state.salvage[0].y = state.ship.y + 210;
  state.salvage[0].taken = false;
  state.salvage[1].x = state.ship.x + 460;
  state.salvage[1].y = state.ship.y - 280;
  state.salvage[1].taken = false;
  // Keep floaters clear of the planet's CORE label and the front pill.
  const fuelFloater = state.floaters.find((f) => f.text.includes('FUEL'));
  if (fuelFloater) { fuelFloater.x += 130; fuelFloater.y += 100; }
  const slingFloater = state.floaters.find((f) => f.text.includes('SLINGSHOT'));
  if (slingFloater) { slingFloater.x += 170; }
}

function stageStorm(world) {
  const state = world.state;
  world.reset();
  seedProgress(state, world);
  const planet = state.planets[6]; // Cobalt Drift, second planet
  state.fuel = 71;
  state.shield = 43;
  placeShipAtSlingshot(state, planet);
  world.forceSlingshot(planet, 31);
  // Storm front has overtaken the ship: storm zone behind the line, shield draining.
  state.front.x = state.ship.x + 170;
  state.front.inside = true;
  state.front.eta = 0;
  state.shieldFlash = 1;
  world.addLog('⚠ Storm front overtook you — slingshot or dock!', 'bad');
  // Mid-dive: a salvage core just recovered inside the zone, rider ×2 live.
  state.salvage[0].x = state.ship.x + 110;
  state.salvage[0].y = state.ship.y + 150;
  state.salvage[0].taken = true;
  state.salvageGot = 3;
  state.stats.salvage = 3;
  state.score = 520;
  state.riderUntil = state.time + 7;
  world.addLog('Salvage core recovered from the storm zone (+80)!', 'good');
  world.addFloater(state.ship.x + 120, state.ship.y + 60, 'SALVAGE +80', '#c98a00', 42);
  world.addFloater(state.ship.x + 40, state.ship.y + 120, 'SHIELD -7/s', '#d92b2b', 36);
  const f = state.floaters[state.floaters.length - 1];
  if (f) f.age = 0.3;
  world.burst(state.ship.x, state.ship.y, '#ffb03a', 10);
  for (const p of state.particles) p.age = 0.12;
}

function stageSurface(world) {
  const state = world.state;
  world.reset();
  seedProgress(state, world);
  const planet = state.planets[0]; // core planet whose core is not yet charted
  world.land(planet);
  const surf = state.surface;
  // Rover beside the ruin, mid-collection — first candidate spot clear of hazards.
  const spots = [[-185, 115], [-235, 55], [-155, 175], [-265, 145], [70, 155], [-115, 205], [-300, 40]];
  for (const [dx, dy] of spots) {
    const x = surf.ruin.x + dx;
    const y = surf.ruin.y + dy;
    if (surf.hazards.every((h) => Math.hypot(h.x - x, h.y - y) > h.r + 55)) {
      state.rover.x = x;
      state.rover.y = y;
      break;
    }
  }
  state.rover.angle = -0.5;
  // Two pickups just collected: mark nearest nodes taken, pop their numbers.
  const sorted = [...surf.nodes].sort((a, b) =>
    Math.hypot(a.x - state.rover.x, a.y - state.rover.y) - Math.hypot(b.x - state.rover.x, b.y - state.rover.y));
  const pops = [
    { text: '+12 ORE', color: '#c96a00' },
    { text: '+8 ICE', color: '#0b7ea4' },
  ];
  // Place each pop pill in the first spot (grid search outward from the rover)
  // whose rectangle clears hazards, the ruin, the core marker, the minimap,
  // the rover and the other pill, so nothing important is covered.
  const placedPops = [];
  const rectHitsCircle = (x, y, hw, hh, cx, cy, r) => {
    const nx = Math.max(x - hw, Math.min(x + hw, cx));
    const ny = Math.max(y - hh, Math.min(y + hh, cy));
    return Math.hypot(cx - nx, cy - ny) < r;
  };
  const rectHitsRect = (x, y, hw, hh, cx, cy, chw, chh) =>
    Math.abs(x - cx) < hw + chw && Math.abs(y - cy) < hh + chh;
  const popClear = (x, y) => {
    const hw = 100;
    const hh = 34;
    if (x - hw < 60 || x + hw > 920 || y - hh < 92 || y + hh > 680) return false;
    if (rectHitsRect(x, y, hw, hh, 830, 143, 92, 66)) return false; // minimap
    if (rectHitsRect(x, y, hw, hh, surf.ruin.x, surf.ruin.y, 78, 62)) return false;
    if (surf.coreNode && rectHitsRect(x, y, hw, hh, surf.coreNode.x, surf.coreNode.y - 22, 112, 58)) return false;
    if (rectHitsRect(x, y, hw, hh, state.rover.x, state.rover.y, 46, 46)) return false;
    for (const h of surf.hazards) if (rectHitsCircle(x, y, hw, hh, h.x, h.y, h.r + 62)) return false;
    for (const n of surf.nodes) if (!n.taken && rectHitsRect(x, y, hw, hh, n.x, n.y + 30, 58, 17)) return false;
    for (const p of placedPops) if (rectHitsRect(x, y, hw, hh, p.x, p.y, 100, 34)) return false;
    return true;
  };
  const popSpots = [];
  for (let dy = -240; dy <= 240; dy += 40) {
    for (let dx = -340; dx <= 340; dx += 40) {
      if (Math.hypot(dx, dy) > 70) popSpots.push([dx, dy]);
    }
  }
  popSpots.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  sorted.slice(0, 2).forEach((node, i) => {
    node.taken = true;
    let spot = { x: state.rover.x - 135, y: state.rover.y - 100 };
    for (const [dx, dy] of popSpots) {
      const x = state.rover.x + dx;
      const y = state.rover.y + dy;
      if (popClear(x, y)) { spot = { x, y }; break; }
    }
    placedPops.push(spot);
    world.addFloater(spot.x, spot.y, pops[i].text, pops[i].color, 42, 'surface');
    world.burst(node.x, node.y, pops[i].color, 9, 'surface');
  });
  for (const f of state.floaters) f.age = 0.25;
  for (const p of state.particles) p.age = 0.15;
  state.ore += 12;
  state.ice += 8;
  state.front.x = planet.x - state.front.speed * 12;
  state.front.eta = 12;
  // The surface salvage core: an untaken node away from the rover, ringed
  // gold — grab it before the front's 0:12 ETA for double points.
  const salvageCandidates = surf.nodes.filter((n) => !n.taken)
    .sort((a, b) => Math.hypot(b.x - state.rover.x, b.y - state.rover.y) - Math.hypot(a.x - state.rover.x, a.y - state.rover.y));
  for (const n of surf.nodes) n.salvage = false;
  if (salvageCandidates[1]) salvageCandidates[1].salvage = true;
  else if (salvageCandidates[0]) salvageCandidates[0].salvage = true;
  world.addLog('Salvage core on the surface — grab it before the front hits!', 'good');
  state.newCodex = state.codex[planet.codexIdx];
  world.addLog(`New species logged: ${state.codex[planet.codexIdx].name}!`, 'good');
  world.addLog('⚠ Storm front 0:12 out — return to the ship!', 'bad');
  world.addLog(`Rover collected +12 ore on ${planet.name}.`, 'info');
}

function stageCodex(world) {
  const state = world.state;
  world.reset();
  state.ore = 214;
  state.ice = 167;
  state.sample = 98;
  state.fuel = 100;
  state.shield = 100;
  for (const g of [0, 1, 2, 3, 4, 5, 6, 7, 8]) state.cores.add(g);
  for (let i = 0; i < 27; i += 1) state.codexUnlocked.add(i);
  for (let i = 0; i < 41; i += 1) state.landed.add(i);
  state.visitedGalaxies = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  for (const id of ['tank', 'shield', 'engine', 'scanner', 'tuner']) state.techOwned.add(id);
  state.fuelMax = 150;
  state.shieldMax = 150;
  state.stats.landings = 41;
  state.stats.slingshots = 63;
  state.stats.pickups = 88;
  state.stats.anomalies = 11;
  state.stats.distance = 4200;
  state.stats.resources = 479;
  state.salvageGot = 5;
  state.stats.salvage = 5;
  state.score = 1240;
  state.newCodex = state.codex[26];
  state.dockedStation = state.stations[4];
  state.front.x = state.dockedStation.x + 160;
  state.front.eta = 0;
  world.addLog('Storm front broke against the station shield — no damage.', 'good');
  world.addLog('Salvage run complete: 5 cores pulled from the storm zone.', 'good');
  world.refreshBadges();
  world.addLog(`New species logged: ${state.codex[26].name}!`, 'good');
  world.addLog('★ Galaxy core charted: Saffron Expanse (9/12)!', 'good');
  state.mode = MODE_CODEX;
}

/** Set `world` to the named scene and return the screen to draw. */
export function stageShot(name, world) {
  if (name === 'storm') stageStorm(world);
  else if (name === 'surface') stageSurface(world);
  else if (name === 'codex') stageCodex(world);
  else stageCover(world);
  return { screen: SCREEN_PLAY, best: world.state.cores.size };
}
