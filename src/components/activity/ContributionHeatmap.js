"use client";

import { useState } from "react";
import { addDays, formatDateLabel } from "@/lib/utils/dates";
import styles from "./ContributionHeatmap.module.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describe(count, date) {
  const label = formatDateLabel(date);
  if (count === 0) return `No contributions on ${label}`;
  return `${count} contribution${count === 1 ? "" : "s"} on ${label}`;
}

/**
 * GitHub-inspired heatmap. Receives compact precomputed data from the server
 * (see lib/activity/calendar.js) and only handles hover / selection.
 */
export default function ContributionHeatmap({ heatmap, caption = "Contribution calendar", compact = false }) {
  const { startDate, counts, levels, months, weeks } = heatmap;
  const lastIndex = counts.length - 1;
  const [selected, setSelected] = useState(lastIndex);
  const [hovered, setHovered] = useState(null);
  const shown = hovered ?? selected;
  const shownDate = addDays(startDate, shown);

  return (
    <figure className={`${styles.figure} ${compact ? styles.compact : ""}`}>
      <figcaption className="visually-hidden">{caption}</figcaption>
      <div className={styles.scroller}>
        <div className={styles.calendar} style={{ "--weeks": weeks }}>
          <div className={styles.months} aria-hidden="true">
            {months.map((m) => (
              <span key={`${m.label}-${m.column}`} style={{ gridColumnStart: m.column + 1 }}>
                {m.label}
              </span>
            ))}
          </div>
          <div className={styles.weekdays} aria-hidden="true">
            {WEEKDAYS.map((d, i) => (
              <span key={d}>{i % 2 === 1 ? d : ""}</span>
            ))}
          </div>
          <div className={styles.grid} role="group" aria-label={caption} onMouseLeave={() => setHovered(null)}>
            {counts.map((count, i) => {
              const date = addDays(startDate, i);
              return (
                <button
                  key={date}
                  type="button"
                  className={`${styles.cell} ${styles[`l${levels[i]}`]} ${i === selected ? styles.selected : ""}`}
                  aria-label={describe(count, date)}
                  aria-pressed={i === selected}
                  onMouseEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setSelected(i)}
                  tabIndex={i === selected ? 0 : -1}
                  onKeyDown={(event) => {
                    const delta = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
                    if (delta === undefined) return;
                    event.preventDefault();
                    const next = Math.max(0, Math.min(lastIndex, i + delta));
                    setSelected(next);
                    event.currentTarget.parentElement.children[next]?.focus();
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div className={styles.footer}>
        <p className={styles.detail} aria-live="polite">
          <strong>{counts[shown] ?? 0}</strong> contribution{counts[shown] === 1 ? "" : "s"} on {formatDateLabel(shownDate)}
        </p>
        <div className={styles.legend} aria-label="Intensity legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={`${styles.swatch} ${styles[`l${l}`]}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </figure>
  );
}
