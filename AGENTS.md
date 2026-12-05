[RELEASE_JS_ACCESS][CRITICAL]
- MUST NOT directly open, read, inspect, print, grep, search, summarize, or quote files under `releaseJs/`
- Files under `releaseJs/` are externally sourced artifacts and are for programmatic runtime access only
- MUST treat `releaseJs/` contents as opaque data
- MAY reference file paths, filenames, file counts, file sizes, checksums, or metadata when needed
- MAY allow application code, tests, or build tools to read `releaseJs/` as part of normal execution
- MAY run `tools/release-stats.mjs`, which reads `releaseJs/` and prints aggregate statistics only (sizes, line counts, construct counts); no permission is needed to run it, and it MUST NOT be extended to print file content
- MUST NOT use tools such as `cat`, `sed`, `head`, `tail`, `less`, `rg`, `grep`, editors, or file previews to inspect `releaseJs/` file contents
- If debugging requires understanding behavior involving `releaseJs/`, inspect the consuming code and logs instead of opening the source files
- If direct content inspection of `releaseJs/` seems necessary, MUST ask the user for explicit permission first
