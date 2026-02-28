// mtprotoListener.js
import { NewMessage } from "telegram/events/index.js";
import { client } from "./mtproto.js";
import { filterMessage } from "./filter.js";

export const startListener = () => {
  client.addEventHandler(async (event) => {
    try {
      await filterMessage(event);
    } catch (err) {
      console.error("❌ Error in MTProto listener:", err);
    }
  }, new NewMessage({}));

  console.log("🟢 MTProto listener started for all channels/groups");
};
