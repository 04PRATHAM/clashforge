# CLASHFORGE: Character Redesign Specification

> **Phase 1 Design Document** — Unified visual direction for all 8 playable roles in **CLASHFORGE: ASTRA & CYBER**, synthesizing the two reference design languages while preserving every hitbox, animation state, stat formula, and gameplay mechanic in `src/data/` and `src/game/`.

---

## 1. Reference Design Languages

### Reference Image 1 — Realistic Dark-Fantasy Warrior (Attached `media_1796928570135_5c35c0ae.jpg`)
- **Layered Construction:** Heavy hammered metal plates strapped over quilted leather jerkins and coarse dark woven trousers.
- **Weathered Hardware:** Worn brushed steel and tarnished brass/bronze surfaces with edge highlights, surface scratches, and recessed grime/AO.
- **Functional Straps & Buckles:** Thick leather belts, thigh garters, boot straps, and visible metallic buckles binding armor plates to limbs.
- **Weathered Patterned Cloth:** Frayed dark slate-green/charcoal cloak draped asymmetrically across one shoulder with subtle geometric/woven border trim.
- **Heavy Lower-Body Silhouette:** Sculpted knee cops, full-length buckled shin greaves, and armored boots planted in a wide, grounded combat lunge.
- **Oversized Weapon Scale:** Weapon spans roughly body-length or longer, anchored across the shoulders/back or gripped in a strong two-handed guard.

### Reference Image 2 — Cyber-Mythic Stylized Fighter (Prompt Specification)
> *Note: Image 2 was not attached as a binary file in the prompt; its visual rules below come directly from the Phase 1 prompt specification.*
- **Asymmetrical Outfits:** One heavily armored/cloaked lead side contrasted against a stripped-back, wrapped off-hand side.
- **Oversized Shoulder / Arm Armor & Ribbed Plates:** Exaggerated asymmetric pauldrons and segmented bone-like or lamellar ribbed armor plates.
- **Flowing Scarf & Cloak:** Multi-segment trailing scarf/cloak silhouettes that accentuate agile movement and dashes.
- **Small Storytelling Details:** Hanging paper/metal tags, ritual bells, red cord wraps, pouches, and buckled straps.
- **Limited Palette:** Deep charcoal/obsidian base + a single restrained role accent (crimson, purple, tarnished gold, slate teal, etc.) + element-driven emissive.
- **Visor / Mask with Single Glowing Eye & Ink-Line Detail:** Dramatic masked/visored head silhouettes featuring an asymmetric single glowing eye/lens and crisp ink-line/panel-seam surface detail.

---

## 2. Shared Rules (Mandatory for All 8 Roles)

Every role in `FighterModel3D.ts` (and echoed in the 2D fallback `FighterRenderer.ts`) MUST satisfy all four shared rules:

1. **Structural Asymmetry:** Left and right silhouettes must differ clearly — e.g., an oversized layered lead pauldron (`side = 1`) paired with a minimal strapped guard or bare/wrapped shoulder (`side = -1`), asymmetric chest sashes, uneven thigh tassets, or single-eye visor slits.
2. **At Least 5 Separate Armor Pieces:** Every fighter wears at least 5 distinct, beveled/extruded or lathed (`ExtrudeGeometry` with bevel / `LatheGeometry`) overlapping armor pieces (e.g., layered pauldron, breastplate/ribbed cuirass, forearm vambrace/gauntlet, waist tasset/fauld, knee cop, shin greave, helm/crest). Zero plain un-beveled primitive boxes.
3. **At Least 1 Moving Multi-Segment Cloth Element:** Every role features a multi-segment cloth element (`capeSegments` driven by velocity/wind/dash sway — flowing scarf, frayed battle cape, tattered scholar mantle, or segmented kama/tabard).
4. **At Least 1 Small Hanging Detail:** Every role carries small secondary meshes strapped to its belt, shoulder, or weapon mount — hanging talisman tags, brass bells, leather pouches with buckles, cord tassels, or ammo/flask cylinders.
5. **Material & Emissive Discipline:**
   - Base surfaces use procedural `CanvasTexture` maps (scratches, panel lines, edge wear, fabric weave, painted trim patterns) with `MeshPhysicalMaterial` (`roughnessMap` + `bumpMap`).
   - Emissive channels (single glowing eye/visor, armor veins, runes, reactor cores) strictly use the fighter's **chosen element color** (`ELEMENTS[build.element].color`) and pulse gently over `animTime` (`0.72 + 0.28 * sin(animTime * 2.4)`).
   - Palette follows a disciplined **3-tone hierarchy**: **1 Charcoal/Obsidian Base** + **1 Restrained Role Accent** + **1 Element Emissive**.

