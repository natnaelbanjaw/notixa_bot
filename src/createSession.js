// createSession.js
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import readline from "readline";
import dotenv from "dotenv";

dotenv.config();

const apiId = Number(process.env.API_ID);
const apiHash = process.env.API_HASH;

const client = new TelegramClient(new StringSession(""), apiId, apiHash, {
  connectionRetries: 5,
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function askQuestion(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

(async () => {
  console.log("Starting Notixa session setup...");

  try {
    await client.start({
      phoneNumber: async () => process.env.PHONE_NUMBER,
      password: async () => await askQuestion("2FA Password (if enabled, else press enter): "),
      phoneCode: async () => await askQuestion("Enter the code you received on Telegram: "),
      onError: (err) => console.log(err),
    });
  } finally {
    rl.close();
  }

  console.log("\n✅ Login successful!");
  console.log("Your TELEGRAM_STRING_SESSION is:\n");
  console.log(client.session.save());
  console.log("\nCopy this value into your .env file under TELEGRAM_STRING_SESSION");
})();
