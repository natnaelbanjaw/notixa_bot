// src/firebase.js
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

let db = null;

/**
 * Safely initialize Firebase only once
 */
function initFirebase(serviceAccount) {
  if (getApps().length > 0) {
    db = getFirestore();
    return;
  }

  initializeApp({
    credential: cert(serviceAccount),
  });

  db = getFirestore();
  console.log("✅ Firebase connected successfully");
}

/**
 * 1️⃣ Option A: Full JSON stored in one ENV variable
 */
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    const serviceAccount = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    );

    // Fix private key formatting if needed
    if (serviceAccount.private_key) {
      serviceAccount.private_key =
        serviceAccount.private_key.replace(/\\n/g, "\n");
    }

    initFirebase(serviceAccount);
  } catch (error) {
    console.error("❌ Invalid FIREBASE_SERVICE_ACCOUNT_JSON:", error.message);
  }
}

/**
 * 2️⃣ Option B: Individual environment variables
 */
else if (
  process.env.FIREBASE_PROJECT_ID &&
  process.env.FIREBASE_PRIVATE_KEY &&
  process.env.FIREBASE_CLIENT_EMAIL
) {
  try {
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    };

    initFirebase(serviceAccount);
  } catch (error) {
    console.error("❌ Invalid Firebase ENV variables:", error.message);
  }
}

/**
 * 3️⃣ Option C: Local serviceAccountKey.json (development only)
 */
else {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const serviceAccountPath = path.resolve(
      currentDir,
      "../serviceAccountKey.json"
    );

    if (fs.existsSync(serviceAccountPath)) {
      const raw = fs.readFileSync(serviceAccountPath, "utf8");
      const serviceAccount = JSON.parse(raw);
      initFirebase(serviceAccount);
      console.log("ℹ️ Firebase loaded from local serviceAccountKey.json");
    } else {
      console.log("ℹ️ Firebase not configured.");
    }
  } catch (error) {
    console.error("❌ Failed to load local Firebase config:", error.message);
  }
}

export { db };