"use client";

import { createContext, useContext, useState, ReactNode, useEffect } from "react";

export interface Notification {
    id: string;
    title: string;
    message: string;
    time: string;
    read: boolean;
    link?: string;
}

interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    addNotification: (notification: Omit<Notification, "id" | "time" | "read">) => void;
    markAllAsRead: () => void;
    markAsRead: (id: string) => void;
    requestPermission: () => Promise<NotificationPermission>;
    showDesktopNotification: (title: string, options?: NotificationOptions) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const unreadCount = notifications.filter(n => !n.read).length;

    const addNotification = (notification: Omit<Notification, "id" | "time" | "read">) => {
        const newNotification: Notification = {
            id: Date.now().toString(),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            read: false,
            ...notification
        };
        setNotifications(prev => [newNotification, ...prev]);
    };

    const markAllAsRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    };

    const markAsRead = (id: string) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    };

    const requestPermission = async () => {
        if (!("Notification" in window)) {
            console.warn("This browser does not support desktop notification");
            return "denied";
        }
        return await Notification.requestPermission();
    };

    const showDesktopNotification = (title: string, options?: NotificationOptions) => {
        if (!("Notification" in window)) return;

        if (Notification.permission === "granted") {
            new Notification(title, options);
        } else if (Notification.permission !== "denied") {
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    new Notification(title, options);
                }
            });
        }
    };

    return (
        <NotificationContext.Provider value={{
            notifications,
            unreadCount,
            addNotification,
            markAllAsRead,
            markAsRead,
            requestPermission,
            showDesktopNotification
        }}>
            {children}
        </NotificationContext.Provider>
    );
};

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error("useNotification must be used within a NotificationProvider");
    }
    return context;
};
