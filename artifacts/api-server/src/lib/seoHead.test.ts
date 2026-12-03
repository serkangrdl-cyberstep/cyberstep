import { test } from "node:test";
import assert from "node:assert/strict";
import { injectHead, canonicalPath, clampDescription, parseDataUrl } from "./seoHead";

const TEMPLATE = `<html><head>
    <title>Varsayılan | CyberStep.io</title>
    <meta name="description" content="Varsayılan açıklama" />
    <link rel="canonical" href="https://cyberstep.io/" />
    <meta property="og:title" content="Varsayılan" />
    <meta property="og:description" content="Varsayılan" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://cyberstep.io/" />
    <meta property="og:image" content="https://cyberstep.io/opengraph.jpg" />
    <meta property="og:image:width" content="1280" />
    <meta property="og:image:height" content="720" />
    <meta name="twitter:title" content="Varsayılan" />
    <meta name="twitter:description" content="Varsayılan" />
    <meta name="twitter:image" content="https://cyberstep.io/opengraph.jpg" />
  </head><body></body></html>`;

test("canonical her sayfada kendi adresini gösterir", () => {
  const out = injectHead(TEMPLATE, { path: "/fiyatlar/?utm=x" });
  assert.match(out, /<link rel="canonical" href="https:\/\/cyberstep\.io\/fiyatlar" \/>/);
  assert.match(out, /og:url" content="https:\/\/cyberstep\.io\/fiyatlar"/);
  assert.match(out, /<title>Varsayılan \| CyberStep\.io<\/title>/);
});

test("blog yazısı başlık, açıklama, görsel ve JSON-LD alır", () => {
  const out = injectHead(TEMPLATE, {
    path: "/blog/test-yazi",
    title: `Tedarikçi "riski" <nedir>`,
    description: "Kısa açıklama",
    image: "https://cyberstep.io/api/public/blog-cover/test-yazi",
    ogType: "article",
    publishedTime: "2026-12-01T00:00:00.000Z",
    jsonLd: [{ "@type": "BlogPosting", headline: "x</script><script>alert(1)" }],
  });
  assert.match(out, /<title>Tedarikçi &quot;riski&quot; &lt;nedir&gt; \| CyberStep\.io<\/title>/);
  assert.match(out, /name="description" content="Kısa açıklama"/);
  assert.match(out, /og:type" content="article"/);
  assert.match(out, /og:image" content="https:\/\/cyberstep\.io\/api\/public\/blog-cover\/test-yazi"/);
  assert.doesNotMatch(out, /og:image:width/);
  assert.match(out, /article:published_time" content="2026-12-01T00:00:00.000Z"/);
  assert.match(out, /data-ssr-path="\/blog\/test-yazi"/);
  assert.doesNotMatch(out, /<\/script><script>alert/);
  assert.equal((out.match(/rel="canonical"/g) ?? []).length, 1);
});

test("yardımcılar", () => {
  assert.equal(canonicalPath("/"), "/");
  assert.equal(canonicalPath("/blog/a/"), "/blog/a");
  const long = "kelime ".repeat(60);
  const c = clampDescription(long, 160);
  assert.ok(c.length <= 160 && c.endsWith("…"));
  const png = parseDataUrl("data:image/png;base64," + Buffer.from("abc").toString("base64"));
  assert.equal(png?.mime, "image/png");
  assert.equal(png?.buffer.toString(), "abc");
  assert.equal(parseDataUrl(null), null);
});
