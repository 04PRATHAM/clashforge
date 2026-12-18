# Weapon Grips Overhaul — Design Spec (Phase 1)

Status: **SPEC COMPLETE — no code may be written until this file exists (it does now).**
Scope: rework how all 12 weapons are held, anchored, and posed across idle / run /
attack windup–active–recovery, for both body types, both facings, in 3D (primary) and
2D (fallback), without touching gameplay.

---

## 0. Hard constraints

- **No gameplay changes.** `src/data/weapons.ts` (damage / windup / active / recovery /
  cooldown / reach / knockback / hitstop / style) is read-only for this task.
- **Share links stay compatible.** `src/utils/buildEncoder.ts` (`AURA_LIST`, enum
  orders) untouched.
- **No new dependencies.** Procedural geometry + existing three.js only.
- **`npm run build` must pass** (`tsc -b && vite build`), ideally after **each** weapon
  (Phase 2 checkpoint rule).
- 2D fallback (`src/game/FighterRenderer.ts`) must keep working and stay visually
  aligned with the new 3D holds.
- Weapon **timings / reach** come from `WEAPONS` data via `GameEngine.ts`; pose code
  only *reads* `attackProgress` / `attackPhase` — never changes them. Verify in Phase 3
  with `git diff src/data/weapons.ts` (must be empty).

---

## 1. Current architecture (as-read, Phase 1)

Line numbers are from the current working tree (aura work uncommitted) and may drift;
treat them as anchors, not exact.

### 1.1 Weapon mesh construction — `buildWeaponMesh3D` (FighterModel3D.ts:170–690)

All weapons are built in **weapon-local space with the grip at / near the origin and
the business end extending along local +Y** (except where noted). Materials:
`steelMat / darkMetalMat / goldMat / glowMat / coreMat`.

| Weapon | Geometry layout (weapon-local) | Grip point |
|---|---|---|
| colossal_greatsword | grip loft y −0.18…0.36, guard y≈0.4, blade y 0.42→2.38 | origin (inside grip) |
| twin_daggers | grip y −0.04…0.26, tsuba y≈0.28, blade →1.25 | origin |
| grappling_chain | gauntlet y −0.05…0.28, chain curve → hook at y≈1.48 | origin (gauntlet) |
| cyber_railgun | shape spans x −0.42…1.28, y −0.26…0.24, then `g.rotation.y = π/2` internal; muzzle ends at local −Z | origin ≈ pistol grip |
| tower_shield | shield plate x ±0.42, y −0.62…0.82, boss at z +0.06 (front) | origin = plate center |
| rocket_hammer | haft y −0.12…1.55, head y≈1.52, nozzle y −0.48 | origin ≈ haft base |
| sudarshana_chakram | `fingerGroup` child at (0.13, 0.52, 0.03), `rotation.x = −π/2` (disc flat, normal +Y); 8 sawtooth blades; `userData.chakramFinger` | floating above fingertip |
| colossal_gada | shaft y −0.1…1.25, head y 1.36…2.25 | origin (lower shaft) |
| vajra_trishul | pole y −0.25…1.48, prongs/spear y 1.56…2.38 | origin (mid-lower pole) |
| urumi_whip | hilt y −0.04…0.24, two whip curves → y≈2.05 | origin (hilt) |
| bagh_nakh | crossbar lathe rotated to X axis at y 0.08; 4 claws at y 0.1, `rotation.y = π/2` | origin (below bar) |
| gandiva_bow | bow curve y −0.55…1.15 at x ≈ −0.04…−0.36; string x ≈ −0.22…−0.32; arrow along +x at y 0.3, head x 0.76 | **NOT origin** — grip ≈ (−0.04, 0.3, 0) |

Tip anchor: `weaponTipAnchor` at `(0, tipBox.max.y · 0.94, 0)` added **before** the
mount rotation (FighterModel3D.ts:1808–1815) — used for slash ribbons/sparks.

### 1.2 Procedural arm rig & mounts (FighterModel3D.ts:1640–1829)

- `makeArm(side)`: `shoulder` group at `(side·0.48·shoulderWidth, torsoH·0.87, 0)`
  under `torsoPivot` → `elbow` at shoulder-local y −0.48 → forearm mesh → static
  extruded fist `handMesh` at elbow y −0.45 (hidden once glTF attaches, pushed to
  `proceduralHiddenParts`) → **`mount` group at elbow-local `(0, −0.5, 0.02)`**.
  - `weaponMountR` = right mount, `weaponMountL` = left mount.
  - In the glTF path these mounts are **repositioned every frame** onto hand bone
    world transforms (see §1.4).
- Construction-time weapon attach (1797–1829):
  - `wpnScale`: **1.28** for colossal_greatsword / colossal_gada / rocket_hammer /
    vajra_trishul / urumi_whip, else **1.14**.
  - `weaponMainMesh.rotation.x = π/2` (generic: weapon +Y → mount +Z).
  - Main weapon → `weaponMountR` (always). Off-hand mesh → `weaponMountL` **only** for
    `twin_daggers` and `bagh_nakh` (same generic rotation).
- **There are no finger bones posed anywhere today** — hands are static fist meshes /
  the glTF’s baked hand geometry.

### 1.3 Two pose paths — which one actually runs

`updatePose` (FighterModel3D.ts:~2530):

```
if (gltfRoot && gltfMixer && gltfBones.size) → updateGltfPose(); return;   // ← ACTIVE PATH
… else procedural pose tables below …
```

