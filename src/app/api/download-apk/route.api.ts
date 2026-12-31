import { NextResponse } from "next/server";

const FALLBACK_URL = "https://github.com/TwoBitBro/sakaluosstudent/releases/latest";
const GITHUB_LATEST_API = "https://api.github.com/repos/TwoBitBro/sakaluosstudent/releases/latest";

export async function GET() {
  try {
    const res = await fetch(GITHUB_LATEST_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "StudentOS-Web",
      },
      next: { revalidate: 60 },
    });

    if (res.ok) {
      const data = (await res.json()) as {
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const apk = data.assets?.find(
        (asset) =>
          typeof asset.name === "string" &&
          asset.name.toLowerCase().endsWith(".apk") &&
          typeof asset.browser_download_url === "string"
      );
      if (apk?.browser_download_url) {
        return NextResponse.redirect(apk.browser_download_url, { status: 302 });
      }
    }
  } catch {
    // Fall through to the GitHub releases/latest page.
  }

  return NextResponse.redirect(FALLBACK_URL, { status: 302 });
}
