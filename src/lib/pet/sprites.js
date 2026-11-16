// Mochi's pixel-art definition.
//
// Each stage is described with a few simple shapes (ellipses, triangles,
// rectangles, strokes) on a 32×32 grid. The rasterizer turns shapes into
// pixels, adds a 1px outline automatically and merges horizontal runs into
// rectangles. The same output feeds both the animated React component and
// the static README widget, so Mochi looks identical everywhere.

export const GRID = 32;

export const PALETTE = {
  o: "#5b3a29", // outline — warm brown
  g: "#f0a35e", // ginger fur
  d: "#d27a3e", // dark ginger stripes
  c: "#fdeccf", // cream fur
  p: "#f4a7a3", // pink (ears, nose)
  k: "#3a2618", // eyes
  w: "#ffffff", // highlights
  b: "#f6b5a4", // blush
  y: "#f4c552", // gold
  Y: "#c9952f", // dark gold
  m: "#d6c8f0", // celestial lavender
  M: "#a993d6", // deep lavender
  l: "#a9c79c", // sage
  L: "#7aa36d", // deep sage
  t: "#d9805f", // terracotta
  e: "#fff4e2", // egg shell
  s: "#f3bd86", // egg spots
};

// ---------------------------------------------------------------------------
// Rasterizer
// ---------------------------------------------------------------------------

function insideEllipse(px, py, s) {
  let dx = px - s.cx;
  let dy = py - s.cy;
  if (s.rot) {
    const a = (-s.rot * Math.PI) / 180;
    const rx = dx * Math.cos(a) - dy * Math.sin(a);
    const ry = dx * Math.sin(a) + dy * Math.cos(a);
    dx = rx;
    dy = ry;
  }
  return (dx * dx) / (s.rx * s.rx) + (dy * dy) / (s.ry * s.ry) <= 1;
}

function insideTriangle(px, py, [a, b, c]) {
  const sign = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const p = [px, py];
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function distanceToSegment(px, py, [x1, y1], [x2, y2]) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len = vx * vx + vy * vy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / len));
  const cx = x1 + t * vx;
  const cy = y1 + t * vy;
  return Math.hypot(px - cx, py - cy);
}

function shapeContains(shape, px, py) {
  switch (shape.t) {
    case "ellipse":
      return insideEllipse(px, py, shape);
    case "rect":
      return px >= shape.x && px < shape.x + shape.w && py >= shape.y && py < shape.y + shape.h;
    case "tri":
      return insideTriangle(px, py, shape.pts);
    case "stroke":
      for (let i = 0; i < shape.pts.length - 1; i += 1) {
        if (distanceToSegment(px, py, shape.pts[i], shape.pts[i + 1]) <= shape.r) return true;
      }
      return false;
    default:
      return false;
  }
}

/**
 * Rasterizes shapes into a grid of palette keys. `px` shapes are explicit
 * pixel lists drawn after everything else (and are excluded from outlining
 * when `noOutline` is set on the layer).
 */
export function rasterize(shapes, { outline = true, width = GRID, height = GRID } = {}) {
  const grid = Array.from({ length: height }, () => Array(width).fill(null));
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (const shape of shapes) {
        if (shape.t === "px") continue;
        if (shapeContains(shape, x + 0.5, y + 0.5)) grid[y][x] = shape.c;
      }
    }
  }
  for (const shape of shapes) {
    if (shape.t !== "px") continue;
    for (const [x, y] of shape.pts) {
      if (x >= 0 && y >= 0 && x < width && y < height) grid[y][x] = shape.c;
    }
  }
  if (outline) {
    const filled = (x, y) => y >= 0 && y < height && x >= 0 && x < width && grid[y][x] && grid[y][x] !== "o";
    const toOutline = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (grid[y][x]) continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) toOutline.push([x, y]);
      }
    }
    for (const [x, y] of toOutline) grid[y][x] = "o";
  }
  return grid;
}

/** Merges horizontal runs of the same colour into rectangles. */
export function gridToRects(grid) {
  const rects = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (!c) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === c) end += 1;
      rects.push({ x, y, w: end - x, c });
      x = end;
    }
  });
  return rects;
}

function pixels(c, pts) {
  return { t: "px", c, pts };
}

function mirror(points) {
  return points.map(([x, y]) => [GRID - x, y]);
}

