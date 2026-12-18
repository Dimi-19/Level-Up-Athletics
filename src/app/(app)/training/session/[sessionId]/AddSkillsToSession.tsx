"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import type { SkillOption } from "../../SkillLogger";
import { addSkillsToSession } from "../actions";

export function AddSkillsToSession({
  sessionId,
  sport,
  skills,
  alreadyAddedIds,
}: {
  sessionId: string;
  sport: string;
  skills: SkillOption[];
  alreadyAddedIds: Set<string>;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  const sportSkills = useMemo(() => skills.filter((s) => s.sport === sport && !alreadyAddedIds.has(s.id)), [skills, sport, alreadyAddedIds]);

  const subcategories = useMemo(() => {
    const map = new Map<string, SkillOption[]>();
    for (const s of sportSkills) {
      const list = map.get(s.subcategory) ?? [];
      list.push(s);
      map.set(s.subcategory, list);
    }
    return Array.from(map.entries());
  }, [sportSkills]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleAdd() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    startTransition(() => {
      addSkillsToSession(sessionId, ids);
      setSelected(new Set());
    });
  }

  if (sportSkills.length === 0) {
    return <p className="text-sm text-zinc-600">All {sport} drills are already in this session.</p>;
  }

  return (
    <div className={isPending ? "opacity-60" : ""}>
      <div className="max-h-64 space-y-3 overflow-y-auto rounded-xl border border-white/10 p-3">
        {subcategories.map(([subcat, items]) => (
          <div key={subcat}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-600">{subcat || "General"}</p>
            <div className="space-y-1">
              {items.map((skill) => (
                <label key={skill.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm text-zinc-300 hover:bg-white/5">
                  <input
                    type="checkbox"
                    checked={selected.has(skill.id)}
                    onChange={() => toggle(skill.id)}
                    className="accent-emerald-500"
                  />
                  {skill.name}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={handleAdd} disabled={selected.size === 0 || isPending} className="btn-primary mt-3 !px-3 !py-1.5">
        <Plus className="h-4 w-4" /> Add {selected.size > 0 ? selected.size : ""} drill{selected.size === 1 ? "" : "s"}
      </button>
    </div>
  );
}
