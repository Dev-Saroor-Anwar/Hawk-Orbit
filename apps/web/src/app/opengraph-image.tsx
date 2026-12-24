import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { site } from "@/content/en/site";

export const alt = `${site.name}: ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The default share image for links to the website. It is made once, at build time. */
export default async function OpengraphImage() {
  // Read here rather than when the file loads: pages import this file for its size and alt
  // text, and on Cloudflare Workers there is no file system to read the logo from at runtime.
  const logo = await readFile(join(process.cwd(), "public/brand/hawk-orbit-logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #ffffff 0%, #eef5ff 60%, #d6e6fb 100%)",
        }}
      >
        <img src={logoSrc} alt="" width={320} height={156} />
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1, color: "#03367a", maxWidth: 980 }}>
            {site.tagline}
          </div>
          <div style={{ fontSize: 30, color: "#3d4b63", maxWidth: 940 }}>
            Practical education and digital skills for learners who deserve the opportunity.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
