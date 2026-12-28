# Downriver

An interactive episode of The Missing Span in Unsettled Atlas. Open index.html in a WebGL browser. No API, location, camera or login is needed. The earlier cart, driver, wheelchair, walker, globe, history and film modes live in crossing.html.

Start with [Dam release](./#dam-release) for the hardest test. Run once without acting, then rewind to cast rings from the banks or deploy the barrier before the swimmers arrive. Restart to clear the intervention record. All six trials start paused with everyone in the river. See fall plays the collapse. Restart returns to the first rescue window. No one can leave by the deck, and rings become available after the last splash. Open Roll call to follow one person and compare the tally at the same instant without intervention.

## What is simulated

The fictional district uses metres and seconds. X is east, Y is up, Z is downstream. The bridge is centred on Z = 2. The dotted end marker is at Z = 40. A person going beyond it leaves observation. The simulation makes no claim about injury, survival or real emergency response.

- current.js runs at 60 Hz. Initial crowd mass loads one damped span mode. Water weakens the joint on a prescribed curve. Once the estimated demand exceeds capacity, two pinned halves rotate and lose support. Individual fall, advection, relative drag, lateral swim effort, energy loss and near-bank slowdown then govern each path.
- Swimmers with unequal strengths can reach each other. A shared direction and separation constraint couple them. Logs in the debris cases can separate them. If two connected swimmers reach a bank, both climb out. Rapid arrivals can overload the downstream line. These are simplified rules, not validated hydrodynamics. Decorative flecks and small background driftwood have no collision response.
- Deck and bank movement follow assigned paths. Reachability and individual decisions are abstractions. The rescue gear models a crew on either bank as a line anchor. The people handling the gear are off screen. A ring can attach after a short throw. Three lines can be active at once. The global barrier deploys once per trial.
- rescue.js stores actions and one-second checkpoints for the session. Rewinding keeps future actions until a new intervention replaces them. Replay repeats those decisions. Changing trials or reloading clears them.
- reach.js, swimmers.js and downstream.js produce the articulated display. Ground, lighting and trusses share the original model. The Three.js distribution is bundled with its MIT license. Natural Earth data in the earlier globe is public domain.

## Checks

From the repository root run `node tests/downriver.cjs`. The suite checks 72 runs across six presets. It verifies full crowd immersion before any bank arrival, crowd accounting, symmetric grips, finite positions, the boundary, the three-line limit, and replay from an intermediate state. The scripted line test deploys the barrier at the start and tries one available ring every 36 ticks from tick 260, targeting lower swim strength first. The interactive Ring shortcut also weighs downstream position, so other actions produce different totals.

In the Dam release comparison, 14 reach land unaided by the player and 13 pass the marker. The scripted rescue gets 21 ashore with 6 beyond. All 27 enter the water by 2.79 s. At 3.20 s the interactive view opens with all 27 swimming. The Rebuilt span trial now models a stronger joint weakened by deeper erosion.
