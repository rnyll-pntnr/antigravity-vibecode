"use client";

import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { usePathname } from "next/navigation";
import { useState, ReactNode } from "react";

import Breadcrumbs from "./Breadcrumbs";

export default function ClientLayout({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth();
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    const toggleSidebar = () => setIsSidebarCollapsed(!isSidebarCollapsed);

    // Calculate margin based on sidebar state and screen size
    // Default (mobile): 0
    // Desktop: 64px (collapsed) or 256px (expanded)
    const mainMargin = user ? (isSidebarCollapsed ? "md:ml-20" : "md:ml-64") : "";

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (!user) {
        return <main className="min-h-screen">{children}</main>;
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
            <Navbar isCollapsed={isSidebarCollapsed} toggleCollapse={toggleSidebar} />

            <main
                className={`transition-all duration-300 ease-in-out pt-16 md:pt-0 ${mainMargin}`}
            >
                {user && <Breadcrumbs />}
                <div>
                    {children}
                </div>
            </main>
        </div>
    );
}
