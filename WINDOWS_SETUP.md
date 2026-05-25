# SecureVault — Windows Setup Guide

This guide walks you through setting up the SecureVault project on Windows using **pgAdmin 4** and **Node.js**.

---

## Prerequisites

Make sure the following are installed before you begin.

| Tool | Minimum version | Download |
|---|---|---|
| Node.js | 18 LTS | https://nodejs.org |
| PostgreSQL | 14+ | https://www.postgresql.org/download/windows |
| pgAdmin 4 | any | Bundled with PostgreSQL installer |

> **Tip:** During the PostgreSQL installer, note the password you set for the `postgres` superuser — you will need it later.

---

## Step 1 — Create the Database in pgAdmin 4

1. Open **pgAdmin 4** from the Start menu.
2. In the left panel, expand **Servers → PostgreSQL** (your version).
3. Enter your master password if prompted.
4. Right-click **Databases** → **Create → Database…**

   ![Create Database menu]

5. In the **Database** field type exactly:
   ```
   securevault
   ```
6. Leave all other settings as default and click **Save**.

You will now see `securevault` listed under Databases.

---

## Step 2 — Apply the Schema

1. Click on the `securevault` database to select it (it should be bold/highlighted).
2. Click the **Query Tool** button in the top toolbar (⚡ lightning bolt icon), or go to **Tools → Query Tool**.
3. In the query editor, click the **Open File** folder icon.
4. Browse to:
   ```
   backend\database\schema.sql
   ```
5. Click **Open**, then press **F5** to run.

You should see `Query returned successfully` in the Messages panel at the bottom.

**Verify the tables were created** — run this in the same Query Tool:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public';
```

Expected result: two rows — `users` and `notes`.

---

## Step 3 — Load Sample Data (Optional)

If you want 20 pre-built users and 20 notes for testing:

1. Still in the Query Tool, click **Open File** again.
2. Browse to:
   ```
   backend\database\seed.sql
   ```
3. Press **F5** to run.

Expected result at the bottom:

| total_users | total_notes |
|---|---|
| 20 | 20 |

> All sample users share the password `Password1!`

---

## Step 4 — Configure the Backend

Open a terminal in the `backend` folder:

```
cd backend
```

### 4a. Install dependencies

```
npm install
```

### 4b. Create the environment file

```
copy .env.example .env
```

Open `.env` in any text editor (Notepad, VS Code, etc.) and fill in the values:

```env
# Replace <your_pg_password> with the password you set during PostgreSQL installation
DATABASE_URL=postgresql://postgres:<your_pg_password>@localhost:5432/securevault

# Long random string — used to sign JWTs
JWT_SECRET=change_me_to_a_long_random_string_at_least_32_chars

# 64 hex characters (32 bytes) — used for AES-256-GCM server-side encryption
ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef

