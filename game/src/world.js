// Pitch Legends — the match itself: phases, possession, tackles, shots,
// goals, throw-ins fetched by the ball boy, and the clock. The world owns
// every rule; physics.js moves things, ai.js decides where they want to go.

import {
  BALL, BALL_BOY, GOAL_BOTTOM, GOAL_TOP, KEEPER, MATCH_SECONDS, PITCH,
  PITCH_BOTTOM, PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_RIGHT, PLAYER, ROLES,
  STEP, TEAMS,
} from './config.js';
import { clamp, dist, makeRng, pick, range } from './random.js';
import { aimAtGoal, aiMove, attackGoalX, autopilotInput, choosePassTarget, defendGoalX, judgeShot, supportTarget } from './ai.js';
import { clampToPitch, crossedGoalLine, dribbleBall, kickBall, movePlayer, outOfBounds, rollBall, separatePlayers } from './physics.js';

const NUMBERS = [[1, 2, 3, 9, 10], [1, 4, 5, 7, 11]];
const CONFETTI_COLOURS = ['#ffd166', '#e63946', '#2a6fd6', '#ffffff', '#06d6a0', '#ff8c42'];

/** Home (formation) spot for a player, mirrored for the Falcons. */
function homeSpot(team, index) {
  const spots = [
    [PITCH.x + 52, PITCH_CENTRE_Y],
    [PITCH.x + 268, PITCH_CENTRE_Y - 132],
    [PITCH.x + 268, PITCH_CENTRE_Y + 132],
    [PITCH.x + 470, PITCH_CENTRE_Y - 88],
    [PITCH.x + 470, PITCH_CENTRE_Y + 88],
  ];
  const [x, y] = spots[index];
  return team === 0 ? { x, y } : { x: PITCH.x + PITCH_RIGHT - x, y };
}

function makePlayer(team, index) {
  const home = homeSpot(team, index);
  return {
    team,
    index,
    role: ROLES[index],
    num: NUMBERS[team][index],
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    facingX: TEAMS[team].attack,
    facingY: 0,
    home,
    stamina: PLAYER.staminaMax,
    tackleTimer: 0,
    dive: null,
    flash: 0,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    players: [],
    ball: { x: PITCH_CENTRE_X, y: PITCH_CENTRE_Y, z: 0, vx: 0, vy: 0, vz: 0, free: false, lastTouch: 0 },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'title',
    phaseT: 0,
    time: 0,
    possession: null,
    carrier: null,
    controlled: null,
    kickoffTeam: 0,
    scorer: null,
    goalTeam: null,
    shot: null,
    ballBoy: { active: false, stage: 'idle', x: 0, y: 0, tx: 0, ty: 0, timer: 0, team: 0, hasBall: false },
    confetti: [],
    crowdWave: 0,
    crowdExcite: 0,
    shake: 0,
    banner: null,
    events: [],
    stats: { passes: 0, shots: 0, saves: 0, goals: 0, tackles: 0 },
    switchTimer: 0,
    winner: null,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      const player = makePlayer(team, index);
      player.world = world;
      world.players.push(player);
    }
  }
  world.controlled = world.players[3];
  return world;
}

/** Put everyone on their formation spots and the ball on the centre spot. */
export function resetPositions(world, kickingTeam) {
  for (const player of world.players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.facingX = TEAMS[player.team].attack;
    player.facingY = 0;
    player.dive = null;
    player.stamina = PLAYER.staminaMax;
  }
  // The kicking side's first forward stands over the ball.
  const kicker = world.players[kickingTeam * 5 + 3];
  kicker.x = PITCH_CENTRE_X - TEAMS[kickingTeam].attack * 26;
  kicker.y = PITCH_CENTRE_Y;
  world.ball.x = PITCH_CENTRE_X;
  world.ball.y = PITCH_CENTRE_Y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.free = false;
  world.ball.lastTouch = kickingTeam;
  world.carrier = kicker;
  world.possession = kickingTeam;
  world.shot = null;
  world.controlled = nearestOutfielder(world, world.ball.x, world.ball.y, 0);
}

