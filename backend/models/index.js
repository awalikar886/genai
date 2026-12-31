const { Schema, model } = require('mongoose');

const User = model(
  'User',
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true, lowercase: true },
      password: { type: String, required: true },
      role: { type: String, enum: ['user', 'admin'], default: 'user' },
      chatMemory: {
        preferredName: String,
        preferredSize: String,
        favoriteColors: [String],
        favoriteCategories: [String],
        budgetMax: Number,
        notes: [String],
        updatedAt: Date,
      },
    },
    { timestamps: true }
  )
);

const Product = model(
  'Product',
  new Schema(
    {
      name: { type: String, required: true },
      sku: { type: String, trim: true, index: true },
      brand: { type: String, trim: true, default: 'THE HOX' },
      description: String,
      price: { type: Number, required: true, min: 0 },
      category: { type: String, required: true },
      image: String,
      images: [String],
      stock: { type: Number, default: 0 },
      rating: { type: Number, default: 4 },
      tags: [String],
      variants: [
        {
          variantId: String,
          name: String,
          colorHex: String,
          image: String,
        },
      ],
    },
    { timestamps: true }
  )
);

const STATUSES = ['Placed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];

const Order = model(
  'Order',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product' }, name: String, price: Number, qty: Number }],
      total: Number,
      address: String,
      status: { type: String, enum: STATUSES, default: 'Placed' },
    },
    { timestamps: true }
  )
);

const CHAT_CHANNELS = ['user', 'admin'];

const ChatMessageSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    products: [Schema.Types.Mixed],
    orders: [Schema.Types.Mixed],
    comparison: Schema.Types.Mixed,
    pendingAction: Schema.Types.Mixed,
    actionHandled: String,
  },
  { _id: false, timestamps: { createdAt: true, updatedAt: false } }
);

const ChatSessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    messages: { type: [ChatMessageSchema], default: [] },
    memory: { type: Schema.Types.Mixed, default: {} },
    discovery: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

ChatSessionSchema.index({ user: 1, channel: 1 }, { unique: true });

const ChatSession = model('ChatSession', ChatSessionSchema);

module.exports = {
  User,
  Product,
  Order,
  STATUSES,
  ChatSession,
  CHAT_CHANNELS,
};
