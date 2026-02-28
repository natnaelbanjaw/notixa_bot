// notifier.js
import { db } from "./firebase.js";
import { bot } from "./bot.js";

export const sendNotification = async (userId, chat, message, keyword) => {
  try {
    const messageId = (message?.id ?? message?.messageId ?? "").toString();
    const chatId = (chat?.id ?? "").toString();
    const textBody = (message?.text || message?.message || "").toString();
    const chatName = chat?.title || chat?.username || `Chat ${chatId || "unknown"}`;
    const preview = textBody.slice(0, 220);
    const link = chat?.username && messageId ? `https://t.me/${chat.username}/${messageId}` : "";

    if (!messageId || !chatId) {
      await bot.sendMessage(
        userId,
        `🔔 Keyword Matched: "${keyword}"\nChat: ${chatName}\nPreview: ${preview}`
      );
      return;
    }

    const notifId = `${userId}_${chatId}_${messageId}_${keyword}`;

    if (db) {
      const sentDoc = await db.collection("sentNotifications").doc(notifId).get();
      if (sentDoc.exists) {
        return;
      }
    }

    const text = `🔔 Keyword Matched: "${keyword}"\nChat: ${chatName}\nPreview: ${preview}\n${link ? `Link: ${link}` : ""}`;

    try {
      await bot.sendMessage(userId, text);
    } catch (botError) {
      console.error(`❌ Failed to send notification to user ${userId}:`, botError.message);
      return;
    }

    if (db) {
      await db.collection("sentNotifications").doc(notifId).set({
        userId,
        chatId,
        messageId,
        keyword,
        timestamp: new Date(),
      });
    }

  } catch (err) {
    console.error("❌ Error sending notification:", err);
  }
};
