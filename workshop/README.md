# What the Street Can Hold

[Watch the projection](https://hartswf0.github.io/unsettled-atlas/workshop/#museum) · [Play the map](https://hartswf0.github.io/unsettled-atlas/workshop/) · [Unfold the world](https://hartswf0.github.io/unsettled-atlas/workshop/#world) · [Browse the sources](https://hartswf0.github.io/unsettled-atlas/workshop/#sources)

In Vine City a man lifts a load toward a truck. A second man reaches down. Cut to a family moving out of a condemned house in Buttermilk Bottom. A crib goes up a ramp.

**Carry** holds those two gestures together. The first scene is a neighborhood cleanup in 1969. The second is a household move in 1963. Six years run backwards in that cut. What would it take to know who got to decide what left each street?

## A short screening

Play [the two trucks](https://hartswf0.github.io/unsettled-atlas/workshop/#edit=truck.0.4~crib.0.4). Let the cut list appear. Select **Restore** and look at the children beside the ramp. What did the extra nine seconds give them time to do?

Try [the mayor and the porch](https://hartswf0.github.io/unsettled-atlas/workshop/#edit=mayor.0.4~interview.0.4) with sound. The two speakers were filmed nine years apart. A cut can make one seem to answer the other. Open either caption for the uncropped film, its date and the archive’s description. Try reversing the order. Which speaker gets the last word? Who gets a complete sentence?

Both pairings are editorial proposals. The sound comes from the original films where available. The words on screen are editorial captions. They do not transcribe speech.

## Play and edit

- Touch a verb to choose the next shot immediately. Let the film run to yield the choice to the automatic editor. It favors the less recently seen shot among the two available choices.
- Tap a street to roll again. Swap dice to exchange the gold and blue rolls. Change **On foot** to **Wheelchair** or **Car** to keep both rolls and change the traveler. The solid path shows how far the model got. Dots show what it missed.
- Hold the picture to see the whole frame. Tap the sentence to examine the record, play beyond the excerpt or compare all three travelers. Drag and pinch the streets. Double tap to recenter.
- Open **Cuts** to reorder or remove a shot, replay the sequence, compare travelers or restore every excerpt’s full selected window. In **Choose a shot**, touch a verb to inspect it. I or II assigns it to a die. Reordering recomputes travel from the new predecessor.
- **Save cut list** exports the intended edit, including the timecodes, rolls, source records, locations and simulated routes. This file contains no footage. **Copy replay link** encodes up to 24 shot IDs, profiles and rolls. These timings describe a proposed sequence. You can always cut away earlier.
- The Atlas name opens the world. Drag its faces to fold or unfold it. In the automatic presentation, the world returns between groups of five shots.

The [museum view](https://hartswf0.github.io/unsettled-atlas/workshop/#museum) starts with the two trucks and a four. After the first cut the dice take over. Touch the projection to play. On a keyboard use **J** for museum mode, **F** for full screen, **M** for sound, **H** to hide lettering, **Space** to pause, **W** for the world, **T** for the traveler, **R** to roll, **D** to swap, **←** or **→** to choose and **E** for Cuts. Reduced motion or data saving starts the interactive view paused. The film needs an internet connection. The archive may take several seconds to seek.

## What the roll changes

The map uses [Perspectival Ground](../pg/) with 16,214 nodes and 20,585 links. Each die funds one of two possible trips. A pip gives 300 effort units. The original game’s affordability rule admits the first edge even when that edge alone overspends the roll. A ladder means at least 300 model meters per pip. A chute means at most 130. These labels summarize what happened. They make no further change to the edit.

Every new shot starts at its own neighborhood. The projected trip from the previous neighborhood sets the duration. Divide the distance covered by the modeled route length plus any gap to the destination node. Give the shot six seconds and that fraction of its remaining time. Cap the result at the window length. An opening shot and a move within the same neighborhood play the whole selected window. A cut can cross a gap the traveler could not.

From Vine City to Buttermilk Bottom, a four gives the following edit of the same 17 seconds.

| Traveler | Meters traveled | Modeled route in meters | Seconds shown |
| --- | ---: | ---: | ---: |
| On foot | 824 | 4,820 | 7.9 |
| Wheelchair | 663 | 3,220 | 8.3 |
| Car | 2,320 | 3,337 | 13.6 |

The wheelchair model travels less far and gets more time than the walker. Each profile snaps to the nearest junction it can use. That changes where the trip begins and how much ground counts as the whole trip. **Why should that denominator determine how long a family stays visible?** Try the same roll under **Cuts → Same dice, different traveler**. Then restore the missing time. The choice of a six-second floor is also open to challenge.

The neighborhood points, the locations of subjects and the camera positions have different levels of certainty. See the notes in [cuts.json](cuts.json). The street model is contemporary. It cannot establish historical journeys, who made a trip or whether a street is accessible today. The film mask and street layer share the triangle grid of [Icosa World](../icosa-world.html). Its Dymaxion-inspired net places all six neighborhoods on face 02. The world layer uses Natural Earth data.

## How to source a shot

The [source ledger](cuts.json) contains 15 timecoded windows from 12 streams in nine WSB-TV records. Open the catalog entries before choosing a shot.

| Neighborhood | Record | Look for |
| --- | --- | --- |
| Vine City | [56197](https://dlg.usg.edu/record/ugabma_wsbn_wsbn56197) | Two reels of a cleanup, including the truck and a car lifted from the street |
| Vine City | [49730](https://dlg.usg.edu/record/ugabma_wsbn_wsbn49730) | Residents discussing housing |
| Vine City | [55956](https://dlg.usg.edu/record/ugabma_wsbn_wsbn55956) | The plants on a porch |
| Buttermilk Bottom | [45420](https://dlg.usg.edu/record/ugabma_wsbn_wsbn45420) | A family moving, silent. The record leaves the street uncertain |
| Sweet Auburn | [02096](https://dlg.usg.edu/record/ugabma_wsbn_wsbn02096) | A street sign and the mayor’s announcement |
| Summerhill | [60448](https://dlg.usg.edu/record/ugabma_wsbn_wsbn60448) | Interviews and street views on three streams |
| Summerhill | [51605](https://dlg.usg.edu/record/ugabma_wsbn_wsbn51605) | An official discussing Summerhill and Mechanicsville |
| Techwood Homes | [38077](https://dlg.usg.edu/record/ugabma_wsbn_wsbn38077) | The housing project sign and paths. The title and date field disagree |
| Dixie Hills | [51655](https://dlg.usg.edu/record/ugabma_wsbn_wsbn51655) | A view down into a courtyard, silent |

1. Search the [Digital Library of Georgia](https://dlg.usg.edu/) for a place name and WSB-TV. Read the catalog description, date, location, attribution and rights. Copy the record number with leading zeroes.
2. Run the lookup below with Node 20 or later. It follows the video annotations of the record’s [IIIF Presentation manifest](https://dlg.usg.edu/record/ugabma_wsbn_wsbn56197/presentation/manifest.json). A record can have more than one numbered canvas. Copy the actual video URL for the one you watched. File naming conventions vary.
3. Watch before and after the proposed window. Mark the in and out points in seconds from the stream’s beginning. Check the sound. Record where the catalog places the scene and what you are inferring. Use an existing neighborhood reference unless another one can be justified.
4. Add the source fields and a shot to `workshop/cuts.json`. Keep the ID lowercase and stable. Give the action a verb, a short observation and one question the shot leaves open. Provide two next shot IDs. Add an incoming cut from an existing shot so the new film is reachable.
5. Sync the ledger, run both checks and watch the shortest version. Try it in the uncropped source player, too. A face or gesture that vanishes in a short cut may be central to the event.

```sh
node workshop/sources.mjs WSBN56197
node workshop/sources.mjs --sync
node workshop/sources.mjs --check
node tests/projection.mjs
node tests/workshop.mjs
```

The optional `node workshop/sources.mjs --audit` contacts the archive to compare the ledger with current manifests. The other checks run offline. The film map is a single HTML file with the score embedded. It requires no account, keys or build tools to play. GitHub hosts the player and the edit instructions. The films stream directly from the archive. The interactive projection keeps the last 24 shots in the current tab until reload. It sends no edits to the archive.

**Credits and limits.** WSB-TV Newsfilm Collection, Walter J. Brown Media Archives and Peabody Awards Collection, University of Georgia Libraries. Digital Library of Georgia. [In Copyright](http://rightsstatements.org/vocab/InC/1.0/). Henry W. Grady College of Journalism and Mass Communication (Athens, Ga.). Each source links to its own rights and citation information. Public exhibition clearance has not been established. The museum view is a design prototype. Community review is proposed. No participant responses or endorsements are claimed.

[OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Atlas code by Watson Hartsoe. The font licenses are embedded.

## Earlier work

[First film map](https://hartswf0.github.io/unsettled-atlas/workshop/screening.html) · [Map alone](https://hartswf0.github.io/unsettled-atlas/workshop/screening.html#city) · [Workshop desk](https://hartswf0.github.io/unsettled-atlas/workshop/desk/) · [Field study](https://hartswf0.github.io/unsettled-atlas/field-study/)

The first map and the desk retain their existing local notebook and the two exercises below.

1. On the first film map, touch the line under **Vine City** and compare the film, the catalog summary and the fixed AI draft. Some drafts make unsupported claims on purpose. Revise or withhold the draft. In the [workshop index](https://hartswf0.github.io/unsettled-atlas/workshop/desk/#clip-56197), search for **residents**. Who can the next reader find?
2. Touch **Somebody else’s road** in Midtown. Send a fourth traveler toward B, then put B first. Compare the routes. The [full simulation](https://hartswf0.github.io/unsettled-atlas/workshop/desk/#predict) lets a group predict the outcome, compare five rules, hold requests for review, save cases and export notes.

The route uses the existing Perspectival Ground simulation and a modeled wheelchair profile. It cannot establish whether a real route is accessible. The model is separate from the events in the films. Community review remains a proposal. This work reports no participant outcomes or endorsement.

The map and desk share a local notebook on the same origin. Changes leave the collection records untouched. The site sends no notes to a server. Use the desk to clear saved notes on a shared device. The desk guide offers a printable worksheet and a standalone offline exercise. Films and detailed contemporary map tiles require internet access.
