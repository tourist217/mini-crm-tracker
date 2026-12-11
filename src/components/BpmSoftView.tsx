"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightCircle,
  Briefcase,
  Building2,
  Check,
  ExternalLink,
  FileJson,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  BpmAccount,
  BpmDeal,
  BpmImportPreviewRow,
} from "@/lib/types";
import { ModalDialog } from "./ModalDialog";

interface BpmSoftViewProps {
  onOpenClientInTracker: (clientId: number) => void;
  onRefreshClients: () => void;
}

interface PreviewStats {
  totalDeals: number;
  newDeals: number;
  updatedDeals: number;
  newAccounts: number;
  updatedAccounts: number;
}

export function BpmSoftView({
  onOpenClientInTracker,
  onRefreshClients,
}: BpmSoftViewProps) {
  const [deals, setDeals] = useState<BpmDeal[]>([]);
  const [accounts, setAccounts] = useState<BpmAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<"deals" | "accounts">("deals");
  const [search, setSearch] = useState("");
  const [selectedDealId, setSelectedDealId] = useState<number | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);

  // Import JSON Modal
  const [importOpen, setImportOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [previewStats, setPreviewStats] = useState<PreviewStats | null>(null);
  const [previewRows, setPreviewRows] = useState<BpmImportPreviewRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // Contacts Modal
  const [contactsOpen, setContactsOpen] = useState(false);
  const [contactTab, setContactTab] = useState<"single" | "bulk">("single");
  const [targetAccountId, setTargetAccountId] = useState<string>("");
  const [targetExternalId, setTargetExternalId] = useState<string>("");
  const [cName, setCName] = useState("");
  const [cPos, setCPos] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [contactMsg, setContactMsg] = useState<string | null>(null);

  const loadBpmData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bpm/deals");
      if (!res.ok) return;
      const data = await res.json();
      const dList = (data.deals ?? []) as BpmDeal[];
      const aList = (data.accounts ?? []) as BpmAccount[];
      setDeals(dList);
      setAccounts(aList);
      setSelectedDealId((prev) =>
        prev && dList.some((d) => d.id === prev) ? prev : dList[0]?.id ?? null
      );
      setSelectedAccountId((prev) =>
        prev && aList.some((a) => a.id === prev) ? prev : aList[0]?.id ?? null
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBpmData();
  }, [loadBpmData]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deals;
    return deals.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.account_name ?? "").toLowerCase().includes(q) ||
        (d.product_name ?? "").toLowerCase().includes(q) ||
        (d.stage_name ?? "").toLowerCase().includes(q) ||
        (d.owner_name ?? "").toLowerCase().includes(q)
    );
  }, [deals, search]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.external_bpm_id.toLowerCase().includes(q)
    );
  }, [accounts, search]);

  const selectedDeal = deals.find((d) => d.id === selectedDealId) ?? null;
  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) ?? null;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    setPreviewStats(null);
    setPreviewRows([]);
    setImportError(null);
  }

  async function runPreview() {
    setImportError(null);
    setImporting(true);
    try {
      const res = await fetch("/api/bpm/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonText, preview: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Ошибка разбора JSON");
        setPreviewStats(null);
        setPreviewRows([]);
      } else {
        setPreviewStats(data.stats);
        setPreviewRows(data.rows ?? []);
      }
    } finally {
      setImporting(false);
    }
  }

  async function runImport() {
    setImportError(null);
    setImporting(true);
    try {
      const res = await fetch("/api/bpm/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonText, preview: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Ошибка импорта");
      } else {
        setImportOpen(false);
        setJsonText("");
        setPreviewStats(null);
        setPreviewRows([]);
        loadBpmData();
      }
    } finally {
      setImporting(false);
    }
  }

  function openContactModalForAccount(accountId?: number | null) {
    setTargetAccountId(accountId ? String(accountId) : accounts[0] ? String(accounts[0].id) : "");
    setTargetExternalId("");
    setContactMsg(null);
    setContactsOpen(true);
  }

  async function handleAddSingleContact(e: React.FormEvent) {
    e.preventDefault();
    setContactMsg(null);
    const res = await fetch("/api/bpm/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account_id: targetAccountId ? Number(targetAccountId) : undefined,
        account_external_bpm_id: targetExternalId.trim() || undefined,
        full_name: cName,
        position: cPos,
        phone: cPhone,
        email: cEmail,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setContactMsg(data.error || "Ошибка добавления");
      return;
    }
    setCName("");
    setCPos("");
    setCPhone("");
    setCEmail("");
    setContactMsg("Контакт добавлен и привязан к контрагенту!");
    loadBpmData();
  }

  async function handleBulkContacts(e: React.FormEvent) {
    e.preventDefault();
    setContactMsg(null);
    if (!bulkText.trim()) return;

    let contactsPayload: Record<string, unknown>[] = [];
    const trimmed = bulkText.trim();

    if (trimmed.startsWith("[")) {
      try {
        const arr = JSON.parse(trimmed);
        if (Array.isArray(arr)) {
          contactsPayload = arr.map((item) => ({
            account_id: targetAccountId ? Number(targetAccountId) : undefined,
            account_external_bpm_id:
              item.account_external_bpm_id ||
              item.AccountId ||
              targetExternalId.trim() ||
              undefined,
            full_name: item.full_name || item.Name || item.name || "",
            position: item.position || item.JobTitle || null,
            phone: item.phone || item.Phone || null,
            email: item.email || item.Email || null,
          }));
        }
      } catch {
        setContactMsg("Невалидный JSON-массив контактов");
        return;
      }
    } else {
      // Parse lines: ФИО | Должность | Телефон | Email (separated by | ; or tab)
      const lines = trimmed.split("\n").map((l) => l.trim()).filter(Boolean);
      contactsPayload = lines.map((line) => {
        const parts = line.split(/[|;\t]/).map((p) => p.trim());
        return {
          account_id: targetAccountId ? Number(targetAccountId) : undefined,
          account_external_bpm_id: targetExternalId.trim() || undefined,
          full_name: parts[0] ?? "",
          position: parts[1] || null,
          phone: parts[2] || null,
          email: parts[3] || null,
        };
      });
    }

    const res = await fetch("/api/bpm/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contacts: contactsPayload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setContactMsg(data.error || "Ошибка массового импорта");
      return;
    }
    setBulkText("");
    setContactMsg(`Импортировано контактов: ${data.added}`);
    loadBpmData();
  }

  async function deleteContact(contactId: number) {
    await fetch(`/api/bpm/contacts/${contactId}`, { method: "DELETE" });
    loadBpmData();
  }

  async function syncToClientTracker(dealId: number) {
    const res = await fetch(`/api/bpm/deals/${dealId}/sync-client`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      onRefreshClients();
      loadBpmData();
      if (data.client_id) {
        onOpenClientInTracker(data.client_id);
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-[var(--radius-sm)] bg-[var(--accent-soft)] p-2 text-[var(--accent)]">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">BPMSoft: Сделки, Контрагенты и Контакты</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Импорт из JSON <code className="rounded bg-[var(--bg-elevated)] px-1">SelectQuery</code> без дублей и с прямыми ссылками в BPMSoft
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openContactModalForAccount(selectedDeal?.account_id)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium hover:border-[var(--accent)]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
            Контакты ({accounts.reduce((s, a) => s + (a.contacts_count ?? 0), 0)})
          </button>
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setPreviewStats(null);
              setPreviewRows([]);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
          >
            <FileJson className="h-3.5 w-3.5" />
            Импорт из BPMSoft
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* Left List */}
        <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => setMode("deals")}
              className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition ${
                mode === "deals"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Сделки ({deals.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("accounts")}
              className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition ${
                mode === "accounts"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Контрагенты ({accounts.length})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по сделке, контрагенту, стадии..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Загрузка...
            </p>
          ) : mode === "deals" ? (
            <div className="max-h-[68vh] space-y-2 overflow-y-auto pr-0.5">
              {filteredDeals.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                  Сделок пока нет. Нажмите «Импорт из BPMSoft».
                </p>
              ) : (
                filteredDeals.map((d) => {
                  const active = d.id === selectedDealId;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDealId(d.id)}
                      className={`w-full rounded-[var(--radius-md)] border p-3 text-left transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold">{d.title}</span>
                        <span className="shrink-0 text-xs font-semibold text-[var(--accent)]">
                          {Number(d.amount ?? 0).toFixed(2)} ₽
                        </span>
                      </div>
                      {d.account_name && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <Building2 className="h-3 w-3" />
                          {d.account_name}
                        </div>
                      )}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-secondary)]">
                        <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-medium">
                          {d.stage_name || "Без стадии"}
                        </span>
                        <span>Контактов: {d.contacts?.length ?? 0}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="max-h-[68vh] space-y-2 overflow-y-auto pr-0.5">
              {filteredAccounts.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                  Контрагентов пока нет.
                </p>
              ) : (
                filteredAccounts.map((a) => {
                  const active = a.id === selectedAccountId;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedAccountId(a.id)}
                      className={`w-full rounded-[var(--radius-md)] border p-3 text-left transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]/50"
                      }`}
                    >
                      <div className="text-sm font-semibold">{a.name}</div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>Сделок: {a.deals_count ?? 0}</span>
                        <span>Контактов: {a.contacts_count ?? 0}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div>
          {mode === "deals" && selectedDeal ? (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{selectedDeal.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      {selectedDeal.stage_name && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
                          {selectedDeal.stage_name}
                        </span>
                      )}
                      {selectedDeal.product_name && (
                        <span>Продукт: <strong>{selectedDeal.product_name}</strong></span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={selectedDeal.bpm_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Открыть в BPMSoft
                    </a>
                    <button
                      type="button"
                      onClick={() => syncToClientTracker(selectedDeal.id)}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {selectedDeal.account_client_id
                        ? "Открыть в Трекере клиентов"
                        : "Создать клиента в Трекере"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3">
                    <div className="text-[11px] text-[var(--text-secondary)]">Сумма</div>
                    <div className="mt-0.5 text-sm font-bold">
                      {Number(selectedDeal.amount ?? 0).toFixed(2)} ₽
                    </div>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3">
                    <div className="text-[11px] text-[var(--text-secondary)]">Ответственный</div>
                    <div className="mt-0.5 text-sm font-medium">
                      {selectedDeal.owner_name || "Не указан"}
                    </div>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3">
                    <div className="text-[11px] text-[var(--text-secondary)]">Дата создания</div>
                    <div className="mt-0.5 text-sm font-medium">
                      {new Date(selectedDeal.created_at).toLocaleString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3">
                    <div className="text-[11px] text-[var(--text-secondary)]">Контрагент</div>
                    {selectedDeal.account_name ? (
                      <div className="mt-0.5 flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-medium">
                          {selectedDeal.account_name}
                        </span>
                        {selectedDeal.account_bpm_url && (
                          <a
                            href={selectedDeal.account_bpm_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Открыть контрагента в BPMSoft"
                            className="shrink-0 text-[var(--accent)] hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-sm text-[var(--text-secondary)]">—</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Linked Account Contacts */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[var(--accent)]" />
                    <h3 className="text-sm font-bold">
                      Контакты контрагента ({selectedDeal.contacts?.length ?? 0})
                    </h3>
                  </div>
                  {selectedDeal.account_id && (
                    <button
                      type="button"
                      onClick={() => openContactModalForAccount(selectedDeal.account_id)}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-contrast)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Добавить контакт
                    </button>
                  )}
                </div>

                {!selectedDeal.contacts || selectedDeal.contacts.length === 0 ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
                    У этого контрагента пока нет контактов. Нажмите «Добавить контакт», и они автоматически подтянутся во все сделки этого контрагента.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {selectedDeal.contacts.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                      >
                        <div className="space-y-1 text-xs">
                          <div className="text-sm font-semibold">{c.full_name}</div>
                          {c.position && (
                            <div className="text-[var(--text-secondary)]">{c.position}</div>
                          )}
                          {c.phone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="h-3 w-3 text-[var(--accent)]" />
                              <span>{c.phone}</span>
                            </div>
                          )}
                          {c.email && (
                            <div className="flex items-center gap-1.5">
                              <Mail className="h-3 w-3 text-[var(--accent)]" />
                              <span>{c.email}</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteContact(c.id)}
                          className="rounded p-1 text-[var(--text-secondary)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : mode === "accounts" && selectedAccount ? (
            <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">{selectedAccount.name}</h2>
                  <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                    BPMSoft ID: {selectedAccount.external_bpm_id}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a
                    href={selectedAccount.bpm_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Открыть в BPMSoft
                  </a>
                  <button
                    type="button"
                    onClick={() => openContactModalForAccount(selectedAccount.id)}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Контакт
                  </button>
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Контакты ({selectedAccount.contacts?.length ?? 0})
                </h3>
                {!selectedAccount.contacts || selectedAccount.contacts.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">Контактов пока нет.</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {selectedAccount.contacts.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold">{c.full_name}</div>
                          {c.position && <div className="text-[var(--text-secondary)]">{c.position}</div>}
                          {c.phone && <div>{c.phone}</div>}
                          {c.email && <div>{c.email}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteContact(c.id)}
                          className="text-[var(--text-secondary)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-72 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm font-medium">Нет выбранной сделки или контрагента</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Нажмите «Импорт из BPMSoft» сверху, чтобы загрузить выгрузку JSON (SelectQuery).
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Import from BPMSoft Modal */}
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Импорт из BPMSoft (JSON SelectQuery)"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-secondary)]">
              Вставьте сырой JSON ответа <code className="rounded bg-[var(--bg-elevated)] px-1">SelectQuery</code> (ключ <code className="rounded bg-[var(--bg-elevated)] px-1">rows</code> или массив объектов) либо выберите файл.
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]">
              <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
              Загрузить .json
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={7}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setPreviewStats(null);
            }}
            placeholder='{"rows": [{"Id": "...", "Title": "...", "Account": {"value": "...", "displayValue": "..."}}]}'
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono text-xs outline-none focus:border-[var(--accent)]"
          />

          {importError && (
            <div className="rounded-[var(--radius-sm)] border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-500">
              {importError}
            </div>
          )}

          {previewStats && (
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="flex flex-wrap gap-2 text-xs font-medium">
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-600 dark:text-emerald-400">
                  Новых сделок: {previewStats.newDeals}
                </span>
                <span className="rounded-full bg-blue-500/15 px-2.5 py-1 text-blue-600 dark:text-blue-400">
                  Обновлений сделок: {previewStats.updatedDeals}
                </span>
                <span className="rounded-full bg-purple-500/15 px-2.5 py-1 text-purple-600 dark:text-purple-400">
                  Новых контрагентов: {previewStats.newAccounts}
                </span>
                <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-secondary)]">
                  Обновлений контрагентов: {previewStats.updatedAccounts}
                </span>
              </div>

              <div className="max-h-56 overflow-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-2.5 py-2">Действие</th>
                      <th className="px-2.5 py-2">Сделка</th>
                      <th className="px-2.5 py-2">Контрагент</th>
                      <th className="px-2.5 py-2">Стадия</th>
                      <th className="px-2.5 py-2">Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => (
                      <tr
                        key={r.external_bpm_id}
                        className="border-b border-[var(--border-subtle)] last:border-0"
                      >
                        <td className="px-2.5 py-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              r.deal_action === "create"
                                ? "bg-emerald-500/15 text-emerald-600"
                                : "bg-blue-500/15 text-blue-600"
                            }`}
                          >
                            {r.deal_action === "create" ? "Новая" : "Обновить"}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 font-medium">{r.title}</td>
                        <td className="px-2.5 py-1.5 text-[var(--text-secondary)]">
                          {r.account_name || "—"}
                        </td>
                        <td className="px-2.5 py-1.5">{r.stage_name || "—"}</td>
                        <td className="px-2.5 py-1.5">{r.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={!jsonText.trim() || importing}
              onClick={runPreview}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium hover:border-[var(--accent)] disabled:opacity-50"
            >
              Показать превью
            </button>
            <button
              type="button"
              disabled={!jsonText.trim() || importing}
              onClick={runImport}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {importing ? "Импорт..." : "Импортировать в CRM"}
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Contacts Add / Bulk Import Modal */}
      <ModalDialog
        open={contactsOpen}
        onClose={() => setContactsOpen(false)}
        title="Контакты контрагента"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Контрагент из списка
              </label>
              <select
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
              >
                <option value="">Выбрать контрагента...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Или ID контрагента (Account.value)
              </label>
              <input
                type="text"
                value={targetExternalId}
                onChange={(e) => setTargetExternalId(e.target.value)}
                placeholder="91e66835-705d-..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex gap-1.5 border-b border-[var(--border-subtle)] pb-2">
            <button
              type="button"
              onClick={() => setContactTab("single")}
              className={`rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium ${
                contactTab === "single"
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              }`}
            >
              Один контакт
            </button>
            <button
              type="button"
              onClick={() => setContactTab("bulk")}
              className={`rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium ${
                contactTab === "bulk"
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              }`}
            >
              Массовая вставка
            </button>
          </div>

          {contactTab === "single" ? (
            <form onSubmit={handleAddSingleContact} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    ФИО *
                  </label>
                  <input
                    type="text"
                    required
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Иванов Иван Иванович"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    Должность
                  </label>
                  <input
                    type="text"
                    value={cPos}
                    onChange={(e) => setCPos(e.target.value)}
                    placeholder="Директор"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    Телефон
                  </label>
                  <input
                    type="text"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    placeholder="+7 (999) 000-00-00"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    placeholder="ivanov@company.ru"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Добавить контакт
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBulkContacts} className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Вставьте строки в формате <code className="rounded bg-[var(--bg-elevated)] px-1">ФИО | Должность | Телефон | Email</code> (разделитель <code className="rounded bg-[var(--bg-elevated)] px-1">|</code>, <code className="rounded bg-[var(--bg-elevated)] px-1">;</code> или Tab из Excel) либо JSON-массив.
              </p>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"Иванов Иван | Директор | +79991112233 | ivan@mail.ru\nПетрова Анна | Бухгалтер | +79994445566 | anna@mail.ru"}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Импортировать контакты
                </button>
              </div>
            </form>
          )}

          {contactMsg && (
            <div className="rounded-[var(--radius-sm)] bg-[var(--accent-soft)] p-2.5 text-xs font-medium text-[var(--accent)]">
              {contactMsg}
            </div>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
