import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { CALL_UPLOADS_DIR, getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const clientId = Number(formData.get("client_id"));
    const title = String(formData.get("title") || "Звонок клиенту");
    const notes = formData.get("notes") ? String(formData.get("notes")) : null;
    const duration = formData.get("duration_seconds")
      ? Number(formData.get("duration_seconds"))
      : null;
    const audio = formData.get("audio") as File | null;

    if (!clientId) {
      return NextResponse.json({ error: "Укажите client_id" }, { status: 400 });
    }

    // Ensure DB & directories exist
    const db = getDb();

    let savedFilename: string | null = null;
    if (audio && audio.size > 0) {
      const ext = path.extname(audio.name || "") || ".webm";
      const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, "") || ".webm";
      savedFilename = `call_${clientId}_${Date.now()}${safeExt}`;
      const buffer = Buffer.from(await audio.arrayBuffer());
      await fs.writeFile(path.join(CALL_UPLOADS_DIR, savedFilename), buffer);
    }

    const res = db
      .prepare(
        `INSERT INTO call_records (client_id, title, audio_filename, duration_seconds, notes)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(clientId, title, savedFilename, duration, notes);

    const created = db
      .prepare("SELECT * FROM call_records WHERE id = ?")
      .get(res.lastInsertRowid) as Record<string, unknown>;

    return NextResponse.json(
      {
        ...created,
        audio_url: created.audio_filename
          ? `/api/uploads/calls/${encodeURIComponent(String(created.audio_filename))}`
          : null,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload error" },
      { status: 500 }
    );
  }
}
