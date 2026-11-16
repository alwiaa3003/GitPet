// Integration tests against real PostgreSQL semantics (in-memory PGlite).
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createSession, invalidateSessionToken, validateSessionToken, SESSION_TTL_MS } from "../src/lib/auth/session-store.js";
import {
  deleteUser,
  getOAuthAccount,
  getPet,
  getRecentEvents,
  getSnapshots,
  getSyncState,
  getUserByLogin,
  getUsersDueForSync,
  recordInteraction,
  updatePetForUser,
  updatePreferences,
  upsertGitHubUser,
  upsertSnapshot,
} from "../src/lib/database/repositories.js";
import { decryptSecret, encryptSecret, parseEncryptionKey, sha256 } from "../src/lib/security/crypto.js";
import { recomputeUser, syncUser, yearsToFetch } from "../src/lib/sync/sync-user.js";
import { loadWidgetCard } from "../src/lib/widget/data.js";
import { createTestDb, githubFetchMock, jsonResponse, profileFixture, streakMap, viewerProfileBody } from "./helpers.js";

const KEY = parseEncryptionKey(Buffer.alloc(32, 7).toString("base64"));
const decryptToken = (payload) => decryptSecret(payload, KEY);

let db;
let close;

before(async () => {
  ({ db, close } = await createTestDb());
});

after(async () => {
  await close();
});

async function makeUser(overrides = {}) {
  const profile = profileFixture(overrides);
  return upsertGitHubUser(db, { profile, encryptedToken: encryptSecret(`token-for-${profile.login}`, KEY) });
}

describe("token storage", () => {
  it("stores OAuth tokens encrypted, never in plaintext", async () => {
    const user = await makeUser({ githubId: 1, login: "alice" });
    const account = await getOAuthAccount(db, user.id);
    assert.ok(!account.accessTokenEncrypted.includes("token-for-alice"));
    assert.equal(decryptToken(account.accessTokenEncrypted), "token-for-alice");
  });

  it("detects tampering with encrypted tokens", () => {
    const encrypted = encryptSecret("secret", KEY);
    const parts = encrypted.split(":");
    parts[3] = Buffer.from("tampered").toString("base64url");
    assert.throws(() => decryptSecret(parts.join(":"), KEY));
  });

  it("creates pet, preferences and sync rows on first sign-in, and updates on re-login", async () => {
    const user = await makeUser({ githubId: 2, login: "bob" });
    assert.equal((await getPet(db, user.id)).name, "Mochi");
    const again = await upsertGitHubUser(db, {
      profile: profileFixture({ githubId: 2, login: "bob-renamed" }),
      encryptedToken: encryptSecret("new", KEY),
    });
    assert.equal(again.id, user.id, "same GitHub id → same user");
    assert.equal((await getUserByLogin(db, "BOB-RENAMED")).id, user.id, "login lookup is case-insensitive");
  });
});

describe("sessions", () => {
  it("creates, validates and invalidates sessions; stores only a hash", async () => {
    const user = await makeUser({ githubId: 3, login: "carol" });
    const { token } = await createSession(db, user.id);
    const result = await validateSessionToken(db, token);
    assert.equal(result.user.id, user.id);
    assert.equal(result.session.id, sha256(token));
    assert.notEqual(result.session.id, token);

    await invalidateSessionToken(db, token);
    assert.equal(await validateSessionToken(db, token), null);
  });

  it("rejects expired, unknown and malformed tokens", async () => {
    const user = await makeUser({ githubId: 4, login: "dave" });
    const past = new Date(Date.now() - SESSION_TTL_MS - 1000);
    const { token } = await createSession(db, user.id, past);
    assert.equal(await validateSessionToken(db, token), null);
    assert.equal(await validateSessionToken(db, "x".repeat(43)), null);
    assert.equal(await validateSessionToken(db, "'; drop table users; --"), null);
    assert.equal(await validateSessionToken(db, undefined), null);
  });

  it("slides the expiry forward for active sessions", async () => {
    const user = await makeUser({ githubId: 5, login: "erin" });
    const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 3600 * 1000);
    const { token } = await createSession(db, user.id, twentyDaysAgo);
    const result = await validateSessionToken(db, token);
    assert.equal(result.refreshed, true);
    assert.ok(new Date(result.session.expiresAt) > new Date(Date.now() + 29 * 24 * 3600 * 1000));
  });

  it("deleting a user removes their sessions and data", async () => {
    const user = await makeUser({ githubId: 6, login: "frank" });
    const { token } = await createSession(db, user.id);
    await deleteUser(db, user.id);
    assert.equal(await validateSessionToken(db, token), null);
    assert.equal(await getPet(db, user.id), null);
  });
});

