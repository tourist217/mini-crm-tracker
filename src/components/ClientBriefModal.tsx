"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { ModalDialog } from "./ModalDialog";

interface ClientBriefModalProps {
  open: boolean;
  onClose: () => void;
  clientId: number;
  clientName: string;
}

export function ClientBriefModal({
  open,
  onClose,
  clientId,
  clientName,
}: ClientBriefModalProps) {
  const [loading, setLoading] = useState(false);
  const [structured, setStructured] = useState<string[]>([]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadBrief() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/brief`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Ошибка генерации выжимки");
      } else {
        setStructured(data.structured ?? []);
        setAiSummary(data.aiSummary ?? null);
      }
    } catch {
      setError("Сетевая ошибка при получении выжимки");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      loadBrief();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clientId]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Выжимка перед звонком — ${clientName}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-[var(--text-secondary)]">
            Краткая сводка: последний коммит, открытые задачи, итоги звонков и
            переписка.
          </p>
          <button
            type="button"
            onClick={loadBrief}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-elevated)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Обновить
          </button>
        </div>

        {error && (
          <div className="rounded-[var(--radius-sm)] border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-500">
            {error}
          </div>
        )}

        {aiSummary && (
          <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <Sparkles className="h-4 w-4" />
              AI-выжимка для звонка
            </div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed">
              {aiSummary}
            </div>
          </div>
        )}

        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Ключевые факты по клиенту
          </div>
          {loading && structured.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">Собираем данные...</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {structured.map((line, i) => (
                <li
                  key={i}
                  className="rounded-[var(--radius-sm)] bg-[var(--bg-surface)] px-3 py-2"
                >
                  {line}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
