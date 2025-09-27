const { Schema, model } = require('mongoose');

const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin','user'], default: 'user' },
  avatar: String,
  // Password reset support
  resetTokenHash: String,
  resetExpires: Date,
}, { timestamps: true });

module.exports = model('User', UserSchema);
