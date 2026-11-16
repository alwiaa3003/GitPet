"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { interactWithPet } from "@/app/actions/pet";
import Mochi from "./Mochi";
import styles from "./PetPlayground.module.css";

const ACTIONS = [
  { kind: "pet", label: "Pet", animation: "happy" },
  { kind: "feed", label: "Feed", animation: "feeding" },
  { kind: "play", label: "Play", animation: "playing" },
];

const ACTION_MS = 2600;
const INTRO_MS = 2400;

/**
 * The interactive pet "room". Interactions trigger animations and raise
 * affection on the server; they never change contribution statistics.
 */
export default function PetPlayground({
  stageId,
  accessory,
  petName,
  message,
  baseAnimation,
  baseExpression,
  intro = null,
  size = 240,
  showActions = true,
}) {
  const [override, setOverride] = useState(intro);
  const [speech, setSpeech] = useState(message);
  const [pending, startTransition] = useTransition();
  const timer = useRef(null);

  useEffect(() => {
    if (!intro) return undefined;
    timer.current = setTimeout(() => setOverride(null), INTRO_MS);
    return () => clearTimeout(timer.current);
  }, [intro]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const isEgg = stageId === "egg";
  // Hatching plays on the egg sprite, then reveals the baby.
  const displayStage = override === "hatching" ? "egg" : stageId;
  const animation = override ?? baseAnimation;
  const expression = override ? undefined : baseExpression;

  function play(action) {
    clearTimeout(timer.current);
    setOverride(action.animation);
    startTransition(async () => {
      const result = await interactWithPet(action.kind);
      setSpeech(result.message);
    });
    timer.current = setTimeout(() => setOverride(null), ACTION_MS);
  }

  return (
    <div className={styles.room}>
      <div className={styles.window} aria-hidden="true" />
      <p className={styles.bubble} aria-live="polite">
        {speech}
      </p>
      <div className={styles.stage}>
        <div className={styles.cushion} aria-hidden="true" />
        <Mochi
          stageId={displayStage}
          accessory={accessory}
          animation={animation}
          expression={expression}
          size={size}
          label={isEgg ? `${petName}'s egg` : `${petName}, currently ${animation}`}
        />
      </div>
      <div className={styles.floor} aria-hidden="true" />
      {showActions && (
        <div className={styles.actions} role="group" aria-label={`Interact with ${petName}`}>
          {ACTIONS.map((action) => (
            <button
              key={action.kind}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => play(action)}
              disabled={pending || isEgg}
              title={isEgg ? "Hatch the egg with your first contribution" : undefined}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
