// One entitlement per app, shared across iOS / Android / web via RevenueCat.
// The Space preview unlock is a local flag only — real payment is StoreKit /
// Play Billing / web checkout in the native + web builds. Never invent a
// purchase: if RevenueCat reports no entitlement, the user is on the free tier.

export interface Entitlement {
  /** RevenueCat entitlement id — one per app. */
  id: string;
  /** True only when RevenueCat confirms an active entitlement for this user. */
  active: boolean;
}

export interface FreeTier {
  freeQuestionCount: number;
  freeMockCount: number;
}

export const PART107_ENTITLEMENT = "pro" as const;
export const GERMAN_ENTITLEMENT = "lifetime" as const;

// Audit 2026-12-21: free tiers rebalanced to the research recommendation.
// Part 107: 100 free questions + 1 free full 60Q mock. German: all questions
// free (the learner's 310) + 1 free mock per day.
export const PART107_FREE: FreeTier = { freeQuestionCount: 100, freeMockCount: 1 };
export const GERMAN_FREE: FreeTier = { freeQuestionCount: 460, freeMockCount: 1 };

/** Can this user start a question? Free tier = first N questions of the bank. */
export function canAccessQuestion(ent: Entitlement, free: FreeTier, questionIndex: number): boolean {
  return ent.active || questionIndex < free.freeQuestionCount;
}

/** Can this user start a timed mock? Part 107 allows 1 free mock in total;
 * German allows 1 free mock per day (pass mocksUsedToday for the German app). */
export function canStartMock(ent: Entitlement, free: FreeTier, mocksUsed: number): boolean {
  return ent.active || mocksUsed < free.freeMockCount;
}

// Prices — audit 2026-12-21 (verification-audit.md). Part 107 was $29.99
// launch / $39.99 full: too high vs the $14.99–$24.99 market. German was
// €9.99: above the €4.99–€5.99 cluster. Change only with a pricing decision
// recorded in the app's ASO.md — never silently.
export const PART107_PRICE = { launchUsd: 19.99, fullUsd: 24.99, kind: "one-time" } as const;
export const GERMAN_PRICE = { launchEur: 4.99, fullEur: 6.99, kind: "one-time" } as const;
