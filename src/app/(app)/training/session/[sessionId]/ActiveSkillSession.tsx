"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Plus, Square, X } from "lucide-react";
import type { LogTypeCode, SkillLogData } from "@/lib/supabase/types";
import { LOG_TYPES } from "@/lib/logTypes";
import { addSkillEntry, confirmSkillEntry, deleteSkillEntry, endSkillSession } from "../actions";
import { AddSkillsToSession } from "./AddSkillsToSession";
import type { SkillOption } from "../../SkillLogger";

export interface SessionSkillEntry {
  id: string;
  data: SkillLogData;
  durationMin: number | null;
  rpe: number | null;
  notes: string | null;
  isConfirmed: boolean;
}

export interface SessionSkill {
  skillId: string;
  name: string;
  subcategory: string;
  logType: LogTypeCode;
  entries: SessionSkillEntry[];
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function ActiveSkillSession({
  sessionId,
  sport,
  startedAt,
  initialSkills,
  allSkills,
}: {
  sessionId: string;
  sport: string;
  startedAt: string;
  initialSkills: SessionSkill[];
  allSkills: SkillOption[];
}) {
  const [now, setNow] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, { data: SkillLogData; durationMin: string; rpe: string; notes: string }>>({});
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    const timeout = setTimeout(() => setNow(Date.now()), 0);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  const elapsedMs = now - new Date(startedAt).getTime();
  const alreadyAddedIds = new Set(initialSkills.map((s) => s.skillId));

  function getDraft(entryId: string) {
    return drafts[entryId] ?? { data: {}, durationMin: "", rpe: "", notes: "" };
  }

  function updateDraftField(entryId: string, key: string, value: string) {
    setDrafts((prev) => ({
      ...prev,
      [entryId]: { ...getDraft(entryId), data: { ...getDraft(entryId).data, [key]: value } },
    }));
  }

  function updateDraftMeta(entryId: string, field: "durationMin" | "rpe" | "notes", value: string) {
    setDrafts((prev) => ({ ...prev, [entryId]: { ...getDraft(entryId), [field]: value } }));
  }

  function handleAddEntry(skillId: string) {
    startTransition(() => {
      addSkillEntry(sessionId, skillId);
    });
  }

  function handleConfirm(entryId: string, logType: LogTypeCode) {
    const draft = getDraft(entryId);
    const fieldDefs = LOG_TYPES[logType]?.fields ?? [];
    const data: SkillLogData = {};
    for (const field of fieldDefs) {
      const raw = draft.data[field.key];
      if (raw == null || raw === "") continue;
      data[field.key] = field.type === "number" ? Number(raw) : String(raw);
    }
    startTransition(() => {
      confirmSkillEntry(sessionId, entryId, {
        data,
        durationMin: draft.durationMin ? Number(draft.durationMin) : null,
        rpe: draft.rpe ? Number(draft.rpe) : null,
        notes: draft.notes.trim() || null,
      });
    });
  }

  function handleDelete(entryId: string) {
    startTransition(() => {
      deleteSkillEntry(sessionId, entryId);
    });
  }

  function handleEndSession() {
    startTransition(() => {
      endSkillSession(sessionId);
    });
  }

  return (
    <div className="space-y-6 pb-24">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between border-b border-white/5 bg-black/90 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div>
          <p className="text-xs text-zinc-500">{sport} session</p>
          <p className="font-mono text-lg font-semibold text-white">{formatDuration(elapsedMs)}</p>
        </div>
        <button type="button" onClick={handleEndSession} disabled={isPending} className="btn-primary">
          End session
        </button>
      </div>

      {initialSkills.map((skill) => {
        const logTypeDef = LOG_TYPES[skill.logType];
        return (
          <div key={skill.skillId} className="card">
            <h2 className="font-semibold text-white">{skill.name}</h2>
            <p className="text-xs text-zinc-500">
              {skill.subcategory} · {logTypeDef?.name}
            </p>

            <div className="mt-3 space-y-2">
              {skill.entries.map((entry) => {
                if (entry.isConfirmed) {
                  return (
                    <div key={entry.id} className="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2">
                      <p className="text-sm text-zinc-200">{logTypeDef?.formatEntry(entry.data)}</p>
                      <button type="button" onClick={() => handleDelete(entry.id)} className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                }

                const draft = getDraft(entry.id);
                return (
                  <div key={entry.id} className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="flex flex-wrap items-end gap-2">
                      {(logTypeDef?.fields ?? []).map((field) =>
                        field.type === "select" ? (
                          <div key={field.key} className="flex flex-col">
                            <label className="text-[11px] text-zinc-500">{field.label}</label>
                            <select
                              value={String(draft.data[field.key] ?? "")}
                              onChange={(e) => updateDraftField(entry.id, field.key, e.target.value)}
                              className="input-field w-20 !py-1"
                            >
                              <option value="" />
                              {field.options?.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div key={field.key} className="flex flex-col">
                            <label className="text-[11px] text-zinc-500">
                              {field.label}
                              {field.unit ? ` (${field.unit})` : ""}
                            </label>
                            <input
                              type={field.type === "number" ? "number" : "text"}
                              step={field.step}
                              value={String(draft.data[field.key] ?? "")}
                              onChange={(e) => updateDraftField(entry.id, field.key, e.target.value)}
                              className="input-field w-20 !py-1"
                            />
                          </div>
                        ),
                      )}
                      <div className="flex flex-col">
                        <label className="text-[11px] text-zinc-500">Min</label>
                        <input
                          type="number"
                          value={draft.durationMin}
                          onChange={(e) => updateDraftMeta(entry.id, "durationMin", e.target.value)}
                          className="input-field w-16 !py-1"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[11px] text-zinc-500">RPE</label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={draft.rpe}
                          onChange={(e) => updateDraftMeta(entry.id, "rpe", e.target.value)}
                          className="input-field w-14 !py-1"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirm(entry.id, skill.logType)}
                        disabled={isPending}
                        className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-500 text-emerald-500 transition hover:bg-emerald-500 hover:text-black disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleAddEntry(skill.skillId)}
              disabled={isPending}
              className="btn-secondary mt-3 !px-3 !py-1.5"
            >
              <Plus className="h-4 w-4" /> Add entry
            </button>
          </div>
        );
      })}

      <div>
        <h2 className="section-title">
          <Square className="h-4 w-4 text-zinc-500" /> Add a drill
        </h2>
        <div className="mt-2">
          <AddSkillsToSession sessionId={sessionId} sport={sport} skills={allSkills} alreadyAddedIds={alreadyAddedIds} />
        </div>
      </div>
    </div>
  );
}
