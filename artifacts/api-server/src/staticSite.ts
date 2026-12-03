/**
 * Tek sunucuda site + marketing paneli sunumu (Replit dışı hosting için, ör. Railway).
 *
 * Replit'te site (artifacts/cyberstep) ve marketing paneli (artifacts/digest-admin)
 * ayrı statik servislerdir; Replit'in yönlendiricisi /api'yi bu sunucuya, /digest/'i
 * panele, geri kalanı siteye gönderir. Replit dışında aynı yönlendirmeyi bu modül yapar.
 * Yalnızca SERVE_STATIC=true iken devreye girer; Replit'teki davranış değişmez.
 */
import path from "node:path";
import fs from "node:fs";
import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { logger } from "./lib/logger";
import { db, blogPostsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { injectHead, clampDescription, blogCoverUrl, canonicalPath, SITE_BASE_URL, type HeadMeta } from "./lib/seoHead";

type MetaResolver = (req: Request) => Promise<HeadMeta | null>;

/**
 * Site sayfaları için sunucu tarafı meta. Her sayfa en azından kendi canonical
 * adresini alır (önceden hepsi "/" gösteriyordu); blog yazıları başlık, açıklama,
 * kapak görseli ve Article JSON-LD'yi ilk HTML'de taşır.
 */
const siteMetaResolver: MetaResolver = async (req) => {
  const path = canonicalPath(req.path);
  const m = /^\/blog\/([^/]+)$/.exec(path);
  if (!m) return { path };

  let slug: string;
  try { slug = decodeURIComponent(m[1]!); } catch { return { path }; }
  const [post] = await db
    .select({
      title: blogPostsTable.title,
      slug: blogPostsTable.slug,
      excerpt: blogPostsTable.excerpt,
      seoTitle: blogPostsTable.seoTitle,
      metaDescription: blogPostsTable.metaDescription,
      seoTags: blogPostsTable.seoTags,
      authorName: blogPostsTable.authorName,
      publishedAt: blogPostsTable.publishedAt,
      updatedAt: blogPostsTable.updatedAt,
      hasCover: blogPostsTable.coverImageBase64,
    })
    .from(blogPostsTable)
    .where(and(eq(blogPostsTable.slug, slug), eq(blogPostsTable.status, "published")));
  if (!post) return { path };

  const url = `${SITE_BASE_URL}/blog/${post.slug}`;
  const title = post.seoTitle?.trim() || post.title;
  const description = clampDescription(post.metaDescription?.trim() || post.excerpt);
  const image = post.hasCover ? blogCoverUrl(post.slug) : `${SITE_BASE_URL}/opengraph.jpg`;
  const published = post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined;
  const modified = post.updatedAt ? new Date(post.updatedAt).toISOString() : published;

  return {
    path: `/blog/${post.slug}`,
    title,
    description,
    image,
    imageAlt: post.title,
    ogType: "article",
    publishedTime: published,
    modifiedTime: modified,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title.slice(0, 110),
        description,
        image: [image],
        datePublished: published,
        dateModified: modified,
        inLanguage: "tr-TR",
        keywords: post.seoTags?.length ? post.seoTags.join(", ") : undefined,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        url,
        author: { "@type": "Organization", name: post.authorName || "CyberStep.io", url: SITE_BASE_URL },
        publisher: {
          "@type": "Organization",
          name: "CyberStep.io",
          logo: { "@type": "ImageObject", url: `${SITE_BASE_URL}/favicon.svg` },
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ana sayfa", item: `${SITE_BASE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_BASE_URL}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
};

// Site ve panel için ayrı CSP: API'nin "her şeyi yasakla" CSP'si HTML sayfalarını bozar.
const SITE_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https:",
  "frame-src 'self' https://www.youtube.com https://www.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

function siteHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Content-Security-Policy", SITE_CSP);
  // Görseller/fontlar başka sitelere gömülebilsin (ör. güven rozeti görseli)
  res.removeHeader("Cross-Origin-Resource-Policy");
  next();
}

function mountSpa(app: Express, urlPrefix: string, dir: string, resolveMeta?: MetaResolver) {
  const indexHtml = path.join(dir, "index.html");
  if (!fs.existsSync(indexHtml)) {
    logger.warn({ dir }, "Statik site klasörü bulunamadı, atlanıyor");
    return false;
  }
  // Hash'li varlıklar uzun süre önbelleklenir; index.html hiç önbelleklenmez
  app.use(urlPrefix, siteHeaders, express.static(dir, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  }));
  // index.html bir kez okunur (build sonrası değişmez)
  const indexTemplate = resolveMeta ? fs.readFileSync(indexHtml, "utf8") : "";
  // SPA geri dönüşü: bu önekteki bilinmeyen GET/HEAD istekleri index.html'e.
  // (Express 5'te "*" yol deseni geçersiz; ara katmanla yapılır.)
  const prefix = urlPrefix === "/" ? "" : urlPrefix;
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api/") || req.path === "/api") return next();
    if (prefix && req.path !== prefix && !req.path.startsWith(prefix + "/")) return next();
    siteHeaders(req, res, () => {
      res.setHeader("Cache-Control", "no-cache");
      if (!resolveMeta) { res.sendFile(indexHtml); return; }
      resolveMeta(req)
        .then(meta => meta ? injectHead(indexTemplate, meta) : indexTemplate)
        .catch(err => { logger.warn({ err, path: req.path }, "SEO meta üretilemedi, varsayılan HTML"); return indexTemplate; })
        .then(html => { res.type("html").send(html); });
    });
  });
  return true;
}

export function mountStaticSite(app: Express): void {
  if (process.env["SERVE_STATIC"] !== "true") return;
  const root = process.env["STATIC_ROOT"] ?? process.cwd();
  // www → çıplak alan adı (SEO için tek kanonik adres). API rotaları bundan önce
  // kayıtlı olduğu için yalnızca eşleşmeyen GET/HEAD istekleri buraya düşer.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method === "GET" || req.method === "HEAD") && /^www\./i.test(req.hostname)) {
      res.redirect(301, `https://${req.hostname.replace(/^www\./i, "")}${req.originalUrl}`);
      return;
    }
    next();
  });
  // Sıra önemli: önce /digest (panel), sonra / (site)
  const panel = mountSpa(app, "/digest", path.join(root, "artifacts/digest-admin/dist/public"));
  const site = mountSpa(app, "/", path.join(root, "artifacts/cyberstep/dist/public"), siteMetaResolver);
  logger.info({ root, panel, site }, "Statik site sunumu etkin (SERVE_STATIC=true)");
}
