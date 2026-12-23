import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COLS, load, search, sort, value, colour, num, date } from "../logic.js";
import * as logic from "../logic.js";

const fixture = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));
const { harbours, messages } = load(fixture);
const get = name => harbours.find(h => h.name === name);
const names = hs => hs.map(h => h.name);
const good = { dato: "2024-08-09", havn: "X", type: "havn", lat: 55, lon: 10, total: 6,
  ratings: { besejlingsforhold: 1, toilet: 1, bad: 1, koekken_sejlerstue: 1, specials: 1, stemning: 1 } };

test("validation: visits missing dato, havn or a rating are skipped with a message (3.4)", () => {
  assert.deepEqual(names(harbours).sort(), ["Ingen Position", "Mismatch Havn", "Repeat Havn", "Ærøskøbing"]);
  for (const name of ["Mangler Rating", "Tekst Rating", "Skæv Dato"])
    assert.equal(messages.filter(m => m.includes(name)).length, 1, name);

  assert.equal(load([good]).harbours.length, 1);
  assert.equal(load([good]).messages.length, 0);
  for (const bad of [{ dato: undefined }, { dato: 20240809 }, { dato: "2024-13-45" }, { dato: "2024-02-30" }, { havn: undefined }, { havn: "  " }, { havn: 7 }, { ratings: undefined }, null]) {
    const r = load([bad && { ...good, ...bad }]);
    assert.equal(r.harbours.length, 0, JSON.stringify(bad));
    assert.equal(r.messages.length, 1, JSON.stringify(bad));
  }
});

test("validation: total (3.4)", () => {
  assert.equal(get("Ærøskøbing").latest.total, 15.5); // missing: replaced by the sum
  assert.equal(messages.filter(m => m.includes("Ærøskøbing")).length, 1);
  assert.equal(get("Mismatch Havn").latest.total, 20); // mismatch: stored total kept
  assert.equal(messages.filter(m => m.includes("Mismatch Havn")).length, 1);
  assert.equal(load([{ ...good, total: "6" }]).harbours[0].latest.total, 6); // wrong type counts as missing
});

test("validation: type and noter (3.4)", () => {
  assert.equal(get("Ingen Position").type, ""); // missing
  assert.equal(get("Ærøskøbing").type, "ankerplads"); // unknown, as written
  assert.equal(load([{ ...good, type: 5 }]).harbours[0].type, "");
  assert.deepEqual(get("Repeat Havn").latest.noter, {}); // no noter
  assert.equal(get("Repeat Havn").visits[1].noter.toilet, "<b>x</b>"); // untouched
  assert.deepEqual(load([{ ...good, noter: { toilet: 3, bad: "ok" } }]).harbours[0].latest.noter, { bad: "ok" });
});

test("grouping (3.3)", () => {
  const h = get("Repeat Havn"); // also covers the untrimmed name
  assert.deepEqual(h.visits.map(v => v.dato), ["2025-07-01", "2024-07-01"]);
  assert.equal(h.latest, h.visits[0]);
  assert.equal(h.type, "havn"); // from the latest visit
  assert.deepEqual(h.pos, [55.3, 10.9]); // from the latest visit that has one
  assert.equal(get("Ingen Position").pos, null);
  assert.equal(messages.filter(m => m.includes("Ingen Position")).length, 1);
  assert.equal(load([{ ...good, lat: "55" }]).harbours[0].pos, null); // wrong type counts as missing
  assert.equal(messages.length, 6);
});

test("search: case-insensitive substring, including æ, ø, å (F12)", () => {
  assert.deepEqual(names(search(harbours, "HAVN")).sort(), ["Mismatch Havn", "Repeat Havn"]);
  assert.deepEqual(names(search(harbours, "ærøSKØ")), ["Ærøskøbing"]);
  assert.deepEqual(names(search(load([{ ...good, havn: "Årø" }]).harbours, "å")), ["Årø"]);
  assert.equal(search(harbours, "").length, 4);
  assert.equal(search(harbours, "findes ikke").length, 0);
});

