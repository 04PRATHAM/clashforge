# CLASHFORGE: ASTRA & CYBER — Project Tracker & Architecture Inventory

**Last Updated:** 2026-12-02  
**Stack:** React 18 · TypeScript 5.6 · Vite 5.4 · Three.js (`^0.187.0`) · HTML5 2D Canvas · Web Audio API · `localStorage`  
**Constraint Model:** 100% Client-Side, Zero-Cost Static Deployment (`base: './'`) — zero backend APIs, external CDNs, or paid assets.

---

## 1. Architecture Overview

| Layer | Technology & Entrypoints | Responsibilities |
| :--- | :--- | :--- |
| **App Shell & Routing** | `src/App.tsx`, `src/main.tsx`, `src/index.css` | Screen state machine (`menu`, `forge`, `quick_fight`, `daily_rift`, `challenge`, `battle`, `results`, `my_fighters`, `tutorial`, `settings`), `?c=` challenge URL parsing, audio volume/mute synchronization, local persistence. |
| **Custom Simulation Engine** | `src/game/GameEngine.ts`, `Physics.ts`, `Collision.ts`, `InputController.ts`, `AIController.ts`, `Effects.ts` | Delta-time 1v1 combat loop, platform drop/jump physics, hitboxes/hurtboxes, windup/active/recovery phase frame timing, hitstop freeze frames, KO slow-motion, auto-guard/parry/counter logic, Sudden Death shrinking hazards, 3-difficulty AI state machine. |
| **Three.js 3D WebGL Pipeline** | `src/game3d/BattleRenderer3D.ts`, `ArenaScene3D.ts`, `FighterModel3D.ts`, `CharacterTextures.ts` | Procedural `RoomEnvironment` IBL reflections, `ACESFilmicToneMapping`, `PCFSoftShadowMap` 3-point lighting, `EffectComposer` + `UnrealBloomPass` + `OutputPass` selective bloom, lofted non-spherical anatomy, `MeshPhysicalMaterial` + procedural brushed-metal/cloth/vein textures, ground contact shadows, and 3D combat VFX. |
| **2D Fallback & VFX Overlay** | `src/game/FighterRenderer.ts`, `src/game/ArenaRenderer.ts`, `src/game/Effects.ts` | Dual-use 2D Canvas HUD/floating damage numbers/slash VFX overlay over WebGL in battle + standalone 2D fallback renderer and lightweight multi-card previews (`MyFightersScreen`). |
| **Procedural Audio Engine** | `src/game/AudioEngine.ts` | Web Audio API synthesis routed through a master `DynamicsCompressorNode` + procedural stereo `ConvolverNode` reverb: ambient synth drone, metallic weapon whooshes, impact sub-bass crunches, parry rings, elemental signatures, and Awaken gong swells. |
| **Data & Serialization** | `src/data/*`, `src/utils/*`, `src/types/game.ts` | Complete definitions for 8 Roles, 12 Weapons, 10 Specials, 5 Elements, 2 Arenas, starter presets, URL-safe build encoding (`?c=v1...`), deterministic UTC Daily Rift boss seeding, and `localStorage` storage. |

---

## 2. Full Source File Inventory (`src/`)

### Root & Styles
- `src/App.tsx` — Root React application, routing across all 10 screens, `?c=` challenge token parser, settings & roster callbacks.
- `src/main.tsx` — React DOM mount (`#root`).
- `src/index.css` — Cyberpunk/Astra theme CSS tokens, glassmorphism panels, skewed HUD health bars, touch control styling, Armory layout.
- `src/types/game.ts` — Shared TypeScript types (`RoleId`, `WeaponId`, `AbilityId`, `ElementId`, `ArenaId`, `FighterBuild`, `MatchSummary`, `ScreenId`, `AttackVariant`, `FighterAnimState`, etc.).

### Data Catalog (`src/data/`)
- `src/data/roles.ts` — 8 fighter roles (`ROLES`, `ROLE_LIST`) with stats, silhouette proportions, and unique passives.
- `src/data/weapons.ts` — 12 weapons (`WEAPONS`, `WEAPON_LIST`) with frame timings (`windup`, `active`, `recovery`, `cooldown`), reach, damage, knockback, hitstop, and combat style tags.
- `src/data/abilities.ts` — 10 Astral Specials (`ABILITIES`, `ABILITY_LIST`) covering mobility, burst, control, projectile, buff, and defense moves.
- `src/data/elements.ts` — 5 elemental infusions (`ELEMENTS`, `ELEMENT_LIST`): Agni, Indra, Vayu, Cryo, Kala.
- `src/data/arenas.ts` — 2 combat stages (`ARENAS`, `ARENA_LIST`): Cyber Neon Rooftop and Neon Mythic Temple (reachable platform heights `y = 468` & `y = 368`, jump pads, destructible props).
- `src/data/presets.ts` — Starter fighter presets (`STARTER_PRESETS`), stat calculation (`computeFighterStats`), and stat point budget (`MAX_STAT_POINTS = 10`).

