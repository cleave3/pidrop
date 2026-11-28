import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, SQLInputValue } from "node:sqlite";
import { Config } from "../core/config";

export interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

export interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  transaction<T>(fn: () => T): () => T;
  close(): void;
}

function toSqlParams(params: unknown[]): SQLInputValue[] {
  return params.map((value) => (value === undefined ? null : (value as SQLInputValue)));
}

function wrapDatabaseSync(raw: DatabaseSync): SqliteDb {
  let txDepth = 0;

  return {
    exec(sql: string) {
      raw.exec(sql);
    },
    prepare(sql: string): SqliteStatement {
      const stmt = raw.prepare(sql);
      return {
        get(...params: unknown[]) {
          return stmt.get(...toSqlParams(params));
        },
        all(...params: unknown[]) {
          return stmt.all(...toSqlParams(params));
        },
        run(...params: unknown[]) {
          return stmt.run(...toSqlParams(params));
        },
      };
    },
    transaction<T>(fn: () => T): () => T {
      return () => {
        if (txDepth > 0) {
          return fn();
        }
        raw.exec("BEGIN IMMEDIATE");
        txDepth += 1;
        try {
          const result = fn();
          raw.exec("COMMIT");
          return result;
        } catch (error) {
          try {
            raw.exec("ROLLBACK");
          } catch {
            // Ignore rollback error if transaction already aborted.
          }
          throw error;
        } finally {
          txDepth -= 1;
        }
      };
    },
    close() {
      raw.close();
    },
  };
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pi_uid TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  available_balance_pi REAL NOT NULL DEFAULT 0 CHECK (available_balance_pi >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS drops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  price_pi REAL NOT NULL CHECK (price_pi > 0),
  creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  preview_excerpt TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_mime TEXT NOT NULL DEFAULT 'text/markdown; charset=utf-8',
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL,
  download_count INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_drops_category ON drops(category);
CREATE INDEX IF NOT EXISTS idx_drops_creator ON drops(creator_id);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pi_payment_id TEXT UNIQUE,
  intent_reference TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('drop', 'tip')),
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  drop_id INTEGER REFERENCES drops(id) ON DELETE SET NULL,
  recipient_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  amount_pi REAL NOT NULL CHECK (amount_pi > 0),
  memo TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('intent_created', 'approved', 'completed', 'cancelled', 'failed')),
  txid TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payments_buyer ON payments(buyer_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

CREATE TABLE IF NOT EXISTS entitlements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  drop_id INTEGER NOT NULL REFERENCES drops(id) ON DELETE CASCADE,
  payment_id INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, drop_id)
);

CREATE TABLE IF NOT EXISTS tips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_id INTEGER NOT NULL UNIQUE REFERENCES payments(id) ON DELETE CASCADE,
  amount_pi REAL NOT NULL CHECK (amount_pi > 0),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idempotency_key TEXT NOT NULL UNIQUE,
  creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pi_uid TEXT NOT NULL,
  amount_pi REAL NOT NULL CHECK (amount_pi > 0),
  memo TEXT NOT NULL,
  pi_payment_id TEXT UNIQUE,
  txid TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'created', 'submitted', 'completed', 'failed', 'cancelled')),
  error_code TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payouts_creator_created ON payouts(creator_id, created_at);
