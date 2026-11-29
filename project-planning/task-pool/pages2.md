# pages2

## Goal

Complete Firelord Set parity in the React subsite.

## Status

Done.

## Deliverables

- Preserve selected plan state per enchant-chain item.
- Add market-price toggle behavior matching legacy `window.firelordSetState.useMarketPrice`.
- Add special forge branch selectors for material IDs 608 and 1048.
- Recompute downstream row costs when plan, market toggle, or forge formula changes.

## Notes

- Implemented React state for selected plan, market-price toggles, and forge formula selection.
- Firelord chain costs recompute downstream when the selected plan, market toggle, or special forge formula changes.
- Special forge branches are preserved for material IDs 608 and 1048.
- Verified with `npx tsc --noEmit` and `npm run build`.
