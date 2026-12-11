"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  Briefcase,
  Calendar,
  CheckSquare,
  Moon,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { BpmSoftView } from "@/components/BpmSoftView";
import { CalendarView } from "@/components/CalendarView";
import { ClientsView } from "@/components/ClientsView";
import { PersonalTasksView } from "@/components/PersonalTasksView";
import { SettingsView } from "@/components/SettingsView";
import { useTheme } from "@/components/ThemeProvider";
import type { AppSettings, Client, Task, TeamMember } from "@/lib/types";

type NavTab = "clients" | "bpmsoft" | "personal" | "calendar" | "settings";

export default function HomePage() {
  const { config, toggleLightDark } = useTheme();
  const [nav, setNav] = useState<NavTab>("clients");

  const [clients, setClients] = useState<Client[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    telegram_bot_token: "",
    telegram_default_chat_id: "",
    ai_provider: "none",
    openai_api_key: "",
    gemini_api_key: "",
    wip_limit: 20,
    reschedule_warn_threshold: 3,
    current_user_id: 1,
  });
  const [wip, setWip] = useState({
    activeCount: 0,
    limit: 20,
    overloaded: false,
  });
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [clientsRes, tasksRes, teamRes, settingsRes] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/tasks"),
        fetch("/api/team"),
        fetch("/api/settings"),
      ]);

      if (clientsRes.ok) {
        const cData = (await clientsRes.json()) as Client[];
        setClients(cData);
        setSelectedClientId((prev) =>
          prev && cData.some((c) => c.id === prev) ? prev : cData[0]?.id ?? null
        );
      }
      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setTasks(tData.tasks ?? []);
        if (tData.wip) setWip(tData.wip);
      }
      if (teamRes.ok) {
        setTeamMembers(await teamRes.json());
      }
      if (settingsRes.ok) {
        setSettings(await settingsRes.json());
      }
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Background Telegram deadline reminder poller (every 60s)
  useEffect(() => {
    const check = () => {
      fetch("/api/reminders/check", { method: "POST" }).catch(() => {});
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, []);

  const personalCount = tasks.filter(
    (t) =>
      (t.is_personal === 1 || t.client_id === null) &&
      t.status !== "done" &&
      !t.parent_task_id
  ).length;

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent)] text-sm font-black text-[var(--accent-contrast)]">
              ЦРМ
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">
                Мини-ЦРМ & Трекер
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Командная работа с клиентами
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "clients", label: `Клиенты (${clients.length})`, icon: Users },
                { id: "bpmsoft", label: "BPMSoft / Сделки", icon: Briefcase },
                {
                  id: "personal",
                  label: `Личные задачи (${personalCount})`,
                  icon: CheckSquare,
                },
                { id: "calendar", label: "Календарь", icon: Calendar },
                { id: "settings", label: "Настройки и Темы", icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNav(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Theme toggle */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLightDark}
              title="Переключить светлую/тёмную тему"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
            >
              {config.colorMode === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              <span className="hidden sm:inline">Тема</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        {/* WIP Overload Warning (> 20 active tasks) */}
        {wip.overloaded && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <div className="flex items-center gap-2.5">
              <AlertOctagon className="h-5 w-5 shrink-0 text-red-500" />
              <div>
                <strong>Парень, ты слишком загружен!</strong> В работе уже{" "}
                <strong>{wip.activeCount}</strong> задач (лимит — {wip.limit}).
                Закрой или делегируй часть задач, прежде чем брать новые.
              </div>
            </div>
          </div>
        )}

        {!loaded ? (
          <div className="flex h-64 items-center justify-center text-sm text-[var(--text-secondary)]">
            Загрузка Мини-ЦРМ...
          </div>
        ) : (
          <>
            {nav === "clients" && (
              <ClientsView
                clients={clients}
                teamMembers={teamMembers}
                rescheduleThreshold={settings.reschedule_warn_threshold}
                selectedClientId={selectedClientId}
                onSelectClient={setSelectedClientId}
                onRefresh={loadAll}
              />
            )}

            {nav === "bpmsoft" && (
              <BpmSoftView
                onOpenClientInTracker={(cid) => {
                  setSelectedClientId(cid);
                  setNav("clients");
                }}
                onRefreshClients={loadAll}
              />
            )}

            {nav === "personal" && (
              <PersonalTasksView
                tasks={tasks}
                teamMembers={teamMembers}
                rescheduleThreshold={settings.reschedule_warn_threshold}
                onRefresh={loadAll}
              />
            )}

            {nav === "calendar" && (
              <CalendarView
                tasks={tasks}
                clients={clients}
                teamMembers={teamMembers}
                onRefresh={loadAll}
                onOpenClient={(cid) => {
                  setSelectedClientId(cid);
                  setNav("clients");
                }}
              />
            )}

            {nav === "settings" && (
              <SettingsView
                settings={settings}
                teamMembers={teamMembers}
                onRefresh={loadAll}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
