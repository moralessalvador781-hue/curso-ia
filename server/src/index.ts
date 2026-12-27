// Curso de Inteligencia Artificial — servidor Express (versión pública).
// 8 módulos, 32 lecciones (3 gratis), biblioteca/constructor de prompts,
// quiz, comparador, clase gratuita y diploma. Registro con correo +
// código sin contraseña (Brevo), sesión guardada en cookie del servidor
// (90 días; fundador ~10 años), venta encendida desde el primer día:
// tarjeta con enlaces Stripe ya creados y transferencia SPEI a la CLABE
// del entorno con concepto «ia», detección automática leyendo Gmail.
// Al detectarse el pago, el código de acceso aparece en pantalla y
// también llega por correo de respaldo.
import express from "express";
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Stripe from "stripe";
import { z } from "zod";
import { createStore, type Account, type Store } from "./store.js";
import { hashSecret, hashToken, newAccessCode, newFolio, newSessionToken, verifySecret } from "./auth.js";
import { mailConfigured, sendAccessEmail, sendLoginCodeEmail } from "./mail.js";
import { pollSpeiNotices } from "./gmail.js";

export const WHATSAPP = "9981838125";
const SESSION_DAYS = 90;
const FOUNDER_SESSION_DAYS = 3650; // al fundador no se le piden claves cada vez
const LOGIN_CODE_MINUTES = 30;
const LOGIN_CODE_MAX_ATTEMPTS = 5;
const PERMANENT_DAYS = 36500; // pago único: acceso permanente

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().int().min(0).max(1000000),
  compareAt: z.number().int().min(0).max(1000000).optional(),
  period: z.string(),
  badge: z.string(),
  desc: z.string(),
  features: z.array(z.string()),
  stripe: z.string(),
  active: z.boolean(),
  givesAccess: z.boolean(),
});
type Product = z.infer<typeof productSchema>;

// Productos con enlaces Stripe ya creados en vivo (MXN). Editables en
// el Panel del creador; estos son los de arranque.
const DEFAULT_PRODUCTS: Product[] = [
  {
    id: "unico",
    name: "Curso completo — Pago único",
    price: 1100,
    period: "pago único",
    badge: "Precio de lanzamiento",
    desc: "Todo el curso para siempre: Claude, ChatGPT, Grok, Gemini y más, con actualizaciones y diploma.",
    features: ["32 lecciones paso a paso", "Biblioteca de prompts profesionales", "Proyectos prácticos y diploma", "Actualizaciones del temario", "Acceso permanente"],
    stripe: "https://buy.stripe.com/bJe14m99SgAu6Uc4F03Je00", // pago único $1,100 creado en Stripe 2026-12-27
    active: true,
    givesAccess: true,
  },
  {
    id: "mensual",
    name: "Curso completo — Mensual",
    price: 399,
    period: "/mes",
    badge: "Para empezar",
    desc: "El mismo curso completo, pagando mes a mes. Cancela cuando quieras.",
    features: ["32 lecciones paso a paso", "Biblioteca de prompts profesionales", "Proyectos prácticos y diploma", "Sin plazo forzoso"],
    stripe: "https://buy.stripe.com/bJe28qdq89825Q80oK3Je01", // mensual $399/mes creado en Stripe 2026-12-27
    active: true,
    givesAccess: true,
  },
  {
    id: "prompts",
    name: "Pack de prompts profesionales",
    price: 199,
    period: "pago único",
    badge: "",
    desc: "Prompts listos para copiar y pegar: ventas, oficina, redes sociales, estudio y negocios.",
    features: ["Prompts por categoría", "Plantillas editables", "Acceso a la biblioteca completa"],
    stripe: "https://buy.stripe.com/bJe14m99S0Bw5Q86N83Je02", // $199 verificado en Stripe 2026-12-22
    active: true,
    givesAccess: true,
  },
  {
    id: "mentoria",
    name: "Mentoría 1 a 1 (1 hora)",
    price: 799,
    period: "por sesión",
    badge: "",
    desc: "Sesión personal para resolver tu caso: tu trabajo, tu negocio o tu proyecto con IA.",
    features: ["1 hora en vivo, solo para ti", "Plan de acción para tu caso", "Grabación o resumen de la sesión"],
    stripe: "https://buy.stripe.com/aFa28q0Dm6ZUdiA7Rc3Je03",
    active: true,
    givesAccess: false,
  },
  {
    id: "clase",
    name: "Clase en vivo de práctica",
    price: 249,
    period: "por clase",
    badge: "",
    desc: "Clase grupal en vivo para practicar prompts y resolver dudas con el instructor.",
    features: ["Clase en vivo en grupo", "Ejercicios guiados", "Preguntas y respuestas"],
    stripe: "https://buy.stripe.com/eVq6oGfyg5VQ5Q80oK3Je04",
    active: true,
    givesAccess: false,
  },
  {
    id: "negocio",
    name: "IA para tu negocio / equipo",
    price: 4999,
    period: "pago único",
    badge: "Para empresas",
    desc: "Capacitación para tu equipo: ventas, atención a clientes, contenido y automatización con IA.",
    features: ["Acceso completo para tu equipo", "Casos de tu giro de negocio", "Sesión de arranque para el equipo", "Diplomas para participantes"],
    stripe: "https://buy.stripe.com/cNiaEW1Hq6ZUguMfjE3Je05",
    active: true,
    givesAccess: true,
  },
];

