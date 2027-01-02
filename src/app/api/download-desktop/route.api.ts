import { NextResponse } from "next/server";

const FALLBACK_URL = "https://github.com/TwoBitBro/preprig/releases";
const GITHUB_RELEASES_API = "https://api.github.com/repos/TwoBitBro/preprig/releases?per_page=20";

export async function GET() {
  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "PrepRig-Web",
      },
      next: { revalidate: 60 },
    });

    if (res.ok) {
      const releases = (await res.json()) as Array<{
        tag_name?: string;
        draft?: boolean;
        prerelease?: boolean;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      }>;
      const desktop = releases.find(
        (rel) =>
          !rel.draft &&
          !rel.prerelease &&
          typeof rel.tag_name === "string" &&
          rel.tag_name.startsWith("desktop-v") &&
          rel.assets?.some(
            (a) =>
              typeof a.name === "string" &&
              a.name.toLowerCase().endsWith(".exe") &&
              typeof a.browser_download_url === "string",
          ),
      );
      const exe = desktop?.assets?.find(
        (a) =>
          typeof a.name === "string" &&
          a.name.toLowerCase().endsWith(".exe") &&
          typeof a.browser_download_url === "string",
      );
      if (exe?.browser_download_url) {
        return NextResponse.redirect(exe.browser_download_url, { status: 302 });
      }
    }
  } catch {
    // Fall through to GitHub releases page.
  }

  return NextResponse.redirect(FALLBACK_URL, { status: 302 });
}
