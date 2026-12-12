-- Curso de Inteligencia Artificial — migración inicial (0001).
-- Equivalente SQL de db/schema.ts. Aplicar con: npm run db:migrate
-- (o se aplica sola al arrancar el servidor; ver migration-sql.ts).
-- Idempotente: todo usa IF NOT EXISTS / ON CONFLICT DO NOTHING.

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  access_until TIMESTAMPTZ,
  access_code TEXT UNIQUE,
  free_forever BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_codes (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  price_mxn INTEGER NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'nuevo',
  access_code TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS progress (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  folio TEXT NOT NULL UNIQUE,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  product_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'curso',
  amount INTEGER NOT NULL,
  method TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bank_notifications (
  id SERIAL PRIMARY KEY,
  message_id TEXT NOT NULL UNIQUE,
  amount_mxn INTEGER NOT NULL,
  concept TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  bank_reference TEXT NOT NULL DEFAULT '',
  tracking_key TEXT NOT NULL DEFAULT '',
  movement_id TEXT NOT NULL DEFAULT '',
  processed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Vía inicial del fundador: hash del código de fundador (el código en
-- claro no vive en el repo; lo tiene Salvador). Solo sirve para crear
-- el PIN la primera vez; al crearlo, esta fila se borra.
INSERT INTO settings (key, value)
VALUES ('setup_hash', '6f7fe4a7fb1603392d4347ef24493974292481e90b62f794e96157c6272412f0')
ON CONFLICT (key) DO NOTHING;
