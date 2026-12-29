use std::path::Path;
use tauri::ipc::{InvokeBody, Request, Response};

/// Request header carrying the percent-encoded destination path of a raw write.
const WRITE_PATH_HEADER: &str = "x-chart-scribe-path";

/// Read a user-selected image file and hand the raw bytes to the frontend.
#[tauri::command]
fn read_file_bytes(path: String) -> Result<Response, String> {
    let bytes = std::fs::read(&path).map_err(|err| format!("读取文件失败: {err}"))?;
    Ok(Response::new(bytes))
}

fn hex_value(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

/// Decode the ASCII header produced by JavaScript `encodeURIComponent`.
fn percent_decode(input: &str) -> Result<String, String> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' {
            if index + 2 >= bytes.len() {
                return Err("目标文件路径编码无效".to_string());
            }
            let high = hex_value(bytes[index + 1]).ok_or_else(|| "目标文件路径编码无效".to_string())?;
            let low = hex_value(bytes[index + 2]).ok_or_else(|| "目标文件路径编码无效".to_string())?;
            out.push(high * 16 + low);
            index += 3;
        } else {
            out.push(bytes[index]);
            index += 1;
        }
    }
    String::from_utf8(out).map_err(|_| "目标文件路径编码无效".to_string())
}

/// Write to a sibling temp file first so a failed write never truncates the
/// original (important when overwriting the opened chart screenshot).
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let file_name = path
        .file_name()
        .ok_or_else(|| "目标文件路径无效".to_string())?
        .to_string_lossy()
        .into_owned();
    let parent = match path.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent,
        _ => Path::new("."),
    };
    let temp = parent.join(format!(".{file_name}.{}.tmp", std::process::id()));

    std::fs::write(&temp, bytes).map_err(|err| {
        let _ = std::fs::remove_file(&temp);
        format!("写入文件失败: {err}")
    })?;
    // Keep the original file's permissions on the replacement.
    if let Ok(metadata) = std::fs::metadata(path) {
        let _ = std::fs::set_permissions(&temp, metadata.permissions());
    }
    std::fs::rename(&temp, path).map_err(|err| {
        let _ = std::fs::remove_file(&temp);
        format!("写入文件失败: {err}")
    })
}

/// Write raw PNG bytes posted as the IPC request body. The destination path
/// travels in a header so large images never have to be base64-encoded inside
/// a JSON argument (which failed in the macOS WKWebView).
#[tauri::command]
fn write_file_bytes(request: Request<'_>) -> Result<(), String> {
    let encoded_path = request
        .headers()
        .get(WRITE_PATH_HEADER)
        .and_then(|value| value.to_str().ok())
        .ok_or_else(|| "缺少目标文件路径".to_string())?;
    let path = percent_decode(encoded_path)?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("写入数据无效：需要原始二进制数据".to_string());
    };
    if bytes.is_empty() {
        return Err("写入数据为空".to_string());
    }
    write_atomic(Path::new(&path), bytes)
}

/// Grab the current clipboard bitmap and re-encode it as PNG.
/// Returns an empty byte buffer when the clipboard has no image.
#[tauri::command]
fn read_clipboard_image() -> Result<Response, String> {
    let mut clipboard = arboard::Clipboard::new().map_err(|err| format!("打开剪贴板失败: {err}"))?;
    let image = match clipboard.get_image() {
        Ok(image) => image,
        Err(_) => return Ok(Response::new(Vec::<u8>::new())),
    };
    let width = u32::try_from(image.width).map_err(|_| "剪贴板图片宽度无效".to_string())?;
    let height = u32::try_from(image.height).map_err(|_| "剪贴板图片高度无效".to_string())?;
    let rgba = image::RgbaImage::from_raw(width, height, image.bytes.into_owned())
        .ok_or_else(|| "剪贴板图片数据不完整".to_string())?;
    let mut png = std::io::Cursor::new(Vec::new());
    rgba.write_to(&mut png, image::ImageFormat::Png)
        .map_err(|err| format!("编码剪贴板图片失败: {err}"))?;
    Ok(Response::new(png.into_inner()))
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_file_bytes,
            write_file_bytes,
            read_clipboard_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running chart-scribe");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn percent_decode_roundtrips_unicode_paths() {
        let path = "/Users/测试/图表 notes/行情 图.png";
        let encoded = path
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || "-_.!~*'()".contains(c) {
                    c.to_string()
                } else {
                    let mut buf = [0u8; 4];
                    c.encode_utf8(&mut buf)
                        .as_bytes()
                        .iter()
                        .map(|byte| format!("%{byte:02X}"))
                        .collect()
                }
            })
            .collect::<String>();
        assert_eq!(percent_decode(&encoded).unwrap(), path);
    }

    #[test]
    fn percent_decode_rejects_invalid_sequences() {
        assert!(percent_decode("bad%2").is_err());
        assert!(percent_decode("bad%ZZ").is_err());
        assert!(percent_decode("%FF").is_err());
    }

    #[test]
    fn write_atomic_overwrites_and_cleans_up() {
        let dir = std::env::temp_dir().join(format!("chart-scribe-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("chart 图.png");
        std::fs::write(&file, b"old-bytes").unwrap();
        write_atomic(&file, b"new-png-bytes").unwrap();
        assert_eq!(std::fs::read(&file).unwrap(), b"new-png-bytes");
        let leftovers: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftovers.is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
