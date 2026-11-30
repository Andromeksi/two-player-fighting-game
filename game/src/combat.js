// combat.js — hit resolution between the two fighters.
// One clear job: given both fighters, decide who hits whom this frame and
// apply damage, block, knockback, meter, hit-stop and sparks.
import { STAGE_LEFT, STAGE_RIGHT } from './config.js';

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Keep the fighters from walking through each other.
export function separateBodies(a, b) {
  const overlap = (a.w / 2 + b.w / 2) - Math.abs(a.centerX - b.centerX);
  if (overlap > 0 && a.y + a.h > b.y + 40 && b.y + b.h > a.y + 40) {
    const push = overlap / 2;
    const dir = a.centerX < b.centerX ? -1 : 1;
    a.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT - a.w, a.x + dir * push));
    b.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT - b.w, b.x - dir * push));
  }
}

// Resolve one frame of attacks. fx is the effects sink the game owns:
// { hitStop(n), shake(n), sparks(x, y, color, n), damageNumber(x, y, text, color), sfx(name) }
export function resolveCombat(a, b, fx) {
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.state !== 'attack' || attacker.attackHasHit) continue;
    const box = attacker.attackBox();
    if (!box) continue;
    const hurt = defender.hurtBox();
    if (!boxesOverlap(box, hurt)) continue;
    attacker.attackHasHit = true;
    const move = box.move;
    const dealt = defender.takeHit(move, attacker.facing);
    attacker.meter = Math.min(100, attacker.meter + move.meter);
    const hitX = attacker.facing === 1 ? box.x + box.w : box.x;
    const hitY = box.y + box.h / 2;
    if (dealt <= 1) {
      // Blocked: small chip, blue-white spark, short stop.
      fx.sparks(hitX, hitY, '#bfe9ff', 6);
      fx.hitStop(3);
      fx.sfx('block');
      fx.damageNumber(hitX, hitY - 30, 'BLOCK', '#bfe9ff');
    } else {
      fx.sparks(hitX, hitY, attacker.color, 14);
      fx.sparks(hitX, hitY, '#ffe066', 8);
      fx.hitStop(move.hitStop);
      fx.shake(move.damage >= 14 ? 9 : 5);
      fx.sfx(defender.state === 'ko' ? 'ko' : 'hit');
      fx.damageNumber(hitX, hitY - 30, `-${dealt}`, '#ffffff');
    }
  }
}
