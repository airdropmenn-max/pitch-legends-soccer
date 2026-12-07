// Pitch Legends — ball and player physics: rolling with friction, lofted shots
// with a shadow, dribbling, passes and tackles. Pure functions over plain
// state; the world owns the rules that call them.

import { BALL, GOAL_BOTTOM, GOAL_TOP, PITCH, PITCH_BOTTOM, PITCH_RIGHT, PLAYER } from './config.js';
import { clamp } from './random.js';

/** Roll the ball one step: friction on the grass, gravity on a lofted ball. */
export function rollBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      // A bouncing ball keeps a little of its rise, then settles.
      ball.vz = ball.vz < -140 ? -ball.vz * 0.32 : 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const after = Math.max(0, speed - BALL.friction * dt);
    const scale = after / speed;
    ball.vx *= scale;
    ball.vy *= scale;
    if (after === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
}

/** Launch the ball toward (tx, ty) at `speed`, with a loft that peaks at `loft`. */
export function kickBall(ball, tx, ty, speed, loft) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.z = 0;
  // Rise fast enough to peak near the target, then fall back to the grass.
  ball.vz = loft > 0 ? Math.sqrt(2 * BALL.gravity * loft) * 0.9 : 0;
  ball.free = true;
}

/** Glue a dribbled ball a step ahead of its carrier, in the carrier's facing.
 *  The ball is clamped inside the pitch: a dribbled ball must never sit past
 *  a line, or the next pass or tackle would free it already over the line
 *  and score a goal nobody shot — only a free ball may cross one. */
export function dribbleBall(ball, carrier, facingX, facingY) {
  const ahead = PLAYER.radius + BALL.radius + 3;
  ball.x = clamp(carrier.x + facingX * ahead, PITCH.x, PITCH_RIGHT);
  ball.y = clamp(carrier.y + facingY * ahead, PITCH.y, PITCH_BOTTOM);
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.free = false;
}

/** Accelerate a player toward (mx, my) up to `topSpeed`, with a soft stop. */
export function movePlayer(player, mx, my, topSpeed, dt) {
  const targetX = mx * topSpeed;
  const targetY = my * topSpeed;
  const rate = Math.min(1, (PLAYER.acceleration * dt) / topSpeed);
  player.vx += (targetX - player.vx) * rate;
  player.vy += (targetY - player.vy) * rate;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.hypot(player.vx, player.vy) > 24) {
    player.facingX = player.vx / Math.hypot(player.vx, player.vy);
    player.facingY = player.vy / Math.hypot(player.vx, player.vy);
  }
}

/** Keep a player inside the pitch (keepers may step a little behind their line). */
export function clampToPitch(player, margin) {
  player.x = clamp(player.x, PITCH.x + margin, PITCH_RIGHT - margin);
  player.y = clamp(player.y, PITCH.y + margin, PITCH_BOTTOM - margin);
}

/** Push two overlapping players apart so the pack never stacks on one spot. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER.radius * 2 - 2;
  if (d > 0 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
  }
}

/** Is the ball over the line, inside the mouth, and low enough to count? */
export function crossedGoalLine(ball) {
  if (ball.x < PITCH.x && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return -1;
  if (ball.x > PITCH_RIGHT && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return 1;
  return 0;
}

/** Is the ball out of play anywhere other than through a goal mouth? */
export function outOfBounds(ball) {
  if (ball.y <= PITCH.y || ball.y >= PITCH_BOTTOM) return 'touchline';
  if (ball.x <= PITCH.x || ball.x >= PITCH_RIGHT) return 'goalline';
  return null;
}
