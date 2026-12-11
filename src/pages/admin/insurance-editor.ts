import type { AdminInsuranceFormOptions, OptionItem } from '@/lib/admin-insurance-api';

// Editable copy of the options. Every row gets a local id so React keeps inputs
// stable while rows are added, removed and reordered; ids are dropped on save.

export interface DraftItem extends OptionItem {
  id: string;
}

export interface DraftMake extends DraftItem {
  models: DraftItem[];
}

export type Vehicle = 'car' | 'bike';
export type SimpleListKey = 'requirements' | 'kmsOptions' | 'preferredTimes';

export interface Draft {
  requirements: DraftItem[];
  kmsOptions: DraftItem[];
  preferredTimes: DraftItem[];
  yearRange: number;
  car: DraftMake[];
  bike: DraftMake[];
}

let nextId = 0;
export const newId = () => `r${++nextId}`;

export const newItem = (label: string): DraftItem => ({ id: newId(), label, active: true });

const toItems = (list: OptionItem[]): DraftItem[] => list.map((i) => ({ id: newId(), label: i.label, active: i.active }));

export function toDraft(o: AdminInsuranceFormOptions): Draft {
  const makes = (list: AdminInsuranceFormOptions['car']['manufacturers']): DraftMake[] =>
    list.map((m) => ({ id: newId(), label: m.label, active: m.active, models: toItems(m.models) }));
  return {
    requirements: toItems(o.requirements),
    kmsOptions: toItems(o.kmsOptions),
    preferredTimes: toItems(o.preferredTimes),
    yearRange: o.yearRange,
    car: makes(o.car.manufacturers),
    bike: makes(o.bike.manufacturers),
  };
}

const fromItems = (list: DraftItem[]): OptionItem[] => list.map((i) => ({ label: i.label.trim(), active: i.active }));

export function fromDraft(d: Draft): AdminInsuranceFormOptions {
  const makes = (list: DraftMake[]) =>
    list.map((m) => ({ label: m.label.trim(), active: m.active, models: fromItems(m.models) }));
  return {
    requirements: fromItems(d.requirements),
    kmsOptions: fromItems(d.kmsOptions),
    preferredTimes: fromItems(d.preferredTimes),
    yearRange: d.yearRange,
    car: { manufacturers: makes(d.car) },
    bike: { manufacturers: makes(d.bike) },
  };
}

// ── Validation (mirrors the server's rules) ──────────────────────────────────

export const MAX_LABEL = 100;
export const LIST_LIMITS = { simple: 200, makes: 300, models: 300 };