const app = express();
const store: Store = createStore();

type Handler = (req: express.Request, res: express.Response) => Promise<void>;
const wrap = (fn: Handler): express.RequestHandler => (req, res, next) => {
  fn(req, res).catch(next);
};

function bad(res: express.Response, status: number, message: string, extra?: Record<string, unknown>): void {
  res.status(status).json({ ok: false, error: message, ...(extra ?? {}) });
}

function isValidEmail(email: unknown): email is string {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
const normEmail = (email: string) => email.trim().toLowerCase();
const daysFromNow = (d: number) => new Date(Date.now() + d * 24 * 3600 * 1000).toISOString();
const hasAccess = (a: Account) =>
  a.freeForever || (a.accessUntil != null && new Date(a.accessUntil).getTime() > Date.now());

type PublicSettings = {
  saleActive: boolean;
  clabe: string;
  concepto: string;
  whatsapp: string;
  guarantee: string;
  products: Product[];
  pinSet: boolean;
};

async function loadSettings(): Promise<PublicSettings & { pinHash: string }> {
  const map = await store.getAllSettings();
  let products = DEFAULT_PRODUCTS;
  const raw = map.get("products");
  if (raw) {
    try {
      const parsed = z.array(productSchema).safeParse(JSON.parse(raw));
      if (parsed.success && parsed.data.length > 0) {
        // Precios vigentes (orden de Salvador, 2026-12-27): pago
        // único $1,100 o mensual $399/mes. Si el panel guardó precios
        // anteriores ($699 único / $299 mensual u otros), se sustituyen
        // por los vigentes con sus enlaces Stripe verificados.
        const vigente: Record<string, { to: number; stripe: string }> = {
          unico: { to: 1100, stripe: "https://buy.stripe.com/bJe14m99SgAu6Uc4F03Je00" },
          mensual: { to: 399, stripe: "https://buy.stripe.com/bJe28qdq89825Q80oK3Je01" },
          prompts: { to: 199, stripe: "https://buy.stripe.com/bJe14m99S0Bw5Q86N83Je02" },
          mentoria: { to: 799, stripe: "https://buy.stripe.com/aFa28q0Dm6ZUdiA7Rc3Je03" },
          clase: { to: 249, stripe: "https://buy.stripe.com/eVq6oGfyg5VQ5Q80oK3Je04" },
          negocio: { to: 4999, stripe: "https://buy.stripe.com/cNiaEW1Hq6ZUguMfjE3Je05" },
        };
        products = parsed.data.map((prod) => {
          const v = vigente[prod.id];
          return v ? { ...prod, price: v.to, compareAt: undefined, stripe: v.stripe } : prod;
        });
        for (const def of DEFAULT_PRODUCTS) {
          if (!products.some((prod) => prod.id === def.id)) products.push(def);
        }
      }
    } catch {
      products = DEFAULT_PRODUCTS;
    }
  }
  return {
    // Venta encendida desde el primer día (orden de Salvador).
    saleActive: map.get("sale_active") !== "0",
    // La CLABE sale del entorno (PAYMENT_CLABE), nunca del código;
    // la guardada en el panel manda si el creador pone otra.
    clabe: (map.get("clabe") ?? "") || (process.env.PAYMENT_CLABE ?? ""),
    concepto: map.get("concepto") ?? "ia",
    whatsapp: map.get("whatsapp") ?? WHATSAPP,
    guarantee:
      map.get("guarantee") ??
      "Si el curso no es para ti, escríbenos por WhatsApp y lo revisamos contigo. Queremos alumnos que sí aprovechen el curso.",
    products,
    pinSet: Boolean(map.get("pin_hash")),
    pinHash: map.get("pin_hash") ?? "",
  };
}

function makeAccessCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = randomBytes(6);
  for (const b of bytes) out += chars[b % chars.length];
  return `IA-${out}`;
}

