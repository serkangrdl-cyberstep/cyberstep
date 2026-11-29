/**
 * Fiyatlar — TPRM yıllık abonelik paketleri ve paket karşılaştırma tablosu.
 * Önceki fiyat sayfası (servis kataloğu): pages/archive/pricing-legacy.tsx
 *
 * Fiyatlar, limitler ve özellik matrisi burada; sunucudaki paket hakları
 * (api-server services/tprmPlan.ts) ile aynı tutulmalı. Ücretli paketler şimdilik
 * satış ekibi üzerinden (teklif + yıllık fatura) satılır; CTA iletişim formuna gider.
 */
import { Fragment } from "react";
import { Link } from "wouter";
import { Check, ChevronRight, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/language-context";
import { usePageMeta } from "@/hooks/use-page-meta";

type T = { tr: string; en: string };

interface Plan {
  id: string;
  name: T;
  /** Yıllık fiyat (TL, KDV hariç). null = teklif. 0 = ücretsiz. */
  yearlyTry: number | null;
  /** true ise fiyat "…'den başlayan" olarak gösterilir (kapsama göre artar). */
  fromPrice?: boolean;
  suppliers: T;
  audience: T;
  /** Kartta gösterilen öne çıkan maddeler (tam liste karşılaştırma tablosunda). */
  features: T[];
  cta: T & { href: string };
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "ucretsiz",
    name: { tr: "Ücretsiz", en: "Free" },
    yearlyTry: 0,
    suppliers: { tr: "5 tedarikçi", en: "5 suppliers" },
    audience: { tr: "Denemek isteyenler", en: "Getting started" },
    features: [
      { tr: "Anlık Risk Skoru ve bulgular", en: "Instant Risk Score and findings" },
      { tr: "Haftalık otomatik yeniden tarama", en: "Weekly automatic rescans" },
      { tr: "Risk artışı uyarıları", en: "Risk escalation alerts" },
      { tr: "Kendi alan adlarınızın raporu", en: "Report for your own domains" },
    ],
    cta: { tr: "Ücretsiz başla", en: "Start free", href: "/hesabim/tedarikci-portfoyu" },
  },
  {
    id: "baslangic",
    name: { tr: "Başlangıç", en: "Starter" },
    yearlyTry: 59000,
    suppliers: { tr: "25 tedarikçi", en: "25 suppliers" },
    audience: { tr: "KOBİ ve orta ölçekli şirketler", en: "SMEs and mid-market" },
    features: [
      { tr: "Ücretsiz paketteki her şey", en: "Everything in Free" },
      { tr: "Tedarikçi öz-değerlendirme anketi", en: "Supplier self-assessment questionnaire" },
      { tr: "Portföy PDF raporu (KVKK / 7545) ve CSV dökümü", en: "Portfolio PDF report (KVKK / Law 7545) and CSV export" },
      { tr: "CSV/Excel ile toplu yükleme", en: "Bulk upload via CSV/Excel" },
    ],
    cta: { tr: "Teklif iste", en: "Request a quote", href: "/iletisim?konu=Tedarikçi Riski - Başlangıç paketi" },
  },
  {
    id: "profesyonel",
    name: { tr: "Profesyonel", en: "Professional" },
    yearlyTry: 149000,
    suppliers: { tr: "100 tedarikçi", en: "100 suppliers" },
    audience: { tr: "Kurumsal satın alma ve uyum ekipleri", en: "Procurement and compliance teams" },
    features: [
      { tr: "Başlangıç paketindeki her şey", en: "Everything in Starter" },
      { tr: "Tedarikçiyle uçtan uca süreç: aksiyon planı, iyileştirme takibi, kanıt yükleme", en: "End-to-end supplier workflow: action plans, remediation tracking, evidence upload" },
      { tr: "Tedarikçi bazında rapor ve tedarikçiye gönderim", en: "Per-supplier report and sharing with the supplier" },
      { tr: "Kabul/ret kararı ve yıllık doğrulama döngüsü", en: "Accept/reject decisions and annual verification cycle" },
      { tr: "Dördüncü taraf yoğunlaşması ve sektör kıyaslaması", en: "Fourth-party concentration and sector benchmark" },
    ],
    cta: { tr: "Teklif iste", en: "Request a quote", href: "/iletisim?konu=Tedarikçi Riski - Profesyonel paket" },
    highlight: true,
  },
  {
    id: "kurumsal",
    name: { tr: "Kurumsal", en: "Enterprise" },
    yearlyTry: 349000,
    fromPrice: true,
    suppliers: { tr: "300 tedarikçi (fazlası teklifle)", en: "300 suppliers (more on request)" },
    audience: { tr: "Holdingler, bankalar, düzenlemeye tabi şirketler", en: "Holdings, banks, regulated companies" },
    features: [
      { tr: "Profesyonel paketteki her şey", en: "Everything in Professional" },
      { tr: "Kurulum hizmeti: tedarikçi listeniz bizim tarafımızdan sınıflandırılıp yüklenir", en: "Onboarding service: we classify and load your supplier list" },
      { tr: "7545 / BDDK dış hizmet eşleştirmeli yönetim raporu", en: "Management report mapped to Law 7545 / BDDK outsourcing rules" },
      { tr: "Kritik tedarikçilerde günlük tarama ve ankete özel sorular", en: "Daily scans for critical suppliers and custom questions" },
      { tr: "Risk Skoru API, üç aylık yönetim toplantısı, özel SLA", en: "Risk Score API, quarterly management review, custom SLA" },
    ],
    cta: { tr: "Satış ekibiyle görüş", en: "Talk to sales", href: "/iletisim?konu=Tedarikçi Riski - Kurumsal paket" },
  },
];

