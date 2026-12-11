import { NextRequest, NextResponse } from "next/server";
import { parseBpmSelectQuery } from "@/lib/bpmsoft";
import { getDb } from "@/lib/db";
import type { BpmImportPreviewRow } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const previewOnly = Boolean(body.preview);

    let jsonPayload: unknown = body.payload;
    if (typeof body.jsonText === "string") {
      try {
        jsonPayload = JSON.parse(body.jsonText);
      } catch {
        return NextResponse.json(
          { error: "Невалидный JSON. Проверьте синтаксис выгрузки." },
          { status: 400 }
        );
      }
    }

    const parsedRows = parseBpmSelectQuery(jsonPayload);
    if (parsedRows.length === 0) {
      return NextResponse.json(
        { error: "В JSON не найдено ни одной сделки с полем Id" },
        { status: 400 }
      );
    }

    const db = getDb();

    const existingDeals = new Set(
      (
        db.prepare("SELECT external_bpm_id FROM bpm_deals").all() as {
          external_bpm_id: string;
        }[]
      ).map((r) => r.external_bpm_id)
    );

    const existingAccounts = new Set(
      (
        db.prepare("SELECT external_bpm_id FROM bpm_accounts").all() as {
          external_bpm_id: string;
        }[]
      ).map((r) => r.external_bpm_id)
    );

    const seenAccountsInBatch = new Set<string>();
    const previewRows: BpmImportPreviewRow[] = parsedRows.map((r) => {
      const dealAction = existingDeals.has(r.external_bpm_id) ? "update" : "create";
      let accountAction: "create" | "update" | "none" = "none";
      if (r.account_external_id) {
        if (
          existingAccounts.has(r.account_external_id) ||
          seenAccountsInBatch.has(r.account_external_id)
        ) {
          accountAction = "update";
        } else {
          accountAction = "create";
          seenAccountsInBatch.add(r.account_external_id);
        }
      }
      return {
        external_bpm_id: r.external_bpm_id,
        title: r.title,
        created_at: r.created_at,
        account_external_id: r.account_external_id,
        account_name: r.account_name,
        account_bpm_url: r.account_bpm_url,
        product_id: r.product_id,
        product_name: r.product_name,
        stage_id: r.stage_id,
        stage_name: r.stage_name,
        amount: r.amount,
        owner_id: r.owner_id,
        owner_name: r.owner_name,
        bpm_url: r.bpm_url,
        deal_action: dealAction,
        account_action: accountAction,
      };
    });

    const stats = {
      totalDeals: previewRows.length,
      newDeals: previewRows.filter((r) => r.deal_action === "create").length,
      updatedDeals: previewRows.filter((r) => r.deal_action === "update").length,
      newAccounts: previewRows.filter((r) => r.account_action === "create").length,
      updatedAccounts: new Set(
        previewRows
          .filter((r) => r.account_action === "update" && r.account_external_id)
          .map((r) => r.account_external_id)
      ).size,
    };

    if (previewOnly) {
      return NextResponse.json({ stats, rows: previewRows });
    }

    const upsertAccount = db.prepare(`
      INSERT INTO bpm_accounts (external_bpm_id, name, bpm_url, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(external_bpm_id) DO UPDATE SET
        name = excluded.name,
        bpm_url = excluded.bpm_url,
        updated_at = datetime('now')
    `);

    const getAccountId = db.prepare(
      `SELECT id FROM bpm_accounts WHERE external_bpm_id = ?`
    );

    const upsertDeal = db.prepare(`
      INSERT INTO bpm_deals (
        external_bpm_id, title, created_at, account_id,
        product_id, product_name, stage_id, stage_name,
        amount, owner_id, owner_name, bpm_url, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(external_bpm_id) DO UPDATE SET
        title = excluded.title,
        created_at = excluded.created_at,
        account_id = excluded.account_id,
        product_id = excluded.product_id,
        product_name = excluded.product_name,
        stage_id = excluded.stage_id,
        stage_name = excluded.stage_name,
        amount = excluded.amount,
        owner_id = excluded.owner_id,
        owner_name = excluded.owner_name,
        bpm_url = excluded.bpm_url,
        updated_at = datetime('now')
    `);

    const insertContactIfMissing = db.prepare(`
      INSERT INTO bpm_contacts (account_id, full_name)
      SELECT ?, ?
      WHERE NOT EXISTS (
        SELECT 1 FROM bpm_contacts WHERE account_id = ? AND full_name = ?
      )
    `);

    db.exec("BEGIN");
    try {
      for (const r of parsedRows) {
        let accountId: number | null = null;
        if (r.account_external_id && r.account_bpm_url) {
          upsertAccount.run(
            r.account_external_id,
            r.account_name || "Контрагент",
            r.account_bpm_url
          );
          const accRow = getAccountId.get(r.account_external_id) as
            | { id: number }
            | undefined;
          accountId = accRow?.id ?? null;
        }

        upsertDeal.run(
          r.external_bpm_id,
          r.title,
          r.created_at,
          accountId,
          r.product_id,
          r.product_name,
          r.stage_id,
          r.stage_name,
          r.amount,
          r.owner_id,
          r.owner_name,
          r.bpm_url
        );

        if (accountId && r.contact_name) {
          insertContactIfMissing.run(
            accountId,
            r.contact_name,
            accountId,
            r.contact_name
          );
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import error" },
      { status: 400 }
    );
  }
}
