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

const injectBuildStamp = {
  name: "inject-build-stamp",
  transformIndexHtml(html) {
    const stamp = buildStamp();
    return html.replace(
      "</span><a class=\"footer-ai\"",
      ` <span class="build-stamp" title="Latest build">· ${stamp}</span></span><a class="footer-ai"`
    );
  },
};

export default defineConfig({
  plugins: [injectBuildStamp],
  build: {
    rollupOptions: {
      input: {
        overview: resolve(import.meta.dirname, "index.html"),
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
        onePage: resolve(import.meta.dirname, "pages/one-page.html"),
        poster: resolve(import.meta.dirname, "pages/poster.html"),
        highlights: resolve(import.meta.dirname, "pages/highlights.html"),
        aiUsage: resolve(import.meta.dirname, "pages/ai-usage.html"),
      },
    },
  },
});
