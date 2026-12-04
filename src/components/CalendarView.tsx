"use client";

import React, { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Client, Task, TeamMember } from "@/lib/types";
import { ModalDialog } from "./ModalDialog";

interface CalendarViewProps {
  tasks: Task[];
  clients: Client[];
  teamMembers: TeamMember[];
  onRefresh: () => void;
  onOpenClient: (clientId: number) => void;
}

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function CalendarView({
  tasks,
  clients,
  teamMembers,
  onRefresh,
  onOpenClient,
}: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState<number | "">(clients[0]?.id ?? "");
  const [assigneeId, setAssigneeId] = useState<number | "">(
    teamMembers[0]?.id ?? ""
  );
  const [deadline, setDeadline] = useState("");
  const [isMeeting, setIsMeeting] = useState(true);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({
        dateStr: toLocalDateStr(d),
        dayNum: d.getDate(),
        inMonth: false,
      });
    }
    for (let dNum = 1; dNum <= daysInMonth; dNum++) {
      const d = new Date(year, month, dNum);
      cells.push({
        dateStr: toLocalDateStr(d),
        dayNum: dNum,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - startOffset - daysInMonth + 1;
      const d = new Date(year, month + 1, nextIdx);
      cells.push({
        dateStr: toLocalDateStr(d),
        dayNum: d.getDate(),
        inMonth: false,
      });
    }
    return cells;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const t of tasks) {
      if (!t.deadline) continue;
      const key = t.deadline.slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    return map;
  }, [tasks]);

  function openAddForDate(dateStr: string) {
    setDeadline(`${dateStr}T11:00`);
    setTitle("");
    setIsMeeting(true);
    setModalOpen(true);
  }

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        client_id: clientId ? Number(clientId) : null,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        deadline,
        is_meeting: isMeeting ? 1 : 0,
        is_personal: clientId ? 0 : 1,
      }),
    });
    setModalOpen(false);
    onRefresh();
  }

  const monthTitle = cursor.toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });
  const todayStr = toLocalDateStr(new Date());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-[var(--radius-sm)] bg-[var(--accent-soft)] p-2 text-[var(--accent)]">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold capitalize">{monthTitle}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Нажмите на любой день, чтобы добавить задачу или встречу по клиенту
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-elevated)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-elevated)]"
          >
            Сегодня
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-elevated)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => openAddForDate(todayStr)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Встреча / Задача
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="px-2 py-2 text-center text-xs font-semibold text-[var(--text-secondary)]"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((cell) => {
            const items = tasksByDate[cell.dateStr] ?? [];
            const isToday = cell.dateStr === todayStr;

            return (
              <div
                key={cell.dateStr}
                onClick={() => openAddForDate(cell.dateStr)}
                className={`min-h-[110px] cursor-pointer border-r border-b border-[var(--border-subtle)] p-2 transition hover:bg-[var(--bg-elevated)]/60 ${
                  !cell.inMonth ? "opacity-45" : ""
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday
                        ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                        : ""
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                </div>

                <div className="space-y-1">
                  {items.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (item.client_id) onOpenClient(item.client_id);
                      }}
                      title={`${item.title}${
                        item.client_name ? ` (${item.client_name})` : ""
                      }`}
                      className={`truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        item.status === "done"
                          ? "bg-emerald-500/15 text-emerald-600 line-through dark:text-emerald-400"
                          : item.is_meeting
                          ? "bg-purple-500/15 text-purple-600 dark:text-purple-300"
                          : "bg-[var(--accent-soft)] text-[var(--accent)]"
                      }`}
                    >
                      {item.deadline?.slice(11, 16)}{" "}
                      {item.client_name ? `[${item.client_name}] ` : ""}
                      {item.title}
                    </div>
                  ))}
                  {items.length > 3 && (
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      +{items.length - 3} ещё
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Добавить встречу или задачу в календарь"
      >
        <form onSubmit={handleAddEvent} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Название *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Созвон по КУС / Отправить договор..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Клиент
              </label>
              <select
                value={clientId}
                onChange={(e) =>
                  setClientId(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                <option value="">Личная (без клиента)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Ответственный
              </label>
              <select
                value={assigneeId}
                onChange={(e) =>
                  setAssigneeId(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Дата и время (дедлайн)
              </label>
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isMeeting}
                  onChange={(e) => setIsMeeting(e.target.checked)}
                />
                Это встреча / созвон
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)]"
            >
              Добавить в календарь
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
