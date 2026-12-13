import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getMessagesByConversationId,
  getOwnedConversation,
} from "@/lib/db/conversations";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    const { id } = await params;
    const conversation = session
      ? await getOwnedConversation(id, session.user.id)
      : null;
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    const messages = await getMessagesByConversationId(id);
    return NextResponse.json({ messages });
  } catch (error) {
    console.error("Error fetching messages:", error);
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 },
    );
  }
}
