import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();

    const deal = db
      .prepare(
        `SELECT d.*, a.id as acc_id, a.name as acc_name, a.bpm_url as acc_url, a.client_id as acc_client_id
         FROM bpm_deals d
         LEFT JOIN bpm_accounts a ON d.account_id = a.id
         WHERE d.id = ?`
      )
      .get(Number(id)) as
      | {
          id: number;
          title: string;
          bpm_url: string;
          product_name: string | null;
          stage_name: string | null;
          acc_id: number | null;
          acc_name: string | null;
          acc_url: string | null;
          acc_client_id: number | null;
        }
      | undefined;

    if (!deal) {
      return NextResponse.json({ error: "Сделка не найдена" }, { status: 404 });
    }

    if (deal.acc_client_id) {
      db.prepare(`UPDATE clients SET crm_deal_url = ?, updated_at = datetime('now') WHERE id = ?`).run(
        deal.bpm_url,
        deal.acc_client_id
      );
      return NextResponse.json({ client_id: deal.acc_client_id, created: false });
    }

    const firstContact = deal.acc_id
      ? (db
          .prepare(`SELECT * FROM bpm_contacts WHERE account_id = ? ORDER BY id ASC LIMIT 1`)
          .get(deal.acc_id) as
          | { full_name: string; phone: string | null; email: string | null }
          | undefined)
      : undefined;

    const clientName = deal.acc_name || deal.title;
    const res = db
      .prepare(
        `INSERT INTO clients (
          name, contact_name, email, phone, stage,
          crm_deal_url, crm_counterparty_url, notes
        ) VALUES (?, ?, ?, ?, 'new', ?, ?, ?)`
      )
      .run(
        clientName,
        firstContact?.full_name ?? null,
        firstContact?.email ?? null,
        firstContact?.phone ?? null,
        deal.bpm_url,
        deal.acc_url ?? null,
        [deal.product_name ? `Продукт: ${deal.product_name}` : null, deal.stage_name ? `Стадия BPMSoft: ${deal.stage_name}` : null]
          .filter(Boolean)
          .join("\n") || null
      );

    const clientId = Number(res.lastInsertRowid);
    if (deal.acc_id) {
      db.prepare(`UPDATE bpm_accounts SET client_id = ? WHERE id = ?`).run(
        clientId,
        deal.acc_id
      );
    }

    return NextResponse.json({ client_id: clientId, created: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync error" },
      { status: 500 }
    );
  }
}
