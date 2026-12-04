import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { CALL_UPLOADS_DIR } from "@/lib/db";

const MIME_MAP: Record<string, string> = {
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    const safeName = path.basename(filename);
    const filePath = path.join(CALL_UPLOADS_DIR, safeName);
    const buffer = await fs.readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": MIME_MAP[ext] ?? "application/octet-stream",
        "Content-Length": String(buffer.length),
      },
    });
  } catch {
    return NextResponse.json({ error: "Файл не найден" }, { status: 404 });
  }
}
