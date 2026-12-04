"use client";

import React from "react";
import { CheckSquare } from "lucide-react";
import type { Task, TeamMember } from "@/lib/types";
import { TaskListPanel } from "./TaskListPanel";

interface PersonalTasksViewProps {
  tasks: Task[];
  teamMembers: TeamMember[];
  rescheduleThreshold: number;
  onRefresh: () => void;
}

export function PersonalTasksView({
  tasks,
  teamMembers,
  rescheduleThreshold,
  onRefresh,
}: PersonalTasksViewProps) {
  const personalTasks = tasks.filter(
    (t) => t.is_personal === 1 || t.client_id === null
  );
  const activeCount = personalTasks.filter((t) => t.status !== "done").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-[var(--radius-sm)] bg-[var(--accent-soft)] p-2 text-[var(--accent)]">
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Личные задачи</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Отдельное окно для ваших личных и внутренних задач вне карточек клиентов
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium">
          Активных: <strong>{activeCount}</strong>
        </span>
      </div>

      <TaskListPanel
        tasks={personalTasks}
        teamMembers={teamMembers}
        isPersonalMode={true}
        rescheduleThreshold={rescheduleThreshold}
        onRefresh={onRefresh}
      />
    </div>
  );
}
