import type {
  CategoryTotal,
  DateRange,
  ExpenseCategory,
  FilingStatus,
  ImportError,
  Paycheck,
  Platform,
  ProfitSummary,
  Prop22Check,
  TaxPlan,
  Volatility,
  WeekPoint,
  WeekdayPoint
} from '@gigflow/core';

/** Error with the API's machine-readable code and per-field issues. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues: { path: string; message: string }[] = [],
    /** Per-line problems from a CSV import. */
    readonly lineErrors: ImportError[] = []
  ) {
    super(message);
  }
}

async function request<T>(
  method: string,
  url: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data as {
      error?: string;
      message?: string;
      issues?: ApiError['issues'];
      errors?: ImportError[];
    };
    throw new ApiError(
      response.status,
      error.error ?? 'unknown',
      error.message ?? 'Something went wrong.',
      error.issues,
      error.errors
    );
  }
  return data as T;
}

export interface User {
  id: string;
  email: string;
  filingStatus: FilingStatus;
  isDemo: boolean;
  /** Local minimum wage for the Prop 22 check, cents per hour; null = state. */
  localMinWageCents: number | null;
}

export interface ShiftRow {
  id: string;
  date: string;
  platform: Platform;
  minutes: number;
  payCents: number;
  tipsCents: number;
  milesTenths: number;
  engagedMinutes: number | null;
  engagedMilesTenths: number | null;
}
export type ShiftInput = Omit<ShiftRow, 'id'>;

export interface ExpenseRow {
  id: string;
  date: string;
  category: ExpenseCategory;
  amountCents: number;
  platform: Platform | null;
  note: string | null;
}
export type ExpenseInput = Omit<ExpenseRow, 'id'>;

export interface TripRow {
  id: string;
  date: string;
  milesTenths: number;
  purpose: string;
}
export type TripInput = Omit<TripRow, 'id'>;

export interface Summary {
  range: DateRange;
  asOf: string;
  mileageRate: { year: number; tenthCentsPerMile: number };
  profit: ProfitSummary;
  weekly: WeekPoint[];
  weekday: WeekdayPoint[];
  volatility: Volatility;
  expensesByCategory: CategoryTotal[];
  tax: {
    year: number;
    asOf: string;
    ytdGrossCents: number;
    ytdTaxableProfitCents: number;
    plan: TaxPlan;
  } | null;
  paycheck: Paycheck;
  prop22: Prop22Check;
  taxUnavailableReason: string | null;
}

export interface ProfileChanges {
  filingStatus?: FilingStatus;
  localMinWageCents?: number | null;
}

export type RecordKind = 'shifts' | 'expenses' | 'trips';
export interface RecordTypes {
  shifts: { row: ShiftRow; input: ShiftInput };
  expenses: { row: ExpenseRow; input: ExpenseInput };
  trips: { row: TripRow; input: TripInput };
}

export const api = {
  me: () => request<{ user: User }>('GET', '/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('POST', '/api/auth/login', { email, password }),
  signup: (email: string, password: string) =>
    request<{ user: User }>('POST', '/api/auth/signup', { email, password }),
  demo: () => request<{ user: User }>('POST', '/api/auth/demo'),
  logout: () => request<undefined>('POST', '/api/auth/logout'),
  updateProfile: (changes: ProfileChanges) =>
    request<{ user: User }>('PUT', '/api/profile', changes),
  importCsv: (kind: RecordKind, csv: string) =>
    request<{ imported: number }>('POST', `/api/import/${kind}`, { csv }),
  summary: ({ start, end }: DateRange) =>
    request<Summary>('GET', `/api/summary?from=${start}&to=${end}`),
  list: <K extends RecordKind>(kind: K, { start, end }: DateRange) =>
    request<{ items: RecordTypes[K]['row'][] }>(
      'GET',
      `/api/${kind}?from=${start}&to=${end}`
    ),
  create: <K extends RecordKind>(kind: K, input: RecordTypes[K]['input']) =>
    request<{ item: RecordTypes[K]['row'] }>('POST', `/api/${kind}`, input),
  update: <K extends RecordKind>(
    kind: K,
    id: string,
    input: RecordTypes[K]['input']
  ) =>
    request<{ item: RecordTypes[K]['row'] }>(
      'PUT',
      `/api/${kind}/${encodeURIComponent(id)}`,
      input
    ),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ user: User }>('POST', '/api/account/password', {
      currentPassword,
      newPassword
    }),
  logoutAll: () => request<undefined>('POST', '/api/auth/logout-all'),
  deleteAccount: (password?: string) =>
    request<undefined>('DELETE', '/api/account', { password }),
  /** Same-origin URL; the browser sends the session cookie and downloads the file. */
  exportUrl: (kind: RecordKind) => `/api/export/${kind}`,
  remove: (kind: RecordKind, id: string) =>
    request<undefined>('DELETE', `/api/${kind}/${encodeURIComponent(id)}`)
};
