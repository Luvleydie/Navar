const router = require('express').Router();
const Movement = require('../inventory/movement.model');

function validateMovement(req, res, next){
  const { product, quantity } = req.body || {};
  if(!product) return res.status(400).json({ error:'Campo product requerido'});
  const q = Number(quantity);
  if(!q || q <= 0) return res.status(400).json({ error:'quantity debe ser > 0'});
  next();
}

// Picking/dispatch (Outbound)
router.post('/dispatch', validateMovement, async (req, res, next) => {
  try {
    const { product, quantity, reference, location, notes, user } = req.body;
    const doc = await Movement.create({ type: 'OUT', product, quantity, reference, location, notes, user });
    res.status(201).json(doc);
  } catch (e) { next(e); }
});

// List dispatches
router.get('/dispatch', async (req, res, next) => {
  try {
    const items = await Movement.find({ type: 'OUT' }).sort({ date: -1 }).limit(200).populate('product');
    res.json(items);
  } catch (e) { next(e); }
});

module.exports = router;
// Delete dispatch (for undo)
router.delete('/dispatch/:id', async (req, res, next) => {
  try {
    const deleted = await Movement.findOneAndDelete({ _id: req.params.id, type: 'OUT' });
    if (!deleted) return res.sendStatus(404);
    res.sendStatus(204);
  } catch (e) { next(e); }
});
