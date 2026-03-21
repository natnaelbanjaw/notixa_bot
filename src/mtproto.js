import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { NewMessage } from "telegram/events/index.js";
import dotenv from "dotenv";
import { filterMessage } from "./filter.js";

dotenv.config();

const apiId = parseInt(process.env.API_ID);
const apiHash = process.env.API_HASH;

// 🚨 MUST exist (no fallback to empty string)
if (!process.env.TELEGRAM_STRING_SESSION) {
  throw new Error("❌ TELEGRAM_STRING_SESSION is missing in environment");
}

console.log(
  "SESSION LENGTH:",
  process.env.TELEGRAM_STRING_SESSION?.length
);

const stringSession = new StringSession(process.env.TELEGRAM_STRING_SESSION);

let isStarted = false;

export const client = new TelegramClient(stringSession, apiId, apiHash, {
  connectionRetries: 5,
});

export async function startMTProto() {
  if (isStarted) return;

  if (!apiId || !apiHash) {
    throw new Error("Missing API_ID or API_HASH.");
  }

  try {
    await client.connect(); // ✅ no login, just connect

    const authorized = await client.isUserAuthorized();
    if (!authorized) {
      throw new Error("❌ Session is not authorized. Regenerate it.");
    }

    console.log("✅ MTProto connected (session reused)");

    client.addEventHandler(async (event) => {
      try {
        await filterMessage(event);
      } catch (err) {
        console.error("🚨 MTProto handler error:", err);
      }
    }, new NewMessage({}));

    isStarted = true;
  } catch (err) {
    console.error("❌ MTProto connection failed:", err);
  }
}
