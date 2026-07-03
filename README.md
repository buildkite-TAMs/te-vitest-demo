# Test Engine Lab: Vitest (JavaScript)

A hands-on lab that takes a plain Vitest suite and wires it into **Buildkite Test
Engine** using the official [`buildkite-test-collector`](https://github.com/buildkite/test-collector-javascript)
package. By the end you'll have real test analytics — timings, pass/fail history,
and flaky-test detection — flowing into a Test Engine suite.

**Time:** ~15 minutes · **Level:** beginner · **Agent:** any Linux agent with Docker (`queue: aws`)

---

## What's in this repo

```
te-vitest-demo/
├── lib/calculator.js            # trivial code under test
├── test/
│   ├── calculator.test.js       # 6 passing tests
│   └── flaky.test.js            # opt-in flaky test for the stretch lab
├── vitest.config.js             # ← the Test Engine wiring lives here
├── package.json                 # adds the buildkite-test-collector package
└── .buildkite/pipeline.yml      # runs vitest in node:20 and reports to Test Engine
```

The only line that connects Vitest to Test Engine is in `vitest.config.js`:

```js
reporters: ["default", "buildkite-test-collector/vitest/reporter"],
```

(`includeTaskLocation: true` is also set so Test Engine captures line/column.)
Everything else is a normal JavaScript project.

---

## Lab steps

### 1. Create a Test Engine suite and grab its token

1. In Buildkite, go to **Test Engine → New suite**.
2. Name it `vitest-demo`, choose **Vitest** as the framework.
3. Copy the **API token** it shows you (this is your `BUILDKITE_ANALYTICS_TOKEN`).

### 2. Make the token available to the pipeline (as a Buildkite secret)

This repo uses **Buildkite secrets** — the token is stored encrypted in the
cluster and pulled at job start, never committed and never a plain env var.

1. Create a cluster secret holding the suite token. Its key **cannot** start with
   `BUILDKITE`/`BK`, so we call it `VITEST_ANALYTICS_TOKEN`:

   ```bash
   curl -H "Authorization: Bearer $TOKEN" \
     -X POST "https://api.buildkite.com/v2/organizations/tam-sandbox/clusters/<CLUSTER_ID>/secrets" \
     -H "Content-Type: application/json" \
     -d '{
       "key": "VITEST_ANALYTICS_TOKEN",
       "value": "<the suite api_token from step 1>",
       "policy": "- pipeline_slug: te-vitest-demo"
     }'
   ```
   (Or create it in the UI: **Cluster → Secrets → New secret**.)

2. The pipeline declares `secrets: [VITEST_ANALYTICS_TOKEN]`, which injects it as a
   job env var. Because the collector specifically wants `BUILDKITE_ANALYTICS_TOKEN`,
   the step re-exports it:

   ```yaml
   command: 'export BUILDKITE_ANALYTICS_TOKEN="$$VITEST_ANALYTICS_TOKEN" && npm ci && npm test'
   secrets:
     - VITEST_ANALYTICS_TOKEN
   ```

   The `policy` scopes the secret to this pipeline only, and Buildkite redacts the
   value from build logs automatically.

   > ⚠️ **Gotcha — use `$$`, not `$`.** `buildkite-agent pipeline upload`
   > interpolates `$VARIABLE` at **upload time**, which is *before* the secret is
   > injected at runtime — so `$VITEST_ANALYTICS_TOKEN` would expand to an empty
   > string and silently upload nothing. Escaping as `$$VITEST_ANALYTICS_TOKEN`
   > passes a literal `$` through, so the shell expands it at **runtime** inside
   > the container where the secret exists. (Alternatively, put the command in a
   > committed script file — script contents aren't interpolated at upload time.)

### 3. Push this repo and create the pipeline

```sh
# from inside te-vitest-demo/
git init && git add . && git commit -m "Vitest + Test Engine demo"
git remote add origin git@github.com:buildkite-TAMs/te-vitest-demo.git
git push -u origin main
```

Create a pipeline pointing at the repo (the `.buildkite/pipeline.yml` is picked
up automatically).

### 4. Run a build

Trigger a build on `main`. Watch the `:vitest: Vitest → Test Engine` step:

```
 ✓ test/calculator.test.js (6 tests)

 Test Files  1 passed (1)
      Tests  6 passed (6)
```

### ✅ Checkpoint

- The build is **green** (6 passed).
- In **Test Engine → vitest-demo** you see a **run** for this build, with all 6
  tests, their durations, and the branch/commit/build attached.

If the run appears but has no branch/commit, the CI env isn't reaching the
collector — check that `propagate-environment: true` is set in the pipeline.

---

## Stretch lab: flaky-test detection

Test Engine spots tests that pass and fail without code changes. Let's create one.

1. Turn on the flaky test by setting an env var on the pipeline (or the build):

   ```
   RUN_FLAKY_LAB=true
   ```

   `test/flaky.test.js` fails ~30% of the time on purpose (it's skipped unless
   `RUN_FLAKY_LAB=true`).

2. Trigger the build **6–10 times** on `main` (Buildkite → **New Build**, or use
   a scheduled build). Some pass, some fail.

3. Open **Test Engine → vitest-demo → Flaky tests**. After a few mixed runs the
   `sometimes passes, sometimes fails` test is flagged **flaky**, with its
   reliability percentage and run history.

### 🎯 Stretch challenge

Add [upload-level tags](https://buildkite.com/docs/test-engine/test-collection/javascript-collectors)
to split results by team or suite. In `vitest.config.js`, pass options to the
reporter:

```js
reporters: [
  "default",
  ["buildkite-test-collector/vitest/reporter", { tags: { owner: "payments" } }],
],
```

Re-run and confirm you can filter by the tag in Test Engine.

---

## What you learned

- Test Engine collection is **one package + one reporter line** — no rewrite of
  tests.
- Results are attributed to a build via the **Buildkite CI environment**, which
  is why `propagate-environment` matters when running inside Docker.
- Flaky detection needs **multiple runs** of the same test to build history.

**Talking point for customers:** the collector is additive and low-risk — it
hooks Vitest's reporter, so a token misconfiguration degrades gracefully (tests
still run, results just don't upload) rather than breaking the build.
