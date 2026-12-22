// Curso de IA — cliente de la API pública (REST).
// La sesión vive en la cookie del servidor; el token también se guarda
// aquí como respaldo. Al abrir, /api/me entra directo sin pedir código.

export type Product = {
  id: string;
  name: string;
  price: number;
  compareAt?: number;
  period: string;
  badge: string;
  desc: string;
  features: string[];
  stripe: string;
  active: boolean;
  givesAccess: boolean;
};

export type PublicData = {
  saleActive: boolean;
  clabe: string;
  concepto: string;
  whatsapp: string;
  guarantee: string;
  products: Product[];
  pinSet: boolean;
};

export type Account = {
  id: number;
  email: string;
  name: string;
  hasAccess: boolean;
  accessUntil: string | null;
  accessCode: string | null;
  freeForever: boolean;
};

export type Lead = {
  id: number;
  name: string;
  contact: string;
  productId: string;
  productName: string;
  priceMxn: number;
  kind: string;
  status: string;
  accessCode: string | null;
  note: string;
  createdAt: string;
};

export type PendingPayment = {
  id: number;
  folio: string;
  email: string;
  productId: string;
  amount: number;
  method: string | null;
};

const TOKEN_KEY = "curso-ia-token";
const EMAIL_KEY = "curso-ia-email";

export function getToken(): string {
  try { return localStorage.getItem(TOKEN_KEY) ?? ""; } catch { return ""; }
}
export function saveToken(token: string): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* la cookie del servidor sigue guardando la sesión */ }
}
export function getSavedEmail(): string {
  try { return localStorage.getItem(EMAIL_KEY) ?? ""; } catch { return ""; }
}
export function saveEmail(email: string): void {
  try { localStorage.setItem(EMAIL_KEY, email); } catch { /* sin almacén */ }
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, {
    method: init?.method ?? "GET",
    headers,
    credentials: "same-origin",
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string } & T;
  if (!res.ok || data.ok === false) {
    throw new Error(data.error ?? "Algo salió mal. Revisa tu conexión e inténtalo de nuevo.");
  }
  return data;
}

export const api = {
  getPublic: () => call<PublicData & { ok: true }>("/api/state"),
  me: () => call<{ ok: true; account: Account; doneLessons: string[] }>("/api/me"),
  requestCode: (email: string) =>
    call<{ ok: true; sent: boolean; message: string; devCode?: string }>("/api/auth/request-code", {
      method: "POST",
      body: { email },
    }),
  verifyEmailCode: (email: string, code: string, name?: string) =>
    call<{ ok: true; token: string; account: Account; doneLessons: string[] }>("/api/auth/verify-code", {
      method: "POST",
      body: { email, code, name },
    }),
  verifyAccessCode: (code: string) =>
    call<{ ok: true; valid: boolean; token?: string; name: string; account?: Account; doneLessons: string[] }>(
      "/api/access/verify-code",
      { method: "POST", body: { code } },
    ),
  logout: () => call<{ ok: true }>("/api/auth/logout", { method: "POST", body: {} }),
  saveName: (name: string) =>
    call<{ ok: true; account: Account }>("/api/profile", { method: "POST", body: { name } }),
  saveProgress: (lessonId: string, done: boolean) =>
    call<{ ok: true; doneLessons: string[] }>("/api/progress", { method: "POST", body: { lessonId, done } }),
  submitLead: (args: { name: string; contact: string; productId: string; kind: string; note: string }) =>
    call<{ ok: true; id: number; productName: string; priceMxn: number }>("/api/leads", {
      method: "POST",
      body: args,
    }),
  checkout: (args: { name: string; email: string; productId: string; method: "stripe" | "spei"; note: string }) =>
    call<{
      ok: true; folio: string; amount: number; method: string; productName: string;
      stripeLink: string | null; clabe: string | null; concepto: string; note: string;
    }>("/api/checkout", { method: "POST", body: args }),
  paymentStatus: (folio: string, email: string) =>
    call<{ ok: true; folio: string; status: string; amount: number; accessCode: string | null; hasAccess: boolean }>(
      `/api/payments/${encodeURIComponent(folio)}/status?email=${encodeURIComponent(email)}`,
    ),
  setPin: (pin: string, setupCode: string) =>
    call<{ ok: true }>("/api/creator/set-pin", { method: "POST", body: { pin, setupCode } }),
  adminData: (pin: string) =>
    call<{
      ok: true; leads: Lead[]; totalLeads: number; totalPaid: number; revenueMxn: number;
      accounts: number; paymentsPending: PendingPayment[];
    }>("/api/creator/data", { method: "POST", body: { pin } }),
  adminSaveSettings: (args: {
    pin: string; saleActive: boolean; clabe: string; concepto: string;
    whatsapp: string; guarantee: string; products: Product[];
  }) => call<{ ok: true }>("/api/creator/settings", { method: "POST", body: args }),
  adminUpdateLead: (pin: string, id: number, status: string) =>
    call<{ ok: true; accessCode: string | null }>("/api/creator/update-lead", {
      method: "POST",
      body: { pin, id, status },
    }),
  adminDeleteLead: (pin: string, id: number) =>
    call<{ ok: true }>("/api/creator/delete-lead", { method: "POST", body: { pin, id } }),
  adminDecidePayment: (pin: string, paymentId: number, approve: boolean) =>
    call<{ ok: true }>("/api/creator/decide-payment", { method: "POST", body: { pin, paymentId, approve } }),
  adminGrantFounder: (pin: string, email: string) =>
    call<{ ok: true; email: string; freeForever: boolean }>("/api/creator/grant-founder", {
      method: "POST",
      body: { pin, email },
    }),
};
