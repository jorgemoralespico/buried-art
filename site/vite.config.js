import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { defineConfig } from "vite";

function buildStamp() {
  let sha = process.env.COMMIT_REF?.slice(0, 7) || "";
  if (!sha) {
    try {
      sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
    } catch {
      sha = "local";
    }
  }
  const time = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Puerto_Rico",
    timeZoneName: "short",
  }).format(new Date());
  return `${sha} · ${time}`;
}

// Description and link preview (title, text and picture shown when the site is shared).
// Previews need absolute addresses; Netlify provides the site's own address as URL at build time.
const DESCRIPTION = "The Met's open data lists 502,913 objects. Only 8.9% are on view. A data story about what reaches the galleries and what stays in storage.";
function shareTags(filename, isHome) {
  if (/(export|poster|one-page)\.html$/.test(filename)) return [];
  const site = process.env.URL?.replace(/\/$/, "");
  const meta = (key, name, content) => ({tag: "meta", attrs: {[key]: name, content}, injectTo: "head"});
  const tags = [meta("property", "og:type", "website"), meta("property", "og:site_name", "Buried Art"),
    meta("name", "twitter:card", site ? "summary_large_image" : "summary")];
  if (isHome) tags.push(meta("name", "description", DESCRIPTION), meta("property", "og:description", DESCRIPTION),
    meta("property", "og:title", "Buried Art: What does the Met choose to display?"));
  if (site) tags.push(meta("property", "og:image", `${site}/images/share.jpg`),
    meta("property", "og:image:alt", "90 small framed works on a gallery wall, above 916 more buried in storage"));
  if (site && isHome) tags.push(meta("property", "og:url", `${site}/`));
  return tags;
}

const injectSharedChrome = {
  name: "inject-shared-chrome",
  transformIndexHtml(html, ctx) {
    const stamp = buildStamp();
    const isSubpage = /[\\/]pages[\\/]/.test(ctx.filename || "");
    const isHome = !isSubpage;
    const isAiUsage = /[\\/]ai-usage\.html$/.test(ctx.filename || "");
    const root = isSubpage ? "../" : "";
    const pages = isSubpage ? "" : "pages/";

    const navHtml = [
      `<nav aria-label="Main navigation">`,
      `      <a href="${root}index.html"${isHome ? ' aria-current="page"' : ""}>Full Story</a>`,
      `      <a href="${pages}explore.html"${isSubpage && !isAiUsage ? ' aria-current="page"' : ""}>Explore the Data</a>`,
      `      <a href="${root}index.html#methodology-and-credits">Methodology</a>`,
      `    </nav>`,
    ].join("\n");

    let out = html.replace(/<nav aria-label="Main navigation">[\s\S]*?<\/nav>/, navHtml);
    out = out.replace(
      "</span><a class=\"footer-ai\"",
      ` <span class="build-stamp" title="Latest build">· ${stamp}</span></span><a class="footer-ai"`
    );
    return {html: out, tags: shareTags(ctx.filename || "", isHome)};
  },
};

export default defineConfig({
  plugins: [injectSharedChrome],
  build: {
    rollupOptions: {
      input: {
        overview: resolve(import.meta.dirname, "index.html"),
        explore: resolve(import.meta.dirname, "pages/explore.html"),
        q1: resolve(import.meta.dirname, "pages/q1.html"),
        q2: resolve(import.meta.dirname, "pages/q2.html"),
        q3: resolve(import.meta.dirname, "pages/q3.html"),
        q4: resolve(import.meta.dirname, "pages/q4.html"),
        q5: resolve(import.meta.dirname, "pages/q5.html"),
        q6: resolve(import.meta.dirname, "pages/q6.html"),
        q7: resolve(import.meta.dirname, "pages/q7.html"),
        q8: resolve(import.meta.dirname, "pages/q8.html"),
        q9: resolve(import.meta.dirname, "pages/q9.html"),
        q10: resolve(import.meta.dirname, "pages/q10.html"),
        q11: resolve(import.meta.dirname, "pages/q11.html"),
        q12: resolve(import.meta.dirname, "pages/q12.html"),
        q13: resolve(import.meta.dirname, "pages/q13.html"),
        q14: resolve(import.meta.dirname, "pages/q14.html"),
        collectingEras: resolve(import.meta.dirname, "pages/collecting-eras.html"),
        rotation: resolve(import.meta.dirname, "pages/rotation.html"),
        onePage: resolve(import.meta.dirname, "pages/one-page.html"),
        poster: resolve(import.meta.dirname, "pages/poster.html"),
        highlights: resolve(import.meta.dirname, "pages/highlights.html"),
        aiUsage: resolve(import.meta.dirname, "pages/ai-usage.html"),
      },
    },
  },
});