---

## 3. Role-by-Role Redesign Specifications

### Role 1: Kalari Assassin (`kalari_assassin`)
- **Data Basis:** *Shadow Martial Phantom* — *"Acrobatic strike artist blending ancient Kalaripayattu agility with cyber stealth."* Passive: **Phantom Step** (extra mid-air jump & air-dash charge). Default/signature weapon: **Bagh Nakh** / **Urumi Whip-Sword** (`bagh_nakh`, `urumi_whip`).
- **One-Sentence Silhouette:** Lean, low-crouched hooded phantom with a long trailing scarf, one armored claw-gauntlet forearm, and wrapped calves.
- **Proportions:** Head `0.98×` (compact inside pointed cowl), Shoulders `0.90×` (narrow athletic), Waist `0.84×` (tapered), Legs `0.90×` thickness with long `0.82×hScale` agile stride (`width: 38, height: 86` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Charcoal quilted shinobi undersuit and tight wrapped trousers.
  2. *Mid Layer:* Crossed dark leather chest harness with brass buckle, waist obi sash, and left-hip kunai/tool pouches.
  3. *Outer Layer:* Asymmetric bone-ribbed left forearm vambrace + single compact tiered shoulder guard (`side = 1`), single shin greave on lead leg, and hooded cowl with asymmetric half-mask.
- **Materials & Roughness:**
  - Cloth (hood, scarf, trousers): Matte woven fabric (`metalness: 0.0`, `roughness: 0.86`, `sheen: 0.55`, weave bump + frayed edge wear).
  - Leather (chest straps, pouches, wraps): Oiled dark leather (`metalness: 0.1`, `roughness: 0.58`, stitched grain).
  - Metal (ribbed vambrace, knee cop, buckles): Dark gunmetal steel (`metalness: 0.78`, `roughness: 0.36`, scratched brushed metal map).
- **Palette:**
  - *Base:* Deep Charcoal (`#14161c`)
  - *Accent:* Crimson Cord Red (`#9e2a2b`)
  - *Emissive:* Chosen Element (`ELEMENTS[element].color`) on single left eye-slit & shin cord runes.
- **3 Signature Details:**
  1. **Red cord wraps** bound tightly around both shins and the off-hand wrist.
  2. **Hanging bamboo/brass seal tag** dangling from the waist sash buckle.
  3. **Long multi-segment frayed crimson-trimmed scarf** whipping behind during dashes and double-jumps.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Extra-low prowler crouch (`pelvisY - 0.12`, `torsoX = 0.30`), lead hand low and off-hand tucked back near belt pouches.
  - *Attack Change:* Springs from coiled crouch into an extended forward lunge (`torsoX` drives forward, off-hand flares backward for counterweight, scarf snaps taut horizontally).

---

### Role 2: Heavy Knight (`heavy_knight`)
- **Data Basis:** *Cyber-Medieval Bastion* — *"Armored vanguard built to absorb punishment and punish reckless strikes."* Passive: **Parry God** (timed blocks `<= 0.25s` reflect 45% damage and shock attackers). Signature weapon: **Colossal Greatsword** / **Tower Shield** (`colossal_greatsword`, `tower_shield`).
- **One-Sentence Silhouette:** Broad, knightly visored bastion wearing a huge asymmetric 3-tier left pauldron, segmented rib breastplate, and a frayed war-cape slung across one shoulder.
- **Proportions:** Head `1.00×` (tall crested helm), Shoulders `1.25×` (broad armored upper frame), Waist `1.18×` (solid mid-section), Legs `1.18×` heavy greaves (`width: 48, height: 92` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Darkened steel chainmail hauberk and padded charcoal gambeson trousers.
  2. *Mid Layer:* Thick buckled leather baldric across the chest, heavy waist sword-belt with brass buckle, and thigh strap garters.
  3. *Outer Layer:* Asymmetric 3-tier brushed-brass/steel lead pauldron (`side = 1`), 3-plate lamellar cuirass, heavy forearm gauntlets, overlapping thigh tassets, knee cops, and full buckled shin greaves.
- **Materials & Roughness:**
  - Metal (pauldron, cuirass, helm, greaves, sabatons): Weathered brushed steel & tarnished brass (`metalness: 0.86`, `roughness: 0.34`, heavy scratch + edge-wear map).
  - Leather (baldric, belt, boot straps): Worn saddle-dark leather (`metalness: 0.12`, `roughness: 0.56`).
  - Cloth (frayed asymmetric shoulder cape & tabard): Heavy slate-green/charcoal wool (`metalness: 0.0`, `roughness: 0.88`, painted geometric border pattern).
- **Palette:**
  - *Base:* Charcoal Slate Steel (`#1c1f24`)
  - *Accent:* Tarnished Brushed Brass (`#a68952`)
  - *Emissive:* Chosen Element on the helm's asymmetric T-visor eye slit and parry crest rune.
- **3 Signature Details:**
  1. **Asymmetric frayed war-cape** pinned to the lead pauldron with a brass clasp and geometric trim border (directly honoring Reference Image 1).
  2. **Buckled leather chest baldric + hanging potion/oil vials** at the hip belt.
  3. **Tall swept dorsal helm crest** paired with a single glowing visor eye-slit.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Wide grounded knightly stance (`hipRX = -0.68`), sword/shield held diagonally across chest with off-hand poised to parry.
  - *Attack Change:* Rear-foot anchors and torso arches back in windup (`torsoX = -0.44`), then drives forward with full shoulder-hip rotation into a crushing cleave.

---

### Role 3: Maharathi Warrior (`maharathi_warrior`)
- **Data Basis:** *Astral Epic Champion* — *"Balanced mythic-cyber hero forged in the traditions of ancient Kurukshetra."* Passive: **Kavacha Shield** (dashing projects golden armor, reducing projectile damage by 55%). Signature weapon: **Sudarshana Chakram** (`sudarshana_chakram`).
- **One-Sentence Silhouette:** Regal crowned warrior framed by a tiered golden Mukut, asymmetric brass-gold Kavacha chest armor, a back-mounted spinning chakra ring, and a trailing royal cape.
- **Proportions:** Head `1.02×` (tall Mukut crown), Shoulders `1.16×` (heroic V-taper), Waist `1.06×`, Legs `1.08×` sculpted greaves (`width: 45, height: 92` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Charcoal woven dhoti-trousers and dark quilted kurta undersleeves.
  2. *Mid Layer:* Diagonal crimson-burgundy kamarbandh cloth sash and buckled leather waist belt.
  3. *Outer Layer:* Asymmetric layered Kavacha shoulder-and-chest armor (heavy engraved bronze-gold pauldron on `side = 1`, sleek bracer on `side = -1`), thigh tassets, and fluted shin greaves.
- **Materials & Roughness:**
  - Metal (Mukut, Kavacha plates, Chakra emblem, greaves): Brushed antique gold/bronze (`metalness: 0.88`, `roughness: 0.28`, engraved mandala pattern + wear).
  - Cloth (kamarbandh sash, royal cape, dhoti): Matte woven silk/cotton (`metalness: 0.0`, `roughness: 0.78`, `sheen: 0.6`).
  - Leather (straps & boot bindings): Dark embossed leather (`metalness: 0.1`, `roughness: 0.58`).
- **Palette:**
  - *Base:* Obsidian Charcoal (`#15161c`)
  - *Accent:* Antique Brushed Gold (`#c49a45`)
  - *Emissive:* Chosen Element on the central Surya chest jewel, Mukut third-eye crest, and chakra ring nodes.
- **3 Signature Details:**
  1. **Hanging brass temple bell & carved prayer tag** suspended from the kamarbandh belt.
  2. **Back-mounted segmented Chakra wheel** tilted asymmetrically behind the right shoulder.
  3. **Tiered Mukut crown** with sculpted side wings and glowing central jewel.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Upright, poised heroic stance (`torsoY = 0.34`), lead hand raised spinning the Chakram above fingertip, off-hand guarding chest.
  - *Attack Change:* Torso coils back (`torsoX = -0.22`), arm whips forward in a sweeping discus release while the kamarbandh and cape flare behind.

---

### Role 4: Mecha Gunner (`mecha_gunner`)
- **Data Basis:** *Orbital Exo-Frame* — *"Jet-assisted tactical specialist built for aerial spacing and firepower."* Passive: **Hover Jets** (hold jump in mid-air to ignite thruster glide). Signature weapon: **Cyber Railgun** (`cyber_railgun`).
- **One-Sentence Silhouette:** Tactical exo-framed trooper with twin angled dorsal thruster pods, an asymmetric heavy optic visor with single glowing targeting lens, and a bulky gun-arm pauldron.
- **Proportions:** Head `1.02×` (tactical comms helm), Shoulders `1.15×` (asymmetric recoil pauldron), Waist `1.05×`, Legs `1.04×` articulated servo greaves (`width: 44, height: 90` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Charcoal ballistic undersuit with ribbed flex-joints at waist, elbows, and knees.
  2. *Mid Layer:* Tactical webbing harness with chest ammo/battery belt and thigh holster strap.
  3. *Outer Layer:* Beveled exo-chassis chest rig, oversized asymmetric recoil pauldron (`side = 1`), forearm stabilizer brace, twin dorsal jetpack pods, and armored landing boots.
- **Materials & Roughness:**
  - Metal (exo-plates, thruster pods, gun-arm): Weathered gunmetal titanium (`metalness: 0.82`, `roughness: 0.36`, panel-seam ink lines + chipped edge wear).
  - Leather/Synthetic (webbing & holsters): Matte tactical cordura/leather (`metalness: 0.08`, `roughness: 0.68`).
  - Cloth (asymmetric wind-scarf / tactical half-cape): Frayed slate-charcoal technical cloth (`metalness: 0.0`, `roughness: 0.84`).
- **Palette:**
  - *Base:* Gunmetal Charcoal (`#1a1e26`)
  - *Accent:* Weathered Steel Slate (`#6b7a8f`)
  - *Emissive:* Chosen Element on the single asymmetric targeting eye-lens, chest telemetry bar, and jet thruster cones.
- **3 Signature Details:**
  1. **Hanging braided comms-tag / flight-ribbon streamer** clipped beneath the left thruster pod.
  2. **Belt-mounted spare rail-capacitors** (3 small cylindrical cells in leather loops).
  3. **Asymmetric targeting antenna & monocle visor** over the right eye.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Braced marksman stance (`torsoY = 0.44`), weapon shouldered/aimed forward with twin thruster flames idling gently.
  - *Attack Change:* Knees lock wider into a sliding recoil brace while the torso snaps back (`-recoil * 0.6`) and thruster cones flare briefly to stabilize recoil.

---

### Role 5: Asura Titan (`asura_titan`)
- **Data Basis:** *Wrathful Demon-Lord* — *"Colossal horned powerhouse whose fury escalates on the brink of defeat."* Passive: **Vajra Body** (below 35% HP, +28% damage & +30% knockback). Signature weapon: **Colossal Gada** (`colossal_gada`).
- **One-Sentence Silhouette:** Towering horned demon-juggernaut with swept obsidian horns, bone-ribbed asymmetrical shoulder armor, a skull-talisman belt, and tattered war-loincloth/cape.
- **Proportions:** Head `1.06×` (broad fanged mask + tall horns), Shoulders `1.44×` (massive inverted V-frame), Waist `1.30×`, Legs `1.28×` thick pillar legs (`width: 56, height: 104` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Charcoal scarred war-wrap undersuit with glowing war-markings and heavy dark cloth hakama trousers.
  2. *Mid Layer:* Braided rope/leather waist belt hung with bronze demon-fang charms and thick buckled thigh straps.
  3. *Outer Layer:* Oversized bone-like ribbed lead pauldron (`side = 1`) with curved spikes, notched obsidian chest collar, heavy spiked gauntlets, and layered shin greaves.
- **Materials & Roughness:**
  - Metal/Bone-Plate (horns, ribbed pauldron, gauntlets, greaves): Burnished dark iron & aged bone-steel (`metalness: 0.72`, `roughness: 0.42`, deep crevice shadow + battle chips).
  - Leather (straps & bindings): Coarse dark hide (`metalness: 0.08`, `roughness: 0.64`).
  - Cloth (tattered war-cape & waist kama): Frayed ember-stained charcoal cloth (`metalness: 0.0`, `roughness: 0.88`).
- **Palette:**
  - *Base:* Volcanic Obsidian (`#161218`)
  - *Accent:* Crimson Iron (`#8a2030`)
  - *Emissive:* Chosen Element on the Asura mask's glowing eyes + third-eye diamond, horn tips, and body war-veins (plus 4 spectral arms on Awaken).
- **3 Signature Details:**
  1. **Bone-like ribbed asymmetric shoulder guard** rising over the weapon arm.
  2. **Hanging demon-seal prayer tags & bronze bells** dangling from the thick waist cord.
  3. **Swept twin horns** tipped with pulsing elemental energy + fanged mask.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Heavy intimidating stance, Gada rested over the right shoulder (`shRX = -2.22`), left fist clenched forward at chest height.
  - *Attack Change:* Coils backward with a slight hop (`torsoX = -0.22`, `wBopY = 0.45`), then slams straight down (`torsoX = 0.48`) with all plates and hanging charms flying outward.

---

### Role 6: Arcane Weaver (`arcane_weaver`)
- **Data Basis:** *Astra Technomancer* — *"Levitating channeler of mantra algorithms and elemental energy."* Passive: **Mana Overdrive** (specials recharge 25% faster while airborne). Signature weapon: **Vajra Trishul** (`vajra_trishul`).
- **One-Sentence Silhouette:** Levitating hooded mystic framed by 4 orbiting diamond mantra talismans, an asymmetric draped scholar-cape, and a glowing overhead halo.
- **Proportions:** Head `1.04×` (deep pointed hood), Shoulders `1.02×` (lean robed frame), Waist `0.92×` (slender), Legs `0.88×` hovering slightly off ground (`floatOffset: 8`, `width: 42, height: 90` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Charcoal pleated tunic and dark wrapped leggings.
  2. *Mid Layer:* Asymmetric draped ceremonial stole/sash and leather scroll-belt.
  3. *Outer Layer:* Pointed hooded cowl, asymmetric rune-etched brass shoulder mantle (`side = 1`), articulated wrist cuffs, and beveled shin-guards.
- **Materials & Roughness:**
  - Cloth (hood, layered robes, asymmetric cape): Heavy matte velvet/linen (`metalness: 0.0`, `roughness: 0.86`, `sheen: 0.62`, woven trim runes).
  - Metal (shoulder mantle, Trishul collar, wrist cuffs, belt clasp): Patinated bronze/amethyst steel (`metalness: 0.84`, `roughness: 0.30`).
  - Leather (scroll belt & boot bindings): Dark stitched leather (`metalness: 0.1`, `roughness: 0.6`).
- **Palette:**
  - *Base:* Abyssal Charcoal (`#14121d`)
  - *Accent:* Muted Violet-Bronze (`#6c4a8c`)
  - *Emissive:* Chosen Element on the single visible eye beneath the hood, 4 orbiting mantra talismans, and overhead halo ring.
- **3 Signature Details:**
  1. **4 orbiting carved diamond mantra talismans** floating slowly around the torso.
  2. **Hanging paper/parchment mantra charms** suspended from the left hip scroll-case.
  3. **Deep asymmetric cowl shadowing the upper face** so only one glowing mystic eye pierces out.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Gentle sinusoidal levitation above the ground (`floatOffset`), Trishul held poised diagonally while robes sway.
  - *Attack Change:* Leans deeply into a lunging spear thrust (`torsoX = 0.50`) as the orbiting mantra runes tighten and align forward.

---

### Role 7: Dual Swordist (`dual_swordist`)
- **Data Basis:** *Neon Blade Dancer* — *"Blistering cyber-duelist who overwhelms foes with relentless combo rhythm."* Passive: **Shadow Clone** (every 4th hit triggers an afterimage strike for +45% bonus damage). Signature weapon: **Twin Daggers / Dual Curved Blades** (`twin_daggers`).
- **One-Sentence Silhouette:** Agile masked blade-dancer with crossed twin back scabbards forming an X behind the shoulders, an asymmetric forearm blade-guard, and a whipping battle scarf.
- **Proportions:** Head `1.00×` (sleek crested half-mask), Shoulders `0.96×` (lean), Waist `0.90×` (narrow agile waist), Legs `0.95×` long athletic stride (`width: 40, height: 88` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Dark charcoal cyber-weave compression suit and pleated hakama-style trousers.
  2. *Mid Layer:* Crossed leather harness straps anchoring twin back scabbards + buckled waist belt.
  3. *Outer Layer:* Asymmetric angled cyber-samurai lead shoulder guard (`side = 1`), ribbed forearm bracers, thigh tasset on lead leg, and compact shin greaves.
- **Materials & Roughness:**
  - Cloth (hakama pants, flowing scarf): Matte woven cloth (`metalness: 0.0`, `roughness: 0.84`, `sheen: 0.5`).
  - Leather (scabbards, harness, belt): Smooth dark lacquered leather (`metalness: 0.16`, `roughness: 0.48`).
  - Metal (asymmetric pauldron, forehead V-crest, bracers): Brushed dark titanium (`metalness: 0.85`, `roughness: 0.30`, crisp panel lines).
- **Palette:**
  - *Base:* Carbon Charcoal (`#151821`)
  - *Accent:* Crimson-Violet Steel (`#9b2c5c`)
  - *Emissive:* Chosen Element on the single-eye half-visor slit, forehead V-crest core, and blade edges.
- **3 Signature Details:**
  1. **Crossed twin back scabbards** projecting cleanly above both shoulders in an X silhouette.
  2. **Red cord hilt-tassels** hanging from the scabbard pommels and waist belt.
  3. **Asymmetric half-face cyber mask** revealing one glowing eye slit beneath the V-crest.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Coiled dual-wielding stance (`pelvisY - 0.12`), blades held staggered in front and behind hip.
  - *Attack Change:* Drops into a forward-pitched X-slash flurry (`torsoX = 0.38`), alternating both arms rapidly while the scarf and tassels stream backward.

---

### Role 8: Colossus Tanker (`colossus_tanker`)
- **Data Basis:** *Siege Juggernaut* — *"Towering cyber-plated titan whose committed blows refuse to be stopped."* Passive: **Unstoppable** (super armor during active weapon swings). Signature weapon: **Rocket Hammer** (`rocket_hammer`).
- **One-Sentence Silhouette:** Hulking, wide-shouldered siege juggernaut with an asymmetric multi-plate bunker pauldron, exposed hydraulic pistons on limbs, a glowing chest core, and a heavy tattered waist banner.
- **Proportions:** Head `0.95×` (sunken armored dome helm), Shoulders `1.48×` (ultra-broad boxy-beveled chassis), Waist `1.38×`, Legs `1.35×` piston-braced pillars (`width: 58, height: 102` hitbox unchanged).
- **3 Armor / Clothing Layers:**
  1. *Base Layer:* Heavy ribbed chainmail + padded industrial blast-suit beneath the chassis.
  2. *Mid Layer:* Thick riveted leather-and-steel siege belt with heavy iron buckle and flank tool canisters.
  3. *Outer Layer:* Massive beveled chest housing with recessed reactor ring, oversized asymmetric 2-tier siege pauldron (`side = 1`), forearm hydraulic gauntlets, thick knee shields, and steel-capped sabaton greaves.
- **Materials & Roughness:**
  - Metal (chassis, pauldron, pistons, sabatons): Battle-scarred cast iron & brushed steel (`metalness: 0.84`, `roughness: 0.44`, heavy scratch, weld-seam, and rust patina texture).
  - Leather (siege belt & joint gaiters): Thick weathered industrial leather (`metalness: 0.12`, `roughness: 0.62`).
  - Cloth (tattered siege waist-banner / half-cape): Coarse grime-stained charcoal canvas (`metalness: 0.0`, `roughness: 0.90`).
- **Palette:**
  - *Base:* Dark Siege Iron (`#1b1d21`)
  - *Accent:* Hazard Tarnished Amber-Brass (`#9e7332`)
  - *Emissive:* Chosen Element on the recessed chest reactor core, single horizontal cyclops visor slit, and piston vent slots.
- **3 Signature Details:**
  1. **Exposed turned hydraulic pistons** mounted along the outer arms and calves.
  2. **Heavy chained siege-tag & fuel canisters** hanging from the riveted waist belt.
  3. **Sunken armored dome helm** with a single offset glowing cyclops eye-slit.
- **Idle Pose & Attack-Pose Change:**
  - *Idle:* Wide, immovable pillar stance, Rocket Hammer slung across the lead shoulder, off-hand braced forward.
  - *Attack Change:* Leans back against thruster ignition (`torsoX = -0.28`), then hurls the massive frame forward into an overhead somersault/ground slam.

---

## 4. Phase 2–3 Implementation Plan Summary

1. **Phase 2 (Role-by-Role):**
   - Implement in exact requested order:
     1. `kalari_assassin`
     2. `heavy_knight`
     3. `maharathi_warrior`
     4. `mecha_gunner`
     5. `asura_titan`
     6. `arcane_weaver`
     7. `dual_swordist`
     8. `colossus_tanker`
   - Upgrade `CharacterTextures.ts` (weathered metal scratches, panel/ink lines, edge wear, fabric weave, painted cape trim patterns, asymmetric single-eye visors/masks) and `FighterModel3D.ts` (shared asymmetric armor layers, straps/buckles/pouches/hanging charms, multi-segment cloth, element-colored pulsing emissives) + matching 2D silhouette/accent details in `FighterRenderer.ts`.
   - After each role: run `npm run build` and capture a Forge preview screenshot.
2. **Phase 3 (Presentation & Ink Outline):**
   - Enhance `FighterPreviewCanvas.tsx` Forge camera & lighting: low-angle heroic camera framing fighter at ~65% height, cool rim light on one side + warm rim light on the other, soft radial ground shadow, dark studio gradient backdrop matching Reference Image 1.
   - Add an optional **Ink Outline** inverted-hull shader toggle under `GameSettings` (`inkOutline?: boolean`) and expose it in `SettingsScreen.tsx`, `FighterModel3D.ts`, `BattleRenderer3D.ts`, and `FighterPreviewCanvas.tsx`.
