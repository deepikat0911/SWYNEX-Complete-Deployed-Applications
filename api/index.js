const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Pool } = require('pg');

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Add it to .env locally or Vercel Environment Variables.');
}
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : (process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : false),
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

let initPromise;
async function initializeDatabase() {
  if (!initPromise) {
    initPromise = (async () => {
      const fs = require('fs');
      const path = require('path');
      const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
      const schema = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schema);
    })().catch(err => { initPromise = null; throw err; });
  }
  return initPromise;
}

const router = express.Router();
const allowedStatuses = ['Placed', 'Preparing', 'Ready', 'Collected', 'Cancelled'];
function adminGuard(req, res, next) {
  const secret = process.env.ADMIN_API_KEY;
  if (secret && req.get('x-admin-key') !== secret) return res.status(401).json({ error: 'Admin authorization required.' });
  next();
}

router.get('/health', async (req, res) => {
  try { await initializeDatabase(); await pool.query('SELECT 1'); res.json({ ok: true, service: 'QueueLess API', database: 'connected' }); }
  catch (err) { res.status(503).json({ ok: false, error: 'Database connection failed', detail: err.message }); }
});

router.get('/menu', async (req, res, next) => {
  try {
    await initializeDatabase();
    const { rows } = await pool.query('SELECT id, name, category, price, available FROM menu_items WHERE active = TRUE ORDER BY id');
    res.json(rows.map(x => ({ ...x, price: Number(x.price) })));
  } catch (e) { next(e); }
});

router.post('/menu', adminGuard, async (req, res, next) => {
  try {
    await initializeDatabase();
    const { name, category, price } = req.body;
    if (!String(name || '').trim() || !String(category || '').trim() || !Number.isFinite(Number(price)) || Number(price) < 0)
      return res.status(400).json({ error: 'Enter a valid item name, category and non-negative price.' });
    const { rows } = await pool.query('INSERT INTO menu_items(name,category,price) VALUES($1,$2,$3) RETURNING id,name,category,price,available', [name.trim(), category.trim(), Number(price)]);
    res.status(201).json({ ...rows[0], price: Number(rows[0].price) });
  } catch (e) { next(e); }
});

router.patch('/menu/:id', adminGuard, async (req, res, next) => {
  try {
    await initializeDatabase();
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid menu item ID.' });
    const { available } = req.body;
    if (typeof available !== 'boolean') return res.status(400).json({ error: 'available must be true or false.' });
    const { rows } = await pool.query('UPDATE menu_items SET available=$1 WHERE id=$2 AND active=TRUE RETURNING id,name,category,price,available', [available, id]);
    if (!rows.length) return res.status(404).json({ error: 'Menu item not found.' });
    res.json({ ...rows[0], price: Number(rows[0].price) });
  } catch (e) { next(e); }
});

router.delete('/menu/:id', adminGuard, async (req, res, next) => {
  try {
    await initializeDatabase();
    const { rowCount } = await pool.query('UPDATE menu_items SET active=FALSE WHERE id=$1 AND active=TRUE', [Number(req.params.id)]);
    if (!rowCount) return res.status(404).json({ error: 'Menu item not found.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

router.get('/orders', async (req, res, next) => {
  try {
    await initializeDatabase();
    const { rows } = await pool.query(`SELECT o.id,o.token,o.student_name AS name,o.total,o.status,o.payment_method,o.payment_status,o.created_at,
      COALESCE(json_agg(json_build_object('id',oi.menu_item_id,'name',oi.item_name,'price',oi.price,'qty',oi.quantity)) FILTER (WHERE oi.id IS NOT NULL),'[]') AS items
      FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id GROUP BY o.id ORDER BY o.created_at DESC`);
    res.json(rows.map(formatOrder));
  } catch (e) { next(e); }
});

router.post('/orders', async (req, res, next) => {
  const client = await pool.connect();
  try {
    await initializeDatabase();
    const name = String(req.body.name || '').trim();
    const items = req.body.items;
    if (!name || name.length > 120) return res.status(400).json({ error: 'Enter your name or roll number (maximum 120 characters).' });
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty.' });
    await client.query('BEGIN');
    let total = 0;
    const normalized = [];
    for (const line of items) {
      const id = Number(line.id), qty = Number(line.qty);
      if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) throw Object.assign(new Error('Invalid item or quantity.'), { status: 400 });
      const found = await client.query('SELECT id,name,price FROM menu_items WHERE id=$1 AND active=TRUE AND available=TRUE FOR SHARE', [id]);
      if (!found.rows.length) throw Object.assign(new Error(`Menu item ${id} is unavailable.`), { status: 400 });
      const item = found.rows[0];
      const price = Number(item.price);
      total += price * qty;
      normalized.push({ ...item, price, qty });
    }
    const paymentMethod = req.body.paymentMethod === 'UPI' ? 'UPI' : 'Counter';
    const paymentStatus = req.body.paymentStatus === 'paid' && paymentMethod === 'UPI' ? 'paid' : 'due';
    const created = await client.query(`INSERT INTO orders(student_name,total,payment_method,payment_status,pickup_slot)
      VALUES($1,$2,$3,$4,$5) RETURNING id,token,student_name AS name,total,status,payment_method,payment_status,created_at`,
      [name, total, paymentMethod, paymentStatus, req.body.pickupSlot || null]);
    const order = created.rows[0];
    for (const item of normalized) await client.query('INSERT INTO order_items(order_id,menu_item_id,item_name,price,quantity) VALUES($1,$2,$3,$4,$5)', [order.id,item.id,item.name,item.price,item.qty]);
    await client.query('COMMIT');
    res.status(201).json(formatOrder({ ...order, items: normalized.map(i => ({ id:i.id,name:i.name,price:i.price,qty:i.qty })) }));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally { client.release(); }
});

router.patch('/orders/:token', adminGuard, async (req, res, next) => {
  try {
    await initializeDatabase();
    const status = req.body.status;
    if (!allowedStatuses.includes(status)) return res.status(400).json({ error: `Status must be one of: ${allowedStatuses.join(', ')}.` });
    const { rows } = await pool.query(`UPDATE orders SET status=$1 WHERE token=$2 RETURNING id,token,student_name AS name,total,status,payment_method,payment_status,created_at`, [status, req.params.token]);
    if (!rows.length) return res.status(404).json({ error: 'Order not found.' });
    const itemRows = await pool.query('SELECT menu_item_id AS id,item_name AS name,price,quantity AS qty FROM order_items WHERE order_id=$1 ORDER BY id', [rows[0].id]);
    res.json(formatOrder({ ...rows[0], items: itemRows.rows }));
  } catch (e) { next(e); }
});

function formatOrder(o) {
  return { id:Number(o.id), token:Number(o.token), name:o.name, total:Number(o.total), status:o.status,
    paymentMethod:o.payment_method || 'Counter', paymentStatus:o.payment_status || 'due',
    createdAt:o.created_at, items:(o.items || []).map(i => ({ id:i.id == null ? null : Number(i.id), name:i.name, price:Number(i.price), qty:Number(i.qty) })) };
}

app.use('/api', router);
app.use(express.static(require('path').join(__dirname, '..', 'public')));
app.get('*', (req,res) => res.sendFile(require('path').join(__dirname, '..', 'public', 'index.html')));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal server error. Check the server logs and database configuration.' });
});

module.exports = app;
