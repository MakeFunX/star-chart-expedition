// Boot and the one loop: input every frame, the world in fixed 1/60 s steps,
// the renderer paints. Screens: title, play, paused; the world itself moves
// between map, surface, codex, fail and win modes.
//
// ?seed=N fixes the universe. ?shot=cover|storm|surface|codex (with &seed=N)
// stages that scene, paints it twice and sets window.__shotReady.
import { BEST_KEY, MAP, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_ALARM, EVENT_BUY, EVENT_CORE, EVENT_END, EVENT_LAND, EVENT_PICKUP, EVENT_SLINGSHOT,
  MODE_CODEX, MODE_FAIL, MODE_MAP, MODE_WIN, createWorld,
} from './world.js';
import { ACTION_CODEX, ACTION_CONFIRM, ACTION_INTERACT, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// ---- tiny WebAudio bleeps (created lazily on first user gesture) ----
let audio = null;
function beep(freq, dur = 0.09, type = 'square', gain = 0.04) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(g).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Sound is optional; silence is fine.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition launched. Skim a gravity ring to slingshot. Chart all 12 galaxy cores.');
  }

  function react(events) {
    if (events & EVENT_SLINGSHOT) { beep(660, 0.12, 'sawtooth', 0.05); announce(`Slingshot! Fuel ${Math.round(world.state.fuel)}.`); }
    if (events & EVENT_PICKUP) beep(880, 0.07, 'square', 0.035);
    if (events & EVENT_ALARM) { beep(220, 0.2, 'sawtooth', 0.06); announce(world.state.log[0]?.text ?? 'Anomaly detected.'); }
    if (events & EVENT_LAND) beep(440, 0.1, 'triangle', 0.05);
    if (events & EVENT_BUY) beep(990, 0.1, 'square', 0.045);
    if (events & EVENT_CORE) { beep(523, 0.14, 'triangle', 0.06); announce(`Galaxy core charted: ${world.state.cores.size} of 12.`); }
    if (events & EVENT_END) {
      if (world.state.cores.size > best) { best = world.state.cores.size; saveBest(best); }
      announce(world.state.mode === MODE_WIN ? 'All 12 galaxy cores charted. You win!' : world.state.failReason);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const buy = input.takeBuy();
    const click = input.takeClick();

    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else {
      if (actions & ACTION_PAUSE && world.state.mode !== MODE_CODEX) screen = SCREEN_PAUSED;
      if (actions & ACTION_RESTART) startGame();
      if (click && world.state.mode === MODE_MAP && click.x < MAP.width) {
        const state = world.state;
        const wx = state.camera.x + (click.x - MAP.width / 2) / state.camera.zoom;
        const wy = state.camera.y + (click.y - MAP.height / 2) / state.camera.zoom;
        world.setWaypoint(wx, wy);
      }
      const dir = input.direction();
      const stepInput = {
        dx: dir.dx,
        dy: dir.dy,
        interact: (actions & ACTION_INTERACT) !== 0,
        codex: (actions & ACTION_CODEX) !== 0 || ((actions & ACTION_PAUSE) !== 0 && world.state.mode === MODE_CODEX),
        buy,
      };
      while (accumulator >= STEP) {
        react(world.step(STEP, stepInput));
        stepInput.interact = false;
        stepInput.codex = false;
        stepInput.buy = -1;
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
      if (world.state.mode === MODE_FAIL || world.state.mode === MODE_WIN) {
        if (world.state.cores.size > best) { best = world.state.cores.size; saveBest(best); }
      }
    }
    if (screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Star Chart Expedition. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
