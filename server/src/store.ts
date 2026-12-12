// Curso de IA — capa de datos.
// Dos implementaciones del mismo contrato:
//   - PgStore: Postgres en Neon (producción en Render, DATABASE_URL).
//   - MemoryStore: en memoria, solo cuando no hay DATABASE_URL
//     (desarrollo y pruebas locales; se anuncia en el log al arrancar).
import pg from "pg";
import { MIGRATION_SQL } from "./migration-sql.js";

export type Account = {
  id: number;
  email: string;
  name: string;
  accessUntil: string | null;
  accessCode: string | null;
  freeForever: boolean;
  createdAt: string;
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

export type Payment = {
  id: number;
  folio: string;
  accountId: number | null;
  email: string;
  productId: string;
  kind: string;
  amount: number;
  method: string | null;
  status: string;
  createdAt: string;
};

export type BankNotice = {
  id: number;
  messageId: string;
  amountMxn: number;
  concept: string;
  senderName: string;
  bankReference: string;
  trackingKey: string;
  movementId: string;
  processed: boolean;
  createdAt: string;
};

export interface Store {
  readonly kind: "pg" | "memory";
  init(): Promise<void>;
  getOrCreateAccount(email: string): Promise<Account>;
  getAccountById(id: number): Promise<Account | null>;
  getAccountByEmail(email: string): Promise<Account | null>;
  getAccountByAccessCode(code: string): Promise<Account | null>;
  setAccountName(id: number, name: string): Promise<void>;
  setAccess(id: number, accessUntil: string | null, accessCode: string | null): Promise<void>;
  setFreeForever(id: number, value: boolean): Promise<void>;
  countAccounts(): Promise<number>;
  createSession(accountId: number, tokenHash: string, expiresAt: string): Promise<void>;
  touchSession(tokenHash: string, expiresAt: string): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  getAccountBySessionHash(tokenHash: string): Promise<(Account & { sessionExpiresAt: string | null }) | null>;
  createLoginCode(email: string, codeHash: string, expiresAt: string): Promise<void>;
  latestLoginCode(email: string): Promise<{ id: number; codeHash: string; attempts: number; expiresAt: string; usedAt: string | null } | null>;
  bumpLoginAttempts(id: number): Promise<void>;
  markLoginCodeUsed(id: number): Promise<void>;
  createLead(l: Omit<Lead, "id" | "status" | "accessCode" | "createdAt">): Promise<Lead>;
  listLeads(limit?: number): Promise<Lead[]>;
  getLead(id: number): Promise<Lead | null>;
  updateLead(id: number, patch: Partial<Pick<Lead, "status" | "accessCode">>): Promise<Lead | null>;
  deleteLead(id: number): Promise<boolean>;
  listDoneLessons(accountId: number): Promise<string[]>;
  saveProgress(accountId: number, lessonId: string, done: boolean): Promise<string[]>;
  createPayment(p: Omit<Payment, "id" | "status" | "createdAt">): Promise<Payment>;
  getPaymentByFolio(folio: string): Promise<Payment | null>;
  listPayments(status?: string): Promise<Payment[]>;
  listPaymentsByEmail(email: string): Promise<Payment[]>;
  updatePayment(id: number, patch: Partial<Pick<Payment, "status" | "method">>): Promise<Payment | null>;
  countPayments(status?: string): Promise<number>;
  getSetting(key: string): Promise<string | null>;
  getAllSettings(): Promise<Map<string, string>>;
  saveSetting(key: string, value: string): Promise<void>;
  deleteSetting(key: string): Promise<void>;
  getBankNotice(messageId: string): Promise<BankNotice | null>;
  saveBankNotice(n: Omit<BankNotice, "id" | "processed" | "createdAt">): Promise<BankNotice>;
  markBankNoticeProcessed(id: number): Promise<void>;
  listUnprocessedNotices(): Promise<BankNotice[]>;
}

const now = () => new Date().toISOString();
const iso = (v: unknown): string | null =>
  v == null ? null : v instanceof Date ? v.toISOString() : String(v);

// ---------------------------------------------------------------------------
// MemoryStore (desarrollo y pruebas locales, sin DATABASE_URL)
// ---------------------------------------------------------------------------
class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private seq = 1;
  private accounts: Account[] = [];
  private sessions: { accountId: number; tokenHash: string; expiresAt: string }[] = [];
  private codes: { id: number; email: string; codeHash: string; attempts: number; expiresAt: string; usedAt: string | null }[] = [];
  private leads: Lead[] = [];
  private progressRows: { accountId: number; lessonId: string; done: number }[] = [];
  private payments: Payment[] = [];
  private notices: BankNotice[] = [];
  private settings = new Map<string, string>([
    ["setup_hash", "6f7fe4a7fb1603392d4347ef24493974292481e90b62f794e96157c6272412f0"],
  ]);

  async init(): Promise<void> {
    console.warn("[store] Sin DATABASE_URL: usando MemoryStore (solo desarrollo/pruebas).");
  }
  async getOrCreateAccount(email: string) {
    let a = this.accounts.find((x) => x.email === email);
    if (!a) {
      a = { id: this.seq++, email, name: "", accessUntil: null, accessCode: null, freeForever: false, createdAt: now() };
      this.accounts.push(a);
    }
    return { ...a };
  }
  async getAccountById(id: number) { const a = this.accounts.find((x) => x.id === id); return a ? { ...a } : null; }
  async getAccountByEmail(email: string) { const a = this.accounts.find((x) => x.email === email); return a ? { ...a } : null; }
  async getAccountByAccessCode(code: string) { const a = this.accounts.find((x) => x.accessCode === code); return a ? { ...a } : null; }
  async setAccountName(id: number, name: string) { const a = this.accounts.find((x) => x.id === id); if (a && name) a.name = name; }
  async setAccess(id: number, accessUntil: string | null, accessCode: string | null) {
    const a = this.accounts.find((x) => x.id === id);
    if (a) { a.accessUntil = accessUntil; if (accessCode) a.accessCode = accessCode; }
  }
  async setFreeForever(id: number, value: boolean) { const a = this.accounts.find((x) => x.id === id); if (a) a.freeForever = value; }
  async countAccounts() { return this.accounts.length; }
  async createSession(accountId: number, tokenHash: string, expiresAt: string) { this.sessions.push({ accountId, tokenHash, expiresAt }); }
  async touchSession(tokenHash: string, expiresAt: string) { const s = this.sessions.find((x) => x.tokenHash === tokenHash); if (s) s.expiresAt = expiresAt; }
  async deleteSession(tokenHash: string) { this.sessions = this.sessions.filter((x) => x.tokenHash !== tokenHash); }
  async getAccountBySessionHash(tokenHash: string) {
    const s = this.sessions.find((x) => x.tokenHash === tokenHash);
    if (!s) return null;
    const a = this.accounts.find((x) => x.id === s.accountId);
    return a ? { ...a, sessionExpiresAt: s.expiresAt } : null;
  }
  async createLoginCode(email: string, codeHash: string, expiresAt: string) {
    this.codes.push({ id: this.seq++, email, codeHash, attempts: 0, expiresAt, usedAt: null });
  }
  async latestLoginCode(email: string) {
    const rows = this.codes.filter((c) => c.email === email);
    const last = rows[rows.length - 1];
    return last ? { ...last } : null;
  }
  async bumpLoginAttempts(id: number) { const c = this.codes.find((x) => x.id === id); if (c) c.attempts++; }
  async markLoginCodeUsed(id: number) { const c = this.codes.find((x) => x.id === id); if (c) c.usedAt = now(); }
  async createLead(l: Omit<Lead, "id" | "status" | "accessCode" | "createdAt">) {
    const lead: Lead = { ...l, id: this.seq++, status: "nuevo", accessCode: null, createdAt: now() };
    this.leads.push(lead);
    return { ...lead };
  }
  async listLeads(limit = 500) { return [...this.leads].sort((a, b) => b.id - a.id).slice(0, limit).map((l) => ({ ...l })); }
  async getLead(id: number) { const l = this.leads.find((x) => x.id === id); return l ? { ...l } : null; }
  async updateLead(id: number, patch: Partial<Pick<Lead, "status" | "accessCode">>) {
    const l = this.leads.find((x) => x.id === id);
    if (!l) return null;
    Object.assign(l, patch);
    return { ...l };
  }
  async deleteLead(id: number) {
    const before = this.leads.length;
    this.leads = this.leads.filter((x) => x.id !== id);
    return this.leads.length < before;
  }
  async listDoneLessons(accountId: number) {
    return this.progressRows.filter((r) => r.accountId === accountId && r.done === 1).map((r) => r.lessonId);
  }
  async saveProgress(accountId: number, lessonId: string, done: boolean) {
    const row = this.progressRows.find((r) => r.accountId === accountId && r.lessonId === lessonId);
    if (row) row.done = done ? 1 : 0;
    else this.progressRows.push({ accountId, lessonId, done: done ? 1 : 0 });
    return this.listDoneLessons(accountId);
  }
  async createPayment(p: Omit<Payment, "id" | "status" | "createdAt">) {
    const payment: Payment = { ...p, id: this.seq++, status: "pending", createdAt: now() };
    this.payments.push(payment);
    return { ...payment };
  }
  async getPaymentByFolio(folio: string) { const p = this.payments.find((x) => x.folio === folio); return p ? { ...p } : null; }
  async listPayments(status?: string) {
    return this.payments.filter((p) => !status || p.status === status).map((p) => ({ ...p }));
  }
  async listPaymentsByEmail(email: string) { return this.payments.filter((p) => p.email === email).map((p) => ({ ...p })); }
  async updatePayment(id: number, patch: Partial<Pick<Payment, "status" | "method">>) {
    const p = this.payments.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, patch);
    return { ...p };
  }
  async countPayments(status?: string) { return this.payments.filter((p) => !status || p.status === status).length; }
  async getSetting(key: string) { return this.settings.get(key) ?? null; }
  async getAllSettings() { return new Map(this.settings); }
  async saveSetting(key: string, value: string) { this.settings.set(key, value); }
  async deleteSetting(key: string) { this.settings.delete(key); }
  async getBankNotice(messageId: string) { const n = this.notices.find((x) => x.messageId === messageId); return n ? { ...n } : null; }
  async saveBankNotice(n: Omit<BankNotice, "id" | "processed" | "createdAt">) {
    const notice: BankNotice = { ...n, id: this.seq++, processed: false, createdAt: now() };
    this.notices.push(notice);
    return { ...notice };
  }
  async markBankNoticeProcessed(id: number) { const n = this.notices.find((x) => x.id === id); if (n) n.processed = true; }
  async listUnprocessedNotices() { return this.notices.filter((n) => !n.processed).map((n) => ({ ...n })); }
}

