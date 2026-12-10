# CLASHFORGE: ASTRA & CYBER

### FORGE YOUR WARRIOR. BREAK THE ARENA. BECOME LEGEND.

A zero-cost, 100% client-side **3D WebGL & HTML5 Canvas cyber-mythic 1v1 fighting game** built with **React**, **TypeScript**, **Vite**, **Three.js** (`^0.187.0`), **Web Audio API**, and **`localStorage`**.

No external asset servers, accounts, databases, or API keys are required — every 3D warrior model, weapon mesh, PBR surface texture, visual effect, and sound effect is generated procedurally right in your browser.

---

## Key Highlights

- **Real-Time 3D WebGL Arena & Selective Bloom Pipeline**
  - Procedural `RoomEnvironment` IBL reflections, `ACESFilmicToneMapping`, `PCFSoftShadowMap` 3-point studio/stage lighting, and post-processing `EffectComposer` + `UnrealBloomPass` + `OutputPass` so visors, glowing armor veins, weapon cores, lightning bolts, and Awakened chakra halos shine without washing out armor detail.
  - Dynamic floor contact shadows, 3D weapon slash crescent ribbons, expanding shockwave rings, dash streaks, live grappling-chain tethers, and automatic fallback to a full 2D Canvas renderer if WebGL is unavailable.
- **Sculpted Multi-Part 3D Fighters & Cloth Physics**
  - Lofted non-spherical anatomical proportions (`buildLoftedAnatomy`), beveled extruded armor plates (`ExtrudeGeometry`), turned metal hardware (`LatheGeometry`), and `MeshPhysicalMaterial` surfaces distinguishing brushed steel weapons, anodized clearcoated armor, matte woven fabric (`sheen`), and glowing emissive armor veins.
  - Multi-segment articulated cloth capes and scarves reacting dynamically to fighter movement, dashes, and jumps.
- **The Forge (Zero-Restriction Character Builder)**
  - Interactive 360° draggable 3D preview pedestal with auto-fit framing, weapon/role carousels, live pose testing (`IDLE`, `RUN`, `ATTACK`, `KICK`, `SPECIAL`, `BLOCK`, `VICTORY`, `AWAKEN`), Power Rating readout, custom color schemes, auras, capes, 10-point stat allocator (`Vitality`, `Agility`, `Power`), and a chaotic build randomizer.
  - Mix and match any **Role**, **Weapon**, **Element**, and **3 Astral Specials** freely.
- **Custom Delta-Time Combat Engine**
  - Wind-up / active / recovery frame phases, directional combos (`→+J`, `W+J`, `S+J`, 3-hit chains), directional kicks (`K`), unblockable Guard Breaks (`J + K`), **Auto-Guard** when neutral/moving backward, hit-stop freeze frames, destructible stage props, reachable multi-tier platforms, jump pads, **AWAKEN** transformations at 100% meter, and 45-second **Sudden Death** hazards.
- **Procedural Studio Audio**
  - Web Audio synthesizer routed through a `DynamicsCompressorNode` and stereo `ConvolverNode` hall reverb for layered blade whooshes, sub-bass martial hits, parry rings, elemental surges, and Awaken gongs.
- **Zero-Backend Sharing & Daily Content**
  - **Challenge a Friend (`?c=v1...`)**: Encodes your entire build into a shareable URL parameter.
  - **Fighter Identity Cards**: Client-side Canvas export generating a downloadable PNG fighter card.
  - **Daily Rift**: Deterministic boss anomaly seeded from the UTC calendar date with personal best tracking in `localStorage`.

---

## Roster: 8 Distinct Roles

Every role features a unique passive combat trait and a dedicated sculpted 3D silhouette/armor set:

| Role | Passive Ability | 3D Silhouette & Armor Features |
| :--- | :--- | :--- |
| **Heavy Knight** | *Parry God* — Timed blocks (`<= 0.25s`) reflect 45% damage and shock attackers | Horned cyber-medieval visored helm, glowing dorsal energy crest, 3-tier segmented lamellar chest plates, thigh tassets |
| **Colossus Tanker** | *Unstoppable* — Gains super armor during active weapon swings | Wide octagonal chest chassis, multi-ring glowing **Arc Reactor**, 2-tier overlapping heavy pauldrons, hydraulic arm & calf pistons |
| **Dual Swordist** | *Shadow Clone* — Every 4th consecutive hit triggers an afterimage strike (+45% dmg) | Cyber-ninja forehead crest, crossed dual katana back scabbards, agile build |
| **Arcane Weaver** | *Mana Overdrive* — Specials recharge 25% faster while airborne | Levitating posture, pointed hood cowl, crown halo, **4 orbiting glowing 3D mantra runes** |
| **Mecha Gunner** | *Hover Jets* — Hold jump in mid-air for thruster glide | Cyber-visor helm with comms antenna, chest telemetry bar, **twin jetpack thrusters with flickering flame cones** |
| **Maharathi Warrior** | *Kavacha Shield* — Dashing cuts incoming projectile damage by 55% | Tiered golden Indian royal **Mukut crown**, layered **Kavacha** chestplate with Surya jewel, rotating golden Chakra halo |
| **Asura Titan** | *Vajra Body* — Below 35% HP, gains +28% damage & +30% knockback | Dark-metallic swept demon horns, fanged third-eye Asura mask, glowing war veins, **4 extra articulated spectral arms during AWAKEN** |
| **Kalari Assassin** | *Phantom Step* — Extra mid-air jump and air dash charge | Stealth hood cowl, glowing shin wraps, agile crouched prowler stance, **multi-segment flowing crimson ninja scarf** |