The CC0 Quaternius glTF (`public/models/quaternius_base.glb`) preloads at module load
(BaseModelLoader.ts:97–99) and attaches in the constructor (2187–2196). **The glTF path
is the real runtime path**; the rich procedural per-weapon tables are the fallback
(and our pose authoring reference).

**glTF path (`updateGltfPose`, 3436–3757):**

1. Clip selection (3449–3490): idle → `Idle_Sword` (railgun/bow →
   `Idle_Gun_Pointing`, arcane → `Idle`); walk → `Walk`; run/dash → `Run`;
   attack → `Sword_Slash` (railgun → `Gun_Shoot`, bagh → `Punch_Right`);
   kick → `Kick_Right`; special → `Wave`/`Sword_Slash`; block → `Idle_Sword`;
   hit → `HitRecieve`; victory → `Wave`; defeat → `Death`; jump/fall/crouch →
   `Idle_Neutral`.
2. `mixer.update(0)` (3508) → `group.updateMatrixWorld(true)` (3513).
3. Read bone world positions (`boneLocalPos`) for Hips…Foot, and per-arm:
   `Shoulder.R/L, UpperArm.R/L, LowerArm.R/L, Wrist.R/L, Middle1.R/L, Middle2.R/L`;
   `pHandR = lerp(Middle1.R, Middle2.R, 0.35)` (3540–3557).
4. `placeBasis` / `placeDownLimb` (3571–3637) snap procedural **armor pivots** onto
   bone world transforms: `shoulderR/L`, `elbowR/L`, and the weapon mounts
   (`weaponMountR` at pHandR, `weaponMountL` at pHandL) — mounts are oriented so
   **mount +Y points from hand back up the forearm; mount −Y = finger direction**.
5. **Per-weapon weapon seat block (3692–3754)** — current anchors (baseline for this
   task), rotation/position/scale relative to the mount:

   | Weapon | rotation (x, y, z) | position | scale |
   |---|---|---|---|
   | sudarshana_chakram | (π·0.08, animTime·spin, 0) | (−0.04, 0.14, 0.06) | scale·(1+wind·0.4) |
   | cyber_railgun | (0, −π/2, −π/2) | (0, 0.052, −0.157) | scale·0.92 |
   | gandiva_bow | (−π/2, 0, 0) | (0.042, 0, 0.315) | scale·0.92 |
   | bagh_nakh (R+L) | (π·0.48, π/2, 0) | (0, −0.005, −0.084) | scale·0.92 |
   | twin_daggers (R: π·0.34 / L: π·0.28) | (…, 0, 0) | R (0, −0.05, −0.092) / L (0, −0.067, −0.081) | scale·0.92 |
   | colossal_greatsword | (π·0.16, 0, 0) | (0, 0.15, 0) | scale·0.90 |
   | colossal_gada | (π·0.16, 0, 0) | (0, −0.151, −0.083) | scale·0.90 |
   | rocket_hammer | (π·0.16, 0, 0) | (0, −0.05, 0) | scale·0.90 |
   | vajra_trishul | (π·0.32, 0, 0) | (0, −0.101, −0.159) | scale·0.92 |
   | tower_shield | (π·0.44, π/2, 0) | (0, 0.08, 0.1) | scale·0.92 |
   | urumi_whip | (π·0.34, 0, 0) | (0, −0.062, −0.112) | scale·0.92 |
   | grappling_chain | (π·0.34, 0, 0) | (0, 0.05, 0.06) | scale·0.92 |

   **Seat semantics (carry-axis enforcement path):** each frame the seat block
   blends the mesh toward the spec'd carry axis (`carry.axis`, aim/roll vectors);
   the seat position defines the **palm's grip point on the weapon** via
   `grip = −seatQ⁻¹·pos / (weaponScale·seat.scale)` — so `pos` is authored as
   `−S·seatQ·handle` with `handle` = the geometry's actual grip point (riser,
   pistol grip, shaft…). The seat `rot` remains the fallback (wgt=0) orientation
   and the pivot reference for the blend. `grip2` points are in the same
   weapon-local frame (barrel +X for the railgun, limbs ±Y for the bow).

6. Chakram extras in this path: `rotation.set(π·0.08, animTime·spinSpeed, 0)`,
   `chakramFinger.position.set(0, −0.22 + bob, 0)` (disc hovers just above the
   palm, centered on the spin axis), windup scale pulse.

**Critical gap this task closes:** all 12 weapons share the same few clips, so **arm
poses are identical across weapons** in the active path. The per-weapon
shRX/elRX tables that exist today (§1.4) only run when glTF is absent.

### 1.4 Procedural pose tables (fallback + pose authoring reference)

Entry: `updatePose` procedural branch (2581–3433). Conventions (joint groups,
identity rest rotations under `torsoPivot`):

- `shRX` / `shLX` (shoulder.rotation.x): **0 = arm hanging down; negative = arm swings
  FORWARD and up** (e.g. −0.82 ≈ 47° forward idle guard; −2.6 ≈ raised overhead /
  victory). Positive = arm swings backward.
- `shRZ` (shoulder.rotation.z): **negative = right arm abducts outward**; for the left
  arm (`shLZ`) **positive = outward** (idle: shRZ −0.14, shLZ +0.18).
- `elRX` / `elLX` (elbow.rotation.x): **negative = elbow flexes** (forearm swings
  forward/up relative to upper arm; −0.95 typical guard bend).
- Applied at 3391–3396: `shoulderR.rotation.x = shRX; .z = shRZ; elbowR.rotation.x =
  elRX;` (and L equivalents).

Sections:

- **Idle per weapon** (2605–2669): railgun, bow, tower_shield, heavy mace
  (gada/hammer over-shoulder), greatsword, trishul, chakram, dual-crouch, default.
