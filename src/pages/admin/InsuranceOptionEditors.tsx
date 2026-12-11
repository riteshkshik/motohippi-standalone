import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, ClipboardList, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  type DraftItem, type DraftMake, MAX_LABEL, moveItem, newId, newItem, parseBulk, rowErrors,
} from './insurance-editor';

const iconBtn = 'h-8 w-8 text-muted-foreground hover:text-foreground disabled:opacity-30';

// ── Bulk add ──────────────────────────────────────────────────────────────────

function BulkAddDialog({
  open, onOpenChange, title, existing, onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  existing: string[];
  onAdd: (labels: string[]) => void;
}) {
  const [text, setText] = useState('');
  const taken = useMemo(() => new Set(existing.map((s) => s.trim().toLowerCase())), [existing]);
  const parsed = parseBulk(text);
  const fresh: string[] = [];
  const seen = new Set<string>();
  for (const label of parsed) {
    const key = label.toLowerCase();
    if (taken.has(key) || seen.has(key)) continue;
    seen.add(key);
    fresh.push(label);
  }
  const skipped = parsed.length - fresh.length;

  const close = (o: boolean) => {
    if (!o) setText('');
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Paste one name per line. Names already in the list are skipped.</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          placeholder={'Model one\nModel two\nModel three'}
          className="font-mono text-sm"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">
          {fresh.length} to add{skipped > 0 ? ` · ${skipped} skipped (already listed or repeated)` : ''}
        </p>
        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
          <Button
            disabled={fresh.length === 0}
            onClick={() => {
              onAdd(fresh);
              close(false);
            }}
          >
            Add {fresh.length || ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Row controls shared by both editors ───────────────────────────────────────

function RowControls({
  index, count, active, onMove, onToggle, onDelete, name,
}: {
  index: number;
  count: number;
  active: boolean;
  onMove: (to: number) => void;
  onToggle: (active: boolean) => void;
  onDelete: () => void;
  name: string;
}) {
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <label className="flex items-center gap-1.5 mr-1 text-[11px] text-muted-foreground cursor-pointer select-none">
        <Switch checked={active} onCheckedChange={onToggle} aria-label={`Show ${name || 'item'} on the form`} />
        <span className="w-10">{active ? 'Shown' : 'Hidden'}</span>
      </label>
      <Button type="button" variant="ghost" size="icon" className={iconBtn} disabled={index === 0}
        onClick={() => onMove(index - 1)} aria-label={`Move ${name} up`}>
        <ArrowUp size={15} />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={iconBtn} disabled={index === count - 1}
        onClick={() => onMove(index + 1)} aria-label={`Move ${name} down`}>
        <ArrowDown size={15} />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={`${iconBtn} hover:text-red-400`}
        onClick={onDelete} aria-label={`Delete ${name}`}>
        <Trash2 size={15} />
      </Button>
    </div>
  );
}

function AddRow({
  placeholder, onAdd, onBulk, existing,
}: {
  placeholder: string;
  onAdd: (label: string) => void;
  onBulk?: () => void;
  existing: string[];
}) {
  const [value, setValue] = useState('');
  const trimmed = value.trim();
  const duplicate = !!trimmed && existing.some((e) => e.trim().toLowerCase() === trimmed.toLowerCase());
  const submit = () => {
    if (!trimmed || duplicate) return;
    onAdd(trimmed);
    setValue('');
  };
  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          maxLength={MAX_LABEL}
          className="h-9 bg-white/5 border-white/10"
        />
        <Button type="button" size="sm" onClick={submit} disabled={!trimmed || duplicate}>
          <Plus size={15} className="mr-1" /> Add
        </Button>
        {onBulk && (
          <Button type="button" size="sm" variant="outline" onClick={onBulk} className="border-white/10">
            <ClipboardList size={15} className="mr-1" /> Paste list
          </Button>
        )}
      </div>
      {duplicate && <p className="text-xs text-red-400">“{trimmed}” is already in the list.</p>}
    </div>
  );
}

// ── Simple list (requirements, KMs, call times, models) ──────────────────────

export function OptionListEditor({
  items, onChange, noun, emptyText, allowBulk = false,
}: {
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  /** Singular, lower case: "model", "option". */
  noun: string;
  emptyText?: string;
  allowBulk?: boolean;
}) {
  const [bulkOpen, setBulkOpen] = useState(false);
  const errors = useMemo(() => rowErrors(items), [items]);
  const labels = items.map((i) => i.label);
  const update = (id: string, patch: Partial<DraftItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  return (
    <div className="space-y-2">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">{emptyText ?? `No ${noun}s yet.`}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item, index) => (
            <li key={item.id}>
              <div className={`flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-lg px-2 py-1 ${item.active ? '' : 'opacity-60'}`}>
                <span className="w-6 text-right text-[11px] text-muted-foreground tabular-nums shrink-0">{index + 1}</span>
                <Input
                  value={item.label}
                  onChange={(e) => update(item.id, { label: e.target.value })}
                  maxLength={MAX_LABEL + 20}
                  aria-label={`${noun} ${index + 1} name`}
                  aria-invalid={!!errors[item.id]}
                  className={`h-9 flex-1 min-w-[10rem] bg-white/5 ${errors[item.id] ? 'border-red-500/70 focus-visible:ring-red-500/50' : 'border-white/10'}`}
                />
                <RowControls
                  index={index}
                  count={items.length}
                  active={item.active}
                  name={item.label}
                  onMove={(to) => onChange(moveItem(items, index, to))}
                  onToggle={(active) => update(item.id, { active })}
                  onDelete={() => onChange(items.filter((i) => i.id !== item.id))}
                />
              </div>
              {errors[item.id] && <p className="ml-10 text-xs text-red-400">{errors[item.id]}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="pl-8">
        <AddRow
          placeholder={`Add a ${noun}…`}
          existing={labels}
          onAdd={(label) => onChange([...items, newItem(label)])}
          onBulk={allowBulk ? () => setBulkOpen(true) : undefined}
        />
      </div>
      {allowBulk && (
        <BulkAddDialog
          open={bulkOpen}
          onOpenChange={setBulkOpen}
          title={`Paste ${noun}s`}
          existing={labels}
          onAdd={(added) => onChange([...items, ...added.map(newItem)])}
        />
      )}
    </div>
  );
}

// ── Manufacturers with their models ───────────────────────────────────────────

export function ManufacturerEditor({
  makes, onChange, vehicleName,
}: {
  makes: DraftMake[];
  onChange: (makes: DraftMake[]) => void;
  /** "car" or "bike", for labels. */
  vehicleName: string;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<DraftMake | null>(null);
  const errors = useMemo(() => rowErrors(makes), [makes]);
  const modelProblems = useMemo(() => {
    const out = new Set<string>();
    for (const m of makes) if (Object.keys(rowErrors(m.models)).length) out.add(m.id);
    return out;
  }, [makes]);

  const q = query.trim().toLowerCase();
  const visible = makes
    .map((make, index) => ({ make, index }))
    .filter(({ make }) => !q || make.label.toLowerCase().includes(q) || make.models.some((m) => m.label.toLowerCase().includes(q)));

  const update = (id: string, patch: Partial<DraftMake>) =>
    onChange(makes.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const toggleOpen = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const remove = (id: string) => onChange(makes.filter((m) => m.id !== id));

  const shown = makes.filter((m) => m.active).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[12rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${vehicleName} makes or models…`}
            className="h-9 pl-9 bg-white/5 border-white/10"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {makes.length} makes · {shown} shown · {makes.reduce((n, m) => n + m.models.length, 0)} models
        </p>
      </div>

      {q && visible.length === 0 && <p className="text-sm text-muted-foreground">No makes or models match “{query}”.</p>}

      <ul className="space-y-1.5">
        {visible.map(({ make, index }) => {
          const open = expanded.has(make.id) || (!!q && !make.label.toLowerCase().includes(q));
          const shownModels = make.models.filter((m) => m.active).length;
          return (
            <li key={make.id} className="rounded-xl border border-white/10 bg-white/[0.02]">
              <div className={`flex flex-wrap sm:flex-nowrap items-center gap-2 px-2 py-1.5 ${make.active ? '' : 'opacity-60'}`}>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                  onClick={() => toggleOpen(make.id)}
                  aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} models for ${make.label}`}>
                  <ChevronRight size={16} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
                </Button>
                <Input
                  value={make.label}
                  onChange={(e) => update(make.id, { label: e.target.value })}
                  maxLength={MAX_LABEL + 20}
                  aria-label={`Manufacturer ${index + 1} name`}
                  aria-invalid={!!errors[make.id]}
                  className={`h-9 flex-1 min-w-[10rem] bg-white/5 font-medium ${errors[make.id] ? 'border-red-500/70' : 'border-white/10'}`}
                />
                <button type="button" onClick={() => toggleOpen(make.id)}
                  className={`text-[11px] whitespace-nowrap px-2 py-0.5 rounded-full border ${modelProblems.has(make.id) ? 'border-red-500/50 text-red-400' : 'border-white/10 text-muted-foreground'}`}>
                  {make.models.length} models{shownModels !== make.models.length ? ` · ${make.models.length - shownModels} hidden` : ''}
                </button>
                <RowControls
                  index={index}
                  count={makes.length}
                  active={make.active}
                  name={make.label}
                  onMove={(to) => onChange(moveItem(makes, index, to))}
                  onToggle={(active) => update(make.id, { active })}
                  onDelete={() => (make.models.length ? setPendingDelete(make) : remove(make.id))}
                />
              </div>
              {errors[make.id] && <p className="ml-12 -mt-1 mb-1 text-xs text-red-400">{errors[make.id]}</p>}
              {open && (
                <div className="border-t border-white/10 px-3 py-3 sm:pl-10">
                  <OptionListEditor
                    items={make.models}
                    onChange={(models) => update(make.id, { models })}
                    noun="model"
                    emptyText="No models yet. Customers will see an empty model list for this make."
                    allowBulk
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <AddRow
        placeholder={`Add a ${vehicleName} manufacturer…`}
        existing={makes.map((m) => m.label)}
        onAdd={(label) => {
          const make: DraftMake = { id: newId(), label, active: true, models: [] };
          onChange([...makes, make]);
          setExpanded((prev) => new Set(prev).add(make.id));
          setQuery('');
        }}
      />

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDelete?.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              This also deletes its {pendingDelete?.models.length} models. To keep them but stop showing this make,
              switch it to Hidden instead. Nothing is saved until you press Save.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (pendingDelete) remove(pendingDelete.id);
                setPendingDelete(null);
              }}
            >
              Delete make and models
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
