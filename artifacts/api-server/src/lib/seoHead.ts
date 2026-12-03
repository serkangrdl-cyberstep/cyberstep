/**
 * Sunucu tarafı <head> SEO enjeksiyonu.
 *
 * Site bir SPA: index.html her adres için aynı. Meta etiketleri tarayıcıda
 * usePageMeta ile sonradan değişiyor; ancak Google ilk HTML'deki canonical'ı
 * (hep "https://cyberstep.io/") görüp blog yazılarını ana sayfanın kopyası
 * sayıyordu ("Alternate page with proper canonical tag"). LinkedIn/X/WhatsApp
 * gibi botlar JavaScript çalıştırmadığı için paylaşım önizlemesi de hep genel
 * site kartıydı. Bu modül index.html'deki etiketleri sayfaya özel değerlerle
 * değiştirir.
 */

export const SITE_BASE_URL = (process.env["SITE_BASE_URL"] ?? "https://cyberstep.io").replace(/\/+$/, "");

export interface HeadMeta {
  /** Kanonik yol, ör. "/blog/abc" */
  path: string;
  title?: string;
  description?: string;
  /** Mutlak görsel adresi */
  image?: string;
  imageAlt?: string;
  ogType?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  /** <head> sonuna eklenecek JSON-LD nesneleri */
  jsonLd?: object[];
}

export function escapeAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Yolu kanonik biçime getirir: sorgu/fragment yok, sondaki "/" yok (kök hariç). */
export function canonicalPath(rawPath: string): string {
  let p = rawPath.split(/[?#]/)[0] || "/";
  if (!p.startsWith("/")) p = "/" + p;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

function replaceMeta(html: string, attr: "name" | "property", key: string, value: string): string {
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[:.]/g, "\\$&")}"\\s+content="[^"]*"\\s*/?>`, "i");
  const tag = `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function removeMeta(html: string, attr: "name" | "property", key: string): string {
  const re = new RegExp(`\\s*<meta\\s+${attr}="${key.replace(/[:.]/g, "\\$&")}"\\s+content="[^"]*"\\s*/?>`, "i");
  return html.replace(re, "");
}

/** JSON'u <script> içine güvenle gömer ("</script>" kaçışı). */
function safeJson(obj: object): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

export function injectHead(html: string, meta: HeadMeta): string {
  const url = `${SITE_BASE_URL}${canonicalPath(meta.path)}`;
  let out = html;

  out = out.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeAttr(url)}" />`);
  out = replaceMeta(out, "property", "og:url", url);

  if (meta.title) {
    const full = meta.title.includes("CyberStep") ? meta.title : `${meta.title} | CyberStep.io`;
    out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(full)}</title>`);
    out = replaceMeta(out, "property", "og:title", full);
    out = replaceMeta(out, "name", "twitter:title", full);
  }
  if (meta.description) {
    out = replaceMeta(out, "name", "description", meta.description);
    out = replaceMeta(out, "property", "og:description", meta.description);
    out = replaceMeta(out, "name", "twitter:description", meta.description);
  }
  if (meta.ogType) out = replaceMeta(out, "property", "og:type", meta.ogType);
  if (meta.image) {
    out = replaceMeta(out, "property", "og:image", meta.image);
    out = replaceMeta(out, "name", "twitter:image", meta.image);
    // Varsayılan görselin boyutları kapak görseline uymaz
    out = removeMeta(out, "property", "og:image:width");
    out = removeMeta(out, "property", "og:image:height");
    if (meta.imageAlt) out = replaceMeta(out, "property", "og:image:alt", meta.imageAlt);
  }
  if (meta.publishedTime) out = replaceMeta(out, "property", "article:published_time", meta.publishedTime);
  if (meta.modifiedTime) out = replaceMeta(out, "property", "article:modified_time", meta.modifiedTime);

  if (meta.jsonLd?.length) {
    const scripts = meta.jsonLd
      .map(o => `    <script type="application/ld+json" data-ssr-path="${escapeAttr(canonicalPath(meta.path))}">${safeJson(o)}</script>`)
      .join("\n");
    out = out.replace(/<\/head>/i, `${scripts}\n  </head>`);
  }
  return out;
}

/** Arama sonucu için makul uzunlukta açıklama (kelime sınırında keser). */
export function clampDescription(s: string, max = 160): string {
  const clean = s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:.\s]+$/, "") + "…";
}

/** "data:image/png;base64,..." → { mime, buffer } */
export function parseDataUrl(dataUrl: string | null | undefined): { mime: string; buffer: Buffer } | null {
  if (!dataUrl) return null;
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is.exec(dataUrl.trim());
  if (m) return { mime: m[1]!.toLowerCase(), buffer: Buffer.from(m[2]!, "base64") };
  // Önek olmadan saklanmış ham base64 (eski kayıtlar)
  if (/^[A-Za-z0-9+/=\s]+$/.test(dataUrl) && dataUrl.length > 100) {
    const buffer = Buffer.from(dataUrl, "base64");
    const mime = buffer[0] === 0x89 ? "image/png" : buffer[0] === 0xff ? "image/jpeg" : buffer.subarray(0, 4).toString() === "RIFF" ? "image/webp" : "image/png";
    return { mime, buffer };
  }
  return null;
}

export function blogCoverUrl(slug: string): string {
  return `${SITE_BASE_URL}/api/public/blog-cover/${encodeURIComponent(slug)}`;
}
