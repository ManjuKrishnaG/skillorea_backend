import Notification from "../models/notification.model.js";

async function sendNotification(receiverId,receiverType,category, title, message, type = "reward", link = "") {
  await Notification.create({ receiverId,receiverType,category, title, message, type, link });

  if (global.io) {
    global.io.to(receiverId.toString()).emit("new-notification", {
      category,
      title,
      message,
      type,
      link,
    });
  }
}

export default sendNotification;
