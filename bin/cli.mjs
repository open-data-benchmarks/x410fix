#!/usr/bin/env node
import fs from "node:fs";
import { scanDirectory, convertX410Call, estimateX410Tco } from "../src/core.mjs";
import { runMcpServer } from "../src/mcp.mjs";

const args = process.argv.slice(2);
const cmd = args[0] || "--help";

if (cmd === "mcp") {
  runMcpServer();
} else if (cmd === "scan") {
  const dir = args[1] && !args[1].startsWith("-") ? args[1] : ".";
  const failOnHits = args.includes("--fail-on-hits");
  const res = scanDirectory(dir);
  console.log(JSON.stringify(res, null, 2));
  if (failOnHits && res.total_hits > 0) process.exit(2);
} else if (cmd === "convert") {
  const rawArg = args.slice(1).join(" ").trim();
  if (!rawArg) {
    console.error("Usage: x410fix convert '<twitterapi_url_or_apify_json>'");
    process.exit(1);
  }
  const text = fs.existsSync(rawArg) ? fs.readFileSync(rawArg, "utf8") : rawArg;
  console.log(JSON.stringify(convertX410Call(text), null, 2));
} else if (cmd === "tco") {
  const n = Number(args[1] || 100000);
  console.log(JSON.stringify(estimateX410Tco(n), null, 2));
} else {
  console.log(`x410fix — Offline kaitoeasyapi & twitterapi.io (HTTP 410 Gone) scanner & migrator

Usage:
  x410fix scan [dir] [--fail-on-hits]       Scan codebase for kaitoeasyapi & api.twitterapi.io calls
  x410fix convert '<url-or-actor-json>'     Convert discontinued calls to open REST/MCP (31 X endpoints)
  x410fix tco [monthly_calls]               Compare monthly USD TCO vs X API Basic/PAYG
  x410fix mcp                               Start flat-schema stdio MCP server`);
}
