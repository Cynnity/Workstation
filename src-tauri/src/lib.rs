use std::fs;
use std::path::PathBuf;

fn safe_join(base_dir: &str, rel_path: &str) -> Result<PathBuf, String> {
    if rel_path.contains("..") {
        return Err("Relative path traversal is not allowed".to_string());
    }
    let trimmed = rel_path.trim_start_matches('/').trim_start_matches('\\');
    Ok(PathBuf::from(base_dir).join(trimmed))
}

#[tauri::command]
fn read_workstation_file(base_dir: String, rel_path: String) -> Result<Option<String>, String> {
    let target = safe_join(&base_dir, &rel_path)?;
    if !target.exists() {
        return Ok(None);
    }
    fs::read_to_string(&target)
        .map(Some)
        .map_err(|e| format!("Failed reading {}: {}", rel_path, e))
}

#[tauri::command]
fn write_workstation_file(
    base_dir: String,
    rel_path: String,
    contents: String,
) -> Result<(), String> {
    let target = safe_join(&base_dir, &rel_path)?;
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating directory for {}: {}", rel_path, e))?;
    }
    fs::write(&target, contents)
        .map_err(|e| format!("Failed writing {}: {}", rel_path, e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            read_workstation_file,
            write_workstation_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
