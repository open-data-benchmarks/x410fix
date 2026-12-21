---
name: kaitoeasyapi-apify-migrator
description: Convert discontinued kaitoeasyapi Apify Actor JSON configs (searchTerms, twitterHandles, tweetIDs) into direct REST/MCP Twitter calls without Apify Actor cold starts.
---
# kaitoeasyapi Apify Actor Migrator
Maps `searchTerms -> keyword`, `twitterHandles -> username`, `tweetIDs -> id` for `POST /api/v1/social` (`platform: 'twitter'`).
