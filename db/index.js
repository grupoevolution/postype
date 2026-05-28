// SQLite nativo do Node (node:sqlite) — sem dependencia nativa, sem compilacao.
// Requer Node 22.13+ ou 24+.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'postype.db'));
db.exec('PRAGMA journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS funis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    ativo INTEGER DEFAULT 1,
    model_name TEXT DEFAULT '',
    model_photo TEXT DEFAULT '',
    model_background TEXT DEFAULT '',
    video_url TEXT DEFAULT '',
    intro_titulo TEXT DEFAULT '',
    intro_texto TEXT DEFAULT '',
    intro_duracao INTEGER DEFAULT 3,
    oferta TEXT DEFAULT '{}',
    back_modo TEXT DEFAULT 'popup',
    back_url TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS eventos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    funil_id INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    tipo TEXT NOT NULL,
    dados TEXT DEFAULT '{}',
    utm_source TEXT DEFAULT '',
    utm_medium TEXT DEFAULT '',
    utm_campaign TEXT DEFAULT '',
    utm_content TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_eventos_funil ON eventos(funil_id);
  CREATE INDEX IF NOT EXISTS idx_eventos_tipo  ON eventos(funil_id, tipo);
  CREATE INDEX IF NOT EXISTS idx_eventos_sess  ON eventos(session_id);
  CREATE INDEX IF NOT EXISTS idx_eventos_data  ON eventos(funil_id, created_at);

  CREATE TABLE IF NOT EXISTS vendas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    funil_id INTEGER,
    session_id TEXT DEFAULT '',
    plano TEXT DEFAULT '',                  -- vip | basico | downsell | outro
    status TEXT DEFAULT 'pending',          -- pending | approved | refunded | chargeback | canceled
    valor_cents INTEGER DEFAULT 0,
    moeda TEXT DEFAULT 'BRL',
    metodo TEXT DEFAULT '',                 -- pix | credit_card | boleto | ...
    transacao_id TEXT DEFAULT '',           -- id externo da plataforma (idempotencia)
    plataforma TEXT DEFAULT 'kirvano',
    email TEXT DEFAULT '',
    raw TEXT DEFAULT '{}',                  -- payload bruto p/ debug
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_vendas_tx ON vendas(transacao_id);
  CREATE INDEX IF NOT EXISTS idx_vendas_funil ON vendas(funil_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_vendas_sess  ON vendas(session_id);
  CREATE INDEX IF NOT EXISTS idx_vendas_status ON vendas(funil_id, status);
`);

// Migracoes — adiciona colunas novas em bancos ja existentes (ignora se ja existe)
const migracoes = [
  "ALTER TABLE funis ADD COLUMN tempo_ate_chamada INTEGER DEFAULT 4",
  "ALTER TABLE funis ADD COLUMN fim_titulo TEXT DEFAULT ''",
  "ALTER TABLE funis ADD COLUMN fim_texto TEXT DEFAULT ''",
  "ALTER TABLE funis ADD COLUMN fim_btn TEXT DEFAULT ''",
  "ALTER TABLE funis ADD COLUMN tipo TEXT DEFAULT 'completo'",
  "ALTER TABLE funis ADD COLUMN call_ordem TEXT DEFAULT 'chamada_primeiro'",
  "ALTER TABLE funis ADD COLUMN fim_redirect_seg INTEGER DEFAULT 5",
  "ALTER TABLE vendas ADD COLUMN source TEXT DEFAULT ''"  // 'funil' (padrao) ou 'ultima-vaga'
];
for (const sql of migracoes) { try { db.exec(sql); } catch (e) {} }

module.exports = db;
