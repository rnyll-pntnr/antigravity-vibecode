import { NextResponse } from "next/server";
import { pusherServer } from "@/lib/pusher";

export async function POST(req: Request) {
    try {
        const { text, senderId, recipientId, time, senderName, senderAvatar } = await req.json();

        // Trigger pusher event
        // Channel: chat-{recipientId}
        // Event: new-message
        await pusherServer.trigger(`chat-${recipientId}`, "new-message", {
            text,
            senderId,
            time,
            senderName,
            senderAvatar,
            id: Date.now(), // simple ID generation
        });

        // Also trigger for the sender so they see it confirmed (optional, usually handled optimistically on client)
        // But maybe we want to sync across devices?
        // For now, let's just trigger for recipient.

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Pusher trigger error:", error);
        return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
    }
}
