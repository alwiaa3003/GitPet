"use client";

import { useActionState } from "react";
import { renamePet, setAccessory } from "@/app/actions/pet";
import SubmitButton from "@/components/ui/SubmitButton";
import { PET_NAME_MAX } from "@/lib/validation";
import Mochi from "./Mochi";
import styles from "./PetForms.module.css";

function Status({ state }) {
  if (!state?.message) return null;
  return (
    <p className={state.ok ? styles.ok : styles.error} role={state.ok ? "status" : "alert"}>
      {state.message}
    </p>
  );
}

export function RenameForm({ currentName, disabled }) {
  const [state, action] = useActionState(renamePet, null);
  return (
    <form action={action} className={styles.form}>
      <div className="field">
        <label htmlFor="pet-name">Pet name</label>
        <div className={styles.row}>
          <input
            id="pet-name"
            name="name"
            className="input"
            defaultValue={currentName}
            maxLength={PET_NAME_MAX}
            required
            autoComplete="off"
            disabled={disabled}
          />
          <SubmitButton className="btn btn-primary" disabled={disabled}>
            Rename
          </SubmitButton>
        </div>
        <span className="field-hint">Up to {PET_NAME_MAX} characters. Shown on your dashboard and README widget.</span>
      </div>
      <Status state={state} />
    </form>
  );
}

export function AccessoryForm({ accessories, current, stageId, disabled }) {
  const [state, action] = useActionState(setAccessory, null);
  return (
    <form action={action} className={styles.form}>
      <fieldset className={styles.fieldset} disabled={disabled}>
        <legend className="field-label">Accessory</legend>
        <div className={styles.options}>
          {accessories.map((a) => (
            <label key={a.id} className={styles.option}>
              <input type="radio" name="accessory" value={a.id} defaultChecked={a.id === current} />
              <span className={styles.optionCard}>
                <Mochi stageId={stageId === "egg" ? "baby" : stageId} accessory={a.id} animation="static" expression="happy" size={64} label="" />
                <span>{a.name}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitButton className="btn btn-secondary" disabled={disabled}>
        Save accessory
      </SubmitButton>
      <Status state={state} />
    </form>
  );
}
