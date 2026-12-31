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

/// Returned when a file no longer has the contents the caller last saw.
/// Must match `CHANGED` in src/lib/sync/folderRemote.ts
const CHANGED: &str = "changed-elsewhere";

#[derive(serde::Serialize, Debug, PartialEq)]
struct FileEntry {
    path: String,
    rev: String,
}

/// Identifies file contents (64-bit FNV-1a plus length). It only has to notice
/// edits, not resist tampering, and must stay the same between app versions.
fn revision(contents: &[u8]) -> String {
    let hash = contents.iter().fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| {
        (hash ^ u64::from(*byte)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{hash:016x}-{}", contents.len())
}

fn current_revision(target: &Path) -> std::io::Result<Option<String>> {
    match fs::read(target) {
        Ok(contents) => Ok(Some(revision(&contents))),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

fn list_files(base_dir: &str, folders: &[&str]) -> Result<Vec<FileEntry>, String> {
    let mut entries = Vec::new();
    for folder in folders {
        let dir = safe_join(base_dir, folder)?;
        let files = match fs::read_dir(&dir) {
            Ok(files) => files,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
            Err(e) => return Err(format!("Failed reading {folder}: {e}")),
        };
        for file in files {
            let file = file.map_err(|e| format!("Failed reading {folder}: {e}"))?;
            let Ok(name) = file.file_name().into_string() else {
                continue;
            };
            if !file.path().is_file() || name.ends_with(".tmp") {
                continue;
            }
            // A file removed since the listing began is simply not listed
            if let Some(rev) = current_revision(&file.path())
                .map_err(|e| format!("Failed reading {folder}/{name}: {e}"))?
            {
                entries.push(FileEntry {
                    path: format!("{folder}/{name}"),
                    rev,
                });
            }
        }
    }
    Ok(entries)
}

fn write_checked(
    target: &Path,
    contents: &str,
    expected_rev: Option<&str>,
) -> Result<String, String> {
    let current = current_revision(target).map_err(|e| e.to_string())?;
    if current.as_deref() != expected_rev {
        return Err(CHANGED.to_string());
    }
    write_atomic(target, contents).map_err(|e| e.to_string())?;
    Ok(revision(contents.as_bytes()))
}

fn delete_checked(target: &Path, expected_rev: &str) -> Result<(), String> {
    match current_revision(target).map_err(|e| e.to_string())? {
        None => Ok(()),
        Some(rev) if rev == expected_rev => fs::remove_file(target).map_err(|e| e.to_string()),
        Some(_) => Err(CHANGED.to_string()),
    }
}

#[tauri::command]
fn list_workstation_files(base_dir: String) -> Result<Vec<FileEntry>, String> {
    list_files(&base_dir, &["data", "pages"])
}

/// Kept apart from the synced files, so a sync never sees them
#[tauri::command]
fn list_workstation_backups(base_dir: String) -> Result<Vec<FileEntry>, String> {
    list_files(&base_dir, &["backups"])
}

/// Writes only if the file still has `expected_rev` (`None`: it must not exist).
#[tauri::command]
fn write_workstation_file(
    base_dir: String,
    rel_path: String,
    contents: String,
    expected_rev: Option<String>,
) -> Result<String, String> {
    let target = safe_join(&base_dir, &rel_path)?;
    write_checked(&target, &contents, expected_rev.as_deref())
}

#[tauri::command]
fn delete_workstation_file(
    base_dir: String,
    rel_path: String,
    expected_rev: String,
) -> Result<(), String> {
    let target = safe_join(&base_dir, &rel_path)?;
    delete_checked(&target, &expected_rev)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            list_workstation_files,
            list_workstation_backups,
            read_workstation_file,
            write_workstation_file,
            delete_workstation_file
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

    #[test]
    fn checked_writes_refuse_to_overwrite_newer_contents() {
        let dir = base().join("checked");
        let target = dir.join("pages").join("a.md");
        let first = write_checked(&target, "one", None).unwrap();
        assert_eq!(write_checked(&target, "x", None).unwrap_err(), CHANGED);

        let second = write_checked(&target, "two", Some(&first)).unwrap();
        assert_eq!(write_checked(&target, "x", Some(&first)).unwrap_err(), CHANGED);
        assert_eq!(delete_checked(&target, &first).unwrap_err(), CHANGED);
        assert_eq!(fs::read_to_string(&target).unwrap(), "two");

        let listed = list_files(dir.to_str().unwrap(), &["data", "pages"]).unwrap();
        assert_eq!(
            listed,
            vec![FileEntry {
                path: "pages/a.md".to_string(),
                rev: second.clone()
            }]
        );
        delete_checked(&target, &second).unwrap();
        assert!(!target.exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn backups_are_listed_apart_from_the_synced_files() {
        let dir = base().join("backups-apart");
        let base = dir.to_str().unwrap();
        let backup = safe_join(base, "backups/workstation-2030-W06.json").unwrap();
        let rev = write_checked(&backup, "{}", None).unwrap();
        write_checked(&safe_join(base, "data/a.json").unwrap(), "{}", None).unwrap();

        let paths = |entries: Vec<FileEntry>| -> Vec<String> {
            entries.into_iter().map(|e| e.path).collect()
        };
        let synced = list_workstation_files(base.to_string()).unwrap();
        assert_eq!(paths(synced), vec!["data/a.json"]);
        let backups = list_workstation_backups(base.to_string()).unwrap();
        assert_eq!(paths(backups), vec!["backups/workstation-2030-W06.json"]);

        assert!(safe_join(base, "backups/../../x.json").is_err());
        delete_checked(&backup, &rev).unwrap();
        assert!(!backup.exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn lists_nothing_in_an_empty_folder_and_rejects_relative_ones() {
        let dir = base().join("empty");
        assert_eq!(list_files(dir.to_str().unwrap(), &["data"]).unwrap(), vec![]);
        assert!(list_files("relative", &["data"]).is_err());
    }
}
