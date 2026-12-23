# Implementation plan: add, edit and delete visits from the page

Builds section 9 of `REQUIREMENTS.md`, plus the changed section 3.1 (one data file). Read that file first; it is the source of truth. Ids below (A1–A6, S1–S6, V1–V8, D1–D2, T1–T2) refer to it.

Revised after two independent reviews on 2026-12-23.

## Starting point

- `index.html`, `logic.js` and `tests/` implement v1 and `node --test` passes.
- `index.html` builds the harbours, pins and list once at load. `harbours` is a top-level `const` that the list, the pins and `selected` all hold on to, so nothing can re-render after a change yet.
- The data is in `havne_ratings_2024.json`, loaded through a `YEAR_FILES` array.
- Leaflet's script and stylesheet come from unpkg without an integrity hash.
- Nothing is committed and the GitHub repository does not exist yet. Steps 1–5 need no repository; step 6 does.

## Result

| File | Change |
|---|---|
| `havne_ratings.json` | `havne_ratings_2024.json` renamed, content unchanged (3.1) |
| `logic.js` | New functions with no DOM access: form validation, form to record, applying a change, file format, commit message (T1). `load()` keeps each visit's raw record |
| `tests/logic.test.js` | Tests for the new functions |
| `index.html` | One data file, re-rendering after a change, the form, delete, token, draft, GitHub calls, integrity hashes |

No new files, no dependencies, no build step (N1). `PLAN.md` and `PROMPT.md` still name the old data file; they describe v1 and are left as they are.

## Design decisions

- **Changes work on the raw records**, not on the grouped harbours from `load()`. Records that `load()` skips as invalid, including `null` and records with a non-text `havn`, are written back untouched and must not make any new function throw.
- **Identifying a visit.** Records have no id. `load()` puts the raw record on each visit as `raw`. An edit or delete names its target by that whole record, as the page loaded it. On save, the target is the first record in the freshly fetched file that is equal to it (compare with `JSON.stringify`). If there is none, someone else changed or deleted the visit, and the save stops (S3).
- **Saving is always: fetch the file from GitHub, apply the change to what came back, write it.** The change is never applied to the copy the page loaded at start (S3).
- **The form object**, used by `validate()`, `toRecord()` and the draft:
  `{dato, havn, type, lat, lon, ratings: {<category>: number | null}, noter: {<category or "total">: string}}`.
  `lat` and `lon` are `null` until a position is chosen. `dato` is `""` when empty.
- **Record written by the form.** Keys in the order of the existing file: `dato`, `havn`, `type`, `lat`, `lon`, `ratings`, `total`, `noter`. The ratings come in the order of `CATS`. Notes are trimmed. On an edit, any other field on the old record is kept, after `noter`. A note in the old record that is not text is dropped, since `load()` does not show it either.
- **File format (S5).** `JSON.stringify(records, null, 2)` plus a final newline. A new visit is appended at the end.
- **Repository name.** One constant in the script, `const REPO = "<owner>/<repo>"`. The owner fills it in when the repository exists.
- **Rating input.** A `<select>` per category with the eleven values 0 to 5, shown with decimal comma, and an empty first choice. It cannot hold an invalid value and works on a phone keyboard.
- **Harbour name.** An `<input>` with a `<datalist>` of the existing harbour names (V3). No custom suggestion list.
- **Delete confirmation is shown in the panel**, not with the browser's `confirm()` dialog, because it must hold the token field and the error message.
- **Token and draft** are stored in `localStorage` under `havneguide-token` and `havneguide-draft`.

## Steps

