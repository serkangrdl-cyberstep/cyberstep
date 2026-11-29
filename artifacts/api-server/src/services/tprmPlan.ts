/**
 * TPRM paketleri ve paket bazlı özellik hakları — tek kaynak.
 * Fiyat sayfası (cyberstep/src/pages/pricing.tsx) ve müşteri paneli aynı matrisi gösterir; değişiklikte üçü birlikte güncellenmeli.
 * Paket, admin panelinden müşteriye subscription_plan + status=active olarak atanır.
 */

export const TPRM_PLAN_IDS = ["free", "tprm_baslangic", "tprm_profesyonel", "tprm_kurumsal"] as const;
export type TprmPlanId = (typeof TPRM_PLAN_IDS)[number];

export const TPRM_PLAN_LABEL: Record<TprmPlanId, string> = {
  free: "Ücretsiz",
  tprm_baslangic: "Başlangıç",
  tprm_profesyonel: "Profesyonel",
  tprm_kurumsal: "Kurumsal",
};

const RANK: Record<TprmPlanId, number> = { free: 0, tprm_baslangic: 1, tprm_profesyonel: 2, tprm_kurumsal: 3 };

export type TprmFeature =
  | "questionnaire"      // tedarikçiye öz-değerlendirme anketi gönderme
  | "portfolioReport"    // tedarikçi portföyü PDF raporu ve CSV dökümü
  | "bulkUpload"         // CSV/Excel ile toplu tedarikçi yükleme
  | "vendorReport"       // tedarikçi bazında rapor, tedarikçiye gönderim ve yeniden değerlendirme bağlantısı
  | "tailoredQuestions"  // risk alanına göre uyarlanan soru seti (yoksa standart setin tamamı)
  | "remediation"        // aksiyon planı, iyileştirme takibi, kanıt yükleme, kabul/ret kararı, yıllık doğrulama
  | "fourthParty"        // dördüncü taraf yoğunlaşma analizi
  | "benchmark"          // sektör kıyaslaması ve yüzdelik dilim
  | "customQuestions"    // ankete müşteriye özel sorular
  | "dailyCritical";     // kritik tedarikçilerde günlük yeniden tarama

const FEATURE_MIN_PLAN: Record<TprmFeature, TprmPlanId> = {
  questionnaire: "tprm_baslangic",
  portfolioReport: "tprm_baslangic",
  bulkUpload: "tprm_baslangic",
  vendorReport: "tprm_profesyonel",
  tailoredQuestions: "tprm_profesyonel",
  remediation: "tprm_profesyonel",
  fourthParty: "tprm_profesyonel",
  benchmark: "tprm_profesyonel",
  customQuestions: "tprm_kurumsal",
  dailyCritical: "tprm_kurumsal",
};

export const TPRM_FEATURE_LABEL: Record<TprmFeature, string> = {
  questionnaire: "Tedarikçi öz-değerlendirme anketi",
  portfolioReport: "Portföy PDF raporu ve CSV dökümü",
  bulkUpload: "CSV/Excel ile toplu yükleme",
  vendorReport: "Tedarikçi bazında rapor ve tedarikçiye gönderim",
  tailoredQuestions: "Risk alanına göre uyarlanan anket",
  remediation: "Aksiyon planı, iyileştirme takibi ve kanıt yükleme",
  fourthParty: "Dördüncü taraf yoğunlaşma analizi",
  benchmark: "Sektör kıyaslaması",
  customQuestions: "Ankete özel sorular",
  dailyCritical: "Kritik tedarikçilerde günlük tarama",
};

function freeVendorLimit(): number {
  const n = Number(process.env["TPRM_FREE_VENDOR_LIMIT"] ?? 5);
  return Number.isFinite(n) && n >= 0 ? n : 5;
}

/** Tedarikçi limiti (kendi alan adları hariç). */
export function vendorLimitOf(plan: TprmPlanId): number {
  switch (plan) {
    case "tprm_baslangic": return 25;
    case "tprm_profesyonel": return 100;
    case "tprm_kurumsal": return 300; // fazlası teklifle: admin panelinden ayrıca yükseltilir
    default: return freeVendorLimit();
  }
}

/** Bildirim kişisi sayısı (uyarı ve tarama e-postaları). */
export const NOTIFY_LIMIT: Record<TprmPlanId, number> = {
  free: 1,
  tprm_baslangic: 2,
  tprm_profesyonel: 10,
  tprm_kurumsal: 25,
};

/** Kurumsal pakette ankete eklenebilecek özel soru sayısı. */
export const CUSTOM_QUESTION_MAX = 15;

