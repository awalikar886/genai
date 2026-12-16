const { app, connect } = require('../backend/server');

module.exports = async (req, res) => {
  const url = String(req.url || '');
  if (!url.startsWith('/api/health')) {
    try {
      await connect();
    } catch (err) {
      return res.status(err.status || 503).json({
        message: err.message || 'Database connection unavailable',
      });
    }
  }
  return app(req, res);
};
