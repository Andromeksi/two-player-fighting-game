// fighter.js — one fighter: body, state machine and move data.
// States: idle, walk, jump, crouch, block, attack, hit, blockstun, ko, win.
import { FIGHTER_H, FIGHTER_W, GRAVITY, GROUND_Y, JUMP_SPEED, STAGE_LEFT, STAGE_RIGHT } from './config.js';

export class Fighter {
  constructor(def, side, x) {
    this.def = def;
    this.name = def.name;
    this.title = def.title;
    this.color = def.color;
    this.dark = def.dark;
    this.light = def.light;
    this.bulk = def.bulk;
    this.side = side; // 1 = left player, 2 = right player
    this.x = x;
    this.y = GROUND_Y - FIGHTER_H;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 1 ? 1 : -1;
    this.hp = 100;
    this.meter = 0;
    this.wins = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.attack = null; // active move definition while attacking
    this.attackHasHit = false;
    this.walkPhase = 0;
    this.onGround = true;
  }

  get w() { return FIGHTER_W * this.bulk; }
  get h() { return FIGHTER_H; }
  get centerX() { return this.x + this.w / 2; }
  get hurtTop() { return this.y + (this.state === 'crouch' || this.state === 'block' ? 70 : 0); }

  reset(x) {
    this.x = x;
    this.y = GROUND_Y - FIGHTER_H;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 1 ? 1 : -1;
    this.hp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.attack = null;
    this.attackHasHit = false;
  }

  busy() {
    return ['attack', 'hit', 'blockstun', 'ko', 'win'].includes(this.state);
  }

  canAct() {
    return ['idle', 'walk', 'crouch', 'block', 'jump'].includes(this.state);
  }

  startAttack(kind) {
    const move = this.def.moves[kind];
    if (!move) return false;
    if (kind === 'special' && this.meter < move.cost) return false;
    if (kind === 'special') this.meter -= move.cost;
    this.attack = { kind, ...move };
    this.attackHasHit = false;
    this.state = 'attack';
    this.stateFrame = 0;
    return true;
  }

  takeHit(move, attackerFacing) {
    if (this.state === 'ko') return 0;
    const blocked = this.state === 'block' || this.state === 'crouch';
    if (blocked) {
      this.hp = Math.max(0, this.hp - 1); // chip damage only
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.vx = attackerFacing * 2;
      this.meter = Math.min(100, this.meter + 4);
      return 1;
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.state = 'hit';
    this.stateFrame = 0;
    this.vx = attackerFacing * move.knock;
    if (move.launch) this.vy = move.launch;
    this.meter = Math.min(100, this.meter + 4);
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
      this.vy = -8;
    }
    return move.damage;
  }

  // Attack hitbox while the move is in its active window; null otherwise.
  attackBox() {
    if (this.state !== 'attack' || !this.attack) return null;
    const m = this.attack;
    const f = this.stateFrame;
    if (f < m.startup || f >= m.startup + m.active) return null;
    const reach = m.reach;
    const x0 = this.facing === 1 ? this.centerX : this.centerX - reach;
    return { x: x0, y: this.y + 55, w: reach, h: 90, move: m };
  }

  hurtBox() {
    return { x: this.x, y: this.hurtTop, w: this.w, h: this.y + this.h - this.hurtTop };
  }

  update(input, opponent) {
    this.stateFrame++;
    // Face the opponent while free.
    if (this.canAct() || this.state === 'idle') {
      this.facing = opponent.centerX >= this.centerX ? 1 : -1;
    }
    // Attack timeline.
    if (this.state === 'attack' && this.attack) {
      const total = this.attack.startup + this.attack.active + this.attack.recovery;
      if (this.stateFrame >= total) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.attack = null;
      }
      this.vx = 0;
    } else if (this.state === 'hit') {
      if (this.stateFrame >= 14) { this.state = 'idle'; this.stateFrame = 0; }
    } else if (this.state === 'blockstun') {
      if (this.stateFrame >= 10) { this.state = 'idle'; this.stateFrame = 0; }
    } else if (this.state === 'ko') {
      // stays down; gravity settles the launch
    } else if (this.state === 'win') {
      // victory pose, no movement
    } else {
      // Free states: read input.
      const left = input.left, right = input.right;
      if (input.jump && this.onGround) {
        this.vy = JUMP_SPEED;
        this.onGround = false;
        this.state = 'jump';
        this.stateFrame = 0;
      } else if (input.block) {
        this.state = this.onGround ? 'block' : 'jump';
        this.vx = 0;
      } else if (input.crouch) {
        this.state = 'crouch';
        this.vx = 0;
      } else if (left || right) {
        const dir = left ? -1 : 1;
        // Walking backwards while facing the opponent is the block-walk.
        this.vx = dir * this.def.walk;
        this.state = 'walk';
        this.walkPhase += 0.25;
      } else {
        this.state = 'idle';
        this.vx = 0;
      }
      if (this.state === 'jump' && this.onGround) this.state = 'idle';
    }
    // Physics.
    this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y >= GROUND_Y - FIGHTER_H) {
      this.y = GROUND_Y - FIGHTER_H;
      this.vy = 0;
      this.onGround = true;
      if (this.state === 'jump') { this.state = 'idle'; this.stateFrame = 0; }
    } else {
      this.onGround = false;
    }
    if (this.state !== 'ko') {
      if (this.x < STAGE_LEFT) this.x = STAGE_LEFT;
      if (this.x > STAGE_RIGHT - this.w) this.x = STAGE_RIGHT - this.w;
    }
    // Friction on knockback.
    if (this.state === 'hit' || this.state === 'blockstun') this.vx *= 0.8;
  }
}
