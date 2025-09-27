const { Schema, model, Types } = require('mongoose');

const MovementSchema = new Schema(
  {
    type: { type: String, enum: ['IN', 'OUT', 'ADJUST'], required: true },
    product: { type: Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true },
    reference: String, // PO, work order, voucher, etc.
    location: String,
    notes: String,
    user: String,
    metadata: { type: Schema.Types.Mixed },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = model('Movement', MovementSchema);
