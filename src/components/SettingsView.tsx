"use client";

import React, { useState } from "react";
import {
  Bell,
  Check,
  Palette,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { THEME_PRESETS } from "@/lib/constants";
import type { AppSettings, ColorMode, TeamMember } from "@/lib/types";
import { useTheme } from "./ThemeProvider";

interface SettingsViewProps {
  settings: AppSettings;
  teamMembers: TeamMember[];
  onRefresh: () => void;
}

export function SettingsView({
  settings,
  teamMembers,
  onRefresh,
}: SettingsViewProps) {
  const { config, setColorMode, applyPreset, updateCustomTheme } = useTheme();

  const [form, setForm] = useState<AppSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [tgTestResult, setTgTestResult] = useState<string | null>(null);

  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("CSM");
  const [newMemberTg, setNewMemberTg] = useState("");
  const [newMemberChatId, setNewMemberChatId] = useState("");

  async function saveAppSettings(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    onRefresh();
  }

  async function testTelegram() {
    setTgTestResult("Отправка...");
    const res = await fetch("/api/reminders/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        test: true,
        bot_token: form.telegram_bot_token,
        chat_id: form.telegram_default_chat_id,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setTgTestResult("Успешно отправлено в Telegram!");
    } else {
      setTgTestResult(`Ошибка: ${data.error || "Проверьте токен и Chat ID"}`);
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newMemberName.trim(),
        role: newMemberRole.trim() || "CSM",
        telegram_username: newMemberTg.trim() || null,
        telegram_chat_id: newMemberChatId.trim() || null,
        avatar_color: "#4f46e5",
      }),
    });
    setNewMemberName("");
    setNewMemberTg("");
    setNewMemberChatId("");
    onRefresh();
  }

  async function removeMember(id: number) {
    await fetch(`/api/team?id=${id}`, { method: "DELETE" });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* Theme Studio */}
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-bold">Внешний вид и Своя тема</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Выбирайте светлую/тёмную тему, готовый характер или соберите свой стиль
            </p>
          </div>
        </div>

        {/* Light / Dark / System */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Режим:
          </span>
          {(
            [
              ["system", "Системный"],
              ["light", "Светлый"],
              ["dark", "Тёмный"],
            ] as [ColorMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setColorMode(mode)}
              className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition ${
                config.colorMode === mode
                  ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Theme Presets */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const active = config.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`rounded-[var(--radius-md)] border p-3 text-left transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{preset.name}</span>
                  <span
                    className="h-4 w-4 rounded-full border border-white/30"
                    style={{ backgroundColor: preset.accent }}
                  />
                </div>
                <span className="mt-0.5 inline-block text-[11px] font-medium text-[var(--accent)]">
                  {preset.vibe}
                </span>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Custom Theme Builder */}
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Конструктор своей темы
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Свой акцентный цвет
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) =>
                    updateCustomTheme({
                      preset: "custom",
                      accentColor: e.target.value,
                    })
                  }
                  className="h-9 w-12 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                />
                <span className="font-mono text-xs">{config.accentColor}</span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Скругление углов
              </label>
              <select
                value={config.radiusStyle}
                onChange={(e) =>
                  updateCustomTheme({
                    radiusStyle: e.target.value as "sharp" | "balanced" | "pill",
                  })
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                <option value="sharp">Строгие (острые)</option>
                <option value="balanced">Сбалансированные</option>
                <option value="pill">Мягкие (округлые)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Шрифт интерфейса
              </label>
              <select
                value={config.fontStyle}
                onChange={(e) =>
                  updateCustomTheme({
                    fontStyle: e.target.value as "sans" | "mono" | "rounded",
                  })
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                <option value="sans">Деловой (Sans)</option>
                <option value="rounded">Дружелюбный (Rounded)</option>
                <option value="mono">Гик / Терминал (Mono)</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Telegram, AI & Rules */}
      <form
        onSubmit={saveAppSettings}
        className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-bold">
              Telegram-напоминания, AI-звонки и лимиты
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Настройте бота для уведомлений о дедлайнах и AI для расшифровки звонков
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Telegram Bot Token (от @BotFather)
            </label>
            <input
              type="password"
              value={form.telegram_bot_token}
              onChange={(e) =>
                setForm({ ...form, telegram_bot_token: e.target.value })
              }
              placeholder="123456789:AAH..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Telegram Chat ID по умолчанию
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.telegram_default_chat_id}
                onChange={(e) =>
                  setForm({ ...form, telegram_default_chat_id: e.target.value })
                }
                placeholder="Например: 123456789"
                className="flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={testTelegram}
                className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium hover:border-[var(--accent)]"
              >
                <Send className="h-3.5 w-3.5" />
                Тест
              </button>
            </div>
            {tgTestResult && (
              <p className="mt-1 text-xs text-[var(--accent)]">{tgTestResult}</p>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            AI для транскрибации звонков, перевода и выжимок
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                AI-провайдер
              </label>
              <select
                value={form.ai_provider}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ai_provider: e.target.value as AppSettings["ai_provider"],
                  })
                }
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                <option value="none">Не подключён (ручной режим)</option>
                <option value="gemini">Google Gemini (аудио + перевод + выжимки)</option>
                <option value="openai">OpenAI (Whisper + GPT-4o-mini)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Gemini API Key
              </label>
              <input
                type="password"
                value={form.gemini_api_key}
                onChange={(e) =>
                  setForm({ ...form, gemini_api_key: e.target.value })
                }
                placeholder="AIza..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                OpenAI API Key
              </label>
              <input
                type="password"
                value={form.openai_api_key}
                onChange={(e) =>
                  setForm({ ...form, openai_api_key: e.target.value })
                }
                placeholder="sk-..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Лимит задач в работе (предупреждение о перегрузе)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={form.wip_limit}
              onChange={(e) =>
                setForm({ ...form, wip_limit: Number(e.target.value) || 20 })
              }
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Порог переносов дедлайна (показывать «делегировать / разбить»)
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.reschedule_warn_threshold}
              onChange={(e) =>
                setForm({
                  ...form,
                  reschedule_warn_threshold: Number(e.target.value) || 3,
                })
              }
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)]"
          >
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                Настройки сохранены
              </>
            ) : (
              "Сохранить настройки"
            )}
          </button>
        </div>
      </form>

      {/* CSM Team Management */}
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-bold">Команда ЦСМ</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Сотрудники для назначения ответственных за клиентов и делегирования задач
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {teamMembers.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: m.avatar_color }}
                >
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <span className="font-medium">{m.name}</span>{" "}
                  <span className="text-xs text-[var(--text-secondary)]">
                    • {m.role}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                {m.telegram_username && <span>{m.telegram_username}</span>}
                {m.telegram_chat_id && <span>ID: {m.telegram_chat_id}</span>}
                <button
                  type="button"
                  onClick={() => removeMember(m.id)}
                  className="text-[var(--text-secondary)] hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={addMember} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Имя сотрудника"
            className="min-w-[160px] flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newMemberRole}
            onChange={(e) => setNewMemberRole(e.target.value)}
            placeholder="Роль (CSM)"
            className="w-32 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newMemberTg}
            onChange={(e) => setNewMemberTg(e.target.value)}
            placeholder="@telegram"
            className="w-36 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newMemberChatId}
            onChange={(e) => setNewMemberChatId(e.target.value)}
            placeholder="TG Chat ID"
            className="w-32 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-[var(--accent-contrast)]"
          >
            <Plus className="h-4 w-4" />
            Добавить
          </button>
        </form>
      </section>
    </div>
  );
}
