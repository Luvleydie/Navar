const router = require('express').Router();
const Movement = require('../inventory/movement.model');

// Simple validation middleware
function validateMovement(req, res, next){
  const { product, quantity } = req.body || {};
  if(!product) return res.status(400).json({ error:'Campo product requerido'});
  const q = Number(quantity);
  if(!q || q <= 0) return res.status(400).json({ error:'quantity debe ser > 0'});
  next();
}

// Receive parts (Inbound)
router.post('/receipts', validateMovement, async (req, res, next) => {
  try {
    const { product, quantity, reference, location, notes, user } = req.body;
    const doc = await Movement.create({ type: 'IN', product, quantity, reference, location, notes, user });
    res.status(201).json(doc);
  } catch (e) { next(e); }
});

// List receipts
router.get('/receipts', async (req, res, next) => {
  try {
    const items = await Movement.find({ type: 'IN' }).sort({ date: -1 }).limit(200).populate('product');
    res.json(items);
  } catch (e) { next(e); }
});

module.exports = router;
// Delete receipt (for undo)
router.delete('/receipts/:id', async (req, res, next) => {
  try {
    const deleted = await Movement.findOneAndDelete({ _id: req.params.id, type: 'IN' });
    if (!deleted) return res.sendStatus(404);
    res.sendStatus(204);
  } catch (e) { next(e); }
});
