"use client";

import { useMemo, useState } from "react";
import type { LogTypeCode } from "@/lib/supabase/types";
import { LOG_TYPES } from "@/lib/logTypes";
import { logSkill } from "./actions";

export interface SkillOption {
  id: string;
  sport: string;
  name: string;
  subcategory: string;
  log_type: LogTypeCode;
}

export function SkillLogger({ skills, defaultSport }: { skills: SkillOption[]; defaultSport: string | null }) {
  const sports = useMemo(() => Array.from(new Set(skills.map((s) => s.sport))).sort(), [skills]);
  const initialSport =
    (defaultSport && sports.find((s) => s.toLowerCase() === defaultSport.toLowerCase())) || sports[0] || "General";

  const [sport, setSport] = useState(initialSport);
  const sportSkills = useMemo(() => skills.filter((s) => s.sport === sport), [skills, sport]);
  const [skillId, setSkillId] = useState(sportSkills[0]?.id ?? "");

  const selected = skills.find((s) => s.id === skillId) ?? sportSkills[0];
  const logTypeDef = selected ? LOG_TYPES[selected.log_type] : null;

  const subcategories = useMemo(() => {
    const map = new Map<string, SkillOption[]>();
    for (const s of sportSkills) {
      const list = map.get(s.subcategory) ?? [];
      list.push(s);
      map.set(s.subcategory, list);
    }
    return Array.from(map.entries());
  }, [sportSkills]);

  function handleSportChange(next: string) {
    setSport(next);
    const firstInSport = skills.find((s) => s.sport === next);
    setSkillId(firstInSport?.id ?? "");
  }

  return (
    <form action={logSkill} className="card space-y-3">
      <h2 className="font-semibold text-white">Log a skill</h2>
      <input type="hidden" name="logType" value={selected?.log_type ?? ""} />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col">
          <label className="text-xs text-zinc-500">Sport</label>
          <select value={sport} onChange={(e) => handleSportChange(e.target.value)} className="input-field">
            {sports.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col">
          <label className="text-xs text-zinc-500">Skill</label>
          <select
            name="skillId"
            value={skillId}
            onChange={(e) => setSkillId(e.target.value)}
            className="input-field min-w-[260px]"
          >
            {subcategories.map(([subcat, items]) => (
              <optgroup key={subcat} label={subcat || "General"}>
                {items.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="flex flex-col">
          <label className="text-xs text-zinc-500">Date</label>
          <input type="date" name="loggedDate" defaultValue={new Date().toISOString().slice(0, 10)} className="input-field" />
        </div>
      </div>

      {logTypeDef && (
        <div className="flex flex-wrap items-end gap-3 border-t border-white/5 pt-3">
          {logTypeDef.fields.map((field) =>
            field.type === "select" ? (
              <div key={field.key} className="flex flex-col">
                <label className="text-xs text-zinc-500">{field.label}</label>
                <select name={field.key} className="input-field">
                  {field.options?.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div key={field.key} className="flex flex-col">
                <label className="text-xs text-zinc-500">
                  {field.label}
                  {field.unit ? ` (${field.unit})` : ""}
                </label>
                <input type={field.type === "number" ? "number" : "text"} name={field.key} step={field.step} className="input-field w-28" />
              </div>
            ),
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 border-t border-white/5 pt-3">
        <div className="flex flex-col">
          <label className="text-xs text-zinc-500">Duration (min)</label>
          <input type="number" name="durationMin" min="0" className="input-field w-24" />
        </div>
        <div className="flex flex-col">
          <label className="text-xs text-zinc-500">RPE (1-10)</label>
          <input type="number" name="rpe" min="1" max="10" className="input-field w-20" />
        </div>
        <div className="flex flex-1 min-w-[160px] flex-col">
          <label className="text-xs text-zinc-500">Notes</label>
          <input type="text" name="notes" placeholder="optional" className="input-field" />
        </div>
        <div className="flex flex-1 min-w-[160px] flex-col">
          <label className="text-xs text-zinc-500">Video link</label>
          <input type="url" name="videoUrl" placeholder="optional" className="input-field" />
        </div>
        <button type="submit" className="btn-primary">
          Log
        </button>
      </div>
      {logTypeDef && <p className="text-xs text-zinc-600">{logTypeDef.description}</p>}
    </form>
  );
}
