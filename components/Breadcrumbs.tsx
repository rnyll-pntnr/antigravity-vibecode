"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home, Bell } from "lucide-react";

export default function Breadcrumbs() {
    const pathname = usePathname();
    const [showNotifications, setShowNotifications] = useState(false);

    // Don't show breadcrumbs on home page
    if (pathname === "/") return null;

    const pathSegments = pathname.split("/").filter((segment) => segment !== "");

    return (
        <nav className="flex justify-between items-center px-4 h-16 border-b border-gray-200 dark:border-gray-700" aria-label="Breadcrumb">
            <ol className="inline-flex items-center space-x-1 md:space-x-3">
                {pathSegments.map((segment, index) => {
                    const href = `/${pathSegments.slice(0, index + 1).join("/")}`;
                    const isLast = index === pathSegments.length - 1;
                    const title = segment.charAt(0).toUpperCase() + segment.slice(1);

                    return (
                        <li key={href}>
                            <div className="flex items-center">
                                {index !== 0 && <ChevronRight size={16} className="text-gray-400 mx-1" />}
                                {isLast ? (
                                    <span className="inline-flex items-center ml-1 text-sm font-medium text-gray-500 md:ml-2 dark:text-gray-400">
                                        {index === 0 && <Home size={16} className="mr-2" />}
                                        {title}
                                    </span>
                                ) : (
                                    <Link
                                        href={href}
                                        className="inline-flex items-center ml-1 text-sm font-medium text-gray-700 hover:text-blue-600 md:ml-2 dark:text-gray-400 dark:hover:text-white"
                                    >
                                        {index === 0 && <Home size={16} className="mr-2" />}
                                        {title}
                                    </Link>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>

            {/* Notification Bell */}
            <div className="relative">
                <button
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="p-2 rounded-full text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                >
                    <Bell size={20} />
                </button>

                {showNotifications && (
                    <>
                        <div
                            className="fixed inset-0 z-30"
                            onClick={() => setShowNotifications(false)}
                        />
                        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-40 animate-in fade-in zoom-in-95 duration-100">
                            <div className="p-4 text-center">
                                <p className="text-sm text-gray-500 dark:text-gray-400">No new notifications</p>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </nav>
    );
}
