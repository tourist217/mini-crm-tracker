"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FileAudio,
  Languages,
  Mic,
  Save,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import { ModalDialog } from "./ModalDialog";

interface CallWindowModalProps {
  open: boolean;
  onClose: () => void;
  clientId: number;
  clientName: string;
  onSaved: () => void;
}

export function CallWindowModal({
  open,
  onClose,
  clientId,
  clientName,
  onSaved,
}: CallWindowModalProps) {
  const [title, setTitle] = useState(`Звонок: ${clientName}`);
  const [notes, setNotes] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(`Звонок: ${clientName}`);
      setStatusMsg(null);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [open, clientName]);

  async function startRecording() {
    setStatusMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `dictaphone_${Date.now()}.webm`, {
          type: "audio/webm",
        });
        setAudioFile(file);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setStatusMsg(
        "Не удалось получить доступ к микрофону. Проверьте разрешения браузера или загрузите аудиофайл."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFile(file);
    setAudioPreviewUrl(URL.createObjectURL(file));
    setStatusMsg(null);
  }

  async function saveCall(autoTranscribe: boolean) {
    setSaving(true);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append("client_id", String(clientId));
      formData.append("title", title.trim() || `Звонок: ${clientName}`);
      formData.append("notes", notes);
      if (seconds > 0) formData.append("duration_seconds", String(seconds));
      if (audioFile) formData.append("audio", audioFile);

      const res = await fetch("/api/calls", {
        method: "POST",
        body: formData,
      });
      const created = await res.json();
      if (!res.ok) {
        setStatusMsg(created.error || "Ошибка сохранения звонка");
        return;
      }

      if (autoTranscribe && created.id && audioFile) {
        setTranscribing(true);
        const trRes = await fetch(`/api/calls/${created.id}/transcribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ translate: true }),
        });
        const trData = await trRes.json();
        setTranscribing(false);
        if (!trRes.ok) {
          setStatusMsg(
            `Запись сохранена! ${trData.error || "Транскрибация не выполнена."}`
          );
          onSaved();
          return;
        }
        if (trData.notes) setNotes(trData.notes);
      }

      onSaved();
      onClose();
    } finally {
      setSaving(false);
      setTranscribing(false);
    }
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Окно звонка — ${clientName}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            Тема звонка
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Dictaphone & Upload */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Диктофон
              </span>
              {recording && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-red-500">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  {mm}:{ss}
                </span>
              )}
            </div>
            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                <Mic className="h-4 w-4" />
                Записать разговор
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-900"
              >
                <Square className="h-4 w-4" />
                Остановить ({mm}:{ss})
              </button>
            )}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Или загрузить аудиофайл
            </span>
            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm hover:border-[var(--accent)]">
              <Upload className="h-4 w-4 text-[var(--accent)]" />
              <span>{audioFile ? audioFile.name : "Выбрать MP3 / WAV / WEBM"}</span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {audioPreviewUrl && (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="mb-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <FileAudio className="h-4 w-4 text-[var(--accent)]" />
              <span>Запись готова к сохранению (останется в архиве клиента):</span>
            </div>
            <audio controls src={audioPreviewUrl} className="w-full" />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            Заметки во время звонка
          </label>
          <textarea
            rows={6}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Пишите ключевые договорённости прямо во время разговора..."
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>

        {statusMsg && (
          <div className="rounded-[var(--radius-sm)] border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm"
          >
            Закрыть
          </button>
          <button
            type="button"
            disabled={saving || transcribing}
            onClick={() => saveCall(false)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-surface)] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving && !transcribing ? "Сохранение..." : "Сохранить запись и заметки"}
          </button>
          {audioFile && (
            <button
              type="button"
              disabled={saving || transcribing}
              onClick={() => saveCall(true)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
            >
              {transcribing ? (
                <>
                  <Sparkles className="h-4 w-4 animate-spin" />
                  Транскрибация...
                </>
              ) : (
                <>
                  <Languages className="h-4 w-4" />
                  Сохранить + Транскрибировать и перевести
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
