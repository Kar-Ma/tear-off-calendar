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

| Situation                     | Behaviour                                                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Top sheet is older than today | A firm pull (~70 px past taut) starts the tear where you pull hardest; it runs as you keep pulling and nearly stops when you stop.                                                   |
| Top sheet is today's          | "Locked": you can lift and peek (upward motion is free); downward tugs get ~28 px of rubber-band give and spring back; status line explains why.                                     |
| Released ≥ 50 % torn          | The sheet's weight finishes the tear (`assistFraction`).                                                                                                                             |
| Released < 50 % torn          | The sheet stays hanging from the remaining binding until you pull again. A resize, a language/date change or Undo heals it.                                                          |
| After detaching               | The sheet hangs from the pointer and can be thrown (capped, smoothed); on release it falls with drag and flutter, past the edge of the pad, fading at the window's edge (max 3.5 s). |
| Button / Enter / Space        | The same physics, driven by a scripted hand-like pull from the lower right.                                                                                                          |
| Reduced motion, or no WebGL   | Instant commit, no animation.                                                                                                                                                        |
| Window hidden mid-tear        | WebKit stops animation frames; if the window stays hidden 600 ms the outcome is settled (≥ 50 % torn comes off, otherwise heals).                                                    |

The date is committed (`onTorn`) at the instant the last binding point breaks, not when the sheet finishes falling, so the newly revealed sheet is real immediately and closing the window mid-fall loses nothing.

## The simulation (`src/physics.js`)

Pure JavaScript with no DOM; unit-tested in Node (`tests/physics.test.mjs`).

