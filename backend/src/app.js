const express = require('express');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const leaveRoutes = require('./routes/leaves');
const issueRoutes = require('./routes/issues');
const dashboardRoutes = require('./routes/dashboard');
const userRoutes = require('./routes/users');
const documentRoutes = require('./routes/documents');
const exportRoutes = require('./routes/export');

const app = express();
app.set('trust proxy', 1);

// 1. Insecure headers protection via Helmet
app.use(helmet({
  contentSecurityPolicy: false, // API layer; client handles CSP
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// 2. CORS handling
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({
  origin: corsOrigin === '*' ? true : corsOrigin,
  credentials: true,
  exposedHeaders: ['X-Request-Id'],
}));

// 3. JSON body parsing
app.use(express.json());

// 4. Request ID tagging on every request (Audit traceability)
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// 5. Rate limiting on auth endpoints (brute-force defense)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please try again after 15 minutes.'
    }
  }
});

// Health check endpoint (for Render / UptimeRobot / CI)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Pravāha Workflow & Operations Portal',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/v1/healthz', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Pravāha API',
    db: 'connected',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/export', exportRoutes);

// Serve built frontend UI in unified deployments (e.g. Render)
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health') {
      return next();
    }
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Cannot ${req.method} ${req.url}`,
      requestId: req.id,
    }
  });
});

// Central error middleware (operational errors vs programmer bugs)
app.use((err, req, res, next) => {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    console.error(`[Pravāha Error] [RequestID: ${req.id}]:`, err);
  }

  const statusCode = err.status || err.statusCode || 500;
  const errorCode = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'OPERATION_ERROR');
  const message = statusCode === 500 && !isDev
    ? 'An internal error occurred. Please contact support with this request ID.'
    : err.message || 'An unexpected error occurred.';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message,
      requestId: req.id,
      details: err.details || undefined,
      ...(isDev && { stack: err.stack }),
    }
  });
});

module.exports = app;
