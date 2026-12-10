// Accessories (R23): the loot side. Pure functions over the save data `d` (node tests them in scripts/check-econ.mjs).
// State, created lazily: d.acc = { own: { id: 1 }, claimed: { setId: 1 }, got: drops that gave one }.
// Drops come only from the existing reward sources (milestone chests, boss chests, timed baskets: data/acc.js DROP), roll
// deterministically from the source + a counter, and a piece the player already owns turns into coins (data/acc.js DUP). The first boss chest of a new player always holds FIRST. Which resident wears what: save.data.cafeLife.acc.
import { ACCS, SETS, DROP, DUP, FIRST, RARITY } from '../../data/acc.js';

export { ACCS, SETS, DROP, DUP };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const BY = Object.fromEntries(ACCS.map((a) => [a.id, a]));
export const item = (id) => BY[id] || null;

export function state(d) {
  const a = isObj(d.acc) ? d.acc : (d.acc = {});
  a.own = isObj(a.own) ? Object.fromEntries(Object.keys(a.own).filter((k) => BY[k]).map((k) => [k, 1])) : {};
  a.claimed = isObj(a.claimed) ? Object.fromEntries(Object.keys(a.claimed).filter((k) => SETS.some((s) => s.id === k)).map((k) => [k, 1])) : {};
  a.got = Number.isInteger(a.got) && a.got >= 0 ? a.got : 0;
  return a;
}
export const owns = (d, id) => !!state(d).own[id];
export const count = (d) => Object.keys(state(d).own).length;
export const setOf = (id) => SETS.find((s) => s.id === id);
export const inSet = (setId) => ACCS.filter((a) => a.set === setId);
export const setDone = (d, setId) => inSet(setId).every((a) => owns(d, a.id));
export const setHave = (d, setId) => inSet(setId).filter((a) => owns(d, a.id)).length;

// a stable 0..1 from a string (a replayed save drops the same)
function h01(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
// what a chest / basket of this source, tier and counter holds -> { acc: id, dup: coins (0 = new) } or null
export function drop(d, src, tier, seed) {
  const T = DROP[src] && DROP[src][tier];
  if (!T) return null;
  const key = `${src}:${tier}:${seed}`;
  const first = src === 'boss' && count(d) === 0;
  if (!first && h01(key + 'p') * 100 >= T.p) return null;
  if (first) return { acc: FIRST, dup: 0 };
  let w = h01(key + 'r') * T.r.reduce((a, b) => a + b, 0);
  let rar = RARITY[0];
  for (let i = 0; i < T.r.length; i++) { if (w < T.r[i]) { rar = RARITY[i]; break; } w -= T.r[i]; }
  const pool = ACCS.filter((a) => a.rar === rar);
  const a = pool[Math.floor(h01(key + 'i') * pool.length)];
  return { acc: a.id, dup: owns(d, a.id) ? DUP[rar] : 0 };
}
// pay a drop into the save (a duplicate's coins are already in the loot's coins)
export function grant(d, id) {
  const a = state(d);
  if (!BY[id] || a.own[id]) return false;
  a.own[id] = 1;
  a.got++;
  return true;
}
// a finished set's reward, once -> coins paid (0 when not done / already taken)
export function claim(d, setId) {
  const s = setOf(setId);
  const a = state(d);
  if (!s || a.claimed[setId] || !setDone(d, setId)) return 0;
  a.claimed[setId] = 1;
  d.coins += s.coins;
  return s.coins;
}
// who wears what: cafeLife.acc = { residentId: accId }; one accessory sits on one resident at a time
export function wornBy(d, id) { const w = d.cafeLife && isObj(d.cafeLife.acc) ? d.cafeLife.acc : {}; return Object.keys(w).find((r) => w[r] === id) || null; }
export function equip(d, resId, id) {
  if (!isObj(d.cafeLife)) d.cafeLife = {};
  const w = isObj(d.cafeLife.acc) ? d.cafeLife.acc : (d.cafeLife.acc = {});
  if (!id) { delete w[resId]; return true; }
  if (!owns(d, id)) return false;
  for (const r of Object.keys(w)) if (w[r] === id) delete w[r];
  w[resId] = id;
  return true;
}
