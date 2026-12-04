import { NextRequest, NextResponse } from "next/server";
import { CLIENT_STAGES } from "@/lib/constants";
import { getDb, getSettings, parseClientRow } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const row = db
      .prepare(
        `SELECT c.*, tm.name as responsible_name
         FROM clients c
         LEFT JOIN team_members tm ON c.responsible_id = tm.id
         WHERE c.id = ?`
      )
      .get(Number(id)) as Record<string, unknown> | undefined;

    if (!row) {
      return NextResponse.json({ error: "Клиент не найден" }, { status: 404 });
    }

    const client = parseClientRow(row);
    const tasks = db
      .prepare(
        `SELECT title, status, priority, deadline, reschedule_count
         FROM tasks WHERE client_id = ? ORDER BY id DESC LIMIT 10`
      )
      .all(Number(id)) as {
      title: string;
      status: string;
      priority: string;
      deadline: string | null;
      reschedule_count: number;
    }[];

    const messages = db
      .prepare(
        `SELECT sender_name, direction, text, created_at
         FROM chat_messages WHERE client_id = ? ORDER BY id DESC LIMIT 6`
      )
      .all(Number(id)) as {
      sender_name: string;
      direction: string;
      text: string;
      created_at: string;
    }[];

    const calls = db
      .prepare(
        `SELECT title, notes, transcript, created_at
         FROM call_records WHERE client_id = ? ORDER BY id DESC LIMIT 3`
      )
      .all(Number(id)) as {
      title: string;
      notes: string | null;
      transcript: string | null;
      created_at: string;
    }[];

    const stageLabel =
      CLIENT_STAGES.find((s) => s.id === client.stage)?.label ?? client.stage;
    const activeTasks = tasks.filter((t) => t.status !== "done");
    const stuckTasks = activeTasks.filter((t) => t.reschedule_count >= 3);

    const structuredLines = [
      `Клиент: ${client.name} (стадия: ${stageLabel}, ответственный: ${
        client.responsible_name || "не назначен"
      })`,
      client.last_commit
        ? `Последний коммит: ${client.last_commit}`
        : "Последний коммит: пока не зафиксирован.",
      `Активные задачи (${activeTasks.length}): ${
        activeTasks.length > 0
          ? activeTasks.map((t) => `• ${t.title}`).join(" | ")
          : "нет активных задач"
      }`,
      stuckTasks.length > 0
        ? `Внимание (долго не решаются): ${stuckTasks
            .map((t) => `${t.title} (переносов: ${t.reschedule_count})`)
            .join(", ")}`
        : null,
      calls[0]?.notes
        ? `Итог последнего звонка (${calls[0].title}): ${calls[0].notes}`
        : null,
      messages.length > 0
        ? `Последние сообщения: ${messages
            .slice(0, 3)
            .reverse()
            .map((m) => `${m.sender_name}: «${m.text}»`)
            .join(" → ")}`
        : "Переписка пока пуста.",
    ].filter(Boolean);

    const settings = getSettings();
    let aiSummary: string | null = null;

    if (settings.ai_provider === "openai" && settings.openai_api_key) {
      const prompt = `Сделай краткую, чёткую выжимку для аккаунт-менеджера (ЦСМ) перед звонком с клиентом на русском языке (3–5 буллетов: контекст, о чём договорились в последний раз, открытые задачи/риски, что предложить на звонке).\n\nДанные:\n${structuredLines.join(
        "\n"
      )}`;
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.openai_api_key}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        aiSummary = data.choices?.[0]?.message?.content?.trim() ?? null;
      }
    } else if (settings.ai_provider === "gemini" && settings.gemini_api_key) {
      const prompt = `Сделай краткую, чёткую выжимку для аккаунт-менеджера (ЦСМ) перед звонком с клиентом на русском языке (3–5 буллетов: контекст, о чём договорились в последний раз, открытые задачи/риски, что предложить на звонке).\n\nДанные:\n${structuredLines.join(
        "\n"
      )}`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          settings.gemini_api_key
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        aiSummary =
          data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n").trim() ??
          null;
      }
    }

    return NextResponse.json({
      structured: structuredLines,
      aiSummary,
      usedAi: Boolean(aiSummary),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Brief error" },
      { status: 500 }
    );
  }
}
