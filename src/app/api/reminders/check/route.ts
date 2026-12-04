import { NextRequest, NextResponse } from "next/server";
import { getDb, getSettings } from "@/lib/db";
import { sendTelegramMessage } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const settings = getSettings();

    if (body.test) {
      const chatId = body.chat_id || settings.telegram_default_chat_id;
      const token = body.bot_token || settings.telegram_bot_token;
      const result = await sendTelegramMessage(
        token,
        chatId,
        "🔔 <b>Тестовое уведомление</b>\nМини-ЦРМ успешно подключена к Telegram для напоминаний о дедлайнах!"
      );
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (!settings.telegram_bot_token) {
      return NextResponse.json({ sent: 0, skipped: "No bot token" });
    }

    const db = getDb();
    const dueTasks = db
      .prepare(
        `SELECT t.*, c.name as client_name, tm.name as assignee_name, tm.telegram_chat_id as assignee_chat_id
         FROM tasks t
         LEFT JOIN clients c ON t.client_id = c.id
         LEFT JOIN team_members tm ON t.assignee_id = tm.id
         WHERE t.status != 'done'
           AND t.deadline IS NOT NULL
           AND t.deadline != ''
           AND t.telegram_reminded = 0`
      )
      .all() as {
      id: number;
      title: string;
      client_name: string | null;
      assignee_name: string | null;
      assignee_chat_id: string | null;
      deadline: string;
      telegram_remind_before_mins: number;
    }[];

    const nowMs = Date.now();
    let sentCount = 0;

    for (const task of dueTasks) {
      const deadlineMs = new Date(task.deadline).getTime();
      if (Number.isNaN(deadlineMs)) continue;

      const remindAtMs = deadlineMs - (task.telegram_remind_before_mins ?? 60) * 60 * 1000;
      if (nowMs >= remindAtMs) {
        const chatId = task.assignee_chat_id || settings.telegram_default_chat_id;
        if (!chatId) continue;

        const clientLine = task.client_name ? `\nКлиент: <b>${task.client_name}</b>` : "\nЛичная задача";
        const deadlineText = new Date(task.deadline).toLocaleString("ru-RU", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        });

        const msg = `⏰ <b>Напоминание о дедлайне</b>\nЗадача: <b>${task.title}</b>${clientLine}\nСрок: ${deadlineText}`;
        const res = await sendTelegramMessage(settings.telegram_bot_token, chatId, msg);
        if (res.ok) {
          db.prepare("UPDATE tasks SET telegram_reminded = 1 WHERE id = ?").run(task.id);
          sentCount += 1;
        }
      }
    }

    return NextResponse.json({ sent: sentCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reminder error" },
      { status: 500 }
    );
  }
}
