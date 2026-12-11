export const BPMSOFT_BASE_URL = "https://bpmsoft.k8s.infraprod.platops.ru";

export function buildDealUrl(id: string): string {
  return `${BPMSOFT_BASE_URL}/Nui/ViewModule.aspx#CardModuleV2/OpportunityPageV2/edit/${encodeURIComponent(
    id.trim()
  )}`;
}

export function buildAccountUrl(accountId: string): string {
  return `${BPMSOFT_BASE_URL}/Nui/ViewModule.aspx#CardModuleV2/AccountPageV2/edit/${encodeURIComponent(
    accountId.trim()
  )}`;
}

export interface BpmLookupValue {
  value?: string;
  displayValue?: string;
}

export interface RawBpmRow {
  Id?: string;
  Title?: string;
  CreatedOn?: string;
  Account?: BpmLookupValue | string | null;
  plat_supp_sales_sales_Product?: BpmLookupValue | string | null;
  Contact?: BpmLookupValue | string | null;
  Stage?: BpmLookupValue | string | null;
  Amount?: number | string | null;
  Owner?: BpmLookupValue | string | null;
}

export interface ParsedBpmRow {
  external_bpm_id: string;
  title: string;
  created_at: string;
  account_external_id: string | null;
  account_name: string | null;
  account_bpm_url: string | null;
  product_id: string | null;
  product_name: string | null;
  stage_id: string | null;
  stage_name: string | null;
  amount: number;
  owner_id: string | null;
  owner_name: string | null;
  bpm_url: string;
  contact_name: string | null;
}

function readLookup(field: BpmLookupValue | string | null | undefined): {
  id: string | null;
  name: string | null;
} {
  if (!field || typeof field === "string") {
    return { id: null, name: typeof field === "string" && field.trim() ? field.trim() : null };
  }
  return {
    id: field.value ? String(field.value).trim() : null,
    name: field.displayValue ? String(field.displayValue).trim() : null,
  };
}

export function parseBpmSelectQuery(input: unknown): ParsedBpmRow[] {
  let rows: unknown[] = [];

  if (Array.isArray(input)) {
    rows = input;
  } else if (input && typeof input === "object") {
    const obj = input as Record<string, unknown>;
    if (Array.isArray(obj.rows)) {
      rows = obj.rows;
    } else if (obj.Id) {
      rows = [obj];
    } else {
      throw new Error("Ожидается JSON-объект с массивом rows или массив сделок");
    }
  } else {
    throw new Error("Некорректный формат JSON");
  }

  const parsed: ParsedBpmRow[] = [];

  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const raw = item as RawBpmRow;
    const id = raw.Id ? String(raw.Id).trim() : "";
    if (!id) continue;

    const account = readLookup(raw.Account);
    const product = readLookup(raw.plat_supp_sales_sales_Product);
    const stage = readLookup(raw.Stage);
    const owner = readLookup(raw.Owner);
    const contact = readLookup(raw.Contact);

    const amountNum = Number(raw.Amount ?? 0);
    const amount = Number.isFinite(amountNum) ? Number(amountNum.toFixed(2)) : 0;

    parsed.push({
      external_bpm_id: id,
      title: raw.Title ? String(raw.Title).trim() : "Без названия",
      created_at: raw.CreatedOn ? String(raw.CreatedOn) : new Date().toISOString(),
      account_external_id: account.id,
      account_name: account.name,
      account_bpm_url: account.id ? buildAccountUrl(account.id) : null,
      product_id: product.id,
      product_name: product.name,
      stage_id: stage.id,
      stage_name: stage.name,
      amount,
      owner_id: owner.id,
      owner_name: owner.name,
      bpm_url: buildDealUrl(id),
      contact_name: contact.name,
    });
  }

  return parsed;
}
