import { NextRequest, NextResponse } from "next/server";
import type { SQLInputValue } from "node:sqlite";
import { getDb, parseClientRow } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const row = db
      .prepare(
        `SELECT c.*, tm.name as responsible_name, tm.avatar_color as responsible_color
         FROM clients c
         LEFT JOIN team_members tm ON c.responsible_id = tm.id
         WHERE c.id = ?`
      )
      .get(Number(id)) as Record<string, unknown> | undefined;

    if (!row) {
      return NextResponse.json({ error: "Клиент не найден" }, { status: 404 });
    }

    const tasks = db
      .prepare(
        `SELECT t.*, tm.name as assignee_name, tm.avatar_color as assignee_color
         FROM tasks t
         LEFT JOIN team_members tm ON t.assignee_id = tm.id
         WHERE t.client_id = ?
         ORDER BY CASE WHEN t.status = 'done' THEN 1 ELSE 0 END, t.deadline ASC NULLS LAST, t.id DESC`
      )
      .all(Number(id));

    const messages = db
      .prepare(
        `SELECT * FROM chat_messages WHERE client_id = ? ORDER BY created_at ASC, id ASC`
      )
      .all(Number(id));

    const calls = db
      .prepare(
        `SELECT * FROM call_records WHERE client_id = ? ORDER BY created_at DESC, id DESC`
      )
      .all(Number(id))
      .map((c) => {
        const rec = c as Record<string, unknown>;
        return {
          ...rec,
          audio_url: rec.audio_filename
            ? `/api/uploads/calls/${encodeURIComponent(String(rec.audio_filename))}`
            : null,
        };
      });

    const clientNotes = db
      .prepare(
        `SELECT * FROM client_notes WHERE client_id = ? ORDER BY updated_at DESC, id DESC`
      )
      .all(Number(id));

    return NextResponse.json({
      client: parseClientRow(row),
      tasks,
      messages,
      calls,
      client_notes: clientNotes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM clients WHERE id = ?")
      .get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Клиент не найден" }, { status: 404 });
    }

    const fields: string[] = [];
    const values: SQLInputValue[] = [];

    const allowed = [
      "name",
      "contact_name",
      "email",
      "phone",
      "inn",
      "website",
      "stage",
      "responsible_id",
      "last_commit",
      "crm_deal_url",
      "crm_lead_url",
      "crm_counterparty_url",
      "notes",
    ];

    for (const key of allowed) {
      if (key in body) {
        fields.push(`${key} = ?`);
        values.push((body[key] ?? null) as SQLInputValue);
      }
    }

    if ("socials" in body) {
      fields.push("socials = ?");
      values.push(JSON.stringify(body.socials ?? {}));
    }

    if ("last_commit" in body && body.last_commit !== existing.last_commit) {
      fields.push("last_commit_at = ?");
      values.push(new Date().toISOString());
    }

    fields.push("updated_at = datetime('now')");
    values.push(Number(id));

    db.prepare(`UPDATE clients SET ${fields.join(", ")} WHERE id = ?`).run(...values);

    const updated = db
      .prepare(
        `SELECT c.*, tm.name as responsible_name, tm.avatar_color as responsible_color
         FROM clients c
         LEFT JOIN team_members tm ON c.responsible_id = tm.id
         WHERE c.id = ?`
      )
      .get(Number(id)) as Record<string, unknown>;

    return NextResponse.json(parseClientRow(updated));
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
    db.prepare("DELETE FROM clients WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
