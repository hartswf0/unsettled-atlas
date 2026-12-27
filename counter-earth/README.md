# Counter Earth

Open [the globe](./), [the stop](./#stop), [the aerial comparison](./#history), or [the road experiment](./#possible). All are static pages. Serve the repository root over HTTP and visit /counter-earth/. No build or API keys are needed. Run `node verify.mjs` with Node 24 for the deterministic checks.

## What stays fixed

The anchor is node 10642 in Perspectival Ground. The globe, aerial images and simulated route share its coordinates. The player can change the observation layer, solar time, aerial edition or trip order. Each local memory stores its own place, zoom, comparison setting, imagery edition and date of writing. The text remains in local storage. Replaying a view issues tile requests. The app never requests device location.

The observed layer polls the USGS and NWS every five minutes while visible. Public feeds and imagery require network access. USGS reporting coverage varies. The station is near Atlanta, not at the pin. The static texture is a composite. The estimated daylight is a model for flat ground. Publication and photography dates are distinct. The game’s street lines are generalized. New roads and the canopy are hypothetical. Do not use this for accessible navigation.

## Validation record

- Tested the original route graph with three travel profiles and both orderings. For the fourth southbound wheelchair trip, north first leaves 160 m and south first reaches the pin. In the other direction, south first leaves 130 m.
- Compared Wayback releases at zoom 17 against the individual metadata records in [SOURCES.txt](SOURCES.txt). Tested current and archived tiles at zooms 3, 15, 17 and 19.
- Reviewed the globe, solar illumination, local note retention after reload, route handoff and aerial comparison in Chrome at portrait widths of 360, 390, 393 and 412 CSS pixels across the test sessions.
- Independent review found missing detail during descent, label collisions at wider scales and unclear imagery sides. The camera now requests intermediate and destination tiles on departure. Short route labels collapse at distance. Both sides of the comparison are labeled. The original trip choices are carried into the study.
- The 400 × 500 projection test covers 41,994 valid rays across both hemispheres, the date line and the transition to Mercator. This checks the mathematical round trip, not photographic position accuracy.
- Browser timing was irregular even with a blank animated canvas. Hardware phone performance, mobile gestures on physical devices and continuous global image coverage remain unverified.

The three adapted tools in the original [Short](https://www.youtube.com/shorts/T-M4bjF31MQ) were ARGOS Atlas, SunCalc and World Imagery Wayback. Public environmental signals, private testimony and reversible street scenarios are the subjects here.
