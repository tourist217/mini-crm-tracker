import { NextRequest, NextResponse } from "next/server";
import { getDb, parseClientRow } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT c.*,
                tm.name as responsible_name,
                tm.avatar_color as responsible_color,
                (SELECT COUNT(*) FROM tasks t WHERE t.client_id = c.id AND t.status != 'done' AND t.parent_task_id IS NULL) as active_tasks_count
         FROM clients c
         LEFT JOIN team_members tm ON c.responsible_id = tm.id
         ORDER BY c.updated_at DESC, c.id DESC`
      )
      .all() as Record<string, unknown>[];

    return NextResponse.json(rows.map(parseClientRow));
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

    if (!body.name || typeof body.name !== "string") {
      return NextResponse.json({ error: "Укажите название клиента" }, { status: 400 });
    }

    const result = db
      .prepare(
        `INSERT INTO clients (
          name, contact_name, email, phone, inn, website, socials,
          stage, responsible_id, last_commit, last_commit_at,
          crm_deal_url, crm_lead_url, crm_counterparty_url, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        body.name.trim(),
        body.contact_name ?? null,
        body.email ?? null,
        body.phone ?? null,
        body.inn ?? null,
        body.website ?? null,
        JSON.stringify(body.socials ?? {}),
        body.stage ?? "new",
        body.responsible_id ?? null,
        body.last_commit ?? null,
        body.last_commit ? new Date().toISOString() : null,
        body.crm_deal_url ?? null,
        body.crm_lead_url ?? null,
        body.crm_counterparty_url ?? null,
        body.notes ?? null
      );

    const created = db
      .prepare(
        `SELECT c.*, tm.name as responsible_name, tm.avatar_color as responsible_color
         FROM clients c
         LEFT JOIN team_members tm ON c.responsible_id = tm.id
         WHERE c.id = ?`
      )
      .get(result.lastInsertRowid) as Record<string, unknown>;

    return NextResponse.json(parseClientRow(created), { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
