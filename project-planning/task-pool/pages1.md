# pages1

## Goal

Port the main legacy pages into React routes backed by shared data and calculation helpers.

## Status

Done.

## Deliverables

- Added Wiki routes: Item, forging, carpentry, npc, Pet, Skill Quest, objects, MonsterBook, Monster Book Debuff.
- Added calculator/value routes: Forging Cost, Carpentry Cost, Recycle, Enchanting, Monster Worth, Open Item, Key Worth, Rare Key, Present, Breeding, MOS Market.
- Added Market Price Integration route with editor, CSV import/export, Google Sheet load, and preview table.
- Added Version Comparison route using runtime-loaded historical release snapshots.
- Added Firelord Set route with target selection and core enchant-chain best-plan display.

## Notes

Firelord Set is functional as a React route but does not yet fully match the legacy page's market-price toggle and special forge-branch interactions.