function earPair(outer, inner) {
  return [
    { t: "tri", c: "g", pts: outer },
    { t: "tri", c: "g", pts: mirror(outer) },
    { t: "tri", c: "p", pts: inner },
    { t: "tri", c: "p", pts: mirror(inner) },
  ];
}

// ---------------------------------------------------------------------------
// Stage bodies
// ---------------------------------------------------------------------------

const BODIES = {
  baby: {
    tail: [
      { t: "stroke", c: "g", r: 1.15, pts: [[20.5, 28], [24, 27.4], [26, 25], [26.4, 21.6]] },
      { t: "stroke", c: "d", r: 1.15, pts: [[26.4, 21.9], [26.4, 21.6]] },
    ],
    body: [
      { t: "ellipse", c: "g", cx: 16, cy: 26, rx: 5.6, ry: 4.3 },
      { t: "ellipse", c: "c", cx: 16, cy: 26.9, rx: 3, ry: 2.8 },
      { t: "ellipse", c: "c", cx: 13.3, cy: 29.6, rx: 1.7, ry: 1.1 },
      { t: "ellipse", c: "c", cx: 18.7, cy: 29.6, rx: 1.7, ry: 1.1 },
      ...earPair(
        [[7.4, 14.6], [8.4, 5.4], [14.8, 10.2]],
        [[9.2, 12.4], [9.5, 8], [12.9, 10.6]],
      ),
      { t: "ellipse", c: "g", cx: 16, cy: 16.5, rx: 8.3, ry: 6.6 },
      { t: "ellipse", c: "c", cx: 16, cy: 19.8, rx: 3.4, ry: 2.1 },
      { t: "rect", c: "d", x: 15, y: 10, w: 2, h: 2 },
      { t: "rect", c: "d", x: 12.6, y: 10.8, w: 1, h: 1.6 },
      { t: "rect", c: "d", x: 18.4, y: 10.8, w: 1, h: 1.6 },
    ],
    face: { eyeY: 15, eyeH: 3, noseY: 18, blushY: 18 },
    anchors: { neckY: 22, headTop: 10, earRightX: 22, sproutY: 9 },
  },
  teen: {
    tail: [
      { t: "stroke", c: "g", r: 1.15, pts: [[21, 28.2], [25, 27.4], [27.4, 23.6], [27.6, 18.6], [26.2, 15.8]] },
      { t: "stroke", c: "d", r: 1.15, pts: [[26.4, 16.2], [26.2, 15.8]] },
    ],
    body: [
      { t: "ellipse", c: "g", cx: 16, cy: 24, rx: 5.9, ry: 6.3 },
      { t: "ellipse", c: "c", cx: 16, cy: 25, rx: 3, ry: 4 },
      { t: "rect", c: "d", x: 10.4, y: 22, w: 1.6, h: 1 },
      { t: "rect", c: "d", x: 10.4, y: 24.5, w: 1.6, h: 1 },
      { t: "rect", c: "d", x: 20, y: 22, w: 1.6, h: 1 },
      { t: "rect", c: "d", x: 20, y: 24.5, w: 1.6, h: 1 },
      { t: "ellipse", c: "c", cx: 13.4, cy: 29.8, rx: 1.8, ry: 1.1 },
      { t: "ellipse", c: "c", cx: 18.6, cy: 29.8, rx: 1.8, ry: 1.1 },
      ...earPair(
        [[8.4, 10.6], [9.2, 2.6], [14.8, 7.4]],
        [[10, 9], [10.2, 5], [13.2, 7.8]],
      ),
      { t: "ellipse", c: "g", cx: 16, cy: 13, rx: 7.3, ry: 5.9 },
      { t: "ellipse", c: "c", cx: 16, cy: 15.9, rx: 3, ry: 1.9 },
      { t: "rect", c: "d", x: 15, y: 7.4, w: 2, h: 2 },
      { t: "rect", c: "d", x: 12.6, y: 8, w: 1, h: 1.6 },
      { t: "rect", c: "d", x: 18.4, y: 8, w: 1, h: 1.6 },
    ],
    face: { eyeY: 12, eyeH: 2, noseY: 14, blushY: 14 },
    anchors: { neckY: 18, headTop: 7, earRightX: 21.5, sproutY: 6 },
  },
  adult: {
    tail: [
      { t: "stroke", c: "g", r: 1.4, pts: [[22, 29.2], [26, 28.6], [28.4, 25.6], [28.8, 21], [27.6, 17.4]] },
      { t: "stroke", c: "d", r: 1.4, pts: [[27.7, 17.7], [27.6, 17.4]] },
      { t: "rect", c: "d", x: 27, y: 22, w: 3, h: 1 },
      { t: "rect", c: "d", x: 26, y: 26, w: 3, h: 1 },
    ],
    body: [
      { t: "ellipse", c: "g", cx: 16, cy: 23.2, rx: 8.1, ry: 7.5 },
      { t: "ellipse", c: "c", cx: 16, cy: 25.2, rx: 4, ry: 4.6 },
      { t: "ellipse", c: "c", cx: 16, cy: 20.6, rx: 4.4, ry: 3 },
      { t: "rect", c: "d", x: 8.6, y: 21, w: 2, h: 1 },
      { t: "rect", c: "d", x: 8.4, y: 23.6, w: 2, h: 1 },
      { t: "rect", c: "d", x: 9, y: 26.2, w: 1.6, h: 1 },
      { t: "rect", c: "d", x: 21.4, y: 21, w: 2, h: 1 },
      { t: "rect", c: "d", x: 21.6, y: 23.6, w: 2, h: 1 },
      { t: "rect", c: "d", x: 21.4, y: 26.2, w: 1.6, h: 1 },
      { t: "ellipse", c: "c", cx: 12.8, cy: 29.9, rx: 2.1, ry: 1.2 },
      { t: "ellipse", c: "c", cx: 19.2, cy: 29.9, rx: 2.1, ry: 1.2 },
      ...earPair(
        [[8.6, 10], [9.6, 2.4], [14.4, 6.6]],
        [[10, 8.6], [10.4, 4.6], [13, 7]],
      ),
      { t: "tri", c: "g", pts: [[8.6, 10.6], [6.6, 15.8], [10.4, 15.4]] },
      { t: "tri", c: "g", pts: mirror([[8.6, 10.6], [6.6, 15.8], [10.4, 15.4]]) },
      { t: "ellipse", c: "g", cx: 16, cy: 12, rx: 7.8, ry: 6.1 },
      { t: "ellipse", c: "c", cx: 16, cy: 15, rx: 3.2, ry: 1.9 },
      { t: "rect", c: "d", x: 15, y: 6, w: 2, h: 2 },
      { t: "rect", c: "d", x: 12.6, y: 6.6, w: 1, h: 1.6 },
      { t: "rect", c: "d", x: 18.4, y: 6.6, w: 1, h: 1.6 },
    ],
    face: { eyeY: 11, eyeH: 2, noseY: 13, blushY: 13 },
    anchors: { neckY: 17, headTop: 6, earRightX: 21.5, sproutY: 5 },
  },
};

