# Implementation plan: DK's uofficielle havneguide

Builds the page specified in `REQUIREMENTS.md`. Read that file first; it is the source of truth. Requirement ids (F1–F21, N1–N12, sections 3.1–3.4) below refer to it.

## Starting point

- `REQUIREMENTS.md`: confirmed requirements.
- `havne_ratings_2024.json`: the real data, six visits, all with `lat`/`lon`. Do not change it.
- `mockup.html`: the approved look and behaviour, with the 2024 data pasted inline and no validation. Reuse its CSS, markup and map code. With the 2024 data the final page must look and behave the same, except where this plan or the requirements say otherwise; where they differ from the mockup, the requirements win.
- The folder is a git repository on branch `main` with nothing committed.
- Node on this machine is version 18.

## Result

| File | Content |
|---|---|
| `index.html` | Markup, styles (inline, as in the mockup) and the page script: loading the year files, map, panel, list, detail view |
| `logic.js` | ES module with no DOM access: validation, grouping, search, sorting, colour scale, number and date formatting (N9) |
| `package.json` | Only `{"type": "module"}`, so Node 18 loads `logic.js` as a module. No dependencies, no scripts |
| `tests/logic.test.js` | Tests for `logic.js`, run with `node --test` |
| `tests/fixture.json` | Test visits, see step 1. Not in the year-file array |

`mockup.html` is kept; the owner deletes it after approving the page. No build step and no dependencies (N1). Leaflet 1.9.4 is loaded from the CDN as in the mockup (N3).

## Steps

1. **Write the tests first.** Create `package.json`, `tests/fixture.json` and `tests/logic.test.js`.

   The fixture holds at least:
   - a harbour with two visits where the newest has no `lat`/`lon` and the older one has
   - a harbour whose only visit has no `lat`/`lon`
   - a visit with a missing `type` and a visit with an unknown `type`
   - a visit with a missing rating, one with a rating as text, one with an unparseable `dato`
   - a visit with a missing `total` and one whose `total` differs from the sum
   - a visit with no `noter`, and one with a note containing `<b>x</b>`
   - two harbours with the same total and different dates
   - a name with surrounding whitespace that should group with the trimmed name

   The tests cover:
   - validation (3.4): visit skipped when `dato`, `havn` or a rating is missing or of the wrong type; missing `total` replaced by the sum; total mismatch keeps the stored total; missing `type` comes back empty and unknown `type` as written; each reported case returns a message for the console
   - grouping (3.3): exact name match after trimming; visits newest first; type from the latest visit; position from the latest visit that has `lat`/`lon`; harbour with no position still returned, without a position
   - search (F12): case-insensitive substring on the name, including æ, ø, å
   - sorting (F13): by total and by each category, both directions, ties always newest first
   - colour scale (F5, F6): 12 or less gives the first colour, 22 or more the last, values between blend; text colour is black or white with contrast of at least 4.5:1 for every total from 0 to 30 in half steps (N11)
   - formatting (N5): 19.5 gives "19,5", 14 gives "14", "2024-08-09" gives "9. aug. 2024"

   → verify: `node --test` runs and the tests fail because `logic.js` does not exist.

2. **Write `logic.js`** until the tests pass. Move the grouping, sorting, colour and formatting code out of `mockup.html` rather than writing it again. Format dates with `timeZone: "UTC"`, so the date does not shift for visitors west of UTC.

   → verify: `node --test` exits 0, and `TZ=America/Los_Angeles node --test` exits 0.

3. **Create `index.html` from `mockup.html`.**
   - Replace the inline data with one array of year file names (3.1), fetched with relative URLs (N2). A file that is missing or not valid JSON is reported in the console and the other years still load.
   - Import `logic.js` with `<script type="module">` and remove the duplicated logic. Leaflet stays a classic script before it.
   - Print validation messages with `console.warn`.
   - Pins use the harbour position returned by `logic.js`, not the latest visit's `lat`/`lon`.
   - Harbour without a position: no pin, still in the list, detail view opens without moving the map (F15).
   - No pins at all: fixed view of Denmark (F8). Leaflet's `fitBounds` throws on empty bounds, so this needs its own branch.
   - Missing `type`: blank in the list row and the detail view, with no separator dot in the row (3.4).
   - Phone: selecting a harbour lowers the sheet to its low height before the map centres on the pin (F9).
   - N12: no map glide when the system asks for reduced motion; 44 px hit area on the sort menu and on the bottom-sheet handle (same `::before` approach as the direction button).
   - Remove "(mockup)" from the page title.

   → verify: `node --test` still exits 0.

4. **Check in a browser** over a local server (`python3 -m http.server 8765 --bind 127.0.0.1`, then `http://127.0.0.1:8765/`). The page does not load its data when opened from disk (N8). Only Chrome is checked; Firefox and Safari (N7) are left to the owner.

   With the real data, on a wide window and at 360–390 px width:
   - F1–F3 layout and bottom sheet (tap and drag the handle)
   - F4–F9 pins, colours, fit on load, centring on selection; on a phone, selecting from the tall sheet lowers it and the pin is visible
   - F10–F15 search, sort, direction, legend, row selection
   - F16–F21 detail view, "Luk", texts
   - N4 no horizontal scrolling at 360 px
   - N5 "19,5 / 30" in the detail view, "14" in a pin, "9. aug. 2024" as a date
   - N10 light and dark appearance
   - N12 Tab through the page: focus is visible on every control; with reduced motion emulated, the sheet and the map do not animate
   - no console errors or warnings

   With the year array temporarily changed, then restored:
   - a missing file name plus `tests/fixture.json` added: the page still works, the console shows the expected messages, the harbour without a position is in the list and opens its detail view without moving the map, the repeat-visit harbour has its pin at the older visit's position, the missing type is blank, the unknown type is shown as written with a round pin, and the `<b>x</b>` note is shown literally (N6)
   - only the missing file name: the map shows Denmark and the list is empty (F8)

   → verify: every item checked, with a note of anything that could not be checked, and the year array back to the real file only.

## Notes from the mockup work

- The Chrome extension only opens `http`/`https` addresses, so use the local server. The window may not resize; phone width was tested by loading the page in a 390 px wide `iframe` placed over the page.
- The system runs in dark mode. A light render was obtained with headless Chrome (`/usr/bin/google-chrome`) and `--blink-settings=preferredColorScheme=1`.
- Stop the local server when done.

## Not part of this plan

- Deleting `mockup.html`, committing, creating the GitHub repository, pushing and enabling Pages (section 8 of the requirements; the owner's actions).
- Anything in section 6 (out of scope) or section 7 (future) of the requirements.

## Open items for the owner, not blocking

- The Danish texts in F21 are proposals.
- The position of "Turbøje ud for Haven, Ærø" in `havne_ratings_2024.json` is an estimate.
