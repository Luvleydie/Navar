// Script para importar inventario_almacen.json al esquema extendido de Product
// Uso: node src/scripts/import_inventory.js [ruta_json]
// Crea/actualiza productos basados en 'articulo' + 'ubicacion'. Genera SKU si no existe.

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const Product = require('../modules/products/product.model');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/navar_almacen';

function genSku(index){
  return 'SKU-' + String(index).padStart(5,'0');
}

async function run(){
  const jsonPath = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(process.cwd(), 'inventario_almacen.json');
  if(!fs.existsSync(jsonPath)){
    console.error('[ERROR] No se encuentra el archivo JSON en', jsonPath);
    process.exit(1);
  }
  console.log('[INFO] Leyendo', jsonPath);
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if(!Array.isArray(data)){
    console.error('[ERROR] El JSON debe ser un array');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI, { dbName: 'navar_almacen' });
  console.log('[OK] Conectado a Mongo');

  let created = 0, updated = 0, idx = 1;
  for (const row of data){
    const articulo = String(row.articulo || '').trim();
    if(!articulo){ continue; }
    const ubicacion = row.ubicacion ? String(row.ubicacion).trim() : '';

    // Intentamos encontrar un producto existente por name/articulo y ubicacion si está definida
    const query = ubicacion ? { $or: [{ name: articulo }, { articulo }], $or2: [{ location: ubicacion }, { ubicacion }] } : { $or: [{ name: articulo }, { articulo }] };
    // Mongoose no soporta $or2; simplificamos lógica:
    let existing = null;
    if(ubicacion){
      existing = await Product.findOne({ $and: [ { $or:[{ name: articulo }, { articulo }] }, { $or:[{ location: ubicacion }, { ubicacion }] } ] });
    } else {
      existing = await Product.findOne({ $or:[{ name: articulo }, { articulo }] });
    }

    const base = {
      articulo,
      name: articulo,
      ubicacion,
      location: ubicacion,
      cantidad: Number(row.cantidad)||0,
      precio_u: Number(row.precio_u)||0,
      costo_stock: Number(row.costo_stock)|| ( (Number(row.cantidad)||0) * (Number(row.precio_u)||0) ),
    };

    if(existing){
      // Update campos numéricos y ubicacion
      existing.set(base);
      await existing.save();
      updated++;
    } else {
      const sku = genSku(idx++);
      await Product.create({ sku, ...base, minStock: 0 });
      created++;
    }
  }

  console.log(`[RESUMEN] Productos creados: ${created} | actualizados: ${updated}`);
  await mongoose.disconnect();
  console.log('[OK] Desconectado');
}

run().catch(e=>{ console.error(e); process.exit(1); });
