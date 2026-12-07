// Pitch Legends — the deterministic screenshot scenes behind
// ?shot=start|play|goal|end&seed=N. Each scene plays the real rules forward
// from a fresh world, steered by the same autopilot that plays the controlled
// shirt, so every frame is what a short match really looks like — and the
// same seed always gives the same frame.

import { STEP } from './config.js';
import { autopilotInput } from './ai.js';
import { createWorld, stageBallBoy, startMatch, stepWorld } from './world.js';

const PLAY_SECONDS = 19;
const GOAL_HUNT_SECONDS = 95;
const SIM_CAP_SECONDS = 240;
const CONFETTI_COLOURS = ['#ffd166', '#e63946', '#2a6fd6', '#ffffff', '#06d6a0', '#ff8c42'];

/** Run the world forward for `seconds` of autopilot play, in fixed steps. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase === 'fulltime') break;
    stepWorld(world, STEP, autopilotInput(world, world.rng));
  }
}

/** Confetti over a goal mouth, for the staged celebration fallback. */
function burstConfetti(world, team) {
  const goalX = team === 0 ? 1240 : 40;
  for (let i = 0; i < 170; i += 1) {
    world.confetti.push({
      x: goalX + (world.rng() - 0.5) * 60,
      y: 360 + (world.rng() - 0.5) * 180,
      vx: (world.rng() - 0.5) * 520 * (team === 0 ? -1 : 1),
      vy: -world.rng() * 320 - 60,
      size: 4 + world.rng() * 5,
      colour: CONFETTI_COLOURS[Math.floor(world.rng() * CONFETTI_COLOURS.length)],
      rot: world.rng() * Math.PI * 2,
      spin: (world.rng() - 0.5) * 18,
      life: 1.6 + world.rng() * 1.2,
    });
  }
}

/**
 * Stage a goal when the autopilot has not scored on its own: put the Comets'
 * striker on the ball ten yards out and let him shoot through the world's
 * own shoot path, with the keeper's real verdict. If the keeper saves it,
 * stage the celebration from the goal path with the ball in the net.
 */
function forceGoal(world) {
  const striker = world.players[3];
  const ball = world.ball;
  world.phase = 'play';
  world.carrier = striker;
  world.possession = 0;
  world.controlled = striker;
  striker.x = 1080;
  striker.y = 360;
  striker.facingX = 1;
  striker.facingY = 0;
  ball.x = 1108;
  ball.y = 360;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  stepWorld(world, STEP, { mx: 0, my: 0, pass: false, shoot: true, sprint: false });
  let guard = 0;
  while (world.phase !== 'goal' && guard < Math.floor(3 / STEP)) {
    stepWorld(world, STEP, autopilotInput(world, world.rng));
    guard += 1;
  }
  if (world.phase !== 'goal') {
    world.ball.x = 1228;
    world.ball.y = 352;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.score[0] += 1;
    world.goalTeam = 0;
    world.phase = 'goal';
    world.phaseT = 0.45;
    world.banner = { text: 'GOAL!', sub: `COMETS ${world.score[0]} — ${world.score[1]} FALCONS`, t: 1.7 };
    world.crowdWave = 1;
    world.crowdExcite = 1;
    world.shake = 4;
    world.confetti = [];
    burstConfetti(world, 0);
  }
}

/**
 * Stage the named scene on a fresh world and return the world to draw.
 * start: the kickoff formation, both goals in view, clock at 02:00.
 * play: mid-match action after the autopilot has shaped a move.
 * goal: a goal celebration at its peak — confetti, wave, GOAL! banner.
 * end: the full-time screen after a whole simulated match.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  startMatch(world);
  if (name === 'start') {
    world.phase = 'kickoff';
    world.phaseT = 1.4;
    world.banner = { text: 'KICK OFF', sub: 'Comets vs Falcons', t: 1.4 };
    return world;
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    // Never catch the camera during a stoppage: play on until the ball moves.
    let guard = 0;
    while (world.phase !== 'play' && guard < Math.floor(30 / STEP)) {
      stepWorld(world, STEP, autopilotInput(world, world.rng));
      guard += 1;
    }
    // Freeze on a throw-in instead of open play: the ball boy fetching the
    // ball is the game's living moment, and the players drifting home stand
    // spread out, all ten shirts readable instead of piled on the ball.
    if (world.phase === 'play') stageBallBoy(world);
    return world;
  }
  if (name === 'goal') {
    let hunted = 0;
    while (world.phase !== 'goal' && hunted < Math.floor(GOAL_HUNT_SECONDS / STEP)) {
      stepWorld(world, STEP, autopilotInput(world, world.rng));
      hunted += 1;
    }
    if (world.phase !== 'goal') forceGoal(world);
    // Freeze the celebration at its peak: confetti mid-flight, wave mid-stand.
    // phaseT 0.45 keeps the crowd wave near full height (it decays fast).
    let guard = 0;
    while (world.phase === 'goal' && world.phaseT < 0.45 && guard < Math.floor(5 / STEP)) {
      stepWorld(world, STEP, autopilotInput(world, world.rng));
      guard += 1;
    }
    return world;
  }
  // end: a whole match, then the full-time screen.
  simulate(world, SIM_CAP_SECONDS);
  return world;
}
