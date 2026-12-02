import { ROLES } from '../data/roles';
import { FighterRuntime } from './runtimeTypes';

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getFighterHurtbox(f: FighterRuntime): RectBox {
  const role = ROLES[f.build.role];
  const fullH = role.height * 1.48;
  const h = f.crouching ? fullH * 0.64 : fullH;
  const w = role.width * 1.15;
  return {
    x: f.x - w * 0.5,
    y: f.y - h,
    w,
    h,
  };
}

export function rectsIntersect(a: RectBox, b: RectBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function circleIntersectsRect(cx: number, cy: number, r: number, rect: RectBox): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}
