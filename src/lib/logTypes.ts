import type { LogTypeCode, SkillLogData } from "@/lib/supabase/types";

export interface LogField {
  key: string;
  label: string;
  type: "number" | "text" | "select";
  unit?: string;
  step?: string;
  options?: { value: string; label: string }[];
}

export interface LogTypeDef {
  name: string;
  description: string;
  fields: LogField[];
  formatEntry: (data: SkillLogData) => string;
}

function num(data: SkillLogData, key: string): number | null {
  const v = data[key];
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export const LOG_TYPES: Record<LogTypeCode, LogTypeDef> = {
  MA: {
    name: "Makes / attempts",
    description: "Shooting, finishing, catching, saves — anything that either works or doesn't.",
    fields: [
      { key: "attempts", label: "Attempts", type: "number" },
      { key: "makes", label: "Makes", type: "number" },
    ],
    formatEntry: (d) => {
      const attempts = num(d, "attempts");
      const makes = num(d, "makes");
      if (attempts == null || makes == null) return "—";
      const pct = attempts > 0 ? Math.round((makes / attempts) * 100) : 0;
      return `${makes}/${attempts} makes (${pct}%)`;
    },
  },
  TGT: {
    name: "Target accuracy",
    description: "Passes, serves, throws, and shots aimed at a specific zone or target.",
    fields: [
      { key: "attempts", label: "Attempts", type: "number" },
      { key: "hits", label: "On-target hits", type: "number" },
    ],
    formatEntry: (d) => {
      const attempts = num(d, "attempts");
      const hits = num(d, "hits");
      if (attempts == null || hits == null) return "—";
      const pct = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
      return `${hits}/${attempts} on target (${pct}%)`;
    },
  },
  RAT: {
    name: "Rated reps (0-3)",
    description: "Volleyball passing, digging, and out-of-system sets graded on the standard 0-3 scale.",
    fields: [
      { key: "n3", label: "Perfect (3)", type: "number" },
      { key: "n2", label: "Good (2)", type: "number" },
      { key: "n1", label: "Poor (1)", type: "number" },
      { key: "n0", label: "Error (0)", type: "number" },
    ],
    formatEntry: (d) => {
      const n3 = num(d, "n3") ?? 0;
      const n2 = num(d, "n2") ?? 0;
      const n1 = num(d, "n1") ?? 0;
      const n0 = num(d, "n0") ?? 0;
      const total = n3 + n2 + n1 + n0;
      if (total === 0) return "—";
      const avg = (3 * n3 + 2 * n2 + n1) / total;
      return `${avg.toFixed(2)} avg rating (${total} reps)`;
    },
  },
  CNT: {
    name: "Count in a time window",
    description: "Drills scored by how many reps you get in a fixed time.",
    fields: [
      { key: "timeWindowS", label: "Time window", type: "number", unit: "s" },
      { key: "count", label: "Count", type: "number" },
    ],
    formatEntry: (d) => {
      const count = num(d, "count");
      const window = num(d, "timeWindowS");
      if (count == null) return "—";
      return window != null ? `${count} in ${window}s` : `${count}`;
    },
  },
  CLK: {
    name: "Timed drill (fixed course)",
    description: "Agility patterns, cone and ladder drills run against the clock.",
    fields: [{ key: "timeS", label: "Time", type: "number", unit: "s", step: "0.01" }],
    formatEntry: (d) => {
      const t = num(d, "timeS");
      return t != null ? `${t}s` : "—";
    },
  },
  SPR: {
    name: "Sprint / timed distance",
    description: "Straight-line sprints, starts, and time trials over a set distance.",
    fields: [
      { key: "distanceM", label: "Distance", type: "number", unit: "m" },
      { key: "timeS", label: "Time", type: "number", unit: "s", step: "0.01" },
    ],
    formatEntry: (d) => {
      const dist = num(d, "distanceM");
      const t = num(d, "timeS");
      if (dist == null || t == null) return "—";
      return `${dist}m in ${t}s`;
    },
  },
  INT: {
    name: "Intervals",
    description: "Repeat efforts with rest: swim sets, bike/row intervals, shuttle runs.",
    fields: [
      { key: "reps", label: "Reps", type: "number" },
      { key: "splitS", label: "Avg split", type: "number", unit: "s" },
    ],
    formatEntry: (d) => {
      const reps = num(d, "reps");
      const split = num(d, "splitS");
      if (reps == null) return "—";
      return split != null ? `${reps} reps @ avg ${split}s` : `${reps} reps`;
    },
  },
  DUR: {
    name: "Duration session",
    description: "Continuous work where time is the dose: easy runs, mobility flows, recovery.",
    fields: [{ key: "distanceKm", label: "Distance (optional)", type: "number", unit: "km" }],
    formatEntry: (d) => {
      const dist = num(d, "distanceKm");
      return dist != null ? `${dist}km` : "logged";
    },
  },
  HLD: {
    name: "Hold",
    description: "Isometric holds and balance: planks, wall sits, hangs.",
    fields: [{ key: "holdTimeS", label: "Hold time", type: "number", unit: "s" }],
    formatEntry: (d) => {
      const t = num(d, "holdTimeS");
      return t != null ? `${t}s hold` : "—";
    },
  },
  VEL: {
    name: "Velocity",
    description: "Anything measured by radar, sensor, or app: exit velo, shot speed, serve speed.",
    fields: [{ key: "readingKmh", label: "Reading", type: "number", unit: "km/h" }],
    formatEntry: (d) => {
      const v = num(d, "readingKmh");
      return v != null ? `${v} km/h` : "—";
    },
  },
  MAX: {
    name: "Best single result",
    description: "Tests and records: jumps, throws, max reps, juggling streaks.",
    fields: [
      { key: "result", label: "Result", type: "number" },
      { key: "unit", label: "Unit", type: "text" },
    ],
    formatEntry: (d) => {
      const result = num(d, "result");
      const unit = d.unit ? String(d.unit) : "";
      return result != null ? `${result} ${unit}`.trim() : "—";
    },
  },
  SR: {
    name: "Sets x reps (technique / bodyweight)",
    description: "Technique reps and bodyweight or plyo work: takedowns, combos, box jumps.",
    fields: [
      { key: "sets", label: "Sets", type: "number" },
      { key: "reps", label: "Reps per set", type: "number" },
    ],
    formatEntry: (d) => {
      const sets = num(d, "sets");
      const reps = num(d, "reps");
      if (sets == null || reps == null) return "—";
      return `${sets}x${reps}`;
    },
  },
  SRW: {
    name: "Sets x reps x load",
    description: "Weight-room lifts and loaded movements.",
    fields: [
      { key: "sets", label: "Sets", type: "number" },
      { key: "reps", label: "Reps per set", type: "number" },
      { key: "loadKg", label: "Load", type: "number", unit: "kg" },
    ],
    formatEntry: (d) => {
      const sets = num(d, "sets");
      const reps = num(d, "reps");
      const load = num(d, "loadKg");
      if (sets == null || reps == null) return "—";
      return load != null ? `${sets}x${reps} @ ${load}kg` : `${sets}x${reps}`;
    },
  },
  LDD: {
    name: "Loaded push / carry",
    description: "Sled pushes and drags, farmer's carries, partner carries.",
    fields: [
      { key: "loadKg", label: "Load", type: "number", unit: "kg" },
      { key: "distanceM", label: "Distance", type: "number", unit: "m" },
    ],
    formatEntry: (d) => {
      const load = num(d, "loadKg");
      const dist = num(d, "distanceM");
      if (load == null || dist == null) return "—";
      return `${load}kg x ${dist}m`;
    },
  },
  RND: {
    name: "Rounds",
    description: "Sparring, live goes, pad and bag rounds, small-sided games.",
    fields: [
      { key: "rounds", label: "Rounds", type: "number" },
      { key: "roundLengthS", label: "Round length", type: "number", unit: "s" },
    ],
    formatEntry: (d) => {
      const rounds = num(d, "rounds");
      const length = num(d, "roundLengthS");
      if (rounds == null) return "—";
      return length != null ? `${rounds} rounds x ${length}s` : `${rounds} rounds`;
    },
  },
  QLT: {
    name: "Quality-rated reps",
    description: "Technique work with no simple score: footwork patterns, moves, positional drills.",
    fields: [
      { key: "reps", label: "Reps", type: "number" },
      {
        key: "quality",
        label: "Quality",
        type: "select",
        options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}/5` })),
      },
    ],
    formatEntry: (d) => {
      const reps = num(d, "reps");
      const quality = d.quality;
      if (reps == null) return "—";
      return quality ? `${reps} reps, quality ${quality}/5` : `${reps} reps`;
    },
  },
  LRN: {
    name: "Study / mental",
    description: "Film study, playbook work, match charting, visualization.",
    fields: [
      { key: "studied", label: "What you studied", type: "text" },
      { key: "takeaways", label: "Key takeaways", type: "text" },
    ],
    formatEntry: (d) => (d.studied ? String(d.studied) : "logged"),
  },
};