const EGG = {
  body: [
    { t: "ellipse", c: "e", cx: 16, cy: 19.6, rx: 7.6, ry: 9.4 },
    { t: "ellipse", c: "s", cx: 12.2, cy: 15.4, rx: 1.7, ry: 1.3 },
    { t: "ellipse", c: "s", cx: 19.6, cy: 13.6, rx: 1.3, ry: 1.1 },
    { t: "ellipse", c: "s", cx: 18.6, cy: 22.4, rx: 2.1, ry: 1.5 },
    { t: "ellipse", c: "s", cx: 12.6, cy: 24.4, rx: 1.3, ry: 1 },
    pixels("w", [[11, 13], [11, 14], [12, 12]]),
  ],
  crack: pixels("o", [
    [9, 19], [10, 18], [11, 19], [12, 20], [13, 19], [14, 18],
    [15, 19], [16, 20], [17, 19], [18, 18], [19, 19], [20, 20], [21, 19], [22, 18],
  ]),
};

// ---------------------------------------------------------------------------
// Stage extras
// ---------------------------------------------------------------------------

const WING = { t: "ellipse", c: "m", cx: 6.6, cy: 17.6, rx: 3.6, ry: 7.4, rot: -28 };
const WING_INNER = { t: "ellipse", c: "M", cx: 7.4, cy: 18.8, rx: 1.4, ry: 4.6, rot: -28 };

