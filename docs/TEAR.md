# The tear: mechanics, look, sound and tuning

The tear is the product's signature moment. This document explains what it should feel like, how the current implementation produces that feeling, the research behind it, and which numbers to change when tuning. Code: `src/physics.js` (simulation), `src/tear.js` (input and lifecycle), `src/tear-view.js` (WebGL drawing), `src/sheet.js` (torn edges and stubs), `src/audio.js` (sound), `native/Dayleaf.swift` (haptics).

## What a real tear-off sheet does

Observed behaviour of a stapled/glued daily pad, which the simulation tries to reproduce:

1. You grab a **lower corner**, lift it slightly towards you and pull **down and away**. The paper goes taut; it does not stretch.
2. The **perforation fails progressively**, starting at the side you pull hardest and running across as a front. A slow pull zips; a yank rips in one go.
3. The torn edge is **jagged and fibrous**, lighter than the printed surface because inner fibres carry less ink.
4. A thin **stub stays behind** at the binding. Over the year, stubs build up into a ragged fringe.
5. Once free, the sheet is a **light, flexible body**: it swings from your fingers, and if dropped it floats, flutters and slides off rather than dropping like a stone.
6. You can **lift a corner to peek** at tomorrow without tearing anything.
7. The sound is a dry **crackle of tiny fibre breaks** whose density follows the speed of the tear, ending with a small snap.

## Interaction contract

| Situation                     | Behaviour                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top sheet is older than today | Drag tears it. Tear direction follows your pull.                                                                                                                 |
| Top sheet is today's          | "Locked": you can lift and peek (upward motion is free); downward tugs get ~28 px of rubber-band give and spring back; status line explains why.                 |
| Released ≥ 50 % torn          | The sheet's weight finishes the tear (`assistFraction`).                                                                                                         |
| Released < 50 % torn          | The sheet stays hanging from the remaining binding until you pull again. A resize, a language/date change or Undo heals it.                                      |
| After detaching               | The sheet hangs from the pointer and can be thrown; on release it falls with drag and flutter, past the edge of the pad, until it leaves the window (max 3.5 s). |
| Button / Enter / Space        | The same physics, driven by a scripted hand-like pull from the lower right.                                                                                      |
| Reduced motion, or no WebGL   | Instant commit, no animation.                                                                                                                                    |
| Window hidden mid-tear        | WebKit stops animation frames, so the outcome is settled at once (≥ 50 % torn comes off, otherwise heals).                                                       |

The date is committed (`onTorn`) at the instant the last binding point breaks, not when the sheet finishes falling, so the newly revealed sheet is real immediately and closing the window mid-fall loses nothing.

## The simulation (`src/physics.js`)

Pure JavaScript with no DOM; unit-tested in Node (`tests/physics.test.mjs`).

