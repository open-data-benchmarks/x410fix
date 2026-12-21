import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scanDirectory, convertX410Call, estimateX410Tco } from "../src/core.mjs";
import { handleRpc } from "../src/mcp.mjs";

test("scanDirectory catches kaitoeasyapi & twitterapi.io 410", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "x410fix-"));
  fs.writeFileSync(path.join(tmp, "x.py"), 'u = "https://api.twitterapi.io/twitter/tweet/advanced_search?query=ai"\na = "kaitoeasyapi/twitter-x-data-tweet-scraper"\n');
  const res = scanDirectory(tmp);
  assert.ok(res.total_hits >= 2);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("convertX410Call maps query->keyword & actor JSON", () => {
  const r1 = convertX410Call("https://api.twitterapi.io/twitter/tweet/advanced_search?query=mcp");
  assert.equal(r1.mapped_payload.action, "search");
  assert.equal(r1.mapped_payload.params.keyword, "mcp");
  const r2 = convertX410Call(JSON.stringify({ actor: "kaitoeasyapi/twitter-user-profile", twitterHandles: ["@elonmusk"] }));
  assert.equal(r2.mapped_payload.action, "profile");
  assert.equal(r2.mapped_payload.params.username, "elonmusk");
});

test("estimateX410Tco & MCP flat tools", () => {
  const tco = estimateX410Tco(100000);
  assert.ok(tco.everyinfra_search_usd < tco.official_x_api_payg_usd);
  const rpc = handleRpc({ id: 1, method: "tools/list" });
  assert.equal(rpc.result.tools.length, 3);
});