describe("user data isolation", () => {
  it("only modifies the owner's pet", async () => {
    const a = await makeUser({ githubId: 10, login: "owner-a" });
    const b = await makeUser({ githubId: 11, login: "owner-b" });
    await updatePetForUser(db, a.id, { name: "Biscuit" });
    await recordInteraction(db, a.id, { affectionGain: 5 });
    assert.equal((await getPet(db, a.id)).name, "Biscuit");
    assert.equal((await getPet(db, a.id)).affection, 5);
    assert.equal((await getPet(db, b.id)).name, "Mochi");
    assert.equal((await getPet(db, b.id)).affection, 0);
  });

  it("keeps snapshots per user", async () => {
    const a = await makeUser({ githubId: 12, login: "snap-a" });
    const b = await makeUser({ githubId: 13, login: "snap-b" });
    await upsertSnapshot(db, a.id, { year: 2024, totalContributions: 3, restrictedCount: 0, days: { "2024-01-01": 3 } });
    assert.equal((await getSnapshots(db, a.id)).length, 1);
    assert.equal((await getSnapshots(db, b.id)).length, 0);
  });
});

describe("widget privacy", () => {
  it("hides pets until the owner opts in, without revealing whether the user exists", async () => {
    const user = await makeUser({ githubId: 20, login: "shy-cat" });
    const other = await makeUser({ githubId: 21, login: "nosy" });
    assert.equal((await loadWidgetCard(db, "shy-cat")).status, "private");
    assert.equal((await loadWidgetCard(db, "no-such-user")).status, "missing");
    // Another signed-in user cannot preview a private widget.
    assert.equal((await loadWidgetCard(db, "shy-cat", { preview: true, viewerUserId: other.id })).status, "private");
    // The owner can.
    const own = await loadWidgetCard(db, "shy-cat", { preview: true, viewerUserId: user.id });
    assert.equal(own.status, "ok");
    assert.equal(own.isOwnerPreview, true);

    await updatePreferences(db, user.id, { widgetPublic: true, widgetShowStreak: false, widgetShowTotal: false });
    const pub = await loadWidgetCard(db, "SHY-CAT");
    assert.equal(pub.status, "ok");
    assert.equal(pub.card.currentStreak, null, "streak hidden when not shared");
    assert.equal(pub.card.totalContributions, null, "total hidden when not shared");
  });

  it("reflects the correct stage and streak from stored data", async () => {
    const user = await makeUser({ githubId: 22, login: "streaky" });
    await updatePreferences(db, user.id, { widgetPublic: true, widgetShowStreak: true, widgetShowTotal: true });
    const now = new Date("2024-06-15T12:00:00Z");
    await upsertSnapshot(db, user.id, { year: 2024, totalContributions: 10, restrictedCount: 0, days: streakMap("2024-06-15", 10) });
    const { card } = await loadWidgetCard(db, "streaky", { now });
    assert.equal(card.stageId, "teen");
    assert.equal(card.currentStreak, 10);
    assert.equal(card.totalContributions, 10);
  });
});

