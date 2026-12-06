# QueueLess – Campus Canteen Management System

# SWYNEX – Complete Deployed Application

**Internship Task 4: Complete Deployed Application**  
**Project:** Queueless Campus Canteen Management System

A full-stack canteen ordering application with a student ordering interface, staff order-management dashboard, REST API, and PostgreSQL database. The project is prepared to run locally and to be deployed as one web service with a hosted PostgreSQL database.

## Technology stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js REST API
- **Database:** PostgreSQL (`pg` driver)
- **Hosting:** Vercel (frontend + serverless API)

## Features

### Student portal
- Browse menu by category and add/remove cart items
- Enter student name or roll number
- Select a pickup slot
- Place an order and receive a token
- View order progress (Placed → Preparing → Ready → Collected)
- Demo UPI checkout or pay-at-counter selection

### Kitchen portal
- Staff PIN screen in the supplied frontend (demo PIN: `1234`)
- Live order columns and status updates
- Mark menu items available / sold out
- Slot capacity and closure controls
- Sales summary, charts, order history and CSV export

### Admin menu page
- Open `/admin.html`
- Add menu items, change availability and deactivate menu items
- View orders and update order status

### Database
- Menu items, orders and order line items are stored in PostgreSQL
- Schema and starter menu are created automatically on first API request
- Order creation uses a database transaction and server-side prices (not browser-submitted prices)

> **Demo limitations:** The UPI screen is a simulation. It does not contact a bank, verify UPI payments or move money. Pickup-slot selection is stored with an order, but slot capacity/closure management in the supplied UI is currently browser-side functionality. The kitchen PIN is also a frontend demo gate, not production-grade authentication.

---

## 1. Run locally

### Requirements
- Node.js 20 or newer
- PostgreSQL 14 or newer (or a hosted PostgreSQL database)

### Create database

In PostgreSQL / pgAdmin, create a database named `queueless`.

```sql
CREATE DATABASE queueless;
```

The app automatically creates tables and inserts the initial menu when it first connects. You can also run `database/schema.sql` manually in pgAdmin's Query Tool.

### Configure environment

1. Open this project folder in VS Code.
2. Copy `.env.example` and rename the copy to `.env`.
3. Set `DATABASE_URL` to your PostgreSQL connection string.

Example local connection:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/queueless
DB_SSL=false
PORT=5000
```

Replace `YOUR_PASSWORD` with your actual PostgreSQL password. Do not commit `.env` to GitHub.

### Install and start

```bash
npm install
npm run dev
```

Open:
- Student / kitchen portal: http://localhost:5000
- Menu admin page: http://localhost:5000/admin.html
- API health check: http://localhost:5000/api/health

Use the kitchen PIN `1234` for the demo UI.

**Important:** Open the app through `http://localhost:5000`, not by double-clicking `public/index.html` or using a separate Live Server port. The Node server serves both the frontend and API from one origin.

---

## 2. Deploy on Vercel

Vercel does not host a PostgreSQL database as part of this project. Create a hosted PostgreSQL database first, for example with Neon or Supabase, then connect it using `DATABASE_URL`.

### A. Create PostgreSQL database

1. Create a PostgreSQL project with your database provider.
2. Copy its connection string (use the provider's pooled connection string if recommended).
3. Keep the password private. Do not paste it into frontend JavaScript or commit it to GitHub.

### B. Push project to GitHub

Upload the complete contents of this extracted folder to a new GitHub repository. Ensure `package.json`, `vercel.json`, `api/`, `database/`, and `public/` are at the repository root.

### C. Import into Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import the GitHub repository.
3. Keep the project root as the repository root.
4. Add the environment variables below in **Project → Settings → Environment Variables**:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your hosted PostgreSQL connection string |
| `DB_SSL` | `true` |

5. Apply the variables to Production (and Preview if needed).
6. Redeploy the project.

The included `vercel.json` routes `/api/...` requests to the Express serverless function and serves the frontend from `public/`.

### D. Verify deployment

Open these URLs using your Vercel domain:

- `/` – student and kitchen portal
- `/admin.html` – menu admin page
- `/api/health` – should return JSON with `"ok": true` and `"database": "connected"`
- `/api/menu` – should return the menu JSON

If `/api/health` reports a database error, check that `DATABASE_URL` is correct, `DB_SSL=true` is set for hosted PostgreSQL, the database allows connections, and you redeployed after changing environment variables.

---

## 3. API endpoints

Base URL: `/api`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | API and database health |
| GET | `/menu` | List active menu items |
| POST | `/menu` | Add a menu item |
| PATCH | `/menu/:id` | Change availability |
| DELETE | `/menu/:id` | Deactivate a menu item (keeps old order records) |
| GET | `/orders` | List orders with line items |
| POST | `/orders` | Create an order and generate token |
| PATCH | `/orders/:token` | Change order status |

### Example: create an order

```http
POST /api/orders
Content-Type: application/json

{
  "name": "21CS104",
  "items": [
    { "id": 1, "qty": 2 },
    { "id": 8, "qty": 1 }
  ],
  "paymentMethod": "Counter",
  "paymentStatus": "due"
}
```

The server looks up the current item prices in PostgreSQL and calculates the total. It does not trust prices supplied by the browser.

### Order status values

`Placed`, `Preparing`, `Ready`, `Collected`, `Cancelled`

---

## 4. Project structure

```text
QueueLess-Complete/
├── api/
│   └── index.js             # Express API and Vercel serverless handler
├── database/
│   └── schema.sql           # PostgreSQL tables and initial menu
├── docs/
│   ├── INSTALLATION.md
│   ├── DEPLOYMENT-VERCEL.md
│   └── API-DOCUMENTATION.md
├── public/
│   ├── index.html           # Main student/kitchen portal
│   ├── script.js            # Frontend application and API integration
│   ├── style.css            # Original green theme
│   ├── admin.html           # Staff menu management page
│   ├── admin.js
│   └── config.js            # API base URL
├── .env.example
├── .gitignore
├── package.json
├── server.js                # Local Express entry point
└── vercel.json              # Vercel routing and deployment config
```

## 5. Security before real campus use

This package is a working academic/demo foundation, not a hardened public payment system. Before real deployment for actual students:

- Add proper staff/admin login using server-side sessions or signed tokens; do not rely on the visible demo PIN.
- Restrict menu and order-status mutation endpoints to authenticated staff. Configure and implement an admin authentication flow before setting `ADMIN_API_KEY`; the included simple UI does not send this header.
- Add rate limiting, input validation, audit logs and backups.
- Integrate a real payment gateway and verify payment status using signed server-side webhooks. Never treat the demo UPI screen as proof of payment.
- Review privacy requirements before storing student identifiers.

## Troubleshooting

- **Database connection refused:** PostgreSQL is not running, credentials/database name are wrong, or network access is blocked.
- **`DATABASE_URL` missing:** create `.env` locally or add it to Vercel environment variables.
- **SSL error on hosted DB:** set `DB_SSL=true`; use the provider's recommended connection URL.
- **Menu loads but order fails:** inspect the browser Network tab and `/api/health`; check that menu IDs in the request exist and are available.
- **Vercel build/function error:** verify Node.js runtime compatibility, that `api/index.js` and `database/schema.sql` are committed, and that the project root is correct.

For step-by-step instructions, see the files in `docs/`.

## Internship

**Organization:** SWYNEX Technologies  
**Task:** Task 4 – Complete Deployed Application