# Server port
PORT=4000
```

### 4c. Generate a secure ENCRYPTION_KEY

Open a Node.js terminal and run:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and paste it as the value of `ENCRYPTION_KEY` in your `.env` file.

### 4d. Test the database connection

```
node -e "require('dotenv').config(); const {Pool}=require('pg'); const p=new Pool({connectionString:process.env.DATABASE_URL}); p.query('SELECT NOW()').then(r=>{ console.log('Connected:', r.rows[0].now); p.end(); }).catch(e=>{ console.error('Failed:', e.message); p.end(); });"
```

You should see: `Connected: <current timestamp>`

**Common connection errors:**

| Error message | Fix |
|---|---|
| `password authentication failed` | Wrong password in `DATABASE_URL` |
| `database "securevault" does not exist` | Repeat Step 1 |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL service is not running — see troubleshooting below |

---

## Step 5 — Start the Backend

```
npm run dev
```

You should see:

```
SecureVault API running on port 4000
```

**Verify it is working** — open your browser and go to:

```
http://localhost:4000/health
```

Expected response:

```json
{ "status": "ok" }
```

---

## Step 6 — Configure the Frontend

Open a **new terminal** (keep the backend terminal running) in the `frontend` folder:

```
cd frontend
```

### 6a. Install dependencies

```
npm install
```

### 6b. Create the environment file

```
copy .env.example .env
```

The default `.env` is fine for local development — the Vite dev server automatically proxies API requests to `localhost:4000`.

### 6c. Start the frontend

```
npm run dev
```

You should see:

```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
```

Open your browser and go to:

```
http://localhost:5173
```

You should see the SecureVault login page.

---

## Running Both Servers

You need **two terminals open at the same time** — one for the backend and one for the frontend.

| Terminal | Directory | Command |
|---|---|---|
| Terminal 1 | `backend` | `npm run dev` |
| Terminal 2 | `frontend` | `npm run dev` |

---

## Project Structure

```
assignment\
├── WINDOWS_SETUP.md          ← this file
├── README.md                 ← technical docs and encryption write-up
│
├── backend\
│   ├── .env.example          ← copy to .env and fill in values
│   ├── package.json
│   ├── database\
│   │   ├── schema.sql        ← run this first in pgAdmin
│   │   └── seed.sql          ← optional sample data
│   └── src\
│       ├── index.js          ← Express entry point (port 4000)
│       ├── db.js             ← PostgreSQL connection pool
│       ├── middleware\
│       │   └── auth.js       ← JWT verification
│       ├── routes\
│       │   ├── auth.js       ← POST /auth/register  POST /auth/login
│       │   └── notes.js      ← GET / POST / DELETE /notes
│       └── utils\
│           └── encryption.js ← AES-256-GCM server-side helpers
│
└── frontend\
    ├── .env.example          ← copy to .env (defaults work for local dev)
    ├── package.json
    ├── vite.config.js        ← proxies /auth and /notes to localhost:4000
    └── src\
        ├── App.jsx           ← routes
        ├── contexts\
        │   └── AuthContext.jsx      ← auth state + in-memory crypto key
        ├── utils\
        │   └── crypto.js            ← Web Crypto API (AES-GCM, PBKDF2)
        ├── api\
        │   └── client.js            ← Axios instance with JWT interceptor
        ├── hooks\
        │   └── useNotes.js          ← React Query hooks (list / create / delete)
        ├── pages\
        │   ├── Login.jsx
        │   ├── Register.jsx
        │   └── Dashboard.jsx
        └── components\
            ├── ProtectedRoute.jsx
            ├── PublicRoute.jsx
            ├── NoteCard.jsx         ← delete confirmation step
            └── NoteForm.jsx
```

---

## API Reference

### Auth (no token required)

```
POST http://localhost:4000/auth/register
Content-Type: application/json

{ "email": "you@example.com", "password": "Password1!" }
```

```
POST http://localhost:4000/auth/login
Content-Type: application/json

{ "email": "you@example.com", "password": "Password1!" }
```

Both return `{ token, user }`.

### Notes (Bearer token required)

```
GET    http://localhost:4000/notes
POST   http://localhost:4000/notes
DELETE http://localhost:4000/notes/:id
```

---

## Troubleshooting

### PostgreSQL service is not running

1. Press **Win + R**, type `services.msc`, press Enter.
2. Find **postgresql-x64-xx** in the list.
3. Right-click → **Start**.

Or from Command Prompt (run as Administrator):

```
net start postgresql-x64-18
```

(Replace `18` with your PostgreSQL version number.)

---

### pgAdmin asks for a master password but you forgot it

pgAdmin's master password is separate from PostgreSQL's `postgres` password.

1. In pgAdmin, go to **File → Reset Master Password**.
2. This clears saved server passwords — you will need to re-enter your PostgreSQL password when connecting.

---

### Port 4000 is already in use

Find what is using the port:

```
netstat -ano | findstr :4000
```

Note the PID in the last column, then:

```
taskkill /PID <pid> /F
```

Or change the backend port in `.env`:

```env
PORT=4001
```

And update `vite.config.js` proxy target to match:

```js
proxy: {
  '/auth':   'http://localhost:4001',
  '/notes':  'http://localhost:4001',
  '/health': 'http://localhost:4001',
}
```

---

### npm install fails with EACCES or permission errors

Run your terminal **as Administrator**:

1. Right-click the terminal app (Command Prompt / PowerShell / Windows Terminal).
2. Select **Run as administrator**.
3. Navigate back to the project folder and retry `npm install`.

---

### Frontend shows a blank white page

Open the browser **DevTools** (F12) → **Console** tab. If you see a CORS error, make sure:

- The backend is running on port 4000.
- `vite.config.js` proxy is pointing at the correct port.
- You are accessing the frontend via `http://localhost:5173` (not `127.0.0.1`).