/** Karşılaştırma hücresi: true = var, false = yok, metin = pakete özel değer. */
type Cell = boolean | T;

interface Row { label: T; hint?: T; values: [Cell, Cell, Cell, Cell] }
interface Group { title: T; rows: Row[] }

const t = (tr: string, en: string): T => ({ tr, en });

export const COMPARISON: Group[] = [
  {
    title: t("İzleme", "Monitoring"),
    rows: [
      { label: t("İzlenen tedarikçi", "Monitored suppliers"), values: [t("5", "5"), t("25", "25"), t("100", "100"), t("300 (fazlası teklifle)", "300 (more on request)")] },
      { label: t("Kendi alan adlarınız", "Your own domains"), hint: t("Tedarikçi sayısına dahil değildir", "Not counted toward suppliers"), values: [t("20", "20"), t("20", "20"), t("20", "20"), t("20", "20")] },
      { label: t("Risk Skoru, bulgular ve haftalık otomatik tarama", "Risk Score, findings and weekly automatic scans"), values: [true, true, true, true] },
      { label: t("Risk artışı ve kritik bulgu uyarıları", "Risk escalation and critical finding alerts"), values: [true, true, true, true] },
      { label: t("Kritik tedarikçilerde günlük tarama", "Daily scans for critical suppliers"), values: [false, false, false, true] },
      { label: t("Bildirim kişisi", "Notification contacts"), values: [t("1", "1"), t("2", "2"), t("10", "10"), t("25", "25")] },
    ],
  },
  {
    title: t("Tedarikçi değerlendirmesi", "Supplier assessment"),
    rows: [
      { label: t("Öz-değerlendirme anketi", "Self-assessment questionnaire"), values: [false, t("Standart soru seti", "Standard question set"), t("Risk alanına göre uyarlanan", "Tailored by risk area"), t("Uyarlanan + müşteriye özel sorular", "Tailored + custom questions")] },
      { label: t("Tedarikçi bazında rapor ve tedarikçiye gönderim", "Per-supplier report and sharing with the supplier"), values: [false, false, true, true] },
      { label: t("Aksiyon planı, iyileştirme takibi ve kanıt yükleme", "Action plan, remediation tracking and evidence upload"), hint: t("Tedarikçi düzeltmeyi bildirir, yeni taramayla doğrulanır", "Supplier reports the fix, verified by a new scan"), values: [false, false, true, true] },
      { label: t("Kabul/ret kararı ve yıllık doğrulama döngüsü", "Accept/reject decision and annual verification cycle"), values: [false, false, true, true] },
      { label: t("Dördüncü taraf yoğunlaşma analizi", "Fourth-party concentration analysis"), hint: t("Hangi tedarikçiler aynı e-posta, DNS veya bulut sağlayıcısına bağlı", "Which suppliers depend on the same email, DNS or cloud provider"), values: [false, false, true, true] },
      { label: t("Sektör kıyaslaması ve yüzdelik dilim", "Sector benchmark and percentile"), values: [false, false, true, true] },
    ],
  },
  {
    title: t("Raporlama ve entegrasyon", "Reporting and integration"),
    rows: [
      { label: t("Kendi alan adlarınızın PDF raporu", "PDF report for your own domains"), values: [true, true, true, true] },
      { label: t("Portföy PDF raporu (KVKK / 7545) ve CSV dökümü", "Portfolio PDF report (KVKK / Law 7545) and CSV export"), values: [false, true, true, true] },
      { label: t("CSV/Excel ile toplu yükleme", "Bulk upload via CSV/Excel"), values: [false, true, true, true] },
      { label: t("Risk Skoru API", "Risk Score API"), values: [false, false, false, true] },
    ],
  },
  {
    title: t("Hizmet ve destek", "Service and support"),
    rows: [
      { label: t("Kurulum hizmeti", "Onboarding service"), hint: t("Tedarikçi listenizin toplanması, sınıflandırılması ve yüklenmesi", "Collecting, classifying and loading your supplier list"), values: [false, false, false, true] },
      { label: t("7545 / BDDK dış hizmet eşleştirmeli yönetim raporu", "Management report mapped to Law 7545 / BDDK outsourcing rules"), values: [false, false, false, true] },
      { label: t("Üç ayda bir yönetimle risk değerlendirme toplantısı", "Quarterly risk review with management"), values: [false, false, false, true] },
      { label: t("Destek", "Support"), values: [t("E-posta", "Email"), t("E-posta", "Email"), t("Öncelikli", "Priority"), t("Özel sözleşme ve SLA", "Custom contract and SLA")] },
    ],
  },
];