### 3D WebGL Rendering Pipeline (`src/game3d/`)
- `src/game3d/CharacterTextures.ts` — Cached procedural `CanvasTexture` generators: brushed metal roughness/bump (`createBrushedMetalTexture`), fabric weave (`createClothWeaveTexture`), radial contact shadow (`createContactShadowTexture`), cloth/armor diffuse pattern (`createArmorClothTexture`), emissive armor veins (`createArmorVeinEmissiveTexture` with `'circuit'`, `'war_markings'`, `'kavacha'`, `'wraps'`), and face/mask diffuse + emissive textures (`human_warrior`, `masked_nomad`, `cyber_visor`, `armored_helm`, `asura_mask`).
- `src/game3d/FighterModel3D.ts` — Sculpted super-ellipse lofted human anatomy (`buildLoftedAnatomy`), beveled `ExtrudeGeometry` & turned `LatheGeometry` builders for all 12 weapons (`buildWeaponMesh3D`), `MeshPhysicalMaterial` surfaces, distinct silhouette armor & gear for all 8 roles, Awaken spectral arms (`Asura Titan`), orbiting floating runes (`Arcane Weaver`), 4-segment articulated cloth physics cape/scarf, 3D glowing slash arc (`slashArc`), hexagonal Aegis barrier (`blockShield`), contact ground shadow, and unique per-weapon idle & attack animations.
- `src/game3d/ArenaScene3D.ts` — 3-point lighting rig (cool `HemisphereLight`, warm `2048x2048` shadow-casting key `DirectionalLight`, back rim `DirectionalLight`), brushed metallic/stone deck, beveled `ExtrudeGeometry` hover platforms, jump pads, destructible props, animated Cyber/Surya backdrop rings, traffic/monoliths, and Sudden Death closing barrier walls.
- `src/game3d/BattleRenderer3D.ts` — Main match WebGL renderer with `RoomEnvironment` PMREM IBL, `EffectComposer` + `RenderPass` + `UnrealBloomPass` (`threshold: 1.0`) + `OutputPass`, fighter pose sync, multi-layer 3D projectiles (`chakram`, `brahmastra`, `arrow`, `chain_hook` + live tether line, `railgun_beam`, `shockwave`), pooled expanding shockwave rings, 3D lightning arcs, dash speed streaks, and smooth camera tracking with Awaken zoom punch.

### Custom Game Engine (`src/game/`)
- `src/game/GameEngine.ts` — Authoritative 60Hz+ delta-time simulation loop, directional + combo chain execution, all 12 weapon mechanics (railgun instant beam raycast + recoil, chakram homing boomerang multi-hit, grappling chain stun + yank, gada/hammer floor shockwave launcher, trishul chain lightning, urumi 360 spin, dual daggers/bagh nakh 5-hit X-flurry, tower shield frontal projectile block + wall slam), specials, Awakening, and 2D/3D frame dispatch.
- `src/game/Physics.ts` — Weighted acceleration/deceleration, gravity (`1480`), one-way platform pass-through/landing, jump pads, and stage separation bounds.
- `src/game/Collision.ts` — Fighter hurtbox computation and AABB/circle intersection helpers.
- `src/game/InputController.ts` — Compact keyboard bindings (`WASD` / Arrows, `J`/`K`/`L`, `J+K` guard break, `Shift` / double-tap dash, `Space` Awaken) + multi-touch overlay inputs.
- `src/game/AIController.ts` — Reactive Easy / Normal / Hard state-machine AI supporting spacing, blocks, dashes, jumps, combos, specials, and Awakening.
- `src/game/Effects.ts` — Particle bursts, shockwave rings, slash trails, lightning bolts, hitstop timer, screen shake, flash overlays, floating combat text, and arena announcer banners.
- `src/game/AudioEngine.ts` — Procedural Web Audio synthesizer with compressor & stereo convolution reverb.
- `src/game/FighterRenderer.ts` — 2D HTML5 Canvas skeletal/limb fighter & detailed weapon renderer with matching per-weapon idle & attack poses.
- `src/game/ArenaRenderer.ts` — 2D Canvas arena backdrop fallback renderer.
- `src/game/runtimeTypes.ts` — Mutable combat runtime state (`FighterRuntime`, `Projectile`, `ArenaZone`, `HudSnapshot`, `InputSnapshot`).

