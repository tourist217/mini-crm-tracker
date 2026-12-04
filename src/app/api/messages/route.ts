import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.client_id || !body.text) {
      return NextResponse.json(
        { error: "Укажите клиента и текст сообщения" },
        { status: 400 }
      );
    }

    const db = getDb();
    const res = db
      .prepare(
        `INSERT INTO chat_messages (client_id, source, sender_name, direction, text)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        Number(body.client_id),
        body.source ?? "telegram",
        body.sender_name ?? "Сотрудник ЦСМ",
        body.direction ?? "out",
        body.text.trim()
      );

    const created = db
      .prepare("SELECT * FROM chat_messages WHERE id = ?")
      .get(res.lastInsertRowid);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
