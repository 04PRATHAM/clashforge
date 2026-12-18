import { ROLES } from '../data/roles';
import { ArenaDefinition } from '../types/game';
import { FighterRuntime } from './runtimeTypes';

export const GRAVITY = 1480;

export function getArenaHorizontalBounds(
  arena: ArenaDefinition,
  roleWidth: number,
  suddenDeathShrink = 0
): { minX: number; maxX: number } {
  const margin = Math.max(24, roleWidth * 0.55);
  const shrinkInset = Math.max(0, suddenDeathShrink * 0.15);
  const minX = Math.min(arena.width * 0.45, Math.max(margin, shrinkInset + margin));
  const maxX = Math.max(arena.width * 0.55, Math.min(arena.width - margin, arena.width - shrinkInset - margin));
  return { minX, maxX };
}

export function getArenaVerticalBounds(
  arena: ArenaDefinition,
  roleHeight: number
): { minY: number; maxY: number } {
  const minY = Math.max(68, roleHeight * 0.8);
  const maxY = arena.groundY;
  return { minY, maxY };
}

export function clampFighterToArena(
  f: FighterRuntime,
  arena: ArenaDefinition,
  suddenDeathShrink = 0
): void {
  const role = ROLES[f.build.role];
  const { minX, maxX } = getArenaHorizontalBounds(arena, role.width, suddenDeathShrink);
  const { minY, maxY } = getArenaVerticalBounds(arena, role.height);

  if (f.x < minX) {
    f.x = minX;
    if (f.vx < 0) f.vx = 0;
  } else if (f.x > maxX) {
    f.x = maxX;
    if (f.vx > 0) f.vx = 0;
  }

  if (f.y < minY) {
    f.y = minY;
    if (f.vy < 0) f.vy = 0;
  } else if (f.y > maxY) {
    f.y = maxY;
    if (f.vy > 0) f.vy = 0;
    f.grounded = true;
  }
}

export function stepFighterPhysics(
  f: FighterRuntime,
  arena: ArenaDefinition,
  dt: number,
  jumpHeld: boolean,
  suddenDeathShrink: number
): { hitJumpPad: boolean; landed: boolean } {
  const role = ROLES[f.build.role];
  const prevY = f.y;
  const wasGrounded = f.grounded;
  let hitJumpPad = false;

  // Mecha Gunner hover jets passive while descending and holding jump
  const isHovering =
    f.build.role === 'mecha_gunner' && !f.grounded && jumpHeld && f.vy > 40 && f.hitStunTimer <= 0;

  if (f.dashTimer > 0 || (f.meteorSlamming && f.hitStunTimer <= 0)) {
    // Dash preserves burst velocity; meteor slam accelerates fast downward
    if (f.meteorSlamming) {
      f.vy = Math.max(f.vy, 980);
    }
  } else {
    const gravScale = isHovering ? 0.25 : 1;
    f.vy += GRAVITY * gravScale * dt;
    if (isHovering && f.vy > 130) {
      f.vy = 130;
    }
  }

  f.x += f.vx * dt;
  f.y += f.vy * dt;

  // Friction when grounded and not dashing
  if (f.grounded && f.dashTimer <= 0) {
    f.vx *= Math.pow(0.001, dt);
    if (Math.abs(f.vx) < 8) f.vx = 0;
  } else if (!f.grounded && f.dashTimer <= 0) {
    f.vx *= Math.pow(0.18, dt);
  }

  // Platform one-way landing collision (swept: catches fast falls / tunneling)
  f.grounded = false;
  f.onPlatform = false;
  if (f.vy >= 0) {
    for (const plat of arena.platforms) {
      const halfW = role.width * 0.45;
      const xOverlap = f.x + halfW > plat.x && f.x - halfW < plat.x + plat.w;
      // Character was at or above platform top last frame and is at/below it now
      const crossedDown = prevY <= plat.y + 2 && f.y >= plat.y;
      if (xOverlap && crossedDown) {
        f.y = plat.y;
        f.vy = 0;
        f.grounded = true;
        f.onPlatform = true;
        break;
      }
    }
    // Safety net: if already tunneled below a platform top, snap back up to it
    if (!f.grounded) {
      for (const plat of arena.platforms) {
        const halfW = role.width * 0.45;
        const xOverlap = f.x + halfW > plat.x && f.x - halfW < plat.x + plat.w;
        if (xOverlap && f.y > plat.y && f.y < plat.y + plat.h + 8) {
          f.y = plat.y;
          f.vy = 0;
          f.grounded = true;
          f.onPlatform = true;
          break;
        }
      }
    }
  }

  // Ground collision
  if (f.y >= arena.groundY) {
    f.y = arena.groundY;
    f.vy = 0;
    f.grounded = true;
  }

  if (f.grounded) {
    f.jumpsUsed = 0;
    f.airDashesUsed = 0;
  }

  // Jump Pads
  if (f.grounded || f.vy >= -40) {
    for (const pad of arena.jumpPads) {
      if (
        f.x > pad.x &&
        f.x < pad.x + pad.w &&
        Math.abs(f.y - arena.groundY) < 16
      ) {
        f.vy = pad.forceY;
        f.grounded = false;
        f.jumpsUsed = 1;
        hitJumpPad = true;
      }
    }
  }

  // Strict horizontal & vertical arena boundary clamping
  clampFighterToArena(f, arena, suddenDeathShrink);

  return { hitJumpPad, landed: !wasGrounded && f.grounded };
}

export function separateFighters(
  a: FighterRuntime,
  b: FighterRuntime,
  arenaWidth: number,
  suddenDeathShrink = 0
): void {
  const roleA = ROLES[a.build.role];
  const roleB = ROLES[b.build.role];
  const minDist = (roleA.width + roleB.width) * 0.44;
  const dx = b.x - a.x;
  const dy = Math.abs(b.y - a.y);

  // Only separate if overlapping vertically too
  if (dy < Math.min(roleA.height, roleB.height) * 0.78 && Math.abs(dx) < minDist) {
    const push = (minDist - Math.abs(dx)) * 0.5;
    const dir = dx >= 0 ? 1 : -1;
    const inset = Math.max(0, suddenDeathShrink * 0.15);
    const marginA = Math.min(arenaWidth * 0.45, Math.max(24, roleA.width * 0.55) + inset);
    const marginB = Math.min(arenaWidth * 0.45, Math.max(24, roleB.width * 0.55) + inset);
    a.x = Math.max(marginA, Math.min(arenaWidth - marginA, a.x - dir * push));
    b.x = Math.max(marginB, Math.min(arenaWidth - marginB, b.x + dir * push));
  }
}