export function startMatch(world) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.stats = { passes: 0, shots: 0, saves: 0, goals: 0, tackles: 0 };
  world.confetti = [];
  world.crowdWave = 0;
  world.winner = null;
  world.kickoffTeam = 0;
  resetPositions(world, 0);
  world.phase = 'kickoff';
  world.phaseT = 1.4;
  world.banner = { text: 'KICK OFF', sub: 'Comets vs Falcons', t: 1.4 };
  world.events.push('whistle');
}

function nearestOutfielder(world, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const player of world.players) {
    if (player.team !== team || player.role === 'GK') continue;
    const d = dist(player.x, player.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}

function teamMates(world, player) {
  return world.players.filter((p) => p.team === player.team);
}

function opponents(world, player) {
  return world.players.filter((p) => p.team !== player.team);
}

function nearestOpponent(world, player) {
  let best = null;
  let bestD = Infinity;
  for (const other of opponents(world, player)) {
    const d = dist(player.x, player.y, other.x, other.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return { player: best, distance: bestD };
}

/** Give the ball to `player`: dribble starts, control switches to them. */
function takePossession(world, player) {
  world.carrier = player;
  world.possession = player.team;
  world.ball.free = false;
  world.ball.lastTouch = player.team;
  world.shot = null;
  if (player.team === 0 && player.role !== 'GK') world.controlled = player;
}

/** Pass from the carrier to the best open mate. */
function doPass(world, carrier) {
  const target = choosePassTarget(carrier, teamMates(world, carrier), world.ball, world.rng);
  if (!target) return;
  const lead = 0.28;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  kickBall(world.ball, tx, ty, BALL.passSpeed, range(world.rng, 0, 7));
  world.carrier = null;
  world.possession = null;
  world.stats.passes += 1;
  world.events.push('kick');
}

/** Shoot at the far goal; the keeper's verdict is decided now, played out live. */
function doShoot(world, carrier) {
  const keeper = world.players[(1 - carrier.team) * 5];
  const aim = aimAtGoal(world.ball, keeper, world.rng, carrier.team);
  const loft = range(world.rng, BALL.shotLoftMin, BALL.shotLoftMax);
  kickBall(world.ball, aim.x, aim.y, BALL.shotSpeed, loft);
  const verdict = judgeShot(world.ball, keeper, world.rng);
  const goalX = carrier.team === 0 ? PITCH_RIGHT : PITCH.x;
  const timeToLine = Math.abs((goalX - world.ball.x) / world.ball.vx);
  const crossY = clamp(world.ball.y + world.ball.vy * timeToLine, GOAL_TOP, GOAL_BOTTOM);
  const wrongWay = verdict === 'goal' ? (world.rng() < 0.5 ? -1 : 1) * range(world.rng, 55, 95) : 0;
  world.shot = {
    verdict,
    keeper,
    goalX,
    crossY,
    diveY: clamp(crossY + wrongWay, GOAL_TOP + 6, GOAL_BOTTOM - 6),
    delay: range(world.rng, KEEPER.reactionMin, KEEPER.reactionMax),
    timer: 0,
  };
  world.carrier = null;
  world.possession = null;
  world.stats.shots += 1;
  world.events.push('shoot');
}

function scoreGoal(world, team, scorer) {
  world.score[team] += 1;
  world.goalTeam = team;
  world.scorer = scorer;
  world.stats.goals += 1;
  world.phase = 'goal';
  world.phaseT = 0;
  world.banner = { text: 'GOAL!', sub: scoreText(world), t: 2.6 };
  world.crowdWave = 1;
  world.crowdExcite = 1;
  world.shake = 9;
  world.shot = null;
  world.carrier = null;
  world.possession = null;
  spawnConfetti(world, team);
  world.events.push('goal');
  world.events.push('cheer');
  world.events.push('horn');
}

function spawnConfetti(world, team) {
  const goalX = team === 0 ? PITCH_RIGHT : PITCH.x;
  for (let i = 0; i < 170; i += 1) {
    world.confetti.push({
      x: goalX + range(world.rng, -30, 30),
      y: PITCH_CENTRE_Y + range(world.rng, -90, 90),
      vx: range(world.rng, -260, 260) * (team === 0 ? -1 : 1) + range(world.rng, -60, 60),
      vy: range(world.rng, -320, -60),
      size: range(world.rng, 4, 9),
      colour: pick(world.rng, CONFETTI_COLOURS),
      rot: range(world.rng, 0, Math.PI * 2),
      spin: range(world.rng, -9, 9),
      life: range(world.rng, 1.6, 2.8),
    });
  }
}

function startBallBoy(world, kind) {
  const ball = world.ball;
  const boy = world.ballBoy;
  let spotX;
  let spotY;
  let team;
  if (kind === 'touchline') {
    spotX = clamp(ball.x, PITCH.x + 60, PITCH_RIGHT - 60);
    spotY = ball.y < PITCH_CENTRE_Y ? PITCH.y : PITCH_BOTTOM;
    team = 1 - ball.lastTouch;
  } else {
    // Over the goal line but outside the mouth: a goal kick to the defending side.
    const defending = ball.x < PITCH_CENTRE_X ? 0 : 1;
    team = defending;
    spotX = defending === 0 ? PITCH.x + 130 : PITCH_RIGHT - 130;
    spotY = ball.y < PITCH_CENTRE_Y ? PITCH.y + 90 : PITCH_BOTTOM - 90;
  }
  boy.active = true;
  boy.stage = 'fetch';
  boy.team = team;
  boy.hasBall = false;
  boy.x = clamp(spotX, PITCH.x + 30, PITCH_RIGHT - 30);
  boy.y = ball.y < PITCH_CENTRE_Y ? PITCH.y - 26 : PITCH_BOTTOM + 26;
  boy.tx = ball.x;
  boy.ty = ball.y;
  boy.spotX = spotX;
  boy.spotY = spotY;
  world.phase = 'out';
  world.phaseT = 0;
  world.carrier = null;
  world.possession = null;
}

function updateBallBoy(world, dt) {
  const boy = world.ballBoy;
  const ball = world.ball;
  if (!boy.active) return;
  const stepToward = (tx, ty, speed) => {
    const dx = tx - boy.x;
    const dy = ty - boy.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) return true;
    boy.x += (dx / d) * speed * dt;
    boy.y += (dy / d) * speed * dt;
    return false;
  };
  if (boy.stage === 'fetch') {
    if (stepToward(boy.tx, boy.ty, BALL_BOY.speed)) {
      boy.stage = 'pickup';
      boy.timer = BALL_BOY.pickupPause;
    }
  } else if (boy.stage === 'pickup') {
    boy.timer -= dt;
    if (boy.timer <= 0) {
      boy.hasBall = true;
      boy.stage = 'carry';
    }
  } else if (boy.stage === 'carry') {
    if (stepToward(boy.spotX, boy.spotY, BALL_BOY.speed)) {
      boy.stage = 'throw';
      boy.timer = 0.3;
    }
    ball.x = boy.x;
    ball.y = boy.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
  } else if (boy.stage === 'throw') {
    boy.timer -= dt;
    if (boy.timer <= 0) {
      boy.active = false;
      boy.hasBall = false;
      const receiver = nearestOutfielder(world, boy.spotX, boy.spotY, boy.team)
        || world.players[boy.team * 5];
      ball.x = boy.spotX;
      ball.y = boy.spotY;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      takePossession(world, receiver);
      receiver.x = clamp(boy.spotX, PITCH.x + 30, PITCH_RIGHT - 30);
      receiver.y = clamp(boy.spotY, PITCH.y + 30, PITCH_BOTTOM - 30);
      world.phase = 'play';
      world.events.push('whistle');
    }
  }
}

/**
 * Stage a throw-in through the real rules: send the ball over the nearest
 * touchline, then run the ball boy forward until he is carrying it back.
 * Used by the screenshot hook so the cover can show the ball boy — a real
 * match moment, reached through the game's own out-of-bounds path.
 */
export function stageBallBoy(world) {
  const ball = world.ball;
  world.carrier = null;
  world.possession = null;
  ball.free = true;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = ball.y < PITCH_CENTRE_Y ? -900 : 900;
  ball.vz = 0;
  let guard = 0;
  while (world.phase === 'play' && guard < Math.floor(5 / STEP)) {
    stepWorld(world, STEP, autopilotInput(world, world.rng));
    guard += 1;
  }
  guard = 0;
  while (world.phase === 'out' && world.ballBoy.stage !== 'carry' && guard < Math.floor(10 / STEP)) {
    stepWorld(world, STEP, autopilotInput(world, world.rng));
    guard += 1;
  }
}

function updateConfetti(world, dt) {
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 300 * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
  }
  world.confetti = world.confetti.filter((piece) => piece.life > 0 && piece.y < 720);
}

function updateCarrierAI(world, dt) {
  const carrier = world.carrier;
  if (!carrier || carrier === world.controlled) return;
  // One decision per carrier every 0.8s: without a beat between decisions the
  // AI passes and shoots far more often than any real player would.
  if (world.time - (carrier.decideAt || 0) < 0.8) return;
  const goalX = attackGoalX(carrier.team);
  const goalDist = Math.abs(goalX - carrier.x);
  const { distance } = nearestOpponent(world, carrier);
  if (carrier.role === 'GK') {
    if (distance < 70) {
      carrier.decideAt = world.time;
      doPass(world, carrier);
    }
    return;
  }
  if (goalDist < 280 && world.rng() < 0.10) {
    carrier.decideAt = world.time;
    doShoot(world, carrier);
    return;
  }
  if (distance < 55 && world.rng() < 0.65) {
    carrier.decideAt = world.time;
    doPass(world, carrier);
  } else {
    carrier.decideAt = world.time;
  }
}

function updateTackles(world, dt) {
  const carrier = world.carrier;
  if (!carrier) return;
  // The keeper cannot be tackled: he has just smothered the ball, and
  // crowding him would turn every save into a fumble and an own goal.
  if (carrier.role === 'GK') return;
  for (const hunter of opponents(world, carrier)) {
    hunter.tackleTimer = Math.max(0, hunter.tackleTimer - dt);
    if (dist(hunter.x, hunter.y, carrier.x, carrier.y) > PLAYER.tackleRadius) continue;
    if (hunter.tackleTimer > 0) continue;
    hunter.tackleTimer = PLAYER.tackleCooldown;
    if (world.rng() < PLAYER.tackleChance) {
      const ball = world.ball;
      ball.free = true;
      ball.vx = range(world.rng, -190, 190) + hunter.vx * 0.4;
      ball.vy = range(world.rng, -190, 190) + hunter.vy * 0.4;
      ball.vz = range(world.rng, 0, 14);
      ball.lastTouch = hunter.team;
      world.carrier = null;
      world.possession = null;
      world.stats.tackles += 1;
      world.events.push('tackle');
      hunter.flash = 0.25;
      return;
    }
  }
}

function updateTraps(world) {
  const ball = world.ball;
  if (!ball.free || ball.z > 16) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 640) return;
  let best = null;
  let bestD = Infinity;
  for (const player of world.players) {
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d < PLAYER.trapRadius && d < bestD) {
      bestD = d;
      best = player;
    }
  }
  if (best) {
    // A keeper smothering a shot in flight is a save. Half the time he
    // holds it; half the time he parries it loose, and the rebound is live.
    if (best.role === 'GK' && world.shot && world.shot.keeper === best) {
      world.stats.saves += 1;
      best.flash = 0.3;
      world.events.push('save');
      world.events.push('cheer');
      const ball = world.ball;
      if (world.rng() < 0.3) {
        ball.free = true;
        ball.vx = -ball.vx * 0.5 + range(world.rng, -140, 140);
        ball.vy = range(world.rng, -320, 320);
        ball.vz = range(world.rng, 22, 40);
        ball.lastTouch = best.team;
        world.shot = null;
        return;
      }
    }
    takePossession(world, best);
    world.events.push('trap');
  }
}

