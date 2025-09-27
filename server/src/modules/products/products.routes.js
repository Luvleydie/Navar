const router = require('express').Router();
const Product = require('./product.model');

function validateProduct(req, res, next){
  const { sku, name, articulo, cantidad, precio_u } = req.body || {};
  if(!sku || typeof sku !== 'string') return res.status(400).json({ error:'sku requerido'});
  // permitir name o articulo
  if(!name && !articulo) return res.status(400).json({ error:'Debe incluir name o articulo'});
  if(cantidad !== undefined && Number(cantidad) < 0) return res.status(400).json({ error:'cantidad no puede ser negativa'});
  if(precio_u !== undefined && Number(precio_u) < 0) return res.status(400).json({ error:'precio_u no puede ser negativo'});
  next();
}

// Create product
router.post('/', validateProduct, async (req, res, next) => {
  try {
    const created = await Product.create(req.body);
    res.status(201).json(created);
  } catch (e) { next(e); }
});

// List products (supports optional pagination & sorting)
router.get('/', async (req, res, next) => {
  try {
  const { q, page, limit, sort, dir, location, ubicacion, minFrom, minTo, cantFrom, cantTo, priceFrom, priceTo } = req.query;
  const filter = {};
    if (q) {
      filter.$or = [{ name: new RegExp(q, 'i') }, { sku: new RegExp(q, 'i') }];
    }
    // Permitir filtrar por location o ubicacion (sinónimos)
    const locValue = ubicacion || location;
    if (locValue) {
      filter.$or = filter.$or || [];
      filter.$or.push({ location: new RegExp(locValue, 'i') });
      filter.$or.push({ ubicacion: new RegExp(locValue, 'i') });
    }
    if (minFrom !== undefined || minTo !== undefined) {
      filter.minStock = {};
      if (minFrom !== undefined && !isNaN(Number(minFrom))) filter.minStock.$gte = Number(minFrom);
      if (minTo !== undefined && !isNaN(Number(minTo))) filter.minStock.$lte = Number(minTo);
      // Clean empty
      if (Object.keys(filter.minStock).length === 0) delete filter.minStock;
    }
    if (cantFrom !== undefined || cantTo !== undefined) {
      filter.cantidad = {};
      if (cantFrom !== undefined && !isNaN(Number(cantFrom))) filter.cantidad.$gte = Number(cantFrom);
      if (cantTo !== undefined && !isNaN(Number(cantTo))) filter.cantidad.$lte = Number(cantTo);
      if (Object.keys(filter.cantidad).length === 0) delete filter.cantidad;
    }
    if (priceFrom !== undefined || priceTo !== undefined) {
      filter.precio_u = {};
      if (priceFrom !== undefined && !isNaN(Number(priceFrom))) filter.precio_u.$gte = Number(priceFrom);
      if (priceTo !== undefined && !isNaN(Number(priceTo))) filter.precio_u.$lte = Number(priceTo);
      if (Object.keys(filter.precio_u).length === 0) delete filter.precio_u;
    }

  const usePagination = page !== undefined || limit !== undefined || sort !== undefined || dir !== undefined || location !== undefined || minFrom !== undefined || minTo !== undefined || cantFrom !== undefined || cantTo !== undefined || priceFrom !== undefined || priceTo !== undefined;

    if (!usePagination) {
      // Backwards compatibility: return first 200 sorted by createdAt desc
      const items = await Product.find(filter).sort({ createdAt: -1 }).limit(200);
      return res.json(items);
    }

    const pg = Math.max(parseInt(page || '1', 10), 1);
    const lim = Math.min(200, Math.max(parseInt(limit || '20', 10), 1));

  // Campos permitidos para orden: legacy + nuevos inventario
  const allowedSort = ['createdAt', 'sku', 'name', 'minStock', 'cantidad', 'precio_u', 'costo_stock', 'ubicacion', 'location'];
    const sKey = allowedSort.includes(sort) ? sort : 'createdAt';
    const direction = dir === 'asc' ? 1 : -1;

    const total = await Product.countDocuments(filter);
    const items = await Product
      .find(filter)
      .sort({ [sKey]: direction })
      .skip((pg - 1) * lim)
      .limit(lim);

    res.json({ items, total, page: pg, pages: Math.ceil(total / lim), limit: lim, sort: sKey, dir: direction === 1 ? 'asc' : 'desc' });
  } catch (e) { next(e); }
});

