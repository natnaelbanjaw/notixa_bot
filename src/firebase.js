// src/firebase.js
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

// Initialize Firebase Admin SDK (optional)
let db = null;
let firebaseInitialized = false;

function initFirebase(serviceAccount) {
  if (firebaseInitialized) return;
  initializeApp({
    credential: cert(serviceAccount)
  });
  db = getFirestore();
  firebaseInitialized = true;
  console.log("✅ Firebase connected");
}

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    initFirebase(serviceAccount);
  } catch (error) {
    console.warn("⚠️  Firebase configuration invalid, skipping Firebase initialization:", error.message);
  }
} else if (process.env.FIREBASE_PROJECT_ID) {
  // Try to build service account from individual env vars
  try {
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      privateKeyId: process.env.FIREBASE_PRIVATE_KEY_ID,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      clientId: process.env.FIREBASE_CLIENT_ID,
      authUri: process.env.FIREBASE_AUTH_URI,
      tokenUri: process.env.FIREBASE_TOKEN_URI,
      authProviderX509CertUrl: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
      clientX509CertUrl: process.env.FIREBASE_CLIENT_X509_CERT_URL
    };

    initFirebase(serviceAccount);
  } catch (error) {
    console.warn("⚠️  Firebase configuration invalid, skipping Firebase initialization:", error.message);
  }
} else {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const serviceAccountPath = path.resolve(currentDir, "../serviceAccountKey.json");

    if (fs.existsSync(serviceAccountPath)) {
      const raw = fs.readFileSync(serviceAccountPath, "utf8");
      const serviceAccount = JSON.parse(raw);
      initFirebase(serviceAccount);
      console.log("ℹ️  Firebase loaded from local serviceAccountKey.json");
    } else {
      console.log("ℹ️  Firebase not configured, skipping Firebase initialization");
    }
  } catch (error) {
    console.warn("⚠️  Failed to load local serviceAccountKey.json:", error.message);
  }
}

export { db };
