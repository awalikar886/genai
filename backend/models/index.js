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

const MEDIA_STATUSES = [
  'uploading',
  'queued',
  'processing',
  'preview_ready',
  'approved',
  'ready',
  'failed',
  'archived',
];

const PUBLICATION_STATUSES = ['draft', 'needs_review', 'approved', 'published', 'failed', 'archived'];
const MEDIA_TYPES = ['360_spin', 'gallery', 'video', '3d_model'];
const SOURCE_TYPES = ['manual_images', 'manual_zip', 'manual_video', 'ai_single', 'ai_multiview', 'model_3d'];

const FrameSchema = new Schema(
  {
    index: { type: Number, required: true },
    objectKey: String,
    originalKey: String,
    avifKey: String,
    mediumKey: String,
    thumbKey: String,
    originalUrl: String,
    url: { type: String, required: true },
    avifUrl: String,
    mediumUrl: String,
    thumbUrl: String,
    width: Number,
    height: Number,
    hash: String,
    duplicateOf: { type: Number, default: null },
  },
  { _id: false }
);

const ProductMediaSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: String, default: 'default', index: true },
    variantName: { type: String, default: 'Default' },
    version: { type: Number, default: 1 },
    mediaType: { type: String, enum: MEDIA_TYPES, default: '360_spin' },
    sourceType: { type: String, enum: SOURCE_TYPES, required: true },
    status: { type: String, enum: MEDIA_STATUSES, default: 'uploading', index: true },
    processingStatus: {
      type: String,
      enum: ['uploading', 'queued', 'processing', 'completed', 'failed'],
      default: 'queued',
    },
    publicationStatus: { type: String, enum: PUBLICATION_STATUSES, default: 'draft', index: true },
    publishedAt: Date,
    errorDetails: String,
    frameCount: { type: Number, default: 0 },
    frames: [FrameSchema],
    thumbnail: String,
    thumbnailKey: String,
    videoUrl: String,
    videoObjectKey: String,
    originalMedia: [
      {
        objectKey: String,
        url: String,
        filename: String,
        mimeType: String,
        size: Number,
        viewAngle: String,
      },
    ],
    modelAsset: {
      objectKey: String,
      url: String,
      format: String,
      filename: String,
      validated: Boolean,
      boundingBox: Schema.Types.Mixed,
    },
    config: {
      desiredFrames: { type: Number, default: 36 },
      rotationDirection: { type: String, enum: ['cw', 'ccw'], default: 'cw' },
      startFrame: { type: Number, default: 0 },
      background: { type: String, default: 'transparent' },
      quality: { type: Number, default: 86 },
      width: { type: Number, default: 1200 },
      height: { type: Number, default: 1200 },
      startSec: { type: Number, default: 0 },
      endSec: { type: Number, default: 0 },
      coverageDegrees: { type: Number, default: 360 },
      renderPreset: { type: String, default: 'auto' },
    },
    generationProvider: { type: String, default: 'none' },
    generationJobId: String,
    generationMetadata: { type: Schema.Types.Mixed, default: {} },
    history: [
      {
        action: String,
        by: { type: Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
        note: String,
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ProductMediaSchema.index({ productId: 1, variantId: 1, status: 1 });
ProductMediaSchema.index({ productId: 1, variantId: 1, version: -1 });
ProductMediaSchema.index({ status: 1, publicationStatus: 1, createdAt: -1 });

const ProductMedia = model('ProductMedia', ProductMediaSchema);

const JOB_TYPES = [
  'manual_images',
  'zip_processing',
  'video_extraction',
  'ai_generation',
  'model_rendering',
  'image_optimization',
  'media_publishing',
];

const JOB_STATUSES = ['queued', 'processing', 'completed', 'failed', 'cancelled'];

const MediaJobSchema = new Schema(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    mediaId: { type: Schema.Types.ObjectId, ref: 'ProductMedia' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    jobType: { type: String, enum: JOB_TYPES, required: true },
    status: { type: String, enum: JOB_STATUSES, default: 'queued', index: true },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    dedupeKey: { type: String, index: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    startedAt: Date,
    completedAt: Date,
    error: String,
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const MediaJob = model('MediaJob', MediaJobSchema);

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
  ProductMedia,
  MediaJob,
  ChatSession,
  CHAT_CHANNELS,
  MEDIA_STATUSES,
  PUBLICATION_STATUSES,
  MEDIA_TYPES,
  SOURCE_TYPES,
  JOB_TYPES,
  JOB_STATUSES,
};
