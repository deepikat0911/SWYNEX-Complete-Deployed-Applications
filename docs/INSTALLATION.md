# Local installation guide

1. Install Node.js 20+ and PostgreSQL.
2. Create a PostgreSQL database called `queueless`.
3. Copy the root `.env.example` file to `.env` and set `DATABASE_URL`.
4. Open a terminal in the project root and run:

   ```bash
   npm install
   npm run dev
   ```

5. Browse to `http://localhost:5000`.
6. Check `http://localhost:5000/api/health`. A successful response includes `"database":"connected"`.
7. Browse to `http://localhost:5000/admin.html` for the menu admin page.

The database tables and starter menu are created automatically at first API request. To create them manually, run `database/schema.sql` against the `queueless` database.

Do not open `public/index.html` directly from File Explorer. Use the local Node URL so that browser requests reach the API.
