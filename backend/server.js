require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { UPLOADS_ROOT } = require('./services/storage');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Static secure serving for uploaded/processed 360° media frames
app.use(
  '/uploads',
  express.static(UPLOADS_ROOT, {
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: res => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.get('/api/health', (_, res) =>
  res.json({
    ok: true,
    ai: !!process.env.ANTHROPIC_API_KEY,
    db: mongoose.connection.readyState === 1,
  })
);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/product-media', require('./routes/productMedia'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/chat', require('./routes/chat'));

// Serve built React/Vite frontend at /genai/ when frontend/dist exists (for full-stack hosting)
const FRONTEND_DIST = path.resolve(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(path.join(FRONTEND_DIST, 'index.html'))) {
  app.use('/genai', express.static(FRONTEND_DIST, { maxAge: '1d' }));
  app.get('/', (_, res) => res.redirect(302, '/genai/'));
  app.get('/genai/*', (req, res, next) => {
    if (req.path.startsWith('/genai/api/') || req.path.startsWith('/genai/uploads/')) return next();
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'Uploaded file exceeds maximum 120MB limit' });
  }
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

let connectPromise = null;
let seededDone = false;

async function connect() {
  if (mongoose.connection.readyState === 1) return;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    const explicitUri = process.env.MONGO_URI || process.env.MONGO_URL;
    const uri =
      explicitUri ||
      (!process.env.VERCEL && process.env.NODE_ENV !== 'production' ? 'mongodb://127.0.0.1:27017/ecom_ai' : '');

    if (!uri && process.env.VERCEL) {
      connectPromise = null;
      throw Object.assign(
        new Error('Database not configured. Add MONGO_URI in Vercel Environment Variables.'),
        { status: 503 }
      );
    }

    let connected = false;
    if (uri) {
      try {
        await mongoose.connect(uri, {
          dbName: process.env.MONGO_DB || 'ecom_ai',
          serverSelectionTimeoutMS: 5000,
        });
        console.log('Connected to MongoDB');
        connected = true;
      } catch (e) {
        if (process.env.VERCEL) {
          connectPromise = null;
          throw Object.assign(new Error('Database connection failed: ' + e.message), { status: 503 });
        }
        console.log('MongoDB not reachable:', e.message);
      }
    }

    if (!connected) {
      console.log(
        'Starting temporary in-memory MongoDB database (first run downloads binary, please wait)...'
      );
      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        const mem = await MongoMemoryServer.create();
        await mongoose.connect(mem.getUri('ecom_ai'));
        console.log(
          'Using in-memory database: data resets when the server stops. Set MONGO_URI to persist data.'
        );
      } catch (e2) {
        connectPromise = null;
        console.error('Could not start any database:', e2.message);
        process.exit(1);
      }
    }

    if (!seededDone) {
      const n = await require('./seed').seedData();
      seededDone = true;
      if (n) console.log('Sample data ready. Admin login: admin@shop.com / admin123');
    }
  })();

  return connectPromise;
}

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  connect().then(() =>
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`API running on http://localhost:${PORT}`);
      console.log(
        process.env.ANTHROPIC_API_KEY
          ? 'Chatbot mode: GenAI (LLM)'
          : 'Chatbot mode: built-in fallback (add ANTHROPIC_API_KEY to backend/.env for GenAI)'
      );
    })
  );
}

module.exports = { app, connect };
