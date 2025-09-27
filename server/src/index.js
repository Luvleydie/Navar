require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
// Static files for uploaded avatars
// Unificación: el módulo de subida (modules/profile/profile.routes.js) guarda en server/uploads
// Desde src/index.js ( __dirname = server/src ) la ruta relativa correcta es ../uploads
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));
console.log('[uploads] Serving avatars from:', uploadsDir);

// Static build (frontend) if present (server/dist)
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  console.log('Serving static frontend from', distPath);
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'navar-warehouse-api', time: new Date().toISOString() });
});

// Routes
const auth = require('./modules/auth/auth.middleware');
app.use('/api/auth', require('./modules/auth/auth.routes'));
app.use('/api/products', auth, require('./modules/products/products.routes'));
app.use('/api/inbound', auth, require('./modules/inbound/inbound.routes'));
app.use('/api/outbound', auth, require('./modules/outbound/outbound.routes'));
app.use('/api/inventory', auth, require('./modules/inventory/inventory.routes'));
app.use('/api/profile', auth, require('./modules/profile/profile.routes'));
app.use('/api/search', auth, require('./modules/search/search.routes'));

// SPA fallback (only if dist exists and route not starting with /api or /uploads)
app.get(/^(?!\/api|\/uploads).*/, (req, res, next) => {
  if (!fs.existsSync(distPath)) return next();
  res.sendFile(path.join(distPath, 'index.html'));
});

// DB connection and server start
const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/navar_almacen';

async function start() {
  try {
    await mongoose.connect(MONGO_URI, { dbName: 'navar_almacen' });
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();

// Global error handler (JSON)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
});
