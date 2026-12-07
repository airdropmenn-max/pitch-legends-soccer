// Pitch Legends — everything on screen: the stands and their wave, the marked
// pitch, both goals, the kits, the lofted ball and its shadow, the ball boy,
// confetti, the scoreboard, the banners and the title / full-time screens.
// The scoreboard and clock are drawn on the canvas so every screenshot shows
// the match state, even shrunk to a contact sheet.

import {
  BALL, FONT, GOAL, GOAL_BOTTOM, GOAL_TOP, PALETTE, PITCH, PITCH_BOTTOM,
  PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_RIGHT, PLAYER, TEAMS, VIEW,
} from './config.js';
import { clamp, makeRng, range } from './random.js';
import { clockText, scoreText } from './world.js';

/** The crowd is seated once, from a fixed seed, so the stands never shimmer. */
const CROWD = (() => {
  const rng = makeRng(20261207);
  const dots = [];
  const rows = [16, 34, 52, 668, 686, 704];
  for (const y of rows) {
    for (let x = 24; x < VIEW.width - 16; x += 17) {
      dots.push({
        x: x + range(rng, -4, 4),
        y: y + range(rng, -3, 3),
        colour: PALETTE.crowd[Math.floor(rng() * PALETTE.crowd.length)],
        phase: range(rng, 0, Math.PI * 2),
        size: range(rng, 3.4, 5.2),
      });
    }
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.width, PITCH.y - 8);
  ctx.fillRect(0, PITCH_BOTTOM + 8, VIEW.width, VIEW.height - PITCH_BOTTOM - 8);
  ctx.fillStyle = PALETTE.standEdge;
  ctx.fillRect(0, PITCH.y - 8, VIEW.width, 8);
  ctx.fillRect(0, PITCH_BOTTOM, VIEW.width, 8);
  for (const dot of CROWD) {
    let lift = 0;
    if (world.crowdWave > 0) {
      const wave = Math.sin(dot.x * 0.021 - world.time * 11);
      lift = Math.max(0, wave) * 20 * world.crowdWave;
    }
    if (world.crowdExcite > 0) lift += Math.abs(Math.sin(world.time * 17 + dot.phase)) * 4 * world.crowdExcite;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards along the touchlines, in the clubs' colours.
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillRect(PITCH.x, PITCH.y - 8, 300, 8);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillRect(PITCH_RIGHT - 300, PITCH.y - 8, 300, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(PITCH.x, PITCH_BOTTOM, 300, 8);
  ctx.fillStyle = '#06d6a0';
  ctx.fillRect(PITCH_RIGHT - 300, PITCH_BOTTOM, 300, 8);
}

function drawPitch(ctx) {
  const stripes = 10;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE_X, PITCH.y);
  ctx.lineTo(PITCH_CENTRE_X, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes and spots, both ends.
  for (const side of [1, -1]) {
    const edge = side === 1 ? PITCH.x : PITCH_RIGHT;
    const boxX = side === 1 ? PITCH.x : PITCH_RIGHT - 168;
    ctx.strokeRect(boxX, PITCH_CENTRE_Y - 158, 168, 316);
    const goalBoxX = side === 1 ? PITCH.x : PITCH_RIGHT - 74;
    ctx.strokeRect(goalBoxX, PITCH_CENTRE_Y - 104, 74, 208);
    const spotX = side === 1 ? PITCH.x + 118 : PITCH_RIGHT - 118;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: a quarter circle into the pitch at each corner.
  const corners = [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH_RIGHT, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI, (Math.PI * 3) / 2],
    [PITCH.x, PITCH_BOTTOM, (Math.PI * 3) / 2, Math.PI * 2],
  ];
  for (const [cx, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 20, start, end);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const x = side === -1 ? PITCH.x - GOAL.depth : PITCH_RIGHT;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, GOAL_TOP, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 1;
  for (let gx = x + 4; gx <= x + GOAL.depth; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
  }
  for (let gy = GOAL_TOP + 6; gy <= GOAL_BOTTOM; gy += 8) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + GOAL.depth, gy);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.post;
  ctx.fillRect(side === -1 ? PITCH.x - GOAL.post : PITCH_RIGHT, GOAL_TOP - GOAL.post, GOAL.post, GOAL.mouth + GOAL.post * 2);
  ctx.fillRect(side === -1 ? PITCH.x - GOAL.post : PITCH_RIGHT, GOAL_TOP - GOAL.post, GOAL.depth + GOAL.post, GOAL.post);
  ctx.fillRect(side === -1 ? PITCH.x - GOAL.post : PITCH_RIGHT, GOAL_BOTTOM, GOAL.depth + GOAL.post, GOAL.post);
}

function drawBallBoy(ctx, world) {
  const boy = world.ballBoy;
  if (!boy.active) return;
  const bob = Math.sin(world.time * 16) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(boy.x, boy.y + 11, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.arc(boy.x, boy.y + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a3c00';
  ctx.beginPath();
  ctx.arc(boy.x, boy.y - 11 + bob, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BB', boy.x, boy.y + 3 + bob);
  if (boy.hasBall) {
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(boy.x + 12, boy.y - 8 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, world) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const isControlled = world.controlled === player && world.phase === 'play';
  if (isControlled) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
    ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 26);
    ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isKeeper ? team.dark : team.colour;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = isControlled ? 3.5 : 2.5;
  ctx.strokeStyle = isControlled ? '#ffd166' : team.trim;
  ctx.stroke();
  if (player.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(player.flash * 2.4, 0, 0.85)})`;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), player.x, player.y + 0.5);
  if (isControlled) {
    const w = 36;
    const frac = clamp(player.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, player.x - w / 2, player.y + PLAYER.radius + 6, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = frac > 0.35 ? '#7ee081' : '#ff6b6b';
    roundRect(ctx, player.x - w / 2 + 1, player.y + PLAYER.radius + 7, (w - 2) * frac, 3, 1.5);
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // While the ball boy carries it, the ball rides in his hands (drawn by
  // drawBallBoy) — drawing it again at his centre would hide him entirely.
  if (world.ballBoy.active && world.ballBoy.hasBall) return;
  const z = ball.z;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 200) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 0.07, ball.y - ball.vy * 0.07);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  const shadowScale = clamp(1 - z / 150, 0.35, 1);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_RADIUS * shadowScale + 2, 4 * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - z * 0.85;
  const r = BALL_RADIUS + z * 0.05;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#1c2733';
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.62, by + Math.sin(a) * r * 0.62, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

const BALL_RADIUS = BALL.radius;

function drawConfetti(ctx, world) {
  for (const piece of world.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = clamp(piece.life, 0, 1);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const w = 500;
  const h = 48;
  const clockW = 86;
  const gap = 8;
  const totalW = w + gap + clockW;
  const x = (VIEW.width - totalW) / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillRect(x + 14, y + 14, 14, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText('COMETS', x + 36, y + h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText('FALCONS', x + w - 36, y + h / 2 + 1);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillRect(x + w - 28, y + 14, 14, 20);
  ctx.font = `bold 27px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, x + w / 2, y + h / 2 + 1);
  // The clock gets its own pill so it never crowds the scoreline.
  const cx = x + w + gap;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, cx, y, clockW, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(clockText(world), cx + clockW / 2, y + h / 2 + 1);
}

function drawHint(ctx, world) {
  if (world.phase !== 'play') return;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = 'WASD / arrows move   ·   X pass   ·   SPACE shoot   ·   SHIFT sprint   ·   P pause';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(12,16,28,0.66)';
  roundRect(ctx, (VIEW.width - w) / 2, VIEW.height - 30, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 19);
}

function drawBanner(ctx, world) {
  const banner = world.banner;
  if (!banner) return;
  const pop = banner.t > 2.2 ? 1 + (banner.t - 2.2) * 0.4 : 1;
  const colour = banner.text === 'GOAL!' && world.goalTeam !== null ? TEAMS[world.goalTeam].colour : PALETTE.accent;
  ctx.save();
  ctx.translate(VIEW.width / 2, 250);
  ctx.scale(pop, pop);
  ctx.font = `bold 84px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8,10,18,0.85)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = colour;
  ctx.fillText(banner.text, 0, 0);
  ctx.font = `bold 24px ${FONT}`;
  ctx.lineWidth = 6;
  ctx.strokeText(banner.sub, 0, 62);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(banner.sub, 0, 62);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,18,0.74)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 74px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('PITCH LEGENDS', VIEW.width / 2, 168);
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(VIEW.width / 2 - 130, 212, 260, 5);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('5-a-side football  ·  2-minute match  ·  most goals wins', VIEW.width / 2, 252);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillText('● COMETS', VIEW.width / 2 - 130, 300);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillText('FALCONS ●', VIEW.width / 2 + 130, 300);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD / arrows — move      X — pass      SPACE / Z — shoot      SHIFT — sprint (stamina)', VIEW.width / 2, 372);
  ctx.fillText('Teammates find space · opponents press · keepers dive · the ball boy fetches every loose ball', VIEW.width / 2, 404);
  const pulse = 0.65 + Math.sin(world.time * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 478);
  ctx.globalAlpha = 1;
  let best = null;
  try {
    best = JSON.parse(localStorage.getItem('pitch-legends.best') || 'null');
  } catch {
    best = null;
  }
  if (best) {
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best result so far: Comets ${best.for} — ${best.against} Falcons`, VIEW.width / 2, 524);
  }
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('FULL TIME', VIEW.width / 2, 190);
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(scoreText(world), VIEW.width / 2, 272);
  const result = world.winner === null
    ? 'A draw — honours even at the Legends Ground.'
    : world.winner === 0
      ? 'COMETS WIN! The Falcons go home empty-handed.'
      : 'FALCONS WIN! The Comets will want a rematch.';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(result, VIEW.width / 2, 336);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Shots ${world.stats.shots}   ·   Passes ${world.stats.passes}   ·   Saves ${world.stats.saves}   ·   Tackles ${world.stats.tackles}`,
    VIEW.width / 2,
    384,
  );
  const pulse = 0.65 + Math.sin(world.time * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = `bold 25px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('Press ENTER to play again', VIEW.width / 2, 452);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 38);
}

/** Draw one frame of the match. */
export function draw(ctx, world, paused) {
  ctx.save();
  if (world.shake > 0.4) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  ctx.fillStyle = PALETTE.standEdge;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  drawBallBoy(ctx, world);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();
  drawScoreboard(ctx, world);
  drawHint(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (paused) drawPaused(ctx);
}