/** Días de acceso según producto: mensual 30; único/prompts/negocio permanente. */
function accessDaysFor(product: Product): number {
  return product.id === "mensual" ? 30 : PERMANENT_DAYS;
}

/**
 * Confirma un pago pendiente: activa el acceso, genera el código
 * IA-XXXXXX, marca el inscrito como pagado y manda el correo de
 * respaldo. El código también se ve en pantalla (status del folio).
 */
async function confirmPayment(paymentId: number, method: string): Promise<boolean> {
  const pending = await store.listPayments("pending");
  const payment = pending.find((p) => p.id === paymentId);
  if (!payment) return false;
  const settings = await loadSettings();
  const product = settings.products.find((p) => p.id === payment.productId);
  const account = payment.accountId
    ? await store.getAccountById(payment.accountId)
    : await store.getOrCreateAccount(payment.email);
  if (!account) return false;
  let accessCode = account.accessCode;
  if (product?.givesAccess) {
    const base =
      account.accessUntil && new Date(account.accessUntil).getTime() > Date.now()
        ? new Date(account.accessUntil).getTime()
        : Date.now();
    const until = new Date(base + accessDaysFor(product) * 24 * 3600 * 1000).toISOString();
    accessCode = accessCode ?? makeAccessCode();
    await store.setAccess(account.id, until, accessCode);
  }
  await store.updatePayment(payment.id, { status: "confirmed", method });
  // El inscrito ligado (mismo correo y producto, aún sin pagar) queda pagado.
  const leads = await store.listLeads(500);
  const lead = leads.find(
    (l) => l.contact.toLowerCase() === payment.email && l.productId === payment.productId && l.status !== "pagado",
  );
  if (lead) await store.updateLead(lead.id, { status: "pagado", accessCode: accessCode ?? lead.accessCode });
  if (accessCode) await sendAccessEmail(payment.email, product?.name ?? "Curso de Inteligencia Artificial", accessCode);
  console.log(`[pagos] Acceso activado: ${payment.email} $${payment.amount} (${method})`);
  return true;
}

app.get("/health", (_req, res) => res.json({ ok: true, store: store.kind }));

// --- Webhook de Stripe (antes de express.json: necesita el cuerpo crudo) ---
const stripeSecret = process.env.STRIPE_SECRET_KEY ?? "";
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
const stripe = stripeSecret ? new Stripe(stripeSecret) : null;

app.post(
  "/api/webhooks/stripe",
  express.raw({ type: "application/json" }),
  wrap(async (req, res) => {
    if (!stripe || !stripeWebhookSecret) return bad(res, 503, "Webhook de Stripe no configurado.");
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body as Buffer, req.headers["stripe-signature"] as string, stripeWebhookSecret);
    } catch {
      return bad(res, 400, "Firma de Stripe inválida.");
    }
    if (event.type === "checkout.session.completed" || event.type === "payment_intent.succeeded") {
      const obj = event.data.object as { amount_total?: number; amount?: number; customer_email?: string; customer_details?: { email?: string } };
      const cents = obj.amount_total ?? obj.amount ?? 0;
      const email = normEmail(obj.customer_email ?? obj.customer_details?.email ?? "");
      const amountMxn = Math.round(cents / 100);
      if (isValidEmail(email) && amountMxn > 0) {
        const pending = (await store.listPaymentsByEmail(email)).filter(
          (p) => p.status === "pending" && p.amount === amountMxn,
        );
        if (pending.length === 1) await confirmPayment(pending[0].id, "stripe");
      }
    }
    res.json({ ok: true });
  }),
);

app.use(express.json({ limit: "1mb" }));

