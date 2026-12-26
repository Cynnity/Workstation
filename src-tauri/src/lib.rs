use std::fs;
use std::path::{Component, Path, PathBuf};

/// Joins `rel_path` onto `base_dir`, rejecting anything that could escape it
/// (`..`, drive letters, UNC prefixes) rather than only literal `..` text.
fn safe_join(base_dir: &str, rel_path: &str) -> Result<PathBuf, String> {
    let base = Path::new(base_dir);
    if !base.is_absolute() {
        return Err("Workstation folder must be an absolute path".to_string());
    }

    let trimmed = rel_path.trim_start_matches(['/', '\\']);
    let mut target = base.to_path_buf();
    let mut has_name = false;
    for component in Path::new(trimmed).components() {
        match component {
            Component::Normal(part) => {
                // `:` would address an NTFS alternate data stream
                if part.to_string_lossy().contains(':') {
                    return Err("Invalid character in relative path".to_string());
                }
                target.push(part);
                has_name = true;
            }
            Component::CurDir => {}
            _ => return Err("Relative path traversal is not allowed".to_string()),
        }
    }
    if !has_name {
        return Err("Relative path is empty".to_string());
    }
    Ok(target)
}

/// Writes through a sibling temp file so Dropbox (or a crash) never sees a half-written file.
fn write_atomic(target: &Path, contents: &str) -> std::io::Result<()> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    let mut tmp_name = target.file_name().unwrap_or_default().to_os_string();
    tmp_name.push(".tmp");
    let tmp = target.with_file_name(tmp_name);
    fs::write(&tmp, contents)?;
    fs::rename(&tmp, target).inspect_err(|_| {
        let _ = fs::remove_file(&tmp);
    })
}

#[tauri::command]
fn read_workstation_file(base_dir: String, rel_path: String) -> Result<Option<String>, String> {
    let target = safe_join(&base_dir, &rel_path)?;
    match fs::read_to_string(&target) {
        Ok(contents) => Ok(Some(contents)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("Failed reading {rel_path}: {e}")),
    }
}

#[tauri::command]
fn write_workstation_file(
    base_dir: String,
    rel_path: String,
    contents: String,
) -> Result<(), String> {
    let target = safe_join(&base_dir, &rel_path)?;
    write_atomic(&target, &contents).map_err(|e| format!("Failed writing {rel_path}: {e}"))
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

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> PathBuf {
        std::env::temp_dir().join(format!("workstation-test-{}", std::process::id()))
    }

    #[test]
    fn joins_normal_paths() {
        let base = base();
        let joined = safe_join(base.to_str().unwrap(), "data/budget.json").unwrap();
        assert_eq!(joined, base.join("data").join("budget.json"));
        // Two dots inside a name are not traversal
        assert!(safe_join(base.to_str().unwrap(), "pages/a..b.md").is_ok());
    }

    #[test]
    fn rejects_escapes() {
        let base = base();
        let base = base.to_str().unwrap();
        assert!(safe_join(base, "../secret.txt").is_err());
        assert!(safe_join(base, "data/../../secret.txt").is_err());
        assert!(safe_join(base, "").is_err());
        assert!(safe_join("relative/base", "data/x.json").is_err());
        #[cfg(windows)]
        {
            assert!(safe_join(base, "C:\\Windows\\x.txt").is_err());
            assert!(safe_join(base, "C:x.txt").is_err());
            assert!(safe_join(base, "data/x.json:stream").is_err());
        }
    }

    #[test]
    fn write_replaces_existing_file() {
        let dir = base().join("write");
        let target = dir.join("data").join("a.json");
        write_atomic(&target, "one").unwrap();
        write_atomic(&target, "two").unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "two");
        assert!(!target.with_file_name("a.json.tmp").exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
