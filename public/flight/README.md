# The 3D flight (/flight)

A page of its own, outside the app: a start screen, then a 39-second flight through a 3D scan of a furnished home.
Twelve pieces get a measuring box, their size and a sample price; a floor plan fills up on the way; at the end there is a list of everything.
It is a showcase and not part of the dashboard, and the page says so. It holds **no home value, no upgrade figures and no sales records**. Nothing is loaded from other servers.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page and its program: the film player, the exact place of the camera in every picture, the price tags, the bar with the rooms, the list |
| `details.js` | The measuring boxes, the prices that stay on a piece, the floor plan, and the best view of each piece. The sizes were measured in the film's pictures |
| `details.css` | The look of the controls, in the website's colours and letters |
| `media/` | The films. They are cached for a year (`next.config.js`), so a new film needs a new name |
| `stage/` | The homepage chapter's pictures (`components/marketing/flight/FlightStage.tsx`): the porch, its door and the first picture of the flight. Written by `scripts/build-flight-door.py` |
| `img/` | The start screen's photo and the two typefaces |

`next.config.js` serves the page at `/flight` (`rewrites`). Link to it with a plain `<a href="/flight">`, not `next/link`. It downloads about 11 MB, so never preload it.

`/flight#start`, the homepage's link, skips the start screen: the flight begins as soon as it has loaded. With reduced motion the start screen stays.

## Controls

Space or P: pause and fly on. Arrow keys: the room before and after. R: from the start. M: sound. F: full screen. H: hide the panels. 0: the start screen.

## The flight's own repository

The film and the flight itself come from there. The website's copy has more: `details.js`, `details.css`, the bar, the list, `#start` and the links back to the homepage. Don't copy a newer `index.html` over this one; take over its films (`media/`) and the `off-film` block that belongs to them.
If the film changes, the boxes in `details.js` and the lines in `components/marketing/flight/stageLines.ts` have to be measured again.

## Keep

- The credit for the 3D scene on the screen (CC BY 4.0) and `CREDITS.txt`.
- The words "sample prices", and that the flight is not part of the dashboard.
- The links back to the homepage.
