/**
 * Cliente HTTP del ERP — apunta al backend REST.
 * En dev usa el proxy de Vite (/api → http://localhost:3000/api).
 */
const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getToken(): string | null {
  return localStorage.getItem('erp_token');
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem('erp_token', token);
  else localStorage.removeItem('erp_token');
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error ?? data?.message ?? `Error HTTP ${res.status}`,
      data?.code ?? 'API_ERROR',
      data?.details,
    );
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Endpoints del backend (coinciden con controllers del monorepo). */
export const endpoints = {
  health: '/health',
  auth: {
    login: '/auth/login',
    me: '/auth/me',
  },
  masters: {
    categories: '/masters/categories',
    categoryTree: '/masters/categories/tree',
    products: '/masters/products',
    suppliers: '/masters/suppliers',
    customers: '/masters/customers',
    warehouses: '/masters/warehouses',
  },
  purchases: {
    requisitions: '/purchases/requisitions',
    orders: '/purchases/orders',
    receipts: '/purchases/receipts',
    returns: '/purchases/returns',
  },
  inventory: {
    stock: '/inventory/stock',
    movements: '/inventory/movements',
    counts: '/inventory/counts',
  },
  sales: {
    quotes: '/sales/quotes',
    orders: '/sales/orders',
    confirm: '/sales/orders/confirm',
    invoices: '/sales/invoices',
    payments: '/sales/payments',
    dispatches: '/sales/dispatches',
  },
  accounting: {
    periods: '/accounting/periods',
    accounts: '/accounting/accounts',
    journalEntries: '/accounting/journal-entries',
    payables: '/accounting/payables',
  },
  hr: {
    departments: '/hr/departments',
    employees: '/hr/employees',
    attendance: '/hr/attendance',
    vacations: '/hr/vacations',
    payrolls: '/hr/payrolls',
    budgets: '/hr/budgets',
  },
  security: {
    users: '/security/users',
    userStatus: (id: string) => `/security/users/${id}/status`,
    user: (id: string) => `/security/users/${id}`,
  },
  audit: {
    events: '/audit/events',
    summary: '/audit/summary',
  },
  notifications: '/notifications',
  reports: {
    abc: '/reports/abc',
    kpis: '/reports/kpis',
    lowStock: '/reports/low-stock',
    financial: '/reports/financial-summary',
  },
};