- **walk/run** (2670–2683): shared arm swing `shRX = sin(p)·0.45 − 0.5`,
  `shLX = −sin(p)·0.45 − 0.5`.
- **jump/fall/dash/crouch/kick** (2684–2730): shared values.
- **Attack per weapon** (2731–3258): phase machinery (windup 0–0.3, active 0.3–0.7,
  recovery 0.7–1; eased `p`), then 12 bespoke blocks (greatsword overhead slam,
  twin 5-hit flurry, bagh pounce, chakram hurl, gada/hammer overhead slam, trishul
  lunge, urumi dervish, chain yank, railgun recoil, bow draw/release, shield bash)
  plus shared hip-yaw/root-lunge/variant shaping (3264–3316) and per-weapon weapon-mesh
  animation (`wSpinY / wBopY / wScale / wRotZ / wRotX`, applied 3320–3334).
- **special/block/hit/victory/defeat** (3335–3361): shared values.
- Non-attack weapon reset (3417–3425): rotation back to `(π/2, 0, 0)`.

### 1.5 2D renderer — `src/game/FighterRenderer.ts`

- Limb FK: `solveLimb(root, len1, len2, a1, a2)` (50–60) — **angle measured from
  straight DOWN; positive = limb rotates toward local +x (the facing direction)**;
  `a1 = 0` hangs, `π/2` horizontal-forward, `π` straight up.
- Pose variables (690–927): `fShoulder/fElbow` (front = weapon arm),
  `bShoulder/bElbow` (back = offhand), `weaponAngle`, per anim + per weapon + per
  attack variant. Existing per-weapon values (railgun/bow aim, shield guard,
  heavy-mace over-shoulder, dual flurry, trishul/chain thrust, heavy overheads) are
  the 2D reference set.
- Weapon draw: back arm at 1181–1189 (twin/bagh offhand weapon, else open palm);
  front arm at 1444–1448:
  `translate(fArm.end) → rotate(−(fShoulder+fElbow) + π + weaponAngle) →
  drawDetailedWeapon(...)`.
- `drawDetailedWeapon` (205+): origin = grip, blade extends toward canvas −y
  (i.e. “up” along the weapon), all 12 silhouettes.
- Aura already integrated: `drawAura2D` after the shadow block, before the float
  translate (skipped for reflections).

### 1.6 Showcase & preview

- `WeaponShowcaseCanvas.tsx`: 3D turntable of the weapon **alone** (mesh built via
  `buildWeaponMesh3D`, tilted `z = −0.48`, chakram `rot(−π·0.34, 0, −0.3)`), auto-fit
  camera from Box3; 2D fallback via `drawDetailedWeapon` with per-weapon angle/scale.
- `FighterPreviewCanvas.tsx`: full `FighterModel3D`; framing samples poses — idle →
  `[0]`, attack → `[0, 0.25, 0.55, 0.85, 1.0]` — expands a visible-mesh Box3 and fits
  the camera (176–228). Once poses raise weapons overhead / chakram floats high, the
  sampled box grows automatically; verify no clipping in Phase 3, adjust
  `fillFraction` only if needed.

---

## 2. Axis & rotation conventions — READ BEFORE WRITING ANY POSE CODE

### 2.1 Character frame (group-local, after `group.rotation.y = facing·π·0.4`)

- **+Y = up. +Z = character forward. Right hand side = −X. Left hand side = +X.**
  (Derived: `torsoFwd = (pShL − pShR) × (pNeck − pAbd)` in updateGltfPose → +Z, with
  `UpperArm.R` sitting on −X as noted at FighterModel3D.ts:2264.)

### 2.2 Procedural joint convention (authoring language for all pose tables)

| Variable | Axis | Sign meaning |
|---|---|---|
| `shX` (shoulder.R/L rotation.x) | world-X-ish | **negative = arm forward/up**; more negative = higher |
| `shZ` | world-Z-ish | right arm: **negative = out**; left arm: **positive = out** |
| `elX` (elbow rotation.x) | follows shoulder | **negative = flexion** (forearm forward/up) |

All per-weapon pose values in §4 use this convention (radians). This is the language
of the existing fallback tables — proven poses, directly reusable.

### 2.3 glTF bone rest-pose axes (computed from `quaternius_base.glb` node TRS)

Bones cannot be driven with the procedural angles directly — their local rest frames
are heavily rotated. Computed rest data (character at rest: arms hanging in a relaxed
A-pose, bone dirs ≈ down-and-out):

| Bone | bone dir (world, rest) | local +X world | +rot about local X moves tip… | +rot about local Z moves tip… |
|---|---|---|---|---|
| UpperArm.R | (−0.07, −0.16, −0.04) | (0.24, 0.16, −0.96) | (−0.16, +0.08, −0.03) → out+up | (−0.04, −0.03, **+0.17**) → **forward** |
| LowerArm.R | (0.01, −0.22, 0.09) | (−0.29, −0.38, −0.88) | (−0.23, +0.02, +0.07) → out | (+0.07, +0.09, **+0.21**) → **forward** |
| Wrist.R | ≈ identity local quat | (−0.33, −0.30, −0.89) | small | small (Y = twist/palm roll) |
| Middle1.R | (−0.01, −0.12, 0.04) | (−0.29, −0.28, −0.92) | (−0.12, …) → outward | (+0.04, +0.03, +0.11) |
| UpperArm.L | (+0.06, −0.16, −0.06) | (0.02, −0.36, 0.93) | (+0.17, +0.06, +0.02) → out+up | (0, +0.07, **−0.17**) → **forward** |
| LowerArm.L | (0.03, −0.23, 0) | (0, 0.01, 1) | (+0.23, +0.03, 0) → out | (0, 0, **−0.24**) → forward* |
| Middle1.L | (0.02, −0.12, 0) | (0, −0.04, 1) | (+0.12, …) → outward | (0, 0, −0.12) |