function updateKeeperDive(world, dt) {
  const shot = world.shot;
  if (!shot) return;
  shot.timer += dt;
  const keeper = shot.keeper;
  if (shot.timer < shot.delay) return;
  const dx = (keeper.team === 0 ? PITCH.x + 16 : PITCH_RIGHT - 16) - keeper.x;
  const dy = shot.diveY - keeper.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    const step = Math.min(d, KEEPER.diveSpeed * dt);
    keeper.x += (dx / d) * step;
    keeper.y += (dy / d) * step;
    keeper.facingX = dx / d;
    keeper.facingY = dy / d;
  }
}

function updatePlayers(world, dt, intent) {
  const controlled = world.controlled;
  for (const player of world.players) {
    player.flash = Math.max(0, player.flash - dt);
    let mx = 0;
    let my = 0;
    let sprint = false;
    if (player === controlled && world.phase === 'play') {
      mx = intent.mx;
      my = intent.my;
      sprint = intent.sprint;
    } else if (world.phase === 'play') {
      if (player.role === 'GK' && world.shot && world.shot.keeper === player) {
        // Diving: handled by updateKeeperDive; hold still here.
        mx = 0;
        my = 0;
      } else {
        const move = aiMove(player, world, dt);
        mx = move.mx;
        my = move.my;
      }
    } else {
      // Between whistles everyone drifts home.
      const dx = player.home.x - player.x;
      const dy = player.home.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        mx = (dx / d) * 0.35;
        my = (dy / d) * 0.35;
      }
    }
    const wantsSprint = sprint && player.stamina > PLAYER.exhaustedBelow && (mx !== 0 || my !== 0);
    const topSpeed = wantsSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (wantsSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    movePlayer(player, mx, my, topSpeed, dt);
    clampToPitch(player, PLAYER.radius - 2);
  }
  for (let i = 0; i < world.players.length; i += 1) {
    for (let j = i + 1; j < world.players.length; j += 1) {
      separatePlayers(world.players[i], world.players[j]);
    }
  }
}