// Analytics for dashboard
router.get('/analytics/summary', async (req, res, next) => {
  try {
    const total = await Product.countDocuments();
    // total stock quantity & total inventory value
    const agg = await Product.aggregate([
      { $group: { _id: null, qty: { $sum: { $ifNull: ['$cantidad', 0] } }, value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } } } }
    ]);
    const { qty = 0, value = 0 } = agg[0] || {};
    // low stock count (cantidad < minStock)
    const low = await Product.countDocuments({ $expr: { $and: [ { $gt: ['$minStock', 0] }, { $lt: [ { $ifNull: ['$cantidad', 0] }, '$minStock' ] } ] } });
    // group by ubicacion (top 8 by value)
    const byLocation = await Product.aggregate([
      { $group: { _id: '$ubicacion', value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } }, qty: { $sum: { $ifNull: ['$cantidad',0] } } } },
      { $sort: { value: -1 } },
      { $limit: 8 }
    ]);
    // top 10 products by costo_stock
    const topCost = await Product.find().sort({ costo_stock: -1 }).limit(10).select('sku name articulo cantidad precio_u costo_stock ubicacion');
    // distribution of price ranges (buckets)
    const priceBuckets = await Product.aggregate([
      { $bucket: { 
          groupBy: { $ifNull: ['$precio_u',0] }, 
          boundaries: [0,50,200,500,1000,2000,5000,10000], 
          default: '>=10000', 
          output: { 
            count: { $sum: 1 }, 
            value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } },
            qty: { $sum: { $ifNull: ['$cantidad',0] } }
          } 
        } 
      }
    ]);
    // quantity buckets (cantidad)
    const qtyBuckets = await Product.aggregate([
      { $bucket: {
          groupBy: { $ifNull: ['$cantidad',0] },
          boundaries: [0,10,50,100,250,500,1000,5000],
          default: '>=5000',
          output: {
            count: { $sum: 1 },
            qty: { $sum: { $ifNull: ['$cantidad',0] } },
            value: { $sum: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } }
          }
        }
      }
    ]);
    // minStock status distribution
    const minStockStatus = await Product.aggregate([
      { $project: { cantidad: { $ifNull: ['$cantidad',0] }, minStock: { $ifNull: ['$minStock',0] } } },
      { $project: { status: { 
        $switch: { branches: [
          { case: { $lte: ['$minStock', 0] }, then: 'sin_min' },
          { case: { $lt: ['$cantidad', '$minStock'] }, then: 'bajo' },
          { case: { $and: [ { $gte: ['$cantidad', '$minStock'] }, { $lt: ['$cantidad', { $add: ['$minStock', 5] }] } ] }, then: 'cerca' }
        ], default: 'ok' }
      } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    // share of value for top 5 vs rest
    const topValueShareAgg = await Product.aggregate([
      { $project: { value: { $multiply: [ { $ifNull: ['$cantidad',0] }, { $ifNull: ['$precio_u',0] } ] } } },
      { $sort: { value: -1 } },
      { $limit: 5 },
      { $group: { _id: null, topValue: { $sum: '$value' } } }
    ]);
    const topValue = topValueShareAgg[0]?.topValue || 0;
    const topValueShare = value > 0 ? (topValue / value) : 0;
    // scatter points (cantidad vs precio) limited
    const scatter = await Product.find({}, { cantidad:1, precio_u:1, name:1 }).sort({ cantidad:-1 }).limit(120);
    res.json({ total, qty, value, low, byLocation, topCost, priceBuckets, qtyBuckets, minStockStatus, topValueShare, scatter });
  } catch (e) { next(e); }
});

// Get by id
router.get('/:id', async (req, res, next) => {
  try {
    const item = await Product.findById(req.params.id);
    if (!item) return res.sendStatus(404);
    res.json(item);
  } catch (e) { next(e); }
});

// Update
router.put('/:id', async (req, res, next) => {
  try {
    const updated = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.sendStatus(404);
    res.json(updated);
  } catch (e) { next(e); }
});

// Delete
router.delete('/:id', async (req, res, next) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.sendStatus(204);
  } catch (e) { next(e); }
});

module.exports = router;