\* L-side forward = negative Z here because the local frames mirror.

Local rest quaternions (for reference / capture): UpperArm.R
`(−0.627, −0.308, −0.439, 0.565)`, LowerArm.R `(−0.206, −0.194, 0.324, 0.903)`,
UpperArm.L `(−0.675, 0.404, 0.388, 0.481)`, LowerArm.L `(−0.121, −0.03, −0.184, 0.975)`;
Wrist and finger bones are **≈ identity** local quats
(e.g. Middle1.R `(0.026, 0.019, −0.017, 0.999)`).

**Conclusions:**

1. **Finger/wrist curls can be written as near-absolute local Eulers** (rest ≈ identity).
   Hypothesis to verify in the Phase 2 step-0 probe: **curl = negative rotation about
   local X** for both hands’ Index/Middle/Ring/Pinky (moves tips inward toward the
   body-facing palm); thumb needs an X-curl plus a Z opposition term (tune visually).
2. **Arm bones need direction-based orientation** (§2.4), not naive Euler reuse —
   their rest frames are diagonal.
3. **Probe step is mandatory before authoring:** temporarily set
   `UpperArm.R.rotation.x/z = ±0.5` (via the override) in a dev build, screenshot,
   confirm the sign table above against the live model, then delete the probe.

### 2.4 Bone override mechanism (design — to implement in `updateGltfPose`)

Goal: absolute per-weapon arm poses (from §4 tables) while the clip keeps driving
torso/legs/head, and armor + weapon mounts keep following automatically.

```
mixer.update(0)
  → gltfRoot.updateMatrixWorld(true)                 // pass 1: clip pose propagates
  → ARM/FINGER OVERRIDE (new):
      for each of UpperArm.R/L, LowerArm.R/L:
        desiredDir = FK(torsoFrame, poseTable)        // §2.2 angles → world-ish dir
        desiredQ   = lookRotation(desiredDir, fwdHint)  // fwdHint = torsoFwd
        bone.quaternion = parentWorldQ⁻¹ ⊗ desiredQ   // parent world Q from pass 1
      for each finger/wrist bone:
        bone.quaternion = restLocalQ ⊗ euler(curlTable) // absolute (rest ≈ identity)
  → group.updateMatrixWorld(true)                     // pass 2 (existing line 3513)
  → boneLocalPos / placeBasis / mounts / seat block   // unchanged; follows overridden bones
```

- **Do not touch bone local positions** — rotating `UpperArm` carries `LowerArm`,
  `Wrist`, hand and fingers with it (same as the procedural joint groups).
- `placeBasis`-style decompose writes position+quaternion only → the `muscleThick`
  bone scales (set at attach, 2226–2243) survive.
- **Finger rest capture** at `attachGltfBase` (before any `mixer.update`): clone
  `bone.quaternion` for all 15×2 finger bones + wrist bones into
  `fingerRestQ: Map<string, Quaternion>`.
- **Blending:** per-state override weight `w` (idle/attack/block = 1.0,
  run/walk = 1.0 with carry+swing pose, jump/fall/hit/defeat = 0 → clip arms, others
  default 1.0 for weapon-carry states). Smooth `w` toward target (~0.15 s lerp) to
  avoid pops when switching anims.
- **Second hand on weapon (two-handed grips):** analytic 2-bone IK
  (`solveArmIK(shoulderPos, targetPos, upperLen, foreLen, fwdHint) → {upperDir,
  foreDir}` — law of cosines, elbow sign chosen to bend “outward/natural”) where
  `targetPos` = weapon-local **grip2** point transformed by `weaponMainMesh.matrixWorld`
  (greatsword upper grip, bow string nock, trishul/gada/hammer/hammer shaft, railgun
  foregrip). Primary hand stays FK-driven (hand drives weapon); secondary hand is
  IK-driven (weapon drives hand). Bone lengths read from the live skeleton
  (`pUpArm↔pLoArm`, `pLoArm↔pWrist`).
- Extra `updateMatrixWorld` pass cost is acceptable (one model, ~10 bones); optimize
  only if profiling demands it.

### 2.5 Mounts to add

- `forearmMountR` / `forearmMountL`: groups placed each frame via
  `placeDownLimb(elbow, midForearmPoint, handPoint, torsoFwd)` — used by
  **tower_shield (left)** and **grappling_chain (right)**.
- Existing `weaponMountR/L` unchanged (wrist/palm).
- Per-weapon mount routing replaces the hard-coded “everything on R” attach (1821)
  and the twin/bagh special case (1823–1828): driven by the `mount` field of each
  weapon’s grip spec (§4).

---

## 3. Posable hands (finger grips)

Available bones per hand (verified from GLB node list): `Index1–4, Middle1–4, Ring1–4,
Pinky1–4, Thumb1–3, Wrist` (+ LowerArm/UpperArm/Shoulder).

Grip vocabulary (curled in radians about the curl axis, per-finger overrides allowed):

