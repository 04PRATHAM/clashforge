import { ABILITIES } from '../data/abilities';
import { WEAPONS } from '../data/weapons';
import { AITuning, ArenaDefinition, Difficulty } from '../types/game';
import { FighterRuntime, InputSnapshot, Projectile } from './runtimeTypes';

type AIState =
  | 'idle'
  | 'approach'
  | 'maintain_distance'
  | 'attack'
  | 'defend'
  | 'dodge'
  | 'special'
  | 'recover';

export class AIController {
  private difficulty: Difficulty;
  private tuning: AITuning;
  private state: AIState = 'idle';
  private thinkTimer = 0;
  private blockTimer = 0;
  private desiredMoveDir: -1 | 0 | 1 = 0;
  private wantJump = false;
  private attackPauseTimer = 0;
  private patternTimer = 3.5;
  private patternMode: 'zone' | 'rush' = 'zone';
  private patternLabel = '';

  constructor(difficulty: Difficulty, tuning?: AITuning) {
    this.difficulty = difficulty;
    this.tuning = tuning ?? {};
  }

  /** Campaign boss phase changes swap tuning mid-match. */
  public setTuning(tuning?: AITuning): void {
    this.tuning = tuning ?? {};
    this.patternTimer = 2.0;
  }

  /** Readable dual-pattern stance label ('' when not dual-pattern). */
  public getPatternLabel(): string {
    return this.patternLabel;
  }