1. **Write the tests first**, in `tests/logic.test.js`. Import the new functions with `import * as logic from "../logic.js"` and call them as `logic.validate(...)`. A named import of a function that does not exist yet stops the whole file from loading, and then the old tests cannot run.

   - `validate(form, records, original)`: returns an object with one Danish message per failing field, empty when the form is valid. `original` is the raw record being edited, or `null` for a new visit.
     - keys and messages: `dato` "Vælg en dato", `havn` "Skriv havnens navn", `pos` "Vælg en position på kortet", one key per rating category "Vælg en bedømmelse", and `havn` again for a duplicate, "Havnen har allerede et besøg den dato"
     - missing date, name, position or any rating fails (V6)
     - a rating outside 0 to 5 or off the half step fails (V5)
     - a harbour that already has a visit on that date fails, also when the names differ only in surrounding whitespace (V6). Every record with a text `havn` counts, compared on trimmed name and `dato`
     - the duplicate check is skipped when the form's trimmed name and date equal `original`'s trimmed `havn` and `dato`. It must not depend on `original` being among `records`: when `original` is not there but a record with the same harbour and date is, there is no duplicate message. Otherwise a visit that someone else changed would be reported as a duplicate, not as changed
     - `records` containing `null` and `{havn: 7}` does not throw
   - `toRecord(form, original)`: returns the record to store.
     - `total` is the sum of the six ratings (V5)
     - empty and whitespace-only notes are left out; with no notes at all, `noter` is `{}` (V7)
     - the name is trimmed; `lat` and `lon` are rounded to 4 decimals, as in the existing data
     - keys come in the order given above; an extra field on `original` is kept
   - `apply(records, change)`: returns a new array. `change` is `{add: record}`, `{replace: original, with: record}` or `{remove: original}`.
     - add appends; replace keeps the visit's place in the array; remove drops it
     - the input array is not modified
     - with two equal records, only the first is replaced or removed
     - replace or remove throws when no record equals `original`, both when it is gone and when one of its fields has changed
     - `null` and `{havn: 7}` elsewhere in the array are still there afterwards
   - `serialize(records)`: the file format above. `JSON.parse(serialize(x))` equals `x`, and "ø" is written as "ø", not as an escape.
   - `commitMessage(action, record)`: `action` is `"add"`, `"replace"` or `"remove"`, giving "Tilføj besøg: Lyø Havn 2024-08-04", "Ret besøg: …", "Slet besøg: …" (S4). The name is trimmed.
   - `load()`: each visit has `raw`, the record it was made from.

   → verify: `node --test` exits non-zero, and only the new tests fail.

2. **Write the functions in `logic.js`** until the tests pass. Reuse `CATS` and the date check already in `load()`; move that check into a small shared function instead of copying it.

   → verify: `node --test` exits 0.

3. **One data file and re-rendering** (`index.html`).
   - Rename `havne_ratings_2024.json` to `havne_ratings.json`. Replace `YEAR_FILES` with one fetch of that file. A missing or invalid file is reported in the console and the page shows no harbours (3.1).
   - Keep the raw records and `harbours` in `let` variables. Put the code that builds harbours, pins and the list into one `refresh(records)` function that can run again:
     - it removes the old pins (put them in one `L.layerGroup`), runs `load()`, adds the pins and renders the list and the open view
     - `selected` points at an old harbour object whose pin is gone, so `refresh` looks the harbour up again by name in the new list, or sets `selected` to `null` when it no longer exists
     - the map is fitted to the pins only on the first run
   - Add `integrity` and `crossorigin="anonymous"` to the two unpkg tags (A5). Compute each hash from the file itself and put `sha256-` in front of the output:
     `curl -sfL <url> | openssl dgst -sha256 -binary | base64` gives `integrity="sha256-<output>"`

   → verify: `node --test` exits 0; over the local server the page looks and behaves as before, with no console errors, and Leaflet loads (a wrong hash blocks it). Two temporary changes, each undone afterwards:
   - call `refresh(records.slice(1))` from a `setTimeout` in the script: one pin and one row disappear, no pin is shown twice, and the map does not re-fit
   - rename the data file: console error, empty list, map of Denmark

