# Chrome CDP + 2FA Implementation Plan

## Completed In This Branch

1. Add browser engine configuration and `.env.example` options.
2. Add Chrome CDP launch/client/target/DOM/input infrastructure.
3. Add Chrome account adapter and browser-independent Apple account flow.
4. Add Chrome account browser phase with dependency injection for tests.
5. Add 2FA state machine, actor, and existing macOS-system adapter wrapper.
6. Add ChromeTest probe gate utility functions.
7. Add focused regression tests for each new layer.

## Remaining Manual Validation

1. Run `npm run test:chrome-cdp` for local unit coverage.
2. Run `RUN_CHROME_SMOKE=1 npm run test:chrome-smoke` to verify local Chrome launches and CDP screenshot capture.
3. Run `BROWSER_ENGINE=chrome npm run flow:browser-only` with a real Apple account and observe the Allow/code/fill sequence.
4. Configure `PROBE_BASE` and `PROBE_SESSION_ID` before formal Chrome runs if ChromeTest gate is required.
