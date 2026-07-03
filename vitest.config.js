// The only wiring that connects Vitest to Test Engine is the reporter below.
// Everything else is a normal Vitest config.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // "default" keeps Vitest's normal console output; the buildkite reporter
    // streams results to Test Engine (using BUILDKITE_ANALYTICS_TOKEN).
    reporters: ["default", "buildkite-test-collector/vitest/reporter"],
    // Enables column + line capture for Test Engine.
    includeTaskLocation: true,
  },
});
