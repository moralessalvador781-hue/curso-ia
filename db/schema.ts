// Curso de Inteligencia Artificial — esquema de base de datos
// (Drizzle ORM + Postgres/Neon). Alumnos con correo + código,
// avance por lección, inscritos, pagos y configuración del creador.
import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  accessUntil: timestamp("access_until", { withTimezone: true }),
  accessCode: text("access_code").unique(),
  freeForever: boolean("free_forever").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginCodes = pgTable("login_codes", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  contact: text("contact").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  priceMxn: integer("price_mxn").notNull(),
  kind: text("kind").notNull(), // inscripcion | interesado | clase_gratis
  status: text("status").notNull().default("nuevo"), // nuevo | contactado | pagado | cancelado
  accessCode: text("access_code"),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const progress = pgTable(
  "progress",
  {
    id: serial("id").primaryKey(),
    accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    done: integer("done").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("progress_account_lesson").on(t.accountId, t.lessonId)],
);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  folio: text("folio").notNull().unique(),
  accountId: integer("account_id").references(() => accounts.id, { onDelete: "set null" }),
  email: text("email").notNull(),
  productId: text("product_id").notNull(),
  kind: text("kind").notNull().default("curso"),
  amount: integer("amount").notNull(),
  method: text("method"), // spei | stripe | manual
  status: text("status").notNull().default("pending"), // pending | confirmed | rejected
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bankNotifications = pgTable("bank_notifications", {
  id: serial("id").primaryKey(),
  messageId: text("message_id").notNull().unique(),
  amountMxn: integer("amount_mxn").notNull(),
  concept: text("concept").notNull(),
  senderName: text("sender_name").notNull(),
  bankReference: text("bank_reference").notNull().default(""),
  trackingKey: text("tracking_key").notNull().default(""),
  movementId: text("movement_id").notNull().default(""),
  processed: boolean("processed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