test("sorting: total and every category, both directions, ties newest first (F13)", () => {
  assert.deepEqual(names(sort(harbours, "total", true)), ["Mismatch Havn", "Repeat Havn", "Ingen Position", "Ærøskøbing"]);
  assert.deepEqual(names(sort(harbours, "total", false)), ["Ærøskøbing", "Repeat Havn", "Ingen Position", "Mismatch Havn"]);
  for (const [key] of COLS) for (const desc of [true, false]) {
    const s = sort(harbours, key, desc);
    assert.equal(s.length, 4);
    for (let i = 1; i < s.length; i++) {
      const d = value(s[i - 1], key) - value(s[i], key);
      assert.ok(desc ? d >= 0 : d <= 0, `${key} desc=${desc}`);
      if (d === 0) assert.ok(s[i - 1].latest.dato > s[i].latest.dato, `${key} desc=${desc}: tie newest first`);
    }
  }
});

test("colour scale (F5, F6, N11)", () => {
  for (const t of [0, 11.5, 12]) assert.equal(colour(t)[0], "rgb(215,48,39)");
  for (const t of [22, 22.5, 30]) assert.equal(colour(t)[0], "rgb(26,152,80)");
  assert.equal(colour(14)[0], "rgb(252,141,89)"); // second of six evenly spaced stops
  assert.equal(colour(13)[0], "rgb(234,95,64)"); // halfway between the first two

  const lum = s => s.match(/\d+/g).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (let t = 0; t <= 30; t += 0.5) {
    const [fill, fg] = colour(t);
    assert.ok(fg === "#000" || fg === "#fff");
    const l = lum(fill), contrast = fg === "#000" ? (l + 0.05) / 0.05 : 1.05 / (l + 0.05);
    assert.ok(contrast >= 4.5, `total ${t}: ${contrast}`);
  }
});

test("formatting (N5)", () => {
  assert.equal(num(19.5), "19,5");
  assert.equal(num(14), "14");
  assert.equal(date("2024-08-09"), "9. aug. 2024");
});

// Section 9: add, edit and delete visits. `logic.x` and not a named import, so a missing function fails one test, not the file.
const form = (over = {}) => ({ dato: "2025-07-01", havn: "Ny Havn", type: "havn", lat: 55.12345, lon: 10.98765,
  ratings: { besejlingsforhold: 1, toilet: 2, bad: 3, koekken_sejlerstue: 4, specials: 5, stemning: 0.5 }, noter: {}, ...over });
const odd = [null, { havn: 7 }]; // records load() skips; they must survive and never throw

test("validate: required fields and rating range (V5, V6)", () => {
  assert.deepEqual(logic.validate(form(), [], null), {});
  assert.deepEqual(logic.validate(form(), odd, null), {});
  assert.deepEqual(logic.validate(form({ dato: "" }), [], null), { dato: "Vælg en dato" });
  assert.deepEqual(logic.validate(form({ havn: "  " }), [], null), { havn: "Skriv havnens navn" });
  assert.deepEqual(logic.validate(form({ lat: null, lon: null }), [], null), { pos: "Vælg en position på kortet" });
  for (const bad of [null, undefined, -0.5, 5.5, 2.25, "3"]) {
    const f = form(); f.ratings.bad = bad;
    assert.deepEqual(logic.validate(f, [], null), { bad: "Vælg en bedømmelse" }, String(bad));
  }
  assert.deepEqual(Object.keys(logic.validate(form({ dato: "", havn: "", lat: null, lon: null, ratings: {} }), [], null)).sort(),
    ["bad", "besejlingsforhold", "dato", "havn", "koekken_sejlerstue", "pos", "specials", "stemning", "toilet"]);
});