function updateBall(world, dt) {
  const ball = world.ball;
  const carrier = world.carrier;
  if (carrier) {
    dribbleBall(ball, carrier, carrier.facingX, carrier.facingY);
    return;
  }
  rollBall(ball, dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 900) {
    ball.vx *= 900 / speed;
    ball.vy *= 900 / speed;
  }
}

function updateControlSwitch(world, dt) {
  world.switchTimer -= dt;
  if (world.switchTimer > 0) return;
  world.switchTimer = 0.5;
  if (world.carrier && world.carrier.team === 0 && world.carrier.role !== 'GK') {
    world.controlled = world.carrier;
    return;
  }
  const next = nearestOutfielder(world, world.ball.x, world.ball.y, 0);
  if (next && next !== world.controlled) world.controlled = next;
}

function finishMatch(world) {
  world.phase = 'fulltime';
  world.phaseT = 0;
  world.banner = null;
  world.winner = world.score[0] === world.score[1] ? null : world.score[0] > world.score[1] ? 0 : 1;
  world.events.push('whistle');
  world.events.push('whistle');
  world.events.push('whistle');
  try {
    const best = JSON.parse(localStorage.getItem('pitch-legends.best') || 'null');
    const mine = world.score[0];
    const theirs = world.score[1];
    const better = !best || mine > best.for || (mine === best.for && theirs < best.against);
    if (better) localStorage.setItem('pitch-legends.best', JSON.stringify({ for: mine, against: theirs }));
  } catch {
    // Private mode or no storage: the match still ends.
  }
}