4. **The form** (`index.html`), still without saving. In three parts, each checked before the next.

   **4a. View, fields and validation.**
   - Add a third view in the panel next to the list and detail views. `renderDetail` switches between two views today; make it a three-way switch. A view must be made visible before a Leaflet map is created inside it, or the close-up map gets no size.
   - Entry points (V1): a "Tilføj besøg" button on the title line of the list view, so the list keeps its height on a phone, and a "Redigér" button on each visit in the detail view. Opening the form sets the sheet to its tall height on a phone.
   - Fields (V2): date (`<input type="date">`), harbour name, type (`<select>`, Havn or Turbøje), position, six ratings, a note per category and one for the total ("Bemærkning"). Labels come from `CATS` and `TYPES`.
   - A new visit starts with today's date in local time (not `toISOString()`, which is UTC and wrong around midnight) and type Havn.
   - "Redigér" fills the form from the visit:
     - the name comes from the harbour
     - the position is the visit's own; when the visit has none, the harbour's position; when that is missing too, "Ingen position valgt"
     - a type that is blank or not one of the two is added to the `<select>` as it is written and stays chosen until the user picks another
     - a rating that is not one of the eleven values leaves that `<select>` empty, so it must be chosen before saving
   - "Gem" runs `validate()` and shows each message at its field (V6). "Annullér" closes the form and returns to the view it was opened from.
   - N12: every new button and field has a 44 by 44 px hit area and visible keyboard focus. N6: all text goes in with `textContent`. The data file can now be written by every token holder, so this rule matters more than before.

   → verify in the browser, wide and at 360 and 390 px: the form opens from both entry points; an empty form shows a message at each required field; a duplicate harbour and date is refused; no horizontal scrolling at 360 px (N4).

   **4b. Harbour name and position.**
   - Harbour name (V3): on the field's `change` event, which fires only when the text was actually changed, if the trimmed text equals an existing harbour's name ignoring case, replace the text with that harbour's exact name and fill in its type and position. Do not do this on blur: tabbing through the field in "Redigér" would then overwrite the visit's own type and position with the harbour's. "Gem" also replaces the text with the exact name when it matches, so pressing Enter in the field cannot create a duplicate harbour.
   - Position (V4): while the form is open, a tap on the map sets the position and shows a grey pin there; another tap moves it. Leaflet does not pass a tap on a pin on to the map, so the pin's own handler must do this: while the form is open it sets the position to that harbour's position and does not open the detail view. The form shows the chosen position as text, or "Ingen position valgt".
   - A "Vælg på kortet" button lowers the sheet on a phone; after the tap that follows, the sheet returns to tall.
   - The grey pin is shown only while the form is open. "Annullér" and a successful save remove it.

   → verify in the browser, wide and at 390 px: typing "lyø havn" becomes "Lyø Havn" with its type and position; the position follows taps on the map and on a pin; "Redigér" on an older visit whose position differs from the harbour's, then tabbing through the name field, leaves type and position unchanged; "Annullér" removes the grey pin.

   **4c. Draft (V8).**
   - Every change to the form is written to `localStorage` as `{form, original}`, so the position is included; the token is not part of it.
   - Pressing "Tilføj besøg" or "Redigér" while a draft exists opens the draft, whichever button was pressed, with a line naming what it is: "Kladde: nyt besøg" or "Kladde: ret Lyø Havn 4. aug. 2024", and a "Kassér kladde" button.
   - "Kassér kladde" removes the draft and resets the form to what the pressed button asked for.
   - "Annullér" keeps the draft; a successful save removes it.

   → verify in the browser: after a reload, pressing "Tilføj besøg" shows the draft and its grey pin; "Redigér" on another visit while a draft exists shows the draft's own name; "Kassér kladde" then shows the visit that was pressed.

5. **Delete** (`index.html`), still without saving.
   - A "Slet" button on each visit in the detail view (D1). It replaces the visit's buttons with "Slet besøget i Lyø Havn 4. aug. 2024?" and the buttons "Slet" and "Fortryd".

   → verify in the browser: "Fortryd" restores the buttons and nothing else changes.

6. **Token and saving** (`index.html`). Needs the owner actions below.
   - `save(action, form, original)`, where `action` is `"add"`, `"replace"` or `"remove"` and `form` is not used for a remove:
     1. `GET https://api.github.com/repos/{REPO}/contents/havne_ratings.json` with the header `Authorization: Bearer <token>` and the fetch option `cache: "no-store"`. GitHub lets the browser reuse this answer for 60 seconds; without the option, a second save within a minute works from the old file and fails. The answer holds the file as base64 in `content` and its version in `sha`.
     2. Decode and parse. If the result is not a JSON array, stop: a file that cannot be read is never written over.
     3. For an add or replace, run `validate(form, fresh records, original)` again (the file may have changed) and build the record with `toRecord(form, original)`. Then `apply()`.
     4. `PUT` to the same address with `message` (`commitMessage`), `content` (base64 of `serialize()`), `sha` and `branch: "main"`.
     5. On 409 (the file changed between 1 and 4) run 1–4 once more (S3).
   - Base64 must go through UTF-8 bytes (`TextEncoder` and `TextDecoder`); `btoa` and `atob` alone break "ø". `atob` accepts the line breaks GitHub puts in `content`. Build the text for `btoa` in a loop over the bytes, not with `String.fromCharCode(...bytes)`, which fails on large files.
   - Token (A3, A4): when no token is stored, the form and the delete confirmation show a "Token" field (`type="password"`) above the save button. Surrounding whitespace is trimmed from the pasted token. With no stored token and an empty field, the save shows "Indsæt token" at the field and does not call GitHub. The token is stored after the first successful save. When one is stored, a "Glem token" button is shown instead. The token is never logged and never put in a URL.
   - After a successful save (S6): replace the page's records with the saved ones, call `refresh()`, then `select()` the harbour under its new name, which also restores the pin highlight (or `select(null)` for the list view, if the harbour is gone, D2). Then add "Gemt. Andre kan se det om cirka et minut." as the first line of the open view; `renderDetail` empties the view, so the message must be added after it. It goes away at the next view change.
   - Failures keep the form or the delete confirmation open, show the message there, write nothing, and keep the draft (A6, V8):
     - 401, 403 or 404: "Token blev afvist eller har ikke adgang (fejl <status>)." and the token field is shown again. The stored token is replaced when a save succeeds with the new one. 403 can also be GitHub's rate limit and 404 a wrong `REPO`; the status number in the message tells them apart.
     - no connection (`fetch` rejects): "Kunne ikke gemme. Tjek forbindelsen og prøv igen."
     - `apply()` throws: in the form, "Besøget er ændret eller slettet af en anden. Kassér kladden, genindlæs siden og prøv igen." (after a reload alone the same draft would open and fail again); in the delete confirmation, "Besøget er ændret eller slettet af en anden. Genindlæs siden og prøv igen."
     - duplicate found in step 3: the V6 message at the field
     - the fetched file cannot be decoded or parsed, or is not a JSON array: "Kunne ikke gemme: datafilen på GitHub kan ikke læses."
     - anything else, including a second 409 or another status: "Kunne ikke gemme (fejl <status>)."
   - "Gem" and the confirming "Slet" are disabled while a save is running, so a double tap does not save twice.
   - Known limit, accepted: the page loads its data from GitHub Pages, which is up to a minute behind. Reloading right after a save and then editing that same visit gives "Besøget er ændret eller slettet af en anden" until Pages has caught up.

   → verify: `node --test` exits 0, then the checklist in step 7.

