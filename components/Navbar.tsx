"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
    LayoutDashboard,
    LogOut,
    Menu,
    X,
    User as UserIcon,
    Home,
    ChevronLeft,
    ChevronRight,
    Settings,
    MessageSquare
} from "lucide-react";

import ProfileSettingsModal from "./ProfileSettingsModal";

interface NavbarProps {
    isCollapsed: boolean;
    toggleCollapse: () => void;
}

export default function Navbar({ isCollapsed, toggleCollapse }: NavbarProps) {
    const { user, signOut } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const pathname = usePathname();

    const toggleMobileSidebar = () => setIsOpen(!isOpen);

    if (!user) return null;

    const isActive = (path: string) => pathname === path;

    return (
        <>
            {/* Mobile Header */}
            <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-4 z-50 shadow-sm">
                <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">AuthApp</span>
                <button
                    onClick={toggleMobileSidebar}
                    className="p-2 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    {isOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            {/* Sidebar */}
            <aside className={`
                fixed inset-y-0 left-0 z-40 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-all duration-300 ease-in-out shadow-lg md:shadow-none
                ${isOpen ? "translate-x-0" : "-translate-x-full"}
                md:translate-x-0
                ${isCollapsed ? "w-20" : "w-64"}
                pt-16 md:pt-0
            `}>
                {/* Logo Area (Desktop) */}
                <div className="hidden md:flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-700">
                    {!isCollapsed && (
                        <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent whitespace-nowrap overflow-hidden">
                            AuthApp
                        </span>
                    )}
                    <button
                        onClick={toggleCollapse}
                        className={`p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isCollapsed ? 'mx-auto' : ''}`}
                    >
                        {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
                    </button>
                </div>

                {/* Navigation Links */}
                <div className="flex flex-col justify-between h-[calc(100%-4rem)] p-3">
                    <nav className="space-y-2 mt-4 md:mt-0">
                        <Link
                            href="/dashboard"
                            className={`relative flex items-center ${isCollapsed ? 'justify-center px-2' : 'px-4'} py-3 rounded-lg transition-all duration-200 group ${isActive('/dashboard')
                                ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:translate-x-1'
                                }`}
                            onClick={() => setIsOpen(false)}
                        >
                            <LayoutDashboard size={20} className={`flex-shrink-0 ${isActive('/dashboard') ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-200'}`} />
                            {!isCollapsed && <span className="font-medium ml-3 whitespace-nowrap overflow-hidden">Dashboard</span>}
                            {isCollapsed && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                                    Dashboard
                                </div>
                            )}
                        </Link>
                        <Link
                            href="/dashboard/messages"
                            className={`relative flex items-center ${isCollapsed ? 'justify-center px-2' : 'px-4'} py-3 rounded-lg transition-all duration-200 group ${isActive('/dashboard/messages')
                                ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:translate-x-1'
                                }`}
                            onClick={() => setIsOpen(false)}
                        >
                            <MessageSquare size={20} className={`flex-shrink-0 ${isActive('/dashboard/messages') ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-200'}`} />
                            {!isCollapsed && <span className="font-medium ml-3 whitespace-nowrap overflow-hidden">Messages</span>}
                            {isCollapsed && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                                    Messages
                                </div>
                            )}
                        </Link>
                    </nav>

                    {/* User Profile & Sign Out */}
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-4 relative">
                        <button
                            onClick={() => setShowUserMenu(!showUserMenu)}
                            className={`relative group w-full flex items-center ${isCollapsed ? 'justify-center px-2' : 'px-4'} py-2 bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all focus:outline-none`}
                        >
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white shadow-sm flex-shrink-0 overflow-hidden">
                                {user.photoURL ? (
                                    <img src={user.photoURL} alt="User" className="w-full h-full object-cover" />
                                ) : (
                                    <UserIcon size={16} />
                                )}
                            </div>
                            {!isCollapsed && (
                                <div className="ml-3 flex-1 min-w-0 overflow-hidden text-left">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                        {user.displayName || "User"}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                        {user.email}
                                    </p>
                                </div>
                            )}
                            {isCollapsed && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                                    User Profile
                                </div>
                            )}
                        </button>

                        {/* User Menu Popup */}
                        {showUserMenu && (
                            <>
                                <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setShowUserMenu(false)}
                                />
                                <div className={`absolute bottom-full ${isCollapsed ? 'left-0 w-48' : 'left-0 right-0'} mb-2 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100`}>
                                    <div className="p-2 space-y-1">
                                        <button
                                            onClick={() => {
                                                setShowSettingsModal(true);
                                                setShowUserMenu(false);
                                            }}
                                            className="w-full flex items-center space-x-3 px-3 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors text-sm"
                                        >
                                            <Settings size={18} />
                                            <span className="font-medium">Profile Settings</span>
                                        </button>
                                        <button
                                            onClick={() => {
                                                signOut();
                                                setIsOpen(false);
                                                setShowUserMenu(false);
                                            }}
                                            className="w-full flex items-center space-x-3 px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors text-sm"
                                        >
                                            <LogOut size={18} />
                                            <span className="font-medium">Sign Out</span>
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </aside>

            {/* Overlay for mobile */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 md:hidden transition-opacity duration-300"
                    onClick={() => setIsOpen(false)}
                />
            )}

            <ProfileSettingsModal
                isOpen={showSettingsModal}
                onClose={() => setShowSettingsModal(false)}
            />
        </>
    );
}
