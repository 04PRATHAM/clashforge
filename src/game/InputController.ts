import { InputSnapshot } from './runtimeTypes';

export class InputController {
  private heldKeys = new Set<string>();
  private pressedKeys = new Set<string>();
  private touchHeld = new Set<string>();
  private touchPressed = new Set<string>();
  private active = false;

  // Double-tap A/D or Left/Right for instant Shadow Fight style Dash!
  private lastTapDir: 'left' | 'right' | null = null;
  private lastTapTime = 0;
  private doubleTapDash = false;

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.active) return;
    const gameCodes = new Set([
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Space',
      'KeyA',
      'KeyD',
      'KeyW',
      'KeyS',
      'KeyC',
      'KeyJ',
      'KeyK',
      'KeyL',
      'KeyU',
      'KeyO',
      'KeyI',
      'KeyH',
      'ShiftLeft',
      'ShiftRight',
    ]);
    if (gameCodes.has(e.code)) {
      e.preventDefault();
    }
    if (!this.heldKeys.has(e.code)) {
      this.pressedKeys.add(e.code);

      const now = performance.now();
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        if (this.lastTapDir === 'left' && now - this.lastTapTime < 260) {
          this.doubleTapDash = true;
          this.lastTapDir = null;
        } else {
          this.lastTapDir = 'left';
          this.lastTapTime = now;
        }
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        if (this.lastTapDir === 'right' && now - this.lastTapTime < 260) {
          this.doubleTapDash = true;
          this.lastTapDir = null;
        } else {
          this.lastTapDir = 'right';
          this.lastTapTime = now;
        }
      }
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.pressedKeys.clear();
    this.touchHeld.clear();
    this.touchPressed.clear();
    this.doubleTapDash = false;
  };

  public attach(): void {
    this.active = true;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach(): void {
    this.active = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.onBlur();
  }

  public setTouchButton(action: string, isDown: boolean): void {
    if (isDown) {
      if (!this.touchHeld.has(action)) {
        this.touchPressed.add(action);
      }
      this.touchHeld.add(action);
    } else {
      this.touchHeld.delete(action);
    }
  }

  public consumeSnapshot(): InputSnapshot {
    const has = (codes: string[], touchAction?: string): boolean =>
      codes.some((c) => this.heldKeys.has(c)) || (touchAction ? this.touchHeld.has(touchAction) : false);

    const pressed = (codes: string[], touchAction?: string): boolean =>
      codes.some((c) => this.pressedKeys.has(c)) || (touchAction ? this.touchPressed.has(touchAction) : false);

    const left = has(['KeyA', 'ArrowLeft'], 'left');
    const right = has(['KeyD', 'ArrowRight'], 'right');
    const crouchHeld = has(['KeyS', 'ArrowDown', 'KeyC'], 'crouch');
    const jumpPressed = pressed(['KeyW', 'ArrowUp'], 'jump');
    const jumpHeld = has(['KeyW', 'ArrowUp'], 'jump');
    const dashPressed = pressed(['ShiftLeft', 'ShiftRight'], 'dash') || this.doubleTapDash;
    this.doubleTapDash = false;

    const jPressed = pressed(['KeyJ'], 'attack');
    const kPressed = pressed(['KeyK'], 'kick');
    const jHeld = has(['KeyJ'], 'attack');
    const kHeld = has(['KeyK'], 'kick');

    // J + K pressed together (or O key) triggers Unblockable Guard-Breaker!
    const comboBreaker = (jPressed && kHeld) || (kPressed && jHeld) || (jPressed && kPressed);
    const heavyPressed = comboBreaker || pressed(['KeyO'], 'heavy');

    // L + Direction maps cleanly to all 3 Special Moves (Shadow Fight 4 style!)
    const lPressed = pressed(['KeyL'], 'sp');
    let special1Pressed = pressed(['KeyU'], 'sp1');
    let special2Pressed = pressed(['KeyI'], 'sp2');
    let special3Pressed = pressed(['KeyH'], 'sp3'); //Wait: keep H for manual block, handle directional L below!
    special3Pressed = false;

    if (lPressed) {
      if (crouchHeld) {
        special3Pressed = true; // Down + L => Special 3
      } else if (jumpHeld || left || right) {
        // Forward/Up + L => Special 2; Back + L => Special 3 (resolved in GameEngine via direction, or pass directional flags!)
        special2Pressed = true;
      } else {
        special1Pressed = true; // Neutral L => Special 1
      }
    }

    // Touch pad direct sp1/sp2/sp3 buttons
    if (this.touchPressed.has('sp1')) special1Pressed = true;
    if (this.touchPressed.has('sp2')) special2Pressed = true;
    if (this.touchPressed.has('sp3')) special3Pressed = true;

    const snap: InputSnapshot = {
      left,
      right,
      crouchHeld,
      jumpPressed,
      jumpHeld,
      dashPressed,
      attackPressed: heavyPressed ? false : jPressed,
      kickPressed: heavyPressed ? false : kPressed,
      heavyPressed,
      special1Pressed,
      special2Pressed,
      special3Pressed,
      blockHeld: has(['KeyH'], 'block'),
      awakeningPressed: pressed(['Space'], 'awakening'),
    };

    this.pressedKeys.clear();
    this.touchPressed.clear();
    return snap;
  }
}