| Grip id | Fingers | Used by |
|---|---|---|
| `fist` | all four fingers curl ≈ 1.35, thumb wrap ≈ 0.9 | greatsword, gada, hammer, urumi, twin daggers, bagh (tight 1.6), shield strap |
| `fist_tight` | curl ≈ 1.6 | bagh_nakh, grappling strap |
| `index_point` | index ≈ 0.15 (near straight), middle/ring/pinky ≈ 1.4, thumb ≈ 0.8 | sudarshana_chakram (right hand, palm up) |
| `palm_flat` | all curl ≈ 0.15–0.3, fingers together | railgun foregrip (left), shield inner face |
| `draw_pinch` | thumb+index pinch ≈ 0.5/0.4, others curled 1.2 | gandiva bowstring (right, during windup/active) |
| `trigger` | index ≈ 0.45 (hovering), others fist | cyber_railgun (right) |
| `guide_open` | relaxed curl ≈ 0.5 | trishul/gada/hammer secondary (left) shaft guide |

Grips are **state-modulated** where noted (e.g. bow right hand: `draw_pinch` during
windup/active, `fist`-lite during idle/recovery; chakram right hand keeps
`index_point` whenever the disc is on the finger).

---

## 4. Per-weapon grip & pose tables

Notation for ArmPose (§2.2 radians):
`{ shX, shZ?, elX, shLX?, shLZ?, elLX? }` — right arm always present; left arm
optional (defaults to guard `shLX −1.30, elLX −1.55` when omitted).
`seat`/`rot` are the weapon-mesh transform relative to its mount (replaces the
3692–3754 block); during carry the seat block enforces `carry.axis` and treats
`seat.pos` as the palm's grip point (§1.3). `grip2` = secondary-hand target in
weapon-local coords (IK).
Poses below transcribe the proven fallback tables (§1.4) as **baselines**; Phase 2
tunes them visually per weapon.

Implementation order (mandated): **1) sudarshana_chakram → 2) bagh_nakh →
3) colossal_greatsword → 4) gandiva_bow → 5) vajra_trishul → 6) colossal_gada →
7) rocket_hammer → 8) cyber_railgun → 9) tower_shield → 10) twin_daggers →
11) urumi_whip → 12) grappling_chain** — `npm run build` after each.

---

### 4.1 Sudarshana Chakram — mount: right **fingertip**

- **Seat:** `pos (−0.04, 0.14, 0.06)`, `rot (π·0.08, animTime·spinSpeed, 0)`;
  spin: windup 44 rad/s, idle/run 16, else 6; windup scale ×(1+0.4·wind);
  `chakramFinger.position.y = 0.28 + bob` (windup bob ±0.1 @7 Hz, else ±0.05 @4 Hz).
- **Grip (right):** `index_point`, wrist rolled palm-up (wrist Y roll ≈ +1.2, probe
  sign); left: `fist` guard.
- **Poses** (baseline from 2647–2652 / 2933–2962):
  - idle: `shX −1.15+b·0.06, elX −0.65` (R raised, forearm up, disc over fingertip);
    `shLX −1.32, elLX −1.60`; torsoY 0.34.
  - run: idle carry + swing modulation (`shX −1.15 + sin(p)·0.25`, `elX −0.70`).
  - windup: `shX −1.15 − 1.0·p, elX −0.65 − 0.4·p`, torso −0.22·p, head −0.1·p.
  - active: `shX −1.8 + 1.8·p` (hurl forward), `elX −0.65`, torso +0.38·p
    (detach/flight handled by existing BattleRenderer projectile logic).
  - recovery: ease back to fingertip rest (`shX −1.15·r`, spin 8·r, scale 1+0.3·r).
- See §5 for the applied root-cause/fix record.

### 4.2 Bagh Nakh — mount: **both fists**

- **Seat (R and L):** `pos (0, −0.005, −0.084)` (palm on the crossbar at
  weapon y ≈ 0.08), `rot (π·0.48, π/2, 0)`, scale ×0.92.
  Verify claw direction in probe (claws must protrude forward over the knuckles;
  current geometry has `rotation.y = π/2` with claws built along +Y — re-seat or
  re-rotate if they read sideways).
- **Grip:** `fist_tight` both hands (claws = weapon geometry, not fingers).
- **Poses** (2653–2664 / 2879–2928):
  - idle: low crouch — `pelvisY −0.14, torsoX 0.28, hipRX −0.68, kneeRX 0.96,
    hipLX 0.44`; `shX −0.82+b·0.05, elX −0.78`; `shLX −1.18−b·0.05, elLX −1.24`.
  - run: crouched run (keep crouch drop, shared arm swing).
  - windup: coiled crouch (`pelvisY legLen·1.32 − 0.14·p`, knees +0.25·p,
    `shX −0.8 − 0.6·p, elX −0.4 − 0.2·p`, L mirrored wider).
  - active: 5-hit pounce flurry — transcribe hitPhase blocks 2897–2915
    (downward rakes → corkscrew `torsoY = swing·2π` → overhead slam), `wSpinY = swing·4`.
  - recovery: land in hunter crouch (2917–2928).

### 4.3 Colossal Greatsword — mount: **both hands** (R primary, L on grip2)

- **Seat (R):** `pos (0, 0.15, 0)`, `rot (π·0.16, 0, 0)`, scale ×0.90 → palm at
  weapon y −0.15 (pommel). **grip2 (L):** `(0, 0.24, 0)` (upper grip below guard) —
  IK target; L arm reaches it in all two-handed states.
