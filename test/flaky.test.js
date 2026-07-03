// Opt-in flaky test for the stretch lab. Excluded by default; only runs when
// RUN_FLAKY_LAB is set. Fails ~30% of the time on purpose so Test Engine can
// build a pass/fail history and flag it as flaky.
import { describe, test, expect } from "vitest";

const runFlaky = process.env.RUN_FLAKY_LAB === "true";

(runFlaky ? describe : describe.skip)("flaky lab", () => {
  test("sometimes passes, sometimes fails", () => {
    expect(Math.random()).toBeGreaterThan(0.3);
  });
});