/** Abonelik kaydından geçerli TPRM paketi. Eski ücretli paketler (starter/pro/enterprise) Başlangıç sayılır. */
export function resolveTprmPlan(plan: string | null | undefined, status: string | null | undefined): TprmPlanId {
  const active = status === "active" || status === "trial";
  if (!active || !plan || plan === "free") return "free";
  if ((TPRM_PLAN_IDS as readonly string[]).includes(plan)) return plan as TprmPlanId;
  return "tprm_baslangic";
}

export function hasFeature(plan: TprmPlanId, feature: TprmFeature): boolean {
  return RANK[plan] >= RANK[FEATURE_MIN_PLAN[feature]];
}

export function requiredPlanFor(feature: TprmFeature): TprmPlanId {
  return FEATURE_MIN_PLAN[feature];
}

export interface TprmEntitlements {
  plan: TprmPlanId;
  planLabel: string;
  vendorLimit: number;
  notifyLimit: number;
  features: Record<TprmFeature, boolean>;
}

export function entitlementsOf(plan: TprmPlanId): TprmEntitlements {
  const features = Object.fromEntries(
    (Object.keys(FEATURE_MIN_PLAN) as TprmFeature[]).map((f) => [f, hasFeature(plan, f)]),
  ) as Record<TprmFeature, boolean>;
  return { plan, planLabel: TPRM_PLAN_LABEL[plan], vendorLimit: vendorLimitOf(plan), notifyLimit: NOTIFY_LIMIT[plan], features };
}

/** Paket dışı özellik isteğinde dönen 403 gövdesi (panel yükseltme notu gösterir). */
export function featureLockedBody(feature: TprmFeature) {
  const required = requiredPlanFor(feature);
  return {
    error: `${TPRM_FEATURE_LABEL[feature]} ${TPRM_PLAN_LABEL[required]} ve üzeri paketlerde kullanılabilir.`,
    code: "PLAN_FEATURE",
    feature,
    requiredPlan: required,
    requiredPlanLabel: TPRM_PLAN_LABEL[required],
  };
}

// ─── Müşteriye özel anket soruları ─────────────────────────────────────────

/** Özel soru kimlikleri standart sorularla çakışmasın diye 1000'den başlar. */
export const CUSTOM_QUESTION_ID_BASE = 1000;
export const CUSTOM_QUESTION_CATEGORY = "Müşteriye özel sorular";

export interface CustomQuestion { id: number; category: string; text: string; weight: number }

/** Saklanan değerden özel soruları okur (bozuk kayıtları atlar). */
export function parseCustomQuestions(raw: unknown): CustomQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomQuestion[] = [];
  for (const r of raw) {
    const id = Number((r as { id?: unknown })?.id);
    const text = (r as { text?: unknown })?.text;
    if (!Number.isInteger(id) || id < CUSTOM_QUESTION_ID_BASE || typeof text !== "string" || !text.trim()) continue;
    out.push({ id, category: CUSTOM_QUESTION_CATEGORY, text: text.trim().slice(0, 300), weight: 1 });
  }
  return out.slice(0, CUSTOM_QUESTION_MAX);
}

/**
 * Panelden gelen soru metinlerini doğrular ve kimlik atar. Mevcut sorunun metni aynı kaldıkça kimliği korunur,
 * böylece eski yanıtlar doğru soruyla eşleşmeye devam eder.
 */
export function buildCustomQuestions(texts: unknown, existing: CustomQuestion[]): { ok: true; value: CustomQuestion[] } | { ok: false; error: string } {
  if (!Array.isArray(texts)) return { ok: false, error: "Sorular liste olarak gönderilmeli" };
  const clean = texts.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean);
  if (clean.length > CUSTOM_QUESTION_MAX) return { ok: false, error: `En fazla ${CUSTOM_QUESTION_MAX} özel soru eklenebilir` };
  if (clean.some((t) => t.length > 300)) return { ok: false, error: "Bir soru en fazla 300 karakter olabilir" };
  if (new Set(clean.map((t) => t.toLocaleLowerCase("tr-TR"))).size !== clean.length) return { ok: false, error: "Aynı soru iki kez eklenemez" };
  const byText = new Map(existing.map((q) => [q.text, q.id]));
  let next = Math.max(CUSTOM_QUESTION_ID_BASE - 1, ...existing.map((q) => q.id)) + 1;
  const value = clean.map((text) => ({ id: byText.get(text) ?? next++, category: CUSTOM_QUESTION_CATEGORY, text, weight: 1 }));
  return { ok: true, value };
}

export function isCustomQuestionId(id: number): boolean {
  return id >= CUSTOM_QUESTION_ID_BASE;
}
