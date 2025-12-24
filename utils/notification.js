import Notification from "../models/notification.model.js"
import mongoose from 'mongoose';

import moment from "moment";

export const getUserNotifications = async (req, res) => {
  try {
    const { receiverId, page, limit } = req.body;

    if (!receiverId || !mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        statusCode: 404,
        message: "User ID is required",
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Fetch paginated unread notifications
    const notifications = await Notification.find({
      receiverId
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const unreadCount = await Notification.countDocuments({
      receiverId,
      isRead: false,
    });

    const formattedNotifications = notifications.map((notification) => {
      const { _id, receiverType, type, ...rest } = notification._doc;
      return {
        notification_id: _id,
        ...rest,
        formattedDate: moment(notification.createdAt).format("DD-MM-YYYY hh:mm A"),
      };
    });

    res.status(200).json({
      statusCode: 201,
      message: "Unread notifications fetched successfully",
      currentPage: parseInt(page),
      totalPages: Math.ceil(unreadCount / limit),
      unreadCount,
      data: formattedNotifications,
    });

  } catch (err) {
    console.error("Notification fetch error:", err);
    res.status(500).json({
      statusCode: 500,
      message: "Server error while fetching notifications",
    });
  }
};


export const markOneNotificationAsRead = async (req, res) => {
  try {
    const { notification_id } = req.body;

    if (!notification_id || !mongoose.Types.ObjectId.isValid(notification_id)) {
      return res.status(400).json({
        statusCode: 404,
        message: "Notification ID is required",
      });
    }

    const result = await Notification.findByIdAndUpdate(
      notification_id,
      { $set: { isRead: true } },
      { new: true }
    );

    res.status(200).json({
      statusCode: 201,
      message: "Notification marked as read",
    });

  } catch (err) {
    console.error("Notification mark error:", err);
    res.status(500).json({
      statusCode: 500,
      message: "Server error",
    });
  }
};


export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const { receiverId } = req.body;

    if (!receiverId || !mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        statusCode: 404,
        message: "Valid receiverId ID is required",
      });
    }

    const result = await Notification.updateMany(
      { receiverId, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      statusCode: 201,
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount, 
    });

  } catch (err) {
    console.error("Mark all notifications error:", err);
    res.status(500).json({
      statusCode: 500,
      message: "Server error",
    });
  }
};
