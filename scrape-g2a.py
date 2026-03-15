"""
G2A Steam INR Price Scraper  (Python version)
──────────────────────────────────────────────
Requirements:
    pip install playwright
    playwright install chromium

Usage:
    python scrape-g2a.py           → prints JSON to console
    python scrape-g2a.py --save    → also saves prices.json next to this file
"""

import sys
import json
import time
import re
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

LISTINGS = [
    {"inr": 500,  "url": "https://www.g2a.com/steam-gift-card-500-inr-steam-key-india-i10000000258279"},
    {"inr": 1000, "url": "https://www.g2a.com/steam-gift-card-1000-inr-steam-key-india-i10000000258272"},
    {"inr": 1500, "url": "https://www.g2a.com/steam-gift-card-1500-inr-steam-key-india-i10000083400080"},
    {"inr": 2000, "url": "https://www.g2a.com/steam-gift-card-2000-inr-steam-key-india-i10000083400079"},
    {"inr": 2500, "url": "https://www.g2a.com/steam-gift-card-2500-inr-steam-key-india-i10000083400169"},
    {"inr": 3000, "url": "https://www.g2a.com/steam-gift-card-3000-inr-steam-key-india-i10000083400075"},
    {"inr": 3500, "url": "https://www.g2a.com/steam-gift-card-3500-inr-steam-key-india-i10000083400776"},
    {"inr": 4000, "url": "https://www.g2a.com/steam-gift-card-4000-inr-steam-key-india-i10000083400074"},
    {"inr": 4500, "url": "https://www.g2a.com/steam-gift-card-4500-inr-steam-key-india-i10000000258261"},
    {"inr": 5000, "url": "https://www.g2a.com/steam-gift-card-5000-inr-steam-key-india-i10000083400073"},
]

def scrape_price(page, listing):
    try:
        page.goto(listing["url"], wait_until="domcontentloaded", timeout=20000)
        page.wait_for_selector('[class*="Price"]', timeout=10000)
        raw = page.query_selector('[class*="Price"]').inner_text().strip()
        match = re.search(r"([\d]+\.[\d]+)", raw)
        cad = float(match.group(1)) if match else None
        print(f'  ₹{listing["inr"]:>5,} → {raw}')
        return {"inr": listing["inr"], "cad": cad, "raw": raw, "url": listing["url"]}
    except Exception as e:
        print(f'  ₹{listing["inr"]} → FAILED ({str(e)[:60]})')
        return {"inr": listing["inr"], "cad": None, "error": str(e), "url": listing["url"]}

def main():
    save = "--save" in sys.argv

    print("Launching headless Chrome...")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            locale="en-CA",
            geolocation={"latitude": 49.2827, "longitude": -123.1207},  # Vancouver
            permissions=["geolocation"],
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        page = context.new_page()

        print(f"\nScraping {len(LISTINGS)} G2A listings...\n")

        results = []
        for listing in LISTINGS:
            result = scrape_price(page, listing)
            results.append(result)
            time.sleep(1.2)  # polite delay between requests

        browser.close()

    output = {
        "scrapedAt": datetime.now(timezone.utc).isoformat(),
        "currency": "CAD",
        "listings": [r for r in results if r.get("cad") is not None],
        "failed":   [r["inr"] for r in results if r.get("cad") is None],
    }

    print("\n── Results ──────────────────────────────")
    print(json.dumps(output, indent=2))

    if save:
        out_path = Path(__file__).parent / "prices.json"
        out_path.write_text(json.dumps(output, indent=2))
        print(f"\nSaved to {out_path}")
        print("Open g2a-steam-inr-tracker.html — it will load this file automatically.")

if __name__ == "__main__":
    main()
