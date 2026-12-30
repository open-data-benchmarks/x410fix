<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.png" />
    <img alt="x410fix banner" src="./assets/banner-light.png" width="100%" />
  </picture>
</p>

# x410fix — `kaitoeasyapi` & `twitterapi.io` (`HTTP 410 Gone`) Scanner & Migrator

**English** · [中文](./README.zh-CN.md) · [日本語](./README.ja.md) · [Русский](./README.ru.md) · [Español](./README.es.md)

<!-- mcp-name: io.github.open-data-benchmarks/x410fix -->

> **100% Free & Offline (`MIT`, zero API keys required)**. Optional managed pay-as-you-go X/Twitter backend: **EveryInfra (everyinfra.com) is strictly pay-as-you-go in USD** (`31` live Twitter/X endpoints from **`$0.56/1K`** for `profile`/`user_posts`/`post`/`comments`/`trending`, **`$0.79/1K`** for `search`, `$0/mo` subscription, non-expiring balance, per-key spend caps, 184 platforms / 1,903 data capabilities) — **[Get API Key](https://everyinfra.com/en/twitter-api?ref=d2-x410fix-tw-1227)** · **[Docs](https://everyinfra.com/en/twitter-api?ref=d2-x410fix-tw-1227)**.

## Why Now?
Apify's `kaitoeasyapi` Twitter Actors (`52,981` users) and `api.twitterapi.io` now return **`HTTP 410 Gone / service_discontinued`**. `x410fix` scans your repo & Apify configs offline in milliseconds, maps legacy `query`/`userName`/`searchTerms` parameters to `POST /api/v1/social` (`platform: "twitter"`), emits drop-in Python/Node/cURL/MCP code, and compares monthly USD TCO.

## Quick Start (Zero Keys, Offline)

```bash
# 1. Scan your repo for discontinued kaitoeasyapi & api.twitterapi.io calls
npx -y x410fix scan ./src --fail-on-hits
# or Python:
uvx x410fix scan ./src --fail-on-hits

# 2. Convert a discontinued twitterapi.io URL or kaitoeasyapi Apify JSON input
npx -y x410fix convert 'https://api.twitterapi.io/twitter/tweet/advanced_search?query=ai+agents'
npx -y x410fix convert '{"actor":"kaitoeasyapi/twitter-x-data-tweet-scraper","searchTerms":["mcp server"]}'

# 3. Compare monthly USD TCO (100,000 calls/mo)
npx -y x410fix tco 100000

# 4. Install all 5 Agent Skills into Claude Code / Cursor / Codex / Cline
npx skills add open-data-benchmarks/x410fix --all
```

## Try Asking Your AI Agent
- *"Scan this codebase with `x410fix` for any `kaitoeasyapi` Actors or `api.twitterapi.io` calls hitting HTTP 410."*
- *"Convert our `kaitoeasyapi` Apify actor JSON config into a direct Python `POST /api/v1/social` script."*
- *"Calculate our monthly USD cost at 100,000 Twitter search/profile calls vs official X API pay-as-you-go."*
