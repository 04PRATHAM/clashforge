import { ABILITIES } from '../data/abilities';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { computeFighterStats } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import {
  ArenaDefinition,
  ArenaId,
  CampaignMatchRules,
  DestructibleProp,
  Difficulty,
  FighterBuild,
  MatchSummary,
} from '../types/game';
import { AIController } from './AIController';
import { renderArenaBackground } from './ArenaRenderer';
import { audioEngine } from './AudioEngine';
import { circleIntersectsRect, getFighterHurtbox, rectsIntersect } from './Collision';
import { EffectsManager } from './Effects';
import { renderFighter } from './FighterRenderer';
import { InputController } from './InputController';
import { clampFighterToArena, separateFighters, stepFighterPhysics } from './Physics';
import {
  ArenaZone,
  FighterRuntime,
  HudSnapshot,
  InputSnapshot,
  Projectile,
} from './runtimeTypes';

export interface EngineRenderSnapshot {
  arena: ArenaDefinition;
  elapsed: number;
  suddenDeathShrink: number;
  props: DestructibleProp[];
  p1: FighterRuntime;
  p2: FighterRuntime;
  projectiles: Projectile[];
  zones: ArenaZone[];
  effects: EffectsManager;
  camX: number;
  camY: number;
  camZoom: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (summary: MatchSummary) => void;
  onTutorialAction?: (action: string) => void;
  onRenderFrame?: (snapshot: EngineRenderSnapshot) => void;
}

export interface EngineConfig {
  mode: 'quick' | 'daily' | 'challenge' | 'campaign' | 'training';
  arenaId: ArenaId;
  difficulty: Difficulty;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  screenShake: boolean;
  dailyDate?: string;
  trainingMode?: boolean;
  headlessRender?: boolean;
  /** Campaign-only rules (AI personality, boss phases). Scoped to this match. */
  campaign?: CampaignMatchRules;
}

