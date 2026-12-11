export type ClientStage =
  | "new"
  | "registration"
  | "kyc"
  | "onboarding"
  | "active"
  | "paused"
  | "churned";

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  telegram_username: string | null;
  telegram_chat_id: string | null;
  avatar_color: string;
  created_at: string;
}

export interface ClientSocials {
  telegram?: string;
  whatsapp?: string;
  vk?: string;
  instagram?: string;
  linkedin?: string;
}

export interface Client {
  id: number;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  inn: string | null;
  website: string | null;
  socials: ClientSocials;
  stage: ClientStage;
  responsible_id: number | null;
  responsible_name?: string | null;
  responsible_color?: string | null;
  last_commit: string | null;
  last_commit_at: string | null;
  crm_deal_url: string | null;
  crm_lead_url: string | null;
  crm_counterparty_url: string | null;
  notes: string | null;
  active_tasks_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  client_id: number | null;
  client_name?: string | null;
  parent_task_id: number | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: number | null;
  assignee_name?: string | null;
  assignee_color?: string | null;
  deadline: string | null;
  reschedule_count: number;
  is_personal: number;
  is_meeting: number;
  telegram_remind_before_mins: number;
  telegram_reminded: number;
  subtasks?: Task[];
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  client_id: number;
  source: "telegram" | "whatsapp" | "manual";
  sender_name: string;
  direction: "in" | "out";
  text: string;
  created_at: string;
}

export interface CallRecord {
  id: number;
  client_id: number;
  title: string;
  audio_filename: string | null;
  audio_url: string | null;
  duration_seconds: number | null;
  notes: string | null;
  transcript: string | null;
  translated_text: string | null;
  created_at: string;
}

export interface ClientNote {
  id: number;
  client_id: number;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface BpmContact {
  id: number;
  account_id: number;
  full_name: string;
  position: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
}

export interface BpmAccount {
  id: number;
  external_bpm_id: string;
  name: string;
  bpm_url: string;
  client_id: number | null;
  deals_count?: number;
  contacts_count?: number;
  contacts?: BpmContact[];
  created_at: string;
  updated_at: string;
}

export interface BpmDeal {
  id: number;
  external_bpm_id: string;
  title: string;
  created_at: string;
  account_id: number | null;
  account_external_bpm_id?: string | null;
  account_name?: string | null;
  account_bpm_url?: string | null;
  account_client_id?: number | null;
  product_id: string | null;
  product_name: string | null;
  stage_id: string | null;
  stage_name: string | null;
  amount: number;
  owner_id: string | null;
  owner_name: string | null;
  bpm_url: string;
  contacts?: BpmContact[];
  updated_at: string;
}

export interface BpmImportPreviewRow {
  external_bpm_id: string;
  title: string;
  created_at: string;
  account_external_id: string | null;
  account_name: string | null;
  account_bpm_url: string | null;
  product_id: string | null;
  product_name: string | null;
  stage_id: string | null;
  stage_name: string | null;
  amount: number;
  owner_id: string | null;
  owner_name: string | null;
  bpm_url: string;
  deal_action: "create" | "update";
  account_action: "create" | "update" | "none";
}

export interface AppSettings {
  telegram_bot_token: string;
  telegram_default_chat_id: string;
  ai_provider: "none" | "openai" | "gemini";
  openai_api_key: string;
  gemini_api_key: string;
  wip_limit: number;
  reschedule_warn_threshold: number;
  current_user_id: number;
}

export type ThemePresetId =
  | "corporate"
  | "minimal"
  | "cyberpunk"
  | "matcha"
  | "retro"
  | "custom";

export type ColorMode = "system" | "light" | "dark";

export interface CustomThemeConfig {
  preset: ThemePresetId;
  colorMode: ColorMode;
  accentColor: string;
  radiusStyle: "sharp" | "balanced" | "pill";
  fontStyle: "sans" | "mono" | "rounded";
}
