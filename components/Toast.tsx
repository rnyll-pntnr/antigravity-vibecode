"use client";

import { useEffect, useState } from "react";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

interface ToastProps {
    message: string;
    type?: ToastType;
    duration?: number;
    onClose: () => void;
}

export default function Toast({ message, type = "info", duration = 3000, onClose }: ToastProps) {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        setIsVisible(true);
        const timer = setTimeout(() => {
            setIsVisible(false);
            setTimeout(onClose, 300); // Wait for animation to finish
        }, duration);

        return () => clearTimeout(timer);
    }, [duration, onClose]);

    const getIcon = () => {
        switch (type) {
            case "success":
                return <CheckCircle size={20} className="text-green-500" />;
            case "error":
                return <AlertCircle size={20} className="text-red-500" />;
            case "warning":
                return <AlertCircle size={20} className="text-yellow-500" />;
            default:
                return <Info size={20} className="text-blue-500" />;
        }
    };

    const getBgColor = () => {
        return "bg-white dark:bg-gray-800";
    };

    const getBorderColor = () => {
        switch (type) {
            case "success":
                return "border-l-4 border-l-green-500";
            case "error":
                return "border-l-4 border-l-red-500";
            case "warning":
                return "border-l-4 border-l-yellow-500";
            default:
                return "border-l-4 border-l-blue-500";
        }
    };

    return (
        <div
            className={`fixed top-4 right-4 z-[100] flex items-center p-4 rounded shadow-lg border border-gray-200 dark:border-gray-700 ${getBgColor()} ${getBorderColor()} transition-all duration-300 transform ${isVisible ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
                }`}
        >
            <div className="mr-3">{getIcon()}</div>
            <div className="mr-8 text-sm font-medium text-gray-900 dark:text-white">{message}</div>
            <button
                onClick={() => {
                    setIsVisible(false);
                    setTimeout(onClose, 300);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
            >
                <X size={16} />
            </button>
        </div>
    );
}
