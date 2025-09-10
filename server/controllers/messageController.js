import Message from "../model/Message.js";
import User from "../model/User.js";
import cloudinary from "../lib/cloudinary.js";
import { io, userSocketMap } from "../server.js";

// Get all users except the logged-in user
export const getUsersForSidebar = async (req, res) => {
    try {
        const userId = req.user._id;
        const filteredUsers = await User.find({ _id: { $ne: userId } }).select("-password");

        // Count number of messages not seen
        const unseenMessages = {};
        const promises = filteredUsers.map(async (user) => {
            const messages = await Message.find({
                senderId: user._id,
                receiverId: userId,
                seen: false
            });
            if (messages.length > 0) {
                unseenMessages[user._id] = messages.length;
            }
        });
        await Promise.all(promises);

        res.json({ success: true, users: filteredUsers, unseenMessages });
    } catch (error) {
        console.error("GetUsersForSidebar Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch users" });
    }
};

// Get all messages for selected user
export const getMessages = async (req, res) => {
    try {
        const { id: selectedUserId } = req.params;
        const myId = req.user._id;

        const messages = await Message.find({
            $or: [
                { senderId: myId, receiverId: selectedUserId },
                { senderId: selectedUserId, receiverId: myId }
            ]
        }).sort({ createdAt: 1 });

        // mark all unseen as seen
        await Message.updateMany({ senderId: selectedUserId, receiverId: myId }, { seen: true });

        res.json({ success: true, messages });
    } catch (error) {
        console.error("GetMessages Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch messages" });
    }
};

// Mark messages as seen
export const markMessagesAsSeen = async (req, res) => {
    try {
        const { id } = req.params;
        await Message.findByIdAndUpdate(id, { seen: true });
        res.json({ success: true });
    } catch (error) {
        console.error("MarkMessagesAsSeen Error:", error);
        res.status(500).json({ success: false, message: "Failed to mark as seen" });
    }
};

// Send message
export const sendMessage = async (req, res) => {
    try {
        const { text, image } = req.body;
        const receiverId = req.params.id;
        const senderId = req.user?._id;

        if (!senderId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        if (!text && !image) {
            return res.status(400).json({ success: false, message: "Message cannot be empty" });
        }

        let imageUrl;
        if (image) {
            try {
                const uploadResponse = await cloudinary.uploader.upload(image, {
                    folder: "chat_app"
                });
                imageUrl = uploadResponse.secure_url;
            } catch (err) {
                console.error("Cloudinary Upload Error:", err);
                return res.status(500).json({ success: false, message: "Image upload failed" });
            }
        }

        const newMessage = await Message.create({
            senderId,
            receiverId,
            text: text || "",
            image: imageUrl || ""
        });

        // Emit to receiver
        const receiverSocketId = userSocketMap[receiverId];
        if (receiverSocketId) {
            io.to(receiverSocketId).emit("newMessage", newMessage);
        }

        res.json({ success: true, message: newMessage });
    } catch (error) {
        console.error("SendMessage Error:", error);
        res.status(500).json({ success: false, message: "Failed to send message" });
    }
};