- **Grip:** R `fist`, L `fist` (both hands on wrapped grip).
- **Poses** (2634–2640 / 2776–2812):
  - idle: heroic diagonal guard — `torsoY 0.36; shX −0.62+b·0.05, elX −1.25`;
    L on grip2 via IK (baseline L guard `shLX −1.28, elLX −1.56` → replaced by IK).
  - run: two-handed carry (`shX −0.9 + sin(p)·0.3, elX −1.1`) + grip2 IK.
  - windup: overhead behind neck — `torsoX −0.44·p, headX +0.30·p, knees bend,
    shX −0.55 − 2.6·p, elX −0.20 − 0.4·p`, L follows grip2 (IK),
    `wRotZ −1.4·p, wBopY +0.15·p`.
  - active: vertical slam — `torsoX +0.62·p, shX −2.95 + 3.25·p, elX −0.20`,
    `wRotZ −1.4 + 2.35·p, wBopY −0.16·easeOut`, knees deepen.
  - recovery: heave back to guard (`r = 1−p`, `shX −1.35·r`, `wRotZ −1.4·r`).

### 4.4 Gandiva Energy Bow — mount: **left hand** (bow), right hand draws

- **Move main mesh to `weaponMountL`.** **Seat:** palm on the bow riser
  (geometry grip ≈ weapon-local (−0.04, 0.30, 0)) → `pos (0.042, 0, 0.315)`,
  `rot (−π/2, 0, 0)` (fallback/pivot only — carry enforcement makes limbs
  vertical, arrow forward via `roll [1,0,0] rollTo 'fwd'`), scale ×0.92.
- **grip2 (R hand):** string nock point ≈ weapon-local `(−0.27, 0.30, 0)` → IK during
  windup/active (draw to cheek); R free/guard during idle-recovery.
- **Grips:** L `fist` (on grip); R `draw_pinch` while drawing, relaxed otherwise.
- **Poses** (2614–2619 / 3192–3215): idle `torsoY 0.48; shLX −1.42+b·0.03, elLX −0.38`
  (bow arm extended vertical); `shRX −1.18, elRX −1.52` (nocked). Attack: draw ramp
  `draw = p<0.42 ? p/0.42 : …`, windup pulls R to cheek (`shRX −1.12 − draw·0.4,
  elRX −1.65 − draw·0.45`), active release snap (`shRX −1.52 + draw·0.6,
  elRX −2.1 + draw·0.8`), recovery back. Run: bow carried at side, nocked hand at hip.

### 4.5 Vajra Trishul — mount: **right** (left guides shaft)

- **Seat:** palm on the pole at shaft y ≈ +0.16 → `pos (0, −0.101, −0.159)`
  (was `(0, −0.35, 0)`, which left the palm 0.25 off the shaft), `rot (π·0.32, 0, 0)`,
  scale ×0.92. **grip2 (L):** shaft y ≈ +0.95 → `(0, 0.95, 0)`; L uses `guide_open`
  and only IK-attaches during windup/active (guard idle).
- **Grip:** R `fist`.
- **Poses** (2641–2646 / 3042–3073): idle `torsoY 0.4; shX −0.92+b·0.05, elX −1.12`,
  L guard. Windup: coil — `torsoX −0.18·p, hipRX −0.78+0.35·p, knees coil,
  shX −0.92 − 0.7·p, elX −1.12 − 0.2·p`, L to grip2. Active: deep lunge thrust —
  `torsoX +0.5·p, shX −1.3 + 2.4·p, elX −1.12 + 1.0·p`, L on grip2. Recovery: draw
  back (`r` ease).

### 4.6 Colossal Gada — mount: **right** (left joins for slam)

- **Seat:** palm on the shaft at y ≈ +0.15 → `pos (0, −0.151, −0.083)`
  (was `(0, −0.2, 0)`, z left the palm 0.08 off the round shaft),
  `rot (π·0.16, 0, 0)`, scale ×0.90. **grip2 (L):** shaft y ≈ +0.85.
- **Grip:** R `fist`, L `guide_open` / `fist` when on shaft.
- **Poses** (2627–2633 / 2967–2999): idle over-shoulder — `torsoY 0.36;
  shX −2.22+b·0.04, elX −1.72` (mace head resting over shoulder), L guard
  (`shLX −1.28, elLX −1.58`). Windup: raise overhead — `shX −2.2 − 0.6·p,
  elX −1.7 − 0.2·p`, L rises to grip2, `wRotZ +2.2·p, wBopY +0.45·p` (hop).
  Active: slam down — `shX −2.45 + 2.2·p`, `wRotZ 2.2 − 3.9·p`,
  `wBopY max(−0.18, 0.45 − 0.62·p)` (floor kiss, no burial). Recovery: lever back
  to shoulder (`r` ease, `wRotZ 2.2·r`).

### 4.7 Rocket Hammer — mount: **right** (two-handed haft)

- **Seat:** palm at haft y ≈ +0.05 → `pos (0, −0.05, 0)` (was `(0, 0.22, 0)`),
  `rot (π·0.16, 0, 0)`, scale ×0.90. **grip2 (L):** haft y ≈ +0.55.
- **Grip:** R `fist`, L `fist` on haft.
- **Poses** (same family as gada; 3004–3037): idle over-shoulder
  (`shX −2.22, elX −1.72`); windup thrusters-back (`torsoX −0.28·p,
  shX −2.2 − 0.5·p, wRotZ +1.6·p`); active front-flip smash (`torsoY = p·1.5π,
  shX −2.4 + 2.6·p, wRotZ 1.6 − 3.8·p, wBopY +0.7·p`, legs tuck); recovery settle.

### 4.8 Cyber Railgun — mount: **both hands** (R pistol grip, L foregrip)

