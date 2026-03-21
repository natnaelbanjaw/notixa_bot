import express from "express";
import dotenv from "dotenv";
import { loadCache } from "./cache.js";
import { startMTProto } from "./mtproto.js";
import "./bot.js";

dotenv.config();

const app = express();
// Always bind to the Render-provided PORT; default to 3000 locally.
// Explicit host avoids dual‑stack surprises in containers.
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

// Error handlers
process.on("uncaughtException", (err) => {
  console.error("🚨 Uncaught Exception:", err);
});

process.on("unhandledRejection", (err) => {
  console.error("🚨 Unhandled Rejection:", err);
});

// Middleware
app.use(express.json());

app.get("/", (req, res) => {
  res.send("✅ Notixa is running");
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    time: new Date().toISOString(),
  });
});

// 🚀 START SERVER FIRST
app.listen(PORT, HOST, () => {
  console.log(`🚀 Server running on http://${HOST}:${PORT}`);

  // THEN start background services
  startApp();
});

async function startApp() {
  try {
    console.log("🔄 Loading cache...");
    await loadCache();
    console.log("✅ Cache loaded");

    console.log("🔄 Starting MTProto...");
    await startMTProto();

    console.log("🎉 Notixa fully started");
  } catch (err) {
    console.error("❌ Startup error:", err);
  }
}
