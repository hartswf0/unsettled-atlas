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

## Live tracks and 3D

Open [planes](./#planes), [ships](./#ships), [cameras](./#cameras), or [3D Atlanta](./#3d). On Observed, tap a symbol or use the searchable lists. Dragging releases the camera. Resume follow centers the same target. The globe button pulls back to orbit. Clear removes a selection. Tap a camera preview to enlarge it. Hold the arrows or Forward to explore the local model. Street lowers the view and Rise restores it. Back to map or 2D returns to the aerial layer.

Everything is served by GitHub Pages. The browser reads the public feeds and tiles directly. No backend, API keys, location permission or camera permission are needed. The project is for noncommercial research. The data providers receive ordinary network requests for the areas or objects being viewed. The app keeps vehicle tracks in memory only. Notes are separate and remain on the device.

The lists include selected airline prefixes and regional marine feeds. Pins are thinned in screen space. An aircraft expires from the list after two minutes and a vessel after five. A selected stale fix is identified. The dashed projection uses reported speed and course for up to 45 seconds for aircraft and 90 seconds for ships. New fixes correct the displayed position. Reported points separated by more than six minutes have a gap in the track. Camera markers denote installations and the actual image is checked when opened. A clip can repeat. Images and database records can be delayed or inaccurate.

The 3D layer needs WebGL 2. Its buildings use mapped or estimated heights, with flat ground at street scale and a cutaway near the camera. Regional flight views load terrain. The vehicles are illustrative perspective markers over the ground track. Air altitude is a readout. The sea chart has a 100 m grid and rings around the last AIS position. This view is for exploration only.

### Mobile review

- Tested 393 × 806, 360 × 667 and 412 × 850 Chrome frames. Opened the Piccadilly Circus clip and selected live aircraft and ships from the globe and directories.
- The first independent test exposed a below-ground view in Atlanta and an obstructed view in London. Flattening the local base and cutting away near buildings passed the second independent Street, Forward and Rise tests at both sites.
- An implausible inland AIS report prompted a geographic and speed filter. No water mask or independent location verification is implied.
- Checked moving DAL740 and Baltic Princess in 3D. Corrected the coordinate type in the camera distance check and watched the aircraft stay centered through a position update. Ground views can be sparse over oceans. Hardware phone performance and every coverage area remain untested.

## Drive to the study

Open [Drive Atlanta](./#drive). Hold GO until the car parks at the shelter, then tap **Enter At the Stop**. Release and press GO again to drive past. At another location choose Drive here in Observed. The car starts on a nearby mapped road, with the selected point fixed at the time you leave the globe. Map returns to the car's coordinates. Resume follow returns to the tracked object. Ships use the sea chart while locked.

Hold the arrows to steer and REV to brake and reverse. A keyboard also works with the arrow keys or WASD. Drag to orbit the car, tap Above for a high view or tap the minimap for the neighborhood and your trail. Reset restores the start pose. Note adds a pin to Remembered. Notes survive the drive on this device. The car and route trace last for one drive.

The local world uses OpenFreeMap vector tiles at zoom 14, a tangent plane scaled at the selected latitude, and a bounded 688 m square for the car. Roads must be within 210 m of the selected point. Sparse tiles, water, unavailable data or missing WebGL 2 can prevent entry. Return to the map to choose a new area. The ground is level, with modeled road widths, crosswalks, trees, building finishes and a hypothetical bus shelter. Buildings use mapped footprints and reported or estimated heights. Traffic rules, individual storefronts and actual curb conditions are outside the model. This is a study, not a navigation tool.

### Validation

- Tested the 393 px Atlanta approach, parking, steering away, note editor, overhead view and handoff to the study. Tested 360 px Piccadilly camera to car to map. Checked the coordinate conversion against decoded street tiles in both cities.
- An independent playtest exposed lost travel time on slow frames. Input changes now advance the same clock as rendering. A ten-second straight run in the deterministic test covers 123.16 to 123.18 m across 0.5 to 120 frames per second. These are synthetic time steps, not measured device frame rates. The reviewer repeated the approach with one 4.5 second press and opened the study.
- Rechecked the parked car after initializing suspension acceleration and tested wall contact, reverse, steering, parking assist and local coordinates across the date line. The browser test used mobile-sized frames. Physical phone performance and simultaneous multi-touch remain unverified.
