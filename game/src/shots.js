// shots.js — deterministic screenshot staging for ?shot=start|fight|ko|win.
// One clear job: put the real game into the exact state each screenshot shows,
// using only the game's own state (positions, health, particles, banners).
// The frame is then rendered frozen, so every capture is stable.
import { GROUND_Y } from './config.js';

function seedRand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function stageShot(g, shot, seed) {
  const rnd = seedRand(seed);
  const f1 = g.f1, f2 = g.f2;
  if (shot === 'start' || shot === 'title') {
    g.state = 'title';
    // Flank the control panels so both fighters are fully visible.
    f1.reset(150);
    f2.reset(1280 - 150 - f2.w);
    f1.state = 'idle';
    f2.state = 'idle';
    return;
  }
  if (shot === 'fight' || shot === 'play') {
    g.state = 'fight';
    g.round = 1;
    g.timer = 42;
    f1.reset(480);
    f2.reset(700);
    f1.hp = 72;
    f2.hp = 55;
    f1.meter = 62;
    f2.meter = 38;
    // P1 mid-kick, P2 reeling from the hit: a real attack frame.
    f1.startAttack('kick');
    f1.stateFrame = f1.attack.startup + 1;
    f2.state = 'hit';
    f2.stateFrame = 4;
    f2.vx = 2;
    for (let i = 0; i < 14; i++) {
      g.particles.push({
        x: 700 + (rnd() - 0.5) * 70,
        y: 420 + (rnd() - 0.5) * 60,
        vx: (rnd() - 0.5) * 6, vy: (rnd() - 0.5) * 6,
        life: 30, max: 30, size: 5 + rnd() * 6,
        color: i % 3 === 0 ? '#ffe066' : (i % 3 === 1 ? f1.color : f2.color),
      });
    }
    g.numbers.push({ x: 720, y: 380, text: '-9', color: '#ffffff', life: 30, max: 30 });
    return;
  }
  if (shot === 'ko' || shot === 'end') {
    g.state = 'roundEnd';
    g.round = 2;
    g.timer = 17;
    f1.reset(560);
    f2.reset(760);
    f1.hp = 34;
    f2.hp = 0;
    f1.meter = 80;
    f2.meter = 20;
    f1.wins = 1;
    f2.state = 'ko';
    f2.stateFrame = 20;
    f2.y = GROUND_Y - f2.h;
    g.banner = { main: 'K.O.!', sub: 'KOBA takes round 2', color: '#ff2e4d', size: 110, frames: 999 };
    for (let i = 0; i < 22; i++) {
      g.particles.push({
        x: 820 + (rnd() - 0.5) * 160,
        y: 460 + (rnd() - 0.5) * 120,
        vx: (rnd() - 0.5) * 8, vy: -rnd() * 5,
        life: 40, max: 40, size: 5 + rnd() * 8,
        color: i % 3 === 0 ? '#ffe066' : (i % 3 === 1 ? f1.color : '#ffffff'),
      });
    }
    return;
  }
  if (shot === 'win' || shot === 'victory') {
    g.state = 'matchEnd';
    g.round = 3;
    g.timer = 0;
    // Winner left of the PLAY AGAIN button, loser flat on the right.
    f1.reset(230);
    f2.reset(950);
    f1.hp = 41;
    f2.hp = 0;
    f1.wins = 2;
    f2.wins = 0;
    f1.state = 'win';
    f2.state = 'ko';
    f2.stateFrame = 40;
    g.winner = f1;
    return;
  }
}