### UI Components (`src/components/`) & Screens (`src/screens/`)
- `src/components/MenuBackdropCanvas.tsx` — Live 3D Temple arena hero duel behind the Main Menu using `RoomEnvironment` IBL + `EffectComposer` Selective Bloom.
- `src/components/FighterPreviewCanvas.tsx` — Interactive 360° draggable 3D Armory preview (with 2D fallback) featuring `RoomEnvironment` reflections, shadow pedestal, auto-fit bounding-box camera framing, and weapon-paced Attack animations.
- `src/components/WeaponShowcaseCanvas.tsx` — 3D rotating weapon showcase carousel cards with IBL reflections and auto-fit bounding-box framing.
- `src/components/FighterIdentityCardModal.tsx` — Client-side Canvas PNG export for sharable Warrior Identity Cards.
- `src/screens/MainMenuScreen.tsx` — Game-style landing hub with live 3D clash backdrop and quick champion nameplate.
- `src/screens/ForgeScreen.tsx` — 6-slot Armory (`Role`, `Weapon`, `Specials`, `Element`, `Stats`, `Style`) with carousel weapon/role switching, pose test bar (`IDLE`, `RUN`, `ATTACK`, `KICK`, `SPECIAL`, `BLOCK`, `VICTORY`, `AWAKEN`), Power Rating readout, and randomizer.
- `src/screens/QuickFightScreen.tsx` — Matchup builder for custom/saved/random fighters, arena selection, and AI difficulty.
- `src/screens/DailyRiftScreen.tsx` — UTC-date deterministic Daily Rift boss anomaly & personal best tracking.
- `src/screens/ChallengeScreen.tsx` — Encode/share `?c=v1...` challenge URLs and accept incoming friend builds.
- `src/screens/BattleScreen.tsx` — Live WebGL + 2D HUD Canvas arena, dual trailing damage bars, Awaken meter, cooldown readouts, P1/P2 combo counters, `Escape`/`P` pause menu, and mobile touch controls.
- `src/screens/TrainingDojo` -> `src/screens/TutorialScreen.tsx` — Interactive Training Dojo with live practice objectives and instant Awaken testing.
- `src/screens/MyFightersScreen.tsx` — Saved warrior roster manager (2D preview grid to stay safely within browser WebGL context limits).
- `src/screens/ResultsScreen.tsx` — Post-match summary stats, daily rift record recording, and quick rematch / Forge links.
- `src/screens/SettingsScreen.tsx` — Audio mute/volume, screen shake toggle, touch controls mode (`auto`/`always`/`off`), default difficulty, and local data reset.

### Utilities (`src/utils/`)
- `src/utils/buildEncoder.ts` — URL-safe base64 build encoding/decoding (`?c=v1...`) with schema validation.
- `src/utils/dailyRift.ts` — Deterministic daily seeded boss/arena generator based on UTC calendar date.
- `src/utils/randomizer.ts` — Full fighter build randomizer respecting stat budgets.
- `src/utils/storage.ts` — Safe `localStorage` persistence for active fighter, saved roster, settings, and Daily Rift records.

---

## 3. Feature & Roster Matrix

### 8 Fighter Roles (Zero Weapon Restrictions)
1. **Heavy Knight** (*Parry God*): Horned medieval-cyber helm, dorsal energy crest, 3-tier lamellar plate ribs, thigh tassets.
2. **Colossus Tanker** (*Unstoppable*): Massive wide chest chassis, multi-ring glowing Arc Reactor, 2-tier heavy shoulder pauldrons, hydraulic arm/calf pistons.
3. **Dual Swordist** (*Shadow Clone*): Cyber-ninja forehead crest, crossed dual back katana scabbards, agile build.
4. **Arcane Weaver** (*Mana Overdrive*): Pointed mystical cowl, hovering offset, crown halo, 4 orbiting glowing 3D mantra runes.
5. **Mecha Gunner** (*Hover Jets*): Cyber-visor helm with comms antenna, chest telemetry bar, twin angled jetpack thrusters with flickering flame cones.
6. **Maharathi Warrior** (*Kavacha Shield*): Tiered golden Indian royal Mukut crown, layered Kavacha chestplate with Surya jewel, rotating golden Chakra halo.
7. **Asura Titan** (*Vajra Body*): Horned dark-metallic frame, fanged third-eye Asura mask, glowing tribal war markings, **4 extra articulated spectral arms during Awaken mode**.
8. **Kalari Assassin** (*Phantom Step*): Sleek wrapped stealth attire, glowing shin wraps, guaranteed multi-segment flowing crimson scarf, low crouched idle stance.

