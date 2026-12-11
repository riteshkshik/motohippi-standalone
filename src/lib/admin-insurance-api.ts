import { customFetch, ApiError } from '@workspace/api-client-react/custom-fetch';

// Shapes used by the admin endpoints under /api/admin/insurance/form-options.
// Unlike the public endpoint, these include hidden (inactive) items.

export interface OptionItem {
  label: string;
  active: boolean;
}

export interface Manufacturer extends OptionItem {
  models: OptionItem[];
}

export interface AdminInsuranceFormOptions {
  requirements: OptionItem[];
  kmsOptions: OptionItem[];
  preferredTimes: OptionItem[];
  /** How many years back "Year of purchase" goes, counting this year. */
  yearRange: number;
  car: { manufacturers: Manufacturer[] };
  bike: { manufacturers: Manufacturer[] };
}

export interface StoredOptions {
  options: AdminInsuranceFormOptions;
  version: number;
  updatedAt: string | null;
  updatedBy: { id: number; name: string } | null;
  source: 'database' | 'defaults';
}

export interface HistoryEntry {
  version: number;
  savedAt: string;
  updatedBy: { id: number; name: string } | null;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

const BASE = '/api/admin/insurance/form-options';

export const getAdminInsuranceOptions = () =>
  customFetch<StoredOptions>(BASE, { responseType: 'json' });

export const saveAdminInsuranceOptions = (version: number, options: AdminInsuranceFormOptions) =>
  customFetch<{ version: number; updatedAt: string }>(BASE, {
    method: 'PUT',
    body: JSON.stringify({ version, options }),
    headers: { 'content-type': 'application/json' },
    responseType: 'json',
  });

export const getAdminInsuranceHistory = () =>
  customFetch<HistoryEntry[]>(`${BASE}/history`, { responseType: 'json' });

export const restoreAdminInsuranceVersion = (restoreVersion: number, currentVersion: number) =>
  customFetch<{ version: number; updatedAt: string }>(`${BASE}/restore/${restoreVersion}`, {
    method: 'POST',
    body: JSON.stringify({ version: currentVersion }),
    headers: { 'content-type': 'application/json' },
    responseType: 'json',
  });

/** Turns an API failure into something the page can show. */
export function describeApiError(err: unknown): {
  status: number | null;
  message: string;
  issues: ValidationIssue[];
  currentVersion?: number;
} {
  if (err instanceof ApiError) {
    const data = (err.data ?? {}) as any;
    return {
      status: err.status,
      message: typeof data.error === 'string' ? data.error : err.message,
      issues: Array.isArray(data.issues) ? data.issues : [],
      currentVersion: typeof data.currentVersion === 'number' ? data.currentVersion : undefined,
    };
  }
  return {
    status: null,
    message: err instanceof Error ? err.message : 'Something went wrong. Check your connection and try again.',
    issues: [],
  };
}
