import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import type { SQLInputValue } from "node:sqlite";
import { CALL_UPLOADS_DIR, getDb } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const fields: string[] = [];
    const values: SQLInputValue[] = [];
    for (const key of ["title", "notes", "transcript", "translated_text"]) {
      if (key in body) {
        fields.push(`${key} = ?`);
        values.push((body[key] ?? null) as SQLInputValue);
      }
    }
    if (fields.length === 0) {
      return NextResponse.json({ error: "Нет полей для обновления" }, { status: 400 });
    }
    values.push(Number(id));
    db.prepare(`UPDATE call_records SET ${fields.join(", ")} WHERE id = ?`).run(...values);

    const updated = db
      .prepare("SELECT * FROM call_records WHERE id = ?")
      .get(Number(id)) as Record<string, unknown>;

    return NextResponse.json({
      ...updated,
      audio_url: updated.audio_filename
        ? `/api/uploads/calls/${encodeURIComponent(String(updated.audio_filename))}`
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const row = db
      .prepare("SELECT audio_filename FROM call_records WHERE id = ?")
      .get(Number(id)) as { audio_filename?: string } | undefined;

    if (row?.audio_filename) {
      const filePath = path.join(CALL_UPLOADS_DIR, path.basename(row.audio_filename));
      await fs.unlink(filePath).catch(() => {});
    }

    db.prepare("DELETE FROM call_records WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
