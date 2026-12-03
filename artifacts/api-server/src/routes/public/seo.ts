import { Router } from "express";
import { db } from "@workspace/db";
import { blogPostsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { logger } from "../../lib/logger";
import { SITE_BASE_URL as BASE_URL, parseDataUrl } from "../../lib/seoHead";
import { svgToPng } from "../../lib/coverPng";

const router = Router();

router.get("/robots.txt", (_req, res) => {
  // Not: /robots.txt ve /sitemap.xml bu API'den sunulur (artifact.toml); public/ altındaki dosyalar kullanılmaz.
  // Yapay zeka botları (GPTBot, ClaudeBot, CCBot vb.) bilerek engellenmiyor.
  res.type("text/plain").send(
    `User-agent: *
Allow: /
Disallow: /admin
Disallow: /panel
Disallow: /digest/
Disallow: /giris
Disallow: /kayit
Disallow: /hesap
Disallow: /musteri/
Disallow: /totp-setup
Disallow: /payment/
Disallow: /assessment/
Disallow: /full-assessment/
Disallow: /w/
Disallow: /api/
Allow: /api/public/sitemap.xml

Sitemap: ${BASE_URL}/sitemap.xml
`
  );
});

/**
 * Tek sitemap üreticisi. /sitemap.xml ve eski /api/public/sitemap.xml (Search Console'a
 * ikisi de gönderilmiş) aynı içeriği verir; böylece iki liste birbirinden kopmaz.
 */
export async function buildSitemapXml(): Promise<string> {
    const posts = await db
      .select({ slug: blogPostsTable.slug, publishedAt: blogPostsTable.publishedAt, updatedAt: blogPostsTable.updatedAt })
      .from(blogPostsTable)
      .where(eq(blogPostsTable.status, "published"))
      .orderBy(desc(blogPostsTable.publishedAt))
      .limit(1000);

    type SitemapEntry = { url: string; priority: string; changefreq: string; lastmod?: string };

    // TPRM odaklı yeniden yapılanma (Kasım 2026): arşivlenen sayfalar (AI güvenlik,
    // pentest, servis kataloğu vb.) sitemap'ten çıkarıldı; bkz. cyberstep/src/lib/archived-routes.ts
    const staticPages: SitemapEntry[] = [
      { url: "/",                          priority: "1.0", changefreq: "weekly"  },
      // Tedarikçi riski (ana ürün)
      { url: "/tedarik-zinciri",           priority: "0.9", changefreq: "monthly" },
      { url: "/skor-api",                  priority: "0.8", changefreq: "monthly" },
      { url: "/sektor-raporu",             priority: "0.8", changefreq: "weekly"  },
      { url: "/guven-rozeti",              priority: "0.7", changefreq: "monthly" },
      { url: "/tedarikci-onboarding",      priority: "0.7", changefreq: "monthly" },
      { url: "/metodoloji",                priority: "0.7", changefreq: "monthly" },
      // Çözümler
      { url: "/kurumsal",                  priority: "0.7", changefreq: "monthly" },
      { url: "/fiyatlar",                  priority: "0.8", changefreq: "monthly" },
      // Ücretsiz araçlar ve değerlendirme
      { url: "/domain-tarama",             priority: "0.9", changefreq: "monthly" },
      { url: "/araclar",                   priority: "0.8", changefreq: "monthly" },
      { url: "/araclar/domain-guvenlik-taramasi", priority: "0.8", changefreq: "monthly" },
      { url: "/araclar/ssl-kontrol",              priority: "0.7", changefreq: "monthly" },
      { url: "/araclar/dmarc-kontrol",            priority: "0.7", changefreq: "monthly" },
      // Kurumsal ve içerik
      { url: "/hakkimizda",                priority: "0.6", changefreq: "monthly" },
      { url: "/iletisim",                  priority: "0.5", changefreq: "yearly"  },
      { url: "/blog",                      priority: "0.8", changefreq: "daily"   },
      { url: "/haberler",                  priority: "0.7", changefreq: "daily"   },
      { url: "/bulten/arsiv",              priority: "0.5", changefreq: "weekly"  },
      // Yasal sayfalar
      { url: "/kvkk",                      priority: "0.3", changefreq: "yearly"  },
      { url: "/gizlilik-politikasi",       priority: "0.3", changefreq: "yearly"  },
      { url: "/kullanim-kosullari",        priority: "0.3", changefreq: "yearly"  },
      { url: "/cerez-politikasi",          priority: "0.3", changefreq: "yearly"  },
    ];

    const blogUrls: SitemapEntry[] = posts.map(p => ({
      url: `/blog/${p.slug}`,
      priority: "0.7",
      changefreq: "monthly",
      lastmod: (() => {
        const d = [p.updatedAt, p.publishedAt].filter(Boolean).map(x => new Date(x as Date).getTime());
        return d.length ? new Date(Math.max(...d)).toISOString().slice(0, 10) : undefined;
      })(),
    }));

    const allUrls: SitemapEntry[] = [...staticPages, ...blogUrls];

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url>
    <loc>${BASE_URL}${u.url}</loc>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join("\n")}
</urlset>`;
}

router.get("/sitemap.xml", async (_req, res) => {
  try {
    const xml = await buildSitemapXml();
    res.set("Cache-Control", "public, max-age=3600");
    res.type("application/xml").send(xml);
  } catch (err) {
    logger.error({ err }, "Sitemap generation failed");
    res.status(500).send("Sitemap üretilemedi");
  }
});

// Blog kapak görseli: veritabanında data URL olarak duruyor; og:image ve JSON-LD
// için gerçek bir adres gerekiyor (sosyal ağ botları data: URL okumaz).
router.get("/api/public/blog-cover/:slug", async (req, res) => {
  try {
    const lang = req.query["lang"] === "en" ? "en" : "tr";
    const slug = String(req.params.slug);
    const [row] = await db
      .select({ tr: blogPostsTable.coverImageBase64, en: blogPostsTable.coverImageEnBase64, updatedAt: blogPostsTable.updatedAt })
      .from(blogPostsTable)
      .where(and(eq(blogPostsTable.slug, slug), eq(blogPostsTable.status, "published")));
    const img = parseDataUrl(lang === "en" ? (row?.en ?? row?.tr) : row?.tr);
    if (!img) { res.status(404).end(); return; }

    // Sosyal ağlar og:image olarak SVG göstermiyor → PNG'ye çevir.
    // ?format=svg ile orijinal SVG hâlâ alınabilir.
    let body = img.buffer;
    let mime = img.mime;
    if (mime === "image/svg+xml" && req.query["format"] !== "svg") {
      const version = row?.updatedAt ? new Date(row.updatedAt).getTime() : 0;
      body = await svgToPng(img.buffer, `${slug}:${lang}:${version}`);
      mime = "image/png";
    }
    res.setHeader("Content-Type", mime);
    res.setHeader("Content-Length", String(body.length));
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.removeHeader("Cross-Origin-Resource-Policy");
    res.send(body);
  } catch (err) {
    logger.error({ err }, "Blog kapak görseli sunulamadı");
    res.status(500).end();
  }
});

export default router;