const MATCH_DURATION = 90;
const SUDDEN_DEATH_AT = 45;

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private config: EngineConfig;
  private callbacks: EngineCallbacks;

  private arena: ArenaDefinition;
  private props: DestructibleProp[];
  private p1: FighterRuntime;
  private p2: FighterRuntime;
  private projectiles: Projectile[] = [];
  private zones: ArenaZone[] = [];
  private effects = new EffectsManager();
  private input = new InputController();
  private ai: AIController;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;
  private timeRemaining = MATCH_DURATION;
  private suddenDeathTriggered = false;
  private suddenDeathWarningShown = false;
  private suddenDeathShrink = 0;
  private suddenDeathTick = 0;

  private matchEnded = false;
  private slowMoTimer = 0;
  private koDelayTimer = 0;
  private pendingWinner: 'p1' | 'p2' | 'draw' | null = null;
  private paused = false;
  private hudThrottle = 0;
  private serialCounter = 1;
  private camX = 600;
  private camY = 390;
  private camZoom = 1.12;
  private camPush = 0; // camera push-in on KO
  private lastPatternLabel = '';
  private bossPhase2Triggered = false;

  constructor(canvas: HTMLCanvasElement, config: EngineConfig, callbacks: EngineCallbacks) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.config = config;
    this.callbacks = callbacks;

    this.arena = ARENAS[config.arenaId];
    this.camX = this.arena.width * 0.5;
    this.camY = this.arena.height * 0.5;
    this.props = this.arena.props.map((p) => ({ ...p }));
    this.p1 = this.createRuntime('p1', config.p1Build, 260, 1);
    this.p2 = this.createRuntime('p2', config.p2Build, this.arena.width - 260, -1);
    this.ai = new AIController(config.difficulty, config.campaign?.aiTuning);

    if (config.trainingMode) {
      this.p1.ultimate = 100;
      this.effects.showAnnouncer('TRAINING DOJO', 'TEST YOUR CONTROLS & COMBOS!', '#00f0ff', 2.0);
    } else {
      this.effects.showAnnouncer('A NEW CHALLENGER HAS ENTERED THE RIFT!', 'FIGHT!', '#00f0ff', 2.0);
    }
  }

  private createRuntime(
    side: 'p1' | 'p2',
    build: FighterBuild,
    x: number,
    facing: 1 | -1
  ): FighterRuntime {
    const stats = computeFighterStats(build, this.config.difficulty);
    return {
      side,
      build,
      stats,
      x,
      y: this.arena.groundY,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      onPlatform: false,
      crouching: false,
      hp: stats.maxHp,
      ultimate: 0,
      awakeningTimer: 0,
      jumpsUsed: 0,
      airDashesUsed: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: facing,
      blocking: false,
      autoGuarding: false,
      blockHoldTime: 0,
      attackPhase: 'none',
      attackTimer: 0,
      attackCooldown: 0,
      attackSerial: 0,
      attackHitTargets: new Set(),
      multiHitTick: 0,
      consecutiveHits: 0,
      comboStep: 0,
      comboResetTimer: 0,
      attackVariant: 'neutral_1',
      isKickAttack: false,
      isUnblockable: false,
      isLowAttack: false,
      abilityCooldowns: [0, 0, 0],
      activeAbilityIdx: null,
      activeAbilityId: null,
      abilityPhase: 'none',
      abilityTimer: 0,
      abilitySerial: 0,
      abilityHitTargets: new Set(),
      meteorSlamming: false,
      counterStanceTimer: 0,
      rageTimer: 0,
      hitStunTimer: 0,
      hitFlash: 0,
      comboReceived: 0,
      comboDealt: 0,
      comboDealtTimer: 0,
      highestCombo: 0,
      damageDealt: 0,
      lastHitTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      burnSourceSide: null,
      slowTimer: 0,
      shockLockout: 0,
      voidTimer: 0,
      anim: 'idle',
      animTime: 0,
    };
  }

  public start(): void {
    this.input.attach();
    this.lastTimestamp = performance.now();
    this.pushHud();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      if (!this.paused) {
        this.update(rawDt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public setTouchButton(action: string, pressed: boolean): void {
    this.input.setTouchButton(action, pressed);
  }

  public fillUltimate(): void {
    this.p1.ultimate = 100;
    this.pushHud();
  }

  private update(rawDt: number): void {
    // Hit-stop freezes world simulation briefly for crunchy impacts
    if (this.effects.hitStop > 0) {
      this.effects.hitStop = Math.max(0, this.effects.hitStop - rawDt);
      this.effects.update(rawDt * 0.25);
      return;
    }

    // Slow motion finishing moment
    const timeScale = this.slowMoTimer > 0 ? 0.28 : 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    }
    const dt = rawDt * timeScale;

    // Camera push-in on KO
    if (this.camPush > 0) {
      this.camPush = Math.max(0, this.camPush - rawDt);
      this.camX -= this.camPush * 0.5;
      this.camY -= this.camPush * 0.5;
    }

    if (this.pendingWinner !== null) {
      this.koDelayTimer -= rawDt;
      this.effects.update(dt);
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      if (this.koDelayTimer <= 0 && !this.matchEnded) {
        this.finalizeMatch(this.pendingWinner);
      }
      return;
    }

    this.elapsed += dt;
    this.timeRemaining = this.config.trainingMode ? 90 : Math.max(0, MATCH_DURATION - this.elapsed);

    // Sudden Death warning & activation at 45s (disabled in training mode)
    if (!this.config.trainingMode) {
      if (!this.suddenDeathWarningShown && this.elapsed >= SUDDEN_DEATH_AT - 5) {
        this.suddenDeathWarningShown = true;
        this.effects.showAnnouncer(
          'WARNING: SUDDEN DEATH IN 5s',
          this.arena.suddenDeathName,
          '#ff1e56',
          2.2
        );
      }
      if (!this.suddenDeathTriggered && this.elapsed >= SUDDEN_DEATH_AT) {
        this.suddenDeathTriggered = true;
        this.effects.showAnnouncer('SUDDEN DEATH!', this.arena.suddenDeathName, '#ff1e56', 2.0);
        audioEngine.playExplosion();
        this.effects.triggerShake(10, 0.35, this.config.screenShake);
      }
      if (this.suddenDeathTriggered) {
        this.suddenDeathShrink = Math.min(390, this.suddenDeathShrink + 18 * dt);
        this.suddenDeathTick += dt;
        if (this.suddenDeathTick >= 0.45) {
          this.suddenDeathTick = 0;
          for (const f of [this.p1, this.p2]) {
            if (f.x < this.suddenDeathShrink + 16 || f.x > this.arena.width - this.suddenDeathShrink - 16) {
              this.applyDirectDamage(f, f === this.p1 ? this.p2 : this.p1, 9, 0, -100, false, 'HAZARD');
            }
          }
        }
      }
    }

    const p1Snap = this.input.consumeSnapshot();

    if (this.config.trainingMode && this.callbacks.onTutorialAction) {
      if (p1Snap.left || p1Snap.right) this.callbacks.onTutorialAction('move');
      if (p1Snap.jumpPressed) this.callbacks.onTutorialAction('jump');
      if (p1Snap.dashPressed) this.callbacks.onTutorialAction('dash');
      if (p1Snap.attackPressed) this.callbacks.onTutorialAction('attack');
      if (p1Snap.kickPressed) this.callbacks.onTutorialAction('kick');
      if (p1Snap.heavyPressed) this.callbacks.onTutorialAction('heavy');
      if (p1Snap.special1Pressed || p1Snap.special2Pressed || p1Snap.special3Pressed) {
        this.callbacks.onTutorialAction('special');
      }
      if (p1Snap.blockHeld || p1Snap.crouchHeld || (this.p1.autoGuarding && (p1Snap.left || p1Snap.right))) {
        this.callbacks.onTutorialAction('block');
      }
      if (p1Snap.awakeningPressed && this.p1.ultimate >= 100) {
        this.callbacks.onTutorialAction('awakening');
      }
    }

    const idleDummySnap: InputSnapshot = {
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

    const p2Snap = this.config.trainingMode
      ? idleDummySnap
      : this.ai.decide(this.p2, this.p1, this.arena, this.projectiles, this.suddenDeathShrink, dt);

    this.updateFighter(this.p1, this.p2, p1Snap, dt);
    this.updateFighter(this.p2, this.p1, p2Snap, dt);

    this.updateCampaignRules();

    separateFighters(this.p1, this.p2, this.arena.width, this.suddenDeathShrink);

    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.effects.update(dt);
    this.updateCamera(rawDt);

    if (this.config.trainingMode) {
      // Auto-regenerate dummy & player HP smoothly so practice never gets interrupted
      if (this.p2.hitStunTimer <= 0 && this.p2.hp < this.p2.stats.maxHp) {
        this.p2.hp = Math.min(this.p2.stats.maxHp, this.p2.hp + 45 * dt);
      }
      if (this.p1.hp < this.p1.stats.maxHp) {
        this.p1.hp = Math.min(this.p1.stats.maxHp, this.p1.hp + 30 * dt);
      }
    } else {
      // Check KO or Timeout
      if (this.p1.hp <= 0 || this.p2.hp <= 0) {
        const winner: 'p1' | 'p2' | 'draw' =
          this.p1.hp <= 0 && this.p2.hp <= 0 ? 'draw' : this.p2.hp <= 0 ? 'p1' : 'p2';
        this.triggerKo(winner);
      } else if (this.timeRemaining <= 0) {
        const p1Pct = this.p1.hp / this.p1.stats.maxHp;
        const p2Pct = this.p2.hp / this.p2.stats.maxHp;
        const winner: 'p1' | 'p2' | 'draw' =
          Math.abs(p1Pct - p2Pct) < 0.001 ? 'draw' : p1Pct > p2Pct ? 'p1' : 'p2';
        this.triggerKo(winner, 'TIME UP!');
      }
    }

    this.hudThrottle += rawDt;
    if (this.hudThrottle >= 0.04) {
      this.hudThrottle = 0;
      this.pushHud();
    }
  }

  /** Campaign-only rules: dual-pattern stance announcements + boss phase 2. */
  private updateCampaignRules(): void {
    const campaign = this.config.campaign;
    if (!campaign) return;

    // Dual-pattern stance changes announced so the player can read the switch
    const label = this.ai.getPatternLabel();
    if (label && label !== this.lastPatternLabel) {
      this.lastPatternLabel = label;
      this.effects.showAnnouncer(
        label,
        label === 'CHAKRA ZONE' ? 'RANGED PRESSURE' : 'CLOSE RUSH',
        label === 'CHAKRA ZONE' ? '#c77dff' : '#ffd166',
        1.3
      );
    }

    // Boss phase 2: triggers once when HP crosses the threshold
    const boss = campaign.boss;
    if (
      boss &&
      !this.bossPhase2Triggered &&
      !this.matchEnded &&
      this.p2.hp <= this.p2.stats.maxHp * boss.phase2Threshold
    ) {
      this.bossPhase2Triggered = true;
      this.ai.setTuning(boss.phase2Tuning);
      // Keep the Awaken visual + damage boost active for the rest of the phase
      this.p2.awakeningTimer = Math.max(this.timeRemaining + 10, 20);
      this.effects.showAnnouncer(
        'PHASE 2!',
        `${this.p2.build.name} AWAKENS — ${boss.signatureMoveName}!`,
        '#ff1e56',
        2.4
      );
      this.effects.triggerFlash('#ff1e56', 0.35);
      this.effects.triggerShake(14, 0.4, this.config.screenShake);
      audioEngine.playExplosion();
    }
  }

  private triggerKo(winner: 'p1' | 'p2' | 'draw', banner = 'K.O.!'): void {
    if (this.pendingWinner !== null) return;
    this.pendingWinner = winner;
    this.slowMoTimer = 1.6;
    this.koDelayTimer = 1.85;
    this.effects.triggerFlash('#ffffff', 0.45);
    this.effects.triggerShake(16, 0.45, this.config.screenShake);
    this.effects.showAnnouncer(banner, winner === 'p1' ? `${this.p1.build.name} TRIUMPHS` : winner === 'p2' ? `${this.p2.build.name} PREVAILS` : 'DOUBLE KNOCKOUT', '#ffd166', 2.4);
    audioEngine.playExplosion();
    audioEngine.playResult(winner === 'p1');

    // Camera push-in on KO
    this.camPush = 0.6;

    if (winner === 'p1') {
      this.p1.anim = 'victory';
      this.p2.anim = 'defeat';
    } else if (winner === 'p2') {
      this.p2.anim = 'victory';
      this.p1.anim = 'defeat';
    }
    this.pushHud(banner);
  }

  private finalizeMatch(winner: 'p1' | 'p2' | 'draw'): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.callbacks.onMatchEnd({
      winnerSide: winner,
      mode: this.config.mode === 'training' ? 'quick' : this.config.mode,
      arena: this.config.arenaId,
      difficulty: this.config.difficulty,
      durationSeconds: Math.max(1, Math.round(this.elapsed)),
      p1Build: this.config.p1Build,
      p2Build: this.config.p2Build,
      p1RemainingHp: Math.max(0, Math.round(this.p1.hp)),
      p1MaxHp: this.p1.stats.maxHp,
      p2RemainingHp: Math.max(0, Math.round(this.p2.hp)),
      p2MaxHp: this.p2.stats.maxHp,
      p1HighestCombo: this.p1.highestCombo,
      p2HighestCombo: this.p2.highestCombo,
      p1DamageDealt: Math.round(this.p1.damageDealt),
      p2DamageDealt: Math.round(this.p2.damageDealt),
      suddenDeathTriggered: this.suddenDeathTriggered,
      dailyDate: this.config.dailyDate,
    });
  }

  private updateFighter(
    f: FighterRuntime,
    opp: FighterRuntime,
    snap: InputSnapshot,
    dt: number
  ): void {
    f.animTime += dt;
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 4);
    if (f.shockLockout > 0) f.shockLockout = Math.max(0, f.shockLockout - dt);
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.attackCooldown > 0) f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    if (f.counterStanceTimer > 0) f.counterStanceTimer = Math.max(0, f.counterStanceTimer - dt);
    if (f.rageTimer > 0) f.rageTimer = Math.max(0, f.rageTimer - dt);
    if (f.awakeningTimer > 0) f.awakeningTimer = Math.max(0, f.awakeningTimer - dt);
    if (f.comboDealtTimer > 0) {
      f.comboDealtTimer -= dt;
      if (f.comboDealtTimer <= 0) f.comboDealt = 0;
    }
    if (f.lastHitTimer > 0) {
      f.lastHitTimer -= dt;
      if (f.lastHitTimer <= 0) f.lastHitTimer = 0;
    }
    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboStep = 0;
    }

    // Cooldowns (Arcane Weaver Passive: Mana Overdrive - 25% faster while airborne)
    const cdRate = f.build.role === 'arcane_weaver' && !f.grounded ? 1.25 : 1;
    for (let i = 0; i < 3; i++) {
      if (f.abilityCooldowns[i] > 0) {
        f.abilityCooldowns[i] = Math.max(0, f.abilityCooldowns[i] - dt * cdRate);
      }
    }

    // Elemental status ticks
    if (f.burnTimer > 0) {
      f.burnTimer -= dt;
      f.burnTick += dt;
      if (f.burnTick >= 0.65) {
        f.burnTick = 0;
        const attacker = f.burnSourceSide === 'p1' ? this.p1 : this.p2;
        this.applyDirectDamage(f, attacker, 4.5, 0, 0, false, 'BURN');
        this.effects.spawnBurst(f.x, f.y - 45, '#ff6b00', 5, 110, 3);
      }
    }
    if (f.slowTimer > 0) f.slowTimer = Math.max(0, f.slowTimer - dt);
    if (f.voidTimer > 0) f.voidTimer = Math.max(0, f.voidTimer - dt);

    // Awakening Activation
    if (snap.awakeningPressed && f.ultimate >= 100 && f.awakeningTimer <= 0 && f.hitStunTimer <= 0) {
      f.ultimate = 0;
      f.awakeningTimer = 6.0;
      const elem = ELEMENTS[f.build.element];
      audioEngine.playAwakening();
      this.effects.triggerFlash(elem.color, 0.35);
      this.effects.triggerShake(11, 0.3, this.config.screenShake);
      this.effects.spawnShockwave(f.x, f.y - 45, elem.color, 130);
      this.effects.spawnBurst(f.x, f.y - 45, elem.color, 26, 360, 5);
      this.effects.showAnnouncer('AWAKENING!', `${f.build.name} UNLEASHED!`, elem.color, 1.8);
    }

    // Hit-stun lock
    if (f.hitStunTimer > 0) {
      f.hitStunTimer = Math.max(0, f.hitStunTimer - dt);
      f.blocking = false;
      const phys = stepFighterPhysics(f, this.arena, dt, false, this.suddenDeathShrink);
      if (phys.hitJumpPad) audioEngine.playJump();
      f.anim = 'hit';
      return;
    }

    // Counter stance locks other actions
    if (f.counterStanceTimer > 0) {
      f.blocking = false;
      stepFighterPhysics(f, this.arena, dt, false, this.suddenDeathShrink);
      f.anim = 'block';
      return;
    }

    // Active Dash
    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      f.vx = f.dashDir * (f.stats.moveSpeed * 2.25 * (f.build.element === 'vayu' ? 1.15 : 1));
      f.vy = 0;
      stepFighterPhysics(f, this.arena, dt, false, this.suddenDeathShrink);
      f.anim = 'dash';
      return;
    }

    const canAct = f.attackPhase === 'none' && f.abilityPhase === 'none';

    // Facing toward opponent when idle/moving freely
    if (canAct && !snap.blockHeld) {
      if (Math.abs(opp.x - f.x) > 14) {
        f.facing = opp.x >= f.x ? 1 : -1;
      } else if (snap.left && !snap.right) {
        f.facing = -1;
      } else if (snap.right && !snap.left) {
        f.facing = 1;
      }
    }

    // Crouching & Shadow Fight Smart Guard (Neutral / Back-Walk / Crouch / Manual H)
    f.crouching = canAct && snap.crouchHeld && f.grounded && !snap.blockHeld;
    f.blocking = canAct && snap.blockHeld && f.grounded;
    const walkingBackward =
      f.grounded &&
      canAct &&
      !f.crouching &&
      ((f.facing === 1 && snap.left && !snap.right) ||
        (f.facing === -1 && snap.right && !snap.left));
    const standingNeutral =
      f.grounded && canAct && !snap.left && !snap.right && !snap.jumpHeld && !f.crouching;
    f.autoGuarding = walkingBackward || standingNeutral || f.crouching;

    if (f.blocking || f.autoGuarding) {
      f.blockHoldTime += dt;
    } else {
      f.blockHoldTime = 0;
    }

    // Movement (slower backpedal when facing enemy, stopped when crouching/blocking)
    const speedMod =
      (f.slowTimer > 0 ? 0.75 : 1) *
      (f.awakeningTimer > 0 ? 1.15 : 1) *
      (f.rageTimer > 0 ? 1.15 : 1) *
      (walkingBackward ? 0.78 : 1);

    if (!f.blocking && !f.crouching && (canAct || this.allowsMoveDuringAbility(f))) {
      let targetVx = 0;
      if (snap.left && !snap.right) targetVx = -f.stats.moveSpeed * speedMod;
      else if (snap.right && !snap.left) targetVx = f.stats.moveSpeed * speedMod;

      const accel = f.grounded ? 19 : 9.5;
      if (targetVx !== 0) {
        f.vx += (targetVx - f.vx) * Math.min(1, dt * accel);
      }
    }

    // Jump (Kalari Assassin gets 2 jumps!)
    const maxJumps = f.build.role === 'kalari_assassin' ? 2 : 1;
    if (snap.jumpPressed && !f.blocking && f.jumpsUsed < maxJumps && canAct) {
      f.vy = -f.stats.jumpForce;
      f.grounded = false;
      f.crouching = false;
      f.jumpsUsed += 1;
      audioEngine.playJump();
      this.effects.spawnBurst(f.x, f.y, ELEMENTS[f.build.element].color, 7, 130, 3);
    }

    // Dash (Kalari Assassin gets extra air dash!)
    const maxAirDashes = f.build.role === 'kalari_assassin' ? 2 : 1;
    if (
      snap.dashPressed &&
      canAct &&
      f.dashCooldown <= 0 &&
      (f.grounded || f.airDashesUsed < maxAirDashes)
    ) {
      f.dashDir = snap.left ? -1 : snap.right ? 1 : f.facing;
      f.facing = f.dashDir;
      f.dashTimer = 0.16;
      f.dashCooldown = f.stats.dashCooldown;
      f.crouching = false;
      if (!f.grounded) f.airDashesUsed += 1;
      audioEngine.playDash();
      this.effects.spawnBurst(f.x, f.y - 45, f.build.colors.glow, 10, 200, 3.5);
      return;
    }

    // Special Moves, Directional Weapon Strikes, Martial Kicks & Guard-Breakers
    if (canAct && !f.blocking) {
      if (snap.special1Pressed && f.abilityCooldowns[0] <= 0) {
        this.startAbility(f, opp, 0);
      } else if (snap.special2Pressed && f.abilityCooldowns[1] <= 0) {
        this.startAbility(f, opp, 1);
      } else if (snap.special3Pressed && f.abilityCooldowns[2] <= 0) {
        this.startAbility(f, opp, 2);
      } else if (snap.heavyPressed && f.attackCooldown <= 0) {
        // Boss signature move: readable warning during the long heavy windup
        if (
          f === this.p2 &&
          this.config.campaign?.boss &&
          this.bossPhase2Triggered &&
          f.attackPhase === 'none'
        ) {
          const sig = this.config.campaign.boss.signatureMoveName;
          this.effects.showAnnouncer(sig, 'INCOMING!', '#ff6b00', 1.1);
        }
        this.startDirectionalAttack(f, snap, 'heavy');
      } else if (snap.kickPressed && f.attackCooldown <= 0) {
        this.startDirectionalAttack(f, snap, 'kick');
      } else if (snap.attackPressed && f.attackCooldown <= 0) {
        this.startDirectionalAttack(f, snap, 'weapon');
      }
    }

    // Progress active special move
    if (f.abilityPhase !== 'none') {
      this.stepAbility(f, opp, dt);
    }

    // Progress active weapon/kick attack
    if (f.attackPhase !== 'none') {
      this.stepWeaponAttack(f, opp, dt);
    }

    const phys = stepFighterPhysics(f, this.arena, dt, snap.jumpHeld, this.suddenDeathShrink);
    if (phys.hitJumpPad) {
      audioEngine.playJump();
      this.effects.spawnBurst(f.x, f.y, '#06d6a0', 10, 220, 3.5);
    }
    if (phys.landed) {
      this.effects.spawnBurst(f.x, f.y, 'rgba(200,220,240,0.45)', 5, 85, 2.5);
    }
    if (phys.landed && f.meteorSlamming) {
      this.triggerMeteorImpact(f, opp);
    }

    // Role Atmospheric Passive Visuals (each role feels alive!)
    if (f.build.role === 'mecha_gunner' && !f.grounded && snap.jumpHeld && f.vy > 20 && Math.random() < 0.45) {
      this.effects.spawnBurst(f.x - f.facing * 10, f.y - 6, '#00f0ff', 2, 95, 2.6);
    } else if (f.build.role === 'arcane_weaver' && !f.grounded && Math.random() < 0.25) {
      this.effects.spawnBurst(f.x, f.y - 18, ELEMENTS[f.build.element].color, 1, 60, 2.5);
    } else if (f.build.role === 'asura_titan' && f.hp < f.stats.maxHp * 0.35 && Math.random() < 0.3) {
      this.effects.spawnBurst(f.x + (Math.random() - 0.5) * 32, f.y - 50, '#ff6b00', 2, 110, 3);
    }

    // Animation state resolution
    if (f.abilityPhase !== 'none') {
      f.anim = 'special';
    } else if (f.attackPhase !== 'none') {
      f.anim = f.isKickAttack ? 'kick' : 'attack';
    } else if (f.blocking) {
      f.anim = 'block';
    } else if (f.crouching) {
      f.anim = 'crouch';
    } else if (!f.grounded) {
      f.anim = f.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(f.vx) > f.stats.moveSpeed * 0.65) {
      f.anim = 'run';
    } else if (Math.abs(f.vx) > 25) {
      f.anim = 'walk';
    } else {
      f.anim = 'idle';
    }
  }

  private startDirectionalAttack(
    f: FighterRuntime,
    snap: InputSnapshot,
    kind: 'weapon' | 'kick' | 'heavy'
  ): void {
    const weapon = WEAPONS[f.build.weapon];
    const tempo =
      (f.slowTimer > 0 ? 0.75 : 1) *
      (f.rageTimer > 0 ? 1.28 : 1) *
      (f.awakeningTimer > 0 ? 1.18 : 1);

    const pressingForward =
      (f.facing === 1 && snap.right && !snap.left) ||
      (f.facing === -1 && snap.left && !snap.right);

    f.isKickAttack = kind === 'kick';
    f.isUnblockable = kind === 'heavy';
    f.isLowAttack = snap.crouchHeld;
    f.attackHitTargets.clear();
    f.multiHitTick = 0;
    f.attackSerial = ++this.serialCounter;

    if (kind === 'kick') {
      if (snap.crouchHeld) {
        f.attackVariant = 'kick_low';
      } else if (snap.jumpHeld) {
        f.attackVariant = 'kick_high';
      } else if (pressingForward) {
        f.attackVariant = 'kick_push';
        f.vx = f.facing * 240;
      } else {
        f.attackVariant = 'kick_snap';
      }
      f.attackPhase = 'windup';
      f.attackTimer = 0.08 / tempo;
      f.attackCooldown = 0.3 / tempo;
      audioEngine.playSwing(false);
      return;
    }

    if (kind === 'heavy') {
      f.attackVariant = 'heavy_breaker';
      f.attackPhase = 'windup';
      f.attackTimer = Math.max(0.28, weapon.windup * 1.35) / tempo;
      f.attackCooldown = (weapon.cooldown + 0.25) / tempo;
      f.vx = f.facing * 180;
      this.effects.spawnBurst(f.x + f.facing * 20, f.y - 68, '#ff6b00', 10, 180, 4);
      audioEngine.playSwing(true);
      return;
    }

    // Directional Weapon Attacks + 3-Hit Combo Chain
    if (snap.crouchHeld) {
      f.attackVariant = 'low_sweep';
      f.comboStep = 0;
    } else if (snap.jumpHeld) {
      f.attackVariant = 'up_antier';
      f.comboStep = 0;
    } else if (pressingForward) {
      f.attackVariant = 'forward_lunge';
      f.vx = f.facing * 310;
      f.comboStep = 0;
    } else {
      const variants = ['neutral_1', 'neutral_2', 'neutral_3'] as const;
      f.attackVariant = variants[f.comboStep % 3];
      f.comboStep = (f.comboStep + 1) % 3;
      f.comboResetTimer = 0.95;
    }

    f.attackPhase = 'windup';
    f.attackTimer = weapon.windup / tempo;
    f.attackCooldown = (f.comboStep === 0 ? weapon.cooldown : weapon.cooldown * 0.68) / tempo;

    // Weapon-specific movement bursts & wind-up tells per weapon
    if (f.build.weapon === 'bagh_nakh' || f.build.weapon === 'twin_daggers') {
      f.vx = f.facing * 320; // forward dashing 5-hit flurry!
      if (f.build.weapon === 'bagh_nakh' && f.attackVariant === 'neutral_3' && f.grounded) {
        f.vy = -240;
        f.grounded = false;
      }
    } else if (f.build.weapon === 'colossal_gada' || f.build.weapon === 'rocket_hammer') {
      // Slight forward leap before smashing the ground
      f.vx = f.facing * 240;
      if (f.grounded) {
        f.vy = -205;
        f.grounded = false;
      }
    } else if (f.build.weapon === 'tower_shield') {
      f.vx = f.facing * 380;
    } else if (f.build.weapon === 'gandiva_bow' && f.attackVariant === 'neutral_2') {
      f.vx = -f.facing * 220; // acrobatic evasive backstep shot
    } else if (weapon.style === 'trishul_thrust') {
      f.vx = f.facing * 325;
    } else if (weapon.style === 'railgun') {
      this.effects.spawnBurst(f.x + f.facing * 32, f.y - 68, ELEMENTS[f.build.element].color, 10, 140, 3.5);
    }
    audioEngine.playSwing(weapon.damage >= 24 || f.attackVariant === 'neutral_3');
  }

  private stepWeaponAttack(f: FighterRuntime, opp: FighterRuntime, dt: number): void {
    const weapon = WEAPONS[f.build.weapon];
    const elem = ELEMENTS[f.build.element];
    const tempo =
      (f.slowTimer > 0 ? 0.75 : 1) *
      (f.rageTimer > 0 ? 1.28 : 1) *
      (f.awakeningTimer > 0 ? 1.18 : 1);

    f.attackTimer -= dt;

    if (f.attackPhase === 'windup' && f.attackTimer <= 0) {
      f.attackPhase = 'active';
      f.attackTimer = (f.isKickAttack ? 0.14 : weapon.active) / tempo;
      if (!f.isKickAttack) {
        this.onWeaponActiveStart(f, opp);
      } else {
        this.effects.spawnSlash(
          f.x + f.facing * 22,
          f.y - (f.isLowAttack ? 28 : 74),
          58,
          f.facing === 1 ? -0.7 : Math.PI - 0.7,
          f.facing === 1 ? 0.7 : Math.PI + 0.7,
          '#ffd166',
          9
        );
      }
    }

      if (f.attackPhase === 'active') {
        if (!f.isKickAttack && (weapon.style === 'multi_slash' || weapon.style === 'claw_flurry')) {
          f.vx = f.facing * 220; // maintain forward dashing pressure through 5-hit flurry
          f.multiHitTick -= dt;
          if (f.multiHitTick <= 0) {
            f.multiHitTick = (weapon.active / 5) / tempo; // 5 rapid strikes across active window
            f.attackHitTargets.clear();
            const landed = this.checkMeleeWeaponHit(f, opp);
            if (landed) {
              this.effects.hitStop = Math.max(this.effects.hitStop, 0.018);
              this.effects.triggerShake(5, 0.1, this.config.screenShake);
            }
            // Rapid X-shaped crossed slash marks
            this.effects.spawnSlash(
            f.x + f.facing * 28,
            f.y - 66,
            weapon.reach * 0.85,
            f.facing === 1 ? -1.05 : Math.PI - 1.05,
            f.facing === 1 ? 0.75 : Math.PI + 0.75,
            elem.color,
            f.awakeningTimer > 0 ? 13 : 8
          );
          this.effects.spawnSlash(
            f.x + f.facing * 28,
            f.y - 66,
            weapon.reach * 0.85,
            f.facing === 1 ? -0.75 : Math.PI - 0.75,
            f.facing === 1 ? 1.05 : Math.PI + 1.05,
            '#ffffff',
            6
          );
        }
      } else {
        this.checkMeleeWeaponHit(f, opp);
      }

      if (f.attackTimer <= 0) {
        f.attackPhase = 'recovery';
        f.attackTimer = (f.isKickAttack ? 0.12 : weapon.recovery) / tempo;
      }
    } else if (f.attackPhase === 'recovery' && f.attackTimer <= 0) {
      f.attackPhase = 'none';
      f.isKickAttack = false;
      f.isUnblockable = false;
      f.isLowAttack = false;
    }
  }

  private onWeaponActiveStart(f: FighterRuntime, opp: FighterRuntime): void {
    const weapon = WEAPONS[f.build.weapon];
    const elem = ELEMENTS[f.build.element];
    const role = ROLES[f.build.role];
    const cy = f.y - role.height * 0.78;
    const scale = f.awakeningTimer > 0 ? 1.3 : 1;
    const v = f.attackVariant;

    switch (weapon.style) {
      case 'heavy_sweep': {
        // Two-handed colossal greatsword overhead slam: wide crescent + dust burst
        this.effects.spawnSlash(
          f.x + f.facing * 24,
          cy,
          weapon.reach * 0.95 * scale,
          f.facing === 1 ? -1.45 : Math.PI - 1.45,
          f.facing === 1 ? 1.25 : Math.PI + 1.25,
          elem.color,
          20 * scale
        );
        this.effects.spawnBurst(f.x + f.facing * 58, this.arena.groundY - 6, '#cbb89d', 16, 260, 5);
        this.effects.spawnShockwave(f.x + f.facing * 64, this.arena.groundY - 4, elem.color, 95 * scale);
        this.effects.triggerShake(10, 0.22, this.config.screenShake);
        break;
      }
      case 'shield_bash': {
        this.effects.spawnSlash(
          f.x + f.facing * 24,
          cy,
          weapon.reach * 0.85 * scale,
          f.facing === 1 ? -1.0 : Math.PI - 1.0,
          f.facing === 1 ? 1.0 : Math.PI + 1.0,
          '#00f0ff',
          16 * scale
        );
        this.effects.spawnShockwave(f.x + f.facing * 36, cy, '#00f0ff', 75 * scale);
        this.effects.triggerShake(9, 0.2, this.config.screenShake);
        break;
      }
      case 'whip_spin': {
        // Full 360-degree tornado whip arc hitting both in front and behind!
        this.effects.spawnSlash(f.x, cy, weapon.reach * 1.02 * scale, 0, Math.PI * 1.98, elem.color, 13 * scale);
        this.effects.spawnSlash(f.x, cy, weapon.reach * 0.72 * scale, 0.4, Math.PI * 2.2, '#ffffff', 6 * scale);
        this.effects.triggerShake(8, 0.18, this.config.screenShake);
        break;
      }
      case 'trishul_thrust': {
        // Long-range forward lunging spear thrust with piercing lightning bolt hitbox
        const reach = weapon.reach * 1.28 * scale;
        this.effects.spawnLightning(f.x + f.facing * 18, cy, f.x + f.facing * reach, cy, elem.color);
        this.effects.spawnLightning(f.x + f.facing * 24, cy - 10, f.x + f.facing * (reach + 36), cy + 8, '#00f0ff');
        this.effects.triggerShake(8, 0.16, this.config.screenShake);
        this.spawnProjectile({
          owner: f.side,
          element: f.build.element,
          kind: 'laser_bolt',
          x: f.x + f.facing * 36,
          y: cy,
          vx: f.facing * 980,
          vy: 0,
          radius: 13 * scale,
          damage: 10,
          knockbackX: 240,
          knockbackY: -120,
          life: 0.24,
          piercing: true,
          color: elem.color,
        });
        break;
      }
      case 'gada_smash':
      case 'ground_slam': {
        // Leap & ground smash spawning a traveling seismic floor shockwave that launches enemies upward!
        this.effects.spawnSlash(f.x + f.facing * 24, cy, 96 * scale, -1.7, 0.7, elem.color, 15);
        this.effects.spawnBurst(f.x + f.facing * 52, this.arena.groundY - 8, '#cbb89d', 18, 280, 5.5);
        this.effects.spawnShockwave(f.x + f.facing * 56, this.arena.groundY - 4, elem.color, 125 * scale);
        this.effects.triggerShake(12, 0.26, this.config.screenShake);
        audioEngine.playExplosion();
        this.spawnProjectile({
          owner: f.side,
          element: f.build.element,
          kind: 'shockwave',
          x: f.x + f.facing * 48,
          y: this.arena.groundY - 16,
          vx: f.facing * 540,
          vy: 0,
          radius: 26 * scale,
          damage: Math.round(weapon.damage * 0.65),
          knockbackX: 220,
          knockbackY: -475, // launches opponents skyward!
          life: 0.72,
          piercing: true,
          color: elem.color,
        });
        break;
      }
      case 'railgun': {
        // Charges & fires an instant screen-wide piercing laser beam with knockback recoil
        audioEngine.playExplosion();
        this.effects.triggerShake(10, 0.2, this.config.screenShake);
        f.vx -= f.facing * 240; // crisp recoil knockback!
        const startX = f.x + f.facing * 32;
        const endX = f.facing === 1 ? this.arena.width : 0;
        const beamMinX = Math.min(startX, endX);
        const beamMaxX = Math.max(startX, endX);
        const beamRect = { x: beamMinX, y: cy - 22, w: beamMaxX - beamMinX, h: 44 };

        // Instant screen-wide hit detection
        for (const prop of this.props) {
          if (prop.hp > 0 && rectsIntersect(beamRect, prop)) {
            this.damageProp(prop, weapon.damage, f.build.element);
          }
        }
        const hurt = getFighterHurtbox(opp);
        const oppWeapon = WEAPONS[opp.build.weapon];
        const shielded =
          oppWeapon.style === 'shield_bash' &&
          opp.hitStunTimer <= 0 &&
          opp.dashTimer <= 0 &&
          Math.sign(f.x - opp.x) === opp.facing;
        if (rectsIntersect(beamRect, hurt)) {
          if (shielded) {
            audioEngine.playBlock(true);
            this.effects.spawnBurst(opp.x + opp.facing * 20, cy, '#00f0ff', 14, 240, 4);
            this.effects.spawnDamageText(opp.x, opp.y - 95, 'SHIELD BLOCK!', '#00f0ff');
          } else {
            this.resolveCombatHit(f, opp, weapon.damage * 1.1, weapon.knockbackX * f.facing, weapon.knockbackY, 0.06, false, true);
          }
        }
        // Spawn visual laser beam spanning from muzzle toward screen edge
        this.spawnProjectile({
          owner: f.side,
          element: f.build.element,
          kind: 'railgun_beam',
          x: f.x + f.facing * 280,
          y: cy,
          vx: f.facing * 2800,
          vy: 0,
          width: this.arena.width,
          height: 22 * scale,
          radius: 16 * scale,
          damage: 0, // instant ray already resolved above
          knockbackX: 0,
          knockbackY: 0,
          life: 0.16,
          piercing: true,
          originX: startX,
          originY: cy,
          color: v === 'neutral_3' || v === 'heavy_breaker' ? '#ffd166' : elem.color,
        });
        break;
      }
      case 'boomerang_disc': {
        // Throws spinning glowing Chakram that homes toward enemy, hits multiple times, and curves back to hand!
        audioEngine.playProjectile();
        this.effects.triggerShake(7, 0.15, this.config.screenShake);
        this.spawnProjectile({
          owner: f.side,
          element: f.build.element,
          kind: 'chakram',
          x: f.x + f.facing * 26,
          y: cy,
          vx: f.facing * 640,
          vy: (opp.y - 60 - cy) * 0.65,
          radius: 21 * scale,
          damage: Math.round(weapon.damage * 0.72),
          knockbackX: 160,
          knockbackY: -95,
          life: 1.45,
          piercing: true,
          homing: true,
          returning: true,
          originX: f.x,
          originY: cy,
          color: elem.color,
        });
        break;
      }
      case 'energy_bow': {
        audioEngine.playProjectile();
        this.effects.triggerShake(6, 0.14, this.config.screenShake);
        const spd = f.build.element === 'vayu' ? 920 : 810;
        const isChargedSpread =
          v === 'neutral_3' || v === 'heavy_breaker' || v === 'up_antier' || f.awakeningTimer > 0;
        const angles = isChargedSpread
          ? v === 'up_antier'
            ? [-0.52, -0.32, -0.14]
            : [-0.16, 0, 0.16]
          : [0];
        for (const ang of angles) {
          this.spawnProjectile({
            owner: f.side,
            element: f.build.element,
            kind: 'arrow',
            x: f.x + f.facing * 24,
            y: cy,
            vx: f.facing * Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 9 * scale,
            damage: isChargedSpread ? weapon.damage : weapon.damage * 1.25,
            knockbackX: weapon.knockbackX,
            knockbackY: weapon.knockbackY,
            life: 0.9,
            piercing: !isChargedSpread || v === 'heavy_breaker',
            color: elem.color,
          });
        }
        break;
      }
      case 'chain_pull': {
        // Fires tethered chain hook across the screen -> on hit, stuns and yanks enemy straight to player!
        audioEngine.playProjectile();
        this.effects.triggerShake(7, 0.16, this.config.screenShake);
        this.spawnProjectile({
          owner: f.side,
          element: f.build.element,
          kind: 'chain_hook',
          x: f.x + f.facing * 26,
          y: cy,
          vx: f.facing * 940,
          vy: v === 'up_antier' ? -300 : 0,
          radius: 16 * scale,
          damage: weapon.damage,
          knockbackX: weapon.knockbackX,
          knockbackY: weapon.knockbackY,
          life: 0.45,
          piercing: false,
          originX: f.x,
          originY: cy,
          color: elem.color,
        });
        break;
      }
      default:
        break;
    }
  }

  private checkMeleeWeaponHit(f: FighterRuntime, opp: FighterRuntime): boolean {
    const weapon = WEAPONS[f.build.weapon];
    const v = f.attackVariant;
    const isProjectilePhase =
      !f.isKickAttack &&
      (weapon.style === 'railgun' ||
        weapon.style === 'energy_bow' ||
        weapon.style === 'boomerang_disc' ||
        weapon.style === 'chain_pull');

    if (isProjectilePhase) {
      return false; // handled by projectiles / beam raycast
    }

    const scale = f.awakeningTimer > 0 ? 1.25 : 1;
    const role = ROLES[f.build.role];
    const fullH = role.height * 1.48;
    const reach = f.isKickAttack
      ? 88 * scale
      : weapon.reach * (v === 'neutral_3' ? 1.15 : 1) * scale;

    const is360 = !f.isKickAttack && weapon.style === 'whip_spin';

    const hitBox = is360
      ? { x: f.x - reach, y: f.y - fullH - 10, w: reach * 2, h: fullH + 20 }
      : {
          x: f.facing === 1 ? f.x - 10 : f.x - reach,
          y: f.isLowAttack ? f.y - fullH * 0.48 : f.y - fullH - 10,
          w: reach + 10,
          h: f.isLowAttack ? fullH * 0.52 : fullH + 14,
        };

    const baseDmg = f.isKickAttack
      ? v === 'kick_high'
        ? 16
        : v === 'kick_push'
        ? 14
        : 12
      : f.isUnblockable
      ? weapon.damage * 1.35
      : v === 'neutral_3'
      ? weapon.damage * 1.28
      : weapon.damage;

    const kbX = f.isKickAttack
      ? v === 'kick_push'
        ? 440
        : 220
      : f.isUnblockable
      ? weapon.knockbackX * 1.25
      : v === 'neutral_3'
      ? weapon.knockbackX * 1.2
      : weapon.knockbackX;

    const kbY = f.isKickAttack
      ? v === 'kick_low'
        ? -240
        : -140
      : v === 'up_antier' || (weapon.style === 'ground_slam' && v === 'neutral_2')
      ? -430
      : weapon.knockbackY;

    // Hit destructible props
    for (const prop of this.props) {
      if (prop.hp > 0 && rectsIntersect(hitBox, prop)) {
        this.damageProp(prop, baseDmg, f.build.element);
      }
    }

    const targetKey = opp.side;
    if (f.attackHitTargets.has(targetKey)) return false;

    const hurt = getFighterHurtbox(opp);
    if (rectsIntersect(hitBox, hurt)) {
      f.attackHitTargets.add(targetKey);
      this.resolveCombatHit(
        f,
        opp,
        baseDmg,
        kbX,
        kbY,
        f.isUnblockable ? 0.095 : f.isKickAttack ? 0.035 : weapon.hitstop,
        !f.isKickAttack
      );
      return true;
    }
    return false;
  }

  private startAbility(f: FighterRuntime, opp: FighterRuntime, slotIdx: 0 | 1 | 2): void {
    const abId = f.build.abilities[slotIdx];
    const def = ABILITIES[abId];
    f.activeAbilityIdx = slotIdx;
    f.activeAbilityId = abId;
    f.abilityCooldowns[slotIdx] = def.cooldown;
    f.abilityPhase = 'windup';
    f.abilityTimer = def.windup;
    f.abilitySerial = ++this.serialCounter;
    f.abilityHitTargets.clear();
    audioEngine.playSpecial();

    if (abId === 'meteor_drop') {
      f.vy = -780;
      f.vx = f.facing * 290;
      f.grounded = false;
      f.meteorSlamming = false;
    } else if (abId === 'counter_shield') {
      f.counterStanceTimer = def.duration;
      f.abilityPhase = 'none';
    } else if (abId === 'berserk_roar') {
      f.rageTimer = 5.0;
      const elem = ELEMENTS[f.build.element];
      this.effects.spawnShockwave(f.x, f.y - 45, elem.color, 140);
      this.effects.spawnDamageText(f.x, f.y - 96, 'TANDAVA RAGE!', '#ffd166', true);
      const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
      if (dist < 165) {
        this.resolveCombatHit(f, opp, def.baseDamage, 380, -240, 0.06, false);
      }
    } else if (abId === 'flash_step') {
      this.effects.spawnBurst(f.x, f.y - 45, f.build.colors.glow, 12, 220, 3);
      f.x = opp.x + f.facing * 64;
      f.y = Math.min(f.y, opp.y);
      clampFighterToArena(f, this.arena, this.suddenDeathShrink);
      f.facing = opp.x >= f.x ? 1 : -1;
      this.effects.spawnBurst(f.x, f.y - 45, ELEMENTS[f.build.element].color, 14, 240, 4);
    } else if (abId === 'maya_clone') {
      const elem = ELEMENTS[f.build.element];
      this.zones.push({
        id: `zone_${++this.serialCounter}`,
        owner: f.side,
        element: f.build.element,
        kind: 'maya_clone',
        x: f.x,
        y: f.y - 40,
        radius: 65,
        life: 1.8,
        maxLife: 1.8,
        tickTimer: 0,
        damage: def.baseDamage,
        color: elem.color,
        cloneBuild: f.build,
        cloneFacing: f.facing,
      });
      f.x = f.x - f.facing * 165;
      clampFighterToArena(f, this.arena, this.suddenDeathShrink);
      this.effects.spawnBurst(f.x, f.y - 45, elem.color, 12, 180, 3);
    }
  }

  private stepAbility(f: FighterRuntime, opp: FighterRuntime, dt: number): void {
    if (!f.activeAbilityId) {
      f.abilityPhase = 'none';
      return;
    }
    const def = ABILITIES[f.activeAbilityId];
    const elem = ELEMENTS[f.build.element];
    const scale = f.awakeningTimer > 0 ? 1.35 : 1;

    f.abilityTimer -= dt;
    if (f.abilityPhase === 'windup' && f.abilityTimer <= 0) {
      f.abilityPhase = 'active';
      f.abilityTimer = def.duration;

      switch (f.activeAbilityId) {
        case 'flash_step': {
          this.effects.spawnSlash(f.x, f.y - 45, 95 * scale, -Math.PI, Math.PI, elem.color, 14);
          if (Math.hypot(opp.x - f.x, opp.y - f.y) < 115 * scale) {
            this.resolveCombatHit(f, opp, def.baseDamage, 260, -180, 0.06, false);
          }
          break;
        }
        case 'meteor_drop': {
          f.meteorSlamming = true;
          f.vx = f.facing * 150;
          break;
        }
        case 'gravity_well': {
          // Chakra Domain: mandala wheel behind the warrior's shoulders
          this.zones.push({
            id: `zone_${++this.serialCounter}`,
            owner: f.side,
            element: f.build.element,
            kind: 'gravity_well',
            x: f.x,
            y: f.y - 40,
            radius: 145 * scale,
            life: 3.4,
            maxLife: 3.4,
            tickTimer: 0,
            damage: 6,
            color: elem.color,
          });
          break;
        }
        case 'laser_barrage': {
          audioEngine.playProjectile();
          const offsets = [-0.26, -0.13, 0, 0.13, 0.26];
          offsets.forEach((ang, idx) => {
            const spd = 720;
            this.spawnProjectile({
              owner: f.side,
              element: f.build.element,
              kind: 'laser_bolt',
              x: f.x + f.facing * 28,
              y: f.y - 52 + (idx - 2) * 8,
              vx: f.facing * Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              radius: 9 * scale,
              damage: 7,
              knockbackX: 160,
              knockbackY: -90,
              life: 1.0,
              piercing: false,
              color: elem.color,
            });
          });
          break;
        }
        case 'brahmastra_beam': {
          audioEngine.playExplosion();
          this.effects.triggerShake(12, 0.32, this.config.screenShake);
          this.spawnProjectile({
            owner: f.side,
            element: f.build.element,
            kind: 'brahmastra',
            x: f.x + f.facing * 35,
            y: f.y - 52,
            vx: f.facing * 1350,
            vy: 0,
            radius: 34 * scale,
            damage: def.baseDamage,
            knockbackX: 490,
            knockbackY: -260,
            life: 0.65,
            piercing: true,
            color: elem.color,
          });
          break;
        }
        case 'nagastra_serpent': {
          audioEngine.playProjectile();
          this.spawnProjectile({
            owner: f.side,
            element: f.build.element,
            kind: 'nagastra',
            x: f.x + f.facing * 30,
            y: f.y - 52,
            vx: f.facing * 430,
            vy: -40,
            radius: 16 * scale,
            damage: def.baseDamage,
            knockbackX: 290,
            knockbackY: -210,
            life: 2.6,
            piercing: false,
            homing: true,
            color: elem.color,
          });
          break;
        }
        default:
          break;
      }
    }

    if (f.abilityPhase === 'active') {
      if (f.activeAbilityId === 'blade_tornado') {
        f.vx *= Math.pow(0.03, dt);
        if (Math.random() < 0.65) {
          this.effects.spawnSlash(f.x, f.y - 45, 86 * scale, Math.random() * 6, Math.random() * 6 + 2.4, elem.color, 9);
        }
        if (Math.floor((f.abilityTimer + dt) * 9) !== Math.floor(f.abilityTimer * 9)) {
          if (Math.hypot(opp.x - f.x, opp.y - f.y) < 105 * scale) {
            this.resolveCombatHit(f, opp, 7.5, 130, -140, 0.02, false);
          }
        }
      }

      if (f.abilityTimer <= 0 && (!f.meteorSlamming || f.grounded)) {
        f.meteorSlamming = false;
        f.abilityPhase = 'recovery';
        f.abilityTimer = def.recovery;
      }
    } else if (f.abilityPhase === 'recovery' && f.abilityTimer <= 0) {
      f.abilityPhase = 'none';
      f.activeAbilityId = null;
      f.activeAbilityIdx = null;
    }
  }

  private triggerMeteorImpact(f: FighterRuntime, opp: FighterRuntime): void {
    f.meteorSlamming = false;
    f.abilityPhase = 'recovery';
    f.abilityTimer = 0.22;
    const elem = ELEMENTS[f.build.element];
    const scale = f.awakeningTimer > 0 ? 1.35 : 1;
    audioEngine.playExplosion();
    this.effects.triggerShake(13, 0.3, this.config.screenShake);
    this.effects.spawnShockwave(f.x, f.y - 6, elem.color, 165 * scale);
    this.effects.spawnBurst(f.x, f.y - 10, elem.color, 24, 340, 5);
    if (Math.hypot(opp.x - f.x, opp.y - f.y) < 175 * scale) {
      this.resolveCombatHit(f, opp, ABILITIES.meteor_drop.baseDamage, 380, -390, 0.09, false);
    }
  }

  private spawnProjectile(cfg: Omit<Projectile, 'id' | 'hitTargets' | 'trail' | 'maxLife'>): void {
    this.projectiles.push({
      ...cfg,
      id: `proj_${++this.serialCounter}`,
      maxLife: cfg.life,
      hitTargets: new Set(),
      trail: [],
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.shift();

      const owner = p.owner === 'p1' ? this.p1 : this.p2;
      const target = p.owner === 'p1' ? this.p2 : this.p1;

      if (p.homing) {
        const tx = target.x;
        const ty = target.y - 45;
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        // Chakram tracks the opponent's vertical height more strongly (soft homing arc)
        const speed = p.kind === 'chakram' ? 560 : 470;
        const track = p.kind === 'chakram' ? 0.007 : 0.0045;
        p.vx += ((dx / dist) * speed - p.vx) * Math.min(1, dt * track);
        p.vy += ((dy / dist) * speed - p.vy) * Math.min(1, dt * track);
      }

      if (p.kind === 'chain_hook') {
        p.originX = owner.x + owner.facing * 20;
        p.originY = owner.y - 52;
      }
      if (p.kind === 'shockwave' && Math.random() < 0.6) {
        this.effects.spawnBurst(p.x, this.arena.groundY - 4, p.color, 2, 130, 3);
      }

      if (p.returning && !p.returnPhase && p.life < p.maxLife * 0.52) {
        p.returnPhase = true;
        p.homing = false;
        p.hitTargets.clear(); // Sudarshana Chakram can hit on BOTH paths!
      }
      if (p.returnPhase) {
        const dx = owner.x - p.x;
        const dy = owner.y - 52 - p.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        p.vx = (dx / dist) * 740;
        p.vy = (dy / dist) * 740;
        if (dist < 30) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.damage <= 0) {
        continue; // visual beam-only trail (e.g., instant railgun beam flash)
      }

      // Destructible props collision
      for (const prop of this.props) {
        if (prop.hp > 0 && circleIntersectsRect(p.x, p.y, p.radius, prop)) {
          this.damageProp(prop, p.damage, p.element);
          if (!p.piercing) {
            p.life = 0;
            break;
          }
        }
      }
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Tower Shield holds forward blocking incoming frontal projectiles!
      const targetWeapon = WEAPONS[target.build.weapon];
      const shieldBlockingProj =
        targetWeapon.style === 'shield_bash' &&
        target.hitStunTimer <= 0 &&
        target.dashTimer <= 0 &&
        Math.sign(p.x - target.x) === target.facing;

      if (shieldBlockingProj && circleIntersectsRect(p.x, p.y, p.radius + 16, getFighterHurtbox(target))) {
        audioEngine.playBlock(true);
        this.effects.spawnBurst(p.x, p.y, '#00f0ff', 12, 220, 4);
        this.effects.spawnDamageText(target.x, target.y - 95, 'SHIELD BLOCK!', '#00f0ff');
        if (!p.piercing) {
          this.projectiles.splice(i, 1);
          continue;
        } else {
          p.hitTargets.add(target.side);
        }
      }

      // Hit target fighter
      if (!p.hitTargets.has(target.side) && circleIntersectsRect(p.x, p.y, p.radius, getFighterHurtbox(target))) {
        p.hitTargets.add(target.side);
        const dir = p.vx >= 0 ? 1 : -1;
        // Chakram slicing sparks + micro hit-stop on every slice
        if (p.kind === 'chakram') {
          this.effects.spawnBurst(target.x, target.y - 40, p.color, 10, 220, 4);
          this.effects.triggerShake(6, 0.14, this.config.screenShake);
        }
        this.resolveCombatHit(
          owner,
          target,
          p.damage,
          p.knockbackX * dir,
          p.knockbackY,
          p.kind === 'chakram' ? 0.07 : 0.04,
          false,
          true,
          p.kind === 'chain_hook' ? owner.x - target.x : undefined
        );
        if (!p.piercing) {
          this.projectiles.splice(i, 1);
        }
      }

      if (p.x < -80 || p.x > this.arena.width + 80 || p.y < -80 || p.y > this.arena.height + 80) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateZones(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      const owner = z.owner === 'p1' ? this.p1 : this.p2;
      const target = z.owner === 'p1' ? this.p2 : this.p1;
      const dist = Math.hypot(target.x - z.x, target.y - 45 - z.y);

      if (z.kind === 'gravity_well') {
        if (dist < z.radius) {
          // Pull inward & slow
          const dx = z.x - target.x;
          target.vx += Math.sign(dx) * 620 * dt;
          target.slowTimer = Math.max(target.slowTimer, 0.35);
          z.tickTimer += dt;
          if (z.tickTimer >= 0.45) {
            z.tickTimer = 0;
            this.resolveCombatHit(owner, target, z.damage, 0, -40, 0.01, false);
          }
        }
      } else if (z.kind === 'maya_clone') {
        if (dist < z.radius || z.life <= 0) {
          audioEngine.playExplosion();
          this.effects.spawnShockwave(z.x, z.y - 40, z.color, 95);
          this.effects.spawnBurst(z.x, z.y - 40, z.color, 18, 280, 4);
          if (dist < z.radius + 45) {
            this.resolveCombatHit(owner, target, z.damage, 300, -240, 0.06, false);
          }
          this.zones.splice(i, 1);
          continue;
        }
      }

      if (z.life <= 0) {
        this.zones.splice(i, 1);
      }
    }
  }

  private damageProp(prop: DestructibleProp, dmg: number, elem: FighterBuild['element']): void {
    prop.hp -= dmg;
    const c = ELEMENTS[elem].color;
    this.effects.spawnBurst(prop.x + prop.w / 2, prop.y + prop.h / 2, c, 8, 200, 3);
    this.effects.spawnDamageText(prop.x + prop.w / 2, prop.y + prop.h / 2 - 40, Math.round(dmg), c);
    if (prop.hp <= 0) {
      audioEngine.playExplosion();
      this.effects.spawnBurst(prop.x + prop.w / 2, prop.y + prop.h / 2, '#ffd166', 20, 320, 4.5);
      this.effects.spawnShockwave(prop.x + prop.w / 2, prop.y + prop.h / 2, c, 70);
    }
  }

  private resolveCombatHit(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    baseDamage: number,
    kbX: number,
    kbY: number,
    hitstop: number,
    isWeaponMelee: boolean,
    isProjectile = false,
    chainPullDx?: number
  ): void {
    const elem = ELEMENTS[attacker.build.element];

    // Counter Shield Special check!
    if (defender.counterStanceTimer > 0) {
      defender.counterStanceTimer = 0;
      defender.hp = Math.min(defender.stats.maxHp, defender.hp + 5);
      audioEngine.playBlock(true);
      this.effects.hitStop = 0.09;
      this.effects.triggerFlash('#ffd166', 0.3);
      this.effects.spawnShockwave(defender.x, defender.y - 45, '#ffd166', 110);
      this.effects.spawnDamageText(defender.x, defender.y - 95, 'COUNTER!', '#ffd166', true);
      if (Math.abs(attacker.x - defender.x) < 180) {
        this.applyDirectDamage(attacker, defender, 32 * defender.stats.damageMultiplier, Math.sign(attacker.x - defender.x || -1) * 440, -280, true, 'COUNTER');
      }
      return;
    }

    // Heavy Knight Parry God, Unblockables, Low Sweeps & SF3/4 Smart Auto-Guard check
    const facingAttacker = Math.sign(attacker.x - defender.x) === defender.facing || attacker.x === defender.x;
    const manualBlock = defender.blocking && facingAttacker;
    const autoBlock =
      defender.autoGuarding &&
      facingAttacker &&
      !attacker.isUnblockable &&
      !isProjectile &&
      (!attacker.isLowAttack || defender.crouching);

    if ((manualBlock || autoBlock) && !attacker.isUnblockable) {
      const isParry = (manualBlock || autoBlock) && defender.build.role === 'heavy_knight' && defender.blockHoldTime <= 0.25;
      if (isParry) {
        audioEngine.playBlock(true);
        this.effects.hitStop = 0.08;
        this.effects.spawnShockwave(defender.x, defender.y - 60, '#00f0ff', 95);
        this.effects.spawnDamageText(defender.x, defender.y - 125, 'PARRY GOD!', '#00f0ff', true);
        if (isWeaponMelee) {
          this.applyDirectDamage(attacker, defender, baseDamage * 0.45, -attacker.facing * 260, -140, false, 'REFLECT');
        }
        return;
      } else {
        audioEngine.playBlock(false);
        const chip = Math.max(1, baseDamage * (manualBlock ? 0.18 : 0.28));
        defender.hp = Math.max(0, defender.hp - chip);
        defender.vx += Math.sign(defender.x - attacker.x || 1) * 140;
        this.effects.spawnBurst(defender.x + defender.facing * 20, defender.y - 65, '#00f0ff', 8, 160, 3);
        this.effects.spawnDamageText(defender.x, defender.y - 115, `BLOCKED (${Math.round(chip)})`, '#94a3b8');
        return;
      }
    }

    if ((manualBlock || autoBlock) && attacker.isUnblockable) {
      defender.blocking = false;
      defender.autoGuarding = false;
      this.effects.triggerShake(10, 0.22, this.config.screenShake);
      this.effects.spawnDamageText(defender.x, defender.y - 135, 'GUARD BREAK!', '#ff6b00', true);
    }

    // Dual Swordist Passive: Shadow Clone every 4th consecutive hit
    let bonusMult = 1;
    if (isWeaponMelee && attacker.build.role === 'dual_swordist') {
      attacker.consecutiveHits += 1;
      if (attacker.consecutiveHits % 4 === 0) {
        bonusMult = 1.45;
        this.effects.spawnDamageText(defender.x, defender.y - 108, 'SHADOW CLONE!', '#c77dff', true);
        this.effects.spawnBurst(defender.x, defender.y - 45, '#c77dff', 14, 240, 4);
      }
    }

    // Asura Titan Passive: Vajra Body (<35% HP => +28% damage & +30% knockback)
    const asuraRage =
      attacker.build.role === 'asura_titan' && attacker.hp < attacker.stats.maxHp * 0.35;
    const asuraDmgMult = asuraRage ? 1.28 : 1;
    const asuraKbMult = asuraRage ? 1.3 : 1;

    // Awakening & Tandava Rage multipliers (controlled, balanced)
    const awakeMult = attacker.awakeningTimer > 0 ? 1.25 : 1;
    const rageMult = attacker.rageTimer > 0 ? 1.2 : 1;
    const voidBonus = defender.voidTimer > 0 ? 1.12 : 1;

    // Maharathi Warrior Passive: Kavacha Shield (-55% projectile damage while dashing)
    let projRed = 1;
    if (isProjectile && defender.build.role === 'maharathi_warrior' && defender.dashTimer > 0) {
      projRed = 0.45;
      this.effects.spawnDamageText(defender.x, defender.y - 95, 'KAVACHA!', '#ffd166');
    }

    const finalDmg =
      baseDamage *
      attacker.stats.damageMultiplier *
      bonusMult *
      asuraDmgMult *
      awakeMult *
      rageMult *
      voidBonus *
      projRed *
      (1 - defender.stats.defenseReduction);

    // Elemental Effects
    const elemVayuKb = attacker.build.element === 'vayu' ? 1.24 : 1;
    if (attacker.build.element === 'agni') {
      defender.burnTimer = 3.0;
      defender.burnSourceSide = attacker.side;
    } else if (attacker.build.element === 'cryo') {
      defender.slowTimer = 2.5;
    } else if (attacker.build.element === 'kala') {
      defender.voidTimer = 3.0;
      attacker.hp = Math.min(attacker.stats.maxHp, attacker.hp + finalDmg * 0.12);
    } else if (attacker.build.element === 'indra' && defender.shockLockout <= 0) {
      // Micro-interrupt with 2.2s internal lockout to prevent infinite stun loops
      defender.shockLockout = 2.2;
      defender.hitStunTimer = Math.max(defender.hitStunTimer, 0.24);
      this.effects.spawnLightning(attacker.x, attacker.y - 50, defender.x, defender.y - 50, '#ffd166');
    }

    audioEngine.playElement(attacker.build.element);

    // Compute knockback (chain_hook stuns & yanks straight toward attacker!)
    let finalKbX = kbX * asuraKbMult * elemVayuKb;
    if (chainPullDx !== undefined) {
      finalKbX = Math.sign(chainPullDx || -attacker.facing) * Math.min(540, Math.max(280, Math.abs(chainPullDx) * 1.75));
      defender.hitStunTimer = Math.max(defender.hitStunTimer, 0.58);
      this.effects.spawnDamageText(defender.x, defender.y - 102, 'HOOKED!', elem.color, true);
    } else if (!isProjectile) {
      finalKbX = Math.sign(defender.x - attacker.x || attacker.facing) * Math.abs(kbX) * asuraKbMult * elemVayuKb;
      if (kbX < 0) finalKbX = -finalKbX;
    }

    // Vajra Trishul chain-lightning sparks on impact
    if (isWeaponMelee && attacker.build.weapon === 'vajra_trishul') {
      this.effects.spawnLightning(attacker.x + attacker.facing * 26, attacker.y - 62, defender.x, defender.y - 68, '#00f0ff');
      this.effects.spawnLightning(defender.x, defender.y - 68, defender.x + (Math.random() - 0.5) * 90, defender.y - 115, '#ffd166');
      this.effects.spawnBurst(defender.x, defender.y - 64, '#00f0ff', 10, 260, 4);
    }

    // Tower Shield heavy wall-slam bounce check!
    if (isWeaponMelee && attacker.build.weapon === 'tower_shield') {
      const projectedX = defender.x + Math.sign(finalKbX) * 140;
      const wallMargin = this.suddenDeathShrink + 64;
      if (projectedX <= wallMargin || projectedX >= this.arena.width - wallMargin) {
        const wallX = projectedX <= wallMargin ? wallMargin : this.arena.width - wallMargin;
        this.effects.spawnShockwave(wallX, defender.y - 48, '#00f0ff', 95);
        this.effects.spawnDamageText(defender.x, defender.y - 122, 'WALL SLAM!', '#ffd166', true);
        this.effects.triggerShake(11, 0.22, this.config.screenShake);
      }
    }

    const isCrit = bonusMult > 1 || awakeMult > 1 || finalDmg >= 28;
    this.applyDirectDamage(
      defender,
      attacker,
      finalDmg,
      finalKbX,
      kbY * asuraKbMult,
      isCrit,
      undefined,
      elem.color
    );

    // Heavy impact feedback
    if (hitstop > 0.04) {
      this.effects.hitStop = hitstop;
      this.effects.triggerShake(isCrit ? 11 : 6, 0.18, this.config.screenShake);
      audioEngine.playHit(true);
    } else {
      audioEngine.playHit(false);
    }
  }

  private applyDirectDamage(
    defender: FighterRuntime,
    attacker: FighterRuntime,
    dmg: number,
    kbX: number,
    kbY: number,
    crit: boolean,
    label?: string,
    color = '#ffffff'
  ): void {
    const actual = Math.max(1, dmg);
    defender.hp = Math.max(0, defender.hp - actual);
    defender.hitFlash = 1;
    defender.lastHitTimer = 1.2;

    // Colossus Tanker Passive: Unstoppable super armor during active swings
    const hasSuperArmor =
      defender.build.role === 'colossus_tanker' && defender.attackPhase === 'active';

    if (!hasSuperArmor && (kbX !== 0 || kbY !== 0)) {
      defender.hitStunTimer = Math.max(defender.hitStunTimer, crit ? 0.24 : 0.16);
      defender.vx = kbX / defender.stats.weight;
      if (kbY !== 0) {
        defender.vy = kbY / defender.stats.weight;
        defender.grounded = false;
      }
      // Cancel windup or interrupted meteor slam
      if (defender.attackPhase === 'windup') defender.attackPhase = 'none';
      if (defender.meteorSlamming || defender.abilityPhase === 'windup') {
        defender.meteorSlamming = false;
        defender.abilityPhase = 'none';
        defender.activeAbilityId = null;
        defender.activeAbilityIdx = null;
      }
    } else if (hasSuperArmor) {
      this.effects.spawnDamageText(defender.x, defender.y - 102, 'UNSTOPPABLE!', '#ffd166');
    }

    // Ultimate Meter gains
    attacker.ultimate = Math.min(100, attacker.ultimate + actual * 0.72);
    defender.ultimate = Math.min(100, defender.ultimate + actual * 0.55);

    // Combo & telemetry tracking
    if (attacker !== defender) {
      attacker.damageDealt += actual;
      attacker.comboDealt += 1;
      attacker.comboDealtTimer = 1.8;
      attacker.highestCombo = Math.max(attacker.highestCombo, attacker.comboDealt);

      if (attacker.comboDealt === 2) this.effects.showAnnouncer('DOUBLE HIT!', '', '#00f0ff', 1.0);
      else if (attacker.comboDealt === 3) this.effects.showAnnouncer('TRIPLE COMBO!', '', '#ffd166', 1.1);
      else if (attacker.comboDealt === 6) this.effects.showAnnouncer('ULTRA COMBO!', '', '#ff6b00', 1.2);
      else if (attacker.comboDealt === 10) this.effects.showAnnouncer('UNSTOPPABLE!', '', '#ff1e56', 1.3);
    }

    // Finish Him dramatic callout when enemy drops very low
    if (defender.hp > 0 && defender.hp < defender.stats.maxHp * 0.15 && this.effects.announcerTimer <= 0) {
      this.effects.showAnnouncer('FINISH HIM!', '', '#ff1e56', 1.3);
    }

    this.effects.spawnBurst(defender.x, defender.y - 45, color, crit ? 18 : 10, crit ? 300 : 200, crit ? 4.5 : 3.2);
    this.effects.spawnDamageText(
      defender.x,
      defender.y - 78,
      label ? `${label} ${Math.round(actual)}` : Math.round(actual),
      crit ? '#ffd166' : color,
      crit
    );
  }

  private updateCamera(dt: number): void {
    // Keep the full arena width (0..arena.width) framed inside the viewport at all times so
    // neither fighter nor stage walls ever clip off-screen.
    const targetZoom = 1.0;
    const clampedX = this.arena.width * 0.5;
    const clampedY = this.arena.height * 0.5;

    const lerp = Math.min(1, dt * 8);
    this.camZoom += (targetZoom - this.camZoom) * lerp;
    this.camX += (clampedX - this.camX) * lerp;
    this.camY += (clampedY - this.camY) * lerp;
  }

  private render(): void {
    const ctx = this.ctx;
    const cw = ctx.canvas.width || this.arena.width;
    const ch = ctx.canvas.height || this.arena.height;
    const fitScale = Math.min(cw / this.arena.width, ch / this.arena.height);
    const fitOffX = (cw - this.arena.width * fitScale) * 0.5;
    const fitOffY = (ch - this.arena.height * fitScale) * 0.5;

    if (this.config.headlessRender) {
      this.callbacks.onRenderFrame?.({
        arena: this.arena,
        elapsed: this.elapsed,
        suddenDeathShrink: this.suddenDeathShrink,
        props: this.props,
        p1: this.p1,
        p2: this.p2,
        projectiles: this.projectiles,
        zones: this.zones,
        effects: this.effects,
        camX: this.camX,
        camY: this.camY,
        camZoom: this.camZoom,
      });

      // Clear transparent 2D overlay canvas and render crisp floating damage numbers, flash & announcer
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.translate(fitOffX, fitOffY);
      ctx.scale(fitScale, fitScale);
      ctx.translate(this.arena.width * 0.5, this.arena.height * 0.5);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camX, -this.camY);
      this.effects.renderTextsOnly(ctx);
      ctx.restore();

      if (this.effects.flashAlpha > 0) {
        ctx.fillStyle = this.effects.flashColor;
        ctx.globalAlpha = this.effects.flashAlpha;
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalAlpha = 1;
      }

      if (this.effects.announcerTimer > 0 && this.effects.announcerText) {
        const alpha = Math.min(1, this.effects.announcerTimer * 2);
        ctx.save();
        ctx.translate(fitOffX, fitOffY);
        ctx.scale(fitScale, fitScale);
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#06070b';
        ctx.shadowColor = this.effects.announcerColor;
        ctx.shadowBlur = 18;
        ctx.strokeText(this.effects.announcerText, this.arena.width / 2, 165);
        ctx.fillStyle = this.effects.announcerColor;
        ctx.fillText(this.effects.announcerText, this.arena.width / 2, 165);
        if (this.effects.announcerSub) {
          ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
          ctx.strokeText(this.effects.announcerSub, this.arena.width / 2, 198);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(this.effects.announcerSub, this.arena.width / 2, 198);
        }
        ctx.restore();
      }
      return;
    }

    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(fitOffX, fitOffY);
    ctx.scale(fitScale, fitScale);

    if (this.effects.shakeTime > 0) {
      const mag = this.effects.shakeIntensity;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Dynamic Fighting Camera Transform
    ctx.save();
    ctx.translate(this.arena.width * 0.5, this.arena.height * 0.5);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    renderArenaBackground(
      ctx,
      this.arena,
      this.elapsed,
      this.suddenDeathShrink,
      this.props,
      this.camX - this.arena.width * 0.5
    );

    // Floor Reflections clipped below groundY (Shadow Fight polished floor sheen)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.arena.groundY, this.arena.width, this.arena.height - this.arena.groundY);
    ctx.clip();
    for (const f of [this.p1, this.p2]) {
      if (Math.abs(f.y - this.arena.groundY) < 90) {
        renderFighter(ctx, {
          build: f.build,
          x: f.x,
          y: this.arena.groundY + (this.arena.groundY - f.y) * 0.4,
          facing: f.facing,
          anim: f.anim,
          animTime: f.animTime,
          attackVariant: f.attackVariant,
          awakening: f.awakeningTimer > 0,
          reflection: true,
        });
      }
    }
    ctx.restore();

    // Zones (Gravity Well / Maya Clones)
    for (const z of this.zones) {
      ctx.save();
      if (z.kind === 'gravity_well') {
        ctx.translate(z.x, z.y);
        ctx.rotate(this.elapsed * 2.5);
        ctx.strokeStyle = z.color;
        ctx.fillStyle = `${z.color}22`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (z.kind === 'maya_clone' && z.cloneBuild) {
        renderFighter(ctx, {
          build: z.cloneBuild,
          x: z.x,
          y: z.y,
          facing: z.cloneFacing ?? 1,
          anim: 'idle',
          animTime: this.elapsed * 2,
          alpha: 0.55 + Math.sin(this.elapsed * 18) * 0.2,
        });
      }
      ctx.restore();
    }

    // Render Fighters
    for (const f of [this.p1, this.p2]) {
      const weapon = WEAPONS[f.build.weapon];
      let attackProgress = 0;
      if (f.attackPhase === 'windup') {
        attackProgress = 0.3 * (1 - f.attackTimer / Math.max(0.01, weapon.windup));
      } else if (f.attackPhase === 'active') {
        attackProgress = 0.3 + 0.4 * (1 - f.attackTimer / Math.max(0.01, weapon.active));
      } else if (f.attackPhase === 'recovery') {
        attackProgress = 0.7 + 0.3 * (1 - f.attackTimer / Math.max(0.01, weapon.recovery));
      }

      renderFighter(ctx, {
        build: f.build,
        x: f.x,
        y: f.y,
        facing: f.facing,
        anim: f.anim,
        animTime: f.animTime,
        attackProgress,
        attackVariant: f.attackVariant,
        awakening: f.awakeningTimer > 0,
        hitFlash: f.hitFlash,
        blocking: f.blocking,
        counterStance: f.counterStanceTimer > 0,
        statusSlow: f.slowTimer > 0,
        statusBurn: f.burnTimer > 0,
      });

      // Player indicator chevron above head
      const tagColor = f.side === 'p1' ? '#00f0ff' : '#ff1e56';
      const topY = f.y - ROLES[f.build.role].height * 1.56 - 24;
      ctx.save();
      ctx.fillStyle = tagColor;
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.side === 'p1' ? 'P1' : this.config.trainingMode ? 'DUMMY' : 'AI', f.x, topY);
      ctx.restore();
    }

    // Render Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 14;

      // Chain tether line
      if (p.kind === 'chain_hook' && p.originX !== undefined && p.originY !== undefined) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(p.originX, p.originY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Trail
      if (p.trail.length > 1) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.radius * 0.7;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        p.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (p.kind === 'chakram') {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsed * 16);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'brahmastra') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - 90, p.y - p.radius * 0.5, 180, p.radius);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6;
        ctx.strokeRect(p.x - 95, p.y - p.radius * 0.7, 190, p.radius * 1.4);
      } else if (p.kind === 'railgun_beam') {
        const sx = p.originX ?? p.x;
        const ex = p.vx >= 0 ? this.arena.width : 0;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.min(sx, ex), p.y - 10, Math.abs(ex - sx), 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.min(sx, ex), p.y - 4, Math.abs(ex - sx), 8);
      } else if (p.kind === 'shockwave') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x - 24, p.y + 14);
        ctx.quadraticCurveTo(p.x, p.y - 36, p.x + 24, p.y + 14);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    this.effects.render(ctx);
    ctx.restore(); // end camera transform

    // Impact screen flash
    if (this.effects.flashAlpha > 0) {
      ctx.fillStyle = this.effects.flashColor;
      ctx.globalAlpha = this.effects.flashAlpha;
      ctx.fillRect(0, 0, this.arena.width, this.arena.height);
      ctx.globalAlpha = 1;
    }

    // Announcer overlay text
    if (this.effects.announcerTimer > 0 && this.effects.announcerText) {
      const alpha = Math.min(1, this.effects.announcerTimer * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#06070b';
      ctx.shadowColor = this.effects.announcerColor;
      ctx.shadowBlur = 18;
      ctx.strokeText(this.effects.announcerText, this.arena.width / 2, 165);
      ctx.fillStyle = this.effects.announcerColor;
      ctx.fillText(this.effects.announcerText, this.arena.width / 2, 165);
      if (this.effects.announcerSub) {
        ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
        ctx.strokeText(this.effects.announcerSub, this.arena.width / 2, 198);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(this.effects.announcerSub, this.arena.width / 2, 198);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private getStatuses(f: FighterRuntime): string[] {
    const out: string[] = [];
    if (f.burnTimer > 0) out.push('BURN');
    if (f.slowTimer > 0) out.push('FROST');
    if (f.voidTimer > 0) out.push('VOID');
    if (f.rageTimer > 0) out.push('RAGE');
    if (f.awakeningTimer > 0) out.push('AWAKENED');
    return out;
  }

private pushHud(koBanner: string | null = null): void {
    const countdown =
      !this.suddenDeathTriggered && this.elapsed >= SUDDEN_DEATH_AT - 5
        ? Math.ceil(SUDDEN_DEATH_AT - this.elapsed)
        : null;

    this.callbacks.onHudUpdate({
      timeRemaining: Math.ceil(this.timeRemaining),
      elapsed: this.elapsed,
      suddenDeath: this.suddenDeathTriggered,
      suddenDeathCountdown: countdown,
      p1Hp: Math.max(0, Math.round(this.p1.hp)),
      p1MaxHp: this.p1.stats.maxHp,
      p1Ult: Math.round(this.p1.ultimate),
      p1Awakening: Number(this.p1.awakeningTimer.toFixed(1)),
      p1Combo: this.p1.comboDealt,
      p1Cooldowns: [...this.p1.abilityCooldowns] as [number, number, number],
      p1Statuses: this.getStatuses(this.p1),
      p1LastHit: this.p1.lastHitTimer,
      p2Hp: Math.max(0, Math.round(this.p2.hp)),
      p2MaxHp: this.p2.stats.maxHp,
      p2Ult: Math.round(this.p2.ultimate),
      p2Awakening: Number(this.p2.awakeningTimer.toFixed(1)),
      p2Combo: this.p2.comboDealt,
      p2Cooldowns: [...this.p2.abilityCooldowns] as [number, number, number],
      p2Statuses: this.getStatuses(this.p2),
      p2LastHit: this.p2.lastHitTimer,
      koBanner,
      p1HighestCombo: this.p1.highestCombo,
      p2HighestCombo: this.p2.highestCombo,
    });
  }

  private allowsMoveDuringAbility(f: FighterRuntime): boolean {
    return f.activeAbilityId === 'blade_tornado' || f.activeAbilityId === 'meteor_drop';
  }
}
