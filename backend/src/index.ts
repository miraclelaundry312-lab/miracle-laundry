import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import compression from 'compression';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { seedDatabase } from './seed';
import Setting from './models/Setting';

// Routes imports
import authRoutes from './routes/authRoutes';
import customerRoutes from './routes/customerRoutes';
import serviceRoutes from './routes/serviceRoutes';
import itemRoutes from './routes/itemRoutes';
import orderRoutes from './routes/orderRoutes';
import paymentRoutes from './routes/paymentRoutes';
import reportRoutes from './routes/reportRoutes';
import settingRoutes from './routes/settingRoutes';
import expenseRoutes from './routes/expenseRoutes';
import categoryRoutes from './routes/categoryRoutes';
import backupRoutes from './routes/backupRoutes';
import staffRoutes from './routes/staffRoutes';
import machineRoutes from './routes/machineRoutes';
import branchRoutes from './routes/branchRoutes';
import masterAdminRoutes from './routes/masterAdminRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(compression());
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control', 'Pragma', 'X-Requested-With', 'Accept'],
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Base API health check with process.uptime() stats
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    dbConnected: mongoose.connection.readyState === 1,
    uptimeSeconds: Math.floor(process.uptime()),
    uptimeFormatted: `${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m ${Math.floor(process.uptime() % 60)}s`,
    message: 'Miracle Laundry API Server is running smoothly',
    timestamp: new Date().toISOString(),
  });
});

// Dynamic PWA Manifest per Branch so each branch installs with its own app name
app.get('/manifest.json', async (req: Request, res: Response) => {
  try {
    let shopName = process.env.BRANCH_NAME || '';
    if (!shopName && mongoose.connection.readyState === 1) {
      const setting = await Setting.findOne().select('shopName').lean();
      shopName = setting?.shopName || '';
    }
    const appName = shopName || 'Miracle Laundry';
    const shortName = appName.length > 15 ? (process.env.BRANCH_CODE || appName.slice(0, 15)) : appName;

    res.setHeader('Content-Type', 'application/manifest+json');
    res.setHeader('Cache-Control', 'no-cache');
    return res.json({
      id: '/login',
      short_name: shortName,
      name: appName,
      description: `${appName} POS & Management System`,
      icons: [
        { src: '/pwa-192.png', type: 'image/png', sizes: '192x192', purpose: 'any' },
        { src: '/pwa-512.png', type: 'image/png', sizes: '512x512', purpose: 'any' },
        { src: '/logo.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
      ],
      start_url: '/login',
      background_color: '#0f172a',
      theme_color: '#7c3aed',
      display: 'standalone',
      orientation: 'any',
      scope: '/',
    });
  } catch {
    return res.status(200).json({
      id: '/login',
      short_name: 'Miracle Laundry',
      name: 'Miracle Laundry',
      start_url: '/login',
      display: 'standalone',
      scope: '/',
    });
  }
});

// Database Connection Guard Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database Connection Error: Server cannot reach MongoDB Atlas. Please ensure 0.0.0.0/0 is added under MongoDB Atlas Network Access and MONGODB_URI is correct.',
    });
  }
  next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/garment-categories', categoryRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/machines', machineRoutes);
app.use('/api/branch', branchRoutes);
app.use('/api/master-admin', masterAdminRoutes);

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('[SERVER ERROR]', err.stack || err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// Static Frontend Serving & 404 Fallback
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
const altFrontendDistPath = path.resolve(__dirname, '../frontend/dist');
const resolvedDistPath = fs.existsSync(frontendDistPath)
  ? frontendDistPath
  : fs.existsSync(altFrontendDistPath)
  ? altFrontendDistPath
  : null;

if (resolvedDistPath) {
  console.log(`[STATIC] Serving production frontend build from: ${resolvedDistPath}`);
  app.use(express.static(resolvedDistPath));

  app.get('*', (req: Request, res: Response) => {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(404).json({
        success: false,
        message: `API Route ${req.originalUrl} not found`,
      });
    }
    res.sendFile(path.join(resolvedDistPath, 'index.html'));
  });
} else {
  // 404 Handler for API-only deployment
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: `API Route ${req.originalUrl} not found`,
    });
  });
}

// Uptime Keep-Alive Worker (Prevents Render Free Tier from going to sleep)
const startUptimeKeepAlive = () => {
  const targetUrl = process.env.RENDER_EXTERNAL_URL || process.env.BACKEND_URL;
  if (!targetUrl) return;

  const healthUrl = `${targetUrl.replace(/\/$/, '')}/api/health`;
  console.log(`[UPTIME] Initializing Uptime Keep-Alive worker targeting: ${healthUrl}`);

  // Self-ping every 10 minutes (600,000 ms)
  setInterval(async () => {
    try {
      const res = await fetch(healthUrl);
      console.log(`[UPTIME PING] Keep-alive ping status: ${res.status} (Server Uptime: ${Math.floor(process.uptime())}s)`);
    } catch (err: any) {
      console.warn(`[UPTIME PING WARNING] Keep-alive ping failed: ${err.message}`);
    }
  }, 10 * 60 * 1000);
};

// Start Server & Initialize Database
const startServer = async () => {
  try {
    const isDBConnected = await connectDB();
    if (isDBConnected) {
      await seedDatabase();
    }
    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(` 🧺 MIRACLE LAUNDRY SHOP BACKEND IS RUNNING!`);
      console.log(` 🚀 Listening on: http://localhost:${PORT}`);
      console.log(` 📡 Health Check: http://localhost:${PORT}/api/health`);
      console.log(`====================================================`);
      startUptimeKeepAlive();
    });
  } catch (error) {
    console.error('Failed to start server:', error);
  }
};

startServer();