const EXTRAS = {
  legendary: {
    front: [
      { t: "rect", c: "y", x: 12.6, y: 3, w: 6.8, h: 2 },
      { t: "tri", c: "y", pts: [[12.6, 3.4], [13.1, 0.4], [14.8, 3.4]] },
      { t: "tri", c: "y", pts: [[14.6, 3.4], [16, 0], [17.4, 3.4]] },
      { t: "tri", c: "y", pts: [[17.2, 3.4], [18.9, 0.4], [19.4, 3.4]] },
      pixels("p", [[15, 3], [16, 3]]),
      pixels("Y", [[13, 4], [14, 4], [17, 4], [18, 4]]),
    ],
    sparkles: [[3, 6], [28, 4], [2, 24], [29, 28]],
  },
  mythical: {
    back: [WING, { ...WING, cx: GRID - WING.cx, rot: 28 }, WING_INNER, { ...WING_INNER, cx: GRID - WING_INNER.cx, rot: 28 }],
    front: [
      pixels("y", [[13, 0], [14, 0], [15, 0], [16, 0], [17, 0], [18, 0], [12, 1], [19, 1]]),
      // A small gold star replaces the middle forehead stripe.
      pixels("y", [[15, 6], [16, 6], [15, 7], [16, 7]]),
      pixels("Y", [[15, 5], [16, 5]]),
    ],
    sparkles: [[2, 5], [29, 3], [1, 27], [30, 25], [27, 11]],
  },
};

// ---------------------------------------------------------------------------
// Accessories (pet customization)
// ---------------------------------------------------------------------------

export const ACCESSORIES = [
  { id: "none", name: "None" },
  { id: "scarf", name: "Sage scarf" },
  { id: "bow", name: "Peach bow" },
  { id: "sprout", name: "Leaf sprout" },
  { id: "bell", name: "Bell collar" },
];

export const ACCESSORY_IDS = ACCESSORIES.map((a) => a.id);