`;

const STARTER_DROPS = [
  {
    slug: "pi-browser-ux-checklist",
    title: "Pi Browser Mobile UX & Checkout Kit",
    tagline: "42 mobile-first UI rules, touch targets, and Sandbox CSP presets for Pi Apps.",
    description:
      "A practical engineering playbook for building fast, thumb-friendly storefronts inside Pi Browser and the Pi Developer Sandbox. Includes CSP templates, payment state diagrams, and error-recovery copy.",
    category: "Guides",
    pricePi: 1.5,
    previewExcerpt:
      "Includes: 1) CSP frame-ancestors preset, 2) 44px touch-target audit grid, 3) Idempotent payment flow checklist.",
    fileName: "pi-browser-ux-checklist.md",
    content: `# Pi Browser Mobile UX & Checkout Kit\n\n## 1. Sandbox & Pi Browser Headers\n- Omit X-Frame-Options.\n- Use frame-ancestors 'self' https://*.pinet.com https://*.minepi.com.\n- Include https://socialchain.app in connect-src.\n\n## 2. Mobile Touch Targets\n- Minimum 44x44px hit areas on primary CTAs.\n- Keep checkout confirmation to one thumb reach.\n\n## 3. Idempotent Payment Lifecycle\n- Persist intent before calling Pi.createPayment.\n- Approve and complete payments inside atomic SQLite transactions.\n`,
  },
  {
    slug: "pioneer-notion-finance-template",
    title: "Pioneer Creator Ledger & Tax CSV Pack",
    tagline: "Clean multi-currency Pi + fiat revenue tracker and receipt templates.",
    description:
      "Track digital drop sales, creator tips, Testnet vs Mainnet test runs, and settlement timestamps in a clean structured CSV + markdown ledger starter.",
    category: "Templates",
    pricePi: 2.0,
    previewExcerpt:
      "Includes: Monthly sales CSV schema, tip reconciliation sheet, and Pi txid audit columns.",
    fileName: "pioneer-creator-ledger.csv",
    fileMime: "text/csv; charset=utf-8",
    content:
      "date,network,kind,drop_slug,pi_payment_id,txid,amount_pi,buyer_username,notes\n2026-11-01,testnet,drop,sample-drop,pay_example_01,tx_example_01,2.00,pioneer_demo,Initial Testnet verification\n",
  },
  {
    slug: "minimal-svg-badge-pack",
    title: "Pioneer Verified SVG Badge & Icon Pack",
    tagline: "18 crisp geometric vector badges for Pi storefronts and creator profiles.",
    description:
      "Lightweight, accessible 24x24 and 48x48 SVG vector badges ready for Tailwind CSS and React components. Zero raster bloat.",
    category: "Assets",
    pricePi: 1.0,
    previewExcerpt:
      "Includes: Verified Pioneer seal, Instant Drop glyph, Tip Jar spark, and License Shield SVGs.",
    fileName: "pioneer-svg-badge-pack.json",
    fileMime: "application/json; charset=utf-8",
    content: JSON.stringify(
      {
        pack: "Pioneer Verified SVG Badge Pack",
        version: "1.0.0",
        license: "Commercial & Personal Creator License",
        icons: [
          {
            name: "verified-drop",
            viewBox: "0 0 24 24",
            svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 6 6 .9-4.5 4.3 1.1 6L12 16.3 6.4 19.2l1.1-6L3 8.9 9 8l3-6z"/></svg>',
          },
          {
            name: "instant-unlock",
            viewBox: "0 0 24 24",
            svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>',
          },
        ],
      },
      null,
      2
    ),
  },
  {
    slug: "ai-prompt-architecture-vault",
    title: "Builder Prompt & API Spec Vault",
    tagline: "Structured system prompts for API contract reviews and frontend audits.",
    description:
      "Curated engineering prompts for schema design, accessibility reviews, and release-readiness checks built for solo founders.",
    category: "Prompts",
    pricePi: 0.75,
    previewExcerpt:
      "Includes: API Contract Auditor, WCAG 2.1 Checklist Prompt, and Incident Postmortem Template.",
    fileName: "builder-prompt-vault.md",
    content: `# Builder Prompt & API Spec Vault\n\n## API Contract Auditor\nReview every endpoint for strict request validation, deterministic status codes, and idempotency keys.\n\n## WCAG 2.1 Quick Audit\nVerify 4.5:1 contrast, visible focus rings, 44x44px touch targets, and semantic button/link roles.\n`,
  },
];

function ensureUsersBalanceColumn(db: SqliteDb): void {
  const columns = db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>;
  if (!columns.some((col) => col.name === "available_balance_pi")) {
    db.exec("ALTER TABLE users ADD COLUMN available_balance_pi REAL NOT NULL DEFAULT 0");
  }
}

export function initDatabase(dbPath: string = Config.sqliteDbPath, storageDir: string = Config.storageDir): SqliteDb {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  fs.mkdirSync(storageDir, { recursive: true });

  const raw = new DatabaseSync(dbPath);
  const db = wrapDatabaseSync(raw);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA_SQL);
  ensureUsersBalanceColumn(db);

  seedStarterCatalog(db, storageDir);
  return db;
}

function seedStarterCatalog(db: SqliteDb, storageDir: string): void {
  const countRow = db.prepare("SELECT COUNT(*) as total FROM drops").get() as { total: number };
  if (countRow.total > 0) return;

  const seedTx = db.transaction(() => {
    const insertUser = db.prepare(`
      INSERT INTO users (pi_uid, username)
      VALUES (?, ?)
      ON CONFLICT(pi_uid) DO UPDATE SET username = excluded.username
      RETURNING id
    `);

    const creator = insertUser.get("creator_pidrop_studio", "pidrop_studio") as { id: number };
    const insertDrop = db.prepare(`
      INSERT INTO drops (
        slug, title, tagline, description, category, price_pi, creator_id,
        preview_excerpt, file_name, file_mime, file_size_bytes, storage_path
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of STARTER_DROPS) {
      const targetPath = path.join(storageDir, item.fileName);
      if (!fs.existsSync(targetPath)) {
        fs.writeFileSync(targetPath, item.content, "utf8");
      }
      const stat = fs.statSync(targetPath);
      insertDrop.run(
        item.slug,
        item.title,
        item.tagline,
        item.description,
        item.category,
        item.pricePi,
        creator.id,
        item.previewExcerpt,
        item.fileName,
        item.fileMime || "text/markdown; charset=utf-8",
        stat.size,
        targetPath
      );
    }
  });

  seedTx();
}

let sharedDb: SqliteDb | null = null;

export function getDatabase(): SqliteDb {
  if (!sharedDb) {
    sharedDb = initDatabase();
  }
  return sharedDb;
}

export function setDatabaseForTesting(db: SqliteDb): void {
  sharedDb = db;
}
