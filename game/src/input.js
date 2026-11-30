// input.js — keyboard + mouse input, and the ?shot= staging parameter.
// One clear job: turn raw browser events into per-player intents.
import { CONTROLS } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per frame
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onFirstGesture = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (this.onFirstGesture) { this.onFirstGesture(); this.onFirstGesture = null; }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.pressed.clear(); });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
      if (this.onFirstGesture) { this.onFirstGesture(); this.onFirstGesture = null; }
    });
  }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.mouse.clicked = false; }

  clickIn(rect) {
    return this.mouse.clicked && rect &&
      this.mouse.x >= rect.x && this.mouse.x <= rect.x + rect.w &&
      this.mouse.y >= rect.y && this.mouse.y <= rect.y + rect.h;
  }

  // Per-player intent for this frame.
  player(which) {
    const c = CONTROLS[which];
    const moveHeld = (code) => this.down(code);
    return {
      left: moveHeld(c.left),
      right: moveHeld(c.right),
      jump: this.hit(c.jump),
      block: moveHeld(c.block),
      crouch: false, // holding block while standing is the block; no separate crouch key
      punch: this.hit(c.punch),
      kick: this.hit(c.kick),
      special: this.hit(c.special),
    };
  }
}

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: parseInt(q.get('seed') || '1', 10) || 1 };
}
