# Den Uofficielle Havneguide: requirements

Status: confirmed in interview, 2026-12-22. Revised after two reviews the same day, and again to match the approved mockup (`mockup.html`). Section 9 (add, edit and delete visits from the page) added after an interview on 2026-12-23; 

## 1. Purpose

A web page showing every harbour (and buoy) I have visited on a map, with the ratings and notes logged for each visit.

## 2. Users and access

- Public page and public repository. Anyone with the link can read it, including the notes as written.
- The owner and a few crew members he authorizes maintain the data. Saving from the page needs an access token that the owner hands out (section 9.1).

## 3. Data

### 3.1 Source

- Visits are stored in one UTF-8 JSON file in the repository root, `havne_ratings.json` (renamed from `havne_ratings_2024.json`), holding every visit whatever the year.
- Data is edited by hand or from the page (section 9).
- If the file is missing or not valid JSON, that is reported in the browser console.

### 3.2 Visit record

Existing fields, unchanged:

| Field | Type | Notes |
|---|---|---|
| `dato` | date `YYYY-MM-DD` | Date of the visit |
| `havn` | string | Harbour name. Also the key that groups visits to the same harbour |
| `type` | `havn` \| `turbøje` | More types may be added later |
| `ratings` | object | Six categories: `besejlingsforhold`, `toilet`, `bad`, `koekken_sejlerstue`, `specials`, `stemning` |
| `total` | number | Sum of the six ratings |
| `noter` | object | May be empty or absent. Keys are any of the six category names plus `total`; every key is optional |

New fields:

| Field | Type | Notes |
|---|---|---|
| `lat`, `lon` | number | Decimal degrees (WGS84). Expected on every visit, also repeat visits to the same harbour; see 3.4 for what happens when missing |

- Each rating is 0 to 5 in steps of 0.5, so the total is 0 to 30.

### 3.3 Harbours

- Visits are grouped into one harbour by exact match on `havn` after trimming whitespace. A spelling difference makes a separate harbour.
- If visits to one harbour disagree on `type`, the most recent visit wins.
- A harbour's map position is the `lat`/`lon` of its most recent visit that has them.
- Wherever a single score is shown for a harbour (pin, list), it is that of the most recent visit.

### 3.4 Validation

- A visit missing `dato`, `havn` or any of the six ratings is skipped and reported in the console.
- A harbour where no visit has `lat`/`lon` gets no pin and is reported in the console. It still appears in the list and has a detail view.
- If `total` does not equal the sum of `ratings`, the page shows the stored `total` and reports the mismatch in the console.
- A missing `total` is replaced by the sum of the ratings and reported in the console.
- Rating range and half-step are not checked.
- An unknown `type` gets the `havn` pin and is shown as written. A missing `type` gets the `havn` pin and the type is shown blank, with no separator dot in the list row.
- A value of the wrong type (e.g. a rating as text, an unparseable `dato`, non-numeric `lat`/`lon`) counts as missing.
- A missing `noter` is treated as empty.

## 4. Functional requirements

### 4.1 Layout

- F1. The map fills the whole window. One panel floats on top of it and shows either the list view (4.3) or the detail view (4.4).
- F2. Wide screens (over 700 px): the panel floats at the top left, 380 px wide, and scrolls internally when it is taller than the window. The map's zoom buttons are at the top right.
- F3. Phone (700 px or less): the panel is a bottom sheet with two heights, 40% and 88% of the screen. Tapping the handle switches between them; dragging the handle 30 px or more up or down sets the tall or low height on release. Focusing the search field raises the sheet. The map attribution stays visible above the low sheet.

### 4.2 Map

- F4. Show one pin per harbour, with the tip of the pin on its position.
- F5. Pin colour shows the total on one continuous scale: red at 12 points or less, through orange, yellow and light green, to green at 22 points or more. The scale blends linearly between six evenly spaced colours: `#d73027`, `#fc8d59`, `#fee08b`, `#d9ef8b`, `#91cf60`, `#1a9850`.
- F6. The pin shows the total as a number, in black or white, whichever has the higher contrast on the pin's colour.
- F7. The pin's head shows the type: round for `havn`, square for `turbøje`.
- F8. On load the map is zoomed to fit all pins inside the area the panel does not cover. Zoom on load is never closer than level 12. With no pins, the map shows a fixed view of Denmark.
- F9. Selecting a pin opens the harbour's detail view, highlights the pin (larger, with a black outline) and pans the map so the pin is centred in the area the panel does not cover. The zoom level does not change. On a phone, selecting a harbour first lowers the sheet to its low height, so the pin is visible above it.

