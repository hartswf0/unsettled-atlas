# Downriver

[Play Worst case](./?v=reach1#worst-case) in a WebGL browser. All seven trials open just after the whole crowd hits the water. See fall replays the collapse. Restart clears all interventions. The original three-traveler load tests and route history remain in crossing.html.

## Swim

Tap 38 m to jump to the first group crossing the marker. Choose Mara, Chair or a name in Roll call. Jump in stages you on the nearby bank and begins an assisted approach. Your swimmer wears a bright yellow vest and white helmet. Drag anywhere in the water or press WASD or the arrow keys for direct control. Down is downstream. Let go to drift. Tap a swimmer or Reach to aim again.

A short line takes hold on contact within 1.04 m. Swim sideways, or choose To bank for assistance. The stone walls force you along the river to the next open landing. Release drops the tow. After a landing you can jump from another location. While on shore, tap swimmers to throw rings or try the breakable barrier. Rewind to retry an intervention. A new input replaces later actions.

Mara wears violet. Her chair separates at water entry. Recover the wheelchair in a separate trip with Chair and Get chair. In this fictional scenario the wheelchair has a buoyant bag. Mara stays seated once ashore. The returning swimmer is separate from the count of people on the bridge.

## World and limits

The scene uses metres, seconds, east +X, up +Y, downstream +Z. The bridge centre is at Z = 2. Past 38 m is a cumulative count that includes people who later reach the bank. The 170 m net holds swimmers in the catch basin. They stay reachable, even after the first minute. The clock expands in minute increments as you play. The ledger compares the same time without player input. No injury, mortality or real emergency response is predicted. This is a fictional game.

The 60 Hz solver in current.js couples deck load, a damped joint, two rotating half spans, falling bodies, position-dependent current, drag, fatigue, paired grips, logs and taut tow lines. High walls occupy distances 48 to 80 m and 96 to 124 m. The channel slows into the basin. Swimmers can tire and drift or help each other ashore. The chair follows a separate simplified drift model. The rescuer can enter from either bank without travel between launches. Steering assistance, instant grip, the chair's flotation and the terminal net are game rules, not a model of real rescue technique.

rescue.js records actions and one-second checkpoints in memory. reach.js, downstream.js and swimmers.js display the shared state. Three.js is included under its MIT license. The earlier globe uses public-domain Natural Earth data.

## Reproduce

Serve the repository root with python3 -m http.server 8080 and open /missing-span/?v=reach1#worst-case. Run node tests/downriver.cjs from the repository root. The checks cover 84 seeded scenario and intervention combinations, replay, crowd accounting, pair symmetry, release and steering, water entry, landing constraints, net rescues and recovery of Mara and her chair on successive trips.

With no player actions, 18 of 27 pass 38 m in Worst case. At 30 seconds 16 are in the river. At 60 seconds 9 remain. The scripted recovery from Mara's crossing lands her at approximately 81 m and the chair at 124 m. Small changes to controls can change these results.