test("validate: a harbour has one visit per date (V6)", () => {
  const dup = { havn: "Havnen har allerede et besøg den dato" };
  const taken = { ...good, havn: " Ny Havn ", dato: "2025-07-01" };
  assert.deepEqual(logic.validate(form(), [...odd, taken], null), dup);
  assert.deepEqual(logic.validate(form({ havn: "Ny Havn  " }), [taken], null), dup);
  assert.deepEqual(logic.validate(form({ dato: "2025-07-02" }), [taken], null), {});
  assert.deepEqual(logic.validate(form(), [taken], taken), {}); // editing the visit itself
  assert.deepEqual(logic.validate(form(), [{ ...taken, total: 99 }], taken), {}); // changed by someone else: apply() reports it, not this
  assert.deepEqual(logic.validate(form(), [taken], { ...taken, dato: "2025-06-30" }), dup); // moved onto another visit's date
});

test("toRecord: the stored record (V5, V7)", () => {
  const r = logic.toRecord(form({ havn: "  Ny Havn ", noter: { total: " dyr ", toilet: "  ", bad: "", stemning: "fin" } }), null);
  assert.deepEqual(Object.keys(r), ["dato", "havn", "type", "lat", "lon", "ratings", "total", "noter"]);
  assert.deepEqual(Object.keys(r.ratings), ["besejlingsforhold", "toilet", "bad", "koekken_sejlerstue", "specials", "stemning"]);
  assert.equal(r.total, 15.5);
  assert.equal(r.havn, "Ny Havn");
  assert.deepEqual([r.lat, r.lon], [55.1235, 10.9877]);
  assert.deepEqual(r.noter, { stemning: "fin", total: "dyr" });
  assert.deepEqual(logic.toRecord(form(), null).noter, {});

  const edited = logic.toRecord(form(), { ...good, pris: 290, noter: { toilet: 3 } });
  assert.deepEqual(Object.keys(edited), ["dato", "havn", "type", "lat", "lon", "ratings", "total", "noter", "pris"]);
  assert.equal(edited.pris, 290);
  assert.equal(edited.havn, "Ny Havn");
  assert.deepEqual(edited.noter, {}); // the non-text note is dropped
});

test("apply: add, replace and remove on the raw records (S3)", () => {
  const a = { ...good, havn: "A" }, b = { ...good, havn: "B" }, c = { ...good, havn: "C" };
  const records = [a, null, b, { havn: 7 }, { ...b }], before = JSON.stringify(records);

  assert.deepEqual(logic.apply(records, { add: c }), [...records, c]);
  assert.deepEqual(logic.apply(records, { replace: { ...b }, with: c }), [a, null, c, { havn: 7 }, b]); // place kept, first of two equal
  assert.deepEqual(logic.apply(records, { remove: { ...b } }), [a, null, { havn: 7 }, b]);
  assert.equal(JSON.stringify(records), before); // input untouched

  for (const gone of [c, { ...a, total: 7 }]) { // deleted, or one field changed, by someone else
    assert.throws(() => logic.apply(records, { replace: gone, with: c }));
    assert.throws(() => logic.apply(records, { remove: gone }));
  }
});

test("serialize: the file format (S5)", () => {
  const records = [{ ...good, havn: "Lyø Havn" }, null];
  const text = logic.serialize(records);
  assert.equal(text, JSON.stringify(records, null, 2) + "\n");
  assert.deepEqual(JSON.parse(text), records);
  assert.ok(text.includes("Lyø Havn"));
});

test("commitMessage (S4)", () => {
  const r = { havn: " Lyø Havn ", dato: "2024-08-04" };
  assert.equal(logic.commitMessage("add", r), "Tilføj besøg: Lyø Havn 2024-08-04");
  assert.equal(logic.commitMessage("replace", r), "Ret besøg: Lyø Havn 2024-08-04");
  assert.equal(logic.commitMessage("remove", r), "Slet besøg: Lyø Havn 2024-08-04");
});

test("load: each visit keeps its raw record", () => {
  const { harbours } = logic.load([null, good]);
  assert.equal(harbours[0].visits[0].raw, good);
});
