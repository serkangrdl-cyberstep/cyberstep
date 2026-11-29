/**
 * Müşteri panelinde TPRM paket hakları. Kaynak: GET /api/tprm/plan (api-server services/tprmPlan.ts).
 * Paket dışı özellikler gizlenmez; kilitli olarak yükseltme notuyla gösterilir.
 */
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";

export type TprmFeature =
  | "questionnaire" | "portfolioReport" | "bulkUpload" | "vendorReport" | "tailoredQuestions"
  | "remediation" | "fourthParty" | "benchmark" | "customQuestions" | "dailyCritical";

export interface TprmPlanInfo {
  plan: string | null;
  planLabel: string;
  limit: number | null;
  used: number;
  notifyLimit: number;
  features: Record<TprmFeature, boolean>;
}

/** Özelliğin açıldığı en düşük paket (sunucudaki matrisle aynı). */
export const FEATURE_PLAN_LABEL: Record<TprmFeature, string> = {
  questionnaire: "Başlangıç",
  portfolioReport: "Başlangıç",
  bulkUpload: "Başlangıç",
  vendorReport: "Profesyonel",
  tailoredQuestions: "Profesyonel",
  remediation: "Profesyonel",
  fourthParty: "Profesyonel",
  benchmark: "Profesyonel",
  customQuestions: "Kurumsal",
  dailyCritical: "Kurumsal",
};

export function useTprmPlan(enabled = true) {
  return useQuery<TprmPlanInfo>({
    queryKey: ["tprm-plan"],
    queryFn: async () => {
      const r = await fetch("/api/tprm/plan", { credentials: "include" });
      if (!r.ok) throw new Error("Paket bilgisi alınamadı");
      return r.json();
    },
    enabled,
    staleTime: 60_000,
  });
}

/** Paket bilgisi yüklenene kadar özellik açık sayılır (kilitli görünüp sonra açılmasın); sunucu zaten engeller. */
export function useHasFeature(feature: TprmFeature): boolean {
  const { data } = useTprmPlan();
  return data ? !!data.features?.[feature] : true;
}

/** Kilitli özellik için kısa not: "Profesyonel paketinde · Paketleri gör". */
export function PlanLockNote({ feature, children, className = "" }: { feature: TprmFeature; children?: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-dashed border-border p-2.5 text-xs text-muted-foreground flex items-start gap-2 ${className}`}>
      <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
      <span>
        {children}
        {children ? " " : ""}
        <strong className="text-foreground">{FEATURE_PLAN_LABEL[feature]}</strong> ve üzeri paketlerde kullanılabilir ·{" "}
        <a href="/fiyatlar" className="text-primary hover:underline">Paketleri karşılaştır</a>
      </span>
    </div>
  );
}

/** Özellik açıksa içeriği, değilse kilit notunu gösterir. */
export function PlanGate({ feature, label, children }: { feature: TprmFeature; label?: ReactNode; children: ReactNode }) {
  const ok = useHasFeature(feature);
  return ok ? <>{children}</> : <PlanLockNote feature={feature}>{label}</PlanLockNote>;
}
