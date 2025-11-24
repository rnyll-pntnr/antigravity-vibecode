"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Messages, { Contact, Message } from "@/components/Messages";

// Mock Data
const INITIAL_CONTACTS: Contact[] = [
    // { id: "1", pusherId: "user1", name: "Alice Johnson", avatar: "https://i.pravatar.cc/150?u=1", lastMessage: "Hey, how are you?", time: "10:30 AM", unread: 2, online: true },
    // { id: "2", pusherId: "user2", name: "Bob Smith", avatar: "https://i.pravatar.cc/150?u=2", lastMessage: "Can we meet later?", time: "09:15 AM", unread: 0, online: false },
    // { id: "3", pusherId: "user3", name: "Charlie Brown", avatar: "https://i.pravatar.cc/150?u=3", lastMessage: "The project is due tomorrow.", time: "Yesterday", unread: 0, online: true },
    // { id: "4", pusherId: "user4", name: "Diana Prince", avatar: "https://i.pravatar.cc/150?u=4", lastMessage: "Thanks for your help!", time: "Yesterday", unread: 0, online: false },
    // { id: "5", pusherId: "user5", name: "Ethan Hunt", avatar: "https://i.pravatar.cc/150?u=5", lastMessage: "Mission accomplished.", time: "Mon", unread: 1, online: true },
];

const MOCK_MESSAGES: Message[] = [
    // { id: 1, senderId: "1", text: "Hi there!", time: "10:00 AM", isMe: false },
    // { id: 2, senderId: "me", text: "Hello! How's it going?", time: "10:05 AM", isMe: true },
    // { id: 3, senderId: "1", text: "Pretty good, just working on the new design.", time: "10:10 AM", isMe: false },
    // { id: 4, senderId: "me", text: "Nice! Can't wait to see it.", time: "10:12 AM", isMe: true },
    // { id: 5, senderId: "1", text: "Hey, how are you?", time: "10:30 AM", isMe: false },
];

export default function MessagesPage() {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !user) {
            router.push("/login");
        }
    }, [user, loading, router]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (!user) {
        return null;
    }

    return (
        <Messages
            initialContacts={INITIAL_CONTACTS}
            initialMessages={MOCK_MESSAGES}
            currentUserId={user.uid}
            className="min-h-screen"
        />
    );
}
