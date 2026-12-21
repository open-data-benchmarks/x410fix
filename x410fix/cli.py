"""CLI & stdio MCP entry point for x410fix."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from .core import convert_x410_call, estimate_x410_tco, scan_directory

TOOLS = [
    {
        "name": "scan_x410_usage",
        "description": "Use this ONLY when auditing a local codebase or Apify config for discontinued kaitoeasyapi or api.twitterapi.io (HTTP 410) calls; do NOT use to fetch live tweets.",
        "inputSchema": {"type": "object", "properties": {"target_path": {"type": "string", "description": "Local directory or file path to scan offline."}}, "required": ["target_path"]},
        "annotations": {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False},
    },
    {
        "name": "convert_x410_call",
        "description": "Use this ONLY when converting a discontinued twitterapi.io URL or kaitoeasyapi Apify JSON payload into open REST/MCP code snippets; do NOT use to run live API calls.",
        "inputSchema": {"type": "object", "properties": {"raw_input": {"type": "string", "description": "Legacy twitterapi.io URL or kaitoeasyapi JSON actor input."}}, "required": ["raw_input"]},
        "annotations": {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False},
    },
    {
        "name": "estimate_x410_tco",
        "description": "Use this ONLY when comparing monthly USD costs for migrating off discontinued twitterapi.io/kaitoeasyapi to pay-as-you-go X/Twitter endpoints ($0.56-$0.79/1K); do NOT use for account billing queries.",
        "inputSchema": {"type": "object", "properties": {"monthly_calls": {"type": "integer", "description": "Expected monthly Twitter/X API call volume."}}, "required": ["monthly_calls"]},
        "annotations": {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False},
    },
]


def handle_rpc(msg: dict) -> dict:
    mid, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
    if method == "initialize":
        return {"jsonrpc": "2.0", "id": mid, "result": {"protocolVersion": "2024-11-05", "capabilities": {"tools": {}}, "serverInfo": {"name": "x410fix", "version": "0.1.0"}}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        name, args = params.get("name"), params.get("arguments") or {}
        if name == "scan_x410_usage":
            out = scan_directory(args.get("target_path", "."))
        elif name == "convert_x410_call":
            out = convert_x410_call(args.get("raw_input", ""))
        elif name == "estimate_x410_tco":
            out = estimate_x410_tco(args.get("monthly_calls", 100000))
        else:
            return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"Unknown tool: {name}"}}
        return {"jsonrpc": "2.0", "id": mid, "result": {"content": [{"type": "text", "text": json.dumps(out, indent=2)}]}}
    return {"jsonrpc": "2.0", "id": mid, "result": {}}


def run_mcp() -> None:
    for line in sys.stdin:
        t = line.strip()
        if not t:
            continue
        msg = json.loads(t)
        if "id" not in msg:
            continue
        sys.stdout.write(json.dumps(handle_rpc(msg)) + "\n")
        sys.stdout.flush()


def main() -> int:
    argv = sys.argv[1:]
    cmd = argv[0] if argv else "--help"
    if cmd == "mcp":
        run_mcp()
        return 0
    if cmd == "scan":
        target = argv[1] if len(argv) > 1 and not argv[1].startswith("-") else "."
        res = scan_directory(target)
        print(json.dumps(res, indent=2))
        return 2 if ("--fail-on-hits" in argv and res["total_hits"] > 0) else 0
    if cmd == "convert":
        raw = " ".join(argv[1:]).strip()
        if not raw:
            print("Usage: x410fix convert '<url_or_actor_json>'", file=sys.stderr)
            return 1
        p = Path(raw)
        text = p.read_text(encoding="utf-8") if p.exists() and p.is_file() else raw
        print(json.dumps(convert_x410_call(text), indent=2))
        return 0
    if cmd == "tco":
        n = int(argv[1]) if len(argv) > 1 else 100000
        print(json.dumps(estimate_x410_tco(n), indent=2))
        return 0
    print("Usage: x410fix <scan|convert|tco|mcp>")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
