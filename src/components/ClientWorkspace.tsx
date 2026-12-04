"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Check,
  ExternalLink,
  Globe,
  Languages,
  Mail,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { CLIENT_STAGES } from "@/lib/constants";
import type {
  CallRecord,
  ChatMessage,
  Client,
  ClientNote,
  ClientStage,
  Task,
  TeamMember,
} from "@/lib/types";
import { CallWindowModal } from "./CallWindowModal";
import { ClientBriefModal } from "./ClientBriefModal";
import { ModalDialog } from "./ModalDialog";
import { TaskListPanel } from "./TaskListPanel";

interface ClientWorkspaceProps {
  clientId: number;
  teamMembers: TeamMember[];
  rescheduleThreshold: number;
  onClientUpdated: () => void;
  onClientDeleted: () => void;
}

type TabId = "tasks" | "notes" | "card" | "chat" | "calls";

export function ClientWorkspace({
  clientId,
  teamMembers,
  rescheduleThreshold,
  onClientUpdated,
  onClientDeleted,
}: ClientWorkspaceProps) {
  const [client, setClient] = useState<Client | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabId>("tasks");

  const [lastCommitDraft, setLastCommitDraft] = useState("");
  const [commitSaved, setCommitSaved] = useState(false);

  const [clientNotes, setClientNotes] = useState<ClientNote[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [activeNote, setActiveNote] = useState<ClientNote | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState("");
  const [editNoteContent, setEditNoteContent] = useState("");

  const [cardDraft, setCardDraft] = useState<Partial<Client>>({});
  const [cardSaved, setCardSaved] = useState(false);

  const [msgText, setMsgText] = useState("");
  const [msgSource, setMsgSource] = useState<"telegram" | "whatsapp" | "manual">("telegram");
  const [msgDirection, setMsgDirection] = useState<"in" | "out">("out");

  const [callModalOpen, setCallModalOpen] = useState(false);
  const [briefModalOpen, setBriefModalOpen] = useState(false);
  const [transcribingId, setTranscribingId] = useState<number | null>(null);
  const [callActionMsg, setCallActionMsg] = useState<string | null>(null);

  async function loadDetails() {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}`);
      if (!res.ok) return;
      const data = await res.json();
      setClient(data.client);
      setTasks(data.tasks ?? []);
      setMessages(data.messages ?? []);
      setCalls(data.calls ?? []);
      setLastCommitDraft(data.client?.last_commit ?? "");
      setClientNotes(data.client_notes ?? []);
      setCardDraft(data.client ?? {});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  async function patchClient(patch: Record<string, unknown>) {
    const res = await fetch(`/api/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated = await res.json();
      setClient(updated);
      setCardDraft(updated);
      onClientUpdated();
    }
  }

  async function saveLastCommit() {
    await patchClient({ last_commit: lastCommitDraft });
    setCommitSaved(true);
    setTimeout(() => setCommitSaved(false), 2000);
  }

  async function createClientNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNoteTitle.trim() && !newNoteContent.trim()) return;
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        title: newNoteTitle.trim(),
        content: newNoteContent,
      }),
    });
    if (res.ok) {
      setNewNoteTitle("");
      setNewNoteContent("");
      loadDetails();
    }
  }

  async function updateActiveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!activeNote) return;
    const res = await fetch(`/api/notes/${activeNote.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editNoteTitle.trim() || "Без названия",
        content: editNoteContent,
      }),
    });
    if (res.ok) {
      setActiveNote(null);
      loadDetails();
    }
  }

  async function deleteClientNote(noteId: number) {
    await fetch(`/api/notes/${noteId}`, { method: "DELETE" });
    if (activeNote?.id === noteId) setActiveNote(null);
    loadDetails();
  }

  async function saveCard(e: React.FormEvent) {
    e.preventDefault();
    await patchClient({
      name: cardDraft.name,
      contact_name: cardDraft.contact_name,
      email: cardDraft.email,
      phone: cardDraft.phone,
      inn: cardDraft.inn,
      website: cardDraft.website,
      socials: cardDraft.socials ?? {},
      crm_deal_url: cardDraft.crm_deal_url,
      crm_lead_url: cardDraft.crm_lead_url,
      crm_counterparty_url: cardDraft.crm_counterparty_url,
      notes: cardDraft.notes,
    });
    setCardSaved(true);
    setTimeout(() => setCardSaved(false), 2000);
  }

  async function sendChatMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!msgText.trim() || !client) return;
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: client.id,
        source: msgSource,
        direction: msgDirection,
        sender_name:
          msgDirection === "in"
            ? client.contact_name || client.name
            : client.responsible_name || "Сотрудник ЦСМ",
        text: msgText.trim(),
      }),
    });
    setMsgText("");
    loadDetails();
  }

  async function transcribeCall(callId: number) {
    setTranscribingId(callId);
    setCallActionMsg(null);
    try {
      const res = await fetch(`/api/calls/${callId}/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ translate: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallActionMsg(data.error || "Ошибка транскрибации");
      } else {
        loadDetails();
      }
    } finally {
      setTranscribingId(null);
    }
  }

  async function deleteCall(callId: number) {
    await fetch(`/api/calls/${callId}`, { method: "DELETE" });
    loadDetails();
  }

  async function handleDeleteClient() {
    if (!client) return;
    if (!confirm(`Удалить клиента «${client.name}» и все его задачи?`)) return;
    await fetch(`/api/clients/${client.id}`, { method: "DELETE" });
    onClientDeleted();
  }

  if (loading && !client) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[var(--text-secondary)]">
        Загрузка карточки клиента...
      </div>
    );
  }

  if (!client) return null;

  const currentStage = CLIENT_STAGES.find((s) => s.id === client.stage);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold">{client.name}</h1>
              {currentStage && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    color: currentStage.color,
                    backgroundColor: currentStage.bg,
                  }}
                >
                  {currentStage.label}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              {client.contact_name && <span>Контакт: {client.contact_name}</span>}
              {client.phone && <span>Тел: {client.phone}</span>}
              {client.inn && <span>ИНН: {client.inn}</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBriefModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Выжимка
            </button>
            <button
              type="button"
              onClick={() => setCallModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Окно звонка
            </button>
            <button
              type="button"
              onClick={handleDeleteClient}
              title="Удалить клиента"
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:border-red-500/40 hover:text-red-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Stage Pipeline & Responsible CSM */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CLIENT_STAGES.map((st) => {
              const active = client.stage === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => patchClient({ stage: st.id as ClientStage })}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "ring-2 ring-offset-1 ring-offset-[var(--bg-surface)]"
                      : "opacity-65 hover:opacity-100"
                  }`}
                  style={{
                    color: st.color,
                    backgroundColor: st.bg,
                    ["--tw-ring-color" as string]: active ? st.color : undefined,
                  }}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">Ответственный ЦСМ:</span>
            <select
              value={client.responsible_id ?? ""}
              onChange={(e) =>
                patchClient({
                  responsible_id: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium"
            >
              <option value="">Не назначен</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Last Commit Banner */}
        <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-3">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--accent)]">
              Последний коммит (о чём договорились в последнем касании)
            </span>
            {client.last_commit_at && (
              <span className="text-[var(--text-secondary)]">
                Обновлено:{" "}
                {new Date(client.last_commit_at).toLocaleString("ru-RU", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={lastCommitDraft}
              onChange={(e) => setLastCommitDraft(e.target.value)}
              placeholder="Например: договорились созвониться в четверг после проверки КУС..."
              className="flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={saveLastCommit}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
            >
              {commitSaved ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Сохранено
                </>
              ) : (
                "Зафиксировать"
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
        {(
          [
            { id: "tasks", label: `Задачи (${tasks.filter((t) => t.status !== "done").length})` },
            { id: "notes", label: `Заметки (${clientNotes.length})` },
            { id: "card", label: "Карточка и ссылки ЦРМ" },
            { id: "chat", label: `Переписка (${messages.length})` },
            { id: "calls", label: `Звонки и записи (${calls.length})` },
          ] as { id: TabId; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition ${
              tab === t.id
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "tasks" && (
        <TaskListPanel
          tasks={tasks}
          teamMembers={teamMembers}
          defaultClientId={client.id}
          rescheduleThreshold={rescheduleThreshold}
          onRefresh={() => {
            loadDetails();
            onClientUpdated();
          }}
        />
      )}

      {tab === "notes" && (
        <div className="space-y-4">
          {/* Create Note Form */}
          <form
            onSubmit={createClientNote}
            className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <StickyNote className="h-4 w-4 text-[var(--accent)]" />
              <span>Новая заметка по клиенту</span>
            </div>
            <input
              type="text"
              value={newNoteTitle}
              onChange={(e) => setNewNoteTitle(e.target.value)}
              placeholder="Заголовок заметки (необязательно)..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium outline-none focus:border-[var(--accent)]"
            />
            <textarea
              rows={4}
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
              placeholder="Напишите заметку в свободной форме..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!newNoteTitle.trim() && !newNoteContent.trim()}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Сохранить заметку
              </button>
            </div>
          </form>

          {/* Note Cards Grid */}
          {clientNotes.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
              Заметок пока нет. Напишите первую заметку выше — она сохранится как отдельная карточка.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {clientNotes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => {
                    setActiveNote(note);
                    setEditNoteTitle(note.title);
                    setEditNoteContent(note.content);
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--accent)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold group-hover:text-[var(--accent)]">
                        {note.title}
                      </h4>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteClientNote(note.id);
                        }}
                        title="Удалить заметку"
                        className="rounded p-1 text-[var(--text-secondary)] opacity-70 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {note.content && (
                      <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                        {note.content}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 text-[11px] text-[var(--text-secondary)]">
                    Обновлено:{" "}
                    {new Date(note.updated_at).toLocaleString("ru-RU", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "card" && (
        <form
          onSubmit={saveCard}
          className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Название компании / клиента
              </label>
              <input
                type="text"
                value={cardDraft.name ?? ""}
                onChange={(e) => setCardDraft({ ...cardDraft, name: e.target.value })}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Контактное лицо (Имя)
              </label>
              <input
                type="text"
                value={cardDraft.contact_name ?? ""}
                onChange={(e) =>
                  setCardDraft({ ...cardDraft, contact_name: e.target.value })
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Mail className="h-3 w-3" /> Почта
              </label>
              <input
                type="email"
                value={cardDraft.email ?? ""}
                onChange={(e) => setCardDraft({ ...cardDraft, email: e.target.value })}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Phone className="h-3 w-3" /> Телефон
              </label>
              <input
                type="text"
                value={cardDraft.phone ?? ""}
                onChange={(e) => setCardDraft({ ...cardDraft, phone: e.target.value })}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Building2 className="h-3 w-3" /> ИНН
              </label>
              <input
                type="text"
                value={cardDraft.inn ?? ""}
                onChange={(e) => setCardDraft({ ...cardDraft, inn: e.target.value })}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Globe className="h-3 w-3" /> Сайт
              </label>
              <input
                type="url"
                value={cardDraft.website ?? ""}
                onChange={(e) =>
                  setCardDraft({ ...cardDraft, website: e.target.value })
                }
                placeholder="https://..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Соцсети и мессенджеры
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["telegram", "Telegram (@username или ссылка)"],
                  ["whatsapp", "WhatsApp"],
                  ["vk", "ВКонтакте"],
                  ["instagram", "Instagram"],
                  ["linkedin", "LinkedIn"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                    {label}
                  </label>
                  <input
                    type="text"
                    value={cardDraft.socials?.[key] ?? ""}
                    onChange={(e) =>
                      setCardDraft({
                        ...cardDraft,
                        socials: {
                          ...(cardDraft.socials ?? {}),
                          [key]: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Ссылки на нашу ЦРМ
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["crm_deal_url", "Ссылка на продажу (Deal)"],
                  ["crm_lead_url", "Ссылка на лид (Lead)"],
                  ["crm_counterparty_url", "Ссылка на контрагента"],
                ] as const
              ).map(([field, label]) => {
                const url = cardDraft[field] ?? "";
                return (
                  <div key={field}>
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      {label}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        value={url}
                        onChange={(e) =>
                          setCardDraft({ ...cardDraft, [field]: e.target.value })
                        }
                        placeholder="https://..."
                        className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                      />
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          title="Открыть в ЦРМ"
                          className="inline-flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Дополнительные заметки о клиенте
            </label>
            <textarea
              rows={3}
              value={cardDraft.notes ?? ""}
              onChange={(e) => setCardDraft({ ...cardDraft, notes: e.target.value })}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] hover:opacity-90"
            >
              {cardSaved ? (
                <>
                  <Check className="h-4 w-4" />
                  Карточка сохранена
                </>
              ) : (
                "Сохранить карточку"
              )}
            </button>
          </div>
        </form>
      )}

      {tab === "chat" && (
        <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="h-4 w-4 text-[var(--accent)]" />
              История переписки из мессенджера
            </span>
            <span>
              Webhook для Telegram: <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">/api/webhooks/telegram</code>
            </span>
          </div>

          <div className="max-h-96 space-y-2.5 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                Сообщений пока нет. Добавьте переписку вручную или подключите Telegram-бот.
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.direction === "out" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[80%] rounded-[var(--radius-md)] px-3 py-2 text-sm ${
                      m.direction === "out"
                        ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <div className="mb-0.5 flex items-center gap-2 text-[10px] opacity-75">
                      <span className="font-semibold">{m.sender_name}</span>
                      <span>• {m.source}</span>
                      <span>
                        •{" "}
                        {new Date(m.created_at).toLocaleString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendChatMessage} className="flex flex-wrap gap-2">
            <select
              value={msgSource}
              onChange={(e) =>
                setMsgSource(e.target.value as "telegram" | "whatsapp" | "manual")
              }
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
            >
              <option value="telegram">Telegram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="manual">Заметка</option>
            </select>
            <select
              value={msgDirection}
              onChange={(e) => setMsgDirection(e.target.value as "in" | "out")}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
            >
              <option value="out">Мы → Клиенту</option>
              <option value="in">Клиент → Нам</option>
            </select>
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Зафиксировать сообщение из мессенджера..."
              className="min-w-[220px] flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={!msgText.trim()}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-contrast)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Добавить
            </button>
          </form>
        </div>
      )}

      {tab === "calls" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">
              Все аудиозаписи, заметки и расшифровки звонков сохраняются навсегда.
            </span>
            <button
              type="button"
              onClick={() => setCallModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)]"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Новый звонок / Запись
            </button>
          </div>

          {callActionMsg && (
            <div className="rounded-[var(--radius-sm)] border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              {callActionMsg}
            </div>
          )}

          {calls.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
              Звонков пока нет. Нажмите «Окно звонка», чтобы записать разговор или загрузить аудио.
            </div>
          ) : (
            <div className="space-y-3">
              {calls.map((c) => (
                <div
                  key={c.id}
                  className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold">{c.title}</h4>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {new Date(c.created_at).toLocaleString("ru-RU")}
                        {c.duration_seconds
                          ? ` • ${Math.floor(c.duration_seconds / 60)}м ${
                              c.duration_seconds % 60
                            }с`
                          : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.audio_url && (
                        <button
                          type="button"
                          disabled={transcribingId === c.id}
                          onClick={() => transcribeCall(c.id)}
                          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium hover:border-[var(--accent)]"
                        >
                          <Languages className="h-3.5 w-3.5 text-[var(--accent)]" />
                          {transcribingId === c.id
                            ? "Обработка..."
                            : "Транскрибировать и перевести"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteCall(c.id)}
                        className="rounded-[var(--radius-sm)] p-1 text-[var(--text-secondary)] hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {c.audio_url && (
                    <audio controls src={c.audio_url} className="w-full" />
                  )}

                  {c.notes && (
                    <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] p-3 text-sm whitespace-pre-wrap">
                      {c.notes}
                    </div>
                  )}

                  {c.transcript && (
                    <details className="text-xs">
                      <summary className="cursor-pointer font-medium text-[var(--accent)]">
                        Показать оригинальную транскрипцию
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] border border-[var(--border-subtle)] p-2.5 text-[var(--text-secondary)]">
                        {c.transcript}
                      </p>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <CallWindowModal
        open={callModalOpen}
        onClose={() => setCallModalOpen(false)}
        clientId={client.id}
        clientName={client.name}
        onSaved={loadDetails}
      />

      <ClientBriefModal
        open={briefModalOpen}
        onClose={() => setBriefModalOpen(false)}
        clientId={client.id}
        clientName={client.name}
      />

      {/* Edit / View Note Modal */}
      <ModalDialog
        open={Boolean(activeNote)}
        onClose={() => setActiveNote(null)}
        title="Заметка по клиенту"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={updateActiveNote} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Заголовок
            </label>
            <input
              type="text"
              value={editNoteTitle}
              onChange={(e) => setEditNoteTitle(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-medium outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Текст заметки
            </label>
            <textarea
              rows={8}
              value={editNoteContent}
              onChange={(e) => setEditNoteContent(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => activeNote && deleteClientNote(activeNote.id)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-red-500/40 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Удалить
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
              >
                Закрыть
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)]"
              >
                <Check className="h-3.5 w-3.5" />
                Сохранить изменения
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
