import { pgTable, serial, text, timestamp, boolean, varchar, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const customersTable = pgTable("customers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  companyName: text("company_name"),
  // TPRM bildirim kişileri (virgülle ayrılmış e-postalar); boşsa hesap e-postası kullanılır
  tprmNotifyEmails: text("tprm_notify_emails"),
  // TPRM anketine eklenen müşteriye özel sorular (Kurumsal paket): [{ id, text }]
  tprmCustomQuestions: jsonb("tprm_custom_questions").$type<Array<{ id: number; text: string }>>(),
  totpSecret: text("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  subscriptionPlan: text("subscription_plan"),
  subscriptionStatus: text("subscription_status").notNull().default("inactive"),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpiresAt: timestamp("password_reset_expires_at"),
  nextBillingDate: timestamp("next_billing_date"),
  referralCodeUsed: varchar("referral_code_used", { length: 20 }),
  domainScanLimit: integer("domain_scan_limit"),
  // AI SOC service tier
  socTier: text("soc_tier").$type<"none" | "lite" | "standart" | "pro">().notNull().default("none"),
  socEnabled: boolean("soc_enabled").notNull().default(false),
  githubOrg: varchar("github_org", { length: 255 }),
  deletionRequestedAt: timestamp("deletion_requested_at"),
  scheduledDeletionAt: timestamp("scheduled_deletion_at"),
  archivedAt: timestamp("archived_at"),
  badgeToken: text("badge_token"),
  badgeEnabled: boolean("badge_enabled").default(true),
  badgeImpressionCount: integer("badge_impression_count").default(0),
  apiKey: text("api_key"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCustomerSchema = createInsertSchema(customersTable).omit({
  id: true, createdAt: true, updatedAt: true,
});

export type Customer = typeof customersTable.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