// ---------------------------------------------------------------------------
// PgStore (Neon en producción)
// ---------------------------------------------------------------------------
class PgStore implements Store {
  readonly kind = "pg" as const;
  private pool: pg.Pool;
  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 5 });
  }
  async init(): Promise<void> {
    // Migración automática al arrancar (idempotente): la base nueva de
    // Neon arranca vacía y las tablas se crean solas.
    await this.pool.query(MIGRATION_SQL);
  }
  private accountRow(r: Record<string, unknown>): Account {
    return {
      id: Number(r.id), email: String(r.email), name: String(r.name ?? ""),
      accessUntil: iso(r.access_until), accessCode: r.access_code == null ? null : String(r.access_code),
      freeForever: Boolean(r.free_forever), createdAt: iso(r.created_at) ?? now(),
    };
  }
  async getOrCreateAccount(email: string) {
    const { rows } = await this.pool.query(
      `INSERT INTO accounts (email) VALUES ($1) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING *`,
      [email],
    );
    return this.accountRow(rows[0]);
  }
  async getAccountById(id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM accounts WHERE id = $1`, [id]);
    return rows[0] ? this.accountRow(rows[0]) : null;
  }
  async getAccountByEmail(email: string) {
    const { rows } = await this.pool.query(`SELECT * FROM accounts WHERE email = $1`, [email]);
    return rows[0] ? this.accountRow(rows[0]) : null;
  }
  async getAccountByAccessCode(code: string) {
    const { rows } = await this.pool.query(`SELECT * FROM accounts WHERE access_code = $1`, [code]);
    return rows[0] ? this.accountRow(rows[0]) : null;
  }
  async setAccountName(id: number, name: string) {
    if (name) await this.pool.query(`UPDATE accounts SET name = $2 WHERE id = $1`, [id, name]);
  }
  async setAccess(id: number, accessUntil: string | null, accessCode: string | null) {
    await this.pool.query(
      `UPDATE accounts SET access_until = $2, access_code = COALESCE($3, access_code) WHERE id = $1`,
      [id, accessUntil, accessCode],
    );
  }
  async setFreeForever(id: number, value: boolean) {
    await this.pool.query(`UPDATE accounts SET free_forever = $2 WHERE id = $1`, [id, value]);
  }
  async countAccounts() {
    const { rows } = await this.pool.query(`SELECT count(*)::int AS n FROM accounts`);
    return Number(rows[0].n);
  }
  async createSession(accountId: number, tokenHash: string, expiresAt: string) {
    await this.pool.query(
      `INSERT INTO sessions (account_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [accountId, tokenHash, expiresAt],
    );
  }
  async touchSession(tokenHash: string, expiresAt: string) {
    await this.pool.query(`UPDATE sessions SET expires_at = $2 WHERE token_hash = $1`, [tokenHash, expiresAt]);
  }
  async deleteSession(tokenHash: string) {
    await this.pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
  }
  async getAccountBySessionHash(tokenHash: string) {
    const { rows } = await this.pool.query(
      `SELECT a.*, s.expires_at AS session_expires_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = $1`,
      [tokenHash],
    );
    if (!rows[0]) return null;
    return { ...this.accountRow(rows[0]), sessionExpiresAt: iso(rows[0].session_expires_at) };
  }
  async createLoginCode(email: string, codeHash: string, expiresAt: string) {
    await this.pool.query(
      `INSERT INTO login_codes (email, code_hash, expires_at) VALUES ($1, $2, $3)`,
      [email, codeHash, expiresAt],
    );
  }
  async latestLoginCode(email: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM login_codes WHERE email = $1 ORDER BY id DESC LIMIT 1`,
      [email],
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: Number(r.id), codeHash: String(r.code_hash), attempts: Number(r.attempts),
      expiresAt: iso(r.expires_at) ?? now(), usedAt: iso(r.used_at),
    };
  }
  async bumpLoginAttempts(id: number) {
    await this.pool.query(`UPDATE login_codes SET attempts = attempts + 1 WHERE id = $1`, [id]);
  }
  async markLoginCodeUsed(id: number) {
    await this.pool.query(`UPDATE login_codes SET used_at = now() WHERE id = $1`, [id]);
  }
  private leadRow(r: Record<string, unknown>): Lead {
    return {
      id: Number(r.id), name: String(r.name), contact: String(r.contact),
      productId: String(r.product_id), productName: String(r.product_name),
      priceMxn: Number(r.price_mxn), kind: String(r.kind), status: String(r.status),
      accessCode: r.access_code == null ? null : String(r.access_code),
      note: String(r.note ?? ""), createdAt: iso(r.created_at) ?? now(),
    };
  }
  async createLead(l: Omit<Lead, "id" | "status" | "accessCode" | "createdAt">) {
    const { rows } = await this.pool.query(
      `INSERT INTO leads (name, contact, product_id, product_name, price_mxn, kind, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [l.name, l.contact, l.productId, l.productName, l.priceMxn, l.kind, l.note],
    );
    return this.leadRow(rows[0]);
  }
  async listLeads(limit = 500) {
    const { rows } = await this.pool.query(`SELECT * FROM leads ORDER BY id DESC LIMIT $1`, [limit]);
    return rows.map((r) => this.leadRow(r));
  }
  async getLead(id: number) {
    const { rows } = await this.pool.query(`SELECT * FROM leads WHERE id = $1`, [id]);
    return rows[0] ? this.leadRow(rows[0]) : null;
  }
  async updateLead(id: number, patch: Partial<Pick<Lead, "status" | "accessCode">>) {
    const { rows } = await this.pool.query(
      `UPDATE leads SET status = COALESCE($2, status), access_code = COALESCE($3, access_code) WHERE id = $1 RETURNING *`,
      [id, patch.status ?? null, patch.accessCode ?? null],
    );
    return rows[0] ? this.leadRow(rows[0]) : null;
  }
  async deleteLead(id: number) {
    const res = await this.pool.query(`DELETE FROM leads WHERE id = $1`, [id]);
    return (res.rowCount ?? 0) > 0;
  }
  async listDoneLessons(accountId: number) {
    const { rows } = await this.pool.query(
      `SELECT lesson_id FROM progress WHERE account_id = $1 AND done = 1`,
      [accountId],
    );
    return rows.map((r) => String(r.lesson_id));
  }
  async saveProgress(accountId: number, lessonId: string, done: boolean) {
    await this.pool.query(
      `INSERT INTO progress (account_id, lesson_id, done, updated_at) VALUES ($1, $2, $3, now())
       ON CONFLICT (account_id, lesson_id) DO UPDATE SET done = EXCLUDED.done, updated_at = now()`,
      [accountId, lessonId, done ? 1 : 0],
    );
    return this.listDoneLessons(accountId);
  }
  private paymentRow(r: Record<string, unknown>): Payment {
    return {
      id: Number(r.id), folio: String(r.folio),
      accountId: r.account_id == null ? null : Number(r.account_id),
      email: String(r.email), productId: String(r.product_id), kind: String(r.kind),
      amount: Number(r.amount), method: r.method == null ? null : String(r.method),
      status: String(r.status), createdAt: iso(r.created_at) ?? now(),
    };
  }
  async createPayment(p: Omit<Payment, "id" | "status" | "createdAt">) {
    const { rows } = await this.pool.query(
      `INSERT INTO payments (folio, account_id, email, product_id, kind, amount, method)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [p.folio, p.accountId, p.email, p.productId, p.kind, p.amount, p.method],
    );
    return this.paymentRow(rows[0]);
  }
  async getPaymentByFolio(folio: string) {
    const { rows } = await this.pool.query(`SELECT * FROM payments WHERE folio = $1`, [folio]);
    return rows[0] ? this.paymentRow(rows[0]) : null;
  }
  async listPayments(status?: string) {
    const { rows } = status
      ? await this.pool.query(`SELECT * FROM payments WHERE status = $1 ORDER BY id DESC`, [status])
      : await this.pool.query(`SELECT * FROM payments ORDER BY id DESC`);
    return rows.map((r) => this.paymentRow(r));
  }
  async listPaymentsByEmail(email: string) {
    const { rows } = await this.pool.query(`SELECT * FROM payments WHERE email = $1 ORDER BY id DESC`, [email]);
    return rows.map((r) => this.paymentRow(r));
  }
  async updatePayment(id: number, patch: Partial<Pick<Payment, "status" | "method">>) {
    const { rows } = await this.pool.query(
      `UPDATE payments SET status = COALESCE($2, status), method = COALESCE($3, method) WHERE id = $1 RETURNING *`,
      [id, patch.status ?? null, patch.method ?? null],
    );
    return rows[0] ? this.paymentRow(rows[0]) : null;
  }
  async countPayments(status?: string) {
    const { rows } = status
      ? await this.pool.query(`SELECT count(*)::int AS n FROM payments WHERE status = $1`, [status])
      : await this.pool.query(`SELECT count(*)::int AS n FROM payments`);
    return Number(rows[0].n);
  }
  async getSetting(key: string) {
    const { rows } = await this.pool.query(`SELECT value FROM settings WHERE key = $1`, [key]);
    return rows[0] ? String(rows[0].value) : null;
  }
  async getAllSettings() {
    const { rows } = await this.pool.query(`SELECT key, value FROM settings`);
    return new Map(rows.map((r) => [String(r.key), String(r.value)]));
  }
  async saveSetting(key: string, value: string) {
    await this.pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, value],
    );
  }
  async deleteSetting(key: string) {
    await this.pool.query(`DELETE FROM settings WHERE key = $1`, [key]);
  }
  private noticeRow(r: Record<string, unknown>): BankNotice {
    return {
      id: Number(r.id), messageId: String(r.message_id), amountMxn: Number(r.amount_mxn),
      concept: String(r.concept), senderName: String(r.sender_name),
      bankReference: String(r.bank_reference ?? ""), trackingKey: String(r.tracking_key ?? ""),
      movementId: String(r.movement_id ?? ""), processed: Boolean(r.processed),
      createdAt: iso(r.created_at) ?? now(),
    };
  }
  async getBankNotice(messageId: string) {
    const { rows } = await this.pool.query(`SELECT * FROM bank_notifications WHERE message_id = $1`, [messageId]);
    return rows[0] ? this.noticeRow(rows[0]) : null;
  }
  async saveBankNotice(n: Omit<BankNotice, "id" | "processed" | "createdAt">) {
    const { rows } = await this.pool.query(
      `INSERT INTO bank_notifications (message_id, amount_mxn, concept, sender_name, bank_reference, tracking_key, movement_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (message_id) DO UPDATE SET message_id = EXCLUDED.message_id RETURNING *`,
      [n.messageId, n.amountMxn, n.concept, n.senderName, n.bankReference, n.trackingKey, n.movementId],
    );
    return this.noticeRow(rows[0]);
  }
  async markBankNoticeProcessed(id: number) {
    await this.pool.query(`UPDATE bank_notifications SET processed = true WHERE id = $1`, [id]);
  }
  async listUnprocessedNotices() {
    const { rows } = await this.pool.query(`SELECT * FROM bank_notifications WHERE processed = false`);
    return rows.map((r) => this.noticeRow(r));
  }
}

export function createStore(): Store {
  const url = process.env.DATABASE_URL ?? "";
  return url ? new PgStore(url) : new MemoryStore();
}
