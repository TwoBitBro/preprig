/// Remove stale WebView2 Service Worker & HTTP caches before Tauri opens the window.
/// Preserves IndexedDB, Local Storage, and user session data completely intact.
fn clear_stale_webview_caches() {
    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            let webview_default = std::path::PathBuf::from(local_app_data)
                .join("app.vercel.sakaluosstudent.desktop")
                .join("EBWebView")
                .join("Default");

            for stale_dir in ["Service Worker", "Cache", "Code Cache", "Shared Dictionary"] {
                let target = webview_default.join(stale_dir);
                if target.exists() {
                    let _ = std::fs::remove_dir_all(&target);
                }
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    clear_stale_webview_caches();
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Student OS Desktop");
}
