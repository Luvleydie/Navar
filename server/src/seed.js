require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./modules/products/product.model');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/navar_almacen';

async function run() {
  await mongoose.connect(MONGO_URI, { dbName: 'navar_almacen' });
  const sample = [
    { sku: 'FILT-001', name: 'Filtro de aceite', minStock: 10, location: 'A-01-01' },
    { sku: 'BAL-215', name: 'Baleros rueda delantera', minStock: 5, location: 'B-02-03' },
    { sku: 'CORR-090', name: 'Correa alternador', minStock: 8, location: 'C-03-02' },
  ];
  for (const p of sample) {
    await Product.updateOne({ sku: p.sku }, { $set: p }, { upsert: true });
  }
  console.log('Seed completed.');
  await mongoose.disconnect();
}

run().catch((e)=>{ console.error(e); process.exit(1); });
