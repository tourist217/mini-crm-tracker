import { NextRequest, NextResponse } from "next/server";
import type { SQLInputValue } from "node:sqlite";
import { getDb } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM tasks WHERE id = ?")
      .get(Number(id)) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
    }

    const fields: string[] = [];
    const values: SQLInputValue[] = [];

    const allowed = [
      "title",
      "description",
      "status",
      "priority",
      "assignee_id",
      "client_id",
      "is_personal",
      "is_meeting",
      "telegram_remind_before_mins",
      "telegram_reminded",
    ];

    for (const key of allowed) {
      if (key in body) {
        fields.push(`${key} = ?`);
        values.push((body[key] ?? null) as SQLInputValue);
      }
    }

    // Track deadline reschedules automatically when deadline changes
    if ("deadline" in body) {
      const prevDeadline = existing.deadline as string | null;
      const nextDeadline = body.deadline as string | null;
      fields.push("deadline = ?");
      values.push(nextDeadline);

      if (prevDeadline && nextDeadline && prevDeadline !== nextDeadline) {
        const nextCount = Number(existing.reschedule_count ?? 0) + 1;
        fields.push("reschedule_count = ?");
        values.push(nextCount);
        // Reset telegram reminder flag if deadline moved
        fields.push("telegram_reminded = 0");
      }
    }

    if ("reschedule_count" in body && !("deadline" in body)) {
      fields.push("reschedule_count = ?");
      values.push(Number(body.reschedule_count));
    }

    fields.push("updated_at = datetime('now')");
    values.push(Number(id));

    db.prepare(`UPDATE tasks SET ${fields.join(", ")} WHERE id = ?`).run(...values);

    const updated = db
      .prepare(
        `SELECT t.*, c.name as client_name, tm.name as assignee_name, tm.avatar_color as assignee_color
         FROM tasks t
         LEFT JOIN clients c ON t.client_id = c.id
         LEFT JOIN team_members tm ON t.assignee_id = tm.id
         WHERE t.id = ?`
      )
      .get(Number(id));

    return NextResponse.json(updated);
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
    db.prepare("DELETE FROM tasks WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
