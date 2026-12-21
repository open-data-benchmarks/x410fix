import readline from "node:readline";
import { scanDirectory, convertX410Call, estimateX410Tco } from "./core.mjs";

const TOOLS = [
  {
    name: "scan_x410_usage",
    description: "Use this ONLY when auditing a local codebase or Apify config for discontinued kaitoeasyapi or api.twitterapi.io (HTTP 410) calls; do NOT use to fetch live tweets.",
    inputSchema: {
      type: "object",
      properties: { target_path: { type: "string", description: "Local directory or file path to scan offline." } },
      required: ["target_path"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "convert_x410_call",
    description: "Use this ONLY when converting a discontinued twitterapi.io URL or kaitoeasyapi Apify JSON payload into open REST/MCP code snippets; do NOT use to run live API calls.",
    inputSchema: {
      type: "object",
      properties: { raw_input: { type: "string", description: "Legacy twitterapi.io URL or kaitoeasyapi JSON actor input." } },
      required: ["raw_input"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "estimate_x410_tco",
    description: "Use this ONLY when comparing monthly USD costs for migrating off discontinued twitterapi.io/kaitoeasyapi to pay-as-you-go X/Twitter endpoints ($0.56-$0.79/1K); do NOT use for account billing queries.",
    inputSchema: {
      type: "object",
      properties: { monthly_calls: { type: "integer", description: "Expected monthly Twitter/X API call volume." } },
      required: ["monthly_calls"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

export function handleRpc(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return { jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "x410fix", version: "0.1.0" } } };
  }
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  if (method === "tools/call") {
    const name = params?.name;
    const a = params?.arguments || {};
    let out;
    if (name === "scan_x410_usage") out = scanDirectory(a.target_path || ".");
    else if (name === "convert_x410_call") out = convertX410Call(a.raw_input || "");
    else if (name === "estimate_x410_tco") out = estimateX410Tco(a.monthly_calls ?? 100000);
    else return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] } };
  }
  return { jsonrpc: "2.0", id, result: {} };
}

export function runMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const t = line.trim();
    if (!t) return;
    try {
      const msg = JSON.parse(t);
      if (msg.id === undefined) return;
      process.stdout.write(JSON.stringify(handleRpc(msg)) + "\n");
    } catch (err) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(err) } }) + "\n");
    }
  });
}