describe("contribution sync", () => {
  const now = new Date("2024-06-15T12:00:00Z");

  it("decides which years need fetching", () => {
    const snapshots = [
      { year: 2023, fetchedAt: new Date("2024-02-01T00:00:00Z") }, // final
      { year: 2022, fetchedAt: new Date("2022-12-30T00:00:00Z") }, // fetched before year end → refetch
    ];
    assert.deepEqual(yearsToFetch({ contributionYears: [2024, 2023, 2022, 2021], snapshots, now }), [2024, 2022, 2021]);
  });

  it("syncs history, evolves the pet, unlocks achievements and records events", async () => {
    const user = await makeUser({ githubId: 4242, login: "octo-dev" });
    const { fetchImpl, calls } = githubFetchMock({
      profile: viewerProfileBody({ years: [2024, 2023] }),
      calendars: { 2024: streakMap("2024-06-15", 8, 2), 2023: { "2023-05-01": 4 } },
    });
    const result = await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    assert.equal(result.status, "ok");
    assert.equal(calls.length, 3, "profile + one call per year");
    assert.equal(calls[0].headers.Authorization, "bearer token-for-octo-dev");

    const pet = await getPet(db, user.id);
    assert.equal(pet.stage, "teen");
    const state = await getSyncState(db, user.id);
    assert.equal(state.currentStreak, 8);
    assert.equal(state.totalContributions, 20);
    assert.equal(state.consecutiveFailures, 0);

    const events = await getRecentEvents(db, user.id);
    const types = events.map((e) => e.type);
    assert.ok(types.includes("joined"));
    assert.ok(events.some((e) => e.type === "achievement" && e.data.achievementId === "streak-7"));

    // Next day: one more contribution → contribution + streak events, no duplicates.
    const tomorrow = new Date("2024-06-16T12:00:00Z");
    const next = githubFetchMock({
      profile: viewerProfileBody({ years: [2024, 2023] }),
      calendars: { 2024: { ...streakMap("2024-06-15", 8, 2), "2024-06-16": 3 } },
    });
    const second = await syncUser({ db, userId: user.id, decryptToken, fetchImpl: next.fetchImpl, now: tomorrow });
    assert.equal(second.status, "ok");
    assert.equal(next.calls.length, 2, "2023 snapshot is final, only 2024 is refetched");
    const newTypes = second.events.map((e) => e.type);
    assert.ok(newTypes.includes("contribution"));
    assert.ok(newTypes.includes("streak"));
    assert.ok(!newTypes.includes("joined"));
  });

  it("keeps the evolution stage after a missed day", async () => {
    const user = await makeUser({ githubId: 31, login: "keeper" });
    await upsertSnapshot(db, user.id, { year: 2024, totalContributions: 31, restrictedCount: 0, days: streakMap("2024-03-31", 31) });
    await recomputeUser({ db, userId: user.id, now: new Date("2024-04-01T12:00:00Z") });
    assert.equal((await getPet(db, user.id)).stage, "adult");
    // Snapshot later loses history (e.g. only the current year is available).
    await upsertSnapshot(db, user.id, { year: 2024, totalContributions: 1, restrictedCount: 0, days: { "2024-04-20": 1 } });
    await recomputeUser({ db, userId: user.id, now: new Date("2024-05-01T12:00:00Z") });
    assert.equal((await getPet(db, user.id)).stage, "adult", "persisted stage is never lowered");
  });

  it("marks the token invalid on authentication errors and stops background syncs", async () => {
    const user = await makeUser({ githubId: 32, login: "expired" });
    const fetchImpl = async () => jsonResponse({ message: "Bad credentials" }, { status: 401 });
    const result = await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    assert.equal(result.status, "reauth");
    assert.equal((await getOAuthAccount(db, user.id)).tokenStatus, "invalid");
    const due = await getUsersDueForSync(db, { now: new Date("2030-01-01T00:00:00Z") });
    assert.ok(!due.some((d) => d.userId === user.id));
  });

  it("backs off exponentially after failures", async () => {
    const user = await makeUser({ githubId: 33, login: "flaky" });
    const fetchImpl = async () => jsonResponse({}, { status: 502 });
    await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    const first = await getSyncState(db, user.id);
    await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    const second = await getSyncState(db, user.id);
    assert.equal(second.consecutiveFailures, 2);
    assert.equal(second.lastError, "github_unavailable");
    assert.ok(second.nextSyncAfter - now > first.nextSyncAfter - now);
  });

  it("rejects a token that belongs to a different GitHub account", async () => {
    const user = await makeUser({ githubId: 34, login: "mismatch" });
    const { fetchImpl } = githubFetchMock({ profile: viewerProfileBody({ databaseId: 999 }) });
    const result = await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    assert.equal(result.status, "reauth");
  });

  it("throttles repeated manual refreshes", async () => {
    const user = await makeUser({ githubId: 35, login: "eager" });
    const { fetchImpl } = githubFetchMock({ profile: viewerProfileBody({ databaseId: 35, login: "eager" }) });
    await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now });
    const again = await syncUser({ db, userId: user.id, decryptToken, fetchImpl, now, minIntervalMs: 60_000 });
    assert.equal(again.status, "throttled");
  });
});