---

## Arsenal: 12 Weapons with Unique Mechanics

Clicking **ATTACK** in the Forge preview immediately demonstrates the equipped weapon's unique idle stance, swing cadence, and combat animation:

| Weapon | Category | Unique Combat Behavior |
| :--- | :--- | :--- |
| **Colossal Greatsword** | Cyber | Heavy two-handed overhead slam with slow wind-up, wide crescent trail, `0.1s` hitstop freeze, and ground dust burst |
| **Twin Daggers** | Cyber | Low agile stance; unleashes a fast **5-hit forward dashing flurry** with rapid crossed X-slash trails |
| **Bagh Nakh** | Indian | Low tiger-claw stance; tears through foes with a **5-hit leaping claw flurry** and X-slash arcs |
| **Sudarshana Chakram** | Indian | Continuously spins in hand; throws a homing disc across the arena that **multi-hits** and **curves back to your hand** |
| **Colossal Gada** | Indian | Rests mace over shoulder; leaps slightly forward and smashes the floor to launch a **traveling seismic shockwave** |
| **Rocket Hammer** | Cyber | Shoulder-rested jet hammer; leaps and smashes the ground, spawning a **floor shockwave that launches opponents skyward** |
| **Vajra Trishul** | Indian | Long-range forward lunging trident thrust firing a **piercing lightning hitbox** with chain-lightning sparks on hit |
| **Urumi Whip-Sword** | Indian | Spins the flexible whip-blade in a **wide 360° tornado circle**, striking opponents both in front and behind |
| **Grappling Chain** | Cyber | Fires a live-tethered chain hook across the screen; **stuns on hit and yanks enemies straight to you** |
| **Cyber Railgun** | Cyber | Precision two-handed aim; charges and fires an **instant screen-wide piercing laser beam** with backward recoil |
| **Gandiva Energy Bow** | Indian | Ranged bowstring draw stance firing rapid piercing energy arrows (or a **3-arrow spread** when charged / airborne / Awakened) |
| **Tower Shield** | Cyber | Holds shield forward **passively blocking frontal projectiles**; attacking performs a heavy bash with **wall-slam shockwaves** |

---

## Astral Specials & Elements

### 10 Special Moves (Equip Any 3)
- **Flash Step** *(Mobility)* — Quantum-warp behind foes with a sharp plasma slash
- **Meteor Drop / Hanuman Leap** *(Burst)* — Skyward leap crashing down in a seismic shockwave
- **Gravity Well / Chakra Domain** *(Control)* — Pulling mandala vortex that slows & ticks damage
- **Blade Tornado** *(Burst)* — Airborne spinning multi-hit razor vortex
- **Laser Barrage** *(Projectile)* — 5-bolt angled energy fan volley
- **Brahmastra Beam** *(Burst)* — Massive full-arena piercing cosmic beam
- **Nagastra Serpent** *(Projectile)* — Autonomous homing energy serpent
- **Maya Illusion Clone** *(Control)* — Explosive holographic decoy paired with backward dodge
- **Berserk Roar / Tandava Rage** *(Buff)* — Shockwave roar boosting speed & power for 5 seconds
- **Counter Shield** *(Defense)* — Lotus barrier stance blasting attackers back when struck

### 5 Elements
- **Agni / Hellfire**: 3s burn DoT + ember explosions
- **Indra / Lightning**: Arcing thunderbolts with micro-interrupt lockout protection
- **Vayu / Wind**: +24% knockback force and faster dashes/projectiles
- **Cryo / Frost**: 2.5s chill slowing enemy speed & attack tempo by 25%
- **Kala / Void**: +12% vulnerability mark + 12% damage siphon lifesteal

---

## Arenas & Sudden Death

