import { pgTable, text, serial, integer, timestamp, jsonb, boolean, index, customType } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Tedarikçiye gönderilen anket linki
export const tprmQuestionnaireLinkTable = pgTable("tprm_questionnaire_links", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull(),
  companySector: text("company_sector").notNull(),
  supplierDomain: text("supplier_domain").notNull(),
  supplierName: text("supplier_name"),
  token: text("token").notNull().unique(),
  scanScore: integer("scan_score"),        // from domain scan
  scanData: jsonb("scan_data"),            // raw scan result
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // initial: ilk anket · reassess: düzeltme sonrası yeniden değerlendirme talebi
  kind: text("kind").notNull().default("initial"),
  vendorId: integer("vendor_id"),
});

// Tedarikçinin doldurduğu anket yanıtları
export const tprmQuestionnaireResponseTable = pgTable("tprm_questionnaire_responses", {
  id: serial("id").primaryKey(),
  linkId: integer("link_id").notNull().references(() => tprmQuestionnaireLinkTable.id),
  supplierContactName: text("supplier_contact_name").notNull(),
  supplierContactEmail: text("supplier_contact_email").notNull(),
  answers: jsonb("answers").notNull(),     // [{questionId, answer, score}]
  selfScore: integer("self_score").notNull(),
  // Tedarikçinin beyan ettiği alt hizmet sağlayıcılar (doğrulanmamış)
  subprocessors: jsonb("subprocessors"),
  combinedScore: integer("combined_score"), // weighted avg of scan + self
  completedAt: timestamp("completed_at").notNull().defaultNow(),
});

// Kalıcı tedarikçi kaydı — sürekli izleme için
export const tprmVendorTable = pgTable("tprm_vendors", {
  id: serial("id").primaryKey(),
  customerEmail: text("customer_email").notNull(),
  supplierDomain: text("supplier_domain").notNull(),
  supplierName: text("supplier_name"),
  // Son tarama
  lastScanScore: integer("last_scan_score"),
  prevScanScore: integer("prev_scan_score"),  // bir önceki skor (trend için)
  lastScanAt: timestamp("last_scan_at"),
  lastScanData: jsonb("last_scan_data"),
  // Anket durumu
  questionnaireStatus: text("questionnaire_status").notNull().default("none"), // none | pending | completed
  questionnaireToken: text("questionnaire_token"),
  combinedScore: integer("combined_score"),
  riskLevel: text("risk_level"),              // Düşük | Orta | Yüksek
  // Tedarikçinin iş süreçleri için önemi: kritik | onemli | standart
  criticality: text("criticality").notNull().default("standart"),
  // Ön sınıflandırma: veri/siber/operasyon/uyum/yapay zekâ/dördüncü taraf (bool)
  riskDomains: jsonb("risk_domains"),
  // Cross-sell
  crosssellSentAt: timestamp("crosssell_sent_at"),
  // Uyarı
  alertSentAt: timestamp("alert_sent_at"),
  // Tarama aktif mi
  monitoringActive: boolean("monitoring_active").notNull().default(true),
  addedAt: timestamp("added_at").notNull().defaultNow(),
  // Tedarikçi iletişim e-postası (anketten) ve düzeltme/yeniden değerlendirme döngüsü
  supplierContactEmail: text("supplier_contact_email"),
  remediationStatus: text("remediation_status").notNull().default("none"), // none | requested | rescanned
  remediationRequestedAt: timestamp("remediation_requested_at"),
  remediationDoneAt: timestamp("remediation_done_at"),
  scoreBeforeRemediation: integer("score_before_remediation"),
  // Müşterinin kendi alan adı (tedarikçi limitine sayılmaz, tedarikçi raporlarına girmez)
  isOwn: boolean("is_own").notNull().default(false),
  // Yıllık doğrulama (Siber Dayanıklılık Yönetmeliği taslağı Md. 69/5 ile uyumlu takip): müşteri kendi kanıtına dayanarak işaretler
  lastVerifiedAt: timestamp("last_verified_at"),
  verificationNote: text("verification_note"),
  verifyRemindedAt: timestamp("verify_reminded_at"),
  // Bağımsız rapor (ISO 27001, SOC 2, denetim, sızma testi) türü ve geçerlilik bitişi; bitiş doğrulama geçerliliğini kısaltır
  verificationEvidenceType: text("verification_evidence_type"),
  verificationEvidenceUntil: timestamp("verification_evidence_until"),
  // Müşterinin elle girdiği iç sistem bağımlılıkları (envanter, Md. 30/2-ğ)
  internalDependencies: text("internal_dependencies"),
  // Aksiyon planı paylaşım belirteci ve müşterinin tedarikçi kararı (kabul / izle / çık)
  actionToken: text("action_token"),
  decision: text("decision"),
  decisionNote: text("decision_note"),
  decisionAt: timestamp("decision_at"),
});

