import { NextRequest, NextResponse } from "next/server";
import type { SQLInputValue } from "node:sqlite";
import { getDb, getSettings } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("client_id");
    const isPersonal = searchParams.get("is_personal");
    const hasDeadline = searchParams.get("has_deadline");

    const where: string[] = [];
    const params: SQLInputValue[] = [];

    if (clientId) {
      where.push("t.client_id = ?");
      params.push(Number(clientId));
    }
    if (isPersonal === "1" || isPersonal === "true") {
      where.push("(t.is_personal = 1 OR t.client_id IS NULL)");
    }
    if (hasDeadline === "1" || hasDeadline === "true") {
      where.push("t.deadline IS NOT NULL AND t.deadline != ''");
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const rows = db
      .prepare(
        `SELECT t.*,
                c.name as client_name,
                tm.name as assignee_name,
                tm.avatar_color as assignee_color
         FROM tasks t
         LEFT JOIN clients c ON t.client_id = c.id
         LEFT JOIN team_members tm ON t.assignee_id = tm.id
         ${whereSql}
         ORDER BY CASE WHEN t.status = 'done' THEN 1 ELSE 0 END, t.deadline ASC NULLS LAST, t.id DESC`
      )
      .all(...params);

    const activeCountRow = db
      .prepare(
        `SELECT COUNT(*) as count FROM tasks WHERE status != 'done' AND parent_task_id IS NULL`
      )
      .get() as { count: number };

    const settings = getSettings();

    return NextResponse.json({
      tasks: rows,
      wip: {
        activeCount: activeCountRow.count,
        limit: settings.wip_limit,
        overloaded: activeCountRow.count > settings.wip_limit,
      },
    });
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
    const db = getDb();

    if (!body.title || typeof body.title !== "string") {
      return NextResponse.json({ error: "Укажите название задачи" }, { status: 400 });
    }

    const settings = getSettings();
    const isPersonal = body.is_personal ? 1 : body.client_id ? 0 : 1;

    const result = db
      .prepare(
        `INSERT INTO tasks (
          client_id, parent_task_id, title, description, status, priority,
          assignee_id, deadline, reschedule_count, is_personal, is_meeting,
          telegram_remind_before_mins
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(
        body.client_id ?? null,
        body.parent_task_id ?? null,
        body.title.trim(),
        body.description ?? null,
        body.status ?? "todo",
        body.priority ?? "medium",
        body.assignee_id ?? settings.current_user_id,
        body.deadline ?? null,
        isPersonal,
        body.is_meeting ? 1 : 0,
        body.telegram_remind_before_mins ?? 60
      );

    const created = db
      .prepare(
        `SELECT t.*, c.name as client_name, tm.name as assignee_name, tm.avatar_color as assignee_color
         FROM tasks t
         LEFT JOIN clients c ON t.client_id = c.id
         LEFT JOIN team_members tm ON t.assignee_id = tm.id
         WHERE t.id = ?`
      )
      .get(result.lastInsertRowid);

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
