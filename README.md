# wxwordtool

Mobile-only workspace for the React Native / Expo version of `wxwordtool`.

## What stays

- `apps/mobile`: the app
- `packages/domain`: shared domain logic used by the mobile app and quality scripts
- `scripts`: offline dictionary build and quality audit scripts
- `tests`: mobile and domain-facing tests
- `quality-fixtures`: fixed quality inputs
- `docs`: active architecture and quality docs
- `reports`: current audit outputs and handoff notes
- `archive/versions`: old snapshots kept outside the main working path

## Structure

```text
wxwordtool/
  apps/
    mobile/
  packages/
    domain/
  scripts/
  tests/
  quality-fixtures/
  docs/
  reports/
  archive/
    versions/
```

## Commands

```bash
npm install
npm run build:offline-dictionary
npm run quality:lexicon
npm run quality:test
npm test
npm run typecheck --workspace @wxwordtool/mobile
npm run mobile:start
npm run mobile:android
```

## Key files

- `docs/QUALITY_BASELINE.md`
- `docs/mobile-target-architecture.md`
- `reports/ai-optimization-handoff.md`
- `reports/lexicon-product-quality.md`
- `reports/wxwordtool-mobile-prd-v2.md`

## Notes

- The WeChat mini-program and cloud function implementation have been removed from the main workspace.
- Generator support files used by mobile quality scripts now live under `packages/domain/src/generator/`.
- The app icon now lives at `apps/mobile/assets/app-icon.png`.
