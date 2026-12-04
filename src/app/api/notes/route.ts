import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.client_id || (!body.title?.trim() && !body.content?.trim())) {
      return NextResponse.json(
        { error: "Укажите клиента и текст или заголовок заметки" },
        { status: 400 }
      );
    }

    const db = getDb();
    const title =
      body.title?.trim() ||
      String(body.content || "")
        .trim()
        .split("\n")[0]
        .slice(0, 50) ||
      "Без названия";

    const res = db
      .prepare(
        `INSERT INTO client_notes (client_id, title, content) VALUES (?, ?, ?)`
      )
      .run(Number(body.client_id), title, String(body.content ?? ""));

    const created = db
      .prepare("SELECT * FROM client_notes WHERE id = ?")
      .get(res.lastInsertRowid);

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
