import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  deleteConversation,
  getOwnedConversation,
} from "@/lib/db/conversations";

const notFound = () =>
  NextResponse.json({ error: "Conversation not found" }, { status: 404 });

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session) return notFound();
    const { id } = await params;
    const deleted = await deleteConversation(id, session.user.id);
    if (!deleted) return notFound();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting conversation:", error);
    return NextResponse.json(
      { error: "Failed to delete conversation" },
      { status: 500 },
    );
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session) return notFound();
    const { id } = await params;
    const conversation = await getOwnedConversation(id, session.user.id);
    if (!conversation) return notFound();
    return NextResponse.json({ conversation });
  } catch (error) {
    console.error("Error fetching conversation:", error);
    return NextResponse.json(
      { error: "Failed to fetch conversation" },
      { status: 500 },
    );
  }
}
