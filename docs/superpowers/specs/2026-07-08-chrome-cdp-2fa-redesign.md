# Chrome CDP + macOS 2FA Redesign

## Goals

- Replace the browser automation core with Chrome CDP as the default path while keeping Firefox BiDi only as a temporary fallback.
- Treat macOS 2FA as an explicit state machine: stale codes are captured before Allow, Allow must be observed/confirmed before reading, and the final code must be formatted and stable.
- Put ChromeTest probe gate in front of formal Chrome runs so automation-risk signals can block risky sessions early.
- Separate business flow, browser adapter, macOS actor, and diagnostics so each part is testable without real Apple UI.

## Core Invariants

- Never accept a verification code before Allow has been observed and confirmed.
- Never accept a code that was visible before the current Allow phase.
- Never accept OCR text unless the raw popup text matches `NNN NNN`.
- Never fill the web form until the macOS code window has been dismissed or the actor has attempted dismissal.
- Chrome CDP runs must report whether probe gate was skipped, passed, or blocked.

## Architecture

- `browser-engine.js` owns `BROWSER_ENGINE`, Chrome/Firefox executable paths, profile paths, and probe base configuration.
- `chrome-cdp/*` owns Chrome launch, CDP JSON-RPC, target attachment, DOM lookup, and human-like input primitives.
- `apple-account-flow.js` owns browser-independent Apple login sequencing.
- `chrome-account-adapter.js` maps that business flow onto Chrome CDP selectors and input commands.
- `mac-2fa/state.js` owns the 2FA state machine.
- `mac-2fa/actor.js` owns orchestration around an injected macOS adapter.
- `mac-2fa/system-adapter.js` wraps existing AppleScript/Swift popup helpers.
- `probe-gate.js` owns ChromeTest gate URL construction, fetch, and PASS/BLOCK interpretation.

## Current Compatibility

Chrome CDP is the default engine. Firefox can be selected temporarily with `BROWSER_ENGINE=firefox` or `--browser=firefox`.
