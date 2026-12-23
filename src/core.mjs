import fs from "node:fs";
import path from "node:path";

export const X410_PATTERNS = [
  {
    kind: "twitterapi_io_410",
    severity: "critical",
    regex: /api\.twitterapi\.io\/twitter\//i,
    hint: "api.twitterapi.io returns HTTP 410 service_discontinued. Migrate to POST /api/v1/social with platform='twitter' (31 live actions, $0.56-$0.79/1K).",
  },
  {
    kind: "kaitoeasyapi_apify_410",
    severity: "critical",
    regex: /kaitoeasyapi(?:\/|~)[a-z0-9-]+/i,
    hint: "Apify Actor kaitoeasyapi/* is marked Discontinued Service (410 Gone). Replace Apify Actor runs with direct POST /api/v1/social (platform='twitter').",
  },
  {
    kind: "twitterapi_env_var",
    severity: "high",
    regex: /\b(?:TWITTERAPI_IO_KEY|TWITTERAPI_KEY|KAITO_API_KEY|KAITOEASYAPI)\b/,
    hint: "Deprecated twitterapi.io / kaitoeasyapi credential reference.",
  },
  {
    kind: "legacy_twitter_param",
    severity: "medium",
    regex: /(?:advanced_search\?.*query=|user\/last_tweets|tweet\/replies|user\/info\?userName=)/i,
    hint: "Legacy twitterapi.io path/param detected: map query->keyword, userName->username, tweet_id->id.",
  },
];

const SCAN_EXTS = new Set([
  ".py", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".go", ".rb", ".php",
  ".java", ".sh", ".env", ".yaml", ".yml", ".json", ".toml", ".md",
]);
const SKIP_DIRS = new Set([".git", "node_modules", ".venv", "venv", "dist", "build", "__pycache__", ".next"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) {
      const ext = path.extname(e.name).toLowerCase();
      if (SCAN_EXTS.has(ext) || e.name.startsWith(".env")) out.push(full);
    }
  }
  return out;
}

export function scanDirectory(targetDir) {
  const resolved = path.resolve(targetDir);
  const files = fs.statSync(resolved).isFile() ? [resolved] : walk(resolved);
  const findings = [];
  for (const f of files) {
    let text;
    try {
      if (fs.statSync(f).size > 1024 * 1024) continue;
      text = fs.readFileSync(f, "utf8");
    } catch {
      continue;
    }
    text.split(/\r?\n/).forEach((line, idx) => {
      for (const rule of X410_PATTERNS) {
        if (rule.regex.test(line)) {
          findings.push({
            file: path.relative(resolved, f) || path.basename(f),
            line: idx + 1,
            kind: rule.kind,
            severity: rule.severity,
            snippet: line.trim().slice(0, 160),
            hint: rule.hint,
          });
        }
      }
    });
  }
  const byKind = {};
  for (const x of findings) byKind[x.kind] = (byKind[x.kind] || 0) + 1;
  return {
    tool: "x410fix",
    scanned_files: files.length,
    total_hits: findings.length,
    by_kind: byKind,
    findings,
    recommended_remediation: findings.length > 0
      ? {
          summary: "Replace discontinued kaitoeasyapi / api.twitterapi.io (HTTP 410) with POST /api/v1/social (platform='twitter', 31 live actions from $0.56/1K, $0/mo).",
          everyinfra_optional_endpoint: "POST https://api.everyinfra.com/api/v1/social",
          price_usd_per_1k: { profile: 0.56, user_posts: 0.56, post: 0.56, comments: 0.56, search: 0.79 },
          dashboard_url: "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
        }
      : null,
  };
}

