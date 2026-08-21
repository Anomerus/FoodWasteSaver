const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const cron = require('node-cron');

const app = express();

// ==========================================
// 1. DATABASE CONFIGURATION
// ==========================================

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

pool.connect((err, client, release) => {
  if (err) {
    return console.error('Error connecting to the database', err.stack);
  }
  console.log('Connected to the database');
  release();
});

// ==========================================
// 2. MULTER CONFIGURATION
// ==========================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  },
});
const upload = multer({ storage: storage });

// ==========================================
// 3. GLOBAL MIDDLEWARES
// ==========================================
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==========================================
// 4. CUSTOM AUTH MIDDLEWARE
// ==========================================
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'Access denied. No token provided.' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token.' });
    req.user = user;
    next();
  });
};

// ==========================================
// 5. AUTHENTICATION ROUTES
// ==========================================
app.post('/api/register', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const userCheck = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userCheck.rows.length > 0) {
      return res.status(400).json({ message: 'This email is already in use!' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    const newUser = await pool.query(
      'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email, hashedPassword, role]
    );
    
    const user = newUser.rows[0];
    
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role }, 
      process.env.JWT_SECRET, 
      { expiresIn: '1h' }
    );
    
    res.json({ user, token });
  } catch (error) {
    console.error('Error during registration:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const userCheck = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userCheck.rows.length === 0) {
      return res.status(400).json({ message: 'Email or password is incorrect.' });
    }
    const user = userCheck.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ message: 'Email or password is incorrect.' });
    }
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET, { expiresIn: '1h' }
    );
    res.json({ user: { id: user.id, email: user.email, role: user.role }, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ==========================================
// 6. ADMIN ROUTES
// ==========================================
app.get('/api/admin/stores/pending', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  
  try {
    const result = await pool.query("SELECT * FROM stores WHERE status = 'pending'");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/stores/:id/approve', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });

  try {
    await pool.query("UPDATE stores SET status = 'approved' WHERE id = $1", [req.params.id]);
    res.json({ message: 'Store approved!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 7. STORE & PRODUCT ROUTES (Sellers)
// ==========================================
app.get('/api/seller/:id/images', authenticateToken, async (req, res) => {
  try {
    const sellerId = req.params.id;
    const result = await pool.query(`SELECT DISTINCT p.image_url FROM products p
      JOIN stores s on p.store_id = s.id WHERE s.owner_id = $1 AND p.image_url IS NOT NULL`, [sellerId]);

    const images = result.rows.map(row => row.image_url);
    res.json(images);
  } catch (err) {
    console.error('Error fetching seller images:', err);
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/my-store', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id; 
    
    const result = await pool.query('SELECT * FROM stores WHERE owner_id = $1', [userId]);
    res.json(result.rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/stores', authenticateToken, async (req, res) => {
  try {
    const { name, address, lat, lng, schedule } = req.body; 
    const owner_id = req.user.id;
    
    if (req.user.role !== 'seller') {
      return res.status(403).json({ error: 'Only sellers can create stores.' });
    }
    const result = await pool.query(
      'INSERT INTO stores (owner_id, name, address, lat, lng, schedule, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [owner_id, name, address, lat, lng, schedule || '08:00 - 20:00', 'pending']
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const { store_id, name, description, original_price, discount_price, expiry_date, quantity, reused_image } = req.body;
    let imageUrl = null;
    const userId = req.user.id;

    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`; 
    } 
    else if (reused_image) {
      imageUrl = reused_image;
    }

    if (req.user.role !== 'seller') {
        return res.status(403).json({ error: 'Only sellers can add products.' });
    }

    const storeCheck = await pool.query('SELECT * FROM stores WHERE id = $1 AND owner_id = $2', [store_id, userId]);
    
    if (storeCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Unauthorized: You do not own this store or it does not exist.' });
    }

    const image_url = req.file ? `/uploads/${req.file.filename}` : (reused_image || null);

    const newProduct = await pool.query(
      `INSERT INTO products 
      (store_id, name, description, original_price, discount_price, quantity, expiry_date, image_url, status) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [store_id, name, description, original_price, discount_price, quantity, expiry_date, imageUrl, 'available']
    );

    res.json(newProduct.rows[0]);
  } catch (err) {
    console.error("Backend Error adding product:", err.message); 
    res.status(500).json({ error: 'Server error while adding product.' });
  }
});

// ==============================================
// 8. MAP & RESERVATION ROUTES (Buyers & Sellers)
// ==============================================
app.get('/api/map-data', async (req, res) => {
  try {
    const storesRes = await pool.query("SELECT * FROM stores WHERE status = 'approved'");
    const productsRes = await pool.query("SELECT * FROM products WHERE status = 'available' AND quantity > 0");
    const stores = storesRes.rows.map(store => {
      store.products = productsRes.rows.filter(p => p.store_id === store.id);
      return store;
    });
    res.json(stores);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reservations', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { product_id, quantity_requested } = req.body;
    const reqQty = Number(quantity_requested) || 1;
    
    const buyer_id = req.user.id;

    if (req.user.role !== 'buyer') {
      return res.status(403).json({ error: 'Access Denied: Only buyers can make reservations!' });
    }
    await client.query('BEGIN');

    const checkQuery = await client.query(`
      SELECT p.quantity, p.status, s.owner_id 
      FROM products p
      JOIN stores s ON p.store_id = s.id
      WHERE p.id = $1
      FOR UPDATE
    `, [product_id]);

    if (checkQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found!' });
    }
    
    const product = checkQuery.rows[0];

    if (product.owner_id === buyer_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You cannot buy from your own store!' });
    }
    
    if (product.status !== 'available' || product.quantity < reqQty) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Not enough stock! Only ${product.quantity} left.` });
    }

    const pinCode = Math.floor(1000 + Math.random() * 9000).toString();

    const reservation = await client.query(
      'INSERT INTO reservations (buyer_id, product_id, pin_code, status, quantity) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [buyer_id, product_id, pinCode, 'pending', reqQty]
    );

    const newQuantity = product.quantity - reqQty;
    const newStatus = newQuantity === 0 ? 'reserved' : 'available';

    await client.query(
      "UPDATE products SET quantity = $1, status = $2 WHERE id = $3",
      [newQuantity, newStatus, product_id]
    );

    await client.query('COMMIT');
    res.json({ message: 'Reservation successful!', reservation: reservation.rows[0] });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error("Reservation Error:", err.message);
    res.status(500).json({ error: 'Error processing reservation.' });
  } finally {
    client.release();
  }
});

app.get('/api/my-reservations', authenticateToken, async (req, res) => {
  try {
    const buyerId = req.user.id;
    if (req.user.role !== 'buyer') {
       return res.status(403).json({ error: 'Access denied: Only buyers have reservations.' });
    }
    const result = await pool.query(`
      SELECT r.id, r.pin_code, r.status, 
             p.name as product_name, p.discount_price, p.image_url, 
             s.name as store_name, s.address
      FROM reservations r
      JOIN products p ON r.product_id = p.id
      JOIN stores s ON p.store_id = s.id
      WHERE r.buyer_id = $1
      ORDER BY r.id DESC
    `, [buyerId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching reservations:", err.message);
    res.status(500).json({ error: 'Error on server.' });
  }
});

app.post('/api/validate-pin', authenticateToken, async (req, res) => {
  try {
    const { store_id, pin_code } = req.body;
    const userId = req.user.id;
    if (req.user.role !== 'seller') {
      return res.status(403).json({ error: 'Access Denied: Only sellers can validate PINs.' });
    }

    const storeOwnershipCheck = await pool.query('SELECT id FROM stores WHERE id = $1 AND owner_id = $2', [store_id, userId]);
    
    if (storeOwnershipCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Unauthorized: You do not own this store.' });
    }
    const checkRes = await pool.query(`
      SELECT r.id, p.name as product_name
      FROM reservations r
      JOIN products p ON r.product_id = p.id
      WHERE p.store_id = $1 AND r.pin_code = $2 AND r.status = 'pending'
    `, [store_id, pin_code]);

    if (checkRes.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid PIN or no pending order found.' });
    }
    await pool.query("UPDATE reservations SET status = 'completed' WHERE id = $1", [checkRes.rows[0].id]);
    
    res.json({ message: `Success! Handed over "${checkRes.rows[0].product_name}" to the customer.` });
    
  } catch (err) {
    console.error("PIN Validation Error:", err.message);
    res.status(500).json({ error: 'Server error during validation.' });
  }
});
app.get('/api/seller/reservations', authenticateToken, async (req, res) => {
  try {
    const sellerId = req.user.id;
    
    const result = await pool.query(`
      SELECT r.id, r.quantity, r.pin_code, r.status, p.name as product_name, u.email as buyer_name
      FROM reservations r
      JOIN products p ON r.product_id = p.id
      JOIN stores s ON p.store_id = s.id
      JOIN users u ON r.buyer_id = u.id
      WHERE s.owner_id = $1
      ORDER BY r.id DESC
    `, [sellerId]);
    
    res.json(result.rows);
  } catch (err) {
    console.error("Backend Error fetching reservations:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 9. BACKGROUND JOBS
// ==========================================

const checkExpiredReservations = async () => {
  console.log("[CRON] Waking up to check for expired reservations...");
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const query = `
      WITH expired_res AS (
        UPDATE reservations
        SET status = 'expired'
        WHERE status = 'pending' AND created_at < NOW() - INTERVAL '2 hours'
        RETURNING id, product_id, quantity
      ),
      aggregated_returns AS (
        SELECT product_id, SUM(quantity) as total_qty
        FROM expired_res
        GROUP BY product_id
      )
      UPDATE products p
      SET quantity = p.quantity + a.total_qty
      FROM aggregated_returns a
      WHERE p.id = a.product_id
      RETURNING a.product_id;
    `;
    const { rows } = await client.query(query);
    await client.query('COMMIT');

    if (rows.length > 0) {
      console.log(`[CRON] Successfully processed and restocked items for ${rows.length} product types.`);
    } else {
      console.log("[CRON] No expired reservations found at this time.");
    }

  } catch (err) {
    await client.query('ROLLBACK');
    console.error("[CRON ERROR] Failed to run expiration job:", err.message);
  } finally {
    client.release();
  }
};
cron.schedule('0 * * * *', checkExpiredReservations, {
  scheduled: true,
  timezone: "Europe/Bucharest"
});

const cleanupExpiredProducts = async () => {
  console.log("[CRON] Checking for old products that passed their expiry date...");
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const cleanupQuery = `
      UPDATE products 
      SET status = 'expired' 
      WHERE expiry_date < CURRENT_DATE 
      AND status = 'available'
      RETURNING id, name;
    `;
    const { rows } = await client.query(cleanupQuery);
    await client.query('COMMIT');

    if (rows.length > 0) {
      console.log(`[CRON] Successfully archived ${rows.length} expired products.`);
    } else {
      console.log("[CRON] No old products needed archiving today.");
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("[CRON ERROR] Failed to clean up old products:", err.message);
  } finally {
    client.release();
  }
};
cleanupExpiredProducts();
cron.schedule('0 0 * * *', cleanupExpiredProducts, {
  scheduled: true,
  timezone: "Europe/Bucharest"
});

// ==========================================
// 10. SERVER INITIALIZATION & EXPORTS
// ==========================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});