- **Seat (R):** `rot (0, −π/2, −π/2)`, `pos (0, 0.052, −0.157)` (palm on the
  pistol grip at weapon-local ≈ (0.05, −0.15, 0); barrel/aim is +X, enforced
  via `aim [1,0,0] roll [0,1,0] rollTo 'up'`), scale ×0.92.
  **grip2 (L):** foregrip at weapon-local `(0.25, −0.15, 0)` (down-barrel along
  +X — the old `(0, −0.1, −0.6)` was authored in the pre-enforcement frame and
  landed 0.53 from the shoulder, unreachable), IK always attached (support hand).
  Carry `f` reduced 0.4 → 0.25 (idle and run) so the gun stays close enough
  for the left hand to reach the foregrip.
- **Grips:** R `trigger`, L `palm_flat`.
- **Poses** (2608–2613 / 3157–3187): idle bladed aim — `torsoY 0.44;
  shX −1.42+b·0.03, elX −0.30`; L supports (`shLX −1.18, elLX −0.78` + grip2 IK).
  Windup: braced wide stance (`knees +0.15·p, shX −1.48 − 0.1·p`). Active: recoil
  `recoil = sin(...)·0.34` pushes arms/torso back (3169–3176). Recovery: re-aim.

### 4.9 Tower Shield — mount: **left forearm** (new `forearmMountL`)

- **Seat:** shield strapped to left forearm — plate plane perpendicular to forward,
  boss (+z) facing forward; position shield center at forearm mid
  (`pos` along forearm ≈ 0), `rot` such that plate normal = mount −Y (forward when
  arm guards), scale ×0.92. Right hand free (guard / bash follow-through).
- **Grip:** L `fist` (gripping inner strap bar); R `fist` guard.
- **Poses** (2620–2626 / 3220–3257 — ported from R-arm to L-arm): idle fortress guard
  — `torsoY 0.32; shLX −1.25, elLX −1.55` (shield across body), R guard
  (`shX −1.32+b·0.04, shZ −0.32, elX −1.42`). Windup: tuck behind shield
  (`torsoX 0.48, headX +0.1·p, shLX −1.05 → thrust prep`). Active: shield-ram bash —
  `torsoX 0.48 + 0.35·p`, L arm thrusts (`shLX −1.05 + …`), R follows. Recovery:
  return to guard (`r` ease).
- 2D: front arm keeps holding the shield (silhouette has no L/R); align `weaponAngle`
  with the new plate orientation.

### 4.10 Twin Daggers — mount: **both** (R primary + L off-hand mesh)

- **Seat:** R `rot (π·0.34, 0, 0)` with `pos (0, −0.05, −0.092)`, L
  `rot (π·0.28, 0, 0)` with `pos (0, −0.067, −0.081)` — palm on the lathe grip
  (weapon y ≈ 0.10, on-plane); was `(0, 0.12, 0)`, which floated the blade
  0.10 in front of the fist, scale ×0.92.
- **Grip:** `fist` both (reverse-grip flourish allowed mid-flurry via wrist roll).
- **Poses** (2653–2664 idle dual-crouch / 2817–2874 attack): idle crouch
  (`pelvisY −0.14, torsoX 0.28 …, shX −0.82, elX −0.78; shLX −1.18, elLX −1.24`);
  attack = 5-hit alternating flurry (hitPhase blocks 2832–2860) with `wSpinY = flurry·3`;
  recovery acrobatic back-step (2863–2874).

### 4.11 Urumi Whip-Sword — mount: **right**

- **Seat:** `pos (0, −0.062, −0.112)` (palm on the hilt center at weapon
  y ≈ 0.10, on-plane; was `(0, 0.10, 0)`, z off by 0.07), `rot (π·0.34, 0, 0)`,
  scale ×1.28 (heavy list).
- **Grip:** `fist` (L guard `fist`).
- **Poses** (default idle 2665–2669 / 3078–3113): idle default guard
  (`shX −0.82+b·0.06, elX −0.95; shLX −1.32, elLX −1.62`). Windup wrist-snap
  (`shX −1.55 − 0.4·p, elX −0.12 − 0.2·p, wSpinY +8·p`). Active: 360° dervish
  (`torsoY = spin = p·4π, shX −1.55, elX −0.12, wSpinY = spin·2`, light knees).
  Recovery: unwind (`r` ease).

### 4.12 Grappling Chain — mount: **right forearm** (new `forearmMountR`)

- **Seat:** gauntlet wraps the forearm — weapon origin at forearm, chain/hook
  pointing out past the hand: `rot` aligning weapon +Y (chain dir) with mount −Y
  (hand/finger direction) i.e. baseline `rot (π·0.34, 0, 0)` re-checked on the
  forearm mount, `pos` at forearm mid; scale ×1.14.
- **Grip:** R `fist_tight` (on strap); L guard.
- **Poses** (3117–3152): idle default guard; windup spin hook in vertical loop
  (`torsoX 0.38, shX −1.58 + 0.4·p, elX −0.12, wSpinY +10·p`); active cast-then-yank
  (yank at p ≥ 0.55: `torsoX −0.32` lean-back, `shX −0.45, elX −1.85` brace,
  `wBopY −0.18`); recovery (`r` ease).

---

## 5. Sudarshana Chakram — root cause & fix record (Phase 0, already applied)

**Root cause:** the disc was built in the XY plane (torus normal = local +Z) and the
mount/generic rotation made the Y-axis spin tumble the disc end-over-end instead of
spinning it flat like a coin on a fingertip; the fingertip anchor also sat inside the
palm rather than above an extended index finger.

**Fixes applied (already in tree, typecheck + build passed):**

1. `buildWeaponMesh3D` case `sudarshana_chakram` (FighterModel3D.ts:480–520):
   `fingerGroup.rotation.x = −π/2` → disc pre-rotated flat (normal +Y), so the
   subsequent Y-spin rotates it in-plane. Blades/hub/rim are children of `fingerGroup`
   → all spin together.
