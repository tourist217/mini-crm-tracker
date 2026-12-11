import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

interface ContactInput {
  account_id?: number;
  account_external_bpm_id?: string;
  full_name: string;
  position?: string | null;
  phone?: string | null;
  email?: string | null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const items: ContactInput[] = Array.isArray(body.contacts)
      ? body.contacts
      : [body];

    const db = getDb();
    const findAccountByExternal = db.prepare(
      `SELECT id FROM bpm_accounts WHERE external_bpm_id = ?`
    );
    const insertContact = db.prepare(
      `INSERT INTO bpm_contacts (account_id, full_name, position, phone, email)
       VALUES (?, ?, ?, ?, ?)`
    );

    let added = 0;
    const skipped: string[] = [];

    db.exec("BEGIN");
    try {
      for (const item of items) {
        const fullName = item.full_name?.trim();
        if (!fullName) continue;

        let accountId = item.account_id ? Number(item.account_id) : null;
        if (!accountId && item.account_external_bpm_id) {
          const acc = findAccountByExternal.get(
            item.account_external_bpm_id.trim()
          ) as { id: number } | undefined;
          accountId = acc?.id ?? null;
        }

        if (!accountId) {
          skipped.push(fullName);
          continue;
        }

        insertContact.run(
          accountId,
          fullName,
          item.position?.trim() || null,
          item.phone?.trim() || null,
          item.email?.trim() || null
        );
        added += 1;
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    if (added === 0 && skipped.length > 0) {
      return NextResponse.json(
        { error: "Не найден контрагент для привязки контактов" },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, added, skipped }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
