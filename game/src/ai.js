// Pitch Legends — the brains: teammates who find space, opponents who press
// and mark, keepers who hold their line and dive, and the autopilot that
// plays the controlled shirt for screenshots and demos.

import { BALL, GOAL_BOTTOM, GOAL_TOP, KEEPER, PITCH, PITCH_BOTTOM, PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_RIGHT, PLAYER, TEAMS } from './config.js';
import { clamp, dist, range } from './random.js';

/** Which goal a team attacks: the x of its target line. */
export function attackGoalX(team) {
  return TEAMS[team].attack === 1 ? PITCH_RIGHT : PITCH.x;
}

/** The x of the goal a team defends. */
export function defendGoalX(team) {
  return TEAMS[team].attack === 1 ? PITCH.x : PITCH_RIGHT;
}

/** Pick the pass target: furthest forward, most open, best aligned with the passer's facing. */
export function choosePassTarget(carrier, mates, ball, rng) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * TEAMS[carrier.team].attack;
    const align = ((mate.x - carrier.x) * carrier.facingX + (mate.y - carrier.y) * carrier.facingY) / Math.max(1, dist(carrier.x, carrier.y, mate.x, mate.y));
    const openness = 90 - nearestOpponentDistance(mate, carrier.world);
    const score = forward * 1.1 + align * 120 + openness + range(rng, -14, 14);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function nearestOpponentDistance(player, world) {
  let nearest = 9999;
  for (const other of world.players) {
    if (other.team === player.team) continue;
    nearest = Math.min(nearest, dist(player.x, player.y, other.x, other.y));
  }
  return nearest;
}

/** Where a player without the ball should be: support, mark, press or hold shape. */
export function supportTarget(player, world) {
  const ball = world.ball;
  const attackX = attackGoalX(player.team);
  const defendX = defendGoalX(player.team);
  const myTeamHasIt = world.possession === player.team;
  const iHaveIt = world.carrier === player;

  if (iHaveIt) return { x: attackX, y: clamp(ball.y + (player.y - ball.y) * 0.2, PITCH.y + 30, PITCH_BOTTOM - 30) };

  if (player.role === 'GK') {
    // Hold the line between the ball and the middle of the mouth, edging out
    // as the ball comes close.
    const t = clamp(1 - dist(ball.x, ball.y, defendX, PITCH_CENTRE_Y) / 900, 0, 1);
    const offLine = 14 + t * KEEPER.patrol;
    const y = clamp(PITCH_CENTRE_Y + (ball.y - PITCH_CENTRE_Y) * 0.7, GOAL_TOP + 14, GOAL_BOTTOM - 14);
    return { x: TEAMS[player.team].attack === 1 ? PITCH.x + offLine : PITCH_RIGHT - offLine, y };
  }

  if (myTeamHasIt) {
    // When our keeper has it, come short and offer an outlet instead of
    // pushing upfield: a slow pass up the pitch is an invitation to press.
    const carrier = world.carrier;
    if (carrier && carrier.role === 'GK') {
      const t = 0.45;
      return {
        x: clamp(player.home.x + (ball.x - player.home.x) * t, PITCH.x + 40, PITCH_RIGHT - 40),
        y: clamp(player.home.y + (ball.y - player.home.y) * t, PITCH.y + 40, PITCH_BOTTOM - 40),
      };
    }
    // Spread out: push toward the attack, hold a lane away from the carrier.
    const lane = player.home.y < PITCH_CENTRE_Y ? -1 : 1;
    const spread = player.role === 'FW' ? 0.62 : 0.42;
    return {
      x: clamp(player.home.x + (attackX - player.home.x) * spread, PITCH.x + 40, PITCH_RIGHT - 40),
      y: clamp(ball.y + lane * 150, PITCH.y + 40, PITCH_BOTTOM - 40),
    };
  }

  // Defending: the nearest outfielder presses the carrier, the rest mark zones
  // between the ball and their own goal.
  const carrier = world.carrier;
  if (carrier && player.role !== 'GK') {
    const presser = nearestOutfielderTo(world, carrier.x, carrier.y, player.team);
    if (presser === player) return { x: carrier.x, y: carrier.y };
  }
  const t = player.role === 'DF' ? 0.3 : 0.5;
  return {
    x: clamp(player.home.x + (ball.x - player.home.x) * t, PITCH.x + 40, PITCH_RIGHT - 40),
    y: clamp(player.home.y + (ball.y - player.home.y) * t, PITCH.y + 40, PITCH_BOTTOM - 40),
  };
}