2. Idle spin: `rotation.set(π·0.08, animTime·spinSpeed, 0)` — slight 0.08 rad tip
   (≈4.6° wobble) so the flat disc still reads 3D; spin speeds 44/16/6 (windup/idle/
   other) in both paths (3398–3416 procedural, 3693–3705 glTF).
3. WeaponShowcase: chakram tilt `rot(−π·0.34, 0, −0.3)` for camera readability.
4. BattleRenderer3D chakram projectile: 3 radial spoke boxes so spin is visible in
   flight.
5. Fingertip mount: `fingerGroup.position (0.13, 0.52, 0.03)`, bob ±0.05 (idle) /
   ±0.1 windup; weapon seat `(−0.04, 0.14, 0.06)`.
6. (Phase 2 will add) extended index finger on the glTF hand (`index_point` grip,
   §3) + raised-arm pose (§4.1) + 2 pulsing ellipse ripples (weapon-local FX) +
   detach/return states already driven by `attackPhase` (throw scale 1.3→1.0 in
   flight, catch flash on recovery).

---

## 6. Phase 2 implementation plan

0. **Probe build (throwaway):** verify §2.3 sign hypotheses on the live glTF
   (±0.5 rotations on UpperArm.R / Middle1.R / Wrist.R), screenshot, confirm, remove
   probe. Also confirm palm-facing for finger curl sign.
1. **Create `src/game3d/WeaponGrips.ts`** (pure data + math, no React):
   - `WEAPON_GRIPS: Record<WeaponId, WeaponGripSpec>` with fields:
     `mount: 'right'|'left'|'both'|'forearmR'|'forearmL'|'fingertipR'`,
     `seat: { pos: [x,y,z]; rot: [x,y,z]; scale?: number }`,
     `offhandSeat?`, `grip2?: { local: [x,y,z]; hand: 'L'|'R'; attach: 'always'|'windup_active' }`,
     `grips: { right?: GripId; left?: GripId }`,
     `poses: { idle: ArmPose; run: ArmPose; attack: { windup: ArmPose; active: ArmPose; recovery: ArmPose } }`,
     `weaponAnim?: { spin?: …; bop?: …; scale?: … }` (chakram/urumi/etc.),
     `seatNotes?: string`.
   - Helpers: `resolveWeaponPose(weapon, anim, attackPhase, progress, t)`,
     `gripCurls(gripId, side, mod)`, `solveArmIK(...)`, `lookRotation(dir, fwd)`.
2. **Wire FighterModel3D:**
   - capture finger/wrist rest quats in `attachGltfBase`;
   - add arm/finger bone override pass in `updateGltfPose` (§2.4) with smoothed weights;
   - replace seat block 3692–3754 with `WEAPON_GRIPS[wpn].seat` data;
   - mount routing (incl. forearm mounts + bow→left + off-hand meshes for
     `mount: 'both'`);
   - grip2 IK pass for secondary hands;
   - keep the procedural fallback path compiling (drive it from the same table where
     cheap, else leave existing values).
3. **Implement the 12 weapons in the mandated order** (§4 header) — one weapon per
   step: data entry + pose wiring + grip + IK as needed → `npm run build` → visual
   check → next. Early weapons establish the pattern (chakram = fingertip/pose/spin;
   bagh = both-fists; greatsword = two-handed IK — the three hardest mounts).
4. **Update WeaponShowcaseCanvas:** base orientation from each weapon’s seat `rot`
   (blade-up / grip-down reading, chakram flat-to-camera) instead of the uniform
   `z = −0.48`; keep turntable + auto-fit. 2D fallback angle aligned with the new
   idle hold.
5. **Update 2D FighterRenderer:** port mount changes (bow draw already L/R-correct;
   shield/chain forearm reads), align `weaponAngle`/hold values with §4 per weapon;
   keep `drawDetailedWeapon` geometry untouched.
6. **Preview camera:** verify Box3 sampling covers new overhead/chakram poses
   (it samples live poses, so it should); only adjust `fillFraction`/lookY if
   clipping appears.
7. After all 12: full `npm run build`, grep for leftover TODO/probe code.

**Per-weapon checkpoint checklist:** build passes · idle seat looks gripped (no
floating/inside-out) · windup/active/recovery read clearly · both facings mirror
correctly · L-hand IK lands on grip2 · 2D still renders · no gameplay file touched.

---

## 7. Phase 3 verification plan

- **Automated:** `npm run build`; `git diff --stat src/data/weapons.ts
  src/utils/buildEncoder.ts` → empty; `git status` shows only intended files;
  grep for probe leftovers.
- **Screenshot grid (user-side — agent has no screenshot capability):**
  12 weapons × 2 body types (standard agile role + `colossus_tanker` bulk) ×
  4 poses (idle / run / windup / active) × both facings — via Forge preview +
  Battle. Chakram grid includes fingertip close-up (flat disc, extended index).
- **Behavioral:** attack timing feel unchanged (same windup/active/recovery seconds —
  pose code only reads `attackProgress`); share links load (AURA_LIST untouched);
  ink outlines still skip aura FX; aura quality low/high both render.
- **Fallback:** force-disable glTF (temporarily block attach) → procedural path still
  builds and poses (tables intact).

---

## 8. Non-goals

- No new animations/clips authored; no glTF re-export; no gameplay, balance, or
  encoding changes; no new dependencies; no screenshots produced by the agent
  (reported as skipped / user-verified).
