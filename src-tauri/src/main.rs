//! Boss Fight Companion for Windows: a window around the web app (`packages/app`), plus small
//! commands for card files in a `cards` folder and art and sound in an `asset-packs` folder,
//! both next to the exe.
//!
//! Portable by design: everything the app writes stays next to the exe when that folder is
//! writable (a USB stick), so nothing needs installing and no admin rights are needed.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::{Path, PathBuf};
use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{Manager, Runtime, Webview, WebviewUrl, WebviewWindowBuilder};

/// The folder of the running exe.
fn exe_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()?
        .parent()
        .map(Path::to_path_buf)
}

/// `BossFight-data` next to the exe if that folder is writable. Otherwise `None`, and WebView2
/// uses its normal per-user folder. Holds the browser storage: taught cards, chosen camera.
fn portable_data_dir() -> Option<PathBuf> {
    let dir = exe_dir()?.join("BossFight-data");
    fs::create_dir_all(&dir).ok()?;
    let probe = dir.join(".write-test");
    fs::write(&probe, b"ok").ok()?;
    let _ = fs::remove_file(probe);
    Some(dir)
}

fn cards_dir() -> Result<PathBuf, String> {
    exe_dir()
        .map(|dir| dir.join("cards"))
        .ok_or_else(|| "Can't find the app's folder.".to_owned())
}

#[derive(serde::Serialize)]
struct CardFile {
    name: String,
    /// File contents, or `None` if the file couldn't be read.
    text: Option<String>,
}

/// The `.json` files in `cards/` next to the exe: card sets and name hints. A missing folder is
/// fine and gives an empty list.
#[tauri::command]
fn read_card_files() -> Result<Vec<CardFile>, String> {
    let Ok(entries) = fs::read_dir(cards_dir()?) else {
        return Ok(Vec::new());
    };
    let mut files: Vec<CardFile> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        })
        .map(|path| CardFile {
            name: path
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            text: fs::read_to_string(&path).ok(),
        })
        .collect();
    files.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(files)
}

/// Save taught cards as `cards/taught.cards.json` next to the exe. Returns the full path.
#[tauri::command]
fn save_taught_cards(text: String) -> Result<String, String> {
    let dir = cards_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("Can't create {}: {e}", dir.display()))?;
    let path = dir.join("taught.cards.json");
    fs::write(&path, text).map_err(|e| format!("Can't write {}: {e}", path.display()))?;
    Ok(path.display().to_string())
}

/// `asset-packs` next to the exe: one folder per pack, each with a `manifest.json`.
fn packs_dir() -> Option<PathBuf> {
    exe_dir().map(|dir| dir.join("asset-packs"))
}

#[derive(serde::Serialize)]
struct PackFolder {
    /// Full path of the pack folder.
    folder: String,
    name: String,
    /// `manifest.json`, or `None` if it is missing or unreadable.
    manifest: Option<String>,
    /// Every file in the pack, relative, with `/` between folders.
    files: Vec<String>,
}

/// The packs in `asset-packs/`. A missing folder is fine and gives an empty list. The web app
/// loads the files itself through the asset protocol, which may read this folder only.
#[tauri::command]
fn read_asset_packs() -> Vec<PackFolder> {
    let Some(Ok(entries)) = packs_dir().map(fs::read_dir) else {
        return Vec::new();
    };
    let mut packs: Vec<PackFolder> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_dir())
        .map(|dir| {
            let mut files = Vec::new();
            list_files(&dir, "", &mut files);
            PackFolder {
                folder: dir.display().to_string(),
                name: dir
                    .file_name()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned(),
                manifest: fs::read_to_string(dir.join("manifest.json")).ok(),
                files,
            }
        })
        .collect();
    packs.sort_by(|a, b| a.name.cmp(&b.name));
    packs
}

/// Collect the files under `dir` as relative paths (`bosses/golem/idle.png`).
fn list_files(dir: &Path, prefix: &str, out: &mut Vec<String>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let relative = if prefix.is_empty() {
            name
        } else {
            format!("{prefix}/{name}")
        };
        let path = entry.path();
        if path.is_dir() {
            list_files(&path, &relative, out);
        } else {
            out.push(relative);
        }
    }
}

/// The camera is the whole point of the app, so it is granted without a prompt, but only to the
/// app's own pages (`tauri.localhost` in the exe, `localhost` in development). Anything else gets
/// WebView2's normal behaviour.
fn allow_camera_for_app<R: Runtime>(
    webview: Webview<R>,
    kind: PermissionKind,
) -> PermissionResponse {
    let own_page = webview
        .url()
        .is_ok_and(|url| matches!(url.host_str(), Some("tauri.localhost" | "localhost")));
    match kind {
        PermissionKind::Camera if own_page => PermissionResponse::Allow,
        _ => PermissionResponse::Default,
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            read_card_files,
            save_taught_cards,
            read_asset_packs
        ])
        .setup(|app| {
            // The page may load pictures and sounds from asset-packs next to the exe, nothing else.
            if let Some(dir) = packs_dir().filter(|dir| dir.is_dir()) {
                app.asset_protocol_scope().allow_directory(dir, true)?;
            }
            let mut builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Boss Fight Companion")
                .inner_size(1440.0, 900.0)
                .min_inner_size(1024.0, 640.0)
                .maximized(true)
                .on_permission_request(allow_camera_for_app);
            if let Some(dir) = portable_data_dir() {
                builder = builder.data_directory(dir);
            }
            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Boss Fight Companion failed to start");
}