- **Grid:** 25 × 18 particles (24 × 17 cells, ~27 px per cell on a 660 px sheet). Units are CSS pixels; x right, y down, z towards the viewer; the pad is z = 0.
- **Integrator:** position Verlet with **XPBD** distance constraints, solved with _many substeps and one iteration each_ (10 per frame). This follows Macklin et al., ["Small Steps in Physics Simulation"](https://mmacklin.com/smallsteps.pdf) (SCA 2019), and the XPBD formulation in Macklin, Müller & Chentanez, ["XPBD"](https://matthias-research.github.io/pages/publications/XPBD.pdf) (2016), which makes stiffness independent of the iteration count.
- **Constraints:** stretch (structural, compliance 0, i.e. inextensible), shear (diagonals, compliant), skip-one "bend" (compliant). Skip-one constraints resist bending poorly near flat, so an out-of-plane smoothing step pulls each particle's z towards its neighbours' average (`stiffness`). This gives paper's large-radius curl instead of cloth folds. See also the [Physics-based simulation book, PBD cloth constraints](https://phys-sim-book.github.io/lec32.1-pbd_cloth_constraints.html).
- **Pad contact:** particles cannot go behind z = 0; contact applies friction. A small `wallLean` component of gravity presses the attached sheet against the pad so it settles flat.
- **Grab:** the grabbed particle is kinematic and placed exactly under the pointer (the WebGL camera maps the z = 0 plane 1:1 to CSS pixels). Pointer moves are interpolated across substeps so fast flicks stay smooth. The grab lifts towards the viewer in proportion to drag distance (`liftPerPixel`, capped by `maxLift`).
- **Reach limit:** the target is clamped to what the paper can physically reach from the intact binding, plus `overshoot`. When over-reaching, **lift is given up first** (paper pulled away from its binding goes taut) and only then is the target pulled back along the line to the most strained binding point. This prevents the buckling and crumpling that a naive clamp produced.
- **Fracture:** the top row is the perforated binding. Each binding point has a strength `1 ± strengthJitter` (fibre variability, seeded per date so each sheet tears a little differently but reproducibly). While the strain of its load-bearing constraints exceeds `tearStrain`, it accumulates damage at `tearRate × excess`. A broken neighbour multiplies the rate by `crackBoost` (stress concentration at the crack tip), and the two outer points by `edgeBoost`. When damage exceeds strength the point is freed. This "damage accumulates under sustained overload" approach follows the phenomenological model of Lejemble et al., ["Interactive procedural simulation of paper tearing with sound"](https://hal.archives-ouvertes.fr/hal-01206764) (MIG 2015); cloth tearing on high-strain vertices is the standard technique, see the [tearable cloth with Verlet integration](https://code.tutsplus.com/simulate-tearable-cloth-and-ragdolls-with-simple-verlet-integration--gamedev-519t) tutorial.
- **Falling:** after detaching, `wallLean` and most of the smoothing are switched off, and quadratic air drag acts along each particle's normal (`airDrag × v_n²`). Drag along the normal, not the velocity, is what makes a falling sheet glide sideways, tilt and flutter instead of dropping.
- **Cost:** ~0.35 ms per 60 Hz frame on Apple Silicon (measured by the unit test). It only runs while a sheet moves.

### Tuning table

All values live in `PAPER_DEFAULTS`. Change one at a time and run `npm test` (the physics tests encode the contract above).

| Parameter                  | Now         | Raise it to…                                                       | Lower it to…                               |
| -------------------------- | ----------- | ------------------------------------------------------------------ | ------------------------------------------ |
| `tearStrain`               | 0.03        | require a firmer pull before anything gives                        | make the binding fail at the slightest tug |
| `tearRate`                 | 300         | make tears faster for the same pull                                | make tears slower, more "zip"              |
| `crackBoost`               | 2.4         | make the tear run as a clean front once started                    | make breaks scattered along the binding    |
| `edgeBoost`                | 1.6         | make tears start at the corners                                    | let tears start anywhere                   |
| `strengthJitter`           | 0.45        | make tears stutter (stick-slip) more                               | make tears smoother and more uniform       |
| `overshoot`                | 0.14        | let the pointer lead the paper further (more strain, quicker tear) | make the paper resist harder               |
| `lockedGive`               | 28 px       | let today's sheet give more on a tug                               | make it feel firmer                        |
| `liftPerPixel` / `maxLift` | 0.45 / 0.32 | lift the corner towards you more (stronger 3D curl)                | keep the sheet flatter                     |
| `stiffness`                | 0.18        | stiffer card-like paper, larger curl radius                        | floppier, cloth-like                       |
| `bendCompliance`           | 2e-5        | softer folds                                                       | crisper paper                              |
| `airDrag`                  | 0.0011      | floatier fall with more flutter                                    | heavier, faster fall                       |
| `gravity`                  | 2600 px/s²  | snappier fall                                                      | slower, dreamier fall                      |
| `assistFraction`           | 0.5         | require more of the tear before it self-completes                  | finish the tear sooner after release       |

## Look (`src/tear-view.js`, `src/sheet.js`)

- **At rest there is no WebGL.** The sheet, the sheet below it and the stub fringe are 2D canvases drawn once at device resolution. The WebGL renderer is created when the pointer first enters the sheet (so it is ready before the click), draws a full-window transparent overlay only while something moves, and is destroyed 20 s after the last tear, returning its GPU memory.
- **Seamless swap:** the custom shader is normalised so a flat sheet facing the viewer is shaded exactly 1.0, identical to the 2D canvas. The 2D top sheet is hidden only once the overlay has drawn.
- **Lighting:** Lambert-style from the upper left (`LIGHT`), clamped so folds never go black. The **back** of the sheet is warm plain paper with the front's ink showing through faintly, mirrored, as with thin calendar paper.
- **Shadow:** the same mesh flattened onto the pad, offset away from the light in proportion to height and darker the higher the paper is lifted.
- **Torn edges:** every date has a deterministic jagged tear line made of low-frequency wander, a perforation zigzag, fibre-scale roughness and a per-sheet height offset (`tearLine`). The sheet is cut along it and gets a light rim with short fibres standing up; the stub gets fibres hanging down.
- **Stub fringe:** the bands of the current sheet and of the sheets already torn this year (`ordinal − 1`, capped at 8 visible layers; none on 1 January, when the pad is new), each with a hairline shadow. Oldest stubs sit in front, as on a real pad.

## Sound (`src/audio.js`)

Fully procedural; no recorded samples, no licensing.

- **Crackle:** paper fracture is "crackling noise", a stream of discrete micro-fracture events. Acoustic-emission experiments on paper find event energies follow a **power law**; Koivisto, Rosti & Alava (PRL 2007, creep of a fracture line in paper) report an energy exponent near 1.8. Related: Salminen, Tolvanen & Alava, _Acoustic emission from paper fracture_ (PRL 2002), Salminen et al., [_Crackling noise in paper peeling_](https://arxiv.org/pdf/cond-mat/0601238), and the overview [_Crackling noise and avalanches_](https://arxiv.org/pdf/cond-mat/0612418). These were consulted at abstract level; the exponent is used as a perceptual starting point, not a calibrated model. Each frame emits short (4–14 ms) band-passed noise grains, 2.2–7 kHz, at a rate proportional to the binding damage the physics accumulated that frame. Amplitudes are drawn from that power law by inverse-CDF sampling, so most clicks are faint and a few are loud, which is what makes it sound like paper rather than static. This mirrors the fibre-breakage-driven synthesis in Lejemble et al. 2015 and the event-driven approach of Schreck et al., [_Real-time sound synthesis for paper material based on geometric analysis_](https://diglib7.eg.org/bitstream/handle/10.2312/sca20161238/211-220.pdf) (SCA 2016).
- **Per-point breaks** add a slightly longer, louder grain; **detaching** adds a 5-grain snap and a quiet 140 → 60 Hz thump.
- **Rip bed:** a looping band-passed noise whose gain and centre frequency follow the smoothed tear rate, so slow pulls sound like a slow zip and yanks like a rip.
- **Rustle:** a quiet low-passed noise following how fast the sheet moves (the fall).
- **Resources:** the AudioContext is created lazily on the first tear with sound on, loops exist only while paper moves, and the context is **suspended 2 s after the last sound** so the audio hardware can sleep. Sound is off by default (Settings → Paper sound).
- **Not verified by ear in this iteration.** The levels are reasoned starting points; tune `0.035` (crackle base), `2.2` (grains per unit damage), `0.016` (bed gain) and the band limits with real listening. A future option is a small set of recorded paper-tear grains played through the same power-law scheduler (hybrid approach, as in Schreck et al.).

## Haptics

On a Force Touch trackpad the native shell plays `NSHapticFeedbackManager` `.alignment` ticks while binding points break (at most one per 45 ms) and a `.levelChange` on the final snap. Bridge action: `haptic`. No-op on other hardware and in the browser.

## Testing the feel

- `npm test` covers tear direction, pointer pinning, the locked sheet (never tears, settles flat), small tugs, self-completion after release, falling, and per-frame cost.
- In the browser: `npm run build`, then `python3 -m http.server 8765 --directory dist`. Note: a hidden or background browser tab throttles `requestAnimationFrame`, so animations pause unless the tab is visible.
- In the Mac app, see the review-copy technique in [AGENTS.md](../AGENTS.md) for automated checks. Real-hand checks still needed: trackpad versus mouse, slow versus fast pulls from both corners, throwing a detached sheet, peek on today's sheet, sound levels, and haptics.

## Known gaps

- The binding is one row of points; there is no fracture _inside_ the sheet (no accidental rips across the page), and folds leave no creases.
- Tearing **upwards** (the other common motion on some pads) only tears if it strains the binding; there is no special handling.
- The grid is coarse for very large windows. 24 × 17 is plenty at desktop sizes; raise `cols`/`rows` with care, since cost grows linearly with constraints × substeps.
- Partially torn sheets are not persisted across restarts (they heal).
- Sound and haptics have not been tuned by ear or hand yet.