### 4.3 List view

- F10. Shows, from the top: page title, description line, search field, sort control, ranked list of harbours, legend. Title, description, search field and sort control stay in place while the list scrolls.
- F11. Each row shows the harbour's pin as on the map (colour, head shape, total), its name, and the type and date of the latest visit. When the list is sorted by a category, the row also shows that category's rating and label at the right.
- F12. Search: typing filters the list to harbours whose name contains the text, ignoring case. The pins on the map are not filtered. When nothing matches, the list shows "Ingen havne matcher".
- F13. Sort: a menu with "I alt" and the six categories. Default is "I alt", highest first. Choosing an entry sorts by it, highest first. A direction button reverses the order. Ties are broken by latest visit date, always newest first, whichever direction is chosen.
- F14. Legend: one gradient bar for the colour scale, labelled "Point i alt", running from "≤ 12" to "≥ 22", and a grey pin of each head shape labelled "Havn" and "Turbøje".
- F15. Selecting a row does the same as selecting that harbour's pin (F9). For a harbour without a pin, only the detail view opens.

### 4.4 Detail view

- F16. Replaces the list view in the panel. A "Luk" button returns to the list view, with search text and sorting as they were, and removes the pin highlight. Selecting another pin replaces the content.
- F17. Shows harbour name and type.
- F18. Lists every visit to that harbour, newest first. Each visit shows: date, the total as a pin as on the map, the six category ratings in the order of F20, each as five stars (half stars for half points, one neutral colour) followed by the number, and the note for each category where one exists. A category without a note shows the rating only.
- F19. A `total` note is shown directly under the visit's date and total, as "Bemærkning: " followed by the note.
- F20. Labels, in this order: Besejlingsforhold, Toilet, Bad, Køkken / sejlerstue, Specials, Stemning, I alt. Types are shown as Havn and Turbøje.
- F22. Between the harbour's name and its visits, the detail view shows a close-up of the map (same tiles as the big map, zoom level 15, 140 px tall) centred on the harbour's position, with attribution. It cannot be panned or zoomed. A harbour without a position shows no close-up.

### 4.5 Interface text

- F21. Remaining Danish text (proposal, for the owner to correct):
  - Page title: "Den Uofficielle Havneguide"
  - Description line: "Havne og turbøjer vi har besøgt, med vores egne bedømmelser. Hver får op til 30 point fordelt på seks kategorier."
  - Search field: "Søg havn"
  - Sort control: "Sortér efter"
  - No search matches: "Ingen havne matcher"
  - Legend: "Point i alt", "Havn", "Turbøje"
  - Close button: "Luk"

## 5. Non-functional requirements

- N1. Static site only: HTML, CSS, JavaScript and JSON files. No server, no database, no build step. Saving from the page (section 9) calls GitHub's API directly from the browser.
- N2. Hosted on GitHub Pages, served from the root of the `main` branch. `index.html` is in the repository root and all URLs are relative, so the page works under `/<repo-name>/`.
- N3. The map uses Leaflet, loaded from a CDN or copied into the repository, with OpenStreetMap tiles (no API key, no cost) and attribution shown. The public tile server has no uptime guarantee, which is accepted for a low-traffic hobby page.
- N4. Usable on a phone and on a desktop: no horizontal scrolling at 360 px width.
- N5. Page text is in Danish. Numbers use decimal comma and whole numbers are shown without decimals. Totals are shown as the bare number in the pins, in the detail view too, where "19,5 / 30" is kept as text for screen readers. Category ratings are shown as the bare number. Dates are shown as "9. aug. 2024", the date written in the data whatever the visitor's time zone.
- N6. Notes are shown exactly as written and inserted as plain text, never as HTML.
- N7. Works in current versions of Chrome, Firefox and Safari.
- N8. Local testing needs a simple local web server (e.g. `python3 -m http.server`), since the JSON cannot be loaded when the page is opened directly from disk.
- N9. Grouping, validation, searching, sorting and colour-scale logic live in one JavaScript module with no DOM access, tested with `node --test` (no dependencies, no build step). A fixture file under `tests/` covers repeat visits, missing fields and a total mismatch; it is not loaded by the page. A `package.json` containing only `{"type": "module"}` lets Node load the module; it adds no dependencies. Map, panel and list are checked by hand against a checklist. Section 9.5 adds the tests for saving.
- N10. The page follows the system's light or dark appearance; there is no switch on the page. The map tiles stay in their normal light style.
- N11. All text has a contrast of at least 4.5:1 against its background in both appearances, including the number in a pin for every possible total.
- N12. Buttons (including the bottom-sheet handle), list rows, the search field, the sort menu and pins have a hit area of at least 44 by 44 px. Leaflet's own zoom and attribution controls are exempt. Keyboard focus is visible. Animations are turned off when the system asks for reduced motion.

