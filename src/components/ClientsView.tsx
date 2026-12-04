"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, UserPlus } from "lucide-react";
import { CLIENT_STAGES } from "@/lib/constants";
import type { Client, ClientStage, TeamMember } from "@/lib/types";
import { ClientWorkspace } from "./ClientWorkspace";
import { ModalDialog } from "./ModalDialog";

interface ClientsViewProps {
  clients: Client[];
  teamMembers: TeamMember[];
  rescheduleThreshold: number;
  selectedClientId: number | null;
  onSelectClient: (id: number | null) => void;
  onRefresh: () => void;
}

export function ClientsView({
  clients,
  teamMembers,
  rescheduleThreshold,
  selectedClientId,
  onSelectClient,
  onRefresh,
}: ClientsViewProps) {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [csmFilter, setCsmFilter] = useState<string>("all");
  const [newModalOpen, setNewModalOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newInn, setNewInn] = useState("");
  const [newStage, setNewStage] = useState<ClientStage>("new");
  const [newResponsible, setNewResponsible] = useState<number | "">(
    teamMembers[0]?.id ?? ""
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (stageFilter !== "all" && c.stage !== stageFilter) return false;
      if (csmFilter !== "all" && String(c.responsible_id ?? "") !== csmFilter)
        return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.contact_name ?? "").toLowerCase().includes(q) ||
        (c.inn ?? "").toLowerCase().includes(q) ||
        (c.last_commit ?? "").toLowerCase().includes(q)
      );
    });
  }, [clients, search, stageFilter, csmFilter]);

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        contact_name: newContact.trim() || null,
        phone: newPhone.trim() || null,
        email: newEmail.trim() || null,
        inn: newInn.trim() || null,
        stage: newStage,
        responsible_id: newResponsible ? Number(newResponsible) : null,
      }),
    });
    if (res.ok) {
      const created = (await res.json()) as Client;
      setNewName("");
      setNewContact("");
      setNewPhone("");
      setNewEmail("");
      setNewInn("");
      setNewModalOpen(false);
      onRefresh();
      onSelectClient(created.id);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      {/* Left: Client List */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Клиенты ({filteredClients.length})</h2>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Клиент
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени, ИНН, коммиту..."
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
          >
            <option value="all">Все стадии</option>
            {CLIENT_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={csmFilter}
            onChange={(e) => setCsmFilter(e.target.value)}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs"
          >
            <option value="all">Вся команда ЦСМ</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={String(m.id)}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-0.5">
          {filteredClients.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Клиенты не найдены
            </p>
          ) : (
            filteredClients.map((c) => {
              const stageMeta = CLIENT_STAGES.find((s) => s.id === c.stage);
              const selected = c.id === selectedClientId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectClient(c.id)}
                  className={`w-full rounded-[var(--radius-md)] border p-3 text-left transition ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">
                      {c.name}
                    </span>
                    {stageMeta && (
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          color: stageMeta.color,
                          backgroundColor: stageMeta.bg,
                        }}
                      >
                        {stageMeta.label}
                      </span>
                    )}
                  </div>
                  {c.last_commit && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {c.last_commit}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>{c.responsible_name || "Без ЦСМ"}</span>
                    <span>
                      Задач: <strong>{c.active_tasks_count ?? 0}</strong>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Client Workspace */}
      <div>
        {selectedClientId ? (
          <ClientWorkspace
            clientId={selectedClientId}
            teamMembers={teamMembers}
            rescheduleThreshold={rescheduleThreshold}
            onClientUpdated={onRefresh}
            onClientDeleted={() => {
              onSelectClient(null);
              onRefresh();
            }}
          />
        ) : (
          <div className="flex h-72 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
            <p className="text-sm font-medium">Выберите клиента слева</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Откроется карточка, задачи, история переписки, звонки и последний коммит.
            </p>
          </div>
        )}
      </div>

      {/* Create Client Modal */}
      <ModalDialog
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Новый клиент"
      >
        <form onSubmit={handleCreateClient} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Название компании / Имя *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ООО «Ромашка»"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Контактное лицо
              </label>
              <input
                type="text"
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Телефон
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Почта
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                ИНН
              </label>
              <input
                type="text"
                value={newInn}
                onChange={(e) => setNewInn(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Стадия
              </label>
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as ClientStage)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {CLIENT_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Ответственный ЦСМ
              </label>
              <select
                value={newResponsible}
                onChange={(e) =>
                  setNewResponsible(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                <option value="">Не назначен</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)]"
            >
              <UserPlus className="h-4 w-4" />
              Создать клиента
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
