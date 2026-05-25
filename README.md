# SecureVault

A full-stack encrypted notes application. Users can register, log in, and create, view, and delete personal notes. Notes are encrypted **twice**: first in the browser using the Web Crypto API, then again on the server using AES-256-GCM before being stored in PostgreSQL.

---

## Project Structure

```
securevault/
├── backend/        Node.js + Express REST API
└── frontend/       React + Vite web app
```

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm 9+

---

## Database Setup

1. Create a PostgreSQL database:

```bash
psql -U postgres -c "CREATE DATABASE securevault;"
```

2. Apply the schema:

```bash
psql -U postgres -d securevault -f backend/database/schema.sql
```

---

## Backend Setup

```bash
cd backend
npm install
```

Copy and configure the environment file:

```bash
cp .env.example .env
```

Edit `.env` and set:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string, e.g. `postgresql://postgres:password@localhost:5432/securevault` |
| `JWT_SECRET` | A long random string used to sign JWTs |
| `ENCRYPTION_KEY` | Exactly 64 hex characters (32 bytes) for AES-256-GCM |
| `PORT` | Server port (default `4000`) |

Generate a secure `ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the backend:

```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

The API will be available at `http://localhost:4000`.

---

## Frontend Setup

```bash
cd frontend
npm install
```

Copy the environment file:

```bash
cp .env.example .env
```

In development the Vite proxy forwards `/auth`, `/notes`, and `/health` to `localhost:4000` automatically, so no further changes are needed unless you deploy the API elsewhere (set `VITE_API_BASE_URL`).

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173`.

---

## API Endpoints

### Auth

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user; returns JWT |
| POST | `/auth/login` | Authenticate; returns JWT |

### Notes (all require `Authorization: Bearer <token>`)

| Method | Path | Description |
|---|---|---|
| GET | `/notes` | List all notes for the authenticated user |
| POST | `/notes` | Create a new note |
| DELETE | `/notes/:id` | Delete a note (owner only) |

---

## Encryption Write-Up

### Why AES-256-GCM?

AES-256-GCM (Galois/Counter Mode) was chosen over AES-256-CBC for two reasons. First, GCM is an **authenticated encryption** scheme: it produces a 16-byte authentication tag that cryptographically binds the ciphertext to any additional data. If even one bit of the stored ciphertext is flipped — whether by accident or by a malicious actor — decryption will throw an authentication error before any plaintext is returned. CBC provides no such integrity guarantee; a padding-oracle attack against a CBC-encrypted API can leak plaintext one byte at a time. Second, GCM's counter mode means each block is encrypted independently, so it is parallelisable and avoids the sequential dependency that makes CBC slower on modern hardware.

### How is the IV handled?

A fresh 12-byte (96-bit) initialisation vector is generated using a cryptographically secure random number generator (`crypto.randomBytes` on the server, `crypto.getRandomValues` on the client) for **every single encryption operation**. The IV is stored alongside the ciphertext in the database and returned to the client as part of the note payload so that decryption can be performed later. Reusing an IV with the same key is catastrophic for GCM: two ciphertexts encrypted under the same key–IV pair allow an attacker to XOR them together and cancel the keystream, effectively recovering the XOR of the two plaintexts. Worse, the authentication keys can be recovered, breaking integrity completely. Generating a random IV per note reduces the collision probability to negligible levels.

### What does the auth tag protect?

The 128-bit authentication tag is computed by the GCM cipher over both the ciphertext and any associated data (the nonce). It provides **ciphertext integrity and authenticity**: anyone who tampers with the stored ciphertext, the IV, or the auth tag itself will cause decryption to fail with an explicit error rather than silently returning garbage data. Without the auth tag (as in CBC), an attacker with write access to the database could flip bits in the ciphertext to predictably alter the decrypted plaintext — a chosen-ciphertext attack. With GCM, modification is detectable, so the server rejects tampered records at the decryption layer before they reach application logic.

### One known weakness

The client-side encryption key is derived from the user's password via PBKDF2. This means that if a user changes their password, all existing notes become permanently unreadable because the new PBKDF2-derived key will not match the keys used to encrypt those notes. The correct fix is a **key-wrapping scheme**: generate a random 256-bit data encryption key (DEK) once at account creation and encrypt it with the PBKDF2-derived key, storing only the wrapped DEK. On password change, re-derive the PBKDF2 key from the new password and re-wrap the DEK. The DEK itself never changes, so all notes remain decryptable. This was left out of the implementation for scope reasons.

---

## AI Usage Log

1. Used Claude to generate the initial Express boilerplate, JWT middleware structure, and PostgreSQL pool setup. Modified the ownership check in `DELETE /notes/:id` to return 404 (not 403) to avoid leaking note existence, and added the Zod validation schemas myself.

2. Used Claude to scaffold the React component structure and Tailwind class patterns. Rewrote the `deriveKey` function in `crypto.js` to use the user's email as PBKDF2 salt material (hashed with SHA-256 for domain separation) rather than a hardcoded salt.


## DEMO video link
https://www.loom.com/share/b9dd27e9351245faa74676678eca0f5c

3. Used Claude to generate the double-encryption architecture (client-side Web Crypto wrapping the server-side AES-256-GCM envelope). Decided myself to store the client payload as a single JSON blob encrypted by the server key, rather than adding separate `client_iv` and `client_auth_tag` columns to the schema.

4. Wrote the Encryption Write-Up section independently, using the implementation as the source of truth and Claude's explanation of GCM vs CBC to cross-check the technical detail.
