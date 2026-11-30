// render.js — everything the eye sees: stage, fighters, particles, HUD, screens.
// One clear job: given the game state, paint one frame on the canvas.
import { GROUND_Y, PALETTE, VIEW_H, VIEW_W } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = 'rgba(10,6,24,0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// --- stage ---
function drawStage(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(0.8, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.floorDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun + skyline.
  const sunX = 640, sunY = 250;
  const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
  sg.addColorStop(0, PALETTE.sunCore);
  sg.addColorStop(0.6, PALETTE.sun);
  sg.addColorStop(1, 'rgba(255,154,61,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a3d';
  const towers = [[0, 420, 90, 200], [110, 460, 70, 160], [900, 440, 110, 180], [1030, 470, 80, 150], [1140, 430, 140, 190]];
  for (const [x, y, w, h] of towers) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffd27f';
  for (let i = 0; i < 26; i++) {
    const wx = (i * 137) % 1200 + 30;
    const wy = 430 + ((i * 61) % 120);
    if ((i * 7) % 3 === 0) ctx.fillRect(wx, wy, 5, 7);
  }
  // Floor.
  ctx.fillStyle = PALETTE.floorTop;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = PALETTE.floorLine;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 8; i++) ctx.fillRect(60 + i * 160, GROUND_Y + 34, 90, 4);
  // Drifting embers.
  ctx.fillStyle = 'rgba(255,180,90,0.5)';
  for (let i = 0; i < 12; i++) {
    const ex = (i * 211 + t * 0.4) % 1280;
    const ey = 120 + ((i * 97 + t * 0.25) % 420);
    ctx.fillRect(ex, ey, 3, 3);
  }
}

// --- fighters ---
function drawFighter(ctx, f, t) {
  const cx = f.centerX;
  const feet = f.y + f.h;
  const top = f.y;
  const s = f.h / 205; // scale
  const dir = f.facing;
  ctx.save();
  ctx.translate(cx, feet);
  ctx.scale(dir * s, s);
  const w = f.w / s;
  const bob = f.state === 'idle' ? Math.sin((t + (f.side === 2 ? 40 : 0)) * 0.12) * 3 : 0;
  const crouchDrop = (f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun') ? 42 : 0;
  const hipY = -118 + bob * 0.4 + crouchDrop;
  const headY = -188 + bob + crouchDrop;
  const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' ? 0.14 : 0;
  ctx.rotate(lean);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.55, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === 'ko') {
    // Lying flat: rotate the whole body onto the ground and draw it as usual.
    ctx.rotate(-Math.PI / 2 * 0.92);
  }
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 22 : 0;
  const jumpPose = f.state === 'jump';
  // Legs.
  const legColor = f.dark;
  if (jumpPose) {
    limb(ctx, -8, hipY, -26, -46, 15, legColor);
    limb(ctx, 8, hipY, 30, -58, 15, legColor);
  } else if (f.state === 'attack' && f.attack && f.attack.kind === 'kick') {
    limb(ctx, -10, hipY, -24, -8, 15, legColor);
    limb(ctx, 10, hipY, 96, -84, 16, legColor); // extended kick
  } else {
    limb(ctx, -9, hipY, -16 - walkSwing, -6, 15, legColor);
    limb(ctx, 9, hipY, 16 + walkSwing, -6, 15, legColor);
  }
  // Torso.
  ctx.fillStyle = f.color;
  rr(ctx, -w * 0.30, hipY - 66, w * 0.60, 72, 14);
  ctx.fill();
  ctx.fillStyle = f.dark;
  rr(ctx, -w * 0.30, hipY - 66, w * 0.60, 16, 8);
  ctx.fill();
  // Belt + chest mark.
  ctx.fillStyle = PALETTE.hudFrame;
  ctx.fillRect(-w * 0.30, hipY - 8, w * 0.60, 7);
  // Arms.
  const armColor = f.color;
  const guardY = hipY - 44;
  if (f.state === 'attack' && f.attack && f.attack.kind === 'punch') {
    limb(ctx, 12, guardY, 92, guardY - 6, 14, armColor); // extended punch
    limb(ctx, -12, guardY, -26, guardY + 16, 13, armColor);
  } else if (f.state === 'attack' && f.attack && f.attack.kind === 'special') {
    limb(ctx, 12, guardY, 58, guardY - 78, 15, armColor); // uppercut arm up
    limb(ctx, -12, guardY, -30, guardY + 10, 13, armColor);
  } else if (f.state === 'win') {
    limb(ctx, 12, guardY, 52, guardY - 96, 14, armColor); // raised fist
    limb(ctx, -12, guardY, -28, guardY + 18, 13, armColor);
  } else if (f.state === 'block' || f.state === 'blockstun') {
    limb(ctx, 12, guardY, 34, guardY - 26, 14, armColor);
    limb(ctx, -12, guardY, 30, guardY - 8, 14, armColor);
    ctx.fillStyle = 'rgba(191,233,255,0.35)';
    rr(ctx, 26, guardY - 52, 14, 74, 7);
    ctx.fill();
  } else {
    const swing = f.state === 'walk' ? walkSwing * 0.5 : 0;
    limb(ctx, 12, guardY, 30 + swing, guardY + 22, 13, armColor);
    limb(ctx, -12, guardY, -28 - swing, guardY + 18, 13, armColor);
  }
  drawBody(ctx, f, headY, hipY, t, f.state);
  ctx.restore();
}

function drawBody(ctx, f, headY, hipY, t, state) {
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(6, headY, 21, 0, Math.PI * 2);
  ctx.fill();
  // Hair / silhouette marker — the identity read at a glance.
  if (f.name === 'KOBA') {
    ctx.fillStyle = f.dark;
    ctx.beginPath();
    ctx.moveTo(-14, headY - 8);
    ctx.lineTo(2, headY - 34);
    ctx.lineTo(12, headY - 12);
    ctx.lineTo(24, headY - 28);
    ctx.lineTo(26, headY - 2);
    ctx.lineTo(-16, headY - 2);
    ctx.closePath();
    ctx.fill();
    // Headband.
    ctx.fillStyle = PALETTE.spark;
    ctx.fillRect(-15, headY - 12, 44, 6);
  } else {
    // SIRA: ponytail + scarf.
    ctx.fillStyle = f.dark;
    ctx.beginPath();
    ctx.arc(-12, headY - 6, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-24, headY - 4, 10, 44 + Math.sin(t * 0.2) * 6);
    ctx.fillStyle = f.light;
    ctx.fillRect(-16, headY + 8, 34, 8); // scarf
    ctx.fillRect(-16, headY + 8, 8, 26 + Math.sin(t * 0.25) * 5);
  }
  // Eyes.
  ctx.fillStyle = '#14101e';
  ctx.fillRect(10, headY - 3, 5, 5);
  if (state === 'ko') {
    ctx.strokeStyle = '#14101e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, headY - 6);
    ctx.lineTo(16, headY + 2);
    ctx.moveTo(16, headY - 6);
    ctx.lineTo(8, headY + 2);
    ctx.stroke();
  }
  // KO stars.
  if (state === 'ko') {
    ctx.fillStyle = PALETTE.spark;
    for (let i = 0; i < 3; i++) {
      const a = t * 0.08 + i * 2.1;
      ctx.beginPath();
      ctx.arc(6 + Math.cos(a) * 34, headY - 26 + Math.sin(a) * 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- particles & damage numbers ---
function drawParticles(ctx, list) {
  for (const p of list) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawNumbers(ctx, list) {
  for (const n of list) {
    ctx.globalAlpha = Math.max(0, n.life / n.max);
    text(ctx, n.text, n.x, n.y, 30, n.color);
  }
  ctx.globalAlpha = 1;
}

// --- HUD ---
function healthBar(ctx, x, y, w, hp, color, flip) {
  ctx.fillStyle = 'rgba(8,6,18,0.85)';
  rr(ctx, x - 3, y - 3, w + 6, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#3d1e1e';
  ctx.fillRect(x, y, w, 24);
  const hw = Math.max(0, (w * hp) / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - hw, y, hw, 24);
  else ctx.fillRect(x, y, hw, 24);
  ctx.strokeStyle = PALETTE.hudFrame;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 24);
}

function drawHUD(ctx, g) {
  const barW = 480;
  // Player 1 (left).
  text(ctx, g.f1.name, 70, 46, 26, g.f1.color, 'left');
  text(ctx, g.f1.title, 70, 74, 15, PALETTE.textDim, 'left', 700);
  healthBar(ctx, 70, 92, barW, g.f1.hp, g.f1.color, false);
  // Player 2 (right).
  text(ctx, g.f2.name, 1210, 46, 26, g.f2.color, 'right');
  text(ctx, g.f2.title, 1210, 74, 15, PALETTE.textDim, 'right', 700);
  healthBar(ctx, 730, 92, barW, g.f2.hp, g.f2.color, true);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < g.f1.wins ? g.f1.color : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(96 + i * 26, 140, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < g.f2.wins ? g.f2.color : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(1184 - i * 26, 140, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meter bars.
  ctx.fillStyle = 'rgba(8,6,18,0.85)';
  ctx.fillRect(70, 158, barW, 10);
  ctx.fillStyle = g.f1.color;
  ctx.fillRect(70, 158, (barW * g.f1.meter) / 100, 10);
  ctx.fillStyle = 'rgba(8,6,18,0.85)';
  ctx.fillRect(730, 158, barW, 10);
  ctx.fillStyle = g.f2.color;
  ctx.fillRect(730 + barW - (barW * g.f2.meter) / 100, 158, (barW * g.f2.meter) / 100, 10);
  text(ctx, 'SPECIAL READY', 70, 182, 13, g.f1.meter >= 50 ? PALETTE.spark : 'rgba(245,233,208,0.25)', 'left', 800);
  text(ctx, 'SPECIAL READY', 1210, 182, 13, g.f2.meter >= 50 ? PALETTE.spark : 'rgba(245,233,208,0.25)', 'right', 800);
  // Timer.
  ctx.fillStyle = PALETTE.hudBg;
  ctx.beginPath();
  ctx.arc(640, 112, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudFrame;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, String(Math.max(0, Math.ceil(g.timer))), 640, 114, 40, PALETTE.text);
  text(ctx, `ROUND ${g.round}`, 640, 176, 18, PALETTE.textDim, 'center', 800);
}

function drawBanner(ctx, banner) {
  if (!banner) return;
  const alpha = Math.min(1, banner.frames / 20);
  ctx.globalAlpha = alpha;
  text(ctx, banner.main, 640, 300, banner.size || 92, banner.color || PALETTE.text);
  if (banner.sub) text(ctx, banner.sub, 640, 372, 26, PALETTE.textDim);
  ctx.globalAlpha = 1;
}

// --- screens ---
function drawTitle(ctx, g, t) {
  text(ctx, 'EMBER CLASH', 640, 150, 96, PALETTE.sun);
  text(ctx, 'T W O - P L A Y E R   F I G H T I N G', 640, 216, 26, PALETTE.text);
  text(ctx, 'Best of 3 rounds · First to 2 round wins takes the match', 640, 252, 19, PALETTE.textDim, 'center', 700);
  // Controls.
  ctx.fillStyle = 'rgba(8,6,18,0.72)';
  rr(ctx, 190, 300, 380, 150, 12);
  ctx.fill();
  rr(ctx, 710, 300, 380, 150, 12);
  ctx.fill();
  text(ctx, 'PLAYER 1 — KOBA', 380, 326, 22, PALETTE.p1);
  text(ctx, 'A / D move · W jump · S block', 380, 362, 17, PALETTE.text, 'center', 700);
  text(ctx, 'F punch · G kick · H special', 380, 390, 17, PALETTE.text, 'center', 700);
  text(ctx, 'PLAYER 2 — SIRA', 900, 326, 22, PALETTE.p2);
  text(ctx, '← / → move · ↑ jump · ↓ block', 900, 362, 17, PALETTE.text, 'center', 700);
  text(ctx, 'K punch · L kick · P special', 900, 390, 17, PALETTE.text, 'center', 700);
  text(ctx, 'P2: ' + (g.p2mode === 'cpu' ? 'CPU OPPONENT' : 'HUMAN — same keyboard'), 900, 424, 16, PALETTE.spark, 'center', 800);
  // Start button.
  const pulse = 1 + Math.sin(t * 0.1) * 0.03;
  ctx.save();
  ctx.translate(640, 520);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.p1;
  rr(ctx, -170, -34, 340, 68, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudFrame;
  ctx.lineWidth = 3;
  rr(ctx, -170, -34, 340, 68, 12);
  ctx.stroke();
  text(ctx, '▶  START FIGHT', 0, 2, 30, '#fff');
  ctx.restore();
  text(ctx, 'Press ENTER or click START · click P2 line to switch HUMAN / CPU', 640, 586, 17, PALETTE.textDim, 'center', 700);
  text(ctx, 'Mouse works on every button · No network, runs offline', 640, 616, 15, PALETTE.textDim, 'center', 700);
}

function drawVictory(ctx, g) {
  ctx.fillStyle = 'rgba(8,6,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = g.winner;
  text(ctx, w.name, 640, 240, 110, w.color);
  text(ctx, 'WINS THE MATCH', 640, 330, 44, PALETTE.text);
  text(ctx, `${g.f1.wins} — ${g.f2.wins}  ·  ${w.title}`, 640, 392, 24, PALETTE.textDim, 'center', 700);
  ctx.fillStyle = PALETTE.p1;
  rr(ctx, 470, 450, 340, 64, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudFrame;
  ctx.lineWidth = 3;
  rr(ctx, 470, 450, 340, 64, 12);
  ctx.stroke();
  text(ctx, '↻  PLAY AGAIN', 640, 483, 28, '#fff');
  text(ctx, 'Press ENTER or click PLAY AGAIN', 640, 548, 17, PALETTE.textDim, 'center', 700);
}

export function drawScene(ctx, g, t) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawStage(ctx, t);
  if (g.state === 'title') {
    drawFighter(ctx, g.f1, t);
    drawFighter(ctx, g.f2, t);
    drawTitle(ctx, g, t);
  } else {
    drawFighter(ctx, g.f1, t);
    drawFighter(ctx, g.f2, t);
    drawParticles(ctx, g.particles);
    drawNumbers(ctx, g.numbers);
    drawHUD(ctx, g);
    drawBanner(ctx, g.banner);
    if (g.state === 'matchEnd') drawVictory(ctx, g);
    if (g.state !== 'fight' && g.state !== 'matchEnd' && g.state !== 'roundEnd') {
      text(ctx, 'P1: A/D/W/S + F/G/H    ·    P2: Arrows + K/L/P', 640, 690, 16, PALETTE.textDim, 'center', 700);
    }
  }
  ctx.restore();
}