function nearestOutfielderTo(world, x, y, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** One step of AI movement for a player the human is not driving. */
export function aiMove(player, world, dt) {
  const target = supportTarget(player, world);
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return { mx: 0, my: 0 };
  }
  const hurry = world.carrier === player || (world.possession !== player.team && dist(player.x, player.y, world.ball.x, world.ball.y) < 220);
  // The designated presser sprints at the carrier; a carrier sprints upfield
  // with the ball; everyone else jogs. Without the carrier's sprint the
  // presser always catches him, and attacks die before they start.
  const carrier = world.carrier;
  const isPresser = carrier && carrier.team !== player.team && nearestOutfielderTo(world, carrier.x, carrier.y, player.team) === player;
  const speed = world.carrier === player
    ? PLAYER.sprintSpeed * 0.9
    : isPresser ? PLAYER.sprintSpeed * 0.92 : hurry ? PLAYER.walkSpeed * 0.94 : PLAYER.walkSpeed * 0.62;
  return { mx: (dx / d) * (speed / PLAYER.walkSpeed), my: (dy / d) * (speed / PLAYER.walkSpeed) };
}

/**
 * Decide a shot the moment it is taken: can the keeper reach the ball's
 * crossing point in time? Returns 'goal', 'save' or 'over' (over the bar).
 */
export function judgeShot(ball, keeper, rng) {
  if (ball.z > BALL.barHeight) return 'over';
  const goalX = ball.vx > 0 ? PITCH_RIGHT : PITCH.x;
  const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
  const crossY = ball.y + ball.vy * timeToLine;
  if (crossY < GOAL_TOP || crossY > GOAL_BOTTOM) return 'wide';
  const reaction = range(rng, KEEPER.reactionMin, KEEPER.reactionMax);
  const reachable = Math.abs(crossY - keeper.y) - 14;
  const diveTime = reaction + reachable / KEEPER.diveSpeed;
  if (diveTime < timeToLine) return 'save';
  return 'goal';
}

/** Where a shot should be aimed: a corner of the goal the shooter's team attacks, further from the keeper. */
export function aimAtGoal(ball, keeper, rng, team) {
  const goalX = TEAMS[team].attack === 1 ? PITCH_RIGHT : PITCH.x;
  const farCorner = Math.abs(keeper.y - GOAL_TOP) > Math.abs(keeper.y - GOAL_BOTTOM) ? GOAL_TOP + 16 : GOAL_BOTTOM - 16;
  const nearCorner = farCorner === GOAL_TOP + 16 ? GOAL_BOTTOM - 16 : GOAL_TOP + 16;
  const corner = rng() < 0.72 ? farCorner : nearCorner;
  // Most shots are on target; a few are rushed and sprayed wide of the post.
  const spray = rng() < 0.18 ? range(rng, -48, 48) : 0;
  const y = corner + range(rng, -30, 30) + spray;
  return { x: goalX, y };
}

/**
 * Autopilot for the controlled shirt: chase the ball, dribble upfield, pass
 * when closed down, shoot in range. Used by the screenshot hooks and whenever
 * the match runs unattended.
 */
export function autopilotInput(world, rng) {
  const me = world.controlled;
  const ball = world.ball;
  const intent = { mx: 0, my: 0, pass: false, shoot: false, sprint: false };
  if (!me || world.phase !== 'play') return intent;
  const goalX = attackGoalX(me.team);
  const goalDist = Math.abs(goalX - ball.x);

  if (world.carrier === me) {
    const dx = goalX - me.x;
    const dy = (PITCH_CENTRE_Y + (me.y < PITCH_CENTRE_Y ? -46 : 46)) - me.y;
    const d = Math.hypot(dx, dy) || 1;
    intent.mx = dx / d;
    intent.my = dy / d;
    intent.sprint = me.stamina > 30 && goalDist > 240;
    const presser = nearestOpponentDistance(me, world);
    // A beat between decisions: without one the autopilot passes and shoots
    // on nearly every step while it is pressured or in range.
    if (presser < 58 && world.time - (world.autoPassAt || 0) > 1.8 && rng() < 0.6) {
      intent.pass = true;
      world.autoPassAt = world.time;
    }
    if (goalDist < 230 && world.time - (world.autoShotAt || 0) > 2.6 && rng() < 0.35) {
      intent.shoot = true;
      world.autoShotAt = world.time;
    }
    return intent;
  }

  if (world.possession === me.team) {
    // Off the ball: drift into space upfield.
    const target = supportTarget(me, world);
    const dx = target.x - me.x;
    const dy = target.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      intent.mx = dx / d;
      intent.my = dy / d;
    }
    return intent;
  }

  // Chasing: run at the ball, cutting off the carrier's path.
  const carrier = world.carrier;
  const tx = carrier ? carrier.x + carrier.vx * 0.18 : ball.x;
  const ty = carrier ? carrier.y + carrier.vy * 0.18 : ball.y;
  const dx = tx - me.x;
  const dy = ty - me.y;
  const d = Math.hypot(dx, dy) || 1;
  intent.mx = dx / d;
  intent.my = dy / d;
  intent.sprint = d > 190 && me.stamina > 25;
  return intent;
}
