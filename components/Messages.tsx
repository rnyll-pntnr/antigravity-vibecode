"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Send, Plus, X, UserPlus, Loader2, Trash2 } from "lucide-react";
import Pusher from "pusher-js";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, onSnapshot, orderBy, deleteDoc, doc, updateDoc } from "firebase/firestore";
import Toast, { ToastType } from "./Toast";
import { useNotification } from "@/context/NotificationContext";

export interface Contact {
    id: string;
    pusherId: string;
    name: string;
    avatar: string;
    lastMessage: string;
    time: string;
    unread: number;
    online: boolean;
    isOptimistic?: boolean;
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
    currentUserName?: string | null;
    currentUserAvatar?: string | null;
    className?: string;
}

export default function Messages({
    initialContacts = [],
    initialMessages = [],
    currentUserId,
    currentUserName,
    currentUserAvatar,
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
    const [isAddingContact, setIsAddingContact] = useState(false);

    // Toast State
    const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);

    // Delete Confirmation State
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; contactId: string | null; contactName: string | null }>({
        isOpen: false,
        contactId: null,
        contactName: null
    });
    const [isDeleting, setIsDeleting] = useState(false);
    const { addNotification, requestPermission, showDesktopNotification } = useNotification();

    const contactsRef = useRef(contacts);
    useEffect(() => {
        contactsRef.current = contacts;
    }, [contacts]);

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

    // Request Notification Permission
    useEffect(() => {
        requestPermission();
    }, []);

    // Fetch Contacts from Firestore
    useEffect(() => {
        if (!currentUserId) return;

        // console.log("Setting up Firestore listener for contacts...");
        const q = query(collection(db, "users", currentUserId, "contacts"), orderBy("created_at", "desc"));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            // console.log(`Firestore snapshot received. Docs count: ${snapshot.docs.length}. Has pending writes: ${snapshot.metadata.hasPendingWrites}`);
            const fetchedContacts: Contact[] = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    pusherId: data.user_id,
                    name: data.display_name,
                    avatar: data.avatar || `https://i.pravatar.cc/150?u=${data.user_id}`,
                    lastMessage: "New contact",
                    time: "",
                    unread: 0,
                    online: false
                };
            });

            setContacts(prevContacts => {
                const mergedContacts = fetchedContacts.map(fc => {
                    const existing = prevContacts.find(pc => pc.id === fc.id || pc.pusherId === fc.pusherId);
                    if (existing) {
                        return { ...fc, lastMessage: existing.lastMessage, time: existing.time, unread: existing.unread, online: existing.online };
                    }
                    return fc;
                });

                // Preserve optimistic contacts that are not yet in Firestore
                const optimisticContacts = prevContacts.filter(pc =>
                    pc.isOptimistic && !mergedContacts.some(mc => mc.pusherId === pc.pusherId)
                );

                // Deduplicate by pusherId (preferring Firestore/merged ones)
                const allContacts = [...optimisticContacts, ...mergedContacts];
                const uniqueContacts = Array.from(new Map(allContacts.map(c => [c.pusherId, c])).values());

                return uniqueContacts.sort((a, b) => {
                    // Sort by time/recent message if possible, or fallback to existing order
                    return 0;
                });
            });
        }, (error) => {
            console.error("Error fetching contacts from Firestore:", error);
            setToast({ message: "Failed to sync contacts", type: "error" });
        });

        return () => unsubscribe();
    }, [currentUserId]);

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
            // console.log("Received message:", data);

            const newMessage: Message = {
                id: data.id || Date.now(),
                senderId: data.senderId,
                text: data.text,
                time: data.time,
                isMe: false
            };

            // Handle Notifications
            const senderContact = contactsRef.current.find(c => c.pusherId === data.senderId);
            const isChatOpen = senderContact && senderContact.id === selectedContactId;
            const isWindowFocused = document.visibilityState === "visible";

            if (!isChatOpen || !isWindowFocused) {
                showDesktopNotification(`New message from ${data.senderName || "Unknown"}`, {
                    body: data.text,
                    icon: data.senderAvatar
                });
                addNotification({
                    title: `New message from ${data.senderName || "Unknown"}`,
                    message: data.text,
                    link: "/dashboard/messages"
                });
            }

            setContacts(prevContacts => {
                const contactExists = prevContacts.find(c => c.pusherId === data.senderId);

                if (contactExists) {
                    // Update Firestore if avatar changed
                    if (data.senderAvatar && contactExists.avatar !== data.senderAvatar) {
                        updateDoc(doc(db, "users", currentUserId, "contacts", contactExists.id), {
                            avatar: data.senderAvatar
                        }).catch(err => console.error("Error updating avatar:", err));
                    }

                    return prevContacts.map(c => {
                        if (c.pusherId === data.senderId) {
                            return {
                                ...c,
                                lastMessage: data.text,
                                time: data.time,
                                unread: selectedContactId === c.id ? 0 : c.unread + 1,
                                online: true,
                                avatar: data.senderAvatar || c.avatar
                            };
                        }
                        return c;
                    });
                } else {
                    const newContact: Contact = {
                        id: Date.now().toString(),
                        pusherId: data.senderId,
                        name: data.senderName || "Unknown",
                        avatar: data.senderAvatar || `https://i.pravatar.cc/150?u=${data.senderId}`,
                        lastMessage: data.text,
                        time: data.time,
                        unread: 1,
                        online: true,
                        isOptimistic: true
                    };

                    // Save to Firestore
                    addDoc(collection(db, "users", currentUserId, "contacts"), {
                        display_name: data.senderName || "Unknown",
                        user_id: data.senderId,
                        avatar: data.senderAvatar || null,
                        created_at: serverTimestamp()
                    }).catch(err => console.error("Error saving new contact:", err));

                    return [newContact, ...prevContacts];
                }
            });

            setMessages(prevMessages => [...prevMessages, newMessage]);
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

        return () => {
            pusher.unsubscribe(channelName);
            pusher.disconnect();
        };
    }, [currentUserId, selectedContactId]);

    const filteredMessages = messages.filter(m => {
        if (!selectedContactId) return false;
        const contact = contacts.find(c => c.id === selectedContactId);
        if (!contact) return false;
        return (m.senderId === contact.pusherId) || (m.isMe && m.recipientId === contact.pusherId);
    });

    const handleDeleteContact = (contactId: string, contactName: string, e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent selecting the contact
        setDeleteConfirmation({
            isOpen: true,
            contactId,
            contactName
        });
    };

    const confirmDeleteContact = async () => {
        if (!currentUserId || !deleteConfirmation.contactId) {
            setToast({ message: "Error: Missing user or contact ID", type: "error" });
            setDeleteConfirmation({ isOpen: false, contactId: null, contactName: null });
            return;
        }

        // Clear selection immediately if deleting the currently selected contact
        const isDeletingSelectedContact = selectedContactId === deleteConfirmation.contactId;
        if (isDeletingSelectedContact) {
            setSelectedContactId(null);
        }

        setIsDeleting(true);

        try {
            const deleteTimeout = new Promise((_, reject) =>
                setTimeout(() => reject(new Error("Request timed out")), 5000)
            );

            await Promise.race([
                deleteDoc(doc(db, "users", currentUserId, "contacts", deleteConfirmation.contactId)),
                deleteTimeout
            ]);

            setToast({ message: "Contact deleted", type: "success" });
        } catch (error: any) {
            if (error.message === "Request timed out") {
                console.warn("Delete operation timed out (likely offline/slow network).");
                setToast({ message: "Delete scheduled (offline mode).", type: "info" });
            } else {
                console.error("Error deleting contact:", error);
                setToast({ message: "Failed to delete contact", type: "error" });
            }
        } finally {
            setIsDeleting(false);
            setDeleteConfirmation({ isOpen: false, contactId: null, contactName: null });
        }
    };

    const handleAddContact = async (e: React.FormEvent) => {
        e.preventDefault();
        // console.log("Attempting to add contact:", { newContactName, newContactPusherId, currentUserId });

        if (!newContactName.trim() || !newContactPusherId.trim()) {
            setToast({ message: "Please fill in all fields", type: "warning" });
            return;
        }

        if (!currentUserId) {
            console.error("No currentUserId found");
            setToast({ message: "You must be logged in to add contacts.", type: "error" });
            return;
        }

        // Check for duplicates
        if (contacts.some(c => c.pusherId === newContactPusherId)) {
            setToast({ message: "This User ID is already in your contacts.", type: "warning" });
            return;
        }

        // Prevent adding self
        if (newContactPusherId === currentUserId) {
            setToast({ message: "You cannot add yourself as a contact.", type: "warning" });
            return;
        }

        setIsAddingContact(true);

        try {
            // console.log("Saving to Firestore collection:", `users/${currentUserId}/contacts`);

            // Create a timeout promise
            const timeout = new Promise((_, reject) =>
                setTimeout(() => reject(new Error("Request timed out")), 5000)
            );

            // Race the addDoc against the timeout
            try {
                await Promise.race([
                    addDoc(collection(db, "users", currentUserId, "contacts"), {
                        display_name: newContactName,
                        user_id: newContactPusherId,
                        created_at: serverTimestamp()
                    }),
                    timeout
                ]);
                // console.log("Successfully saved to Firestore (Server Ack)");
                setToast({ message: "Contact added successfully", type: "success" });
            } catch (error: any) {
                if (error.message === "Request timed out") {
                    console.warn("Firestore write timed out, but checking local cache...");
                    setToast({ message: "Contact added locally. Syncing with server...", type: "info" });
                } else {
                    throw error;
                }
            }

            setNewContactName("");
            setNewContactPusherId("");
            setIsAddContactModalOpen(false);
        } catch (error) {
            console.error("Error saving contact to Firestore: ", error);
            const errorMessage = error instanceof Error ? error.message : "Unknown error";
            setToast({ message: `Failed to save contact: ${errorMessage}`, type: "error" });
        } finally {
            setIsAddingContact(false);
        }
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
                    senderName: currentUserName || "Unknown",
                    senderAvatar: currentUserAvatar || `https://i.pravatar.cc/150?u=${currentUserId}`
                })
            });
        } catch (error) {
            console.error("Failed to send message", error);
            setToast({ message: "Failed to send message", type: "error" });
        }
    };

    const handleTyping = async (e: React.ChangeEvent<HTMLInputElement>) => {
        setMessageInput(e.target.value);

        if (!selectedContactId || !currentUserId) return;

        const contact = contacts.find(c => c.id === selectedContactId);
        if (!contact) return;

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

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

    const currentContact = contacts.find(c => c.id === selectedContactId);

    return (
        <div className={`bg-white dark:bg-gray-800 overflow-hidden flex border border-gray-200 dark:border-gray-700 relative ${className}`}>

            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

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
                                    disabled={isAddingContact}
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
                                    disabled={isAddingContact}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={!newContactName.trim() || !newContactPusherId.trim() || isAddingContact}
                                className="w-full flex items-center justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {isAddingContact ? (
                                    <>
                                        <Loader2 size={18} className="mr-2 animate-spin" />
                                        Adding...
                                    </>
                                ) : (
                                    <>
                                        <UserPlus size={18} className="mr-2" />
                                        Add Contact
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteConfirmation.isOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 text-center">
                            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
                                <Trash2 className="h-6 w-6 text-red-600 dark:text-red-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Delete Contact?</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                                Are you sure you want to delete <strong>{deleteConfirmation.contactName}</strong>? This action cannot be undone.
                            </p>
                            <div className="flex space-x-3">
                                <button
                                    onClick={() => setDeleteConfirmation({ isOpen: false, contactId: null, contactName: null })}
                                    disabled={isDeleting}
                                    className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDeleteContact}
                                    disabled={isDeleting}
                                    className="flex-1 flex items-center justify-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isDeleting ? (
                                        <>
                                            <Loader2 size={16} className="mr-2 animate-spin" />
                                            Deleting...
                                        </>
                                    ) : (
                                        "Delete"
                                    )}
                                </button>
                            </div>
                        </div>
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
                            className={`group flex items-center p-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 ${selectedContactId === contact.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}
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
                            <button
                                onClick={(e) => handleDeleteContact(contact.id, contact.name, e)}
                                className="ml-2 p-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Delete contact"
                            >
                                <Trash2 size={16} />
                            </button>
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