// --- Sesión ---
// La sesión viaja en cookie puesta por el servidor (HttpOnly) además del
// token que guarda el cliente: en iPhone el localStorage se pierde entre
// Safari y la app instalada, y la cookie del servidor sí se queda.
const SESSION_COOKIE = "curso_ia_token";
function requestToken(req: express.Request): string {
  const header = String(req.headers.authorization ?? "");
  if (header.startsWith("Bearer ") && header.slice(7)) return header.slice(7);
  const raw = String(req.headers.cookie ?? "");
  for (const part of raw.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE && rest.length) {
      try { return decodeURIComponent(rest.join("=")); } catch { return rest.join("="); }
    }
  }
  return "";
}
function setSessionCookie(req: express.Request, res: express.Response, token: string, days: number): void {
  const https = req.secure || String(req.headers["x-forwarded-proto"] ?? "").includes("https");
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${days * 86400}; HttpOnly; SameSite=Lax${https ? "; Secure" : ""}`,
  );
}
function clearSessionCookie(res: express.Response): void {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
}

async function requireAccount(req: express.Request, res: express.Response): Promise<Account | null> {
  const token = requestToken(req);
  if (!token) {
    bad(res, 401, "Inicia sesión para continuar.");
    return null;
  }
  const account = await store.getAccountBySessionHash(hashToken(token));
  if (!account || (account.sessionExpiresAt && new Date(account.sessionExpiresAt).getTime() < Date.now())) {
    bad(res, 401, "Tu sesión venció. Entra de nuevo con tu correo.");
    return null;
  }
  // La sesión se renueva sola al usar la app: no se cierra mientras
  // la persona siga entrando (90 días; fundador ~10 años).
  const daysLeft = account.sessionExpiresAt
    ? (new Date(account.sessionExpiresAt).getTime() - Date.now()) / 86400000
    : 0;
  if (daysLeft < 45) {
    const days = account.freeForever ? FOUNDER_SESSION_DAYS : SESSION_DAYS;
    await store.touchSession(hashToken(token), daysFromNow(days)).catch(() => undefined);
    setSessionCookie(req, res, token, days);
  }
  if (!String(req.headers.cookie ?? "").includes(`${SESSION_COOKIE}=`)) {
    setSessionCookie(req, res, token, account.freeForever ? FOUNDER_SESSION_DAYS : SESSION_DAYS);
  }
  return account;
}

async function startSession(req: express.Request, res: express.Response, account: Account): Promise<string> {
  const token = newSessionToken();
  const days = account.freeForever ? FOUNDER_SESSION_DAYS : SESSION_DAYS;
  // Sesión por aparato: entrar aquí no cierra la sesión de otro teléfono.
  await store.createSession(account.id, hashToken(token), daysFromNow(days));
  setSessionCookie(req, res, token, days);
  return token;
}

function accountView(a: Account) {
  return {
    id: a.id,
    email: a.email,
    name: a.name,
    hasAccess: hasAccess(a),
    accessUntil: a.accessUntil,
    accessCode: a.accessCode,
    freeForever: a.freeForever,
  };
}

// --- Estado público ---
app.get(
  "/api/state",
  wrap(async (_req, res) => {
    const s = await loadSettings();
    res.json({
      ok: true,
      app: "Curso de Inteligencia Artificial",
      saleActive: s.saleActive,
      clabe: s.saleActive ? s.clabe : "",
      concepto: s.concepto,
      whatsapp: s.whatsapp,
      guarantee: s.guarantee,
      products: s.products,
      pinSet: s.pinSet,
    });
  }),
);

// --- Registro / acceso con correo + código ---
app.post(
  "/api/auth/request-code",
  wrap(async (req, res) => {
    const emailRaw = (req.body as { email?: unknown })?.email;
    if (!isValidEmail(emailRaw)) return bad(res, 400, "Escribe un correo válido.");
    const email = normEmail(emailRaw);
    const code = newAccessCode();
    await store.createLoginCode(email, hashSecret(code), new Date(Date.now() + LOGIN_CODE_MINUTES * 60 * 1000).toISOString());
    const sent = await sendLoginCodeEmail(email, code);
    // En desarrollo local (sin Brevo y fuera de producción) el código se
    // devuelve para poder probar; en producción nunca sale en la respuesta.
    const devCode = !sent && process.env.NODE_ENV !== "production" ? code : undefined;
    res.json({
      ok: true,
      sent,
      message: sent
        ? "Te enviamos un código de 6 dígitos a tu correo."
        : "Código generado. Si no llega el correo, revisa spam o inténtalo de nuevo.",
      ...(devCode ? { devCode } : {}),
    });
  }),
);

app.post(
  "/api/auth/verify-code",
  wrap(async (req, res) => {
    const { email: emailRaw, code, name } = (req.body ?? {}) as { email?: unknown; code?: unknown; name?: unknown };
    if (!isValidEmail(emailRaw) || typeof code !== "string") return bad(res, 400, "Falta el correo o el código.");
    const email = normEmail(emailRaw);
    const row = await store.latestLoginCode(email);
    if (!row || row.usedAt) return bad(res, 400, "Pide un código nuevo.");
    if (new Date(row.expiresAt).getTime() < Date.now()) return bad(res, 400, "El código venció. Pide uno nuevo.");
    if (row.attempts >= LOGIN_CODE_MAX_ATTEMPTS) return bad(res, 429, "Demasiados intentos. Pide un código nuevo.");
    if (!verifySecret(code.trim(), row.codeHash)) {
      await store.bumpLoginAttempts(row.id);
      return bad(res, 400, "Código incorrecto.");
    }
    await store.markLoginCodeUsed(row.id);
    const account = await store.getOrCreateAccount(email);
    if (typeof name === "string" && name.trim().length >= 2) {
      await store.setAccountName(account.id, name.trim().slice(0, 120));
      account.name = name.trim().slice(0, 120);
    }
    const token = await startSession(req, res, account);
    res.json({ ok: true, token, account: accountView(account), doneLessons: await store.listDoneLessons(account.id) });
  }),
);

// Entrar con el código de acceso IA-XXXXXX (el que llega al pagar):
// crea la sesión guardada igual que el correo, sin pedirlo cada vez.
app.post(
  "/api/access/verify-code",
  wrap(async (req, res) => {
    const codeRaw = (req.body as { code?: unknown })?.code;
    if (typeof codeRaw !== "string" || codeRaw.trim().length < 4) return bad(res, 400, "Escribe tu código de acceso completo.");
    const account = await store.getAccountByAccessCode(codeRaw.trim().toUpperCase());
    if (!account || !hasAccess(account)) {
      res.json({ ok: true, valid: false, name: "", productName: "", doneLessons: [] });
      return;
    }
    const token = await startSession(req, res, account);
    res.json({
      ok: true,
      valid: true,
      token,
      name: account.name,
      account: accountView(account),
      doneLessons: await store.listDoneLessons(account.id),
    });
  }),
);

app.post(
  "/api/auth/logout",
  wrap(async (req, res) => {
    const account = await requireAccount(req, res);
    if (!account) return;
    const token = requestToken(req);
    if (token) await store.deleteSession(hashToken(token)); // solo este aparato
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

app.get(
  "/api/me",
  wrap(async (req, res) => {
    const account = await requireAccount(req, res);
    if (!account) return;
    res.json({ ok: true, account: accountView(account), doneLessons: await store.listDoneLessons(account.id) });
  }),
);

app.post(
  "/api/profile",
  wrap(async (req, res) => {
    const account = await requireAccount(req, res);
    if (!account) return;
    const name = typeof (req.body as { name?: unknown })?.name === "string"
      ? String((req.body as { name: string }).name).trim().slice(0, 120)
      : "";
    if (name.length < 2) return bad(res, 400, "Escribe tu nombre.");
    await store.setAccountName(account.id, name);
    account.name = name;
    res.json({ ok: true, account: accountView(account) });
  }),
);

// --- Avance (solo con pago activo o fundador) ---
app.post(
  "/api/progress",
  wrap(async (req, res) => {
    const account = await requireAccount(req, res);
    if (!account) return;
    if (!hasAccess(account)) return bad(res, 403, "Tu acceso no está activo. Inscríbete para guardar tu avance.");
    const { lessonId, done } = (req.body ?? {}) as { lessonId?: unknown; done?: unknown };
    if (typeof lessonId !== "string" || !lessonId.trim() || lessonId.length > 80) {
      return bad(res, 400, "Lección no válida.");
    }
    const doneLessons = await store.saveProgress(account.id, lessonId.trim(), done === true);
    res.json({ ok: true, doneLessons });
  }),
);

// --- Inscripciones y clase gratuita ---
app.post(
  "/api/leads",
  wrap(async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
    const contact = typeof b.contact === "string" ? b.contact.trim().slice(0, 160) : "";
    const productId = typeof b.productId === "string" ? b.productId.trim().slice(0, 60) : "";
    const kind = String(b.kind ?? "");
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    if (name.length < 2) return bad(res, 400, "Escribe tu nombre.");
    if (contact.length < 5) return bad(res, 400, "Escribe tu WhatsApp o correo.");
    if (!["inscripcion", "interesado", "clase_gratis"].includes(kind)) return bad(res, 400, "Registro no válido.");
    const s = await loadSettings();
    const product =
      s.products.find((p) => p.id === productId) ??
      (kind === "clase_gratis" ? { id: "clase_gratis", name: "Clase gratuita de IA", price: 0 } : undefined);
    if (!product) return bad(res, 400, "Ese producto ya no está disponible.");
    const lead = await store.createLead({
      name,
      contact,
      productId: product.id,
      productName: product.name,
      priceMxn: kind === "clase_gratis" ? 0 : product.price,
      kind,
      note,
    });
    res.status(201).json({ ok: true, id: lead.id, productName: lead.productName, priceMxn: lead.priceMxn });
  }),
);

// --- Compra: tarjeta (enlace Stripe) o transferencia (CLABE en pantalla) ---
app.post(
  "/api/checkout",
  wrap(async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
    const emailRaw = b.email;
    const productId = typeof b.productId === "string" ? b.productId.trim() : "";
    const method = String(b.method ?? "");
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    if (name.length < 2) return bad(res, 400, "Escribe tu nombre completo.");
    if (!isValidEmail(emailRaw)) return bad(res, 400, "Escribe tu correo: ahí va tu acceso.");
    if (!["stripe", "spei"].includes(method)) return bad(res, 400, "Elige cómo pagar.");
    const email = normEmail(emailRaw);
    const s = await loadSettings();
    if (!s.saleActive) return bad(res, 403, "La venta en línea aún no está encendida. Escríbenos por WhatsApp.");
    const product = s.products.find((p) => p.id === productId && p.active);
    if (!product) return bad(res, 400, "Ese producto ya no está disponible.");
    if (method === "stripe" && !product.stripe.startsWith("http")) {
      return bad(res, 503, "El pago con tarjeta aún no está configurado. Usa transferencia.");
    }
    if (method === "spei" && !s.clabe) {
      return bad(res, 503, "La transferencia aún no está configurada.");
    }
    const account = await store.getOrCreateAccount(email);
    if (!account.name) await store.setAccountName(account.id, name);
    if (account.freeForever) return bad(res, 400, "Eres fundador: tu acceso es gratis de por vida.");
    await store.createLead({
      name,
      contact: email,
      productId: product.id,
      productName: product.name,
      priceMxn: product.price,
      kind: "inscripcion",
      note,
    });
    const payment = await store.createPayment({
      folio: newFolio(),
      accountId: account.id,
      email,
      productId: product.id,
      kind: "curso",
      amount: product.price,
      method,
    });
    res.status(201).json({
      ok: true,
      folio: payment.folio,
      amount: payment.amount,
      method,
      productName: product.name,
      stripeLink: method === "stripe" ? product.stripe : null,
      clabe: method === "spei" ? s.clabe : null,
      concepto: s.concepto,
      note:
        method === "stripe"
          ? "Paga con el mismo correo de tu inscripción y tu acceso se activa solo; tu código aparece aquí mismo."
          : `Transfiere el monto exacto con concepto «${s.concepto}» y tu acceso se activa solo en minutos; tu código aparece aquí mismo.`,
    });
  }),
);

// Estado del pago: al confirmarse, el código de acceso se ve en pantalla.
app.get(
  "/api/payments/:folio/status",
  wrap(async (req, res) => {
    const folio = String(req.params.folio ?? "");
    const emailRaw = String(req.query.email ?? "");
    const payment = await store.getPaymentByFolio(folio);
    if (!payment || !isValidEmail(emailRaw) || normEmail(emailRaw) !== payment.email) {
      return bad(res, 404, "Pago no encontrado.");
    }
    const account = payment.accountId ? await store.getAccountById(payment.accountId) : null;
    res.json({
      ok: true,
      folio: payment.folio,
      status: payment.status,
      amount: payment.amount,
      accessCode: payment.status === "confirmed" ? (account?.accessCode ?? null) : null,
      hasAccess: account ? hasAccess(account) : false,
    });
  }),
);

// --- Panel del creador (PIN; la primera vez se crea con el código de fundador) ---
async function requireCreator(req: express.Request, res: express.Response): Promise<boolean> {
  const s = await loadSettings();
  const pin = String((req.body as { pin?: unknown })?.pin ?? req.headers["x-creator-pin"] ?? "");
  if (!s.pinSet) {
    bad(res, 400, "Primero crea tu PIN en el Panel del creador.");
    return false;
  }
  if (!verifySecret(pin, s.pinHash)) {
    bad(res, 403, "PIN incorrecto.");
    return false;
  }
  return true;
}

app.post(
  "/api/creator/set-pin",
  wrap(async (req, res) => {
    const { pin, setupCode } = (req.body ?? {}) as { pin?: unknown; setupCode?: unknown };
    const s = await loadSettings();
    if (s.pinSet) return bad(res, 400, "El PIN ya está creado. Ingresa con tu PIN.");
    if (typeof pin !== "string" || pin.trim().length < 4 || pin.trim().length > 12) {
      return bad(res, 400, "El PIN debe tener al menos 4 dígitos.");
    }
    if (typeof setupCode !== "string" || setupCode.trim().length < 4) {
      return bad(res, 400, "Escribe tu código de fundador.");
    }
    const setupHash = await store.getSetting("setup_hash");
    const hash = createHash("sha256").update(`curso-ia-setup:${setupCode.trim().toUpperCase()}`).digest("hex");
    if (!setupHash || setupHash !== hash) {
      return bad(res, 403, "Código de fundador incorrecto. Solo el dueño del curso puede crear el PIN.");
    }
    await store.saveSetting("pin_hash", hashSecret(pin.trim()));
    await store.deleteSetting("setup_hash");
    res.json({ ok: true });
  }),
);

app.post(
  "/api/creator/data",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const leads = await store.listLeads(500);
    const paid = leads.filter((l) => l.status === "pagado");
    const pending = await store.listPayments("pending");
    res.json({
      ok: true,
      leads,
      totalLeads: leads.length,
      totalPaid: paid.length,
      revenueMxn: paid.reduce((sum, l) => sum + l.priceMxn, 0),
      accounts: await store.countAccounts(),
      paymentsPending: pending.map((p) => ({
        id: p.id, folio: p.folio, email: p.email, productId: p.productId, amount: p.amount, method: p.method,
      })),
      mailConfigured: mailConfigured(),
    });
  }),
);

app.post(
  "/api/creator/settings",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const b = (req.body ?? {}) as Record<string, unknown>;
    if (typeof b.saleActive === "boolean") await store.saveSetting("sale_active", b.saleActive ? "1" : "0");
    if (typeof b.clabe === "string") await store.saveSetting("clabe", b.clabe.replace(/\s/g, "").slice(0, 30));
    if (typeof b.concepto === "string") await store.saveSetting("concepto", b.concepto.trim().slice(0, 40) || "ia");
    if (typeof b.whatsapp === "string") await store.saveSetting("whatsapp", b.whatsapp.replace(/[^\d]/g, "").slice(0, 20));
    if (typeof b.guarantee === "string") await store.saveSetting("guarantee", b.guarantee.trim().slice(0, 600));
    if (Array.isArray(b.products)) {
      const parsed = z.array(productSchema).min(1).max(12).safeParse(b.products);
      if (!parsed.success) return bad(res, 400, "Productos no válidos.");
      await store.saveSetting("products", JSON.stringify(parsed.data));
    }
    if (typeof b.newPin === "string" && b.newPin.trim().length >= 4) {
      await store.saveSetting("pin_hash", hashSecret(b.newPin.trim()));
    }
    res.json({ ok: true });
  }),
);

app.post(
  "/api/creator/update-lead",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const { id, status } = (req.body ?? {}) as { id?: unknown; status?: unknown };
    const leadId = Number(id);
    if (!Number.isInteger(leadId)) return bad(res, 400, "Registro no válido.");
    if (!["nuevo", "contactado", "pagado", "cancelado"].includes(String(status))) {
      return bad(res, 400, "Estado no válido.");
    }
    const lead = await store.getLead(leadId);
    if (!lead) return bad(res, 404, "Registro no encontrado.");
    let accessCode = lead.accessCode;
    if (status === "pagado") {
      const s = await loadSettings();
      const product = s.products.find((p) => p.id === lead.productId);
      // Si el contacto es correo, el acceso se activa en su cuenta;
      // si es WhatsApp, el código se genera igual para pasárselo.
      if (isValidEmail(lead.contact)) {
        const account = await store.getOrCreateAccount(normEmail(lead.contact));
        if (!account.name) await store.setAccountName(account.id, lead.name);
        accessCode = account.accessCode ?? accessCode ?? makeAccessCode();
        if (product?.givesAccess) {
          const base =
            account.accessUntil && new Date(account.accessUntil).getTime() > Date.now()
              ? new Date(account.accessUntil).getTime()
              : Date.now();
          const until = new Date(base + accessDaysFor(product) * 24 * 3600 * 1000).toISOString();
          await store.setAccess(account.id, until, accessCode);
        } else if (accessCode) {
          await store.setAccess(account.id, account.accessUntil, accessCode);
        }
        await sendAccessEmail(account.email, lead.productName, accessCode);
      } else if (product?.givesAccess && !accessCode) {
        accessCode = makeAccessCode();
      }
    }
    await store.updateLead(leadId, { status: String(status), accessCode });
    res.json({ ok: true, accessCode });
  }),
);

app.post(
  "/api/creator/delete-lead",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const id = Number((req.body as { id?: unknown })?.id);
    if (!Number.isInteger(id)) return bad(res, 400, "Registro no válido.");
    await store.deleteLead(id);
    res.json({ ok: true });
  }),
);

// Confirmar o rechazar un pago a mano (respaldo si la detección falla).
app.post(
  "/api/creator/decide-payment",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const { paymentId, approve } = (req.body ?? {}) as { paymentId?: unknown; approve?: unknown };
    const id = Number(paymentId);
    if (!Number.isInteger(id)) return bad(res, 400, "Pago no válido.");
    if (approve === true) {
      const done = await confirmPayment(id, "manual");
      if (!done) return bad(res, 404, "Ese pago ya no está pendiente.");
    } else {
      await store.updatePayment(id, { status: "rejected" });
    }
    res.json({ ok: true });
  }),
);

// Fundador gratis de por vida: se marca por correo desde el panel.
app.post(
  "/api/creator/grant-founder",
  wrap(async (req, res) => {
    if (!(await requireCreator(req, res))) return;
    const emailRaw = (req.body as { email?: unknown })?.email;
    if (!isValidEmail(emailRaw)) return bad(res, 400, "Escribe el correo del fundador.");
    const account = await store.getOrCreateAccount(normEmail(emailRaw));
    await store.setFreeForever(account.id, true);
    res.json({ ok: true, email: account.email, freeForever: true });
  }),
);

// --- Revisión automática de pagos SPEI (cron) ---
app.post(
  "/api/cron/sweep",
  wrap(async (req, res) => {
    const secret = String((req.body as { secret?: unknown })?.secret ?? req.headers["x-cron-secret"] ?? "");
    if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
      return bad(res, 403, "Sin autorización.");
    }
    const notices = await pollSpeiNotices(store);
    const pending = [...notices];
    for (const n of await store.listUnprocessedNotices()) {
      if (!pending.some((x) => x.messageId === n.messageId)) {
        pending.push({
          messageId: n.messageId, amountMxn: n.amountMxn, concept: n.concept,
          senderName: n.senderName, bankReference: n.bankReference,
          trackingKey: n.trackingKey, movementId: n.movementId,
        });
      }
    }
    const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
    let activated = 0;
    for (const notice of pending) {
      const candidates = (await store.listPayments("pending")).filter(
        (p) => p.amount === notice.amountMxn && new Date(p.createdAt).getTime() >= sevenDaysAgo,
      );
      if (candidates.length !== 1) continue; // 0 o varios: lo decide el fundador
      const done = await confirmPayment(candidates[0].id, "spei");
      if (done) {
        activated++;
        const stored = await store.getBankNotice(notice.messageId);
        if (stored) await store.markBankNoticeProcessed(stored.id);
      }
    }
    res.json({ ok: true, noticesFound: notices.length, activated });
  }),
);

// --- Cliente compilado ---
const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.resolve(here, "../../client/dist"),
  path.resolve(here, "../../../../client/dist"),
];
const clientDist = candidates.find((c) => existsSync(path.join(c, "index.html")));
if (clientDist) {
  app.use(
    express.static(clientDist, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );
  app.get("*", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (_req, res) =>
    res.send("<h1>Curso de Inteligencia Artificial</h1><p>El cliente aún no está compilado. Ejecuta <code>npm run build</code>.</p>"),
  );
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[error]", err);
  res.status(500).json({ ok: false, error: "Error interno del servidor." });
});

const port = Number(process.env.PORT || 3000);
const storeReady = store.init();
export { app, storeReady };
if (process.env.NETLIFY_SERVER_ENTRY === "1") {
  // Netlify Server: la entrada netlify/server/index.mjs espera
  // storeReady y exporta la app sin listen(). El barrido SPEI se
  // dispara desde fuera contra /api/cron/sweep, igual que en Render.
  storeReady.catch((err) => console.error("[store] No se pudo iniciar la base de datos:", err));
} else {
  storeReady
    .then(() => {
      app.listen(port, () => console.log(`Curso de IA en puerto ${port} (store: ${store.kind})`));
    })
    .catch((err) => {
      console.error("[store] No se pudo iniciar la base de datos:", err);
      process.exit(1);
    });
}
