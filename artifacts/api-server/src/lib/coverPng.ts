/**
 * Blog kapakları veritabanında SVG data URL olarak duruyor. Google SVG'yi kullanabiliyor
 * ama LinkedIn, X, Facebook ve WhatsApp paylaşım önizlemesinde (og:image) SVG
 * göstermiyor. Bu modül SVG'yi PNG'ye çevirir ve sonucu bellekte önbellekler.
 *
 * Fontlar: kapak SVG'si "Segoe UI, Helvetica, Arial, sans-serif" istiyor; sunucuda
 * bunlar yok. Dockerfile DejaVu kuruyor, sans-serif için ona düşülür (Türkçe
 * karakterleri kapsar).
 */

import fs from "node:fs";
import { logger } from "./logger";

const OUT_WIDTH = 1200;

// node:*-slim imajında fontconfig (/etc/fonts) yok; resvg'nin sistem fontu taraması
// bu yüzden hiçbir font bulamıyor ve yazılar boş çıkıyor. Font klasörleri açıkça verilir.
const FONT_DIRS = ["/usr/share/fonts/truetype/dejavu", "/usr/share/fonts"].filter(d => fs.existsSync(d));
if (!FONT_DIRS.length) logger.warn("SVG→PNG: font klasörü bulunamadı, görsellerdeki yazılar boş çıkabilir");

/** resvg için ortak font ayarı (kapaklar, paylaşım görselleri). */
export const RESVG_FONT_OPTIONS = {
  loadSystemFonts: true,
  fontDirs: FONT_DIRS,
  defaultFontFamily: "DejaVu Sans",
  sansSerifFamily: "DejaVu Sans",
};
const CACHE_MAX = 60;
const cache = new Map<string, Buffer>();

export async function svgToPng(svg: Buffer | string, cacheKey?: string): Promise<Buffer> {
  if (cacheKey) {
    const hit = cache.get(cacheKey);
    if (hit) {
      // LRU: son kullanılanı sona taşı
      cache.delete(cacheKey);
      cache.set(cacheKey, hit);
      return hit;
    }
  }
  const { Resvg } = await import("@resvg/resvg-js");
  const resvg = new Resvg(typeof svg === "string" ? svg : svg.toString("utf8"), {
    fitTo: { mode: "width", value: OUT_WIDTH },
    font: RESVG_FONT_OPTIONS,
  });
  const png = Buffer.from(resvg.render().asPng());
  if (cacheKey) {
    cache.set(cacheKey, png);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
  }
  return png;
}
