CREATE TABLE IF NOT EXISTS signals (
 id TEXT PRIMARY KEY,
 time TEXT NOT NULL,
 stamp INTEGER NOT NULL,
 candle_time INTEGER NOT NULL,
 symbol TEXT NOT NULL,
 market TEXT NOT NULL CHECK (market IN ('crypto','forex')),
 signal TEXT NOT NULL CHECK (signal IN ('BUY','SELL')),
 entry REAL NOT NULL,
 t1 REAL NOT NULL,
 t2 REAL NOT NULL,
 sl REAL NOT NULL,
 atr REAL NOT NULL DEFAULT 0,
 risk REAL NOT NULL DEFAULT 0,
 result TEXT NOT NULL DEFAULT 'ACTIVE',
 trailing INTEGER NOT NULL DEFAULT 0,
 closed_at INTEGER,
 last_checked INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_signals_active ON signals(result, market);
CREATE INDEX IF NOT EXISTS idx_signals_stamp ON signals(stamp DESC);