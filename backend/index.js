import express from 'express';
import cors from 'cors';
import { connectMongo } from './utils/db.js';
import compression from 'compression';
import dotenv from 'dotenv';
import http from 'http';
import { initSocket } from './socket.js';
import { autoCompleteExpiredAppointments } from './utils/autoCompleteAppointments.js';
import { cleanupExpiredHospitalTimingOverrides } from './utils/hospitalTiming.js';

import authRoutes from './routes/auth.js';
import contentRoutes from './routes/content.js';
import appointmentRoutes from './routes/appointments.js';
import aiRoutes from './routes/ai.js';
import notificationRoutes from './routes/notifications.js';
import chatRoutes from './routes/chat.js';
import prescriptionRoutes from './routes/prescriptions.js';
import adminRoutes from './routes/admin.js';
import contactRoutes from './routes/contact.js';
import callRoutes from './routes/call.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Middleware
app.use(compression());
app.use(
  cors({
    origin: (origin, callback) => callback(null, origin || true),
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static('public'));

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/calls', callRoutes);

// Initialize Socket
initSocket(server);

// Health check route
app.get('/api/health', async (req, res) => {
  try {
    const mongoose = (await import('mongoose')).default;
    const { checkSupabaseConnection } = await import('./utils/supabaseStorage.js');
    const dbReady = mongoose.connection.readyState === 1;
    const supabaseStatus = await checkSupabaseConnection();
    res.status(dbReady && supabaseStatus.connected ? 200 : 503).json({
      status: dbReady && supabaseStatus.connected ? 'healthy' : 'degraded',
      dbConnected: dbReady,
      supabaseConnected: supabaseStatus.connected,
      supabaseBucket: supabaseStatus.bucket,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({ status: 'degraded', dbConnected: false, supabaseConnected: false, message: err.message });
  }
});

// Return JSON errors for upload/API failures and unmatched /api routes
app.use('/api', (err, req, res, next) => {
  if (!err) return next();
  const status = err.status || err.statusCode || (err.name === 'MulterError' ? 400 : 500);
  res.status(status).json({ message: err.message || 'Server error' });
});
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

// Static files for frontend (guarded for backend-only deployments or unbuilt environments)
const frontendPath = path.join(__dirname, '../frontend/dist');
const frontendIndexPath = path.join(frontendPath, 'index.html');

if (fs.existsSync(frontendIndexPath)) {
  app.use(
    express.static(frontendPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(`${path.sep}index.html`) || filePath.endsWith('/index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`) || filePath.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );

  // SPA catch-all route
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(frontendIndexPath);
  });
} else {
  app.get('/', (req, res) => {
    res.json({ status: 'ok', service: 'Carenova API', health: '/api/health' });
  });
  app.get('*', (req, res) => {
    res.status(404).json({
      message: 'Frontend build (frontend/dist/index.html) not found. Run the frontend build or use the deployed frontend URL.',
    });
  });
}

const PORT = process.env.PORT;
if (!PORT) throw new Error("CRITICAL: PORT is not defined in .env");

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("CRITICAL: MONGODB_URI is not defined in .env");

connectMongo(MONGODB_URI, {
  maxPoolSize: 10,
  minPoolSize: 2,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
  .then(() => {
    console.log('Connected to MongoDB');
    void autoCompleteExpiredAppointments();
    void cleanupExpiredHospitalTimingOverrides();
    setInterval(() => {
      void autoCompleteExpiredAppointments();
      void cleanupExpiredHospitalTimingOverrides();
    }, 15 * 1000);
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
  });
