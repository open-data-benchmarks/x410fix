---
name: twitterapi-io-410-scanner
description: Scan Python, TypeScript, JavaScript, Go, JSON, and YAML files offline for dead api.twitterapi.io HTTP 410 endpoints and legacy TWITTERAPI_IO_KEY env vars.
---
# twitterapi.io HTTP 410 Codebase Scanner
Run `x410fix scan . --fail-on-hits` in CI to catch any remaining `api.twitterapi.io` calls returning `410 service_discontinued`.
