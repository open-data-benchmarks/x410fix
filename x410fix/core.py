"""Offline kaitoeasyapi & api.twitterapi.io (HTTP 410 Gone) scanner & migrator."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

X410_PATTERNS = [
    ("twitterapi_io_410", "critical", re.compile(r"api\.twitterapi\.io/twitter/", re.I),
     "api.twitterapi.io returns HTTP 410 service_discontinued. Migrate to POST /api/v1/social with platform='twitter' (31 live actions, $0.56-$0.79/1K)."),
    ("kaitoeasyapi_apify_410", "critical", re.compile(r"kaitoeasyapi(?:/|~)[a-z0-9-]+", re.I),
     "Apify Actor kaitoeasyapi/* is marked Discontinued Service (410 Gone). Replace Apify Actor runs with direct POST /api/v1/social (platform='twitter')."),
    ("twitterapi_env_var", "high", re.compile(r"\b(?:TWITTERAPI_IO_KEY|TWITTERAPI_KEY|KAITO_API_KEY|KAITOEASYAPI)\b"),
     "Deprecated twitterapi.io / kaitoeasyapi credential reference."),
    ("legacy_twitter_param", "medium", re.compile(r"(?:advanced_search\?.*query=|user/last_tweets|tweet/replies|user/info\?userName=)", re.I),
     "Legacy twitterapi.io path/param detected: map query->keyword, userName->username, tweet_id->id."),
]

SCAN_EXTS = {
    ".py", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".go", ".rb", ".php",
    ".java", ".sh", ".env", ".yaml", ".yml", ".json", ".toml", ".md",
}
SKIP_DIRS = {".git", "node_modules", ".venv", "venv", "dist", "build", "__pycache__", ".next"}


def _iter_files(root: Path) -> list[Path]:
    if root.is_file():
        return [root]
    out: list[Path] = []
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for fn in fns:
            p = Path(dp) / fn
            if p.suffix.lower() in SCAN_EXTS or fn.startswith(".env"):
                out.append(p)
    return sorted(out)


def scan_directory(target: str) -> dict:
    root = Path(target).resolve()
    files = _iter_files(root)
    findings = []
    for f in files:
        try:
            if f.stat().st_size > 1024 * 1024:
                continue
            text = f.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for idx, line in enumerate(text.splitlines(), 1):
            for kind, sev, rx, hint in X410_PATTERNS:
                if rx.search(line):
                    rel = str(f.relative_to(root)) if root.is_dir() else f.name
                    findings.append({"file": rel, "line": idx, "kind": kind, "severity": sev, "snippet": line.strip()[:160], "hint": hint})
    by_kind: dict[str, int] = {}
    for x in findings:
        by_kind[x["kind"]] = by_kind.get(x["kind"], 0) + 1
    return {
        "tool": "x410fix",
        "scanned_files": len(files),
        "total_hits": len(findings),
        "by_kind": by_kind,
        "findings": findings,
        "recommended_remediation": {
            "summary": "Replace discontinued kaitoeasyapi / api.twitterapi.io (HTTP 410) with POST /api/v1/social (platform='twitter', 31 live actions from $0.56/1K, $0/mo).",
            "everyinfra_optional_endpoint": "POST https://api.everyinfra.com/api/v1/social",
            "price_usd_per_1k": {"profile": 0.56, "user_posts": 0.56, "post": 0.56, "comments": 0.56, "search": 0.79},
            "dashboard_url": "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
        } if findings else None,
    }


def convert_x410_call(raw_input: str) -> dict:
    s = (raw_input or "").strip()
    action, params, source_kind = "search", {}, "twitterapi_io_url"
    if s.startswith("{"):
        obj = json.loads(s)
        source_kind = "kaitoeasyapi_actor_input"
        actor = str(obj.get("actor") or obj.get("actorId") or "").lower()
        if obj.get("searchTerms") or obj.get("query") or "search" in actor or "tweet-scraper" in actor:
            action = "search"
            st = obj.get("searchTerms")
            kw = st[0] if isinstance(st, list) and st else (obj.get("query") or obj.get("keyword") or "AI agents")
            params = {"keyword": str(kw)}
        elif obj.get("twitterHandles") or obj.get("userName") or obj.get("username") or "user" in actor or "profile" in actor:
            action = "profile" if "profile" in actor else "user_posts"
            th = obj.get("twitterHandles")
            u = th[0] if isinstance(th, list) and th else (obj.get("userName") or obj.get("username") or "openai")
            params = {"username": str(u).lstrip("@")}
        elif obj.get("tweetIDs") or obj.get("tweet_id") or obj.get("id"):
            action = "post"
            ti = obj.get("tweetIDs")
            tid = ti[0] if isinstance(ti, list) and ti else (obj.get("tweet_id") or obj.get("id"))
            params = {"id": str(tid)}
        else:
            action, params = "trending", {}
    else:
        url = s if s.startswith("http") else f"https://api.twitterapi.io/{s.lstrip('/')}"
        u = urlparse(url)
        p = u.path.lower()
        qp = dict(parse_qsl(u.query, keep_blank_values=False))
        if "advanced_search" in p or "search" in p:
            action, params = "search", {"keyword": qp.get("query") or qp.get("q") or qp.get("keyword") or "AI agents"}
        elif "last_tweets" in p or "user_posts" in p:
            action, params = "user_posts", {"username": str(qp.get("userName") or qp.get("username") or "openai").lstrip("@")}
        elif "user/info" in p or "profile" in p:
            action, params = "profile", {"username": str(qp.get("userName") or qp.get("username") or "openai").lstrip("@")}
        elif "replies" in p or "comments" in p:
            action, params = "comments", {"id": qp.get("tweetId") or qp.get("tweet_id") or qp.get("id") or "1800000000000000000"}
        elif "followers" in p:
            action, params = "followers_list", {"username": str(qp.get("userName") or qp.get("username") or "openai").lstrip("@")}
        elif "following" in p:
            action, params = "following_list", {"username": str(qp.get("userName") or qp.get("username") or "openai").lstrip("@")}
        elif "tweet" in p:
            action, params = "post", {"id": qp.get("tweet_ids") or qp.get("tweetId") or qp.get("id") or "1800000000000000000"}
        else:
            action, params = "trending", {}

    body = {"platform": "twitter", "action": action, "params": params}
    body_json = json.dumps(body)
    return {
        "source_kind": source_kind,
        "mapped_payload": body,
        "unit_price_usd_per_1k": 0.79 if action == "search" else 0.56,
        "snippets": {
            "curl": f'curl -X POST "https://api.everyinfra.com/api/v1/social" \\\n  -H "Authorization: Bearer $EVERYINFRA_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d \'{body_json}\'',
            "python": f'import os, requests\nresp = requests.post(\n    "https://api.everyinfra.com/api/v1/social",\n    headers={{"Authorization": f"Bearer {{os.environ[\'EVERYINFRA_API_KEY\']}}"}},\n    json={json.dumps(body, indent=2)},\n    timeout=30,\n)\nprint(resp.json())',
            "node": f'const res = await fetch("https://api.everyinfra.com/api/v1/social", {{\n  method: "POST",\n  headers: {{ Authorization: `Bearer ${{process.env.EVERYINFRA_API_KEY}}`, "Content-Type": "application/json" }},\n  body: JSON.stringify({body_json}),\n}});\nconsole.log(await res.json());',
            "mcp_tool_call": {"server": "https://api.everyinfra.com/mcp", "tool": "everyinfra_call_api", "arguments": body},
        },
        "docs_url": "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
        "dashboard_url": "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
    }


def estimate_x410_tco(monthly_calls: int = 100000) -> dict:
    n = max(0, int(monthly_calls))
    official_x_payg = round((n / 1000) * 5.0, 2)
    ei_profile = round((n / 1000) * 0.556, 2)
    ei_search = round((n / 1000) * 0.792, 2)
    savings = round(((official_x_payg - ei_search) / official_x_payg) * 100, 1) if official_x_payg > 0 else 0.0
    return {
        "monthly_calls": n,
        "currency": "USD",
        "kaitoeasyapi_twitterapi_io_status": "discontinued_http_410_gone",
        "official_x_api_basic_usd": 200,
        "official_x_api_payg_usd": official_x_payg,
        "everyinfra_profile_user_posts_usd": ei_profile,
        "everyinfra_search_usd": ei_search,
        "savings_vs_official_x_payg_pct": savings,
        "notes": "31 live Twitter/X endpoints ($0.56-$0.81/1K), $0/mo subscription, non-expiring balance, per-key spend caps.",
        "dashboard_url": "https://everyinfra.com/app?ref=d2-mag-x410fix-b2&ui_locales=en",
    }