function accessoryShapes(id, anchors) {
  const { neckY, earRightX, sproutY } = anchors;
  switch (id) {
    case "scarf":
      return [
        { t: "rect", c: "l", x: 10, y: neckY, w: 12, h: 2 },
        { t: "rect", c: "L", x: 10, y: neckY + 1, w: 12, h: 1 },
        { t: "rect", c: "L", x: 18, y: neckY + 2, w: 2, h: 3 },
        { t: "rect", c: "l", x: 18, y: neckY + 2, w: 1, h: 3 },
      ];
    case "bow": {
      const x = Math.round(earRightX) - 2;
      const y = sproutY + 3;
      return [
        pixels("p", [[x, y], [x, y + 1], [x, y + 2], [x + 1, y + 1], [x + 3, y + 1], [x + 4, y], [x + 4, y + 1], [x + 4, y + 2]]),
        pixels("t", [[x + 2, y + 1], [x + 1, y], [x + 3, y + 2]]),
      ];
    }
    case "sprout":
      return [
        pixels("L", [[16, sproutY], [16, sproutY - 1]]),
        pixels("l", [[17, sproutY - 2], [18, sproutY - 2], [18, sproutY - 3], [14, sproutY - 2], [15, sproutY - 2], [14, sproutY - 3]]),
      ];
    case "bell":
      return [
        { t: "rect", c: "t", x: 11, y: neckY, w: 10, h: 1 },
        pixels("y", [[15, neckY + 1], [16, neckY + 1], [15, neckY + 2], [16, neckY + 2]]),
        pixels("Y", [[16, neckY + 2]]),
      ];
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------

export const EXPRESSIONS = ["happy", "joy", "sparkle", "sleepy", "calm", "open", "munch"];

const LEFT_EYE_X = 12;
const RIGHT_EYE_X = 18;

function eyePixels(kind, x, eyeY, eyeH) {
  switch (kind) {
    case "happy":
      return [
        pixels("o", [[x - 1, eyeY + 1], [x, eyeY], [x + 1, eyeY], [x + 2, eyeY + 1]]),
      ];
    case "sleepy":
      return [pixels("o", [[x - 1, eyeY + 1], [x, eyeY + 2], [x + 1, eyeY + 2], [x + 2, eyeY + 1]])];
    case "calm":
      return [pixels("o", [[x, eyeY], [x + 1, eyeY]]), pixels("k", [[x, eyeY + 1], [x + 1, eyeY + 1]])];
    case "sparkle": {
      const pts = [];
      for (let dy = 0; dy < eyeH; dy += 1) pts.push([x, eyeY + dy], [x + 1, eyeY + dy]);
      return [pixels("k", pts), pixels("w", [[x, eyeY], [x + 1, eyeY + eyeH - 1]])];
    }
    default: {
      const pts = [];
      for (let dy = 0; dy < eyeH; dy += 1) pts.push([x, eyeY + dy], [x + 1, eyeY + dy]);
      return [pixels("k", pts), pixels("w", [[x, eyeY]])];
    }
  }
}

function faceShapes(expression, face) {
  const { eyeY, eyeH, noseY, blushY } = face;
  const eyeKind =
    expression === "joy" ? "happy" : expression === "munch" ? "happy" : expression;
  const shapes = [
    ...eyePixels(eyeKind, LEFT_EYE_X, eyeY, eyeH),
    ...eyePixels(eyeKind, RIGHT_EYE_X, eyeY, eyeH),
    pixels("p", [[15, noseY], [16, noseY]]),
    pixels("b", [[10, blushY], [11, blushY], [20, blushY], [21, blushY]]),
  ];
  if (expression === "joy" || expression === "munch") {
    shapes.push(pixels("k", [[15, noseY + 1], [16, noseY + 1]]));
    shapes.push(pixels("p", expression === "joy" ? [[15, noseY + 2], [16, noseY + 2]] : [[15, noseY + 2]]));
    shapes.push(pixels("o", [[14, noseY + 1], [17, noseY + 1]]));
  } else if (expression === "sleepy" || expression === "calm") {
    shapes.push(pixels("o", [[15, noseY + 1], [16, noseY + 1]]));
  } else {
    shapes.push(pixels("o", [[14, noseY + 1], [15, noseY + 2], [16, noseY + 2], [17, noseY + 1]]));
  }
  return shapes;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const BODY_FOR_STAGE = {
  baby: "baby",
  teen: "teen",
  adult: "adult",
  legendary: "adult",
  mythical: "adult",
};

const cache = new Map();

/**
 * Builds the layered sprite for a stage.
 * @returns {{ layers: Record<string, Array<{x:number,y:number,w:number,c:string}>>, sparkles: number[][] }}
 */
export function buildSprite({ stageId = "egg", expression = "happy", accessory = "none", cracked = false } = {}) {
  const key = `${stageId}|${expression}|${accessory}|${cracked}`;
  if (cache.has(key)) return cache.get(key);

  let result;
  if (stageId === "egg" || !BODY_FOR_STAGE[stageId]) {
    const shapes = cracked ? [...EGG.body, EGG.crack] : EGG.body;
    result = { layers: { body: gridToRects(rasterize(shapes)) }, sparkles: [] };
  } else {
    const def = BODIES[BODY_FOR_STAGE[stageId]];
    const extras = EXTRAS[stageId] ?? {};
    let bodyShapes = def.body;
    if (stageId === "mythical") {
      // Swap the centre forehead stripe for the star (drawn in `front`).
      bodyShapes = def.body.filter((s) => !(s.t === "rect" && s.x === 15 && s.c === "d"));
    }
    result = {
      layers: {
        back: extras.back ? gridToRects(rasterize(extras.back)) : [],
        tail: gridToRects(rasterize(def.tail)),
        body: gridToRects(rasterize(bodyShapes)),
        accessory: gridToRects(rasterize(accessoryShapes(accessory, def.anchors), { outline: accessory !== "bell" })),
        front: extras.front ? gridToRects(rasterize(extras.front)) : [],
        face: gridToRects(rasterize(faceShapes(expression, def.face), { outline: false })),
      },
      sparkles: extras.sparkles ?? [],
    };
  }
  cache.set(key, result);
  return result;
}

/** Eye/nose anchor rows for a stage (used for blink overlays). */
export function faceAnchors(stageId) {
  const body = BODIES[BODY_FOR_STAGE[stageId]];
  if (!body) return null;
  return { ...body.face, leftEyeX: LEFT_EYE_X, rightEyeX: RIGHT_EYE_X };
}

/** Serialises rects to an SVG fragment (used by the README widget). */
export function rectsToSvg(rects, { offsetX = 0, offsetY = 0, scale = 1 } = {}) {
  return rects
    .map(
      (r) =>
        `<rect x="${offsetX + r.x * scale}" y="${offsetY + r.y * scale}" width="${r.w * scale}" height="${scale}" fill="${PALETTE[r.c]}"/>`,
    )
    .join("");
}

/** ASCII preview, handy when tweaking artwork: node -e "…printSprite(…)". */
export function spriteToAscii(sprite) {
  const grid = Array.from({ length: GRID }, () => Array(GRID).fill("."));
  for (const layer of Object.values(sprite.layers)) {
    for (const r of layer) for (let i = 0; i < r.w; i += 1) grid[r.y][r.x + i] = r.c;
  }
  return grid.map((row) => row.join("")).join("\n");
}
