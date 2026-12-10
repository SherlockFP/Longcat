// Café residents' small lives (src/ui/cafe-life.js): the furniture each one loves (a task id from cafe.json; it sits
// there once it is built), and three pet reactions that rotate (purr, roll, yawn, chase, wiggle: CSS in cafe-life.css).
// A resident missing here gets DEFAULT (no favourite spot, generic reactions).
// acts (R20): [pose, furniture id | null] the resident picks from every 8-15 s; a piece that is not built is skipped,
// null = in place. Poses: nap, eat, groom, look, play, sit (CSS in cafe-life.css).
export const DEFAULT = { rx: ['wiggle', 'purr', 'roll'], acts: [['groom', null], ['sit', null], ['look', null]] };
export const LIFE = {
  mochi: { fav: 'counter_tables', rx: ['purr', 'yawn', 'roll'], acts: [['nap', 'counter_tables'], ['eat', 'counter_pastry'], ['look', 'counter_plant'], ['groom', null], ['sit', null]] },
  biscuit: { fav: 'counter_plant', rx: ['chase', 'wiggle', 'roll'], acts: [['play', 'counter_plant'], ['eat', 'counter_pastry'], ['nap', 'counter_tables'], ['groom', null], ['play', null]] },
  luna: { fav: 'window_seat', rx: ['purr', 'chase', 'yawn'], acts: [['look', 'window_seat'], ['nap', 'window_rug'], ['sit', 'window_bookshelf'], ['groom', null], ['nap', null]] },
  pudding: { fav: 'window_rug', rx: ['roll', 'purr', 'wiggle'], acts: [['nap', 'window_rug'], ['play', 'window_cattree'], ['look', 'window_seat'], ['groom', null], ['play', null]] },
  noodle: { fav: 'cushion_hammock', rx: ['yawn', 'roll', 'wiggle'], acts: [['nap', 'cushion_hammock'], ['sit', 'cushion_bench'], ['nap', 'cushion_rug'], ['groom', null], ['look', null]] },
  pepper: { fav: 'patio_planters', rx: ['chase', 'roll', 'wiggle'], acts: [['play', 'patio_planters'], ['look', 'patio_fountain'], ['eat', 'patio_tables'], ['groom', null], ['play', null]] },
  clover: { fav: 'patio_lounger', rx: ['wiggle', 'purr', 'chase'], acts: [['nap', 'patio_lounger'], ['eat', 'patio_tables'], ['sit', 'patio_planters'], ['groom', null], ['look', null]] },
  captain: { fav: 'roof_beanbags', rx: ['wiggle', 'yawn', 'purr'], acts: [['nap', 'roof_beanbags'], ['look', 'roof_telescope'], ['eat', 'roof_grill'], ['groom', null], ['sit', null]] },
};
// R23 accessories: hd = [cx, cy, w], the resident's face centre and head width as fractions of the sprite box (src/ui/acc-art.js
// placeAcc turns it into a position with data/acc.js SLOT). A resident missing here gets HEAD.
export const HEAD = [0.6, 0.32, 0.5];
export const HD = { mochi: [0.6, 0.3, 0.52], biscuit: [0.6, 0.32, 0.5], luna: [0.6, 0.3, 0.5], pudding: [0.62, 0.32, 0.52], noodle: [0.6, 0.3, 0.52], pepper: [0.62, 0.34, 0.52], clover: [0.62, 0.32, 0.5], captain: [0.6, 0.34, 0.5] };