/** Advance the match one fixed step. `intent` drives the controlled shirt. */
export function stepWorld(world, dt, intent) {
  world.time += dt;
  updateConfetti(world, dt);
  world.crowdWave = Math.max(0, world.crowdWave - dt * 0.45);
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);
  world.shake = Math.max(0, world.shake - dt * 22);
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }

  if (world.phase === 'title' || world.phase === 'fulltime') {
    updatePlayers(world, dt, intent);
    return;
  }

  if (world.phase === 'kickoff') {
    updatePlayers(world, dt, intent);
    world.phaseT -= dt;
    if (world.phaseT <= 0) {
      world.phase = 'play';
      world.events.push('whistle');
    }
    return;
  }

  if (world.phase === 'goal') {
    updatePlayers(world, dt, intent);
    world.phaseT += dt;
    if (world.phaseT > 2.6) {
      world.kickoffTeam = 1 - world.goalTeam;
      resetPositions(world, world.kickoffTeam);
      world.phase = 'kickoff';
      world.phaseT = 1.2;
      world.banner = { text: 'KICK OFF', sub: `${TEAMS[0].name} ${world.score[0]} — ${world.score[1]} ${TEAMS[1].name}`, t: 1.2 };
    }
    return;
  }

  if (world.phase === 'out') {
    updatePlayers(world, dt, intent);
    updateBallBoy(world, dt);
    return;
  }

  // phase === 'play'
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    finishMatch(world);
    return;
  }

  updateControlSwitch(world, dt);
  updatePlayers(world, dt, intent);

  // The controlled shirt's actions.
  const controlled = world.controlled;
  if (world.carrier === controlled) {
    if (intent.pass) doPass(world, controlled);
    else if (intent.shoot) doShoot(world, controlled);
  }
  updateCarrierAI(world, dt);
  updateTackles(world, dt);
  updateKeeperDive(world, dt);
  updateBall(world, dt);
  if (settleBallOverLine(world)) return;
  updateTraps(world);

  if (world.phase !== 'play') return;
}

