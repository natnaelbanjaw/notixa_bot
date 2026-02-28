import { db } from "./firebase.js";

// chatId => { name: string, userIds: string[] }
export let monitoredChats = {};
// chatId => { keyword: string[] userIds }
export let chatKeywords = {};
// keyword => string[] userIds
export let globalKeywords = {};
// userId => { globalKeywords: string[], chatKeywords: { [chatId]: string[] } }
export let keywords = {};

/**
 * Load monitored chats + keywords into memory indexes.
 */
export async function loadCache() {
  monitoredChats = {};
  chatKeywords = {};
  globalKeywords = {};
  keywords = {};

  if (!db) {
    console.log("ℹ️  Firebase not configured, using empty cache");
    return;
  }

  try {
    const chatSnapshot = await db.collection("monitoredChats").get();
    chatSnapshot.forEach((doc) => {
      const data = doc.data() || {};
      monitoredChats[doc.id] = {
        name: data.name || `Chat ${doc.id}`,
        userIds: Array.isArray(data.userIds) ? data.userIds : [],
      };
    });

    const keywordSnapshot = await db.collection("keywords").get();
    keywordSnapshot.forEach((doc) => {
      const data = doc.data() || {};
      const userId = doc.id;
      const userGlobal = Array.isArray(data.globalKeywords) ? data.globalKeywords : [];
      const userChat = data.chatKeywords && typeof data.chatKeywords === "object" ? data.chatKeywords : {};

      keywords[userId] = {
        globalKeywords: userGlobal,
        chatKeywords: userChat,
      };

      userGlobal.forEach((keyword) => {
        if (!globalKeywords[keyword]) globalKeywords[keyword] = [];
        if (!globalKeywords[keyword].includes(userId)) globalKeywords[keyword].push(userId);
      });

      Object.entries(userChat).forEach(([chatId, list]) => {
        if (!chatKeywords[chatId]) chatKeywords[chatId] = {};
        (Array.isArray(list) ? list : []).forEach((keyword) => {
          if (!chatKeywords[chatId][keyword]) chatKeywords[chatId][keyword] = [];
          if (!chatKeywords[chatId][keyword].includes(userId)) {
            chatKeywords[chatId][keyword].push(userId);
          }
        });
      });
    });

    console.log("✅ Cache loaded");
  } catch (error) {
    console.error("❌ Failed to load cache from Firebase:", error);
    console.log("ℹ️  Using empty cache");
  }
}

export async function saveChatsToFirebase(nextMonitoredChats) {
  if (!db) {
    console.log("ℹ️  Firebase not configured, skipping save");
    return;
  }

  try {
    const batch = db.batch();
    const chatsRef = db.collection("monitoredChats");
    const snapshot = await chatsRef.get();
    snapshot.forEach((doc) => batch.delete(doc.ref));

    for (const [chatId, value] of Object.entries(nextMonitoredChats)) {
      const chatValue = Array.isArray(value) ? { name: `Chat ${chatId}`, userIds: value } : value;
      batch.set(chatsRef.doc(chatId), {
        name: chatValue?.name || `Chat ${chatId}`,
        userIds: Array.isArray(chatValue?.userIds) ? chatValue.userIds : [],
      });
    }

    await batch.commit();
    console.log("✅ Monitored chats saved to Firebase");
  } catch (error) {
    console.error("❌ Failed to save monitored chats to Firebase:", error);
    throw error;
  }
}
