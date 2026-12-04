"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  GitBranch,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/constants";
import type { Client, Task, TaskPriority, TaskStatus, TeamMember } from "@/lib/types";
import { ModalDialog } from "./ModalDialog";

interface TaskListPanelProps {
  tasks: Task[];
  teamMembers: TeamMember[];
  clients?: Client[];
  defaultClientId?: number | null;
  isPersonalMode?: boolean;
  rescheduleThreshold?: number;
  onRefresh: () => void;
}

export function TaskListPanel({
  tasks,
  teamMembers,
  clients = [],
  defaultClientId = null,
  isPersonalMode = false,
  rescheduleThreshold = 3,
  onRefresh,
}: TaskListPanelProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [newAssigneeId, setNewAssigneeId] = useState<number | "">(
    teamMembers[0]?.id ?? ""
  );
  const [newClientId, setNewClientId] = useState<number | "">(
    defaultClientId ?? ""
  );
  const [creating, setCreating] = useState(false);

  const [delegateTask, setDelegateTask] = useState<Task | null>(null);
  const [delegateMemberId, setDelegateMemberId] = useState<number | "">("");

  const [splitTask, setSplitTask] = useState<Task | null>(null);
  const [subtaskInputs, setSubtaskInputs] = useState<string[]>([
    "",
    "",
    "",
  ]);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | TaskStatus
  >("all");

  const topLevelTasks = tasks.filter((t) => !t.parent_task_id);
  const filteredTasks = topLevelTasks.filter((t) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return t.status !== "done";
    return t.status === statusFilter;
  });
  const subtasksByParent = tasks.reduce<Record<number, Task[]>>((acc, t) => {
    if (t.parent_task_id) {
      if (!acc[t.parent_task_id]) acc[t.parent_task_id] = [];
      acc[t.parent_task_id].push(t);
    }
    return acc;
  }, {});

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          client_id: isPersonalMode
            ? null
            : newClientId
            ? Number(newClientId)
            : defaultClientId,
          is_personal: isPersonalMode ? 1 : 0,
          deadline: newDeadline || null,
          priority: newPriority,
          assignee_id: newAssigneeId ? Number(newAssigneeId) : null,
        }),
      });
      setNewTitle("");
      setNewDeadline("");
      onRefresh();
    } finally {
      setCreating(false);
    }
  }

  async function patchTask(id: number, data: Record<string, unknown>) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    onRefresh();
  }

  async function deleteTask(id: number) {
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    onRefresh();
  }

  async function handleDelegateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!delegateTask || !delegateMemberId) return;
    await patchTask(delegateTask.id, {
      assignee_id: Number(delegateMemberId),
    });
    setDelegateTask(null);
  }

  async function handleSplitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!splitTask) return;
    const validTitles = subtaskInputs.map((s) => s.trim()).filter(Boolean);
    if (validTitles.length === 0) return;

    for (const stTitle of validTitles) {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: stTitle,
          client_id: splitTask.client_id,
          parent_task_id: splitTask.id,
          is_personal: splitTask.is_personal,
          priority: splitTask.priority,
          assignee_id: splitTask.assignee_id,
          deadline: splitTask.deadline,
        }),
      });
    }
    setSplitTask(null);
    setSubtaskInputs(["", "", ""]);
    onRefresh();
  }

  return (
    <div className="space-y-4">
      {/* Quick Add Task Form */}
      <form
        onSubmit={handleCreateTask}
        className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
      >
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={
              isPersonalMode
                ? "Новая личная задача..."
                : "Новая задача по клиенту..."
            }
            className="min-w-[220px] flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          {!isPersonalMode && !defaultClientId && clients.length > 0 && (
            <select
              value={newClientId}
              onChange={(e) =>
                setNewClientId(e.target.value ? Number(e.target.value) : "")
              }
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-sm"
            >
              <option value="">Без клиента</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="datetime-local"
            value={newDeadline}
            onChange={(e) => setNewDeadline(e.target.value)}
            title="Дедлайн (напоминание придёт в Telegram)"
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-sm"
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-sm"
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <select
            value={newAssigneeId}
            onChange={(e) =>
              setNewAssigneeId(e.target.value ? Number(e.target.value) : "")
            }
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-sm"
          >
            <option value="">Исполнитель</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={creating || !newTitle.trim()}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Добавить
          </button>
        </div>
      </form>

      {/* Status Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "all", label: "Все", count: topLevelTasks.length },
            {
              id: "active",
              label: "Активные",
              count: topLevelTasks.filter((t) => t.status !== "done").length,
            },
            ...TASK_STATUSES.map((s) => ({
              id: s.id,
              label: s.label,
              count: topLevelTasks.filter((t) => t.status === s.id).length,
            })),
          ] as { id: "all" | "active" | TaskStatus; label: string; count: number }[]
        ).map((f) => {
          const active = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {f.label} ({f.count})
            </button>
          );
        })}
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {topLevelTasks.length === 0
            ? "Задач пока нет. Добавьте первую задачу выше."
            : "Нет задач с выбранным статусом."}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isDone = task.status === "done";
            const priorityMeta = TASK_PRIORITIES.find(
              (p) => p.id === task.priority
            );
            const subtasks = subtasksByParent[task.id] ?? [];
            const isStuck =
              !isDone && task.reschedule_count >= rescheduleThreshold;

            return (
              <div
                key={task.id}
                className={`rounded-[var(--radius-md)] border p-3.5 transition ${
                  isStuck
                    ? "border-amber-500/60 bg-amber-500/5"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                } ${isDone ? "opacity-65" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-[240px] flex-1 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        patchTask(task.id, {
                          status: isDone ? "todo" : "done",
                        })
                      }
                      title={
                        isDone ? "Вернуть в работу" : "Отметить выполненной"
                      }
                      className="mt-0.5 text-[var(--accent)] hover:scale-110"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5 text-[var(--text-secondary)]" />
                      )}
                    </button>

                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-medium ${
                            isDone ? "line-through" : ""
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.is_meeting === 1 && (
                          <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[11px] font-medium text-purple-500">
                            Встреча
                          </span>
                        )}
                        {priorityMeta && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              color: priorityMeta.color,
                              backgroundColor: `${priorityMeta.color}20`,
                            }}
                          >
                            {priorityMeta.label}
                          </span>
                        )}
                        {task.reschedule_count > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              isStuck
                                ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                                : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                            }`}
                          >
                            <CalendarClock className="h-3 w-3" />
                            Сдвигалась {task.reschedule_count}×
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        patchTask(task.id, {
                          status: e.target.value as TaskStatus,
                        })
                      }
                      className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={task.assignee_id ?? ""}
                      onChange={(e) =>
                        patchTask(task.id, {
                          assignee_id: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="">Без исполнителя</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs">
                      <Clock className="h-3 w-3 text-[var(--text-secondary)]" />
                      <input
                        type="datetime-local"
                        value={task.deadline ? task.deadline.slice(0, 16) : ""}
                        onChange={(e) =>
                          patchTask(task.id, {
                            deadline: e.target.value || null,
                          })
                        }
                        className="bg-transparent text-xs outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      title="Удалить задачу"
                      className="rounded-[var(--radius-sm)] p-1.5 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Reschedule warning (> 2-3 times) */}
                {isStuck && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Задача долго не решается (переносилась{" "}
                        {task.reschedule_count} раза). Лучше делегировать её или
                        разбить на подзадачи!
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDelegateTask(task);
                          setDelegateMemberId(task.assignee_id ?? "");
                        }}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)] shadow-xs hover:bg-[var(--bg-elevated)]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Делегировать
                      </button>
                      <button
                        type="button"
                        onClick={() => setSplitTask(task)}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-2.5 py-1 font-medium text-[var(--accent-contrast)] hover:opacity-90"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        Разбить на подзадачи
                      </button>
                    </div>
                  </div>
                )}

                {/* Subtasks */}
                {subtasks.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-l-2 border-[var(--border-subtle)] pl-4">
                    {subtasks.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            patchTask(st.id, {
                              status: st.status === "done" ? "todo" : "done",
                            })
                          }
                          className="flex items-center gap-2 text-left"
                        >
                          {st.status === "done" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          )}
                          <span
                            className={
                              st.status === "done" ? "line-through opacity-60" : ""
                            }
                          >
                            {st.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(st.id)}
                          className="text-[var(--text-secondary)] hover:text-red-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Delegate Modal */}
      <ModalDialog
        open={Boolean(delegateTask)}
        onClose={() => setDelegateTask(null)}
        title="Делегировать задачу"
      >
        <form onSubmit={handleDelegateSubmit} className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Выберите сотрудника команды ЦСМ, которому передаётся задача{" "}
            <strong className="text-[var(--text-primary)]">
              «{delegateTask?.title}»
            </strong>
            :
          </p>
          <select
            value={delegateMemberId}
            onChange={(e) => setDelegateMemberId(Number(e.target.value))}
            required
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          >
            <option value="">Выберите сотрудника...</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.role})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDelegateTask(null)}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)]"
            >
              <UserCheck className="h-4 w-4" />
              Передать задачу
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Split into Subtasks Modal */}
      <ModalDialog
        open={Boolean(splitTask)}
        onClose={() => setSplitTask(null)}
        title="Разбить задачу на подзадачи"
      >
        <form onSubmit={handleSplitSubmit} className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            Разбейте застрявшую задачу{" "}
            <strong className="text-[var(--text-primary)]">
              «{splitTask?.title}»
            </strong>{" "}
            на 2–4 конкретных шага:
          </p>
          {subtaskInputs.map((val, idx) => (
            <input
              key={idx}
              type="text"
              value={val}
              onChange={(e) => {
                const next = [...subtaskInputs];
                next[idx] = e.target.value;
                setSubtaskInputs(next);
              }}
              placeholder={`Подзадача ${idx + 1}...`}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          ))}
          <button
            type="button"
            onClick={() => setSubtaskInputs([...subtaskInputs, ""])}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            + Ещё подзадача
          </button>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSplitTask(null)}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)]"
            >
              <GitBranch className="h-4 w-4" />
              Создать подзадачи
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
