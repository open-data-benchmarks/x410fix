import json, tempfile, unittest
from pathlib import Path
from x410fix.core import convert_x410_call, estimate_x410_tco, scan_directory
from x410fix.cli import handle_rpc

class TestX410Fix(unittest.TestCase):
    def test_scan_and_convert(self):
        with tempfile.TemporaryDirectory() as td:
            Path(td, "bot.py").write_text('url = "https://api.twitterapi.io/twitter/user/last_tweets?userName=openai"\n')
            res = scan_directory(td)
            self.assertGreaterEqual(res["total_hits"], 1)
            conv = convert_x410_call("https://api.twitterapi.io/twitter/user/last_tweets?userName=@openai")
            self.assertEqual(conv["mapped_payload"]["action"], "user_posts")
            self.assertEqual(conv["mapped_payload"]["params"]["username"], "openai")

    def test_tco_and_mcp(self):
        tco = estimate_x410_tco(100000)
        self.assertLess(tco["everyinfra_search_usd"], tco["official_x_api_payg_usd"])
        rpc = handle_rpc({"id": 5, "method": "tools/list"})
        self.assertEqual(len(rpc["result"]["tools"]), 3)

if __name__ == "__main__":
    unittest.main()