  public decide(
    ai: FighterRuntime,
    player: FighterRuntime,
    arena: ArenaDefinition,
    projectiles: Projectile[],
    suddenDeathShrink: number,
    dt: number
  ): InputSnapshot {
    const snap: InputSnapshot = {
      left: false,
      right: false,
      crouchHeld: false,
      jumpPressed: false,
      jumpHeld: false,
      dashPressed: false,
      attackPressed: false,
      kickPressed: false,
      heavyPressed: false,
      special1Pressed: false,
      special2Pressed: false,
      special3Pressed: false,
      blockHeld: false,
      awakeningPressed: false,
    };

    const weapon = WEAPONS[ai.build.weapon];
    const isRanged =
      weapon.style === 'railgun' ||
      weapon.style === 'energy_bow' ||
      weapon.style === 'boomerang_disc' ||
      weapon.style === 'chain_pull';

    const t = this.tuning;
    const preferredRange =
      (isRanged ? 330 : Math.max(58, weapon.reach * 0.82)) + (t.preferredRangeBias ?? 0);
    const dx = player.x - ai.x;
    const dist = Math.abs(dx);
    const dy = player.y - ai.y;
    const dirToPlayer: -1 | 1 = dx >= 0 ? 1 : -1;

    // Reaction cadence based on difficulty (fair decision frequency, no stat cheats)
    const reactInterval =
      t.reactInterval ??
      (this.difficulty === 'easy' ? 0.32 : this.difficulty === 'normal' ? 0.16 : 0.08);
    const blockChance =
      t.blockChance ??
      (this.difficulty === 'easy' ? 0.18 : this.difficulty === 'normal' ? 0.48 : 0.78);
    const dodgeChance =
      t.dodgeChance ??
      (this.difficulty === 'easy' ? 0.12 : this.difficulty === 'normal' ? 0.38 : 0.68);
    const specialChance =
      t.specialChance ??
      (this.difficulty === 'easy' ? 0.2 : this.difficulty === 'normal' ? 0.45 : 0.72);

    this.attackPauseTimer = Math.max(0, this.attackPauseTimer - dt);

    // Dual-pattern stance alternation (readable label announced by the engine)
    if (t.pattern === 'dual') {
      this.patternTimer -= dt;
      if (this.patternTimer <= 0) {
        this.patternTimer = 3.5 + Math.random() * 1.5;
        this.patternMode = this.patternMode === 'zone' ? 'rush' : 'zone';
      }
      this.patternLabel = this.patternMode === 'zone' ? 'CHAKRA ZONE' : 'WHEEL RUSH';
    } else {
      this.patternLabel = '';
    }

    if (this.blockTimer > 0) {
      this.blockTimer = Math.max(0, this.blockTimer - dt);
      snap.blockHeld = true;
    }

    // Immediate survival check: Sudden Death hazard walls
    const safeLeft = suddenDeathShrink + 60;
    const safeRight = arena.width - suddenDeathShrink - 60;
    if (ai.x < safeLeft) {
      snap.right = true;
      if (ai.dashCooldown <= 0 && ai.x < suddenDeathShrink + 20) snap.dashPressed = true;
      return snap;
    }
    if (ai.x > safeRight) {
      snap.left = true;
      if (ai.dashCooldown <= 0 && ai.x > arena.width - suddenDeathShrink - 20) snap.dashPressed = true;
      return snap;
    }

    // Ultimate Awakening check
    if (ai.ultimate >= 100 && ai.awakeningTimer <= 0 && (dist < 420 || ai.hp < ai.stats.maxHp * 0.6)) {
      if (this.difficulty !== 'easy' || Math.random() < 0.4) {
        snap.awakeningPressed = true;
      }
    }

    this.thinkTimer -= dt;
    // Deliberate block stances (campaign alternate-defense) hold until released
    const holdingBlock = this.state === 'defend' && this.blockTimer > 0;
    if (this.thinkTimer <= 0 && !holdingBlock) {
      this.thinkTimer = reactInterval * (0.8 + Math.random() * 0.4);
      this.wantJump = false;

      // Check incoming threat (enemy swinging close or incoming projectile)
      const incomingProj = projectiles.some(
        (p) =>
          p.owner === 'p1' &&
          Math.abs(p.x - ai.x) < 170 &&
          Math.abs(p.y - (ai.y - 45)) < 75 &&
          Math.sign(p.vx) === Math.sign(ai.x - p.x)
      );
      const enemyAttackingClose =
        (player.attackPhase === 'windup' || player.attackPhase === 'active') && dist < 135;

      if (ai.hitStunTimer > 0 || ai.attackPhase === 'recovery') {
        this.state = 'recover';
        this.desiredMoveDir = 0;
      } else if (incomingProj || enemyAttackingClose) {
        const roll = Math.random();
        if (roll < dodgeChance && ai.dashCooldown <= 0) {
          this.state = 'dodge';
          snap.dashPressed = true;
          this.desiredMoveDir = Math.random() < 0.55 ? (dirToPlayer === 1 ? -1 : 1) : dirToPlayer;
        } else if (roll < dodgeChance + blockChance) {
          this.state = 'defend';
          this.blockTimer = this.difficulty === 'hard' ? 0.24 : 0.38;
          this.desiredMoveDir = 0;
        } else {
          this.state = 'approach';
        }
      } else {
        // Choose offensive / positioning state
        const readySpecials = ai.abilityCooldowns
          .map((cd, idx) => ({ cd, idx, def: ABILITIES[ai.build.abilities[idx]] }))
          .filter((s) => s.cd <= 0);

        // Dual-pattern Maharathi: zone (ranged specials) vs rush (close pressure)
        let effRange = preferredRange;
        let effSpecial = specialChance;
        if (t.pattern === 'dual') {
          if (this.patternMode === 'zone') {
            effRange += 140;
            effSpecial = Math.max(effSpecial, 0.75);
          } else {
            effRange -= 40;
          }
        }

        const wantsHoldBlock = t.holdBlockChance !== undefined && Math.random() < t.holdBlockChance;
        const wantsStrafe = t.strafeChance !== undefined && Math.random() < t.strafeChance;

        if (wantsHoldBlock) {
          // Alternate defense: hold guard, then commit to a counter next tick
          this.state = 'defend';
          this.blockTimer = t.holdBlockDuration ?? 0.8;
          this.desiredMoveDir = 0;
        } else if (wantsStrafe && ai.grounded) {
          // Break off and change distance (flank dance)
          this.state = 'maintain_distance';
          this.desiredMoveDir = dirToPlayer === 1 ? -1 : 1;
        } else if (readySpecials.length > 0 && Math.random() < effSpecial && dist < 540) {
          this.state = 'special';
          const pick = readySpecials[Math.floor(Math.random() * readySpecials.length)];
          if (pick.idx === 0) snap.special1Pressed = true;
          else if (pick.idx === 1) snap.special2Pressed = true;
          else snap.special3Pressed = true;
          this.desiredMoveDir = dirToPlayer;
        } else if (isRanged && dist < 175) {
          this.state = 'maintain_distance';
          this.desiredMoveDir = dirToPlayer === 1 ? -1 : 1;
          if (ai.dashCooldown <= 0 && Math.random() < 0.45) {
            snap.dashPressed = true;
          }
        } else if (dist <= effRange + 28) {
          this.state = 'attack';
          this.desiredMoveDir = dirToPlayer;
          if (ai.attackCooldown <= 0 && this.attackPauseTimer <= 0) {
            if ((player.blocking || player.autoGuarding) && dist < 110 && Math.random() < (this.difficulty === 'hard' ? 0.65 : 0.35)) {
              snap.heavyPressed = true;
            } else if (t.heavyBias !== undefined && Math.random() < t.heavyBias) {
              // Clearly telegraphed heavy swing (long windup = readable punish window)
              snap.heavyPressed = true;
            } else if (dist < 82 && Math.random() < 0.35) {
              snap.kickPressed = true;
              if (Math.random() < 0.35) snap.crouchHeld = true;
            } else {
              snap.attackPressed = true;
              if (Math.random() < 0.22) snap.crouchHeld = true;
            }
            if (snap.heavyPressed || snap.attackPressed || snap.kickPressed) {
              this.attackPauseTimer = t.attackPause ?? 0;
            }
          }
        } else {
          this.state = 'approach';
          this.desiredMoveDir = dirToPlayer;
          if (dist > 260 && ai.dashCooldown <= 0 && Math.random() < (this.difficulty === 'hard' ? 0.55 : 0.25)) {
            snap.dashPressed = true;
          }
        }

        // Jump onto platforms or over hazards / vertical chase
        if (dy < -225 && ai.grounded && Math.random() < 0.65) {
          this.wantJump = true;
        } else if (
          ai.build.role === 'kalari_assassin' &&
          !ai.grounded &&
          ai.jumpsUsed < 2 &&
          dy < -50 &&
          Math.random() < 0.4
        ) {
          this.wantJump = true;
        } else if (this.difficulty !== 'easy' && Math.random() < 0.08 && ai.grounded) {
          this.wantJump = true;
        }
      }
    }

    if (this.desiredMoveDir < 0) snap.left = true;
    else if (this.desiredMoveDir > 0) snap.right = true;

    if (this.wantJump) {
      snap.jumpPressed = true;
      snap.jumpHeld = true;
      this.wantJump = false;
    } else if (ai.build.role === 'mecha_gunner' && !ai.grounded && ai.vy > 20 && Math.random() < 0.7) {
      snap.jumpHeld = true; // utilize hover jets naturally
    }

    const effRange =
      t.pattern === 'dual'
        ? this.patternMode === 'zone'
          ? preferredRange + 140
          : preferredRange - 40
        : preferredRange;

    // Continuous attack follow-up on hard/normal (respects committed-counter pauses)
    if (
      this.state === 'attack' &&
      dist <= effRange + 20 &&
      ai.attackCooldown <= 0 &&
      this.attackPauseTimer <= 0 &&
      this.difficulty !== 'easy' &&
      !snap.heavyPressed &&
      !snap.kickPressed &&
      !snap.attackPressed
    ) {
      snap.attackPressed = true;
      this.attackPauseTimer = t.attackPause ?? 0;
    }

    return snap;
  }
}
