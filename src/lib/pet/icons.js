// Hand-drawn 10×10 pixel icons used for achievements, stats and decorations.
// Characters map to sprites.PALETTE; "." is transparent.

import { PALETTE } from "./sprites.js";

const ICONS = {
  sprout: [
    "..........",
    "...ll.....",
    "..lLLl.ll.",
    "...lLLlLl.",
    "....oLLl..",
    ".....L....",
    ".....L....",
    "...tttt...",
    "...tttt...",
    "....tt....",
  ],
  paw: [
    "..........",
    "..tt..tt..",
    "..tt..tt..",
    "tt......tt",
    "tt.tttt.tt",
    "..tttttt..",
    ".tttttttt.",
    ".tttttttt.",
    "..tt..tt..",
    "..........",
  ],
  flame: [
    "....t.....",
    "....tt....",
    "...ttt.t..",
    "..tttyttt.",
    "..ttyyytt.",
    ".tttyyyytt",
    ".ttyyeyytt",
    ".ttyyeeytt",
    "..ttyyytt.",
    "...ttttt..",
  ],
  star: [
    "....yy....",
    "....yy....",
    "...yyyy...",
    "yyyyyyyyyy",
    ".yyyyyyyy.",
    "..yyyyyy..",
    "..yyyyyy..",
    ".yyy..yyy.",
    ".yy....yy.",
    "..........",
  ],
  crown: [
    "..........",
    "y...y....y",
    "yy.yyy..yy",
    "yyyyyyyyyy",
    "yypyyyypyy",
    "yyyyyyyyyy",
    "YYYYYYYYYY",
    "..........",
    "..........",
    "..........",
  ],
  trophy: [
    "..........",
    ".yyyyyyyy.",
    "yyyyyyyyyy",
    "y.yyyyyy.y",
    ".yyyyyyyy.",
    "..yyyyyy..",
    "....yy....",
    "....YY....",
    "..YYYYYY..",
    "..oooooo..",
  ],
  heart: [
    "..........",
    ".tt...tt..",
    "tppt.tppt.",
    "tpwpttpppt",
    "tppppppppt",
    ".tpppppt..",
    "..tpppt...",
    "...tpt....",
    "....t.....",
    "..........",
  ],
  fish: [
    "..........",
    "..........",
    "....mmm...",
    "M..mmmmm..",
    "MMmmmmkmm.",
    "MMmmmmmmmm",
    "M..mmmmm..",
    "....mmm...",
    "..........",
    "..........",
  ],
  gem: [
    "..........",
    "..mmmmmm..",
    ".mwmmmmMm.",
    "mmmmmmmmMM",
    ".mmmmmmMM.",
    "..mmmmMM..",
    "...mmMM...",
    "....MM....",
    "..........",
    "..........",
  ],
  calendar: [
    "..o....o..",
    "tttttttttt",
    "tttttttttt",
    "eeeeeeeeee",
    "elelleleee",
    "eeeeeeeeee",
    "elleleleLe",
    "eeeeeeeeee",
    "eleeleleee",
    "eeeeeeeeee",
  ],
  lock: [
    "..........",
    "...oooo...",
    "..o....o..",
    "..o....o..",
    ".oooooooo.",
    ".occcccco.",
    ".occcocco.",
    ".occcocco.",
    ".occcccco.",
    ".oooooooo.",
  ],
  sparkle: [
    "..........",
    "....y.....",
    "....y.....",
    "...yyy....",
    ".yyywyyy..",
    "...yyy....",
    "....y.....",
    "....y.....",
    "..........",
    "..........",
  ],
};

export const ICON_NAMES = Object.keys(ICONS);

/** Returns merged rects for an icon: [{ x, y, w, fill }]. */
export function iconRects(name) {
  const rows = ICONS[name] ?? ICONS.sparkle;
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const fill = PALETTE[ch];
      if (!fill) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) end += 1;
      rects.push({ x, y, w: end - x, fill });
      x = end;
    }
  });
  return rects;
}
