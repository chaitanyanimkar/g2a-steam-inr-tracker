/**
 * G2A Steam INR Price Scraper
 * ───────────────────────────
 * Requirements:
 *   node >= 18
 *   npm install playwright
 *   npx playwright install chromium
 *
 * Usage:
 *   node scrape-g2a.js            → prints JSON to console
 *   node scrape-g2a.js --save     → also saves prices.json next to this file
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LISTINGS = [
  { inr: 500,  url: 'https://www.g2a.com/steam-gift-card-500-inr-steam-key-india-i10000000258279' },
  { inr: 1000, url: 'https://www.g2a.com/steam-gift-card-1000-inr-steam-key-india-i10000000258272' },
  { inr: 1500, url: 'https://www.g2a.com/steam-gift-card-1500-inr-steam-key-india-i10000083400080' },
  { inr: 2000, url: 'https://www.g2a.com/steam-gift-card-2000-inr-steam-key-india-i10000083400079' },
  { inr: 2500, url: 'https://www.g2a.com/steam-gift-card-2500-inr-steam-key-india-i10000083400169' },
  { inr: 3000, url: 'https://www.g2a.com/steam-gift-card-3000-inr-steam-key-india-i10000083400075' },
  { inr: 3500, url: 'https://www.g2a.com/steam-gift-card-3500-inr-steam-key-india-i10000083400776' },
  { inr: 4000, url: 'https://www.g2a.com/steam-gift-card-4000-inr-steam-key-india-i10000083400074' },
  { inr: 4500, url: 'https://www.g2a.com/steam-gift-card-4500-inr-steam-key-india-i10000000258261' },
  { inr: 5000, url: 'https://www.g2a.com/steam-gift-card-5000-inr-steam-key-india-i10000083400073' },
];

async function scrapePrice(page, listing) {
  try {
    await page.goto(listing.url, { waitUntil: 'domcontentloaded', timeout: 20000 });

    // Wait for the price element to appear (G2A loads it async)
    await page.waitForSelector('[class*="Price"]', { timeout: 10000 });

    const raw = await page.$eval('[class*="Price"]', el => el.innerText.trim());

    // raw is e.g. "17.18 CAD" or "$17.18" depending on locale
    const match = raw.match(/([\d]+\.[\d]+)/);
    const cad = match ? parseFloat(match[1]) : null;

    console.log(`  ₹${listing.inr.toLocaleString('en-IN').padStart(5)} → ${raw}`);
    return { inr: listing.inr, cad, raw, url: listing.url };
  } catch (err) {
    console.warn(`  ₹${listing.inr} → FAILED (${err.message.slice(0, 60)})`);
    return { inr: listing.inr, cad: null, error: err.message, url: listing.url };
  }
}

(async () => {
  const save = process.argv.includes('--save');

  console.log('Launching headless Chrome...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    // Set locale to Canada so G2A shows CAD prices
    locale: 'en-CA',
    geolocation: { latitude: 49.2827, longitude: -123.1207 }, // Vancouver
    permissions: ['geolocation'],
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();

  console.log(`\nScraping ${LISTINGS.length} G2A listings...\n`);

  const results = [];
  for (const listing of LISTINGS) {
    const result = await scrapePrice(page, listing);
    results.push(result);
    // Small delay between requests — be polite to G2A's servers
    await page.waitForTimeout(1200);
  }

  await browser.close();

  // Build output
  const output = {
    scrapedAt: new Date().toISOString(),
    currency: 'CAD',
    listings: results.filter(r => r.cad !== null),
    failed: results.filter(r => r.cad === null).map(r => r.inr),
  };

  console.log('\n── Results ──────────────────────────────');
  console.log(JSON.stringify(output, null, 2));

  if (save) {
    const outPath = path.join(__dirname, 'prices.json');
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`\nSaved to ${outPath}`);
    console.log('Open g2a-steam-inr-tracker.html — it will load this file automatically.');
  }
})();