1. **Cyber Neon Rooftop (Sector-9 Skybridge)** — Beveled hover-catwalks at reachable heights (`y = 468` & `y = 368`), twin corner jump boosters, destructible cyber crates/pylons, flying hover traffic, holographic mandala rings, and **Closing Laser Barriers** at 45s.
2. **Neon Mythic Temple (Astral Mandapa)** — Carved temple platforms, central lotus jump pad, destructible temple pillars/agni braziers, rotating golden Surya astrolabe rings, floating runic monoliths, and **Ring of Agni** barriers at 45s.

---

## Controls (Compact 2-Hand Fighting Layout)

| Input | Action |
| :--- | :--- |
| **`A` / `D`** or **`←` / `→`** | Move left/right (standing idle or walking away auto-guards high/mid blows) |
| **`W`** or **`↑`** | Jump / double jump (combine with `J`/`K`/`L` for anti-air moves) |
| **`S`** or **`↓`** | Crouch / Low Guard (blocks low sweeps; combine with `J`/`K`/`L` for low variations) |
| **`Shift`** or **Double-tap `A`/`D`** | High-speed Dash / Air Dash |
| **`J`** | Weapon Attack (tap `3×` for combo chain; `+→` Lunge, `+W` Anti-Air, `+S` Low Sweep) |
| **`K`** | Martial Kick (`K` Snap Kick, `+→` Push Kick, `+W` High Kick, `+S` Ankle Sweep) |
| **`J + K`** | Unblockable Heavy Guard Break |
| **`L`** | Special 1 (`→`/`W` + `L` for Special 2, `S + L` for Special 3) |
| **`Space`** | **AWAKEN** transformation (at 100% meter) |
| **`Esc`** or **`P`** | Pause / Resume match |
| **Campaign** | 6‑encounter ladder with locally persisted progress, boss phases (PHASE 2! with VAJRA SLAM signature), dual‑pattern CHAKRA ZONE announcements, victory screen (`YOU BROKE THE ASCENT`), defeat (`Retry Stage`), and a versioned save (`clashforge_campaign_v1`). Control hints use actual mapped keys (J/K/L/Space). Progress auto‑clears via Settings → Clear All. | Verified end‑to‑end via puppeteer |

Responsive multi-touch on-screen buttons are also included automatically on touch devices (configurable under **Settings**).

**Character Art Upgrade (v2):** All 8 fighter roles have been converted from disjoint rigid meshes to a single continuous SkinnedMesh with 10 mirrored bones sharing the existing joint hierarchy. Dual‑weight blend zones at elbows/knees/waist/shoulders provide smooth joint deformation during attacks, hit‑stop, and dash. All 14 animation phases, hit‑stop, dash, awaken VFX remain identical. New module `src/game3d/SkinnedBody.ts`; `FighterModel3D.updatePose` now copies joint→bone transforms each frame. Build‑verified (`npm run build`); after‑screenshots confirm all roles render in forge/idle/attack/battle.

---

## Project Structure

```text
clashforge/
├── src/
│   ├── components/      # 3D previews (FighterPreviewCanvas, WeaponShowcaseCanvas, MenuBackdropCanvas), PNG Identity Cards
│   ├── data/            # Roles (8), Weapons (12), Abilities (10), Elements (5), Arenas (2), Starter Presets
│   ├── game/            # Custom simulation loop (GameEngine, Physics, Collision, AIController, InputController, AudioEngine, Effects, 2D Renderers)
│   ├── game3d/          # Three.js WebGL PBR pipeline (BattleRenderer3D, ArenaScene3D, FighterModel3D, CharacterTextures)
│   ├── screens/         # Menu, Forge, Quick Fight, Daily Rift, Challenge, Battle, Results, My Fighters, Tutorial/Dojo, Settings
│   ├── types/           # TypeScript domain contracts
│   └── utils/           # URL build codec (?c=v1...), UTC Daily Rift seed, Randomizer, localStorage helpers
├── PROJECT_TRACKER.md   # Full architectural inventory, file-by-file catalog & milestone log
├── DEPLOYMENT.md        # Zero-cost static deployment guides (GitHub Pages & itch.io)
├── package.json
└── vite.config.ts
```

For a detailed module-by-module engineering breakdown and milestone history, see [PROJECT_TRACKER.md](./PROJECT_TRACKER.md).

---

## Local Development & Build

**Prerequisites:** Node.js (v18+ recommended) and npm.

```bash
# Install dependencies
npm install

# Start local Vite dev server (HMR)
npm run dev

# Type-check with TypeScript and build production static bundle into dist/
npm run build

# Preview production dist/ bundle locally
npm run preview
```

---

## Free Static Deployment

`vite.config.ts` is preconfigured with `base: './'`, making the `dist/` bundle directly portable to repository subpaths and sandboxed HTML5 containers. See [DEPLOYMENT.md](./DEPLOYMENT.md) for step-by-step instructions covering:
- **GitHub Pages** (automated via `.github/workflows/deploy.yml`)
- **itch.io** (HTML5 ZIP upload)
