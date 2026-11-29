# releasedata1

## Goal

Load opaque `releaseJs` artifacts at runtime and expose typed app data without inspecting release file contents.

## Status

Done.

## Deliverables

- Added runtime release loader using `config/versions.json` and script injection.
- Added `ReleaseData` and core data shape types.
- Added item sprite rendering with `IMAGE_SHEET` alias handling and arrow composition support.
- Added market price localStorage store, CSV parse/export, row merge, and price priority helpers.
- Added Google Sheet loading through the browser Google Charts runtime.

## Notes

The implementation treats `releaseJs/` as opaque and only reads values through normal browser runtime execution.
