export const CURRENT_APP_VERSION = "2.0.10";
export const CURRENT_APP_VERSION_CODE = 29;

export type AppReleaseInfo = {
  version_code: number;
  version_name: string;
  notes: string;
  download_url: string;
  sha256?: string | null;
};

const DISMISS_KEY_PREFIX = "student-os-update-dismissed-";

export function isUpdateDismissed(versionCode: number): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(`${DISMISS_KEY_PREFIX}${versionCode}`) === "true";
  } catch {
    return false;
  }
}

export function dismissUpdate(versionCode: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${DISMISS_KEY_PREFIX}${versionCode}`, "true");
  } catch {
    // Ignore storage errors.
  }
}