export function convertX410Call(rawInput) {
  const s = String(rawInput || "").trim();
  let action = "search";
  let params = {};
  let sourceKind = "twitterapi_io_url";

  if (s.startsWith("{")) {
    const obj = JSON.parse(s);
    sourceKind = "kaitoeasyapi_actor_input";
    const actor = String(obj.actor || obj.actorId || "").toLowerCase();
    if (obj.searchTerms || obj.query || actor.includes("search") || actor.includes("tweet-scraper")) {
      action = "search";
      const kw = Array.isArray(obj.searchTerms) ? obj.searchTerms[0] : (obj.query || obj.keyword || "AI agents");
      params = { keyword: String(kw) };
    } else if (obj.twitterHandles || obj.userName || obj.username || actor.includes("user") || actor.includes("profile")) {
      action = actor.includes("profile") ? "profile" : "user_posts";
      const u = Array.isArray(obj.twitterHandles) ? obj.twitterHandles[0] : (obj.userName || obj.username || "openai");
      params = { username: String(u).replace(/^@/, "") };
    } else if (obj.tweetIDs || obj.tweet_id || obj.id) {
      action = "post";
      const tid = Array.isArray(obj.tweetIDs) ? obj.tweetIDs[0] : (obj.tweet_id || obj.id);
      params = { id: String(tid) };
    } else {
      action = "trending";
      params = {};
    }
  } else {
    const urlStr = s.startsWith("http") ? s : `https://api.twitterapi.io/${s.replace(/^\//, "")}`;
    const u = new URL(urlStr);
    const p = u.pathname.toLowerCase();
    const qp = Object.fromEntries(u.searchParams.entries());
    if (p.includes("advanced_search") || p.includes("search")) {
      action = "search";
      params = { keyword: qp.query || qp.q || qp.keyword || "AI agents" };
    } else if (p.includes("last_tweets") || p.includes("user_posts")) {
      action = "user_posts";
      params = { username: String(qp.userName || qp.username || "openai").replace(/^@/, "") };
    } else if (p.includes("user/info") || p.includes("profile")) {
      action = "profile";
      params = { username: String(qp.userName || qp.username || "openai").replace(/^@/, "") };
    } else if (p.includes("replies") || p.includes("comments")) {
      action = "comments";
      params = { id: qp.tweetId || qp.tweet_id || qp.id || "1800000000000000000" };
    } else if (p.includes("followers")) {
      action = "followers_list";
      params = { username: String(qp.userName || qp.username || "openai").replace(/^@/, "") };
    } else if (p.includes("followings") || p.includes("following")) {
      action = "following_list";
      params = { username: String(qp.userName || qp.username || "openai").replace(/^@/, "") };
    } else if (p.includes("tweet")) {
      action = "post";
      params = { id: qp.tweet_ids || qp.tweetId || qp.id || "1800000000000000000" };
    } else {
      action = "trending";
      params = {};
    }
  }

  const pricePer1k = action === "search" ? 0.79 : 0.56;
  const body = { platform: "twitter", action, params };
  const bodyJson = JSON.stringify(body);
  return {
    source_kind: sourceKind,
    mapped_payload: body,
    unit_price_usd_per_1k: pricePer1k,
    snippets: {
      curl: `curl -X POST "https://api.everyinfra.com/api/v1/social" \\\n  -H "Authorization: Bearer $EVERYINFRA_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${bodyJson}'`,
      python: `import os, requests\nresp = requests.post(\n    "https://api.everyinfra.com/api/v1/social",\n    headers={"Authorization": f"Bearer {os.environ['EVERYINFRA_API_KEY']}"},\n    json=${JSON.stringify(body, null, 2)},\n    timeout=30,\n)\nprint(resp.json())`,
      node: `const res = await fetch("https://api.everyinfra.com/api/v1/social", {\n  method: "POST",\n  headers: { Authorization: \`Bearer \${process.env.EVERYINFRA_API_KEY}\`, "Content-Type": "application/json" },\n  body: JSON.stringify(${bodyJson}),\n});\nconsole.log(await res.json());`,
      mcp_tool_call: { server: "https://api.everyinfra.com/mcp", tool: "everyinfra_call_api", arguments: body },
    },
    docs_url: "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
    dashboard_url: "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
  };
}

export function estimateX410Tco(monthlyCalls = 100000) {
  const n = Math.max(0, Number(monthlyCalls) || 0);
  const officialXBasicUsd = 200; // X API Basic tier ($200/mo, capped reads)
  const officialXPaygUsd = Number(((n / 1000) * 5.0).toFixed(2)); // $0.005/post read
  const everyinfraProfileUsd = Number(((n / 1000) * 0.556).toFixed(2));
  const everyinfraSearchUsd = Number(((n / 1000) * 0.792).toFixed(2));
  const savingsVsXPaygPct = officialXPaygUsd > 0 ? Number((((officialXPaygUsd - everyinfraSearchUsd) / officialXPaygUsd) * 100).toFixed(1)) : 0;
  return {
    monthly_calls: n,
    currency: "USD",
    kaitoeasyapi_twitterapi_io_status: "discontinued_http_410_gone",
    official_x_api_basic_usd: officialXBasicUsd,
    official_x_api_payg_usd: officialXPaygUsd,
    everyinfra_profile_user_posts_usd: everyinfraProfileUsd,
    everyinfra_search_usd: everyinfraSearchUsd,
    savings_vs_official_x_payg_pct: savingsVsXPaygPct,
    notes: "31 live Twitter/X endpoints ($0.56-$0.81/1K), $0/mo subscription, non-expiring balance, per-key spend caps.",
    dashboard_url: "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
  };
}
