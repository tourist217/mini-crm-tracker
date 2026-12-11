import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { AppSettings, Client, ClientSocials } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
export const CALL_UPLOADS_DIR = path.join(DATA_DIR, "uploads", "calls");
const DB_PATH = path.join(DATA_DIR, "crm.db");

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(CALL_UPLOADS_DIR)) {
    fs.mkdirSync(CALL_UPLOADS_DIR, { recursive: true });
  }
}

declare global {
  var __crmDb: DatabaseSync | undefined;
}

export function getDb(): DatabaseSync {
  if (global.__crmDb) {
    return global.__crmDb;
  }

  ensureDirs();
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  initSchema(db);
  seedIfEmpty(db);

  global.__crmDb = db;
  return db;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'CSM',
      telegram_username TEXT,
      telegram_chat_id TEXT,
      avatar_color TEXT NOT NULL DEFAULT '#4f46e5',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_name TEXT,
      email TEXT,
      phone TEXT,
      inn TEXT,
      website TEXT,
      socials TEXT NOT NULL DEFAULT '{}',
      stage TEXT NOT NULL DEFAULT 'new',
      responsible_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
      last_commit TEXT,
      last_commit_at TEXT,
      crm_deal_url TEXT,
      crm_lead_url TEXT,
      crm_counterparty_url TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
      parent_task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      assignee_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
      deadline TEXT,
      reschedule_count INTEGER NOT NULL DEFAULT 0,
      is_personal INTEGER NOT NULL DEFAULT 0,
      is_meeting INTEGER NOT NULL DEFAULT 0,
      telegram_remind_before_mins INTEGER NOT NULL DEFAULT 60,
      telegram_reminded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      source TEXT NOT NULL DEFAULT 'telegram',
      sender_name TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'in',
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS call_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      audio_filename TEXT,
      duration_seconds INTEGER,
      notes TEXT,
      transcript TEXT,
      translated_text TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bpm_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_bpm_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      bpm_url TEXT NOT NULL,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bpm_deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_bpm_id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      account_id INTEGER REFERENCES bpm_accounts(id) ON DELETE SET NULL,
      product_id TEXT,
      product_name TEXT,
      stage_id TEXT,
      stage_name TEXT,
      amount REAL NOT NULL DEFAULT 0,
      owner_id TEXT,
      owner_name TEXT,
      bpm_url TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bpm_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES bpm_accounts(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      position TEXT,
      phone TEXT,
      email TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM team_members")
    .get() as { count: number };

  if (countRow.count > 0) return;

  const insertMember = db.prepare(
    `INSERT INTO team_members (name, role, telegram_username, avatar_color) VALUES (?, ?, ?, ?)`
  );
  const m1 = insertMember.run("Игорь", "Team Lead CSM", "@igor_csm", "#4f46e5").lastInsertRowid;
  const m2 = insertMember.run("Алина", "Senior CSM", "@alina_csm", "#ec4899").lastInsertRowid;
  const m3 = insertMember.run("Максим", "CSM", "@max_csm", "#06b6d4").lastInsertRowid;
  const m4 = insertMember.run("Дарья", "CSM", "@daria_csm", "#10b981").lastInsertRowid;

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`
  );
  const defaultSettings: AppSettings = {
    telegram_bot_token: "",
    telegram_default_chat_id: "",
    ai_provider: "none",
    openai_api_key: "",
    gemini_api_key: "",
    wip_limit: 20,
    reschedule_warn_threshold: 3,
    current_user_id: Number(m1),
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, JSON.stringify(v));
  }

  const insertClient = db.prepare(`
    INSERT INTO clients (
      name, contact_name, email, phone, inn, website, socials,
      stage, responsible_id, last_commit, last_commit_at,
      crm_deal_url, crm_lead_url, crm_counterparty_url, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const isoAgo = (hours: number) =>
    new Date(now.getTime() - hours * 3600 * 1000).toISOString();
  const isoAhead = (hours: number) =>
    new Date(now.getTime() + hours * 3600 * 1000).toISOString().slice(0, 16);

  const c1 = insertClient.run(
    "ООО «ТехноВектор»",
    "Алексей Смирнов",
    "a.smirnov@technovector.ru",
    "+7 (999) 123-45-67",
    "7707083893",
    "https://technovector.ru",
    JSON.stringify({ telegram: "@asmirnov_tv", whatsapp: "+79991234567" }),
    "kyc",
    m1,
    "Договорились, что до пятницы пришлют скан устава и реквизиты для прохождения КУС.",
    isoAgo(4),
    "https://crm.example.com/deals/1042",
    "https://crm.example.com/leads/508",
    "https://crm.example.com/companies/88",
    "Крупный клиент на интеграцию API, важна быстрая проверка КУС."
  ).lastInsertRowid;

  const c2 = insertClient.run(
    "ИП Ковалёва (BeautyBox)",
    "Марина Ковалёва",
    "marina@beautybox.shop",
    "+7 (916) 555-22-11",
    "772812345678",
    "https://beautybox.shop",
    JSON.stringify({ telegram: "@marina_bb", instagram: "https://instagram.com/beautybox" }),
    "registration",
    m2,
    "Отправили ссылку на регистрацию кабинета, ждём подтверждения почты.",
    isoAgo(18),
    "https://crm.example.com/deals/1055",
    "https://crm.example.com/leads/519",
    "https://crm.example.com/companies/91",
    "Магазин косметики, хотят подключить рассылки и эквайринг."
  ).lastInsertRowid;

  const c3 = insertClient.run(
    "Global Logistics Group",
    "John Miller",
    "j.miller@globallogistics.io",
    "+1 (415) 890-3344",
    "9909543210",
    "https://globallogistics.io",
    JSON.stringify({ telegram: "@jmiller_gl", linkedin: "https://linkedin.com/in/jmiller" }),
    "active",
    m1,
    "Согласовали ежемесячный отчёт и расширение тарифа со следующего месяца.",
    isoAgo(30),
    "https://crm.example.com/deals/998",
    "https://crm.example.com/leads/412",
    "https://crm.example.com/companies/64",
    "Англоязычный контакт, звонки часто на английском (удобен перевод)."
  ).lastInsertRowid;

  const c4 = insertClient.run(
    "Студия «Цифра»",
    "Дмитрий Волков",
    "volkov@cifra.design",
    "+7 (925) 777-88-99",
    "7714987654",
    "https://cifra.design",
    JSON.stringify({ telegram: "@volkov_cifra", vk: "https://vk.com/cifra_design" }),
    "new",
    m3,
    "Первое касание в Telegram, запросили презентацию и прайс.",
    isoAgo(2),
    "",
    "https://crm.example.com/leads/530",
    "",
    ""
  ).lastInsertRowid;

  const insertTask = db.prepare(`
    INSERT INTO tasks (
      client_id, title, description, status, priority, assignee_id,
      deadline, reschedule_count, is_personal, is_meeting
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertTask.run(
    c1,
    "Проверить документы КУС от ТехноВектор",
    "Сверить устав, ИНН и доверенность подписанта.",
    "in_progress",
    "high",
    m1,
    isoAhead(20),
    0,
    0,
    0
  );
  insertTask.run(
    c1,
    "Созвон по технической интеграции API",
    "Обсудить вебхуки и тестовый стенд.",
    "todo",
    "medium",
    m1,
    isoAhead(48),
    0,
    0,
    1
  );
  insertTask.run(
    c2,
    "Дожать регистрацию ЛК BeautyBox",
    "Клиентка уже 3 раза переносила созвон по настройке.",
    "in_progress",
    "high",
    m2,
    isoAhead(5),
    3,
    0,
    0
  );
  insertTask.run(
    c3,
    "Подготовить допсоглашение на расширение тарифа",
    "Отправить PDF на подпись Джону.",
    "review",
    "medium",
    m1,
    isoAhead(72),
    1,
    0,
    0
  );
  insertTask.run(
    c4,
    "Отправить коммерческое предложение студии «Цифра»",
    null,
    "todo",
    "low",
    m3,
    isoAhead(26),
    0,
    0,
    0
  );

  // Personal tasks
  insertTask.run(
    null,
    "Обновить шаблон отчёта ЦСМ за месяц",
    "Добавить метрику по времени прохождения КУС.",
    "in_progress",
    "medium",
    m1,
    isoAhead(30),
    0,
    1,
    0
  );
  insertTask.run(
    null,
    "Разобрать 15 непрочитанных чатов в Telegram",
    null,
    "todo",
    "high",
    m1,
    isoAhead(3),
    0,
    1,
    0
  );

  const insertMsg = db.prepare(`
    INSERT INTO chat_messages (client_id, source, sender_name, direction, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run(c1, "telegram", "Алексей Смирнов", "in", "Добрый день! Подскажите, какие документы нужны для КУС?", isoAgo(6));
  insertMsg.run(c1, "telegram", "Игорь (ЦСМ)", "out", "Привет, Алексей! Нужны устав, карточка предприятия и скан паспорта директора.", isoAgo(5));
  insertMsg.run(c1, "telegram", "Алексей Смирнов", "in", "Ок, соберём и скинем до пятницы.", isoAgo(4));

  insertMsg.run(c3, "telegram", "John Miller", "in", "Hi Igor! Let's have a quick call next week about upgrading our plan.", isoAgo(32));
  insertMsg.run(c3, "telegram", "Игорь (ЦСМ)", "out", "Sure John, I will prepare the proposal and send a calendar invite.", isoAgo(30));

  const insertCall = db.prepare(`
    INSERT INTO call_records (client_id, title, duration_seconds, notes, transcript, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCall.run(
    c1,
    "Установочный звонок по КУС и API",
    420,
    "Клиент готов стартовать на следующей неделе. Главный блокер — проверка службы безопасности.",
    "Игорь: Алексей, привет! Обсудим шаги по подключению. Алексей: Да, нам важно запуститься до 15 числа...",
    isoAgo(24)
  );
}

export function getSettings(): AppSettings {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  const map: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      map[r.key] = JSON.parse(r.value);
    } catch {
      map[r.key] = r.value;
    }
  }
  return {
    telegram_bot_token: String(map.telegram_bot_token ?? ""),
    telegram_default_chat_id: String(map.telegram_default_chat_id ?? ""),
    ai_provider: (map.ai_provider as AppSettings["ai_provider"]) ?? "none",
    openai_api_key: String(map.openai_api_key ?? ""),
    gemini_api_key: String(map.gemini_api_key ?? ""),
    wip_limit: Number(map.wip_limit ?? 20),
    reschedule_warn_threshold: Number(map.reschedule_warn_threshold ?? 3),
    current_user_id: Number(map.current_user_id ?? 1),
  };
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  db.exec("BEGIN");
  try {
    for (const [k, v] of Object.entries(partial)) {
      upsert.run(k, JSON.stringify(v));
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return getSettings();
}

export function parseClientRow(row: Record<string, unknown>): Client {
  let socials: ClientSocials = {};
  if (typeof row.socials === "string") {
    try {
      socials = JSON.parse(row.socials);
    } catch {
      socials = {};
    }
  }
  return {
    ...(row as unknown as Client),
    socials,
  };
}
