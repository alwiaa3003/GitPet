import { iconRects } from "@/lib/pet/icons";

/** A 10×10 pixel-art icon rendered as crisp SVG. Decorative unless `label` is given. */
export default function PixelIcon({ name, size = 20, label, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 10 10"
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
      style={{ flex: "none" }}
    >
      {iconRects(name).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
