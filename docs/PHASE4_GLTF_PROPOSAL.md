# CLASHFORGE — Phase 4 Proposal: CC0 glTF Character Bases + Procedural Armor Layering

> **Status:** Proposal for user review only — no glTF binaries or loader dependencies added yet.

---

## 1. Why Phase 4?
Phases 2–3 achieved distinct flat-black silhouettes, weathered PBR textures, multi-segment capes, hanging charms, dual-rim studio presentation, and an inverted-hull ink outline using 100% runtime procedural geometry (`ExtrudeGeometry`, `LatheGeometry`, `buildLoftedAnatomy`).

However, anatomical fidelity at the shoulders, jawline, fingers, and hip/knee topology still shows procedural primitives. Replacing the *inner body skin/rig* with **free CC0 glTF humanoid bases** while **keeping our procedural `RoleArmorBuilder` plates, belts, capes, weapons, and `CharacterTextures` PBR maps layered on the skeleton** gives sculpted AAA anatomy while preserving runtime customization (colors, roles, weapons, elements, hitboxes).

---

## 2. Candidate CC0 Character Base Packs (Licenses & File Sizes)

| Pack | Creator | License | File Format | Approx. File Size (`.glb`) | Topology & Rig | Best Fit in CLASHFORGE |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Universal Base Characters** (Regular / Superhero / Stylized proportions) | Quaternius | **CC0 1.0 Universal** (Public Domain, commercial & modification allowed, no attribution required) | `.glb` / `.gltf` | **150 KB – 500 KB** per individual base `.glb` (compressed `.glb` ~120–250 KB) | ~13k tris, clean organic quad-flow anatomy + standard Mixamo-compatible humanoid skeleton | Lean Duelists (`kalari_assassin`, `dual_swordist`), Balanced Heroes (`maharathi_warrior`, `arcane_weaver`, `mecha_gunner`, `heavy_knight`), Heavy Build (`colossus_tanker`, `asura_titan` using Superhero base scaled slightly) |
| **Ultimate Modular Characters** (Base bodies / Heroic packs) | Quaternius | **CC0 1.0 Universal** (Public Domain) | `.glb` / `.gltf` | **200 KB – 500 KB** per `.glb` (~10–25 MB full multi-format ZIP) | Modular rigged humanoid skeleton, clean UVs, vertex/material slots | Alternate hooded / heroic torso bases if separate bare chest + tunic undersuit variants are desired |
| **Blocky / Animated Characters** | Kenney | **CC0 1.0 Universal** (Public Domain) | `.glb` / `.gltf` | **100 KB – 200 KB** raw `.glb` (**50 KB – 60 KB** meshopt + WebP compressed) | ~70–150 tris (Blocky) or lightweight stylized humanoid rig | Ultra-fast low-end fallback or optional stylized arcade skin; too boxy vs Reference Image 1 realistic dark-fantasy look |

**Recommendation:** Use **2–3 Quaternius Universal Base Characters** (e.g., `Base_Regular.glb` ~250 KB + `Base_Superhero.glb` ~300 KB, meshopt-compressed) rather than Kenney Blocky, because Quaternius provides real clavicle/bicep/calf/hand sculpture matching Reference Image 1 & Image 2 while staying **~0.5–0.8 MB total** for the entire roster.

---

## 3. Architecture: Layering Procedural Armor onto CC0 glTF Bones

Zero gameplay changes (`src/data/roles.ts` hitboxes, physics, `GameEngine` timing remain untouched):

1. **Asset Loading & Caching (`src/game3d/BaseModelLoader.ts`, new file):**
   - Use Three.js's built-in `GLTFLoader` (`three/examples/jsm/loaders/GLTFLoader.js`, already bundled in `three` — **0 new npm packages**) + `SkeletonUtils.clone()` so P1, P2, and Armory previews share one cached GPU geometry buffer per `.glb`.
   - Normalize model height to `ROLE.height` metric (`role.height / 92`), scale width/shoulder bones cleanly per `role.silhouette`, and strip or replace bundled textures with `CharacterTextures.ts` cloth/scarred undersuit PBR maps (`MeshPhysicalMaterial`).
2. **Skeleton Bone Mapping -> `RoleArmorContext`:**
   Map Quaternius bone names directly to our existing procedural joint pivots so **every piece built in `RoleArmorBuilder.ts` transfers over with minimal changes**:
   - `Pelvis` / `Hips` -> waist belts, buckles, pouches, hanging tags/vials/bells, dhoti/kama pleats
   - `Spine2` / `Chest` -> armored cuirasses, chest rigs, arc reactors, scabbards, jetpack pods, `capeGroup` multi-segment cloth
   - `Head` -> masks, visors, crowns (`Mukut`), cowls, horns, antennas, eyebrows/single-eye emissive slit
   - `UpperArm.R` / `UpperArm.L` -> asymmetric oversized multi-tier pauldrons vs minimal strapped off-hand sleeves, pistons
   - `LowerArm.R` / `Hand.R` (`LowerArm.L` / `Hand.L`) -> gauntlets, vambraces, and `weaponMountR` / `weaponMountL`
   - `UpperLeg.R/L` & `LowerLeg.R/L` -> thigh tassets, knee cops, buckled shin greaves, sabatons
3. **Procedural Posing & Grounding (`FighterModel3D.updatePose`):**
   - Drive the cloned glTF `THREE.Bone` transforms directly from `updatePose()`'s weapon-specific windup/active/recovery keyframes (`hipRX`, `kneeRX`, `torsoX`, `shRX`, `elRX`, etc.), applying a small bind-pose offset delta so existing combat choreography stays 1:1.
   - Keep the analytical boot-sole ground clamp (`computeLowestBootY`) measuring `Foot.L` / `Foot.R` world-space sole Y so characters stay flush on `y = 0` with zero floor sinking.
   - Keep `FighterModel3D.ts` current procedural body as instant synchronous fallback while the ~250 KB `.glb` finishes streaming (first load takes <100 ms locally).

---

## 4. Implementation Steps (If Approved)
1. Download `Base_Regular.glb` and `Base_Superhero.glb` from Quaternius (`CC0 1.0`), optimize with `gltf-transform` / meshopt to `public/models/` (~550 KB total), and record exact `LICENSE_CC0.txt` in `public/models/`.
2. Add `BaseModelLoader.ts` with preloading on Title Screen (`MainMenuScreen`).
3. Adapter inside `FighterModel3D.ts` attaching `RoleArmorBuilder` + `weaponMainMesh` + `initInkOutlines` onto the glTF `Skeleton` bones.
4. Calibrate bone bind-pose offsets across `idle`, `run`, `attack`, `kick`, `block`, `victory` and re-capture all 8 Forge screenshots + battle arena screenshots.
