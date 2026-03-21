import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";
import { Api } from "telegram";
import { db } from "./firebase.js";
import { loadCache } from "./cache.js";
import { client } from "./mtproto.js";

dotenv.config();

const userStates = {};
const botOptions = {
  polling: {
    autoStart: true,
    interval: 1000,
    params: { timeout: 10 },
  },
};

if (process.env.TELEGRAM_API_URL) {
  botOptions.baseApiUrl = process.env.TELEGRAM_API_URL;
}

export const bot = new TelegramBot(process.env.BOT_TOKEN, botOptions);
if (!process.env.BOT_TOKEN) {
  throw new Error("❌ BOT_TOKEN is missing");
}

bot.on("polling_error", (error) => {
  const cause = error?.cause?.message ? ` | cause: ${error.cause.message}` : "";
  console.error(`❌ Bot polling error: ${error?.message || error}${cause}`);
});

function getUserId(msg) {
  return msg.from?.id?.toString() || "unknown";
}

function toUniqueLowercase(list) {
  return [...new Set((Array.isArray(list) ? list : []).map((v) => v.toLowerCase()))];
}

async function resolveChatFromInput(inputText) {
  const raw = inputText.trim();

  try {
    if (!client.connected) {
      await client.connect();
    }

    // 1) Invite links (hash must remain intact)
    const inviteHash =
      raw.match(/t\.me\/\+([^?\s]+)/i)?.[1] ||
      raw.match(/t\.me\/joinchat\/([^?\s]+)/i)?.[1] ||
      raw.match(/^\+([^?\s]+)/)?.[1];

    if (inviteHash) {
      const result = await client.invoke(new Api.messages.ImportChatInvite({ hash: inviteHash }));
      const chat = result.chats?.[0];
      if (!chat) throw new Error("Invalid invite link");
      return {
        chatId: chat.id.toString(),
        chatName: chat.title || "Unknown Chat",
      };
    }

    // 2) Normalize username / id
    const normalized = raw
      .replace(/^https?:\/\/t\.me\//i, "")
      .replace(/^t\.me\//i, "")
      .replace(/^@/, "")
      .replace(/\/$/, "")
      .trim();

    if (!normalized) throw new Error("Invalid input");

    // 2a) Numeric ID path
    if (/^-?\d+$/.test(normalized)) {
      const entity = await client.getEntity(BigInt(normalized));
      try {
        await client.invoke(new Api.channels.JoinChannel({ channel: entity }));
      } catch (joinError) {
        console.log("⚠️ Join skipped:", joinError?.errorMessage || joinError?.message);
      }
      return {
        chatId: entity.id.toString(),
        chatName: entity.title || entity.username || "Unknown",
      };
    }

    // 2b) Username path: ResolveUsername hits Telegram servers (works even if unseen)
    const result = await client.invoke(new Api.contacts.ResolveUsername({ username: normalized }));
    const entity = result.chats?.[0] || result.users?.[0];
    if (!entity) throw new Error("Username not found");

    try {
      await client.invoke(new Api.channels.JoinChannel({ channel: entity }));
    } catch (joinError) {
      console.log("⚠️ Join skipped:", joinError?.errorMessage || joinError?.message);
    }

    return {
      chatId: entity.id.toString(),
      chatName: entity.title || entity.username || "Unknown",
    };
  } catch (err) {
    console.error("❌ resolveChatFromInput error:", err);
    throw err;
  }
}

async function upsertMonitoredChat(chatId, chatName, userId) {
  const ref = db.collection("monitoredChats").doc(chatId);
  const snap = await ref.get();
  const existing = snap.exists ? snap.data() : {};
  const userIds = Array.isArray(existing.userIds) ? existing.userIds : [];
  if (!userIds.includes(userId)) userIds.push(userId);

  await ref.set(
    {
      name: chatName || existing.name || `Chat ${chatId}`,
      userIds,
    },
    { merge: true }
  );
}

bot.onText(/\/start/, async (msg) => {
  const userId = getUserId(msg);

  if (db) {
    try {
      const userRef = db.collection("users").doc(userId);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        await userRef.set({
          username: msg.from?.username || "",
          firstName: msg.from?.first_name || "",
          createdAt: new Date(),
        });
      }
    } catch (error) {
      console.error("❌ /start user persistence error:", error);
    }
  }

  await bot.sendMessage(msg.chat.id, "Welcome to Notixa.\nUse /help to see available commands.");
});

bot.onText(/\/help/, async (msg) => {
  await bot.sendMessage(
    msg.chat.id,
    [
      "Commands:",
      "/addkeyword - add keyword (global or specific chat)",
      // "/addlink - add monitored chat",
      "/mykeywords - list your keywords",
      "/mychats - list your monitored chats",
      "/removechat <chatId> - stop monitoring a chat",
      "/removekeyword <keyword> - remove keyword from global and chat lists",
    ].join("\n")
  );
});

bot.onText(/\/mykeywords/, async (msg) => {
  const userId = getUserId(msg);

  if (!db) {
    await bot.sendMessage(msg.chat.id, "Firebase is not configured.");
    return;
  }

  const snap = await db.collection("keywords").doc(userId).get();
  if (!snap.exists) {
    await bot.sendMessage(msg.chat.id, "No keywords added yet.");
    return;
  }

  const { chatKeywords = {}, globalKeywords = [] } = snap.data();
  const lines = ["Your keywords:", ""];

  if (globalKeywords.length) {
    lines.push("Global:");
    lines.push(...globalKeywords);
    lines.push("");
  }

  Object.entries(chatKeywords).forEach(([chatId, list]) => {
    if (!Array.isArray(list) || !list.length) return;
    lines.push(`Chat ${chatId}:`);
    lines.push(...list);
    lines.push("");
  });

  await bot.sendMessage(msg.chat.id, lines.join("\n").trim());
});

bot.onText(/\/mychats/, async (msg) => {
  const userId = getUserId(msg);

  if (!db) {
    await bot.sendMessage(msg.chat.id, "Firebase is not configured.");
    return;
  }

  const snapshot = await db.collection("monitoredChats").get();
  const chats = [];

  snapshot.forEach((doc) => {
    const data = doc.data() || {};
    if (Array.isArray(data.userIds) && data.userIds.includes(userId)) {
      chats.push({ id: doc.id, name: data.name || `Chat ${doc.id}` });
    }
  });

  if (!chats.length) {
    await bot.sendMessage(msg.chat.id, "No monitored chats.");
    return;
  }

  const body = chats.map((c) => `${c.name} (ID: ${c.id})`).join("\n");
  await bot.sendMessage(msg.chat.id, `Your monitored chats:\n${body}`);
});

bot.onText(/\/removechat (.+)/, async (msg, match) => {
  const userId = getUserId(msg);
  const chatId = match?.[1]?.trim();
  if (!chatId) return;

  if (!db) {
    await bot.sendMessage(msg.chat.id, "Firebase is not configured.");
    return;
  }

  const ref = db.collection("monitoredChats").doc(chatId);
  const snap = await ref.get();
  if (!snap.exists) {
    await bot.sendMessage(msg.chat.id, "Chat not found.");
    return;
  }

  const data = snap.data() || {};
  const nextUserIds = (Array.isArray(data.userIds) ? data.userIds : []).filter((id) => id !== userId);

  if (!nextUserIds.length) {
    await ref.delete();
  } else {
    await ref.set({ name: data.name || `Chat ${chatId}`, userIds: nextUserIds });
  }

  await loadCache();
  await bot.sendMessage(msg.chat.id, `Removed chat ${chatId}.`);
});

bot.onText(/\/removekeyword (.+)/, async (msg, match) => {
  const userId = getUserId(msg);
  const keyword = match?.[1]?.trim().toLowerCase();
  if (!keyword) return;

  if (!db) {
    await bot.sendMessage(msg.chat.id, "Firebase is not configured.");
    return;
  }

  const ref = db.collection("keywords").doc(userId);
  const snap = await ref.get();
  if (!snap.exists) {
    await bot.sendMessage(msg.chat.id, "No keywords found.");
    return;
  }

  const data = snap.data() || {};
  const nextGlobalKeywords = (Array.isArray(data.globalKeywords) ? data.globalKeywords : []).filter(
    (k) => k.toLowerCase() !== keyword
  );
  const nextChatKeywords = {};
  Object.entries(data.chatKeywords || {}).forEach(([chatId, list]) => {
    const filtered = (Array.isArray(list) ? list : []).filter((k) => k.toLowerCase() !== keyword);
    if (filtered.length) nextChatKeywords[chatId] = filtered;
  });

  await ref.set({ globalKeywords: nextGlobalKeywords, chatKeywords: nextChatKeywords });
  await loadCache();
  await bot.sendMessage(msg.chat.id, `Removed keyword "${keyword}".`);
});

bot.onText(/\/addlink$/, async (msg) => {
  const userId = getUserId(msg);
  userStates[userId] = { step: "waiting_for_link" };
  await bot.sendMessage(msg.chat.id, "Send chat link, @username, or invite link.");
});

bot.onText(/\/addkeyword$/, async (msg) => {
  const userId = getUserId(msg);
  userStates[userId] = { step: "waiting_for_keyword" };
  await bot.sendMessage(msg.chat.id, "Send the keyword you want to monitor.");
});

bot.on("message", async (msg) => {
  const userId = getUserId(msg);
  const text = msg.text?.trim();
  if (!text || text.startsWith("/")) return;

  // Safety: avoid treating MTProto auth codes as keywords
  if (/^\d{5,6}$/.test(text)) return;

  const state = userStates[userId];
  if (!state) return;

  if (!db) {
    delete userStates[userId];
    await bot.sendMessage(msg.chat.id, "Firebase is not configured.");
    return;
  }

  if (state.step === "waiting_for_link") {
    try {
      const { chatId, chatName } = await resolveChatFromInput(text);
      await upsertMonitoredChat(chatId, chatName, userId);
      await loadCache();
      await bot.sendMessage(msg.chat.id, `Chat added: ${chatName} (ID: ${chatId})`);
    } catch (error) {
      console.error("❌ Add link flow error:", error);
      await bot.sendMessage(msg.chat.id, "Failed to add chat. Check the link or access.");
    } finally {
      delete userStates[userId];
    }
    return;
  }

  if (state.step === "waiting_for_keyword") {
    userStates[userId] = {
      step: "waiting_for_keyword_target",
      keyword: text.toLowerCase(),
    };
    await bot.sendMessage(
      msg.chat.id,
      'Send target chat link/@username/invite link, or type "global" for all monitored chats.'
    );
    return;
  }

  if (state.step === "waiting_for_keyword_target") {
    try {
      const keyword = state.keyword;
      const keywordRef = db.collection("keywords").doc(userId);
      const keywordSnap = await keywordRef.get();
      const existing = keywordSnap.exists ? keywordSnap.data() : {};

      const nextGlobalKeywords = toUniqueLowercase(existing.globalKeywords || []);
      const nextChatKeywords = existing.chatKeywords && typeof existing.chatKeywords === "object" ? existing.chatKeywords : {};

      if (text.toLowerCase() === "global") {
        if (!nextGlobalKeywords.includes(keyword)) nextGlobalKeywords.push(keyword);
      } else {
        const { chatId, chatName } = await resolveChatFromInput(text);
        const existingList = toUniqueLowercase(nextChatKeywords[chatId] || []);
        if (!existingList.includes(keyword)) existingList.push(keyword);
        nextChatKeywords[chatId] = existingList;
        await upsertMonitoredChat(chatId, chatName, userId);
      }

      await keywordRef.set(
        {
          globalKeywords: nextGlobalKeywords,
          chatKeywords: nextChatKeywords,
        },
        { merge: true }
      );

      await loadCache();
      await bot.sendMessage(msg.chat.id, `Keyword "${keyword}" added.`);
    } catch (error) {
      console.error("❌ FULL ERROR:", error);
      if (error.errorMessage) {
        console.error("❌ Telegram error:", error.errorMessage);
      }
      await bot.sendMessage(msg.chat.id, `Error adding keyword: ${error.errorMessage || error.message || "unknown"}`);
    } finally {
      delete userStates[userId];
    }
  }
});
