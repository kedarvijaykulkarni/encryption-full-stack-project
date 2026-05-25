-- SecureVault PostgreSQL schema
-- Run this once to initialise your database:
--   psql -U postgres -d securevault -f database/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  email       VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notes store two layers of encryption:
--   1. The client encrypted the note body using Web Crypto AES-GCM before sending.
--   2. The server then encrypts that ciphertext+metadata bundle using AES-256-GCM
--      before writing to the database, so even a DB breach exposes nothing usable.
CREATE TABLE IF NOT EXISTS notes (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title             VARCHAR(255) NOT NULL DEFAULT '',

  -- Server-side AES-256-GCM envelope (wraps the whole client payload)
  encrypted_content TEXT    NOT NULL,  -- hex-encoded server ciphertext
  iv                VARCHAR(32) NOT NULL,  -- hex-encoded 12-byte server IV
  auth_tag          VARCHAR(32) NOT NULL,  -- hex-encoded 16-byte server auth tag

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);
