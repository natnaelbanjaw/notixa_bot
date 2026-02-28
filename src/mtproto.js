// src/mtproto.js
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { NewMessage } from "telegram/events/index.js";
import dotenv from "dotenv";
import { filterMessage } from "./filter.js";

dotenv.config();

const apiId = parseInt(process.env.API_ID);
const apiHash = process.env.API_HASH;
const stringSession = new StringSession(process.env.TELEGRAM_STRING_SESSION || "");
let isStarted = false;

export const client = new TelegramClient(stringSession, apiId, apiHash, {
  connectionRetries: 5
});

export async function startMTProto() {
  if (isStarted) return;
  if (!apiId || !apiHash) {
    throw new Error("Missing API_ID or API_HASH for MTProto client.");
  }

  await client.start({
    phoneNumber: async () => process.env.PHONE_NUMBER,
    password: async () => {
      const password = process.env.MT_2FA_PASSWORD;
      if (password && password.trim()) {
        return password.trim();
      }
      return undefined; // Don't provide password if not set
    },
    phoneCode: async () => {
      console.log("Enter the code sent to your Telegram:");
      return new Promise(resolve => {
        process.stdin.once("data", data => resolve(data.toString().trim()));
      });
    },
    onError: (err) => console.error(err)
  });

  console.log("✅ MTProto client connected");

  client.addEventHandler(async (update) => {
    try {
      await filterMessage(update);
    } catch (err) {
      console.error("🚨 Error in MTProto message handler:", err);
    }
  }, new NewMessage());

  isStarted = true;
}

// Auto-start if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startMTProto().catch(console.error);
}
