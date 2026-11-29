require('dotenv').config();
const express = require('express'), cors = require('cors'), mongoose = require('mongoose');
const app = express();
app.use(cors()); app.use(express.json());
app.get('/api/health', (_, res) => res.json({ ok: true, ai: !!process.env.ANTHROPIC_API_KEY }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/chat', require('./routes/chat'));
app.use((err, req, res, next) => res.status(err.status || 500).json({ message: err.message || 'Server error' }));

async function connect() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecom_ai';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    console.log('Connected to MongoDB');
  } catch (e) {
    console.log('MongoDB not reachable. Starting a temporary in-memory database (first run downloads it, please wait)...');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mem = await MongoMemoryServer.create();
      await mongoose.connect(mem.getUri('ecom_ai'));
      console.log('Using in-memory database: data resets when the server stops. Install MongoDB or set MONGO_URI to keep data.');
    } catch (e2) { console.error('Could not start any database:', e2.message); process.exit(1); }
  }
  const n = await require('./seed').seedData();
  if (n) console.log('Sample data ready. Admin login: admin@shop.com / admin123');
}
const PORT = process.env.PORT || 5000;
connect().then(() => app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  console.log(process.env.ANTHROPIC_API_KEY ? 'Chatbot mode: GenAI (LLM)' : 'Chatbot mode: built-in fallback (add ANTHROPIC_API_KEY to backend/.env for GenAI)');
}));
