import { PALETTE, buildSprite, faceAnchors } from "@/lib/pet/sprites";
import styles from "./Mochi.module.css";

// Mochi, rendered from the shared pixel sprite. Pure markup + CSS animation,
// so it works in Server Components and costs no client JavaScript.
//
// animation: idle | sleeping | happy | celebrating | feeding | playing | hatching | evolving

const EXPRESSION_FOR_ANIMATION = {
  sleeping: "sleepy",
  happy: "happy",
  celebrating: "joy",
  feeding: "munch",
  playing: "joy",
  evolving: "sparkle",
};

function Rects({ rects }) {
  return rects.map((r) => (
    <rect key={`${r.x}-${r.y}-${r.c}`} x={r.x} y={r.y} width={r.w} height={1} fill={PALETTE[r.c]} />
  ));
}

function Px({ points, fill, className }) {
  return (
    <g className={className}>
      {points.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />
      ))}
    </g>
  );
}

const Z_SMALL = [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]];
const HEART = [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
const CONFETTI = [
  [4, 3, "#f0a07c"], [8, 1, "#7fa66f"], [24, 2, "#e9b23f"], [27, 6, "#a993d6"],
  [2, 9, "#e9b23f"], [29, 12, "#f0a07c"], [6, 6, "#a993d6"], [22, 0, "#7fa66f"],
];

function Effects({ animation, stageId }) {
  if (animation === "sleeping") {
    const top = stageId === "baby" ? 6 : 2;
    return (
      <g aria-hidden="true">
        <g className={styles.z1} transform={`translate(24 ${top + 4})`}>
          <Px points={Z_SMALL} fill="#94765f" />
        </g>
        <g className={styles.z2} transform={`translate(27 ${top})`}>
          <Px points={Z_SMALL} fill="#94765f" />
        </g>
      </g>
    );
  }
  if (animation === "happy" || animation === "playing") {
    return (
      <g aria-hidden="true">
        <g className={styles.heart1} transform="translate(4 6)">
          <Px points={HEART} fill="#e8848a" />
        </g>
        <g className={styles.heart2} transform="translate(25 4)">
          <Px points={HEART} fill="#f0a07c" />
        </g>
      </g>
    );
  }
  if (animation === "celebrating") {
    return (
      <g aria-hidden="true" className={styles.confetti}>
        {CONFETTI.map(([x, y, fill], i) => (
          <rect key={i} x={x} y={y} width={1} height={1} fill={fill} className={styles[`c${i % 3}`]} />
        ))}
      </g>
    );
  }
  if (animation === "feeding") {
    return (
      <g aria-hidden="true" className={styles.bowl}>
        <rect x={1} y={28} width={7} height={1} fill="#5b3a29" />
        <rect x={1} y={29} width={7} height={2} fill="#d9805f" />
        <rect x={2} y={31} width={5} height={1} fill="#bf6547" />
        <rect x={2} y={27} width={2} height={1} fill="#c9b6ea" />
        <rect x={5} y={27} width={2} height={1} fill="#f4c552" />
        <rect x={3} y={26} width={3} height={1} fill="#a993d6" />
      </g>
    );
  }
  return null;
}

function Blink({ stageId, expression }) {
  const face = faceAnchors(stageId);
  if (!face || !(expression === "open" || expression === "sparkle")) return null;
  const rows = Array.from({ length: face.eyeH }, (_, i) => face.eyeY + i);
  return (
    <g className={styles.blink} aria-hidden="true">
      {[face.leftEyeX, face.rightEyeX].map((x) => (
        <g key={x}>
          {rows.map((y) => (
            <rect key={y} x={x} y={y} width={2} height={1} fill={PALETTE.g} />
          ))}
          <rect x={x} y={face.eyeY + face.eyeH - 1} width={2} height={1} fill={PALETTE.o} />
        </g>
      ))}
    </g>
  );
}

/**
 * @param {object} props
 * @param {string} props.stageId
 * @param {string} [props.expression]  overrides the animation's default face
 * @param {string} [props.accessory]
 * @param {string} [props.animation]
 * @param {number|string} [props.size]
 * @param {string} [props.label]  accessible description
 */
export default function Mochi({
  stageId = "baby",
  expression,
  accessory = "none",
  animation = "idle",
  size = 192,
  label,
  className = "",
}) {
  const isEgg = stageId === "egg";
  const face = expression ?? EXPRESSION_FOR_ANIMATION[animation] ?? "open";
  const sprite = buildSprite({ stageId, expression: face, accessory, cracked: isEgg && animation === "hatching" });
  const { layers } = sprite;
  const description = label ?? (isEgg ? "Mochi's egg" : `Mochi the cat, ${stageId} stage`);

  return (
    <div
      className={`${styles.mochi} ${styles[animation] ?? ""} ${isEgg ? styles.egg : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="-1 -1 34 34" shapeRendering="crispEdges" role="img" aria-label={description}>
        <rect className={styles.shadow} x={8} y={31} width={16} height={1} fill="#5b3a29" opacity={0.14} />
        {animation === "evolving" && <circle className={styles.glow} cx={16} cy={18} r={15} fill="#f8db8f" />}
        <g className={styles.figure}>
          {layers.back?.length > 0 && (
            <g className={styles.wings}>
              <Rects rects={layers.back} />
            </g>
          )}
          {layers.tail && (
            <g className={styles.tail}>
              <Rects rects={layers.tail} />
            </g>
          )}
          <Rects rects={layers.body} />
          {layers.accessory && <Rects rects={layers.accessory} />}
          {layers.front && <Rects rects={layers.front} />}
          {layers.face && <Rects rects={layers.face} />}
          {!isEgg && animation === "idle" && <Blink stageId={stageId} expression={face} />}
        </g>
        {sprite.sparkles.map(([x, y], i) => (
          <rect key={`${x}-${y}`} className={i % 2 ? styles.twinkleAlt : styles.twinkle} x={x} y={y} width={1} height={1} fill="#e9b23f" />
        ))}
        <Effects animation={animation} stageId={stageId} />
      </svg>
    </div>
  );
}
