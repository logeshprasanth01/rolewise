//! Rolewise desktop app: the live Rolewise web app in its own native window.
//!
//! It opens straight on sign-in (signed-in users land on their dashboard), so every
//! website update reaches the desktop app instantly with nothing to reinstall.
//! Links that leave Rolewise (job applications, company sites) open in the default browser.

use tauri::{Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

const START_URL: &str = "https://rolewise-dash.vercel.app/auth?app=desktop";

/// Hosts that stay inside the app window: Rolewise itself and its sign-in providers.
fn stays_in_app(url: &Url) -> bool {
    let host = url.host_str().unwrap_or_default();
    host == "rolewise-dash.vercel.app"
        || host.ends_with(".supabase.co")
        || host == "accounts.google.com"
        || host.ends_with(".linkedin.com")
        || host == "linkedin.com"
}

/// Turns "open in new tab" links and window.open() into normal navigations, so
/// the navigation check below can send external ones to the default browser.
const NEW_WINDOW_SHIM: &str = r#"
(function () {
  window.open = function (url) {
    if (url) { window.location.href = new URL(url, window.location.href).href; }
    return null;
  };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.href;
    if (!href || href.indexOf('http') !== 0) return;
    var external = new URL(href).host !== window.location.host;
    if (a.target === '_blank' || external) {
      e.preventDefault();
      window.location.href = href;
    }
  }, true);
})();
"#;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let start: Url = START_URL.parse().expect("valid start URL");
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(start))
                .title("Rolewise")
                .inner_size(1280.0, 820.0)
                .min_inner_size(960.0, 640.0)
                .center()
                .initialization_script(NEW_WINDOW_SHIM)
                .on_navigation(move |url| {
                    if url.scheme() != "http" && url.scheme() != "https" {
                        return true; // about:blank, data: and similar internal pages
                    }
                    if stays_in_app(url) {
                        return true;
                    }
                    let _ = handle.opener().open_url(url.as_str(), None::<&str>);
                    false
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Rolewise");
}