### 12 Weapons (Unique Stances, Animations & Hitboxes)
1. **Colossal Greatsword**: Slow two-handed overhead slam, wide crescent trail, `0.1s` hitstop, ground dust burst.
2. **Twin Daggers**: Low agile stance, 5-hit dashing flurry with rapid crossed X-slash trails.
3. **Bagh Nakh**: Low tiger-claw stance, 5-hit leaping claw flurry with rapid X-slash marks.
4. **Sudarshana Chakram**: Spinning hand disc thrown across arena, homes in on target, multi-hits, curves back to thrower's hand.
5. **Colossal Gada**: Shoulder-rested idle stance, slight forward leap into ground smash launching a traveling floor shockwave (`knockbackY: -475`).
6. **Rocket Hammer**: Shoulder-rested jet hammer, leaping overhead smash spawning a floor seismic wave launcher.
7. **Vajra Trishul**: Lunging spear thrust, piercing lightning hitbox across reach, chain-lightning impact sparks.
8. **Urumi Whip-Sword**: Full 360-degree tornado whip spin hitting enemies in front and behind.
9. **Grappling Chain**: Fires tethered chain hook across screen, stuns (`>= 0.58s`) and yanks hooked opponent inward.
10. **Cyber Railgun**: Two-handed precision rifle stance, windup charge sparks, instant screen-wide raycast laser + backward recoil.
11. **Gandiva Energy Bow**: Ranged draw stance firing rapid piercing arrows or 3-arrow spreads on finishers / anti-air / Awaken.
12. **Tower Shield**: Passively blocks incoming frontal projectiles; attacks execute heavy shield-bash slamming foes into arena walls (`WALL SLAM!`).

---

## 4. Verification & Milestone History

| Milestone | Scope | Build Verification |
| :--- | :--- | :--- |
| **M1: Core Engine & Screens** | Physics, combat engine, AI, audio, URL sharing, Forge, Training Dojo, 10 screens | Passed (`npm.cmd run build`) |
| **M2: Compact Controls & Arena Overhaul** | Streamlined `WASD` + `J K L Shift Space`, Awaken system, reachable platforms (`y=468/368`), layered reverb SFX | Passed (`npm.cmd run build`) |
| **M3: 3D WebGL Fighters & Environments** | Three.js `ArenaScene3D`, `BattleRenderer3D`, `FighterModel3D`, Forge auto-fit framing | Passed (`npm.cmd run build`) |
| **M4: Sculpted Anatomy & PBR + Bloom Pipeline** | Lofted non-spherical anatomy, `RoomEnvironment` IBL, `MeshPhysicalMaterial`, `UnrealBloomPass` + `OutputPass`, contact shadows | Passed (`npm.cmd run build`, 3.39s) |
| **M5: 8 Distinct Roles & 12 Unique Weapons** | Emissive armor veins, role silhouettes, Asura Awaken spectral arms, 4-segment cloth physics, unique 12-weapon stances/mechanics | Passed (`npm.cmd run build`, 3.94s) |
| **M7: Campaign System** | 6-encounter ladder with locally persisted progress, boss phases, dual-pattern announcements, victory/defeat screens, and versioned `localStorage` save (`clashforge_campaign_v1`). All encounters typed with hints/control hints; AI tuning (heavyBias, strafe, holdBlock, dual-pattern stance); engine `mode='campaign'`; `CampaignScreen` + menu blade + `ResultsScreen` flows; e2e verified end-to-end (menu→stage→victory→ladder→replay→reload→defeat→boss); phase 2 confirmed via awaken value 85.9s (natural max 6.0); completion gold banner pixel-verified. | Passed (`npm run build`, puppeteer e2e) |
| **M8: Skinned Body Upgrade** | Converted all 8 fighter roles from disjoint rigid meshes to a **single continuous SkinnedMesh** with 10 mirrored bones sharing the existing joint hierarchy. Dual‑weight blend zones at elbows/knees/waist/shoulders provide smooth joint deformation during attacks/hit‑stop/dash. All 14 animation phases, hit‑stop, dash, awaken VFX remain identical. New module `src/game3d/SkinnedBody.ts`; `FighterModel3D.updatePose` now copies joint→bone transforms each frame. Build‑verified (`npm run build`); after‑screenshots confirm all roles render in forge/idle/attack/battle. | Passed (`npm run build`) |

---

## 5. Recommended Next Enhancements (Optional Backlog)
- Automated headless smoke tests (Vitest) covering `buildEncoder`, `dailyRift`, `Collision`, and projectile edge cases.
- WebGL context-loss recovery banner (`webglcontextlost` handler) on Three.js battle/preview canvases.
- Live browser visual QA pass via `npm run dev` inspecting Forge clipping, Awaken bloom intensity across both arenas, and mobile touch layout responsiveness.
- Optional `.glb` / `GLTFLoader` character skin hook alongside procedural fighters while keeping bone-mounted modular weapons.
