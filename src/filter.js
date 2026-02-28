import { bot } from "./bot.js";
import { monitoredChats, chatKeywords, globalKeywords } from "./cache.js";
import { sendNotification } from "./notifier.js";

/**
 * Filter incoming MTProto messages against global + chat-specific keywords.
 */
export async function filterMessage(update) {
  const message = update?.message || update;
  if (!message) return;

  const chatId =
    message.peerId?.channelId?.toString() ||
    message.peerId?.chatId?.toString() ||
    message.peerId?.userId?.toString() ||
    message.chatId?.toString() ||
    null;
  if (!chatId) return;

  const text = (message.message || message.text || "").toString();
  if (!text) return;
  const lowered = text.toLowerCase();

  const monitored = monitoredChats[chatId];
  const monitoredUserIds = Array.isArray(monitored)
    ? monitored
    : Array.isArray(monitored?.userIds)
      ? monitored.userIds
      : [];
  if (!monitoredUserIds.length) return;

  const monitoredSet = new Set(monitoredUserIds);
  const matchedByUser = new Map();

  for (const [keyword, users] of Object.entries(globalKeywords)) {
    if (!lowered.includes(keyword.toLowerCase())) continue;
    for (const userId of users) {
      if (!monitoredSet.has(userId)) continue;
      if (!matchedByUser.has(userId)) matchedByUser.set(userId, new Set());
      matchedByUser.get(userId).add(keyword);
    }
  }

  const chatKeyMap = chatKeywords[chatId] || {};
  for (const [keyword, users] of Object.entries(chatKeyMap)) {
    if (!lowered.includes(keyword.toLowerCase())) continue;
    for (const userId of users) {
      if (!monitoredSet.has(userId)) continue;
      if (!matchedByUser.has(userId)) matchedByUser.set(userId, new Set());
      matchedByUser.get(userId).add(keyword);
    }
  }

  if (!matchedByUser.size) return;

  let chat = null;
  try {
    if (typeof message.getChat === "function") {
      chat = await message.getChat();
    }
  } catch (error) {
    console.warn("⚠️ Could not resolve chat metadata:", error.message);
  }

  const fallbackChat = {
    id: chatId,
    title: monitored?.name || `Chat ${chatId}`,
    username: null,
  };
  const normalizedMessage = { id: message.id, text };

  for (const [userId, keywordSet] of matchedByUser.entries()) {
    for (const keyword of keywordSet) {
      try {
        await sendNotification(userId, chat || fallbackChat, normalizedMessage, keyword);
      } catch (error) {
        console.error("❌ Failed to send notification:", error);
        try {
          await bot.sendMessage(userId, `🔔 Keyword matched: "${keyword}"\nChat: ${chatId}\nMessage: ${text}`);
        } catch (fallbackError) {
          console.error("❌ Bot fallback notification failed:", fallbackError.message);
        }
      }
    }
  }
}
