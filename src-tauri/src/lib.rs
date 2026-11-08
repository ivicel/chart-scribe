use base64::{engine::general_purpose::STANDARD, Engine as _};
use tauri::ipc::Response;

/// Read a user-selected image file and hand the raw bytes to the frontend.
#[tauri::command]
fn read_file_bytes(path: String) -> Result<Response, String> {
    let bytes = std::fs::read(&path).map_err(|err| format!("读取文件失败: {err}"))?;
    Ok(Response::new(bytes))
}

/// Write an exported PNG. The frontend passes base64 because command arguments are JSON.
#[tauri::command]
fn write_file_b64(path: String, data_b64: String) -> Result<(), String> {
    let bytes = STANDARD
        .decode(data_b64.as_bytes())
        .map_err(|err| format!("PNG 数据无效: {err}"))?;
    std::fs::write(&path, bytes).map_err(|err| format!("写入文件失败: {err}"))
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
            write_file_b64,
            read_clipboard_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running chart-scribe");
}