/** Error message per row id, for the rows that have a problem. */
export function rowErrors(list: DraftItem[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const seen = new Map<string, string>();
  for (const item of list) {
    const key = item.label.trim().toLowerCase();
    if (!key) {
      errors[item.id] = 'Name cannot be empty';
      continue;
    }
    if (item.label.trim().length > MAX_LABEL) {
      errors[item.id] = `Name must be at most ${MAX_LABEL} characters`;
      continue;
    }
    const first = seen.get(key);
    if (first) {
      errors[item.id] = 'Duplicate name';
      errors[first] = 'Duplicate name';
    } else {
      seen.set(key, item.id);
    }
  }
  return errors;
}

export interface ProblemSummary {
  /** Human-readable problems, at most one line per list. */
  messages: string[];
  /** Tabs that contain a problem, so they can be marked. */
  tabs: Set<'general' | Vehicle>;
}

export function findProblems(d: Draft): ProblemSummary {
  const messages: string[] = [];
  const tabs = new Set<'general' | Vehicle>();
  const check = (list: DraftItem[], where: string, tab: 'general' | Vehicle, limit: number) => {
    const n = Object.keys(rowErrors(list)).length;
    if (n) {
      messages.push(`${where}: ${n} name${n === 1 ? '' : 's'} empty, too long or duplicated`);
      tabs.add(tab);
    }
    if (list.length > limit) {
      messages.push(`${where}: at most ${limit} allowed`);
      tabs.add(tab);
    }
  };

  check(d.requirements, 'Insurance requirements', 'general', LIST_LIMITS.simple);
  if (d.requirements.length === 0) {
    messages.push('Insurance requirements: add at least one');
    tabs.add('general');
  }
  check(d.kmsOptions, 'KMs driven', 'general', LIST_LIMITS.simple);
  check(d.preferredTimes, 'Preferred call times', 'general', LIST_LIMITS.simple);
  if (!Number.isInteger(d.yearRange) || d.yearRange < 1 || d.yearRange > 50) {
    messages.push('Years to show must be a whole number from 1 to 50');
    tabs.add('general');
  }
  for (const v of ['car', 'bike'] as const) {
    const name = v === 'car' ? 'Car' : 'Bike';
    check(d[v], `${name} manufacturers`, v, LIST_LIMITS.makes);
    for (const m of d[v]) check(m.models, `${name} › ${m.label.trim() || '(unnamed)'} models`, v, LIST_LIMITS.models);
  }
  return { messages, tabs };
}

// ── Change counting ───────────────────────────────────────────────────────────
// Counts added, removed, renamed-away, shown/hidden items and one per reordered
// list. Good enough to tell the admin roughly how much will be saved.

function listChanges(before: OptionItem[], after: OptionItem[]): number {
  const norm = (s: string) => s.trim().toLowerCase();
  const b = new Map(before.map((i) => [norm(i.label), i]));
  const a = new Map(after.map((i) => [norm(i.label), i]));
  let n = 0;
  for (const [k, item] of a) {
    const old = b.get(k);
    if (!old) n++;
    else if (old.active !== item.active || old.label.trim() !== item.label.trim()) n++;
  }
  for (const k of b.keys()) if (!a.has(k)) n++;
  const order = (list: OptionItem[], keep: Map<string, unknown>) =>
    list.map((i) => norm(i.label)).filter((k) => keep.has(k)).join('\n');
  if (order(before, a) !== order(after, b)) n++;
  return n;
}

export function countChanges(before: AdminInsuranceFormOptions, after: AdminInsuranceFormOptions): number {
  let n =
    listChanges(before.requirements, after.requirements) +
    listChanges(before.kmsOptions, after.kmsOptions) +
    listChanges(before.preferredTimes, after.preferredTimes) +
    (before.yearRange !== after.yearRange ? 1 : 0);
  for (const v of ['car', 'bike'] as const) {
    const b = before[v].manufacturers;
    const a = after[v].manufacturers;
    n += listChanges(b, a);
    const oldModels = new Map(b.map((m) => [m.label.trim().toLowerCase(), m.models]));
    for (const m of a) {
      const old = oldModels.get(m.label.trim().toLowerCase());
      if (old) n += listChanges(old, m.models);
    }
  }
  return n;
}

// ── Preview: what the public form will show ──────────────────────────────────

export function previewOf(d: Draft) {
  const active = (list: DraftItem[]) => list.filter((i) => i.active && i.label.trim()).map((i) => i.label.trim());
  const makes = (list: DraftMake[]) =>
    Object.fromEntries(list.filter((m) => m.active && m.label.trim()).map((m) => [m.label.trim(), active(m.models)]));
  const year = new Date().getFullYear();
  const years = Number.isInteger(d.yearRange) && d.yearRange > 0 ? Math.min(d.yearRange, 50) : 0;
  return {
    requirements: active(d.requirements),
    kmsOptions: active(d.kmsOptions),
    preferredTimes: active(d.preferredTimes),
    purchaseYears: Array.from({ length: years }, (_, i) => String(year - i)),
    car: makes(d.car) as Record<string, string[]>,
    bike: makes(d.bike) as Record<string, string[]>,
  };
}

/** Splits pasted text into names: one per line, trimmed, blanks dropped.
 *  (Not split on commas: names like "5,000 - 10,000 km" contain them.) */
export function parseBulk(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
