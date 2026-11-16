"use server";

import { refresh } from "next/cache";
import { DEMO_READ_ONLY, NOT_SIGNED_IN, getActionContext } from "@/lib/auth/action-context";
import { getPet, insertEvents, recordInteraction, updatePetForUser } from "@/lib/database/repositories";
import { limiters } from "@/lib/security/rate-limit";
import { validateAccessory, validateInteraction, validatePetName } from "@/lib/validation";

// Interactions are purely cosmetic: they raise affection and trigger an
// animation, but never touch contribution statistics or evolution.
const INTERACTIONS = {
  pet: { gain: 2, message: (name) => `${name} purrs and leans into your hand.` },
  feed: { gain: 3, message: (name) => `${name} munches a fish-shaped treat. Delicious!` },
  play: { gain: 4, message: (name) => `${name} pounces on the cursor and does a little victory spin.` },
};

export async function interactWithPet(kind) {
  const parsed = validateInteraction(kind);
  if (!parsed.ok) return { ok: false, message: parsed.error };
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  const interaction = INTERACTIONS[parsed.value];

  if (ctx.mode === "demo") {
    return { ok: true, demo: true, kind: parsed.value, message: interaction.message("Mochi") };
  }

  const limit = limiters.interaction(`interact:${ctx.user.id}`);
  if (!limit.allowed) return { ok: false, message: "Mochi needs a short break — try again in a moment." };

  const pet = await recordInteraction(ctx.db, ctx.user.id, { affectionGain: interaction.gain });
  if (!pet) return { ok: false, message: "Pet not found." };
  return { ok: true, kind: parsed.value, affection: pet.affection, message: interaction.message(pet.name) };
}

export async function renamePet(_previous, formData) {
  const parsed = validatePetName(formData.get("name"));
  if (!parsed.ok) return { ok: false, message: parsed.error };
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  const before = await getPet(ctx.db, ctx.user.id);
  if (!before) return { ok: false, message: "Pet not found." };
  if (before.name === parsed.value) return { ok: true, message: "That's already their name!" };

  await updatePetForUser(ctx.db, ctx.user.id, { name: parsed.value });
  await insertEvents(ctx.db, ctx.user.id, [{ type: "renamed", data: { from: before.name, to: parsed.value } }]);
  refresh();
  return { ok: true, message: `Say hello to ${parsed.value}!` };
}

export async function setAccessory(_previous, formData) {
  const parsed = validateAccessory(formData.get("accessory"));
  if (!parsed.ok) return { ok: false, message: parsed.error };
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  await updatePetForUser(ctx.db, ctx.user.id, { accessory: parsed.value });
  refresh();
  return { ok: true, message: "Looking sharp!" };
}
