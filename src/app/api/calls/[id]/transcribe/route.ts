import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { CALL_UPLOADS_DIR, getDb, getSettings } from "@/lib/db";

function guessMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".m4a") return "audio/mp4";
  if (ext === ".ogg") return "audio/ogg";
  return "audio/webm";
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const translateToRussian = body.translate !== false;

    const db = getDb();
    const call = db
      .prepare("SELECT * FROM call_records WHERE id = ?")
      .get(Number(id)) as
      | { id: number; audio_filename: string | null; notes: string | null }
      | undefined;

    if (!call) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }
    if (!call.audio_filename) {
      return NextResponse.json(
        { error: "У этой записи нет аудиофайла для транскрибации" },
        { status: 400 }
      );
    }

    const settings = getSettings();
    const filePath = path.join(CALL_UPLOADS_DIR, path.basename(call.audio_filename));
    const audioBuffer = await fs.readFile(filePath);
    const mimeType = guessMimeType(call.audio_filename);

    let transcript = "";
    let translatedText = "";

    if (settings.ai_provider === "openai" && settings.openai_api_key) {
      const form = new FormData();
      const blob = new Blob([audioBuffer], { type: mimeType });
      form.append("file", blob, call.audio_filename);
      form.append("model", "whisper-1");

      const whisperRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${settings.openai_api_key}` },
        body: form,
      });

      if (!whisperRes.ok) {
        const errText = await whisperRes.text();
        return NextResponse.json(
          { error: `OpenAI Whisper ошибка: ${errText}` },
          { status: 502 }
        );
      }

      const whisperJson = (await whisperRes.json()) as { text?: string };
      transcript = whisperJson.text ?? "";

      if (translateToRussian && transcript) {
        const chatRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${settings.openai_api_key}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content:
                  "Переведи расшифровку звонка на русский язык (если она уже на русском — аккуратно отформатируй и выдели ключевые договорённости). Верни только текст.",
              },
              { role: "user", content: transcript },
            ],
          }),
        });
        if (chatRes.ok) {
          const chatJson = (await chatRes.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          translatedText = chatJson.choices?.[0]?.message?.content?.trim() ?? "";
        }
      }
    } else if (settings.ai_provider === "gemini" && settings.gemini_api_key) {
      const base64Audio = audioBuffer.toString("base64");
      const prompt = translateToRussian
        ? "Транскрибируй эту аудиозапись звонка максимально точно. Затем ниже добавь блок '--- ПЕРЕВОД И ИТОГИ ---' с переводом на русский (если запись не на русском) и краткими договорённостями."
        : "Транскрибируй эту аудиозапись звонка максимально точно на языке оригинала.";

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          settings.gemini_api_key
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64Audio,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return NextResponse.json(
          { error: `Gemini API ошибка: ${errText}` },
          { status: 502 }
        );
      }

      const geminiJson = (await geminiRes.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const fullText =
        geminiJson.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") ?? "";

      const splitMarker = "--- ПЕРЕВОД И ИТОГИ ---";
      if (fullText.includes(splitMarker)) {
        const [orig, trans] = fullText.split(splitMarker);
        transcript = orig.trim();
        translatedText = trans.trim();
      } else {
        transcript = fullText.trim();
      }
    } else {
      return NextResponse.json(
        {
          error:
            "AI-провайдер не настроен. Укажите ключ OpenAI или Gemini в разделе «Настройки», чтобы автоматически транскрибировать и переводить записи.",
          needsConfig: true,
        },
        { status: 400 }
      );
    }

    const appendedNotes = [
      call.notes?.trim(),
      translatedText || transcript
        ? `\n[Расшифровка звонка]\n${translatedText || transcript}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    db.prepare(
      `UPDATE call_records SET transcript = ?, translated_text = ?, notes = ? WHERE id = ?`
    ).run(transcript, translatedText || null, appendedNotes, Number(id));

    const updated = db
      .prepare("SELECT * FROM call_records WHERE id = ?")
      .get(Number(id)) as Record<string, unknown>;

    return NextResponse.json({
      ...updated,
      audio_url: `/api/uploads/calls/${encodeURIComponent(call.audio_filename)}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Transcription error" },
      { status: 500 }
    );
  }
}
