# Deploy QueueLess on Vercel

## 1. Provision PostgreSQL

Create a PostgreSQL database with Neon, Supabase, or another managed provider. Copy the connection string and keep it private. Vercel hosts the web application and API function; the database is provided separately.

## 2. Push to GitHub

Push the complete project folder. The repository root must contain `package.json`, `vercel.json`, `api/`, `database/`, and `public/`.

## 3. Import to Vercel

- Vercel → Add New → Project → import your repository.
- Keep Root Directory set to `./`.
- Add `DATABASE_URL` with the provider's PostgreSQL connection string.
- Add `DB_SSL=true` for a hosted database that requires TLS (normally yes for Neon).
- Deploy, then redeploy after any later environment-variable changes.

## 4. Verify

- `/` loads the frontend.
- `/api/health` returns `ok: true` and `database: connected`.
- `/api/menu` returns the seeded menu array.
- Place a test order and verify it appears in the kitchen dashboard.

## Troubleshooting

If health returns 503, check the database URL, password, network access and TLS setting. If Vercel reports a missing schema file, ensure `database/schema.sql` is committed and the `includeFiles` setting in `vercel.json` is retained.
