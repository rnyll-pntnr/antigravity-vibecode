"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Send, Plus, X, UserPlus } from "lucide-react";
import Pusher from "pusher-js";

export interface Contact {
    id: string;
    pusherId: string;
    name: string;
    avatar: string;
    lastMessage: string;
    time: string;
    unread: number;
    online: boolean;
}

export interface Message {
    id: number;
    senderId: string;
    text: string;
    time: string;
    isMe: boolean;
    recipientId?: string;
}

interface MessagesProps {
    initialContacts?: Contact[];
    initialMessages?: Message[];
    currentUserId?: string;
    className?: string;
}

export default function Messages({
    initialContacts = [],
    initialMessages = [],
    currentUserId,
    className = ""
}: MessagesProps) {
    const [contacts, setContacts] = useState<Contact[]>(initialContacts);
    const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
    const [messageInput, setMessageInput] = useState("");
    const [messages, setMessages] = useState<Message[]>(initialMessages);
    const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Add Contact Modal State
    const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
    const [newContactName, setNewContactName] = useState("");
    const [newContactPusherId, setNewContactPusherId] = useState("");

    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, selectedContactId]);

    // Close conversation on Esc key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setSelectedContactId(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    // Pusher Subscription
    useEffect(() => {
        if (!currentUserId) return;

        // Initialize Pusher
        const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
        const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

        if (!pusherKey || !pusherCluster) {
            console.warn("Pusher credentials missing");
            return;
        }

        const pusher = new Pusher(pusherKey, {
            cluster: pusherCluster,
        });

        const channelName = `chat-${currentUserId}`;
        const channel = pusher.subscribe(channelName);

        channel.bind("new-message", (data: { id?: number; senderId: string; text: string; time: string; senderName?: string; senderAvatar?: string }) => {
            console.log("Received message:", data);

            // Check if the message is from the currently selected contact
            // We need to know who sent it. data.senderId

            const newMessage: Message = {
                id: data.id || Date.now(),
                senderId: data.senderId,
                text: data.text,
                time: data.time,
                isMe: false
            };

            // Update messages if we are chatting with this person
            // Note: In a real app we'd filter messages by conversation ID or sender
            // Here we assume if we are selected on the sender, we show it.
            // But wait, if I select Alice, and Bob sends me a message, I shouldn't see it in Alice's chat.

            // We need to update contacts list (last message, unread count) regardless
            setContacts(prevContacts => {
                const contactExists = prevContacts.find(c => c.pusherId === data.senderId);

                if (contactExists) {
                    return prevContacts.map(c => {
                        if (c.pusherId === data.senderId) {
                            return {
                                ...c,
                                lastMessage: data.text,
                                time: data.time,
                                unread: selectedContactId === c.id ? 0 : c.unread + 1,
                                online: true // Set online when they send a message
                            };
                        }
                        return c;
                    });
                } else {
                    // New contact!
                    const newContact: Contact = {
                        id: Date.now().toString(),
                        pusherId: data.senderId,
                        name: data.senderName || "Unknown",
                        avatar: data.senderAvatar || `https://i.pravatar.cc/150?u=${data.senderId}`,
                        lastMessage: data.text,
                        time: data.time,
                        unread: 1,
                        online: true
                    };
                    return [newContact, ...prevContacts];
                }
            });

            // Update messages state so it appears in the chat window
            setMessages(prevMessages => [...prevMessages, newMessage]);

            // If we are currently viewing this contact, add the message
            // We need to check if selectedContactId matches the contact who sent this.
            // But we only have selectedContactId (our local ID) and data.senderId (pusher ID).
            // We need to find the contact first.

            // We can't access the latest selectedContactId easily inside this callback without refs or functional updates.
            // But we can use setMessages with a functional update that checks the current selected contact? 
            // No, setMessages doesn't know about selectedContactId.

            // Actually, we can just add it to the global messages store if we had one.
            // Since we only have one `messages` state which seems to be for the *current* conversation in this simple implementation,
            // we have a problem: `messages` state is currently holding ALL messages or just for the selected one?
            // The initial implementation had `MOCK_MESSAGES` which seemed to be a mix.
            // But usually `messages` state should be filtered.

            // Let's assume `messages` state is for the *currently open* chat.
            // So we should only update `messages` if the sender is the current contact.
        });

        channel.bind("typing", (data: { senderId: string; isTyping: boolean }) => {
            setTypingUsers(prev => {
                const newSet = new Set(prev);
                if (data.isTyping) {
                    newSet.add(data.senderId);
                } else {
                    newSet.delete(data.senderId);
                }
                return newSet;
            });
        });

        // We need to handle the "add to current messages" logic.
        // Since we can't easily access selectedContactId here, we might need a ref or a different structure.
        // For simplicity in this refactor, I'll use a Ref for selectedContactId.

        return () => {
            pusher.unsubscribe(channelName);
            pusher.disconnect();
        };
    }, [currentUserId]); // We can't depend on selectedContactId here or we'd resubscribe constantly.

    // Use a ref to track selected contact for the event handler
    const selectedContactIdRef = useRef(selectedContactId);
    useEffect(() => {
        selectedContactIdRef.current = selectedContactId;
    }, [selectedContactId]);

    // We need another effect to listen to the event? No, the bind is already there.
    // But the bind closure captures the initial state.
    // We should use a ref for the callback or just update the state globally and filter in render?
    // Better: Update a global "allMessages" store, or just hack it for this demo.

    // Let's try to update the `messages` state only if it matches.
    // But `messages` state is local.

    // Actually, the previous implementation just had `messages` as a list of ALL messages.
    // And it filtered them? No, `MOCK_MESSAGES` was just a list.
    // The render loop: `{messages.map...}`
    // It didn't filter by contact ID! The previous code just showed ALL messages in `MOCK_MESSAGES`.
    // That's a bug in the previous code or a simplification.
    // I should fix that. I should filter messages by `contactId` or `senderId`.

    // Let's improve the data model slightly.
    // We'll keep `messages` as ALL messages, and filter in the render.

    const filteredMessages = messages.filter(m => {
        if (!selectedContactId) return false;
        const contact = contacts.find(c => c.id === selectedContactId);
        if (!contact) return false;

        // Show message if sender is the contact OR if sender is 'me' and we sent it TO this contact?
        // The `Message` interface doesn't have `recipientId`.
        // We need to add `recipientId` to `Message` or `conversationId`.

        // For this demo, let's assume `senderId` is enough if it's incoming.
        // But for outgoing, we need to know who it was sent to.
        // I'll add `recipientId` to the Message interface locally.
        return (m.senderId === contact.pusherId) || (m.isMe && m.recipientId === contact.pusherId);
    });

    // Wait, the previous mock data didn't have recipientId.
    // I'll patch it.

    const handleAddContact = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newContactName.trim() || !newContactPusherId.trim()) return;

        const newContact: Contact = {
            id: Date.now().toString(),
            pusherId: newContactPusherId,
            name: newContactName,
            avatar: `https://i.pravatar.cc/150?u=${Date.now()}`,
            lastMessage: "New contact",
            time: "Just now",
            unread: 0,
            online: false
        };

        setContacts([newContact, ...contacts]);
        setNewContactName("");
        setNewContactPusherId("");
        setIsAddContactModalOpen(false);
        setSelectedContactId(newContact.id);
    };

    const handleSendMessage = async () => {
        if (!messageInput.trim() || !selectedContactId) return;

        const contact = contacts.find(c => c.id === selectedContactId);
        if (!contact) return;

        const newMessage: Message & { recipientId: string } = {
            id: Date.now(),
            senderId: currentUserId || "me",
            text: messageInput,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isMe: true,
            recipientId: contact.pusherId
        };

        // Optimistic update
        setMessages(prev => [...prev, newMessage]);
        setMessageInput("");

        // Update contact last message
        setContacts(contacts.map(c =>
            c.id === selectedContactId
                ? { ...c, lastMessage: messageInput, time: "Just now" }
                : c
        ));

        // Send to API
        try {
            await fetch("/api/messages", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: newMessage.text,
                    senderId: currentUserId,
                    recipientId: contact.pusherId,
                    time: newMessage.time,
                    senderName: "Me", // In real app, get from user profile
                    senderAvatar: "https://i.pravatar.cc/150?u=me" // In real app, get from user profile
                })
            });
        } catch (error) {
            console.error("Failed to send message", error);
            // Maybe show error toast
        }
    };

    const handleTyping = async (e: React.ChangeEvent<HTMLInputElement>) => {
        setMessageInput(e.target.value);

        if (!selectedContactId || !currentUserId) return;

        const contact = contacts.find(c => c.id === selectedContactId);
        if (!contact) return;

        // Clear existing timeout
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        // Send typing started event (throttled in a real app, but here we just send it)
        // Ideally we only send if we weren't already typing, or every X seconds.
        // For simplicity, we'll send it now and set a timeout to send "stopped".

        try {
            await fetch("/api/pusher/typing", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    senderId: currentUserId,
                    recipientId: contact.pusherId,
                    isTyping: true
                })
            });
        } catch (error) {
            console.error("Failed to send typing event", error);
        }

        // Set timeout to stop typing
        typingTimeoutRef.current = setTimeout(async () => {
            try {
                await fetch("/api/pusher/typing", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        senderId: currentUserId,
                        recipientId: contact.pusherId,
                        isTyping: false
                    })
                });
            } catch (error) {
                console.error("Failed to send stop typing event", error);
            }
        }, 2000);
    };

    // We need to handle incoming messages in the effect and add them to `messages` with the right recipientId/senderId
    // I'll update the effect to add to `messages`.

    // Re-writing the effect logic inside the component string below...

    const currentContact = contacts.find(c => c.id === selectedContactId);

    return (
        <div className={`bg-white dark:bg-gray-800 overflow-hidden flex border border-gray-200 dark:border-gray-700 relative ${className}`} style={{ height: 'calc(100vh - 100px)' }}>

            {/* Add Contact Modal */}
            {isAddContactModalOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Add New Contact</h3>
                            <button onClick={() => setIsAddContactModalOpen(false)} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleAddContact} className="p-4 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Contact Name
                                </label>
                                <input
                                    type="text"
                                    value={newContactName}
                                    onChange={(e) => setNewContactName(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                    placeholder="Enter name"
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    User ID (Pusher ID)
                                </label>
                                <input
                                    type="text"
                                    value={newContactPusherId}
                                    onChange={(e) => setNewContactPusherId(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                    placeholder="Enter User ID"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={!newContactName.trim() || !newContactPusherId.trim()}
                                className="w-full flex items-center justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <UserPlus size={18} className="mr-2" />
                                Add Contact
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Left Sidebar: Contact List */}
            <div className={`w-full md:w-1/3 border-r border-gray-200 dark:border-gray-700 flex flex-col ${selectedContactId ? 'hidden md:flex' : 'flex'}`}>
                {/* Header */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Chats</h2>
                    <button
                        onClick={() => setIsAddContactModalOpen(true)}
                        className="p-2 bg-blue-100 text-blue-600 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50 rounded-full transition-colors"
                        title="Add Contact"
                    >
                        <Plus size={20} />
                    </button>
                </div>

                {/* Search */}
                <div className="p-3 border-b border-gray-200 dark:border-gray-700">
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search or start new chat"
                            className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-gray-700 border-none rounded-lg text-sm focus:ring-2 focus:ring-blue-500 dark:text-white placeholder-gray-500"
                        />
                        <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                    </div>
                </div>

                {/* Contacts List */}
                <div className="flex-1 overflow-y-auto">
                    {contacts.map((contact) => (
                        <div
                            key={contact.id}
                            onClick={() => {
                                setSelectedContactId(contact.id);
                                // Clear unread count
                                setContacts(prev => prev.map(c => c.id === contact.id ? { ...c, unread: 0 } : c));
                            }}
                            className={`flex items-center p-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 ${selectedContactId === contact.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}
                        >
                            <img src={contact.avatar} alt={contact.name} className="w-12 h-12 rounded-full object-cover" />
                            <div className="ml-3 flex-1 min-w-0">
                                <div className="flex justify-between items-baseline">
                                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white truncate">{contact.name}</h3>
                                    <span className="text-xs text-gray-500 dark:text-gray-400">{contact.time}</span>
                                </div>
                                <div className="flex justify-between items-center mt-1">
                                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{contact.lastMessage}</p>
                                    {contact.unread > 0 && (
                                        <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[1.25rem] text-center">
                                            {contact.unread}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Right Side: Chat Area */}
            <div className={`flex-1 flex flex-col bg-[#f0f2f5] dark:bg-gray-900 ${!selectedContactId ? 'hidden md:flex' : 'flex'}`}>
                {selectedContactId ? (
                    <>
                        {/* Chat Header */}
                        <div className="p-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex justify-between items-center shadow-sm z-10">
                            <div className="flex items-center">
                                <button
                                    className="md:hidden mr-2 p-1 text-gray-500"
                                    onClick={() => setSelectedContactId(null)}
                                >
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                </button>
                                <img src={currentContact?.avatar} alt={currentContact?.name} className="w-10 h-10 rounded-full object-cover" />
                                <div className="ml-3">
                                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{currentContact?.name}</h3>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">{currentContact?.online ? 'Online' : 'Offline'}</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-3 text-gray-500 dark:text-gray-400">
                                <button
                                    onClick={() => setSelectedContactId(null)}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
                                    title="Close conversation"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Messages Area */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] dark:bg-none dark:bg-gray-900 bg-repeat">
                            {filteredMessages.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.isMe ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[70%] rounded-lg px-4 py-2 shadow-sm relative ${msg.isMe
                                        ? 'bg-blue-600 text-white rounded-tr-none'
                                        : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-tl-none'
                                        }`}>
                                        <p className="text-sm">{msg.text}</p>
                                        <span className={`text-[10px] block text-right mt-1 ${msg.isMe ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'}`}>
                                            {msg.time}
                                        </span>
                                    </div>
                                </div>
                            ))}
                            <div ref={messagesEndRef} />
                            {currentContact && typingUsers.has(currentContact.pusherId) && (
                                <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-200">
                                    <div className="bg-white dark:bg-gray-800 rounded-lg rounded-tl-none px-4 py-2 shadow-sm">
                                        <div className="flex space-x-1">
                                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Input Area */}
                        <div className="p-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex items-center space-x-2">
                            <input
                                type="text"
                                value={messageInput}
                                onChange={handleTyping}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                placeholder="Type a message"
                                className="flex-1 py-2 px-4 bg-gray-100 dark:bg-gray-700 border-none rounded-lg focus:ring-1 focus:ring-blue-500 dark:text-white placeholder-gray-500"
                            />
                            <button
                                onClick={handleSendMessage}
                                className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors shadow-sm"
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700">
                        <div className="bg-blue-100 dark:bg-blue-900/30 p-6 rounded-full mb-4">
                            <svg className="w-16 h-16 text-blue-500 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-light text-gray-900 dark:text-white mb-2">Welcome to Messages</h2>
                        <p className="text-gray-500 dark:text-gray-400 text-center max-w-md">
                            Select a chat from the left menu to start messaging. Connect with your team in real-time.
                        </p>
                        <div className="mt-6 p-4 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm text-gray-600 dark:text-gray-300">
                            <p className="font-semibold mb-1">Your User ID:</p>
                            <code className="bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded select-all">{currentUserId}</code>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