export default function Pricing() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const L = (v: T) => (en ? v.en : v.tr);

  usePageMeta({
    title: en ? "Pricing — Supplier Cyber Risk | CyberStep.io" : "Fiyatlar — Tedarikçi Siber Risk | CyberStep.io",
    description: en
      ? "Annual plans for supplier cyber risk monitoring: free for 5 suppliers, Starter, Professional with remediation workflow and Enterprise with onboarding service and API."
      : "Tedarikçi siber risk izleme için yıllık paketler: 5 tedarikçiye kadar ücretsiz, Başlangıç, iyileştirme süreçli Profesyonel ve kurulum hizmeti ile API'li Kurumsal.",
    canonicalPath: "/fiyatlar",
    lang,
  });

  const fmt = (n: number) => new Intl.NumberFormat(en ? "en-US" : "tr-TR").format(n);

  const priceLabel = (p: Plan): string => {
    if (p.yearlyTry === null) return en ? "Custom" : "Teklif ile";
    if (p.yearlyTry === 0) return en ? "Free" : "Ücretsiz";
    if (p.fromPrice) return en ? `From ${fmt(p.yearlyTry)} TL + VAT` : `${fmt(p.yearlyTry)} TL'den başlayan + KDV`;
    return en ? `${fmt(p.yearlyTry)} TL + VAT` : `${fmt(p.yearlyTry)} TL + KDV`;
  };

  const renderCell = (c: Cell) => {
    if (c === true) return <Check className="h-4 w-4 text-primary mx-auto" aria-label={en ? "Included" : "Var"} />;
    if (c === false) return <Minus className="h-4 w-4 text-muted-foreground/50 mx-auto" aria-label={en ? "Not included" : "Yok"} />;
    return <span className="text-sm">{L(c)}</span>;
  };

  return (
    <div>
      <section className="py-14 bg-secondary text-secondary-foreground">
        <div className="container mx-auto px-4 max-w-3xl text-center space-y-3">
          <h1 className="text-4xl font-bold text-white">{en ? "Plans & pricing" : "Paketler ve fiyatlar"}</h1>
          <p className="text-white/75">
            {en
              ? "Annual subscriptions priced by the number of monitored suppliers: those whose cyber incident would affect your operations, such as API and data providers, production sub-suppliers, cloud services and data processors. Prices exclude VAT. Your own domains (up to 20) are monitored in addition and do not count toward the supplier total."
              : "İzlenen tedarikçi sayısına göre yıllık abonelik. Tedarikçi, siber olay yaşarsa operasyonunuzu etkileyecek firmadır: API ve veri sağlayıcıları, yan sanayi, bulut hizmetleri, veri işleyenler. Kendi alan adlarınız (en fazla 20) ayrıca izlenir ve tedarikçi sayınıza dahil edilmez. Fiyatlara KDV dahil değildir."}
          </p>
        </div>
      </section>

      <section className="py-14 bg-background">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {PLANS.map((p) => (
              <div
                key={p.id}
                className={`rounded-2xl border p-6 flex flex-col ${p.highlight ? "border-primary shadow-lg shadow-primary/10" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">{L(p.name)}</h2>
                  {p.highlight && <Badge>{en ? "Most popular" : "En çok tercih edilen"}</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{L(p.audience)}</p>

                <div className="mt-5">
                  {p.yearlyTry === null ? (
                    <p className="text-2xl font-bold">{en ? "Custom" : "Teklif ile"}</p>
                  ) : p.yearlyTry === 0 ? (
                    <p className="text-2xl font-bold">{en ? "Free" : "Ücretsiz"}</p>
                  ) : (
                    <>
                      <p className="text-2xl font-bold">
                        {p.fromPrice && <span className="text-sm font-normal text-muted-foreground">{en ? "From " : ""}</span>}
                        {fmt(p.yearlyTry)} TL{p.fromPrice && !en ? <span className="text-base">'den başlayan</span> : ""} <span className="text-sm font-normal text-muted-foreground">{en ? "+ VAT / year" : "+ KDV / yıl"}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.fromPrice
                          ? (en ? "Final price depends on supplier count and scope; annual contract" : "Nihai fiyat tedarikçi sayısı ve kapsama göre belirlenir; yıllık sözleşme")
                          : (en ? `≈ ${fmt(Math.round(p.yearlyTry / 12))} TL + VAT / month, billed annually` : `Aylık ≈ ${fmt(Math.round(p.yearlyTry / 12))} TL + KDV, yıllık faturalandırılır`)}
                      </p>
                    </>
                  )}
                  <p className="text-sm font-medium text-primary mt-2">{L(p.suppliers)}</p>
                </div>

                <ul className="mt-5 space-y-2 flex-1">
                  {p.features.map((f) => (
                    <li key={f.tr} className="text-sm flex gap-2">
                      <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{L(f)}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={p.cta.href}
                  className={`mt-6 inline-flex items-center justify-center rounded-md text-sm font-medium h-10 px-4 ${
                    p.highlight ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border hover:bg-muted"
                  }`}
                >
                  {en ? p.cta.en : p.cta.tr}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <a href="#karsilastirma" className="text-sm text-primary font-medium hover:underline">
              {en ? "Compare all features" : "Tüm özellikleri karşılaştır"} ↓
            </a>
          </div>

          {/* Paket karşılaştırma tablosu */}
          <div id="karsilastirma" className="mt-12 scroll-mt-24">
            <h2 className="text-2xl font-bold text-center">{en ? "Compare plans" : "Paketleri karşılaştırın"}</h2>
            <p className="text-sm text-muted-foreground text-center mt-1">
              {en ? "Every plan includes everything in the plan to its left." : "Her paket, solundaki paketin tüm özelliklerini içerir."}
            </p>
            <div className="mt-6 overflow-x-auto rounded-2xl border">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b">
                    <th className="p-4 w-[34%] align-bottom text-sm font-medium text-muted-foreground">{en ? "Feature" : "Özellik"}</th>
                    {PLANS.map((p) => (
                      <th key={p.id} className={`p-4 text-center align-bottom ${p.highlight ? "bg-primary/5" : ""}`}>
                        <div className="font-bold">{L(p.name)}</div>
                        <div className="text-xs font-normal text-muted-foreground mt-0.5">{priceLabel(p)}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON.map((g) => (
                    <Fragment key={g.title.tr}>
                      <tr className="bg-muted/40">
                        <td colSpan={5} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L(g.title)}</td>
                      </tr>
                      {g.rows.map((r) => (
                        <tr key={r.label.tr} className="border-t">
                          <td className="p-4 text-sm">
                            {L(r.label)}
                            {r.hint && <div className="text-xs text-muted-foreground mt-0.5">{L(r.hint)}</div>}
                          </td>
                          {r.values.map((c, i) => (
                            <td key={i} className={`p-4 text-center ${PLANS[i]?.highlight ? "bg-primary/5" : ""}`}>{renderCell(c)}</td>
                          ))}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                  <tr className="border-t">
                    <td className="p-4" />
                    {PLANS.map((p) => (
                      <td key={p.id} className={`p-4 text-center ${p.highlight ? "bg-primary/5" : ""}`}>
                        <Link href={p.cta.href} className="text-sm text-primary font-medium hover:underline whitespace-nowrap">
                          {en ? p.cta.en : p.cta.tr} →
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              {en
                ? "Scores come from externally visible signals; supplier questionnaire answers are self-declarations and are not merged into the score. Prices exclude VAT."
                : "Skorlar dışarıdan görülebilen sinyallerden hesaplanır; tedarikçi anket yanıtları beyandır ve skora eklenmez. Fiyatlara KDV dahil değildir."}
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-2 gap-4">
            <div className="rounded-2xl border p-6">
              <h3 className="font-bold">{en ? "Risk Score API for insurers and banks" : "Sigortacılar ve bankalar için Risk Skoru API"}</h3>
              <p className="text-sm text-muted-foreground mt-1.5">
                {en
                  ? "Query the score, findings and sector benchmark of any Turkish domain from your own systems. Included in Enterprise; also available separately with usage-based pricing."
                  : "Herhangi bir Türk alan adının skorunu, bulgularını ve sektör kıyaslamasını kendi sistemlerinizden sorgulayın. Kurumsal pakete dahildir; ayrıca kullanım bazlı fiyatla da alınabilir."}
              </p>
              <div className="flex gap-3 mt-4 text-sm">
                <Link href="/skor-api" className="text-primary font-medium hover:underline">{en ? "API details" : "API detayları"} →</Link>
                <Link href="/iletisim?konu=Risk Skoru API" className="text-primary font-medium hover:underline">{en ? "Request access" : "Erişim talep et"} →</Link>
              </div>
            </div>
            <div className="rounded-2xl border p-6">
              <h3 className="font-bold">{en ? "Free tools stay free" : "Ücretsiz araçlar ücretsiz kalıyor"}</h3>
              <p className="text-sm text-muted-foreground mt-1.5">
                {en
                  ? "Domain scan, DMARC/SSL checks, dark web lookup, the SME risk assessment and KVKK tools are free."
                  : "Alan adı taraması, DMARC/SSL kontrolü, dark web sorgulama, KOBİ risk değerlendirmesi ve KVKK araçları ücretsizdir."}
              </p>
              <div className="flex gap-3 mt-4 text-sm">
                <Link href="/araclar" className="text-primary font-medium hover:underline">{en ? "All tools" : "Tüm araçlar"} →</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
