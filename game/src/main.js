// Pitch Legends — boot and the game loop. A fixed 1/60s simulation step with
// rendering on every animation frame, the canvas scaled to fit the window,
// and the ?shot= hook that stages a deterministic screenshot scene.

import { STEP, VIEW } from './config.js';
import { createKeyboard } from './input.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { draw } from './render.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const keyboard = createKeyboard();
keyboard.attach();
const sounds = createSoundBank();

const world = shotName ? stageShot(shotName, seed) : createWorld(seed);
let paused = false;
let accumulator = 0;
let lastTime = performance.now();

function playEventSounds() {
  for (const event of world.events) {
    if (event === 'kick' || event === 'trap') sounds.trap();
    else if (event === 'shoot') sounds.shoot();
    else if (event === 'tackle') sounds.tackle();
    else if (event === 'whistle') sounds.whistle();
    else if (event === 'save') sounds.save();
    else if (event === 'cheer') sounds.cheer();
    else if (event === 'goal') sounds.kick();
    else if (event === 'horn') sounds.horn();
  }
  world.events.length = 0;
}

function setStatus() {
  if (!statusEl) return;
  if (world.phase === 'title') statusEl.textContent = 'Pitch Legends. Press Enter to kick off.';
  else if (world.phase === 'fulltime') statusEl.textContent = `Full time. Comets ${world.score[0]}, Falcons ${world.score[1]}.`;
  else statusEl.textContent = `Comets ${world.score[0]}, Falcons ${world.score[1]}.`;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function frame(now) {
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;

  if (!shotName) {
    if (keyboard.held('KeyP') && world.phase === 'play') {
      // Edge-triggered pause on a held key: toggle once per press.
      if (!frame.pauseHeld) {
        paused = !paused;
        frame.pauseHeld = true;
      }
    } else {
      frame.pauseHeld = false;
    }
    if (keyboard.held('KeyM')) {
      if (!frame.muteHeld) {
        sounds.toggleMute();
        frame.muteHeld = true;
      }
    } else {
      frame.muteHeld = false;
    }
    if (keyboard.held('Enter') && (world.phase === 'title' || world.phase === 'fulltime')) {
      sounds.unlock();
      startMatch(world);
      paused = false;
    }
  }

  if (!paused && !shotName) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      stepWorld(world, STEP, keyboard.poll());
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 5) accumulator = 0;
    playEventSounds();
  }
  if (shotName) {
    // A staged scene is already frozen: draw it, drain nothing.
    world.events.length = 0;
  }

  draw(ctx, world, paused);
  setStatus();
  requestAnimationFrame(frame);
}

canvas.addEventListener('click', () => {
  sounds.unlock();
  if (!shotName && (world.phase === 'title' || world.phase === 'fulltime')) {
    startMatch(world);
    paused = false;
  }
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' || event.code === 'Space') sounds.unlock();
});

requestAnimationFrame(frame);

// Hooks for headless playtests: the live world, and whether a staged scene
// has finished rendering its first frame.
window.__pitchLegends = { world, sounds, paused: () => paused };
window.__shotReady = Boolean(shotName);
