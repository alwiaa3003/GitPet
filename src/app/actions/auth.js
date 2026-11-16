"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE } from "@/lib/auth/cookies";
import { endSession } from "@/lib/auth/session";

export async function signOutAction() {
  await endSession();
  redirect("/");
}

export async function exitDemoAction() {
  const store = await cookies();
  store.delete(DEMO_COOKIE);
  redirect("/");
}
