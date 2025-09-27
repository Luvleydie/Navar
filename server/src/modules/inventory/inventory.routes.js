const router = require('express').Router();
const Movement = require('./movement.model');
const Product = require('../products/product.model');

// Current stock by product
router.get('/stock', async (req, res, next) => {
  try {
    const pipeline = [
      { $group: { _id: '$product', inQty: { $sum: { $cond: [{ $eq: ['$type', 'IN'] }, '$quantity', 0] } }, outQty: { $sum: { $cond: [{ $eq: ['$type', 'OUT'] }, '$quantity', 0] } } } },
      { $project: { product: '$_id', _id: 0, stock: { $subtract: ['$inQty', '$outQty'] } } },
      { $lookup: { from: Product.collection.name, localField: 'product', foreignField: '_id', as: 'product' } },
      { $unwind: '$product' }
    ];
    const rows = await Movement.aggregate(pipeline);
    res.json(rows);
  } catch (e) { next(e); }
});

// Quick KPI for dashboard
router.get('/kpi', async (req, res, next) => {
  try {
    const [inCount, outCount, productCount] = await Promise.all([
      Movement.countDocuments({ type: 'IN' }),
      Movement.countDocuments({ type: 'OUT' }),
      Product.countDocuments()
    ]);
    res.json({ inbound: inCount, outbound: outCount, products: productCount });
  } catch (e) { next(e); }
});

// Simple inventory adjustment
router.post('/adjust', async (req, res, next) => {
  try {
    const { product, quantity, reference, notes, user } = req.body;
    const doc = await Movement.create({ type: 'ADJUST', product, quantity, reference, notes, user });
    res.status(201).json(doc);
  } catch (e) { next(e); }
});

module.exports = router;
// Delete an inventory adjustment (for undo)
router.delete('/adjust/:id', async (req, res, next) => {
  try {
    const deleted = await Movement.findOneAndDelete({ _id: req.params.id, type: 'ADJUST' });
    if (!deleted) return res.sendStatus(404);
    res.sendStatus(204);
  } catch (e) { next(e); }
});

// Trends: daily totals for IN/OUT over a period
router.get('/trends', async (req, res, next) => {
  try {
    const days = Math.max(1, Math.min(90, parseInt(req.query.days || '14', 10)));
    const since = new Date();
    since.setHours(0,0,0,0);
    since.setDate(since.getDate() - (days - 1));

    const agg = await Movement.aggregate([
      { $match: { date: { $gte: since } } },
      { $group: {
        _id: { d: { $dateToString: { format: '%Y-%m-%d', date: '$date' } } },
        in: { $sum: { $cond: [ { $eq: ['$type','IN'] }, '$quantity', 0 ] } },
        out: { $sum: { $cond: [ { $eq: ['$type','OUT'] }, '$quantity', 0 ] } },
      } },
      { $project: { _id: 0, day: '$_id.d', in: 1, out: 1 } },
      { $sort: { day: 1 } }
    ]);

    const labels = [];
    const map = Object.fromEntries(agg.map(r => [r.day, r]));
    const cursor = new Date(since);
    for (let i = 0; i < days; i++) {
      const k = cursor.toISOString().slice(0,10);
      labels.push(k);
      cursor.setDate(cursor.getDate() + 1);
    }
    const inSeries = labels.map(k => (map[k]?.in) || 0);
    const outSeries = labels.map(k => (map[k]?.out) || 0);

    res.json({ days: labels, in: inSeries, out: outSeries });
  } catch (e) { next(e); }
});
