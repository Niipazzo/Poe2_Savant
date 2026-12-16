# ADR 0001: Tech selection

## Status

Accepted 2026-12-16

## Context

Players need a compact overlay alongside Path of Exile 2, expandable market evidence and interactive crafting paths. Delivery must fit a single portable Windows executable.

## Decision

- Use TypeScript with Electron for desktop integration and React for the interface.
- Use the Node toolchain for the shared TypeScript code and React ecosystem. See [dependencies](../conventions.md#dependencies).
- Store preferences, sessions and cached observations locally. SQLite remains a candidate pending validation.
- Deliver one Windows EXE. Keep persistent state across executable replacement.
- Follow the [Node pack](../code-quality/node.md#tests) for Vitest and Playwright Test.

## Consequences

Web components support rapid iteration on pricing tables and crafting paths. Measure memory use and input latency alongside the game. Validate hotkey conflicts, focus behaviour and portable packaging on Windows. Keep heavy computation off the UI thread.

## Alternatives considered

- C# and WPF offer native Windows integration. The team prioritised web UI iteration and shared TypeScript over the potential footprint advantage.
- A separate native calculation engine introduces a second runtime and build chain. Revisit if profiling demonstrates a need.
