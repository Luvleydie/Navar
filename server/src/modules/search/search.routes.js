const router = require('express').Router();
const Product = require('../products/product.model');
const Movement = require('../inventory/movement.model');

// Global search across products and movements
router.get('/', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ products: [], movements: [] });
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    // Products: match by several fields
    const products = await Product.find({
      $or: [
        { name: rx },
        { sku: rx },
        { location: rx },
        { articulo: rx },
        { ubicacion: rx },
        { barcode: rx },
      ],
    })
      .select('sku name articulo location ubicacion barcode cantidad precio_u costo_stock')
      .limit(8)
      .lean();

    // Movements: search by reference or product fields
    const movements = await Movement.aggregate([
      { $sort: { date: -1 } },
      { $limit: 500 }, // cap early then filter to avoid heavy lookups
      { $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'product' } },
      { $unwind: '$product' },
      {
        $match: {
          $or: [
            { reference: { $regex: rx } },
            { 'product.sku': { $regex: rx } },
            { 'product.name': { $regex: rx } },
            { 'product.articulo': { $regex: rx } },
            { location: { $regex: rx } },
          ],
        },
      },
      {
        $project: {
          type: 1,
          quantity: 1,
          reference: 1,
          date: 1,
          location: 1,
          product: { sku: '$product.sku', name: '$product.name', articulo: '$product.articulo' },
        },
      },
      { $limit: 8 },
    ]);

    res.json({ products, movements });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