## 6. Out of scope for v1

- Filtering by year or type, and filtering the pins on the map by the search text.
- A table showing all six categories for all harbours side by side (replaced by the sortable list).
- Drawing the sailed route between harbours.
- Photos, harbour fee as a field, links to official harbour pages, boat and crew.
- Comments, and ratings from people the owner has not authorized.

## 7. Future

- A "Log in with GitHub" button instead of a pasted token. It needs a small backend, so it breaks N1.
- Reviews from strangers, published after the owner approves them.
- Renaming a harbour across all its visits.
- Setting the position from the phone's GPS or by typing coordinates.

## 8. Owner actions

- Delete `mockup.html` after approving the finished page.
- Create the public GitHub repository, push this folder to it and enable GitHub Pages.

## 9. Add, edit and delete visits from the page

Confirmed in interview, 2026-12-23.

### 9.1 Access

- A1. Anyone can open the forms. Saving requires a GitHub access token with write access to this repository.
- A2. The repository is on the owner's personal account. The owner creates the tokens himself, each limited to this one repository with read and write access to its contents only and with an expiry date, and gives one to each person who may save. Those persons need no GitHub account. Deleting a token on GitHub removes that person's access.
- A3. The first save on a device asks for the token. It is kept in that browser's storage only, and a "Glem token" button removes it.
- A4. The token is never written to the repository, a URL or the console.
- A5. Scripts and stylesheets from another origin (Leaflet) carry an integrity hash or are copied into the repository, since any script on the page could read the token.
- A6. A rejected or expired token gives a message and asks for a new one. The draft (V8) is kept.

### 9.2 Saving

- S1. The page commits to the data file (3.1) through GitHub's API (`api.github.com`). No server, so N1 still holds.
- S2. All visits are in the one data file, so a visit with any date can be saved.
- S3. Before a change, the page fetches the latest file from GitHub. If the file changed in the meantime, the change is applied to the newest version and never overwrites someone else's.
- S4. The commit message names the action, harbour and date, e.g. "Tilføj besøg: Lyø Havn 2024-08-04". Every commit is made in the owner's name, whoever used the token.
- S5. The page writes the file in one fixed format, so the first save reformats the hand-written file once.
- S6. After a save, the author's page shows the change at once, with "Gemt. Andre kan se det om cirka et minut." A reload inside that minute may show the old data, which is accepted.

### 9.3 Add and edit form

- V1. Entry points are a "Tilføj besøg" button in the list view and a "Redigér" button on each visit in the detail view, visible to every visitor. The form replaces the panel content, as the detail view does.
- V2. Fields: date (defaulting to today), harbour name, type (`havn` or `turbøje`), position, the six ratings, and an optional note per category and for the total.
- V3. Harbour name suggests existing harbours while typing. Picking one fills in its exact name, type and position. A new name creates a new harbour.
- V4. Position is set by tapping the map, and tapping again moves it. On a phone the sheet lowers while the position is being set.
- V5. Each rating is 0 to 5 in half steps, and all six are required. `total` is always the sum and cannot be typed.
- V6. Save is refused, with a message at the field, when date, name, position or a rating is missing, or when the harbour already has a visit on that date.
- V7. Empty notes are not stored.
- V8. The form content is kept as one draft on the device until it is saved or discarded. Opening the form again offers to continue it. A failed save keeps the form open with an error.

### 9.4 Delete

- D1. A "Slet" button on each visit in the detail view, visible to every visitor, asks for confirmation, naming harbour and date.
- D2. Deleting a harbour's last visit removes the harbour.

### 9.5 Tests

- T1. Applying add, edit and delete to the data, the form validation and the file format live in `logic.js` and are tested with `node --test`.
- T2. Token handling and GitHub calls are checked by hand.
