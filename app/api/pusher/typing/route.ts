import { NextResponse } from "next/server";
import { pusherServer } from "@/lib/pusher";

export async function POST(req: Request) {
    try {
        const { senderId, recipientId, isTyping } = await req.json();

        // Trigger pusher event
        // Channel: chat-{recipientId}
        // Event: typing
        await pusherServer.trigger(`chat-${recipientId}`, "typing", {
            senderId,
            isTyping,
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Pusher trigger error:", error);
        return NextResponse.json({ error: "Failed to send typing event" }, { status: 500 });
    }
}
