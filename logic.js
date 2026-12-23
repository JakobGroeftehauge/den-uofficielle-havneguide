// Logic for the harbour guide with no DOM access, so it runs under `node --test` (N9).

export const CATS = [["besejlingsforhold","Besejlingsforhold"],["toilet","Toilet"],["bad","Bad"],
                     ["koekken_sejlerstue","Køkken / sejlerstue"],["specials","Specials"],["stemning","Stemning"]];
export const COLS = [["total", "I alt"], ...CATS];
export const TYPES = {havn:"Havn", "turbøje":"Turbøje"};
// One colour scale: red at LO points or less, through orange, yellow and light green, to green at HI or more.
export const LO = 12, HI = 22, STOPS = [[215, 48, 39], [252, 141, 89], [254, 224, 139], [217, 239, 139], [145, 207, 96], [26, 152, 80]];
export const rgb = c => `rgb(${c.join(",")})`;
export function colour(total) { // [fill, text colour with the better contrast on that fill]
  const t = Math.min(1, Math.max(0, (total - LO) / (HI - LO))) * (STOPS.length - 1);
  const i0 = Math.min(Math.floor(t), STOPS.length - 2), a = STOPS[i0], b = STOPS[i0 + 1];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * (t - i0)));
  const lum = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  return [rgb(c), lum > 0.179 ? "#000" : "#fff"];
}
export const num = n => n.toLocaleString("da-DK");
// UTC, so the date written in the data does not shift for visitors west of UTC.
export const date = d => new Date(d).toLocaleDateString("da-DK", {day:"numeric", month:"short", year:"numeric", timeZone:"UTC"});

const isNum = n => typeof n === "number" && Number.isFinite(n);
// The round trip rejects dates like 2024-02-30, which Chrome otherwise rolls over to 1 March.
const isDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d)) && new Date(d).toISOString().startsWith(d);

// Validates the raw visit records (3.4) and groups them into harbours (3.3).
// Returns {harbours, messages}; messages are for the console. A value of the wrong type counts as missing.
export function load(records) {
  const messages = [], byName = new Map();
  for (const raw of records) {
    const r = Object(raw), ratings = Object(r.ratings);
    const name = typeof r.havn === "string" ? r.havn.trim() : "";
    if (!name || !isDate(r.dato) || !CATS.every(([key]) => isNum(ratings[key]))) {
      messages.push(`Visit skipped, dato, havn or a rating is missing or invalid: havn ${JSON.stringify(r.havn)}, dato ${JSON.stringify(r.dato)}`);
      continue;
    }
    const sum = CATS.reduce((s, [key]) => s + ratings[key], 0);
    if (!isNum(r.total)) messages.push(`${name} ${r.dato}: total is missing, using the sum of the ratings (${sum})`);
    else if (r.total !== sum) messages.push(`${name} ${r.dato}: total ${r.total} does not equal the sum of the ratings (${sum})`);
    const visit = {
      raw, dato: r.dato, type: typeof r.type === "string" ? r.type : "", ratings, total: isNum(r.total) ? r.total : sum,
      noter: Object.fromEntries(Object.entries(Object(r.noter)).filter(([, note]) => typeof note === "string")),
      pos: isNum(r.lat) && isNum(r.lon) ? [r.lat, r.lon] : null,
    };
    (byName.get(name) || byName.set(name, []).get(name)).push(visit);
  }
  // One harbour per name; visits newest first, so visits[0] is the latest.
  const harbours = [...byName].map(([name, vs]) => {
    vs.sort((a, b) => b.dato.localeCompare(a.dato));
    const pos = vs.find(v => v.pos)?.pos ?? null;
    if (!pos) messages.push(`${name}: no visit has lat/lon, so the harbour gets no pin`);
    return {name, visits: vs, latest: vs[0], type: vs[0].type, pos};
  });
  return {harbours, messages};
}

export const value = (h, key) => key === "total" ? h.latest.total : h.latest.ratings[key];

export function search(harbours, text) {
  const needle = text.trim().toLocaleLowerCase("da");
  return harbours.filter(h => h.name.toLocaleLowerCase("da").includes(needle));
}

// Ties are always newest first, whichever direction is chosen.
export const sort = (harbours, key, desc) => [...harbours].sort((a, b) =>
  (value(a, key) - value(b, key)) * (desc ? -1 : 1) || b.latest.dato.localeCompare(a.latest.dato));

// Section 9: changes work on the raw records, so records that load() skips are written back untouched.
// The form is {dato, havn, type, lat, lon, ratings: {category: number | null}, noter: {category or "total": string}}.

// One Danish message per failing field (V5, V6). `original` is the raw record being edited, or null for a new visit.
export function validate(form, records, original) {
  const errors = {}, name = form.havn.trim();
  const same = r => typeof r?.havn === "string" && r.havn.trim() === name && r.dato === form.dato;
  if (!isDate(form.dato)) errors.dato = "Vælg en dato";
  if (!name) errors.havn = "Skriv havnens navn";
  // Skipped for the edited visit itself, also when it is no longer among the records: apply() reports that as changed.
  else if (!same(original) && records.some(same)) errors.havn = "Havnen har allerede et besøg den dato";
  if (!isNum(form.lat) || !isNum(form.lon)) errors.pos = "Vælg en position på kortet";
  for (const [key] of CATS) {
    const r = form.ratings[key];
    if (!isNum(r) || r < 0 || r > 5 || r % 0.5) errors[key] = "Vælg en bedømmelse";
  }
  return errors;
}

// The record to store. Keys in the order of the hand-written file; any other field on `original` is kept after them.
export function toRecord(form, original) {
  const round = n => Math.round(n * 1e4) / 1e4, ratings = {}, noter = {};
  for (const [key] of CATS) ratings[key] = form.ratings[key];
  for (const key of [...CATS.map(c => c[0]), "total"]) if (form.noter[key]?.trim()) noter[key] = form.noter[key].trim();
  const record = {dato: form.dato, havn: form.havn.trim(), type: form.type, lat: round(form.lat), lon: round(form.lon),
                  ratings, total: CATS.reduce((sum, [key]) => sum + ratings[key], 0), noter};
  return {...record, ...original, ...record}; // first spread sets the key order, last one the values
}

// `change` is {add: record}, {replace: original, with: record} or {remove: original}. Returns a new array.
// Records have no id, so the target is the first record equal to `original`; none means someone else changed or deleted it.
export function apply(records, change) {
  if ("add" in change) return [...records, change.add];
  const target = JSON.stringify("replace" in change ? change.replace : change.remove);
  const i = records.findIndex(r => JSON.stringify(r) === target);
  if (i < 0) throw new Error("The visit is no longer in the file as it was loaded");
  return [...records.slice(0, i), ..."replace" in change ? [change.with] : [], ...records.slice(i + 1)];
}

export const serialize = records => JSON.stringify(records, null, 2) + "\n"; // the one file format (S5)

export const commitMessage = (action, record) =>
  `${{add: "Tilføj", replace: "Ret", remove: "Slet"}[action]} besøg: ${record.havn.trim()} ${record.dato}`;
