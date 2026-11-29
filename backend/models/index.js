const { Schema, model } = require('mongoose');
const User = model('User', new Schema({
  name: { type: String, required: true }, email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true }, role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true }));
const Product = model('Product', new Schema({
  name: { type: String, required: true }, description: String, price: { type: Number, required: true, min: 0 },
  category: { type: String, required: true }, image: String, stock: { type: Number, default: 0 },
  rating: { type: Number, default: 4 }, tags: [String]
}, { timestamps: true }));
const STATUSES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
const Order = model('Order', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product' }, name: String, price: Number, qty: Number }],
  total: Number, address: String, status: { type: String, enum: STATUSES, default: 'Placed' }
}, { timestamps: true }));
module.exports = { User, Product, Order, STATUSES };
