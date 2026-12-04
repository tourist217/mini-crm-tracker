import { NextRequest, NextResponse } from "next/server";
import { getDb, parseClientRow } from "@/lib/db";

/**
 * Webhook endpoint for Telegram Bot updates.
 * Matches sender @username to a client's socials.telegram field and logs the message.
 */
export async function POST(req: NextRequest) {
  try {
    const update = await req.json();
    const message = update?.message;
    if (!message || !message.text) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const username = message.from?.username ? `@${message.from.username}` : null;
    const senderName =
      [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ") ||
      username ||
      "Telegram User";

    const db = getDb();
    const clients = db.prepare("SELECT * FROM clients").all() as Record<string, unknown>[];

    let matchedClientId: number | null = null;
    for (const row of clients) {
      const c = parseClientRow(row);
      const tg = c.socials?.telegram?.trim().toLowerCase();
      if (tg && username && (tg === username.toLowerCase() || tg === username.slice(1).toLowerCase())) {
        matchedClientId = c.id;
        break;
      }
    }

    if (!matchedClientId) {
      return NextResponse.json({ ok: true, matched: false });
    }

    db.prepare(
      `INSERT INTO chat_messages (client_id, source, sender_name, direction, text)
       VALUES (?, 'telegram', ?, 'in', ?)`
    ).run(matchedClientId, senderName, message.text);

    return NextResponse.json({ ok: true, matched: true, client_id: matchedClientId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook error" },
      { status: 500 }
    );
  }
}
