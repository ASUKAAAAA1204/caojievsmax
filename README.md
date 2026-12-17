# wxwordtool · Chinese vocabulary on mobile

**15,003 offline entries, built for mobile.** wxwordtool pairs an Expo and React Native client with a shared vocabulary engine. A dedicated audit suite checks categories, blocked glosses and representative lookups against a versioned set of fixtures.

[Mobile app](apps/mobile) · [Domain logic](packages/domain) · [Architecture](docs/mobile-target-architecture.md) · [Quality baseline](docs/QUALITY_BASELINE.md)

## Run the mobile workspace

Use Node.js and npm from the repository root. Start with the checked-in dictionary; rebuilding it is a separate maintenance task.

```bash
npm ci
npm run typecheck --workspace @wxwordtool/mobile
npm run mobile:start
```

Use `npm run mobile:android` for the native Android workflow. The former mini-program and cloud functions are not part of this workspace.

## Check the dictionary before changing it

| Command | Purpose |
| --- | --- |
| `npm run quality:test` | Check the generated lexicon against thresholds and core fixtures |
| `npm run quality:lexicon` | Generate the audit reports for inspection |
| `npm run build:offline-dictionary` | Regenerate dictionary assets after changing inputs |
| `npm run quality:gate` | Enforce the full audit and fixture checks |

### Category coverage · below release threshold

The checked-in snapshot contains **2,145 categorized entries out of 15,003** (14.30%). The [audit](scripts/audit-lexicon-product-quality.js) requires at least **80%**. A category counts only when it is a non-empty string after trimming. The ratio tracks category metadata coverage.

When updating the source vocabulary, review uncategorized entries, regenerate the dictionary, and rerun the gate. Inspect the [core fixtures](quality-fixtures/core-inputs.json) and [assertions](tests/lexicon-product-quality-tests.js) separately: an early assertion failure can hide later failures.

The most recent locally generated report may differ from the [committed report](reports/lexicon-product-quality.md).
