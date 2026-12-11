import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { format } from 'date-fns';
import {
  AlertTriangle, Bike, Car, Eye, ExternalLink, History, Loader2, RefreshCw, RotateCcw, Save, ShieldAlert, SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  type AdminInsuranceFormOptions, type HistoryEntry, type StoredOptions, type ValidationIssue,
  describeApiError, getAdminInsuranceHistory, getAdminInsuranceOptions, restoreAdminInsuranceVersion,
  saveAdminInsuranceOptions,
} from '@/lib/admin-insurance-api';
import {
  type Draft, type SimpleListKey, type Vehicle, countChanges, findProblems, fromDraft, previewOf, toDraft,
} from './insurance-editor';
import { ManufacturerEditor, OptionListEditor } from './InsuranceOptionEditors';

type TabKey = 'car' | 'bike' | 'general' | 'preview';

const card = 'rounded-2xl bg-[#111317] border border-white/10 p-4 md:p-6';
const when = (iso: string) => format(new Date(iso), 'd MMM yyyy, h:mm a');

// ── Page ──────────────────────────────────────────────────────────────────────

export default function InsuranceOptionsAdmin() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const [stored, setStored] = useState<StoredOptions | null>(null);
  const [baseline, setBaseline] = useState<AdminInsuranceFormOptions | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState<{ status: number | null; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<TabKey>('car');

  const [saving, setSaving] = useState(false);
  const [saveIssues, setSaveIssues] = useState<{ message: string; issues: ValidationIssue[] } | null>(null);
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  // The save bar is position:fixed (the app layout's overflow settings stop
  // position:sticky from working), so line it up with this page's column.
  const columnRef = useRef<HTMLDivElement>(null);
  const [barBox, setBarBox] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = columnRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const pad = 16; // px-4 on the column
      const left = Math.round(r.left + pad);
      const width = Math.round(r.width - pad * 2);
      // Only update when it moved, or every render would trigger another one.
      setBarBox((prev) => (prev && prev.left === left && prev.width === width ? prev : { left, width }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
    // Re-attach once the column exists (it isn't rendered while loading).
  }, [!!draft, !!stored]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getAdminInsuranceOptions();
      const fresh = toDraft(data.options);
      setStored(data);
      setBaseline(fromDraft(fresh));
      setDraft(fresh);
      setSaveIssues(null);
      setConflictVersion(null);
    } catch (err) {
      const e = describeApiError(err);
      setLoadError({ status: e.status, message: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const current = useMemo(() => (draft ? fromDraft(draft) : null), [draft]);
  const dirty = useMemo(
    () => !!current && !!baseline && JSON.stringify(current) !== JSON.stringify(baseline),
    [current, baseline],
  );
  const changeCount = useMemo(() => (dirty && current && baseline ? countChanges(baseline, current) : 0), [dirty, current, baseline]);
  const problems = useMemo(() => (draft ? findProblems(draft) : null), [draft]);
  const hasProblems = !!problems && problems.messages.length > 0;

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const save = async (version: number) => {
    if (!current || hasProblems) return;
    setSaving(true);
    setSaveIssues(null);
    try {
      const result = await saveAdminInsuranceOptions(version, current);
      toast({ title: `Saved as version ${result.version}`, description: 'The insurance form shows the new options within about a minute.' });
      await load();
    } catch (err) {
      const e = describeApiError(err);
      if (e.status === 409) setConflictVersion(e.currentVersion ?? null);
      else setSaveIssues({ message: e.message, issues: e.issues });
    } finally {
      setSaving(false);
    }
  };

  const setList = (key: SimpleListKey) => (items: Draft[SimpleListKey]) =>
    setDraft((d) => (d ? { ...d, [key]: items } : d));
  const setMakes = (v: Vehicle) => (makes: Draft[Vehicle]) => setDraft((d) => (d ? { ...d, [v]: makes } : d));

  // ── Access states ──
  if (authLoading || (isLoggedIn && !user)) return <CenteredSpinner />;
  if (!isLoggedIn) {
    return (
      <Message icon={<ShieldAlert size={28} />} title="Sign in required">
        <Link href="/login"><Button>Sign in</Button></Link>
      </Message>
    );
  }
  if (!isAdmin || loadError?.status === 403) {
    return <Message icon={<ShieldAlert size={28} />} title="You don't have access to this page">Only admins can edit the insurance form options.</Message>;
  }
  if (loadError && !draft) {
    return (
      <Message icon={<AlertTriangle size={28} />} title="Couldn't load the form options">
        <p className="mb-4">{loadError.message}</p>
        <Button onClick={load} disabled={loading}>{loading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <RefreshCw size={16} className="mr-2" />}Try again</Button>
      </Message>
    );
  }
  if (!draft || !stored || !problems) return <CenteredSpinner />;

  const tabMark = (t: 'general' | Vehicle) =>
    problems.tabs.has(t) ? <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-red-500" aria-label="has problems" /> : null;

  return (
    <div ref={columnRef} className="max-w-5xl mx-auto px-4 py-6 md:py-10 pb-48 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
            <SlidersHorizontal size={13} /> Admin
          </p>
          <h1 className="text-2xl md:text-3xl font-bold mt-1">Insurance form options</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Edit the dropdowns on the Insurance page. Hidden items stay here but aren't shown to customers.
            Nothing changes on the site until you press Save.
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {stored.version === 0
              ? 'Nothing saved yet: showing the built-in lists.'
              : `Version ${stored.version}${stored.updatedAt ? ` · saved ${when(stored.updatedAt)}` : ''}${stored.updatedBy ? ` by ${stored.updatedBy.name}` : stored.version === 1 ? ' automatically from the original lists' : ''}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="border-white/10" onClick={() => setHistoryOpen(true)}>
            <History size={15} className="mr-1.5" /> History
          </Button>
          <Link href="/insurance">
            <Button variant="outline" size="sm" className="border-white/10">
              <ExternalLink size={15} className="mr-1.5" /> Insurance page
            </Button>
          </Link>
        </div>
      </div>

      {stored.source === 'defaults' && stored.version > 0 && (
        <Banner tone="warn">
          The saved options (version {stored.version}) couldn't be read, so the built-in lists are shown and served to customers.
          Saving here replaces the unreadable version.
        </Banner>
      )}

      {conflictVersion !== null && (
        <Banner tone="error">
          <p className="font-semibold">Someone else saved a newer version{conflictVersion ? ` (version ${conflictVersion})` : ''} while you were editing.</p>
          <p className="mt-1">Reload to get their version (your unsaved changes here will be lost), or overwrite it with yours.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <Button size="sm" onClick={load} disabled={loading}><RefreshCw size={14} className="mr-1.5" /> Reload latest</Button>
            <Button size="sm" variant="outline" className="border-red-400/40 text-red-200" onClick={() => setConfirmOverwrite(true)}>
              Overwrite with my changes
            </Button>
          </div>
        </Banner>
      )}

      {saveIssues && (
        <Banner tone="error">
          <p className="font-semibold">Couldn't save: {saveIssues.message}</p>
          {saveIssues.issues.length > 0 && (
            <ul className="list-disc ml-5 mt-1 space-y-0.5">
              {saveIssues.issues.slice(0, 8).map((i, n) => <li key={n}><code className="text-xs">{i.path}</code>: {i.message}</li>)}
            </ul>
          )}
        </Banner>
      )}

      {hasProblems && (
        <Banner tone="warn">
          <p className="font-semibold">Fix these before saving:</p>
          <ul className="list-disc ml-5 mt-1 space-y-0.5">
            {problems.messages.slice(0, 8).map((m) => <li key={m}>{m}</li>)}
            {problems.messages.length > 8 && <li>…and {problems.messages.length - 8} more</li>}
          </ul>
        </Banner>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList className="bg-white/5 border border-white/10 h-auto p-1 flex-wrap">
          <TabsTrigger value="car" className="gap-1.5"><Car size={15} /> Car{tabMark('car')}</TabsTrigger>
          <TabsTrigger value="bike" className="gap-1.5"><Bike size={15} /> Bike{tabMark('bike')}</TabsTrigger>
          <TabsTrigger value="general" className="gap-1.5"><SlidersHorizontal size={15} /> General{tabMark('general')}</TabsTrigger>
          <TabsTrigger value="preview" className="gap-1.5"><Eye size={15} /> Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="car" className={card}>
          <SectionTitle title="Car manufacturers and models" hint="Open a make to edit its models. Order here is the order customers see." />
          <ManufacturerEditor makes={draft.car} onChange={setMakes('car')} vehicleName="car" />
        </TabsContent>

        <TabsContent value="bike" className={card}>
          <SectionTitle title="Bike manufacturers and models" hint="Open a make to edit its models. Order here is the order customers see." />
          <ManufacturerEditor makes={draft.bike} onChange={setMakes('bike')} vehicleName="bike" />
        </TabsContent>

        <TabsContent value="general" className="space-y-4">
          <div className={card}>
            <SectionTitle title="Insurance requirement" hint="At least one must exist. The first shown item is pre-selected on the form." />
            <OptionListEditor items={draft.requirements} onChange={setList('requirements')} noun="requirement" />
          </div>
          <div className={card}>
            <SectionTitle title="Kilometers driven" />
            <OptionListEditor items={draft.kmsOptions} onChange={setList('kmsOptions')} noun="option" />
          </div>
          <div className={card}>
            <SectionTitle title="Preferred time to call" />
            <OptionListEditor items={draft.preferredTimes} onChange={setList('preferredTimes')} noun="time" />
          </div>
          <div className={card}>
            <SectionTitle title="Year of purchase" hint="How many years the dropdown goes back, counting the current year. The years update automatically each January." />
            <div className="flex items-center gap-3">
              <Input
                type="number"
                min={1}
                max={50}
                value={Number.isFinite(draft.yearRange) ? draft.yearRange : ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, yearRange: e.target.value === '' ? NaN : Number(e.target.value) } : d))}
                className="h-9 w-24 bg-white/5 border-white/10"
                aria-label="Number of years to show"
              />
              <span className="text-sm text-muted-foreground">
                {previewOf(draft).purchaseYears.length > 0
                  ? `Shows ${previewOf(draft).purchaseYears[0]} back to ${previewOf(draft).purchaseYears.at(-1)}`
                  : 'Enter a number from 1 to 50'}
              </span>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="preview" className={card}>
          <SectionTitle title="Preview" hint="The dropdowns as customers will see them after you save. Hidden items and empty names are left out." />
          <FormPreview draft={draft} />
        </TabsContent>
      </Tabs>

      {/* Save bar */}
      {(dirty || saving) && (
        <div className="fixed bottom-24 md:bottom-6 z-40" style={barBox ? { left: barBox.left, width: barBox.width } : { left: 16, right: 16 }}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-[#0b0d10]/95 backdrop-blur px-4 py-3 shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
            <p className="text-sm">
              <span className="font-semibold">{changeCount || 'Some'} unsaved change{changeCount === 1 ? '' : 's'}</span>
              {hasProblems && <span className="text-amber-400"> · fix the problems above to save</span>}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDiscard(true)} disabled={saving}>
                <RotateCcw size={15} className="mr-1.5" /> Discard
              </Button>
              <Button size="sm" onClick={() => save(stored.version)} disabled={saving || hasProblems || conflictVersion !== null}>
                {saving ? <Loader2 size={15} className="mr-1.5 animate-spin" /> : <Save size={15} className="mr-1.5" />}
                Save
              </Button>
            </div>
          </div>
        </div>
      )}

      <Confirm
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="Everything goes back to the last saved version."
        action="Discard changes"
        onConfirm={() => baseline && setDraft(toDraft(baseline))}
      />
      <Confirm
        open={confirmOverwrite}
        onOpenChange={setConfirmOverwrite}
        title="Overwrite the other changes?"
        description="Your version replaces what the other person saved. Their version stays in History, so it can be restored."
        action="Overwrite"
        onConfirm={() => {
          if (conflictVersion === null) return;
          setConflictVersion(null);
          save(conflictVersion);
        }}
      />
      <HistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        currentVersion={stored.version}
        hasUnsavedChanges={dirty}
        onRestored={async (version) => {
          toast({ title: `Restored as version ${version}`, description: 'The insurance form shows it within about a minute.' });
          await load();
        }}
      />
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────────

function CenteredSpinner() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader2 className="animate-spin text-primary" size={28} />
    </div>
  );
}

function Message({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className={`${card} max-w-md text-center`}>
        <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-primary">{icon}</div>
        <h1 className="text-lg font-bold mb-2">{title}</h1>
        <div className="text-sm text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function Banner({ tone, children }: { tone: 'warn' | 'error'; children: React.ReactNode }) {
  const styles = tone === 'error' ? 'border-red-500/40 bg-red-500/10 text-red-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}>
      <AlertTriangle size={18} className="shrink-0 mt-0.5" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
    </div>
  );
}

function Confirm({
  open, onOpenChange, title, description, action, onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  action: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FormPreview({ draft }: { draft: Draft }) {
  const [vehicle, setVehicle] = useState<Vehicle>('car');
  const [make, setMake] = useState('');
  const p = useMemo(() => previewOf(draft), [draft]);
  const makes = vehicle === 'car' ? p.car : p.bike;
  const models = make ? makes[make] ?? [] : [];

  const field = (label: string, items: string[], opts: { value?: string; onChange?: (v: string) => void; empty?: string } = {}) => (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-white/70">{label} <span className="text-muted-foreground font-normal">({items.length})</span></p>
      <Select value={opts.value} onValueChange={opts.onChange}>
        <SelectTrigger className="bg-[#131A26] border-white/10 h-10" disabled={items.length === 0}>
          <SelectValue placeholder={items.length ? 'Open to check' : opts.empty ?? 'Nothing to show'} />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {items.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
        {(['car', 'bike'] as const).map((v) => (
          <button key={v} type="button" onClick={() => { setVehicle(v); setMake(''); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${vehicle === v ? 'bg-primary text-black' : 'text-muted-foreground'}`}>
            {v === 'car' ? <Car size={15} /> : <Bike size={15} />} {v === 'car' ? 'Car' : 'Bike'}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        {field('Insurance requirement', p.requirements)}
        {field('Manufacturer', Object.keys(makes), { value: make, onChange: setMake })}
        {field('Model', models, { empty: make ? 'This make has no shown models' : 'Pick a manufacturer first' })}
        {field('Year of purchase', p.purchaseYears)}
        {field('Kilometers driven', p.kmsOptions)}
        {field('Preferred time to call', p.preferredTimes)}
      </div>
    </div>
  );
}

function HistoryDialog({
  open, onOpenChange, currentVersion, hasUnsavedChanges, onRestored,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  currentVersion: number;
  hasUnsavedChanges: boolean;
  onRestored: (version: number) => Promise<void>;
}) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEntries(null);
    setError(null);
    getAdminInsuranceHistory()
      .then(setEntries)
      .catch((err) => setError(describeApiError(err).message));
  }, [open]);

  const restore = async (version: number) => {
    setRestoring(true);
    setError(null);
    try {
      const result = await restoreAdminInsuranceVersion(version, currentVersion);
      onOpenChange(false);
      await onRestored(result.version);
    } catch (err) {
      const e = describeApiError(err);
      setError(e.status === 409 ? 'Someone saved a newer version in the meantime. Close this, reload the page, and try again.' : e.message);
    } finally {
      setRestoring(false);
      setPending(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Saved versions</DialogTitle>
            <DialogDescription>Restoring saves an old version again as a new one. Nothing in the history is lost.</DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {!entries && !error && <div className="py-6 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>}
          {entries && (
            <ul className="max-h-80 overflow-y-auto divide-y divide-white/10 -mx-1">
              {entries.map((e) => (
                <li key={e.version} className="flex items-center justify-between gap-3 px-1 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      Version {e.version}
                      {e.version === currentVersion && <span className="ml-2 text-[10px] uppercase tracking-wider text-primary">Current</span>}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {when(e.savedAt)} · {e.updatedBy ? e.updatedBy.name : 'Created automatically'}
                    </p>
                  </div>
                  {e.version !== currentVersion && (
                    <Button size="sm" variant="outline" className="border-white/10 shrink-0" disabled={restoring} onClick={() => setPending(e.version)}>
                      Restore
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore version {pending}?</AlertDialogTitle>
            <AlertDialogDescription>
              It's saved as a new version and goes live on the insurance page right away.
              {hasUnsavedChanges ? ' Your unsaved changes on this page will be lost.' : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => pending !== null && restore(pending)}>Restore</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
