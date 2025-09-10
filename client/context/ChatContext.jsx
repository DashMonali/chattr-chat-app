import { createContext, useContext, useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import toast from "react-hot-toast";

export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {
    const [messages, setMessages] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [unseenMessages, setUnseenMessages] = useState({});

    const { socket, axios, authUser } = useContext(AuthContext);

    // function to get all users
    const getUsers = async () => {
        try {
            const { data } = await axios.get("/api/messages/users");
            if (data.success) {
                setUsers(data.users);
                setUnseenMessages(data.unseenMessages);
            }
        } catch (error) {
            toast.error(error.message);
        }
    };

    // function to select a user and get messages
    const getMessages = async (userId) => {
        try {
            const { data } = await axios.get(`/api/messages/${userId}`);
            if (data.success) {
                setMessages(data.messages);
            }
        } catch (error) {
            toast.error(error.message);
        }
    };

    // ✅ Optimistic sendMessage (instant UI update + safe replace)
    const sendMessage = async (messageData) => {
        // temporary optimistic message
        const tempMessage = {
            ...messageData,
            _id: Date.now(), // temporary unique id
            senderId: authUser._id,
            createdAt: new Date().toISOString(),
            pending: true, // mark as pending
        };

        // update UI instantly
        setMessages((prev) => [...prev, tempMessage]);

        try {
            // send to backend
            const { data } = await axios.post(
                `/api/messages/send/${selectedUser._id}`,
                messageData
            );

            if (data.success && data.message) {
                // ✅ replace temporary message with actual server response
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg._id === tempMessage._id ? data.message : msg
                    )
                );
            } else {
                // ❌ backend didn’t return a message → mark as failed
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg._id === tempMessage._id
                            ? { ...msg, pending: false, failed: true }
                            : msg
                    )
                );
                toast.error(data.message || "Message failed to send");
            }
        } catch (error) {
            // ❌ network/server error → mark message as failed
            setMessages((prev) =>
                prev.map((msg) =>
                    msg._id === tempMessage._id
                        ? { ...msg, pending: false, failed: true }
                        : msg
                )
            );
            toast.error(error.message);
        }
    };

    // Subscribe to new messages
    const subscribeToMessages = () => {
        if (!socket) return;

        socket.on("newMessage", (newMessage) => {
            if (selectedUser && newMessage.senderId === selectedUser._id) {
                newMessage.seen = true;
                setMessages((prevMessages) => [...prevMessages, newMessage]);

                // mark as seen in backend
                axios.put(`/api/messages/mark/${newMessage._id}`);
            } else {
                setUnseenMessages((prev) => ({
                    ...prev,
                    [newMessage.senderId]: prev[newMessage.senderId]
                        ? prev[newMessage.senderId] + 1
                        : 1,
                }));
            }
        });
    };

    // Unsubscribe
    const unsubscribeFromMessages = () => {
        if (socket) {
            socket.off("newMessage");
        }
    };

    // useEffect for socket subscription
    useEffect(() => {
        if (socket) {
            subscribeToMessages();
        }
        return () => unsubscribeFromMessages();
    }, [socket, selectedUser]);

    const value = {
        messages,
        users,
        selectedUser,
        getUsers,
        getMessages,
        sendMessage,
        setSelectedUser,
        unseenMessages,
        setUnseenMessages,
    };

    return (
        <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
    );
};