// Tedarikçi olay geçmişi (yönetim raporu ve zaman çizelgesi için)
export const tprmVendorEventTable = pgTable("tprm_vendor_events", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  kind: text("kind").notNull(), // questionnaire_completed | report_sent | reassess_requested | rescan_done
  detail: jsonb("detail"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("tprm_vendor_events_vendor_idx").on(t.vendorId)]);

// Aşağıdaki tablolar kodda ham SQL ile kullanılır; şemada tanımlı olmaları `drizzle-kit push`
// çalıştırıldığında silinmelerini önler (başlangıçta ensureTprmAndCoreTables da oluşturur).

// Tedarikçinin anket bağlantısından yüklediği kanıt belgeleri
export const tprmEvidenceTable = pgTable("tprm_evidence", {
  id: serial("id").primaryKey(),
  linkId: integer("link_id").notNull(),
  kind: text("kind").notNull(),
  fileName: text("file_name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("tprm_evidence_link_idx").on(t.linkId)]);

// Müşterinin tedarikçisinden aldığı yazılı onay kayıtları (derin değerlendirme kapısı)
export const tprmConsentTable = pgTable("tprm_consents", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  customerEmail: text("customer_email").notNull(),
  scopes: jsonb("scopes").notNull(),
  signerName: text("signer_name").notNull(),
  signerTitle: text("signer_title"),
  note: text("note"),
  validFrom: timestamp("valid_from").notNull(),
  validUntil: timestamp("valid_until").notNull(),
  docName: text("doc_name").notNull(),
  docMime: text("doc_mime").notNull(),
  docData: bytea("doc_data").notNull(),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("tprm_consents_vendor_idx").on(t.vendorId)]);

// Tedarikçi aksiyon planı maddeleri
export const tprmActionTable = pgTable("tprm_actions", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  sourceKey: text("source_key").notNull().default("manual"),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  dueDate: timestamp("due_date").notNull(),
  status: text("status").notNull().default("open"),
  supplierNote: text("supplier_note"),
  supplierDoneAt: timestamp("supplier_done_at"),
  closedAt: timestamp("closed_at"),
  closedNote: text("closed_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("tprm_actions_vendor_idx").on(t.vendorId)]);

// Destek ekibinin müşteri onayıyla TPRM verisine süreli erişimi ve erişim kaydı
export const supportAccessGrantTable = pgTable("support_access_grants", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  scope: text("scope").notNull().default("tprm_vendors"),
  requestedByAdminId: integer("requested_by_admin_id"),
  requestedByLabel: text("requested_by_label"),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("pending"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  decidedAt: timestamp("decided_at"),
  expiresAt: timestamp("expires_at"),
}, (t) => [index("support_access_grants_customer_idx").on(t.customerId)]);

export const supportAccessLogTable = pgTable("support_access_log", {
  id: serial("id").primaryKey(),
  grantId: integer("grant_id").notNull(),
  actor: text("actor").notNull(),
  actorLabel: text("actor_label"),
  action: text("action").notNull(),
  at: timestamp("at").notNull().defaultNow(),
}, (t) => [index("support_access_log_grant_idx").on(t.grantId)]);

export const insertTprmLinkSchema = createInsertSchema(tprmQuestionnaireLinkTable).omit({ id: true, createdAt: true });
export type InsertTprmLink = z.infer<typeof insertTprmLinkSchema>;
export type TprmLink = typeof tprmQuestionnaireLinkTable.$inferSelect;
export type TprmResponse = typeof tprmQuestionnaireResponseTable.$inferSelect;
export type TprmVendor = typeof tprmVendorTable.$inferSelect;
