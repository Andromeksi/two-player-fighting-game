// main.js — Ember Clash: game loop, rounds, timer, CPU opponent, effects.
// One clear job: own the match state and drive fighter/combat/render/input.
import { FIGHTERS, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter } from './fighter.js';
import { resolveCombat, separateBodies } from './combat.js';
import { drawScene } from './render.js';
import { Input, shotParams } from './input.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const START_BTN = { x: 470, y: 486, w: 340, h: 68 };
const MODE_BTN = { x: 710, y: 400, w: 380, h: 50 };
const AGAIN_BTN = { x: 470, y: 450, w: 340, h: 64 };

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sfx = new Sfx();
    this.input.onFirstGesture = () => this.sfx.ensure();
    this.f1 = new Fighter(FIGHTERS.koba, 1, 340);
    this.f2 = new Fighter(FIGHTERS.sira, 2, 1280 - 340 - 100);
    this.p2mode = 'human';
    this.state = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.banner = null;
    this.winner = null;
    this.particles = [];
    this.numbers = [];
    this.hitStop = 0;
    this.shake = 0;
    this.time = 0;
    this.frozen = false; // staged screenshots render one frozen frame
    this.introFrames = 0;
    this.endFrames = 0;
    this.cpu = { nextThink: 0, plan: 'idle', planFrames: 0 };
    const { shot, seed } = shotParams();
    if (shot) {
      stageShot(this, shot, seed);
      this.frozen = true;
      // Staged shots are the canvas alone; the page hint would crop mid-line.
      document.getElementById('hint')?.remove();
    }
  }

  get fx() {
    return {
      hitStop: (n) => { this.hitStop = Math.max(this.hitStop, n); },
      shake: (n) => { this.shake = Math.max(this.shake, n); },
      sparks: (x, y, color, n) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2 + Math.random() * 5;
          this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 22, max: 22, size: 4 + Math.random() * 5, color });
        }
      },
      damageNumber: (x, y, text, color) => this.numbers.push({ x, y, text, color, life: 34, max: 34 }),
      sfx: (name) => this.sfx.play(name),
    };
  }

  startMatch() {
    this.f1.wins = 0;
    this.f2.wins = 0;
    this.round = 1;
    this.startRound();
  }

  startRound() {
    this.f1.reset(340);
    this.f2.reset(1280 - 340 - this.f2.w);
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.particles = [];
    this.numbers = [];
    this.state = 'intro';
    this.introFrames = 0;
    this.banner = { main: `ROUND ${this.round}`, sub: 'First to 2 round wins', color: '#f5e9d0', size: 84, frames: 999 };
    this.sfx.play('round');
  }

  endRound(winner) {
    const loser = winner === this.f1 ? this.f2 : this.f1;
    winner.wins++;
    winner.state = 'win';
    winner.stateFrame = 0;
    this.state = 'roundEnd';
    this.endFrames = 0;
    if (winner.wins >= ROUNDS_TO_WIN) {
      this.winner = winner;
      this.state = 'matchEnd';
      this.banner = null;
      this.sfx.play('ko');
      return;
    }
    this.banner = { main: winner.hp <= 0 && loser.hp <= 0 ? 'DRAW' : 'K.O.!', sub: `${winner.name} takes round ${this.round}`, color: '#ff2e4d', size: 110, frames: 999 };
    this.sfx.play('ko');
  }

  // Simple CPU: approach, strike in range, block sometimes, jump rarely.
  cpuInput() {
    const me = this.f2, foe = this.f1;
    const intent = { left: false, right: false, jump: false, block: false, crouch: false, punch: false, kick: false, special: false };
    if (this.cpu.planFrames <= 0) {
      this.cpu.planFrames = 14 + Math.floor(Math.random() * 22);
      const dist = Math.abs(me.centerX - foe.centerX);
      const r = Math.random();
      if (foe.state === 'attack' && dist < 220 && r < 0.45) this.cpu.plan = 'block';
      else if (dist > 150) this.cpu.plan = me.centerX < foe.centerX ? 'approachR' : 'approachL';
      else if (r < 0.3) this.cpu.plan = 'kick';
      else if (r < 0.55) this.cpu.plan = 'punch';
      else if (r < 0.65 && me.meter >= 50) this.cpu.plan = 'special';
      else if (r < 0.72) this.cpu.plan = 'jump';
      else this.cpu.plan = 'retreat';
    }
    this.cpu.planFrames--;
    switch (this.cpu.plan) {
      case 'approachR': intent.right = true; break;
      case 'approachL': intent.left = true; break;
      case 'retreat': intent.left = me.centerX > foe.centerX; intent.right = me.centerX < foe.centerX; break;
      case 'block': intent.block = true; break;
      case 'jump': intent.jump = this.cpu.planFrames === 20; break;
      case 'punch': intent.punch = this.cpu.planFrames === 20; break;
      case 'kick': intent.kick = this.cpu.planFrames === 20; break;
      case 'special': intent.special = this.cpu.planFrames === 20; break;
    }
    return intent;
  }

  step() {
    this.time++;
    const inp = this.input;
    if (this.state === 'title') {
      if (inp.hit('Enter') || inp.clickIn(START_BTN)) {
        this.sfx.play('click');
        this.startMatch();
      } else if (inp.clickIn(MODE_BTN)) {
        this.p2mode = this.p2mode === 'cpu' ? 'human' : 'cpu';
        this.sfx.play('click');
      }
      this.f1.state = 'idle';
      this.f2.state = 'idle';
      this.f1.stateFrame++;
      this.f2.stateFrame++;
      inp.endFrame();
      return;
    }
    if (this.state === 'matchEnd') {
      if (inp.hit('Enter') || inp.clickIn(AGAIN_BTN)) {
        this.sfx.play('click');
        this.startMatch();
      }
      inp.endFrame();
      return;
    }
    if (this.state === 'intro') {
      this.introFrames++;
      if (this.introFrames === 45) this.banner = { main: 'FIGHT!', sub: '', color: '#ffe066', size: 110, frames: 40 };
      if (this.introFrames >= 75) {
        this.state = 'fight';
        this.banner = null;
      }
      inp.endFrame();
      return;
    }
    if (this.state === 'roundEnd') {
      this.endFrames++;
      if (this.endFrames >= 130) {
        this.round++;
        this.startRound();
      }
      inp.endFrame();
      return;
    }
    // state === 'fight'
    if (this.hitStop > 0) {
      this.hitStop--;
      inp.endFrame();
      return;
    }
    // Timer.
    this.timerFrames++;
    if (this.timerFrames >= 60) {
      this.timerFrames = 0;
      this.timer--;
      if (this.timer <= 0) {
        const winner = this.f1.hp === this.f2.hp ? null : (this.f1.hp > this.f2.hp ? this.f1 : this.f2);
        if (!winner) {
          // Draw on time: no one scores, the same round is replayed.
          this.state = 'roundEnd';
          this.endFrames = 0;
          this.round--;
          this.banner = { main: 'DRAW', sub: 'Round replayed', color: '#f5e9d0', size: 110, frames: 999 };
        } else {
          this.endRound(winner);
        }
        inp.endFrame();
        return;
      }
    }
    // Intents.
    const i1 = inp.player('p1');
    const i2 = this.p2mode === 'cpu' ? this.cpuInput() : inp.player('p2');
    if (i1.punch && this.f1.canAct()) this.f1.startAttack('punch');
    else if (i1.kick && this.f1.canAct()) this.f1.startAttack('kick');
    else if (i1.special && this.f1.canAct()) this.f1.startAttack('special');
    if (i1.jump && this.f1.canAct() && this.f1.onGround) this.sfx.play('jump');
    if (i2.punch && this.f2.canAct()) this.f2.startAttack('punch');
    else if (i2.kick && this.f2.canAct()) this.f2.startAttack('kick');
    else if (i2.special && this.f2.canAct()) this.f2.startAttack('special');
    if (i2.jump && this.f2.canAct() && this.f2.onGround) this.sfx.play('jump');
    this.f1.update(i1, this.f2);
    this.f2.update(i2, this.f1);
    separateBodies(this.f1, this.f2);
    resolveCombat(this.f1, this.f2, this.fx);
    // Round end by KO.
    if (this.f2.hp <= 0 && this.f2.state === 'ko') this.endRound(this.f1);
    else if (this.f1.hp <= 0 && this.f1.state === 'ko') this.endRound(this.f2);
    // Particles + numbers.
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life--; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const n of this.numbers) { n.y -= 1.2; n.life--; }
    this.numbers = this.numbers.filter((n) => n.life > 0);
    if (this.banner) {
      this.banner.frames--;
      if (this.banner.frames <= 0) this.banner = null;
    }
    if (this.shake > 0) this.shake *= 0.82;
    if (this.shake < 0.4) this.shake = 0;
    inp.endFrame();
  }

  frame() {
    if (!this.frozen) this.step();
    drawScene(this.ctx, this, this.time);
    requestAnimationFrame(() => this.frame());
  }
}

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const game = new Game(canvas);
window.__emberClash = game; // for playtesting hooks
game.frame();
