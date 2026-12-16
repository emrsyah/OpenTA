import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export async function getConversationsByUserId(
  userId: string,
  limit = 20,
  offset = 0,
) {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt))
    .limit(limit)
    .offset(offset);
}

export async function getConversationById(id: string) {
  const result = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .limit(1);

  return result[0] || null;
}

/** A conversation only if it belongs to the user; everyone else gets null (treat as 404). */
export async function getOwnedConversation(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function getMessagesByConversationId(conversationId: string) {
  return db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.id));
}

// Create a conversation with required userId
export async function createConversation(
  data: Omit<NewConversation, "userId"> & { userId: string },
) {
  const result = await db
    .insert(conversations)
    .values(data as NewConversation)
    .returning();
  return result[0];
}

export async function deleteConversation(id: string, userId: string) {
  const result = await db
    .delete(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .returning();

  return result[0] || null;
}

/** The report of the conversation's latest answer that has one (a follow-up reuses its papers). */
export async function getLatestReport(conversationId: string) {
  const [row] = await db
    .select({ report: messages.report })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        isNotNull(messages.report),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(1);
  return row?.report ?? null;
}
