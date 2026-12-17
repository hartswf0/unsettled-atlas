# Atlanta in motion

[Open the film map](https://hartswf0.github.io/unsettled-atlas/workshop/) · [Open the map alone](https://hartswf0.github.io/unsettled-atlas/workshop/#city) · [Go to the workshop desk](https://hartswf0.github.io/unsettled-atlas/workshop/desk/)

A street fills the frame in Vine City. The red thread ends at the neighborhood on a present-day map of Atlanta. Touch another circle to change the film. Touch the picture to see the whole frame with the source player controls. Drag the grip to reveal the map or the film. Swipe the film, or use the arrows to move between clips. Sound starts muted.

## Five clips from four records

| Open on the map | DLG record | Subject |
| --- | --- | --- |
| [July 1963](https://hartswf0.github.io/unsettled-atlas/workshop/#film-45420) | [WSBN45420](https://dlg.usg.edu/record/ugabma_wsbn_wsbn45420) | A household move in Buttermilk Bottom. Silent. |
| [August 8, 1968](https://hartswf0.github.io/unsettled-atlas/workshop/#film-55956) | [WSBN55956](https://dlg.usg.edu/record/ugabma_wsbn_wsbn55956) | A family in Vine City |
| [May 17, 1969 · 1](https://hartswf0.github.io/unsettled-atlas/workshop/#film-56197-1) and [2](https://hartswf0.github.io/unsettled-atlas/workshop/#film-56197-2) | [WSBN56197](https://dlg.usg.edu/record/ugabma_wsbn_wsbn56197) | Residents clean up Vine City |
| [March 18, 1975](https://hartswf0.github.io/unsettled-atlas/workshop/#film-02096) | [WSBN02096](https://dlg.usg.edu/record/ugabma_wsbn_wsbn02096) | A plan for Sweet Auburn |

WSB-TV Newsfilm Collection, Walter J. Brown Media Archives and Peabody Awards Collection, University of Georgia Libraries. The films stream from the Digital Library of Georgia using the media addresses in its IIIF manifests. No archive media files are included here. The catalog records give rights and citation information. The map crops each preview and cues a few seconds in. Full frame preserves the original aspect ratio. Seek to zero for the head of each clip.

The points refer to neighborhoods. They do not establish camera locations or historic boundaries. Buttermilk Bottom is approximate. Two years share one Vine City point. Leader lines connect displaced circles back to the same place. The thread records a viewing choice.

## A workshop in two moves

1. Touch the line under **Vine City** and compare the film, the catalog summary and the fixed AI draft. Some drafts make unsupported claims on purpose. Revise or withhold the draft. In the [workshop index](https://hartswf0.github.io/unsettled-atlas/workshop/desk/#clip-56197), search for **residents**. Who can the next reader find?
2. Touch **Somebody else’s road** in Midtown. Send a fourth traveler toward B, then put B first. Compare the routes. The [full simulation](https://hartswf0.github.io/unsettled-atlas/workshop/desk/#predict) lets a group predict the outcome, compare five rules, hold requests for review, save cases and export notes.

The route uses the existing Perspectival Ground simulation and a modeled wheelchair profile. It cannot establish whether a real route is accessible. The model is separate from the events in the films. Community review remains a proposal. This work reports no participant outcomes or endorsement.

The map and desk share a local notebook on the same origin. Changes leave the collection records untouched. The site sends no notes to a server. Use the desk to clear saved notes on a shared device. The desk guide offers a printable worksheet and a standalone offline exercise. Films and detailed contemporary map tiles require internet access.

## Implementation

One HTML file per experience, with no build step or API key. The film map uses the atlas’s built-in Atlanta geography from [Perspectival Ground](../pg/) and draws additional OpenFreeMap vector detail on canvas. Pan, pinch or scroll on the map. Press the arrow keys to change film, Space to pause, M for sound, F for full frame, Esc to return, + or − to zoom and 0 to recenter. Reduced motion and data saving limit automatic playback.

[OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Routing code © 2026 Watson Hartsoe, MIT. Font licenses are embedded.

Run the checks from the repository root with Node.js 20 or newer.

```sh
node tests/workshop.mjs
```
