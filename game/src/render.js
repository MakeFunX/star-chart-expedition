// Drawing only: world state in, pixels out. Bright daylight chart-room styling —
// a light sky, saturated planets and a white command panel — so every number
// stays readable at thumbnail size. Big text, pill-backed floaters, thick arcs.
import { FIELD, FONT, MAP, PALETTE, PANEL, WORLD } from './config.js';
import { TECH } from './data.js';
import { MODE_CODEX, MODE_FAIL, MODE_SURFACE, MODE_WIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight = 700) {
    const key = `${weight}|${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function pillText(value, x, y, size, fg, bg, align = 'center') {
    ctx.font = font(size, 800);
    const w = ctx.measureText(value).width + 26;
    const h = size + 18;
    const px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.fillStyle = bg;
    roundRect(px, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,40,77,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(value, px + w / 2, y + 1, size, fg, 'center', 800);
    return w;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(x, y, w, h, frac, color, label, valueText) {
    text(label, x, y + h / 2, 21, PALETTE.ink, 'left', 800);
    const bx = x + 96;
    const bw = w - 96;
    ctx.fillStyle = '#dbe7f5';
    roundRect(bx, y, bw, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    const fw = Math.max(h, bw * Math.min(1, Math.max(0, frac)));
    roundRect(bx, y, fw, h, h / 2);
    ctx.fill();
    // Value text with a dark outline so it reads over both fill and track.
    ctx.font = font(20, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(18,40,77,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(valueText, bx + bw * 0.34, y + h / 2 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(valueText, bx + bw * 0.34, y + h / 2 + 1);
  }

  // ---------- map ----------
  function worldToScreen(state, wx, wy) {
    const z = state.camera.zoom;
    return {
      x: MAP.x + MAP.width / 2 + (wx - state.camera.x) * z,
      y: MAP.y + MAP.height / 2 + (wy - state.camera.y) * z,
    };
  }

  function drawPlanet(state, planet) {
    const z = state.camera.zoom;
    const p = worldToScreen(state, planet.x, planet.y);
    const r = planet.r * z;
    if (p.x < -220 || p.x > MAP.width + 220 || p.y < -220 || p.y > MAP.height + 220) return;
    // Gravity ring
    const ringR = planet.r * 2.7 * z;
    const shipDist = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
    const hot = shipDist < planet.r * 2.7;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = hot ? '#ff7a1a' : PALETTE.ring;
    ctx.lineWidth = hot ? 5 : 3;
    ctx.setLineDash([12, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Body
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = planet.biome.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,40,77,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Land blobs (deterministic from planet seed)
    ctx.fillStyle = planet.biome.land;
    for (let i = 0; i < 4; i += 1) {
      const a = ((planet.seed >> (i * 3)) % 628) / 100 + i * 1.7;
      const d = r * (0.25 + ((planet.seed >> (i * 2)) % 40) / 100);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, r * (0.16 + i * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    // Highlight
    ctx.beginPath();
    ctx.arc(p.x - r * 0.32, p.y - r * 0.36, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
    if (planet.ringed) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.45, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242,176,30,0.85)';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    // Core marker
    if (planet.core) {
      const done = state.cores.has(planet.galaxy);
      const glow = state.techOwned.has('scanner') || done;
      ctx.save();
      ctx.translate(p.x, p.y - r - 20);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = done ? PALETTE.gold : glow ? '#ffd968' : '#ffffff';
      ctx.strokeStyle = '#8a6100';
      ctx.lineWidth = 3;
      const s = done ? 15 : 12;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
      if (!done) text('CORE', p.x + 36, p.y - r - 19, 19, '#8a6100', 'left', 800);
    }
    // Name
    text(planet.name.toUpperCase(), p.x, p.y + r + 20, 21, PALETTE.ink, 'center', 800);
    text(planet.biome.name, p.x, p.y + r + 42, 17, PALETTE.muted, 'center', 600);
    if (state.landed.has(planet.id)) {
      ctx.beginPath();
      ctx.arc(p.x + r * 0.72, p.y - r * 0.72, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1fae54';
      ctx.fill();
      text('✓', p.x + r * 0.72, p.y - r * 0.72 + 1, 15, '#ffffff', 'center', 800);
    }
  }

  function drawStation(state, station) {
    const p = worldToScreen(state, station.x, station.y);
    if (p.x < -160 || p.x > MAP.width + 160 || p.y < -160 || p.y > MAP.height + 160) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(-22, -14, 44, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.shield;
    ctx.fillRect(-34, -5, 12, 10);
    ctx.fillRect(22, -5, 12, 10);
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    ctx.restore();
    text('STATION', p.x, p.y + 30, 17, PALETTE.panelEdge, 'center', 800);
  }

  function drawShip(state) {
    const p = worldToScreen(state, state.ship.x, state.ship.y);
    // Soft halo so the ship pops against the bright chart at thumbnail size.
    ctx.beginPath();
    ctx.arc(p.x, p.y, 41, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,94,167,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Trail
    if (state.ship.trail.length > 1) {
      ctx.beginPath();
      state.ship.trail.forEach((t, i) => {
        const s = worldToScreen(state, t.x, t.y);
        if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
      });
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = 'rgba(255,122,26,0.75)';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    // Predicted trajectory arc (gravity-bent)
    drawTrajectory(state, p);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(state.ship.angle);
    ctx.scale(1.72, 1.72);
    if (state.ship.thrust || (state.lastSlingshot && state.lastSlingshot.age < 1.2)) {
      ctx.beginPath();
      ctx.moveTo(-20, -8);
      ctx.lineTo(-40 - Math.sin(state.time * 30) * 5, 0);
      ctx.lineTo(-20, 8);
      ctx.closePath();
      ctx.fillStyle = '#ff7a1a';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(-18, -16);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-18, 16);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.shield;
    ctx.fill();
    ctx.restore();
    text('YOU', p.x, p.y + 54, 18, PALETTE.ink, 'center', 800);
  }

  function drawTrajectory(state, shipScreen) {
    // The slingshot arc: a thick orange curve around the planet just skimmed,
    // with an arrowhead showing the exit direction.
    if (state.lastSlingshot && state.lastSlingshot.age < 1.6) {
      const planet = state.planets[state.lastSlingshot.planetId];
      const c = worldToScreen(state, planet.x, planet.y);
      const radius = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) * state.camera.zoom;
      const a0 = Math.atan2(state.ship.y - planet.y, state.ship.x - planet.x);
      const cross = (state.ship.x - planet.x) * state.ship.vy - (state.ship.y - planet.y) * state.ship.vx;
      const dir = cross >= 0 ? 1 : -1;
      ctx.beginPath();
      ctx.arc(c.x, c.y, radius, a0 - dir * 1.15, a0 + dir * 0.95, dir < 0);
      ctx.strokeStyle = '#ff7a1a';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();
      const ea = a0 + dir * 0.95;
      const ex = c.x + Math.cos(ea) * radius;
      const ey = c.y + Math.sin(ea) * radius;
      const ta = ea + dir * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ta) * 20, ey + Math.sin(ta) * 20);
      ctx.lineTo(ex + Math.cos(ea) * 13, ey + Math.sin(ea) * 13);
      ctx.lineTo(ex - Math.cos(ea) * 13, ey - Math.sin(ea) * 13);
      ctx.closePath();
      ctx.fillStyle = '#ff7a1a';
      ctx.fill();
    }
    // Simulate 3.2 s of gravity-bent flight; each segment is coloured by
    // storm-front risk at the moment the ship would reach it.
    let x = state.ship.x;
    let y = state.ship.y;
    let vx = state.ship.vx;
    let vy = state.ship.vy;
    const pts = [{ x, y }];
    const dt = 0.08;
    for (let i = 0; i < 40; i += 1) {
      for (const planet of state.planets) {
        const dx = planet.x - x;
        const dy = planet.y - y;
        const d = Math.hypot(dx, dy);
        const ring = planet.r * 2.7;
        if (d < ring && d > 1) {
          const pull = 120 * (1 - d / ring) + 18;
          vx += (dx / d) * pull * dt;
          vy += (dy / d) * pull * dt;
        }
      }
      x += vx * dt;
      y += vy * dt;
      pts.push({ x, y });
    }
    const sling = state.lastSlingshot && state.lastSlingshot.age < 1.6;
    const f = state.front;
    ctx.lineWidth = sling ? 6 : 5;
    ctx.setLineDash([14, 10]);
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i += 1) {
      const t = i * dt;
      const frontThen = f.x + f.speed * t;
      const risk = pts[i].x < frontThen ? '#d92b2b' : pts[i].x < frontThen + f.speed * 5 ? '#e0a11e' : (sling ? '#ff7a1a' : 'rgba(43,94,167,0.85)');
      const s0 = i === 1 ? shipScreen : worldToScreen(state, pts[i - 1].x, pts[i - 1].y);
      const s1 = worldToScreen(state, pts[i].x, pts[i].y);
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.strokeStyle = risk;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawMap(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, MAP.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
    // Grid
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 2;
    const z = state.camera.zoom;
    const step = 200;
    const x0 = Math.floor((state.camera.x - MAP.width / z / 2) / step) * step;
    const y0 = Math.floor((state.camera.y - MAP.height / z / 2) / step) * step;
    for (let gx = x0; gx < state.camera.x + MAP.width / z / 2 + step; gx += step) {
      const s = worldToScreen(state, gx, 0);
      ctx.beginPath(); ctx.moveTo(s.x, 0); ctx.lineTo(s.x, MAP.height); ctx.stroke();
    }
    for (let gy = y0; gy < state.camera.y + MAP.height / z / 2 + step; gy += step) {
      const s = worldToScreen(state, 0, gy);
      ctx.beginPath(); ctx.moveTo(0, s.y); ctx.lineTo(MAP.width, s.y); ctx.stroke();
    }
    // Stars
    ctx.fillStyle = PALETTE.star;
    for (const star of state.stars) {
      const s = worldToScreen(state, star.x, star.y);
      if (s.x < 0 || s.x > MAP.width || s.y < 0 || s.y > MAP.height) continue;
      ctx.beginPath();
      ctx.arc(s.x, s.y, star.r * (0.8 + 0.3 * Math.sin(state.time * 2 + star.tw)), 0, Math.PI * 2);
      ctx.fill();
    }
    // Storm front: everything left of its line is storm zone.
    {
      const f = state.front;
      const fs = worldToScreen(state, f.x, 0);
      if (fs.x > -80) {
        const gradF = ctx.createLinearGradient(Math.max(0, fs.x - 260), 0, fs.x, 0);
        gradF.addColorStop(0, 'rgba(217,43,43,0.30)');
        gradF.addColorStop(1, 'rgba(255,122,26,0.42)');
        ctx.fillStyle = gradF;
        ctx.fillRect(0, 0, Math.min(fs.x, MAP.width), MAP.height);
        // Jagged leading edge
        ctx.beginPath();
        for (let yy = 0; yy <= MAP.height; yy += 36) {
          const xx = fs.x + Math.sin(yy * 0.05 + state.time * 2) * 10;
          if (yy === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.strokeStyle = '#d92b2b';
        ctx.lineWidth = 6;
        ctx.stroke();
        // Direction arrows + label along the edge
        ctx.fillStyle = '#a11616';
        for (const yy of [150, 330, 510]) {
          ctx.beginPath();
          ctx.moveTo(fs.x + 34, yy);
          ctx.lineTo(fs.x + 6, yy - 13);
          ctx.lineTo(fs.x + 6, yy + 13);
          ctx.closePath();
          ctx.fill();
        }
        // The STORM FRONT pill is drawn after the planets (see below) so a
        // planet at the chart edge can never cover its text.
        // Forecast: ghost lines where the front will stand in +10 s / +20 s,
        // so route choice reads as time choice at a glance.
        for (const [sec, ly] of [[10, 470], [20, 600]]) {
          const gs = worldToScreen(state, f.x + f.speed * sec, 0);
          if (gs.x < 30 || gs.x > MAP.width - 16) continue;
          ctx.beginPath();
          ctx.setLineDash([10, 8]);
          ctx.moveTo(gs.x, 84);
          ctx.lineTo(gs.x, MAP.height - 24);
          ctx.strokeStyle = 'rgba(217,43,43,0.55)';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.setLineDash([]);
          if (gs.x > MAP.width - 170) pillText(`FRONT +${fmtEta(sec)}`, gs.x - 8, ly, 16, '#ffffff', 'rgba(161,22,22,0.85)', 'right');
          else pillText(`FRONT +${fmtEta(sec)}`, gs.x + 8, ly, 16, '#ffffff', 'rgba(161,22,22,0.85)', 'left');
        }
      }
    }
    // Salvage beacons: gold diamonds; lit (recoverable) inside the storm
    // zone, dormant grey until the front's weather reaches them.
    for (const b of state.salvage) {
      if (b.taken) continue;
      const s = worldToScreen(state, b.x, b.y);
      if (s.x < -40 || s.x > MAP.width + 40 || s.y < -40 || s.y > MAP.height + 40) continue;
      const lit = b.x < state.front.x + 60;
      const pulse = 1 + 0.14 * Math.sin(state.time * 4 + b.x * 0.01);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = lit ? PALETTE.gold : 'rgba(150,168,190,0.85)';
      ctx.strokeStyle = lit ? '#8a6100' : 'rgba(18,40,77,0.45)';
      ctx.lineWidth = 3.5;
      const bs = 27 * pulse;
      ctx.fillRect(-bs / 2, -bs / 2, bs, bs);
      ctx.strokeRect(-bs / 2, -bs / 2, bs, bs);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 30 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = lit ? 'rgba(201,138,0,0.8)' : 'rgba(120,140,165,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (lit) pillText('◆ SALVAGE', s.x, s.y - 44, 17, '#5c3d00', '#ffd968');
    }
    // Anomaly zone
    if (state.anomaly) {
      const a = state.anomaly;
      const s = worldToScreen(state, a.x, a.y);
      const r = a.r * z;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `${a.type.color}55`;
      ctx.fill();
      // Storm sparks swirling inside the zone.
      ctx.fillStyle = a.type.color;
      for (let i = 0; i < 16; i += 1) {
        const ang = i * 2.399 + a.age * (0.6 + (i % 5) * 0.12);
        const rad = r * (0.22 + 0.68 * ((i * 37) % 10) / 10);
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(ang) * rad, s.y + Math.sin(ang) * rad, 4 + (i % 3) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = a.type.color;
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
      text('⚠', s.x, s.y, 54, a.type.color, 'center', 800);
    }
    for (const station of state.stations) drawStation(state, station);
    for (const planet of state.planets) drawPlanet(state, planet);
    // Front label last among map features: always fully readable.
    {
      const fs = worldToScreen(state, state.front.x, 0);
      if (fs.x > 120 && fs.x < MAP.width - 40) {
        pillText('STORM FRONT →', fs.x - 10, 196, 21, '#ffffff', '#a11616', 'right');
      }
    }
    // Galaxy labels on top, pill-backed so they read over planets and rings.
    for (const galaxy of state.galaxies) {
      const s = worldToScreen(state, galaxy.x, galaxy.y - 300);
      if (s.x < -200 || s.x > MAP.width + 200 || s.y < 84 || s.y > MAP.height - 20) continue;
      const done = state.cores.has(galaxy.id);
      const lx = Math.min(MAP.width - 110, Math.max(110, s.x));
      pillText(galaxy.name.toUpperCase(), lx, s.y, 22, done ? '#8a6100' : PALETTE.panelEdge, 'rgba(255,255,255,0.88)');
    }
    // Waypoint
    if (state.waypoint) {
      const w = worldToScreen(state, state.waypoint.x, state.waypoint.y);
      const s = worldToScreen(state, state.ship.x, state.ship.y);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(w.x, w.y);
      ctx.strokeStyle = 'rgba(31,174,84,0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      text('✕', w.x, w.y, 30, '#1fae54', 'center', 800);
    }
    drawShip(state);
    drawParticles(state, 'world');
    drawFloaters(state, 'world');
    // Interaction prompt
    if (state.nearStation) {
      const p = worldToScreen(state, state.ship.x, state.ship.y);
      pillText(`E — DOCK AT ${state.nearStation.name.toUpperCase()}`, p.x, p.y + 64, 24, '#ffffff', PALETTE.panelEdge);
    } else if (state.nearPlanet) {
      const p = worldToScreen(state, state.ship.x, state.ship.y);
      pillText(`E — LAND ON ${state.nearPlanet.name.toUpperCase()}`, p.x, p.y + 64, 24, '#ffffff', '#1fae54');
    }
    drawMapHeader(state);
    drawFrontChip(state, 24, state.anomaly ? 162 : 96, 'left');
    if (state.time < state.riderUntil) {
      pillText(`STORM RIDER ×2 · ${Math.ceil(state.riderUntil - state.time)}s`, 24, state.anomaly ? 202 : 136, 20, '#5c3d00', '#ffd968', 'left');
    }
    pillText(`◆ SALVAGE ${state.salvageGot}/6 · ${state.score}`, MAP.width - 24, state.anomaly ? 162 : 96, 20, '#ffffff', '#8a6100', 'right');
    if (state.anomaly) drawAnomalyBanner(state);
  }

  function fmtEta(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawFrontChip(state, x, y, align = 'left') {
    const f = state.front;
    let label;
    let bg;
    if (state.dockedStation && state.mode === 'codex') { label = 'STATION SHIELD: FRONT BLOCKED'; bg = '#1fae54'; }
    else if (f.inside) { label = 'IN STORM FRONT — SHIELD DROPPING'; bg = '#a11616'; }
    else if (f.overhead) { label = 'FRONT OVERHEAD — RETURN TO SHIP'; bg = '#a11616'; }
    else { label = `⚠ STORM FRONT ${fmtEta(f.eta)}`; bg = f.eta < 15 ? '#a11616' : '#e05d00'; }
    pillText(label, x, y, 21, '#ffffff', bg, align);
  }

  function drawMapHeader(state) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRect(14, 12, MAP.width - 28, 58, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text('STAR CHART EXPEDITION', 30, 41, 27, PALETTE.ink, 'left', 800);
    pillText('12 GALAXIES · 60 PLANETS · 6 SALVAGE CORES', MAP.width - 24, 41, 22, '#ffffff', '#e05d00', 'right');
  }

  function drawAnomalyBanner(state) {
    const a = state.anomaly;
    ctx.fillStyle = PALETTE.banner;
    roundRect(14, 80, MAP.width - 28, 62, 14);
    ctx.fill();
    ctx.strokeStyle = '#7a1010';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(`⚠ ${a.type.name} — SHIELD DROPPING!`, MAP.width / 2, 104, 31, '#ffffff', 'center', 800);
    text(a.type.hint, MAP.width / 2, 130, 19, '#ffe1e1', 'center', 700);
  }

  // ---------- surface ----------
  function drawSurface(state) {
    const surf = state.surface;
    const planet = surf.planet;
    ctx.fillStyle = planet.biome.ground;
    ctx.fillRect(MAP.x, MAP.y, MAP.width, MAP.height);
    // Craters
    for (const c of surf.craters) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,90,40,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,40,0.3)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // Terrain decoration: grass tufts and pebbles.
    for (const d of surf.deco ?? []) {
      ctx.beginPath();
      ctx.moveTo(d.x - d.s, d.y + d.s * 0.6);
      ctx.lineTo(d.x, d.y - d.s);
      ctx.lineTo(d.x + d.s, d.y + d.s * 0.6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(90,140,60,0.35)';
      ctx.fill();
    }
    // Hazards
    for (const hazard of surf.hazards) {
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217,43,43,0.28)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      text('⚠ HAZARD', hazard.x, hazard.y, 20, '#a11616', 'center', 800);
    }
    // Lander
    const l = surf.lander;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(24, 14); ctx.lineTo(-24, 14); ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -4, 8, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.shield;
    ctx.fill();
    ctx.restore();
    text('SHIP — E TO LIFT OFF', l.x + 6, l.y + 34, 18, PALETTE.ink, 'center', 800);
    // Ruin
    const ru = surf.ruin;
    ctx.save();
    ctx.translate(ru.x, ru.y);
    ctx.fillStyle = '#d9c9a8';
    ctx.strokeStyle = '#8a713f';
    ctx.lineWidth = 3;
    ctx.fillRect(-38, -10, 76, 34);
    ctx.strokeRect(-38, -10, 76, 34);
    ctx.fillRect(-28, -34, 12, 24);
    ctx.fillRect(16, -34, 12, 24);
    ctx.strokeRect(-28, -34, 12, 24);
    ctx.strokeRect(16, -34, 12, 24);
    ctx.beginPath();
    ctx.moveTo(-44, -34); ctx.lineTo(0, -52); ctx.lineTo(44, -34); ctx.closePath();
    ctx.fillStyle = '#c9b183';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    text(surf.ruin.visited ? 'RUIN SURVEYED ✓' : 'ANCIENT RUIN', ru.x, ru.y + 42, 19, '#6b5322', 'center', 800);
    // Core node
    if (surf.coreNode && !surf.coreNode.taken) {
      const c = surf.coreNode;
      const pulse = 1 + 0.12 * Math.sin(state.time * 4);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = '#8a6100';
      ctx.lineWidth = 4;
      const s = 34 * pulse;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
      pillText('★ GALAXY CORE', c.x, c.y - 44, 21, '#5c3d00', '#ffd968');
    }
    // Resource nodes
    const nodeStyle = {
      ore: { color: '#e08a1e', label: 'ORE' },
      ice: { color: '#19a7c9', label: 'ICE' },
      sample: { color: '#8a4fd3', label: 'SAMPLE' },
    };
    for (const node of surf.nodes) {
      if (node.taken) continue;
      const st = nodeStyle[node.kind];
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(13, 6); ctx.lineTo(0, 20); ctx.lineTo(-13, 6); ctx.closePath();
      ctx.fillStyle = st.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(18,40,77,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      if (node.salvage) {
        const pulse = 1 + 0.15 * Math.sin(state.time * 4);
        ctx.beginPath();
        ctx.arc(node.x, node.y, 34 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#c98a00';
        ctx.lineWidth = 4;
        ctx.stroke();
        pillText('◆ SALVAGE +60', node.x, node.y - 44, 19, '#5c3d00', '#ffd968');
      }
      text(`+${node.amount} ${st.label}`, node.x, node.y + 34, 18, PALETTE.ink, 'center', 800);
    }
    // Rover
    const rover = state.rover;
    ctx.save();
    ctx.translate(rover.x, rover.y);
    ctx.scale(1.35, 1.35);
    ctx.rotate(rover.angle);
    ctx.fillStyle = '#2b2f38';
    ctx.beginPath(); ctx.arc(-14, -13, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -13, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-14, 13, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, 13, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb03a';
    roundRect(-22, -13, 44, 26, 7);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    roundRect(-8, -8, 20, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -8); ctx.lineTo(16, -24);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17, -25, 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.danger;
    ctx.fill();
    ctx.restore();
    text('ROVER', rover.x, rover.y - 42, 18, PALETTE.ink, 'center', 800);
    drawParticles(state, 'surface');
    drawFloaters(state, 'surface');
    // Header
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    roundRect(14, 12, MAP.width - 28, 58, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(`${planet.name.toUpperCase()} — SURFACE`, 30, 41, 27, PALETTE.ink, 'left', 800);
    pillText(planet.core ? '★ CORE PLANET' : planet.biome.name.toUpperCase(), MAP.width - 24, 41, 21, '#ffffff', planet.core ? '#c98a00' : PALETTE.panelEdge, 'right');
    drawFrontChip(state, 24, 96, 'left');
    if (state.front.overhead || state.front.eta < 20) {
      ctx.fillStyle = 'rgba(255,122,26,0.30)';
      ctx.fillRect(MAP.x, MAP.y, MAP.width, 26);
      pillText(`FRONT ETA ${fmtEta(state.front.eta)} — RETURN TO SHIP`, MAP.width / 2, MAP.height - 84, 22, '#ffffff', '#a11616');
    }
    drawMinimap(state);
    const nearLander = Math.hypot(l.x - rover.x, l.y - rover.y) < 56;
    if (nearLander) pillText('E — RETURN TO SHIP', MAP.width / 2, MAP.height - 36, 24, '#ffffff', '#1fae54');
  }

  function drawMinimap(state) {
    const surf = state.surface;
    const mx = MAP.width - 196;
    const my = 84;
    const mw = 172;
    const mh = 118;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text('MINIMAP', mx + mw / 2, my + 14, 15, PALETTE.ink, 'center', 800);
    const sx = (x) => mx + 8 + ((x - 40) / 860) * (mw - 16);
    const sy = (y) => my + 26 + ((y - 110) / 560) * (mh - 34);
    for (const hazard of surf.hazards) {
      ctx.beginPath();
      ctx.arc(sx(hazard.x), sy(hazard.y), 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217,43,43,0.5)';
      ctx.fill();
    }
    for (const node of surf.nodes) {
      if (node.taken) continue;
      ctx.beginPath();
      ctx.arc(sx(node.x), sy(node.y), 4, 0, Math.PI * 2);
      ctx.fillStyle = node.salvage ? '#c98a00' : node.kind === 'ore' ? PALETTE.ore : node.kind === 'ice' ? PALETTE.ice : PALETTE.sample;
      ctx.fill();
    }
    if (surf.coreNode && !surf.coreNode.taken) text('★', sx(surf.coreNode.x), sy(surf.coreNode.y), 16, '#c98a00', 'center', 800);
    ctx.beginPath();
    ctx.arc(sx(state.rover.x), sy(state.rover.y), 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb03a';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---------- effects ----------
  function drawParticles(state, space) {
    for (const p of state.particles) {
      if (p.space !== space) continue;
      const s = space === 'world' ? worldToScreen(state, p.x, p.y) : { x: p.x, y: p.y };
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state, space) {
    for (const f of state.floaters) {
      if (f.space !== space) continue;
      const base = space === 'world' ? worldToScreen(state, f.x, f.y) : { x: f.x, y: f.y };
      const rise = f.age * 34;
      const alpha = f.age > f.life - 0.4 ? (f.life - f.age) / 0.4 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      pillText(f.text, base.x, base.y - rise, f.size, f.color, 'rgba(255,255,255,0.95)');
      ctx.globalAlpha = 1;
    }
  }

  // ---------- command panel ----------
  function drawPanel(state) {
    const x = PANEL.x;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, 0, PANEL.width, FIELD.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(x, 0, 5, FIELD.height);
    const px = x + 20;
    const pw = PANEL.width - 40;
    text('COMMAND', px, 30, 28, PALETTE.ink, 'left', 800);
    pillText(`CORES ${state.cores.size}/12`, x + PANEL.width - 20, 30, 21, '#5c3d00', '#ffd968', 'right');

    // Fuel / shield
    const fuelColor = state.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
    bar(px, 58, pw, 30, state.fuel / state.fuelMax, fuelColor, 'FUEL', `${Math.round(state.fuel)} / ${state.fuelMax}`);
    if (state.fuelRefillFlash > 0.05 && state.lastRefund > 0) {
      // The just-refunded slice of the fuel bar, flashing bright.
      const bx = px + 96;
      const bw = pw - 96;
      const from = Math.max(0, (state.fuel - state.lastRefund) / state.fuelMax);
      const to = Math.min(1, state.fuel / state.fuelMax);
      ctx.fillStyle = '#8bf0a8';
      roundRect(bx + bw * from, 58, Math.max(10, bw * (to - from)), 30, 15);
      ctx.fill();
      text(`+${state.lastRefund}`, bx + bw * ((from + to) / 2), 74, 18, '#0d5c28', 'center', 800);
    }
    const shieldColor = state.shield < 30 || state.shieldFlash > 0.3 ? PALETTE.shieldLow : PALETTE.shield;
    bar(px, 100, pw, 30, state.shield / state.shieldMax, shieldColor, 'SHIELD', `${Math.round(state.shield)} / ${state.shieldMax}`);

    // Resources
    text('RESOURCES', px, 158, 20, PALETTE.muted, 'left', 800);
    const res = [
      { label: 'ORE', value: state.ore, color: PALETTE.ore },
      { label: 'ICE', value: state.ice, color: PALETTE.ice },
      { label: 'SAMPLE', value: state.sample, color: PALETTE.sample },
    ];
    res.forEach((r, i) => {
      const rx = px + i * (pw / 3);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.moveTo(rx + 12, 172); ctx.lineTo(rx + 22, 192); ctx.lineTo(rx + 12, 208); ctx.lineTo(rx + 2, 192); ctx.closePath();
      ctx.fill();
      text(String(r.value), rx + 30, 190, 32, PALETTE.ink, 'left', 800);
      text(r.label, rx + 30, 214, 15, PALETTE.muted, 'left', 800);
    });

    // Progress counters
    const counters = [
      { label: 'CODEX', value: `${state.codexUnlocked.size}/36` },
      { label: 'BADGES', value: `${state.badgesEarned}/120` },
      { label: 'PLANETS', value: `${state.landed.size}/60` },
      { label: 'SALVAGE', value: `${state.salvageGot}/6` },
    ];
    counters.forEach((c, i) => {
      const cx = px + i * (pw / 4);
      text(c.value, cx + 2, 250, 21, c.label === 'SALVAGE' ? '#8a6100' : PALETTE.ink, 'left', 800);
      text(c.label, cx + 2, 273, 13, PALETTE.muted, 'left', 800);
    });

    // Galaxy progress bar (12 segments)
    text('GALAXY CORES', px, 306, 17, PALETTE.muted, 'left', 800);
    text(`SCORE ${state.score}`, px + pw, 306, 17, '#8a6100', 'right', 800);
    for (let g = 0; g < 12; g += 1) {
      const sx = px + g * ((pw - 11 * 5) / 12 + 5);
      ctx.fillStyle = state.cores.has(g) ? PALETTE.gold : '#dbe7f5';
      roundRect(sx, 318, (pw - 11 * 5) / 12, 16, 4);
      ctx.fill();
    }

    // Discovery log
    text('DISCOVERY LOG', px, 358, 20, PALETTE.muted, 'left', 800);
    let ly = 378;
    const shown = state.log.slice(0, 5);
    shown.forEach((entry, i) => {
      const isNew = i === 0;
      if (isNew) {
        ctx.fillStyle = PALETTE.highlight;
        roundRect(px - 6, ly - 4, pw + 12, 44, 8);
        ctx.fill();
      }
      const color = entry.kind === 'bad' ? '#a11616' : entry.kind === 'good' ? '#146c2e' : PALETTE.ink;
      wrapText(entry.text, px, ly + 8, pw, 17, color, 2);
      ly += 46;
    });

    // Controls
    const cy = FIELD.height - 96;
    ctx.fillStyle = '#eef4fc';
    roundRect(px - 6, cy - 8, pw + 12, 100, 10);
    ctx.fill();
    text('WASD / Arrows — fly · Click — waypoint', px, cy + 8, 16, PALETTE.ink, 'left', 700);
    text('E — land / dock / lift off · C — codex', px, cy + 30, 16, PALETTE.ink, 'left', 700);
    text('Skim gravity rings: +speed, +fuel!', px, cy + 52, 16, '#c95a00', 'left', 800);
    text('Storm zone hides salvage cores — dive in!', px, cy + 74, 15, '#8a6100', 'left', 800);
  }

  function wrapText(value, x, y, maxWidth, size, color, maxLines) {
    ctx.font = font(size, 700);
    const words = value.split(' ');
    let line = '';
    let lines = 0;
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        text(line, x, y + lines * (size + 3), size, color, 'left', 700);
        lines += 1;
        if (lines >= maxLines) return;
        line = word;
      } else line = trial;
    }
    if (line && lines < maxLines) text(line, x, y + lines * (size + 3), size, color, 'left', 700);
  }

  // ---------- codex / settlement ----------
  function drawCreature(cx, cy, scale, hue, kind) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    if (kind === 'SPECIES') {
      ctx.fillStyle = `hsl(${hue} 70% 62%)`;
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(18,40,77,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = `hsl(${(hue + 60) % 360} 75% 70%)`;
      ctx.beginPath(); ctx.ellipse(-38, -6, 20, 10, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(38, -6, 20, 10, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-10, -2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath(); ctx.arc(-10, -1, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -1, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, 12); ctx.quadraticCurveTo(2, 18, 12, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(-10, -32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -18); ctx.lineTo(14, -32); ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(-11, -34, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -34, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `hsl(${hue} 65% 68%)`;
      ctx.strokeStyle = 'rgba(18,40,77,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, -10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-6, 12); ctx.stroke();
    }
    ctx.restore();
  }

  function costText(cost) {
    return Object.entries(cost).map(([k, v]) => `${v} ${k.toUpperCase()}`).join(' + ');
  }

  function drawCodex(state) {
    ctx.fillStyle = '#eaf5ff';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    roundRect(28, 24, FIELD.width - 56, FIELD.height - 48, 20);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    ctx.stroke();
    text('EXPEDITION CODEX — SETTLEMENT', FIELD.width / 2, 62, 38, PALETTE.ink, 'center', 800);
    if (state.dockedStation) {
      text(`Docked at ${state.dockedStation.name} — fuel & shield restored`, FIELD.width / 2, 86, 19, '#146c2e', 'center', 700);
      drawFrontChip(state, FIELD.width / 2, 114, 'center');
    }

    // Big counters
    const blocks = [
      { label: 'CODEX DISCOVERIES', value: `${state.codexUnlocked.size} / 36`, color: PALETTE.sample },
      { label: 'GALAXY CORES', value: `${state.cores.size} / 12`, color: '#c98a00' },
      { label: 'BADGES EARNED', value: `${state.badgesEarned} / 120`, color: PALETTE.shield },
      { label: 'PLANETS LANDED', value: `${state.landed.size} / 60`, color: '#1fae54' },
    ];
    blocks.forEach((b, i) => {
      const bx = 64 + i * 300;
      ctx.fillStyle = '#f2f8ff';
      roundRect(bx, 132, 276, 108, 14);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(b.value, bx + 138, 176, 52, b.color, 'center', 800);
      text(b.label, bx + 138, 216, 18, PALETTE.muted, 'center', 800);
    });

    // Galaxy progress bar
    text('GALAXY PROGRESS', 64, 256, 20, PALETTE.muted, 'left', 800);
    const barW = FIELD.width - 128;
    for (let g = 0; g < 12; g += 1) {
      const sx = 64 + g * ((barW - 11 * 8) / 12 + 8);
      ctx.fillStyle = state.cores.has(g) ? PALETTE.gold : '#dbe7f5';
      roundRect(sx, 270, (barW - 11 * 8) / 12, 26, 6);
      ctx.fill();
      text(state.cores.has(g) ? '★' : String(g + 1), sx + (barW - 11 * 8) / 24, 283, 17, state.cores.has(g) ? '#5c3d00' : PALETTE.muted, 'center', 800);
    }

    // New discovery card
    const entry = state.newCodex ?? state.codex[0];
    ctx.fillStyle = '#fff8e6';
    roundRect(64, 322, 540, 250, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.stroke();
    pillText(`NEW ${entry.kind}!`, 92, 348, 20, '#5c3d00', '#ffd968', 'left');
    drawCreature(190, 440, 1.5, entry.hue, entry.kind);
    text(entry.name, 310, 400, 34, PALETTE.ink, 'left', 800);
    wrapText(entry.flavor, 310, 438, 270, 19, PALETTE.muted, 3);
    text(`Codex ${state.codexUnlocked.size} of 36 logged`, 310, 520, 19, PALETTE.sample, 'left', 800);

    // Resources + tech shop
    text('RESOURCES', 640, 334, 20, PALETTE.muted, 'left', 800);
    text(`ORE ${state.ore}   ICE ${state.ice}   SAMPLE ${state.sample}`, 640, 362, 28, PALETTE.ink, 'left', 800);
    text(`◆ SALVAGE CORES ${state.salvageGot} · EXPEDITION SCORE ${state.score}`, 640, 390, 21, '#8a6100', 'left', 800);
    text('TECH UPGRADES — press 1–9 to buy', 640, 416, 20, PALETTE.muted, 'left', 800);
    TECH.forEach((tech, i) => {
      const ty = 438 + i * 19;
      const owned = state.techOwned.has(tech.id);
      const affordable = Object.entries(tech.cost).every(([k, v]) => state[k] >= v);
      text(`${i + 1}. ${tech.name}`, 640, ty, 18, owned ? '#146c2e' : PALETTE.ink, 'left', 800);
      text(owned ? 'INSTALLED ✓' : costText(tech.cost), 1216, ty, 17, owned ? '#146c2e' : affordable ? '#c95a00' : '#9aa7ba', 'right', 800);
    });

    // Log strip
    ctx.fillStyle = PALETTE.highlight;
    roundRect(64, 600, FIELD.width - 128, 44, 10);
    ctx.fill();
    const latest = state.log[0];
    if (latest) text(latest.text, FIELD.width / 2, 622, 20, PALETTE.ink, 'center', 800);
    pillText('E / C — CLOSE CODEX', FIELD.width / 2, 668, 22, '#ffffff', PALETTE.panelEdge);
  }

  // ---------- overlays ----------
  function drawTitle(state, best) {
    drawMap(state);
    drawPanel(state);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    roundRect(70, 110, 800, 470, 22);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    ctx.stroke();
    text('STAR CHART EXPEDITION', 470, 168, 46, PALETTE.ink, 'center', 800);
    pillText('12 GALAXIES · 60 PLANETS · 8 ANOMALIES', 470, 216, 24, '#ffffff', '#e05d00');
    text('Skim a planet\'s gravity ring to SLINGSHOT:', 470, 268, 24, PALETTE.ink, 'center', 700);
    text('+speed and +fuel. Straight flight burns fuel!', 470, 300, 24, '#c95a00', 'center', 800);
    text('Land with E, drive the rover, collect ore · ice · samples,', 470, 348, 21, PALETTE.ink, 'center', 600);
    text('survive 8 anomaly types, and chart all 12 galaxy cores.', 470, 378, 21, PALETTE.ink, 'center', 600);
    text('WASD / Arrows fly · Click sets a waypoint · C opens the codex', 470, 428, 20, PALETTE.muted, 'center', 700);
    text(`Best expedition: ${best} / 12 cores`, 470, 462, 20, PALETTE.muted, 'center', 700);
    pillText('PRESS SPACE OR CLICK TO LAUNCH', 470, 520, 26, '#ffffff', '#1fae54');
  }

  function drawEnd(state, won) {
    drawMap(state);
    drawPanel(state);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(90, 130, 760, 430, 22);
    ctx.fill();
    ctx.strokeStyle = won ? PALETTE.gold : PALETTE.danger;
    ctx.lineWidth = 5;
    ctx.stroke();
    if (won) {
      text('★ ALL 12 GALAXY CORES CHARTED! ★', 470, 200, 38, '#8a6100', 'center', 800);
      text('The star chart is complete. Every galaxy sings your name.', 470, 244, 21, PALETTE.ink, 'center', 600);
    } else {
      text('DRIFTING…', 470, 196, 48, PALETTE.danger, 'center', 800);
      wrapText(state.failReason, 470, 240, 640, 22, PALETTE.ink, 2);
    }
    const stats = [
      `Galaxy cores: ${state.cores.size} / 12`,
      `Codex discoveries: ${state.codexUnlocked.size} / 36`,
      `Badges: ${state.badgesEarned} / 120 · Slingshots: ${state.stats.slingshots}`,
      `Resources: ORE ${state.ore} · ICE ${state.ice} · SAMPLE ${state.sample}`,
    ];
    stats.forEach((line, i) => text(line, 470, 306 + i * 36, 24, PALETTE.ink, 'center', 700));
    pillText('PRESS R TO FLY AGAIN', 470, 496, 26, '#ffffff', '#1fae54');
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (state.mode === MODE_CODEX) {
      drawCodex(state);
    } else if (state.mode === MODE_SURFACE) {
      drawSurface(state);
      drawPanel(state);
    } else if (state.mode === MODE_WIN) {
      drawEnd(state, true);
    } else if (state.mode === MODE_FAIL) {
      drawEnd(state, false);
    } else {
      drawMap(state);
      drawPanel(state);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(320, 300, 640, 130, 18);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 4;
      ctx.stroke();
      text('PAUSED', 640, 348, 40, PALETTE.ink, 'center', 800);
      text('Press P to resume', 640, 392, 21, PALETTE.muted, 'center', 700);
    }
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const cx = (clientX - rect.left) * (canvas.width / rect.width);
    const cy = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (cx - view.x) / view.scale, y: (cy - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, worldToScreen };
}
