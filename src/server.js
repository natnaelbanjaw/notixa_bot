import express from "express";
import dotenv from "dotenv";
import { loadCache } from "./cache.js";
import { startMTProto } from "./mtproto.js";
import "./bot.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Set up global error handlers
process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
});

// Configure express app
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Add health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Add basic CORS headers
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.header('Access-Control-Allow-Methods', 'PUT, POST, PATCH, DELETE, GET');
    return res.status(200).json({});
  }
  next();
});

(async () => {
  try {
    console.log("🔄 Starting Notixa...");

    // Load cache first
    await loadCache();

    // Start MTProto listener
    await startMTProto();

    app.listen(PORT, () => {
      console.log(`🚀 Notixa server running on port ${PORT}`);
      console.log(`🏥 Health check available at: http://localhost:${PORT}/health`);
    });
  } catch (err) {
    console.error("❌ Failed to start Notixa:", err);
    process.exit(1);
  }
})();
