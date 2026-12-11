import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { BpmContact } from "@/lib/types";

export async function GET() {
  try {
    const db = getDb();

    const contacts = db
      .prepare("SELECT * FROM bpm_contacts ORDER BY id ASC")
      .all() as unknown as BpmContact[];

    const contactsByAccount = contacts.reduce<Record<number, BpmContact[]>>((acc, c) => {
      if (!acc[c.account_id]) acc[c.account_id] = [];
      acc[c.account_id].push(c);
      return acc;
    }, {});

    const dealsRaw = db
      .prepare(
        `SELECT d.*,
                a.external_bpm_id as account_external_bpm_id,
                a.name as account_name,
                a.bpm_url as account_bpm_url,
                a.client_id as account_client_id
         FROM bpm_deals d
         LEFT JOIN bpm_accounts a ON d.account_id = a.id
         ORDER BY d.created_at DESC, d.id DESC`
      )
      .all() as Record<string, unknown>[];

    const deals = dealsRaw.map((d) => ({
      ...d,
      contacts: d.account_id ? contactsByAccount[Number(d.account_id)] ?? [] : [],
    }));

    const accountsRaw = db
      .prepare(
        `SELECT a.*,
                (SELECT COUNT(*) FROM bpm_deals d WHERE d.account_id = a.id) as deals_count,
                (SELECT COUNT(*) FROM bpm_contacts c WHERE c.account_id = a.id) as contacts_count
         FROM bpm_accounts a
         ORDER BY a.updated_at DESC, a.id DESC`
      )
      .all() as Record<string, unknown>[];

    const accounts = accountsRaw.map((a) => ({
      ...a,
      contacts: contactsByAccount[Number(a.id)] ?? [],
    }));

    return NextResponse.json({ deals, accounts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
