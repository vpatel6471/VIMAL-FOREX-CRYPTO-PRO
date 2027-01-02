# Background Signal Monitoring Setup

The website code and monitor are committed, but monitoring is NOT active until the D1 database and both bindings are configured.

## 1. Create the Cloudflare D1 database
From the repository root, run:
```bash
npx wrangler d1 create vimal-forex-signals
```
Copy the returned database_id.

## 2. Create the table
```bash
npx wrangler d1 execute vimal-forex-signals --remote --file=worker/schema.sql
```

## 3. Bind D1 to Cloudflare Pages
Cloudflare Dashboard → Workers & Pages → vimal-forex-crypto-pro → Settings → Functions → D1 database bindings.
Add binding:
- Variable name: DB
- D1 database: vimal-forex-signals

Save and redeploy the Pages project.

## 4. Deploy the scheduled Worker
Copy `worker/wrangler.toml.example` to `worker/wrangler.toml`, replace the placeholder database_id with the real ID, then run:
```bash
npx wrangler deploy --config worker/wrangler.toml
```
The Worker is scheduled every minute and uses the same D1 binding named DB.

## 5. Verify
- Open the website and generate a new paper signal.
- Check `https://YOUR-PAGES-DOMAIN/api/signals`; it should return JSON with a signals array, not a D1 binding error.
- In Cloudflare Workers, check the `vimal-forex-signal-monitor` scheduled trigger and logs.
- Confirm a signal's result changes after a later 1-minute candle reaches T1, T2, or SL.

## Important limitations
- Crypto monitoring uses Binance public 1-minute candles.
- Forex monitoring uses the existing Biquote public OHLC endpoint with interval=1m. Its 1-minute history support and uptime are not verified; if it does not provide 1-minute bars, Forex background result updates will fail and appear in Worker logs.
- If T1 and SL are both touched within the same 1-minute candle, the monitor conservatively records SL first when it was the active stop at the start of that candle.
- This is paper-signal tracking, not broker execution. Market gaps, feed outages, and intrabar ordering can still affect recorded outcomes.
