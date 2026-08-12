const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

let mainWindow;
let db;
const DB_PATH = path.join(app.getPath('userData'), 'mithai_shop.db');

async function initDatabase() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');

  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT DEFAULT 'mithai', created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category_id INTEGER,
    per_kg_price REAL DEFAULT 0, per_piece_price REAL DEFAULT 0, per_box_price REAL DEFAULT 0,
    box_size_kg REAL DEFAULT 1, box_tare_weight REAL DEFAULT 0, shelf_life_hours INTEGER DEFAULT 24,
    ingredients TEXT, min_order_qty INTEGER DEFAULT 1, is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (category_id) REFERENCES categories(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, address TEXT,
    cnic TEXT, type TEXT DEFAULT 'walkin', created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, event_type TEXT NOT NULL,
    event_date TEXT NOT NULL, event_time TEXT, items_summary TEXT, total_quantity TEXT,
    delivery_time TEXT, special_instructions TEXT, advance_payment REAL DEFAULT 0,
    total_amount REAL DEFAULT 0, status TEXT DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS booking_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER, product_id INTEGER,
    quantity_kg REAL DEFAULT 0, quantity_pieces INTEGER DEFAULT 0, quantity_boxes INTEGER DEFAULT 0,
    unit_price REAL DEFAULT 0, total_price REAL DEFAULT 0,
    FOREIGN KEY (booking_id) REFERENCES bookings(id), FOREIGN KEY (product_id) REFERENCES products(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER, booking_id INTEGER,
    sale_type TEXT DEFAULT 'walkin', subtotal REAL DEFAULT 0, discount REAL DEFAULT 0,
    total REAL DEFAULT 0, payment_method TEXT DEFAULT 'cash', amount_paid REAL DEFAULT 0,
    status TEXT DEFAULT 'completed', created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id), FOREIGN KEY (booking_id) REFERENCES bookings(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER, product_id INTEGER,
    weight_kg REAL DEFAULT 0, pieces INTEGER DEFAULT 0, boxes INTEGER DEFAULT 0,
    box_tare_weight REAL DEFAULT 0, net_weight REAL DEFAULT 0, unit_price REAL DEFAULT 0,
    total_price REAL DEFAULT 0, FOREIGN KEY (sale_id) REFERENCES sales(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS production (
    id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, date TEXT NOT NULL,
    quantity_planned REAL DEFAULT 0, quantity_produced REAL DEFAULT 0, ingredients_used TEXT,
    status TEXT DEFAULT 'planned', notes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, unit TEXT DEFAULT 'kg',
    current_stock REAL DEFAULT 0, min_stock REAL DEFAULT 0, cost_per_unit REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, shop_name TEXT DEFAULT 'My Mithai Shop',
    shop_address TEXT, shop_phone TEXT, shop_logo TEXT, currency TEXT DEFAULT 'PKR',
    tax_rate REAL DEFAULT 0, weight_tolerance_grams INTEGER DEFAULT 50
  )`);

  // Seed default settings
  const existingSettings = query('SELECT * FROM settings WHERE id = 1');
  if (existingSettings.length === 0) {
    db.run(`INSERT INTO settings (id, shop_name) VALUES (1, 'My Mithai Shop')`);
  }

  // Seed default categories
  const existingCats = query('SELECT COUNT(*) as cnt FROM categories');
  if (existingCats[0].cnt === 0) {
    const cats = [
      ['Barfi','mithai'],['Gulab Jamun','mithai'],['Jalebi','mithai'],['Rasgulla','mithai'],
      ['Cham Cham','mithai'],['Halwa','mithai'],['Laddoo','mithai'],['Shahi Tukray','mithai'],
      ['Kheer','mithai'],['Sandalay','mithai'],['Sohan Halwa','mithai'],['Papri','mithai'],
      ['Namkeen','mithai'],['Cake','bakery'],['Biscuits','bakery'],['Patties','bakery'],
      ['Samosa','bakery'],['Bread','bakery'],['Rusk','bakery'],['Cookies','bakery'],['Pastries','bakery']
    ];
    const stmt = db.prepare('INSERT INTO categories (name, type) VALUES (?, ?)');
    cats.forEach(([n, t]) => { stmt.run([n, t]); });
    stmt.free();
  }

  saveDB();
  console.log('Database initialized at:', DB_PATH);
}

function saveDB() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function query(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    if (params.length > 0) stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  } catch (e) {
    console.error('Query error:', sql, e);
    return [];
  }
}

function queryOne(sql, params = []) {
  const results = query(sql, params);
  return results.length > 0 ? results[0] : null;
}

function runSql(sql, params = []) {
  try {
    db.run(sql, params);
    const lastId = queryOne('SELECT last_insert_rowid() as id');
    saveDB();
    return lastId ? lastId.id : null;
  } catch (e) {
    console.error('Run error:', sql, e);
    return null;
  }
}

function runTransaction(statements) {
  try {
    db.run('BEGIN TRANSACTION');
    let lastId = null;
    statements.forEach(({ sql, params }) => {
      const resolvedParams = params.map(p => p === '__LAST_ID__' ? lastId : p);
      db.run(sql, resolvedParams);
      const r = queryOne('SELECT last_insert_rowid() as id');
      if (r) lastId = r.id;
    });
    db.run('COMMIT');
    saveDB();
    return lastId;
  } catch (e) {
    db.run('ROLLBACK');
    console.error('Transaction error:', e);
    return null;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1200, minHeight: 700,
    webPreferences: { nodeIntegration: true, contextIsolation: false },
    title: 'Mithai Shop Manager'
  });
  const startUrl = process.env.ELECTRON_START_URL || `file://${path.join(__dirname, '../build/index.html')}`;
  mainWindow.loadURL(startUrl);
  if (process.env.ELECTRON_START_URL) mainWindow.webContents.openDevTools();
  mainWindow.on('closed', () => { mainWindow = null; });
}

function setupIPC() {
  // Settings
  ipcMain.handle('getSettings', () => queryOne('SELECT * FROM settings WHERE id = 1'));
  ipcMain.handle('updateSettings', (e, data) => {
    runSql('UPDATE settings SET shop_name=?, shop_address=?, shop_phone=?, shop_logo=?, currency=?, tax_rate=?, weight_tolerance_grams=? WHERE id=1',
      [data.shop_name, data.shop_address, data.shop_phone, data.shop_logo, data.currency, data.tax_rate, data.weight_tolerance_grams]);
    return true;
  });

  // Categories
  ipcMain.handle('getCategories', () => query('SELECT * FROM categories ORDER BY type, name'));
  ipcMain.handle('addCategory', (e, data) => runSql('INSERT INTO categories (name, type) VALUES (?, ?)', [data.name, data.type]));
  ipcMain.handle('deleteCategory', (e, id) => {
    const productsUsing = queryOne('SELECT COUNT(*) as cnt FROM products WHERE category_id = ?', [id]);
    if (productsUsing && productsUsing.cnt > 0) return { error: 'Category has products. Remove them first.' };
    runSql('DELETE FROM categories WHERE id = ?', [id]);
    return true;
  });

  // Products
  ipcMain.handle('getProducts', () => query(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.name`));
  ipcMain.handle('getActiveProducts', () => query(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.is_active = 1 ORDER BY p.name`));
  ipcMain.handle('addProduct', (e, data) => {
    return runSql(`INSERT INTO products (name, category_id, per_kg_price, per_piece_price, per_box_price, box_size_kg, box_tare_weight, shelf_life_hours, ingredients, min_order_qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.name, data.category_id, data.per_kg_price, data.per_piece_price, data.per_box_price, data.box_size_kg, data.box_tare_weight, data.shelf_life_hours, data.ingredients, data.min_order_qty]);
  });
  ipcMain.handle('updateProduct', (e, data) => {
    runSql(`UPDATE products SET name=?, category_id=?, per_kg_price=?, per_piece_price=?, per_box_price=?, box_size_kg=?, box_tare_weight=?, shelf_life_hours=?, ingredients=?, min_order_qty=?, is_active=? WHERE id=?`,
      [data.name, data.category_id, data.per_kg_price, data.per_piece_price, data.per_box_price, data.box_size_kg, data.box_tare_weight, data.shelf_life_hours, data.ingredients, data.min_order_qty, data.is_active, data.id]);
    return true;
  });
  ipcMain.handle('deleteProduct', (e, id) => {
    const inSales = queryOne('SELECT COUNT(*) as cnt FROM sale_items WHERE product_id = ?', [id]);
    if (inSales && inSales.cnt > 0) return { error: 'Product exists in sales. Cannot delete.' };
    const inBookings = queryOne('SELECT COUNT(*) as cnt FROM booking_items WHERE product_id = ?', [id]);
    if (inBookings && inBookings.cnt > 0) return { error: 'Product exists in bookings. Cannot delete.' };
    runSql('DELETE FROM products WHERE id = ?', [id]);
    return true;
  });

  // Customers
  ipcMain.handle('getCustomers', () => query('SELECT * FROM customers ORDER BY name'));
  ipcMain.handle('addCustomer', (e, data) => runSql('INSERT INTO customers (name, phone, address, cnic, type) VALUES (?, ?, ?, ?, ?)', [data.name, data.phone, data.address, data.cnic, data.type]));
  ipcMain.handle('updateCustomer', (e, data) => {
    runSql('UPDATE customers SET name=?, phone=?, address=?, cnic=?, type=? WHERE id=?', [data.name, data.phone, data.address, data.cnic, data.type, data.id]);
    return true;
  });
  ipcMain.handle('deleteCustomer', (e, id) => {
    const hasBookings = queryOne('SELECT COUNT(*) as cnt FROM bookings WHERE customer_id = ?', [id]);
    if (hasBookings && hasBookings.cnt > 0) return { error: 'Customer has bookings. Cannot delete.' };
    const hasSales = queryOne('SELECT COUNT(*) as cnt FROM sales WHERE customer_id = ?', [id]);
    if (hasSales && hasSales.cnt > 0) return { error: 'Customer has sales. Cannot delete.' };
    runSql('DELETE FROM customers WHERE id = ?', [id]);
    return true;
  });

  // Bookings
  ipcMain.handle('getBookings', (e, status) => {
    if (status && status !== 'all') {
      return query(`SELECT b.*, c.name as customer_name, c.phone as customer_phone FROM bookings b LEFT JOIN customers c ON b.customer_id = c.id WHERE b.status = ? ORDER BY b.event_date DESC`, [status]);
    }
    return query(`SELECT b.*, c.name as customer_name, c.phone as customer_phone FROM bookings b LEFT JOIN customers c ON b.customer_id = c.id ORDER BY b.event_date DESC`);
  });
  ipcMain.handle('getBookingById', (e, id) => {
    const booking = queryOne(`SELECT b.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address FROM bookings b LEFT JOIN customers c ON b.customer_id = c.id WHERE b.id = ?`, [id]);
    if (booking) booking.items = query(`SELECT bi.*, p.name as product_name FROM booking_items bi LEFT JOIN products p ON bi.product_id = p.id WHERE bi.booking_id = ?`, [id]);
    return booking;
  });
  ipcMain.handle('addBooking', (e, data) => {
    const stmts = [{
      sql: `INSERT INTO bookings (customer_id, event_type, event_date, event_time, items_summary, total_quantity, delivery_time, special_instructions, advance_payment, total_amount, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      params: [data.customer_id, data.event_type, data.event_date, data.event_time, data.items_summary, data.total_quantity, data.delivery_time, data.special_instructions, data.advance_payment, data.total_amount]
    }];
    if (data.items) {
      data.items.forEach(item => {
        stmts.push({
          sql: `INSERT INTO booking_items (booking_id, product_id, quantity_kg, quantity_pieces, quantity_boxes, unit_price, total_price) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          params: ['__LAST_ID__', item.product_id, item.quantity_kg, item.quantity_pieces, item.quantity_boxes, item.unit_price, item.total_price]
        });
      });
    }
    return runTransaction(stmts);
  });
  ipcMain.handle('updateBookingStatus', (e, id, status) => { runSql('UPDATE bookings SET status = ? WHERE id = ?', [status, id]); return true; });
  ipcMain.handle('updateBookingPayment', (e, id, amount) => {
    const b = queryOne('SELECT advance_payment FROM bookings WHERE id = ?', [id]);
    if (b) runSql('UPDATE bookings SET advance_payment = ? WHERE id = ?', [b.advance_payment + amount, id]);
    return true;
  });
  ipcMain.handle('deleteBooking', (e, id) => {
    runTransaction([
      { sql: 'DELETE FROM booking_items WHERE booking_id = ?', params: [id] },
      { sql: 'DELETE FROM bookings WHERE id = ?', params: [id] }
    ]);
    return true;
  });

  // Sales
  ipcMain.handle('getSales', (e, date) => {
    if (date) return query(`SELECT s.*, c.name as customer_name FROM sales s LEFT JOIN customers c ON s.customer_id = c.id WHERE DATE(s.created_at) = ? ORDER BY s.created_at DESC`, [date]);
    return query(`SELECT s.*, c.name as customer_name FROM sales s LEFT JOIN customers c ON s.customer_id = c.id ORDER BY s.created_at DESC`);
  });
  ipcMain.handle('getSaleById', (e, id) => {
    const sale = queryOne(`SELECT s.*, c.name as customer_name, c.phone as customer_phone FROM sales s LEFT JOIN customers c ON s.customer_id = c.id WHERE s.id = ?`, [id]);
    if (sale) sale.items = query(`SELECT si.*, p.name as product_name FROM sale_items si LEFT JOIN products p ON si.product_id = p.id WHERE si.sale_id = ?`, [id]);
    return sale;
  });
  ipcMain.handle('addSale', (e, data) => {
    const stmts = [{
      sql: `INSERT INTO sales (customer_id, booking_id, sale_type, subtotal, discount, total, payment_method, amount_paid, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [data.customer_id || null, data.booking_id || null, data.sale_type, data.subtotal, data.discount, data.total, data.payment_method, data.amount_paid, data.status || 'completed']
    }];
    if (data.items) {
      data.items.forEach(item => {
        stmts.push({
          sql: `INSERT INTO sale_items (sale_id, product_id, weight_kg, pieces, boxes, box_tare_weight, net_weight, unit_price, total_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: ['__LAST_ID__', item.product_id, item.weight_kg, item.pieces, item.boxes, item.box_tare_weight, item.net_weight, item.unit_price, item.total_price]
        });
      });
    }
    return runTransaction(stmts);
  });
  ipcMain.handle('deleteSale', (e, id) => {
    runTransaction([
      { sql: 'DELETE FROM sale_items WHERE sale_id = ?', params: [id] },
      { sql: 'DELETE FROM sales WHERE id = ?', params: [id] }
    ]);
    return true;
  });

  // Production
  ipcMain.handle('getProduction', (e, date) => {
    if (date) return query(`SELECT pr.*, p.name as product_name FROM production pr LEFT JOIN products p ON pr.product_id = p.id WHERE pr.date = ? ORDER BY pr.created_at DESC`, [date]);
    return query(`SELECT pr.*, p.name as product_name FROM production pr LEFT JOIN products p ON pr.product_id = p.id ORDER BY pr.date DESC, pr.created_at DESC`);
  });
  ipcMain.handle('addProduction', (e, data) => {
    return runSql(`INSERT INTO production (product_id, date, quantity_planned, quantity_produced, ingredients_used, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [data.product_id, data.date, data.quantity_planned, data.quantity_produced, data.ingredients_used, data.status, data.notes]);
  });
  ipcMain.handle('updateProduction', (e, data) => {
    runSql(`UPDATE production SET quantity_produced=?, ingredients_used=?, status=?, notes=? WHERE id=?`,
      [data.quantity_produced, data.ingredients_used, data.status, data.notes, data.id]);
    return true;
  });

  // Ingredients
  ipcMain.handle('getIngredients', () => query('SELECT * FROM ingredients ORDER BY name'));
  ipcMain.handle('addIngredient', (e, data) => {
    return runSql('INSERT INTO ingredients (name, unit, current_stock, min_stock, cost_per_unit) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.unit, data.current_stock, data.min_stock, data.cost_per_unit]);
  });
  ipcMain.handle('updateIngredient', (e, data) => {
    runSql('UPDATE ingredients SET name=?, unit=?, current_stock=?, min_stock=?, cost_per_unit=? WHERE id=?',
      [data.name, data.unit, data.current_stock, data.min_stock, data.cost_per_unit, data.id]);
    return true;
  });
  ipcMain.handle('deleteIngredient', (e, id) => { runSql('DELETE FROM ingredients WHERE id = ?', [id]); return true; });

  // Reports
  ipcMain.handle('getDailySalesReport', (e, date) => {
    const sales = queryOne(`SELECT SUM(total) as total_sales, COUNT(*) as total_bills FROM sales WHERE DATE(created_at) = ? AND status = 'completed'`, [date]);
    const items = query(`SELECT si.product_id, p.name, SUM(si.weight_kg) as total_weight, SUM(si.total_price) as total_amount FROM sale_items si JOIN products p ON si.product_id = p.id JOIN sales s ON si.sale_id = s.id WHERE DATE(s.created_at) = ? GROUP BY si.product_id`, [date]);
    return { sales: sales || { total_sales: 0, total_bills: 0 }, items };
  });
  ipcMain.handle('getMonthlySalesReport', (e, year, month) => {
    const y = String(year);
    const m = String(month).padStart(2, '0');
    const sales = queryOne(`SELECT SUM(total) as total_sales, COUNT(*) as total_bills FROM sales WHERE strftime('%Y', created_at) = ? AND strftime('%m', created_at) = ? AND status = 'completed'`, [y, m]);
    const items = query(`SELECT si.product_id, p.name, SUM(si.weight_kg) as total_weight, SUM(si.total_price) as total_amount FROM sale_items si JOIN products p ON si.product_id = p.id JOIN sales s ON si.sale_id = s.id WHERE strftime('%Y', s.created_at) = ? AND strftime('%m', s.created_at) = ? GROUP BY si.product_id`, [y, m]);
    return { sales: sales || { total_sales: 0, total_bills: 0 }, items };
  });
  ipcMain.handle('getBookingReport', () => query(`SELECT b.*, c.name as customer_name FROM bookings b LEFT JOIN customers c ON b.customer_id = c.id ORDER BY b.event_date DESC`));
  ipcMain.handle('getDashboardStats', () => {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = queryOne(`SELECT COALESCE(SUM(total), 0) as total FROM sales WHERE DATE(created_at) = ? AND status = 'completed'`, [today]);
    const todayBills = queryOne(`SELECT COUNT(*) as count FROM sales WHERE DATE(created_at) = ? AND status = 'completed'`, [today]);
    const pendingBookings = queryOne(`SELECT COUNT(*) as count FROM bookings WHERE status = 'pending'`);
    const monthSales = queryOne(`SELECT COALESCE(SUM(total), 0) as total FROM sales WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now') AND status = 'completed'`);
    const lowStock = queryOne(`SELECT COUNT(*) as count FROM ingredients WHERE current_stock <= min_stock`);
    const topItems = query(`SELECT p.name, SUM(si.total_price) as total_amount FROM sale_items si JOIN products p ON si.product_id = p.id JOIN sales s ON si.sale_id = s.id WHERE DATE(s.created_at) = ? GROUP BY si.product_id ORDER BY total_amount DESC LIMIT 5`, [today]);
    return {
      todaySales: todaySales?.total || 0,
      todayBills: todayBills?.count || 0,
      pendingBookings: pendingBookings?.count || 0,
      monthSales: monthSales?.total || 0,
      lowStock: lowStock?.count || 0,
      topItems: topItems || []
    };
  });
}

app.whenReady().then(async () => {
  await initDatabase();
  setupIPC();
  createWindow();
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
