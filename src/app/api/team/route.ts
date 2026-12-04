import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const members = db.prepare("SELECT * FROM team_members ORDER BY id ASC").all();
    return NextResponse.json(members);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json({ error: "Укажите имя сотрудника" }, { status: 400 });
    }
    const db = getDb();
    const res = db
      .prepare(
        `INSERT INTO team_members (name, role, telegram_username, telegram_chat_id, avatar_color)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        body.name.trim(),
        body.role ?? "CSM",
        body.telegram_username ?? null,
        body.telegram_chat_id ?? null,
        body.avatar_color ?? "#4f46e5"
      );

    const created = db
      .prepare("SELECT * FROM team_members WHERE id = ?")
      .get(res.lastInsertRowid);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }
    const db = getDb();
    db.prepare("DELETE FROM team_members WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
