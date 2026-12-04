import type { ClientStage, TaskPriority, TaskStatus, ThemePresetId } from "./types";

export const CLIENT_STAGES: {
  id: ClientStage;
  label: string;
  color: string;
  bg: string;
}[] = [
  { id: "new", label: "Новый", color: "#3b82f6", bg: "rgba(59,130,246,0.14)" },
  { id: "registration", label: "Регистрация", color: "#8b5cf6", bg: "rgba(139,92,246,0.14)" },
  { id: "kyc", label: "КУС", color: "#f59e0b", bg: "rgba(245,158,11,0.14)" },
  { id: "onboarding", label: "Онбординг", color: "#06b6d4", bg: "rgba(6,182,212,0.14)" },
  { id: "active", label: "В работе", color: "#10b981", bg: "rgba(16,185,129,0.14)" },
  { id: "paused", label: "Пауза", color: "#64748b", bg: "rgba(100,116,139,0.14)" },
  { id: "churned", label: "Отвал", color: "#ef4444", bg: "rgba(239,68,68,0.14)" },
];

export const TASK_STATUSES: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "К выполнению" },
  { id: "in_progress", label: "В работе" },
  { id: "review", label: "На проверке" },
  { id: "done", label: "Готово" },
];

export const TASK_PRIORITIES: {
  id: TaskPriority;
  label: string;
  color: string;
}[] = [
  { id: "low", label: "Низкий", color: "#64748b" },
  { id: "medium", label: "Средний", color: "#3b82f6" },
  { id: "high", label: "Высокий", color: "#f59e0b" },
  { id: "urgent", label: "Срочно", color: "#ef4444" },
];

export const THEME_PRESETS: {
  id: ThemePresetId;
  name: string;
  vibe: string;
  description: string;
  accent: string;
  radiusStyle: "sharp" | "balanced" | "pill";
  fontStyle: "sans" | "mono" | "rounded";
  lightBg: string;
  darkBg: string;
}[] = [
  {
    id: "corporate",
    name: "Строгий Индиго",
    vibe: "Серьёзная",
    description: "Чистый деловой стиль для фокуса и продуктивности",
    accent: "#4f46e5",
    radiusStyle: "balanced",
    fontStyle: "sans",
    lightBg: "#f8fafc",
    darkBg: "#0b1120",
  },
  {
    id: "minimal",
    name: "Тёплый Песок",
    vibe: "Спокойная",
    description: "Мягкие нейтральные тона и тёплый терракотовый акцент",
    accent: "#d97706",
    radiusStyle: "pill",
    fontStyle: "rounded",
    lightBg: "#faf8f5",
    darkBg: "#171411",
  },
  {
    id: "cyberpunk",
    name: "Киберпанк Неон",
    vibe: "Прикольная",
    description: "Электрический неон, контраст и дерзкие углы",
    accent: "#06b6d4",
    radiusStyle: "sharp",
    fontStyle: "mono",
    lightBg: "#f0f9ff",
    darkBg: "#070815",
  },
  {
    id: "matcha",
    name: "Матча и Кофе",
    vibe: "Уютная",
    description: "Природный шалфейный оттенок, не утомляет глаза",
    accent: "#10b981",
    radiusStyle: "balanced",
    fontStyle: "sans",
    lightBg: "#f4f7f4",
    darkBg: "#0c1510",
  },
  {
    id: "retro",
    name: "Ретро-Терминал",
    vibe: "Гиковская",
    description: "Фосфорный янтарь/зелень и моноширинный шрифт",
    accent: "#22c55e",
    radiusStyle: "sharp",
    fontStyle: "mono",
    lightBg: "#f6f7f2",
    darkBg: "#080d09",
  },
];
