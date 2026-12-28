# Counter Earth

Open [the globe](./), [the stop](./#stop), [the aerial comparison](./#history), or [the road experiment](./#possible). All are static pages. Serve the repository root over HTTP and visit /counter-earth/. No build or API keys are needed. Run `node verify.mjs` with Node 24 for the deterministic checks.

## Orbit to the Baltic

Tap **Follow** or a yellow aircraft, then **Enter cockpit**. Pinching closer also works. **Drop to harbor** follows the camera across the globe to a parked car on Helenankatu in Helsinki. Hold **GO** for about 16 seconds to drive to Linnanlaituri. The car brakes at the gate. The arrows and reverse take over steering and turn off the assisted approach. A restart appears if you steer away.

At the pier, tap the labeled vessel or **Board**. A second vessel with reported speed may be offered alongside a stationary ferry. If there is no recent local ship report, the labeled local launch is a model. **Return to car** brings you back to the same parking spot. Pull away from a ride to see the available track. The upper-left globe pulls out to orbit. Drag to look around. Use the wheel, pinch, or plus and minus to adjust distance.

All of these movements use one Three.js scene, one globe and one camera. The scene uses metres, with local east, up and south axes at each geographic anchor. The view travels along spherical arcs, with logarithmic changes of range. The ground shader combines Blue Marble and streamed Esri imagery at up to seven levels. The Helsinki approach is included in the initial site files. Its local map is derived from the OpenFreeMap vector tiles credited in quay-data.js. Buildings, markings, water, controls, cabins and vehicles are illustrations. The models represent classes of vehicles. This is not a navigation product.

**Drop here** looks for roads under a flight while the view stays live. **Places** accepts latitude, longitude. These drives stream small districts and can stop at missing tiles, coastlines or obstructions. The guide to the pier starts in Helsinki, regardless of the aircraft's location. It does not compute a road route from arbitrary coordinates. Where an offshore vessel is offered, the camera travels to its reported or estimated position. Public observations can arrive late, be missing or contain errors. The simulator caps estimates at 45 seconds in the air and 90 at sea and labels their age. It does not invent a route through gaps.

### Checks on the continuous journey

- A 393 × 814 browser run followed FIN1NX, entered the cockpit, descended to Helsinki, drove 195 m and boarded SUOKKI. A separate landscape run descended below FIN7WB to Kehä III. Observed updates changed the reported speed and heading of KOKAR.
- Independent review at 360 × 667 found the pier kiosk blocked the ship. After raising the camera and aiming it toward the berth, the reviewer confirmed the boat and car were visible, boarding worked and the return preserved the parking spot.
- Node checks cover the approach and braking at five time steps, geographic camera endpoints, heading wrap, the date line and the remaining lateral distance in a direct harbor descent. The road test uses map geometry. The browser drive also includes the placed objects.
- The hosted site requires WebGL 2 and network access. Image detail can arrive behind the camera movement. Real phone performance and uninterrupted traffic coverage are unverified.

## Earlier field atlas

[Open the four evidence layers](./evidence.html) for the historical imagery, memory and At the Stop tools. The controls and validation notes below describe that edition.

The globe, cockpit, deck, street, cameras and At the Stop share the bottom travel controls. Fly and Sail choose a reporting flight or vessel if available. Near the initial globe the flight search favors Atlanta. Tap the vehicle name to select another. Cameras recalls the last public view. Tap it again to browse. The list icon always opens the full directory on the globe.

A dot marks each saved view. Returning to a ride reuses its seat and the latest available report. Both tracks collect reports while the tab is visible. Drive resumes the parked car with its trail, heading and distance. Drive here, Drive below and Drive ashore start a new drive when a road loads. The P on the map marks the parked car. These choices last until you reload.

## What stays fixed

The anchor is node 10642 in Perspectival Ground. The globe, aerial images and simulated route share its coordinates. The player can change the observation layer, solar time, aerial edition or trip order. Each local memory stores its own place, zoom, comparison setting, imagery edition and date of writing. The text remains in local storage. Replaying a view issues tile requests. The app never requests device location.

The observed layer polls the USGS and NWS every five minutes while visible. Public feeds and imagery require network access. USGS reporting coverage varies. The station is near Atlanta, not at the pin. The static texture is a composite. The estimated daylight is a model for flat ground. Publication and photography dates are distinct. The game’s street lines are generalized. New roads and the canopy are hypothetical. Do not use this for accessible navigation.

## Validation record

- On the shared dock test, UAE238 resumed in the cockpit after boarding FINLANDIA. A 32 m drive resumed at the same coordinates and distance. The Piccadilly Circus clip opened from the car. At the Stop led back to the car on 10th Street Northwest.
- An independent 360 × 667 check confirmed the revised cockpit readouts and compass clear the controls. In 812 × 375 landscape the ride controls move to the sides. A second chart check switched from 140 reported flight fixes to a single reported ship fix.

- Tested the original route graph with three travel profiles and both orderings. For the fourth southbound wheelchair trip, north first leaves 160 m and south first reaches the pin. In the other direction, south first leaves 130 m.
- Compared Wayback releases at zoom 17 against the individual metadata records in [SOURCES.txt](SOURCES.txt). Tested current and archived tiles at zooms 3, 15, 17 and 19.
- Reviewed the globe, solar illumination, local note retention after reload, route handoff and aerial comparison in Chrome at portrait widths of 360, 390, 393 and 412 CSS pixels across the test sessions.
- Independent review found missing detail during descent, label collisions at wider scales and unclear imagery sides. The camera now requests intermediate and destination tiles on departure. Short route labels collapse at distance. Both sides of the comparison are labeled. The original trip choices are carried into the study.
- The 400 × 500 projection test covers 41,994 valid rays across both hemispheres, the date line and the transition to Mercator. This checks the mathematical round trip, not photographic position accuracy.
- Browser timing was irregular even with a blank animated canvas. Hardware phone performance, mobile gestures on physical devices and continuous global image coverage remain unverified.

The three adapted tools in the original [Short](https://www.youtube.com/shorts/T-M4bjF31MQ) were ARGOS Atlas, SunCalc and World Imagery Wayback. Public environmental signals, private testimony and reversible street scenarios are the subjects here.

## Ride a live track

[Board a flight](./#cockpit) near Atlanta or [board a moving ship](./#deck). The quick links select a reporting vehicle and open the exterior camera. To select one yourself, tap a marker on the globe or use the list icon. The 3D map button still opens the terrain or sea chart.

Drag to orbit, pinch or use + to move in, or tap Enter cockpit or Go on deck. Drag again to look around. Route shows reported positions and a short dashed estimate. Flight history is requested by aircraft code and checked against the callsign. Ship reports accumulate during the session. No trip is generated to fill a gap. A fresh selection can have just one fix. Report age, unavailable coverage and held estimates are displayed in the ride.

The jet, cargo ship, passenger ship and ferry represent vehicle classes. They are not views from physical onboard cameras. Instruments use reported values where available. Airborne scenery uses a local curved surface with Esri imagery and approximate height above a sea-level reference. The model uses an illustrative height if altitude is unavailable. Ship scenery uses OpenFreeMap water polygons, raised shoreline imagery and an animated sea. Light, waves, attitude and wake are modeled, independent of weather. Map tiles and feeds load directly in the browser.

Tap Drive below or Drive ashore to keep the current coordinates for the landing. Tap a location on the Route chart to land anywhere on it. [Choose another landing](./#land) by tapping the globe and choosing Drive here. Coordinates are also supported, e.g. [Williams Street](./#drive=33.780574,-84.390944). Car travel releases the moving camera. Return to the map and resume follow to rejoin the live track.

### Ride verification

- Followed DAL2765 through a telemetry update and a 103-fix route, entered its cockpit and reached Cornelius Avenue in the car. Inspected the cockpit gauges and chart of DAL875, then selected an Oklahoma drop on the route map.
- Checked a two-fix Viking Glory AIS track against its dashed estimate. Independent review of FINNSTAR covered the deck, route and landing on Veturinkuljettajankatu. The repeat test confirmed the chooser combines both vessel feeds and the chart falls back to a clean grid offshore.
- Drove over 420 m along Williams Street past the previous boundary. Automated checks cover the antimeridian, reporting gaps and continuity of the street origin. Browser frames were 393 × 810 and 360 × 667. Hardware phone gestures and rendering speed are unverified.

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

Hold the arrows to steer and REV to brake and reverse. A keyboard also works with the arrow keys or WASD. Drag to orbit the car, tap Above for a high view or tap the minimap for the neighborhood and your trail. Reset restores the current neighborhood checkpoint. Note adds a pin to Remembered. Notes survive the drive on this device. The car and route trace persist across view changes until a new drive starts or the tab reloads.

The local world uses OpenFreeMap vector tiles at zoom 14, a tangent plane scaled at the selected latitude, and a rolling 688 m square for the car. At 224 m from the origin on either axis the next neighborhood loads. Reprojection preserves the car position, odometer, steering and trail. Decoration can change as tiles switch. An unavailable tile or an obstruction can pause travel at the boundary. Roads within 210 m allow direct entry. Otherwise a bounded search offers up to four verified road locations within 100 km. This search may miss minor roads and does not establish whether a public route to shore exists. Sparse tiles, open ocean, unavailable data or missing WebGL 2 can prevent entry. Choose on map lets you move the landing. The ground is level, with modeled road widths, crosswalks, trees, building finishes and a hypothetical bus shelter. Buildings use mapped footprints and reported or estimated heights. Traffic rules, individual storefronts and actual curb conditions are outside the model. This is a study, not a navigation tool.

### Validation

- Tested the 393 px Atlanta approach, parking, steering away, note editor, overhead view and handoff to the study. Tested 360 px Piccadilly camera to car to map. Checked the coordinate conversion against decoded street tiles in both cities.
- An independent playtest exposed lost travel time on slow frames. Input changes now advance the same clock as rendering. A ten-second straight run in the deterministic test covers 123.16 to 123.18 m across 0.5 to 120 frames per second. These are synthetic time steps, not measured device frame rates. The reviewer repeated the approach with one 4.5 second press and opened the study.
- Rechecked the parked car after initializing suspension acceleration and tested wall contact, reverse, steering, parking assist and local coordinates across the date line. The browser test used mobile-sized frames. Physical phone performance and simultaneous multi-touch remain unverified.
