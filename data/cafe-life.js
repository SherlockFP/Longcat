// Café residents' small lives (src/ui/cafe-life.js): the furniture each one loves (a task id from cafe.json; it sits
// there once it is built), and three pet reactions that rotate (purr, roll, yawn, chase, wiggle: CSS in cafe-life.css).
// A resident missing here gets DEFAULT (no favourite spot, generic reactions).
export const DEFAULT = { rx: ['wiggle', 'purr', 'roll'] };
export const LIFE = {
  mochi: { fav: 'counter_tables', rx: ['purr', 'yawn', 'roll'] },
  biscuit: { fav: 'counter_plant', rx: ['chase', 'wiggle', 'roll'] },
  luna: { fav: 'window_seat', rx: ['purr', 'chase', 'yawn'] },
  pudding: { fav: 'window_rug', rx: ['roll', 'purr', 'wiggle'] },
  noodle: { fav: 'cushion_hammock', rx: ['yawn', 'roll', 'wiggle'] },
  pepper: { fav: 'patio_planters', rx: ['chase', 'roll', 'wiggle'] },
  clover: { fav: 'patio_lounger', rx: ['wiggle', 'purr', 'chase'] },
  captain: { fav: 'roof_beanbags', rx: ['wiggle', 'yawn', 'purr'] },
};