/** Settle a ball that has crossed a line: a goal, a keeper's save, or out of
 *  play for the ball boy. Returns true when the phase changed. Must run
 *  before traps: a keeper must never catch a ball that is already over the
 *  line and dribble it back out of his own net. */
function settleBallOverLine(world) {
  // A dribbled ball rides a step ahead of its carrier and may poke past a
  // line while still in play: only a free ball can cross one.
  if (!world.ball.free) return false;
  const line = crossedGoalLine(world.ball);
  if (line !== 0 && world.ball.z <= BALL.barHeight) {
    const scoringTeam = line === -1 ? 1 : 0;
    const shot = world.shot;
    if (shot && shot.verdict === 'save') {
      const keeper = shot.keeper;
      world.ball.vx = -world.ball.vx * 0.38;
      world.ball.vy = range(world.rng, -300, 300);
      world.ball.vz = range(world.rng, 10, 30);
      world.ball.x = shot.goalX + (line === -1 ? 12 : -12);
      world.ball.free = true;
      world.ball.lastTouch = keeper.team;
      world.shot = null;
      world.stats.saves += 1;
      keeper.flash = 0.3;
      world.events.push('save');
      world.events.push('cheer');
    } else {
      // A goal, or a loose ball rolling over the line: the keeper was beaten.
      scoreGoal(world, scoringTeam, null);
    }
    return true;
  }
  const out = outOfBounds(world.ball);
  if (out) {
    startBallBoy(world, out);
    return true;
  }
  return false;
}
export function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Scoreline as "COMETS 2 — 1 FALCONS". */
export function scoreText(world) {
  return `${TEAMS[0].name} ${world.score[0]} — ${world.score[1]} ${TEAMS[1].name}`;
}