- **Grid:** 25 × 18 particles (24 × 17 cells, ~27 px per cell on a 660 px sheet). Units are CSS pixels; x right, y down, z towards the viewer; the pad is z = 0.
- **Integrator:** position Verlet with **XPBD** constraints, solved with _many substeps and one iteration each_ (16 per frame). This follows Macklin et al., ["Small Steps in Physics Simulation"](https://mmacklin.com/smallsteps.pdf) (SCA 2019), and the XPBD formulation in Macklin, Müller & Chentanez, ["XPBD"](https://matthias-research.github.io/pages/publications/XPBD.pdf) (2016), which makes stiffness independent of the iteration count.
- **Stretch and shear:** structural constraints are inextensible (compliance 0) and the diagonals nearly so (`shearCompliance` 2e-6; 1e-7 made a sheet held by its corner shake). Paper does not shear; fabric does.
- **Bending: curvature constraints.** Every run of three particles along a row or column carries the linear constraint `C = p[i-1] − 2 p[i] + p[i+1]` (zero on the flat sheet), solved per axis with gradient (1, −2, 1) and compliance `bendCompliance`. This is a discrete form of the isometric bending energy of Bergou, Wardetzky, Harmon, Zorin & Grinspun, "A Quadratic Bending Model for Inextensible Surfaces" (SGP 2006), which is linear in positions for a flat rest shape. Unlike the usual skip-one distance "bend" springs (used before 2 Nov), it resists bending from the very first degree, so the sheet makes the large smooth curls of paper instead of the small wrinkles and sheen of cloth. They also act across the binding row. A version that skipped them there (to make the perforation a hinge) let the first row of cells flip over the binding, mirrored, which every distance constraint accepts: the sheet looked twisted and enlarged. A test now checks no cell ever faces away during a sideways partial tear.
- **Buckling:** a sheet lying exactly flat on z = 0 is perfectly symmetric, so when a sideways pull compresses it nothing starts it buckling and it squashes in-plane. While held and attached, a compressed pair of particles still on the pad gets a nudge of at most 1.5 px towards the viewer (`buckle`); the constraints then buckle it physically. (An unbounded push ballooned the sheet 280 px towards the viewer.)
- **Pad contact:** particles cannot go behind z = 0; contact applies friction. A small `wallLean` component of gravity presses the attached sheet against the pad so it settles flat.
- **Grab:** a grab within `edgeSnap` (2) cells of a side or the bottom takes the edge particle itself, as fingers pinch the edge; grabbing one cell inside left a loose flap that folded into a knot. The grabbed particle is kinematic and placed exactly under the pointer while the paper can reach it (the WebGL camera maps the z = 0 plane 1:1 to CSS pixels). Pointer moves are interpolated across substeps. The grab lifts towards the viewer in proportion to drag distance (`liftPerPixel`, capped by `maxLift`).
- **Reach and load:** for every intact binding point the simulation measures the **load**, how far the hand (pointer) is beyond the paper's reach from that point (`|hand − pin| − restDistance`, px). A mouse has no force, so this pull distance stands in for force. The grabbed point may go past reach only by a soft `give` (`give · tanh(load / give)`), so a hard pull shows as the sheet holding back. When over-reaching, **lift is given up first** (paper pulled away from its binding goes taut) and only then is the target pulled back along the line to the most loaded binding point.
- **Fracture while held:** a binding point whose load exceeds its threshold accumulates damage, mostly in proportion to _how much further the hand pulls_ (`pullGain`) plus a slow creep while held still (`creepRate`); it fails at damage 1. The threshold is `tearLoad` × the point's strength (`1 ± strengthJitter`, seeded per date so each sheet tears a little differently but reproducibly), × `edgeTip` at the two outer points, × `crackTip` next to an already broken point (stress concentration at the crack tip). So starting a tear takes a firm pull, running it along the binding takes much less, and it advances as you pull and nearly stalls when you stop. This "damage accumulates under overload" approach follows the phenomenological model of Lejemble et al., ["Interactive procedural simulation of paper tearing with sound"](https://hal.archives-ouvertes.fr/hal-01206764) (MIG 2015).
- **Fracture when let go:** a part-torn sheet hangs from its remaining binding. Only the solver's strain on the binding (`tearStrain`, `strainRate`) can break it then, which gravity alone does not reach unless it was released at least half torn (`assistFraction`; the threshold then drops to a quarter).
- **Held after tearing off:** the sheet hangs from the hand, lifted `holdLift` off the pad, and follows the pointer through a 25 ms low-pass so uneven pointer-event timing does not shake it; `holdDamping` calms its swing.
- **Throw:** on release, the sheet takes the hand's smoothed velocity, capped at `maxThrow`, and keeps only 30 % of its internal wobble, so it goes where the hand went rather than wherever stored stretch flings it.
- **Falling:** after detaching, `wallLean` is switched off and quadratic air drag acts along each particle's normal (`airDrag × v_n²`). Drag along the normal, not the velocity, is what makes a falling sheet glide sideways, tilt and flutter instead of dropping.
- **Cost:** ~0.47 ms per 60 Hz frame on Apple Silicon (measured by the unit test). It only runs while a sheet moves.
- **Stability note:** with near-rigid shear, `bendCompliance` above ~1e-4 makes the held sheet explode. Stay at or below 4e-5.

### First hand test (2 Nov 2026) and what changed

The owner tried the first physical version with a mouse. Each complaint, the cause found and the fix:

| Complaint                                                    | Cause                                                                                                                                                                          | Fix                                                                                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tears too easily                                             | Damage came from solver strain, which any downward pull produced at once; once started it ran to the end on its own. Measured: first break after 28 px of pull, done by 85 px. | Load-based fracture with soft reach (above). Now first break ≈ 70 px, full tear ≈ 150 px straight down or ≈ 270 px down and across; stops when you stop. |
| Feels silky, like fabric, not stiff paper                    | Skip-one distance springs barely resist small bends, so the sheet wrinkled; shading exaggerated the wrinkles.                                                                  | Curvature constraints, near-rigid shear, narrower matte shading.                                                                                         |
| Torn sheet vibrates while held                               | It hung from a single kinematic point that jumped with each pointer event, lying on the pad plane (contact chatter).                                                           | Low-passed hand, `holdLift`, `holdDamping`. A test now checks a held sheet doesn't shake.                                                                |
| Weird shadows                                                | The shadow was drawn wherever the sheet went, even far below the pad, darker the higher the paper.                                                                             | Shadow clipped to the pad, softer, fading with height and gone 0.3 s after tearing off.                                                                  |
| Paper sometimes translucent                                  | The back face showed the front's ink, mirrored.                                                                                                                                | The back is plain opaque paper.                                                                                                                          |
| Thrown sheet flies off oddly and gets cropped                | Release velocity came from the last substep of the grabbed point plus stored stretch; the window edge cut the sheet hard.                                                      | Smoothed, capped throw; the sheet fades out within 22 px of the window edge.                                                                             |
| Settings (and so Paper sound) couldn't be opened             | Native: the header's button rectangles failed to cast to `[[Double]]`, so every header click started a window drag.                                                            | Read each value as `NSNumber`. Sound is still off by default for new installs.                                                                           |
| (Found while testing) a tear is cancelled mid-pull           | Any `visibilitychange` to hidden settled the tear at once, even a momentary one.                                                                                               | Settle only if the window stays hidden 600 ms.                                                                                                           |
| **Second hand test:** after one tear, the next sheet "hangs" | The controller stepped only one simulation: grabbing the next sheet while the last was still falling froze it in hand, and the falling sheet's end stopped the loop.           | Two simulations run and draw at once (`tear.js`, two mesh slots in `tear-view.js`); a controller test drives two tears back to back.                     |
| The torn corner crumples into a knot                         | Corner grabs landed one cell inside the corner; the loose flap folded.                                                                                                         | `edgeSnap`, plus the bounded `buckle` nudge for sideways pulls.                                                                                          |
| Mid-tear, the sheet looks twisted and enlarged               | The first row of cells flipped over the binding (the hinge), mirrored.                                                                                                         | Curvature constraints act across the binding; a no-flip test.                                                                                            |
| A full tear needs more room than the window has              | Only ~140 px of window lies below the pad; the first-hand-test tuning needed 150–270 px.                                                                                       | `tearLoad` 60 → 45, `pullGain` 2 → 3: first break ≈ 45 px, torn off ≈ 100 px straight down, ≈ 200 px down and across. Still stalls when you stop.        |

### Tuning table

All values live in `PAPER_DEFAULTS`. Change one at a time and run `npm test` (the physics tests encode the contract above). For live tuning in the browser preview, set `window.DAYLEAF_PAPER = { tearLoad: 80 }` in the console; the next grab uses it. Set `window.DAYLEAF_DEBUG = {}` and `window.DAYLEAF_DEBUG.sim` is the live simulation of the sheet in hand (positions, binding state), useful from a review-copy probe.

| Parameter                  | Now        | Raise it to…                                            | Lower it to…                             |
| -------------------------- | ---------- | ------------------------------------------------------- | ---------------------------------------- |
| `tearLoad`                 | 45 px      | need a longer, firmer pull before anything gives        | make the binding give at a light tug     |
| `pullGain`                 | 3          | tear more of the binding per pixel pulled (quicker zip) | need more pulling to run the tear across |
| `creepRate`                | 0.6        | let a held tear keep creeping                           | make a held tear stop dead               |
| `crackTip`                 | 0.35       | make the tear front harder to run (less "zip")          | make it run away once started            |
| `edgeTip`                  | 0.8        | let tears start anywhere                                | make tears start at the corners          |
| `strengthJitter`           | 0.3        | make tears stutter (stick-slip) more                    | make tears smoother and more uniform     |
| `give`                     | 22 px      | let the sheet follow a hard pull further                | make it hold back harder                 |
| `lockedGive`               | 28 px      | let today's sheet give more on a tug                    | make it feel firmer                      |
| `liftPerPixel` / `maxLift` | 0.4 / 0.25 | lift the corner towards you more (stronger 3D curl)     | keep the sheet flatter                   |
| `bendCompliance`           | 1.2e-5     | softer, floppier paper (stay ≤ 4e-5)                    | stiffer, card-like paper                 |
| `holdLift` / `holdDamping` | 0.12 / 4   | hold the torn sheet further off the pad / calmer swing  | closer to the pad / livelier swing       |
| `maxThrow`                 | 1600 px/s  | allow harder throws                                     | keep throws gentle                       |
| `airDrag`                  | 0.0011     | floatier fall with more flutter                         | heavier, faster fall                     |
| `gravity`                  | 2400 px/s² | snappier fall                                           | slower, dreamier fall                    |
| `assistFraction`           | 0.5        | require more of the tear before it self-completes       | finish the tear sooner after release     |

## Look (`src/tear-view.js`, `src/sheet.js`)

- **At rest there is no WebGL.** The sheet, the sheet below it and the stub fringe are 2D canvases drawn once at device resolution. The WebGL renderer is created when the pointer first enters the sheet (so it is ready before the click), draws a full-window transparent overlay only while something moves, and is destroyed 20 s after the last tear, returning its GPU memory.
- **Seamless swap:** the custom shader is normalised so a flat sheet facing the viewer is shaded exactly 1.0, identical to the 2D canvas. The 2D top sheet is hidden only once the overlay has drawn.
- **Lighting:** Lambert-style from the upper left (`LIGHT`) in a narrow range (0.78–1.06): calendar paper is matte, and strong light and dark bands read as fabric sheen. The **back** of the sheet is plain, opaque warm paper (showing the front's ink through it read as translucent in the first hand test).
- **Shadow:** the same mesh flattened onto the pad, offset away from the light in proportion to height, strongest when slightly lifted and fading as the paper rises further (a higher shadow is softer and spread). It is clipped to the pad, since the page around it is much further back, and fades out within 0.3 s of the sheet tearing off.
- **Window edges:** the sheet fades out within 22 px of the window edge, so a thrown sheet leaves softly instead of being cut off.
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

- `npm test` covers tear direction, pointer pinning, the locked sheet (never tears, settles flat), small tugs, self-completion after release, falling, the firm start, stalling when you stop, a held sheet not shaking, the throw, no folding or squashing on sideways pulls, no flipped cells, and per-frame cost. `tests/tear-controller.test.mjs` drives the real controller with DOM stubs: two tears back to back, and back to rest with no animation loop.
- In the browser: `npm run build`, then `python3 -m http.server 8765 --directory dist` (or the `calendar` entry in `.claude/launch.json`). Tune live with `window.DAYLEAF_PAPER`. Note: a hidden or background browser tab throttles `requestAnimationFrame`, so animations pause unless the tab is visible.
- In the Mac app, see the review-copy technique in [AGENTS.md](../AGENTS.md) for automated checks. Real-hand checks still needed: trackpad versus mouse, slow versus fast pulls from both corners, throwing a detached sheet, peek on today's sheet, sound levels, and haptics.

## Known gaps

- The binding is one row of points; there is no fracture _inside_ the sheet (no accidental rips across the page), and folds leave no creases.
- Tearing **upwards** (the other common motion on some pads) only tears if it strains the binding; there is no special handling.
- The grid is coarse for very large windows. 24 × 17 is plenty at desktop sizes; raise `cols`/`rows` with care, since cost grows linearly with constraints × substeps.
- Partially torn sheets are not persisted across restarts (they heal).
- Sound and haptics have not been tuned by ear or hand yet.