7. **Check against GitHub by hand** (T2), from the local server. Use a throwaway repository first: copy `havne_ratings.json` into it and point `REPO` at it. Point `REPO` back at the real repository when everything passes.

   The local page reads the local `havne_ratings.json`, which saves do not change. After a reload the page therefore shows the old data, and editing a saved visit gives "ændret eller slettet". Do not reload between items, or first copy the throwaway repository's file over the local one and restore it afterwards.

   - in a private window, the form and "Slet" open without a token, and "Gem" with an empty token field shows "Indsæt token" (A1)

   - add a visit to a new harbour: pin and list row appear at once; the commit on GitHub has the right message and the file is valid JSON with "ø" intact
   - add a second visit to an existing harbour: name, type and position are filled in; the harbour shows the new total
   - two saves within 10 seconds both succeed
   - a visit dated 2019 is saved and shown
   - edit a rating and a note: the total follows
   - edit the date and the harbour name: the visit moves, no copy is left behind, and the detail view opens under the new name
   - delete a visit; delete a harbour's last visit: the harbour and its pin disappear
   - first save on a device being a delete: the confirmation asks for the token
   - a wrong token: message, form and draft kept; a correct token then saves
   - "Glem token": the next save asks again
   - offline (DevTools → Network → Offline): message, draft kept; online again, save works
   - conflict on another visit: change a different visit on github.com while the form is open, then save: both changes are in the file
   - conflict on the same visit: change a note on the visit on github.com while its edit form is open, then save: "Besøget er ændret eller slettet af en anden" (not the duplicate message), and the change made on github.com is still in the file
   - delete the visit on github.com while its edit form is open, then save: the same message
   - the token is not in the console, the address bar or the repository (search the repository for its first characters)
   - the first commit's diff on github.com shows only the one-time reformatting plus the change (S5)
   - the harbour name suggestions appear on the phones and browsers the crew use
   - no console errors
   - last, after the owner has pushed and Pages is on: on the github.io page, one add and one delete work. This is the only check of the real address

   → verify: every item checked, with a note of anything that could not be checked, and `REPO` pointing at the real repository.

## Owner actions, needed before step 6

- Create the public repository on your personal account, push, and enable GitHub Pages from the root of `main` (section 8 of the requirements).
- Create a throwaway repository for step 7.
- Create the tokens (A2): GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens. Repository access: only this repository. Permissions: Contents, read and write. Set an expiry date. One token per person, named after the person, so one can be deleted without affecting the others. For step 7, one more token for the throwaway repository.

## Not part of this plan

- Anything in section 6 (out of scope) or section 7 (future) of the requirements.
- Committing and pushing the finished work; the owner does that.

## Open items for the owner, not blocking

- The Danish texts in this plan (buttons, messages) are proposals.
- A saved token stays in the browser until "Glem token" is pressed. Anyone with the unlocked phone can save.
- Tokens expire. The person then gets "Token blev afvist" and needs a new one from the owner.
- A token gives write access to every file in the repository, not only the data file. GitHub cannot limit it further. A token holder could change the page itself, also so that it collects the other tokens. Hand tokens only to people you trust with the whole page.
- All your GitHub Pages sites share one address (`<you>.github.io`), and the browser lets every page on that address read the stored token. A script on another of your Pages sites could read it. A custom domain for the harbour guide would separate them.
