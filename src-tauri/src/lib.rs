mod input_monitor;

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::image::Image;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
#[cfg(not(target_os = "macos"))]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
#[cfg(not(target_os = "windows"))]
use tauri::LogicalSize;
#[cfg(target_os = "windows")]
use tauri::PhysicalSize;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[cfg(target_os = "windows")]
#[link(name = "user32")]
extern "system" {
    fn GetAsyncKeyState(vkey: i32) -> i16;
}

#[cfg(target_os = "windows")]
fn is_left_mouse_down() -> bool {
    const VK_LBUTTON: i32 = 0x01;
    unsafe { (GetAsyncKeyState(VK_LBUTTON) as u16 & 0x8000) != 0 }
}
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

#[derive(Clone, Copy)]
struct SizePreset {
    key: &'static str,
    width: u32,
    height: u32,
}

const SIZE_PRESETS: [SizePreset; 3] = [
    SizePreset { key: "small", width: 170, height: 186 },
    SizePreset { key: "medium", width: 220, height: 240 },
    SizePreset { key: "large", width: 280, height: 306 },
];

const DESK_SIZE_PRESETS: [SizePreset; 3] = [
    SizePreset { key: "small", width: 224, height: 192 },
    SizePreset { key: "medium", width: 280, height: 240 },
    SizePreset { key: "large", width: 344, height: 296 },
];

const PANEL_LOGICAL_W: u32 = 236;
const PANEL_LOGICAL_H: u32 = 316;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
struct PetConfig {
    x: Option<i32>,
    y: Option<i32>,
    size_key: String,
    always_on_top: bool,
    click_through_locked: bool,
    roam_enabled: bool,
    sound_enabled: bool,
    key_sound_enabled: bool,
    opacity_level: String, // "100" | "80" | "60"
    power_save: bool,
    water_reminder: bool,
    offwork_time: Option<String>, // e.g. Some("18:00")
    desk_mode: bool,
    desk_char: String, // "chiikawa" | "hachiware" | "usagi"
    lang: String,      // "zh-CN" | "zh-TW"
    christmas_mode: bool,
    xmas_roam_theme: String, // "globe" | "snowy"
    xmas_desk_theme: String, // "garland" (flagship Christmas Desk set)
    xmas_ambient_overlay: bool,
}

impl Default for PetConfig {
    fn default() -> Self {
        Self {
            x: None,
            y: None,
            size_key: "medium".to_string(),
            always_on_top: true,
            click_through_locked: false,
            roam_enabled: true,
            sound_enabled: false, // Muted by default!
            key_sound_enabled: false, // Mechanical key sound OFF by default!
            opacity_level: "100".to_string(),
            power_save: false,
            water_reminder: false, // Off by default (unobtrusive!)
            offwork_time: None,
            desk_mode: false,
            desk_char: "chiikawa".to_string(),
            lang: String::new(),
            christmas_mode: false,
            xmas_roam_theme: "snowy".to_string(),
            xmas_desk_theme: "garland".to_string(),
            xmas_ambient_overlay: false,
        }
    }
}

#[derive(Clone, Serialize)]
struct CommandPayload {
    cmd: String,
    payload: serde_json::Value,
}

fn deserialize_double_option<'de, T, D>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    T: Deserialize<'de>,
    D: serde::Deserializer<'de>,
{
    Deserialize::deserialize(deserializer).map(Some)
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct StatePatch {
    roam_enabled: Option<bool>,
    sound_enabled: Option<bool>,
    key_sound_enabled: Option<bool>,
    opacity_level: Option<String>,
    power_save: Option<bool>,
    focus_active: Option<bool>,
    water_reminder: Option<bool>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    offwork_time: Option<Option<String>>,
    desk_mode: Option<bool>,
    desk_char: Option<String>,
    lang: Option<String>,
    christmas_mode: Option<bool>,
    xmas_roam_theme: Option<String>,
    xmas_desk_theme: Option<String>,
    xmas_ambient_overlay: Option<bool>,
}

struct SharedMotion {
    overlay_open: AtomicBool,
    focus_active: AtomicBool,
    click_through_locked: AtomicBool,
    boss_hidden: AtomicBool,
    walk_active: AtomicBool,
    walk_dir: AtomicI32, // -1 left, +1 right
    power_save: AtomicBool,
    christmas_mode: AtomicBool,
    desk_active: Arc<AtomicBool>,
    is_lifted: AtomicBool,
    lift_moved: AtomicBool,
    last_move_ms: AtomicU64,
    lift_start_ms: AtomicU64,
    #[cfg(target_os = "windows")]
    drag_offset_x: AtomicI32,
    #[cfg(target_os = "windows")]
    drag_offset_y: AtomicI32,
}

struct PendingPanelShow {
    card: String,
    side: String,
    data: serde_json::Value,
    px: i32,
    py: i32,
    always_on_top: bool,
}

struct AppState {
    config: Mutex<PetConfig>,
    motion: Arc<SharedMotion>,
    panel_pending: Mutex<Option<PendingPanelShow>>,
    panel_creating: AtomicBool,
    panel_destroy_gen: Arc<AtomicU64>,
    desk_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    roam_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    sound_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    key_sound_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    power_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    water_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    offwork_item: Mutex<Option<MenuItem<tauri::Wry>>>,
    size_small_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    size_medium_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    size_large_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    pin_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    lock_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    autostart_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn find_effective_preset(key: &str, desk_mode: bool) -> SizePreset {
    let table = if desk_mode { &DESK_SIZE_PRESETS } else { &SIZE_PRESETS };
    table
        .iter()
        .copied()
        .find(|p| p.key == key)
        .unwrap_or(table[1])
}

fn config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("chiikawa-pet-config.json"))
}

fn load_config(app: &AppHandle) -> PetConfig {
    let Some(path) = config_path(app) else {
        return PetConfig::default();
    };
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_config(app: &AppHandle, cfg: &PetConfig) {
    let Some(path) = config_path(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(cfg) {
        let _ = fs::write(path, json);
    }
}

fn emit_cmd(app: &AppHandle, cmd: &str, payload: serde_json::Value) {
    let _ = app.emit_to(
        "main",
        "pet-command",
        CommandPayload {
            cmd: cmd.to_string(),
            payload,
        },
    );
}

/// Computes exact Y coordinate sitting cleanly atop the OS Dock / Taskbar using real `work_area()`.
fn bottom_work_area_y(mon: &tauri::Monitor, win_phys_h: i32) -> i32 {
    let wa = mon.work_area();
    wa.position.y + wa.size.height as i32 - win_phys_h
}

fn default_bottom_right(app: &AppHandle, logical_w: i32, logical_h: i32) -> (i32, i32) {
    if let Ok(Some(monitor)) = app.primary_monitor() {
        let wa = monitor.work_area();
        let scale = monitor.scale_factor();
        let pw = (logical_w as f64 * scale).round() as i32;
        let ph = (logical_h as f64 * scale).round() as i32;
        let margin_x = (36.0 * scale).round() as i32;
        return (
            wa.position.x + wa.size.width as i32 - pw - margin_x,
            bottom_work_area_y(&monitor, ph),
        );
    }
    (160, 160)
}

fn is_on_any_monitor(app: &AppHandle, x: i32, y: i32, w: i32, h: i32) -> bool {
    let cx = x + w / 2;
    let cy = y + h / 2;
    if let Ok(monitors) = app.available_monitors() {
        for m in monitors {
            let p = m.position();
            let s = m.size();
            if cx >= p.x && cx <= p.x + s.width as i32 && cy >= p.y && cy <= p.y + s.height as i32 {
                return true;
            }
        }
    }
    false
}

fn hide_card_panel_window(app: &AppHandle) {
    let state = app.state::<AppState>();
    if let Ok(mut pending) = state.panel_pending.lock() {
        *pending = None;
    }
    if let Some(panel) = app.get_webview_window("panel") {
        let _ = panel.hide();
        // Auto-destroy hidden panel WebView after 15s idle so long desktop sessions run with only 1 WebView!
        // Dispatched onto the main UI thread so Windows WebView2 COM teardown is 100% thread-safe.
        let gen = state.panel_destroy_gen.fetch_add(1, Ordering::Relaxed) + 1;
        let gen_ref = state.panel_destroy_gen.clone();
        let app_clone = app.clone();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(15));
            if gen_ref.load(Ordering::Relaxed) == gen {
                let app_main = app_clone.clone();
                let gen_main = gen_ref.clone();
                let _ = app_clone.run_on_main_thread(move || {
                    if gen_main.load(Ordering::Relaxed) == gen {
                        if let Some(p) = app_main.get_webview_window("panel") {
                            let _ = p.destroy();
                        }
                    }
                });
            }
        });
    }
    let _ = app.emit_to("main", "panel-closed", serde_json::json!(null));
}

fn apply_window_dimensions(app: &AppHandle, size_key: &str, desk_mode: bool, emit_size: bool) {
    hide_card_panel_window(app);
    let preset = find_effective_preset(size_key, desk_mode);
    if let Some(win) = app.get_webview_window("main") {
        let old_pos = win.outer_position().ok();
        let old_size = win.outer_size().ok();
        let scale = win.scale_factor().unwrap_or(1.0);
        let new_pw = (preset.width as f64 * scale).round() as i32;
        let new_ph = (preset.height as f64 * scale).round() as i32;

        let (fx, fy) = if let (Some(pos), Some(sz)) = (old_pos, old_size) {
            if pos.x > -10000 && pos.y > -10000 {
                let nx = pos.x + (sz.width as i32 - new_pw) / 2;
                let ny = pos.y + (sz.height as i32 - new_ph);
                if is_on_any_monitor(app, nx, ny, new_pw, new_ph) {
                    (nx, ny)
                } else {
                    default_bottom_right(app, preset.width as i32, preset.height as i32)
                }
            } else {
                default_bottom_right(app, preset.width as i32, preset.height as i32)
            }
        } else {
            default_bottom_right(app, preset.width as i32, preset.height as i32)
        };

        let state = app.state::<AppState>();
        if let Ok(mut cfg) = state.config.lock() {
            cfg.size_key = preset.key.to_string();
            cfg.desk_mode = desk_mode;
            cfg.x = Some(fx);
            cfg.y = Some(fy);
            save_config(app, &cfg);
        };
        sync_size_checkmarks(&state, preset.key);

        let app_main = app.clone();
        #[allow(unused_variables)]
        let logical_w = preset.width as f64;
        #[allow(unused_variables)]
        let logical_h = preset.height as f64;
        let preset_key = preset.key;
        let _ = app.run_on_main_thread(move || {
            if let Some(w) = app_main.get_webview_window("main") {
                #[cfg(target_os = "windows")]
                {
                    let _ = w.set_resizable(true);
                    let _ = w.set_size(PhysicalSize::new(
                        new_pw.max(100) as u32,
                        new_ph.max(100) as u32,
                    ));
                    let _ = w.set_position(PhysicalPosition::new(fx, fy));
                    let _ = w.set_resizable(false);
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let _ = w.set_size(LogicalSize::new(logical_w, logical_h));
                    let _ = w.set_position(PhysicalPosition::new(fx, fy));
                }
            }
            if emit_size {
                emit_cmd(&app_main, "size-changed", serde_json::json!(preset_key));
            }
        });
    }
}

fn apply_size_preset(app: &AppHandle, preset: SizePreset) {
    let desk_mode = app
        .state::<AppState>()
        .config
        .lock()
        .ok()
        .map(|c| c.desk_mode)
        .unwrap_or(false);
    apply_window_dimensions(app, preset.key, desk_mode, true);
}

fn sync_size_checkmarks(state: &AppState, active_key: &str) {
    if let Ok(g) = state.size_small_item.lock() {
        if let Some(item) = g.as_ref() {
            let _ = item.set_checked(active_key == "small");
        }
    };
    if let Ok(g) = state.size_medium_item.lock() {
        if let Some(item) = g.as_ref() {
            let _ = item.set_checked(active_key == "medium");
        }
    };
    if let Ok(g) = state.size_large_item.lock() {
        if let Some(item) = g.as_ref() {
            let _ = item.set_checked(active_key == "large");
        }
    };
}

/// Magnetic snap directly onto the OS `work_area()` bottom edge (flush above Dock / Taskbar)!
fn maybe_magnetic_snap_bottom(app: &AppHandle) -> bool {
    let Some(win) = app.get_webview_window("main") else {
        return false;
    };
    let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) else {
        return false;
    };
    let monitor = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.primary_monitor().ok().flatten());
    let Some(mon) = monitor else {
        return false;
    };

    let scale = mon.scale_factor();
    let target_y = bottom_work_area_y(&mon, size.height as i32);
    let snap_threshold = (88.0 * scale).round() as i32;
    if (pos.y - target_y).abs() <= snap_threshold {
        let _ = win.set_position(PhysicalPosition::new(pos.x, target_y));
        let st = app.state::<AppState>();
        if let Ok(mut c) = st.config.lock() {
            c.x = Some(pos.x);
            c.y = Some(target_y);
            save_config(app, &c);
        };
        return true;
    }
    false
}

struct MenuChecks {
    desk: Option<CheckMenuItem<tauri::Wry>>,
    roam: Option<CheckMenuItem<tauri::Wry>>,
    sound: Option<CheckMenuItem<tauri::Wry>>,
    key_sound: Option<CheckMenuItem<tauri::Wry>>,
    power: Option<CheckMenuItem<tauri::Wry>>,
    water: Option<CheckMenuItem<tauri::Wry>>,
    offwork: Option<MenuItem<tauri::Wry>>,
    size_small: Option<CheckMenuItem<tauri::Wry>>,
    size_medium: Option<CheckMenuItem<tauri::Wry>>,
    size_large: Option<CheckMenuItem<tauri::Wry>>,
    pin: Option<CheckMenuItem<tauri::Wry>>,
    lock: Option<CheckMenuItem<tauri::Wry>>,
    autostart: Option<CheckMenuItem<tauri::Wry>>,
}

fn tr(lang: &str, text: &str) -> String {
    if lang != "zh-TW" {
        return text.to_string();
    }
    let s = text
        .replace("郎拉面", "郎拉麵")
        .replace("热拉面", "熱拉麵")
        .replace("姜饼人", "薑餅人")
        .replace("倒计时", "倒數計時")
        .replace("设置", "設定")
        .replace("复习", "複習")
        .replace("界面语言", "介面語言")
        .replace("简体中文", "簡體中文");
    s.chars()
        .map(|c| match c {
            '专' => '專', '与' => '與', '为' => '為', '举' => '舉', '乌' => '烏',
            '习' => '習', '从' => '從', '伙' => '夥', '会' => '會', '优' => '優',
            '关' => '關', '决' => '決', '动' => '動', '单' => '單', '压' => '壓',
            '双' => '雙', '发' => '發', '号' => '號', '启' => '啟', '团' => '團',
            '声' => '聲', '复' => '複', '头' => '頭', '宠' => '寵', '导' => '導',
            '帮' => '幫', '开' => '開', '当' => '當', '态' => '態', '悬' => '懸',
            '护' => '護', '换' => '換', '敲' => '敲', '时' => '時', '机' => '機',
            '检' => '檢', '欢' => '歡', '欧' => '歐', '气' => '氣', '热' => '熱',
            '画' => '畫', '盘' => '盤', '签' => '簽', '级' => '級', '经' => '經',
            '给' => '給', '览' => '覽', '触' => '觸', '计' => '計', '讨' => '討',
            '设' => '設', '误' => '誤', '贴' => '貼', '轻' => '輕', '过' => '過',
            '远' => '遠', '选' => '選', '钟' => '鐘', '锁' => '鎖', '键' => '鍵',
            '门' => '門', '闭' => '閉', '防' => '防', '静' => '靜', '顶' => '頂',
            '风' => '風', '饼' => '餅', '鱼' => '魚', '电' => '電', '则' => '則',
            '后' => '後', '里' => '裡', '姜' => '薑', '松' => '鬆',
            '于' => '於', '隐' => '隱', '显' => '顯', '轴' => '軸',
            '圣' => '聖', '诞' => '誕', '围' => '圍', '装' => '裝',
            '袜' => '襪', '铃' => '鈴', '铛' => '鐺', '树' => '樹',
            '礼' => '禮', '灯' => '燈', '飘' => '飄', '庆' => '慶',
            '辑' => '輯', '纯' => '純', '净' => '淨', '点' => '點',
            '节' => '節', '岁' => '歲', '乐' => '樂', '惊' => '驚',
            '边' => '邊', '简' => '簡', '体' => '體', '个' => '個',
            '这' => '這', '无' => '無', '满' => '滿', '归' => '歸',
            _ => c,
        })
        .collect()
}

fn rebuild_tray_menu(app: &AppHandle) {
    let app_main = app.clone();
    let _ = app.run_on_main_thread(move || {
        let cfg = {
            let st = app_main.state::<AppState>();
            st.config.lock().map(|c| c.clone()).unwrap_or_default()
        };
        if let Ok((menu, checks)) = build_pet_menu(&app_main, &cfg, true) {
            {
                let st = app_main.state::<AppState>();
                if let Ok(mut g) = st.desk_item.lock() { *g = checks.desk; };
                if let Ok(mut g) = st.roam_item.lock() { *g = checks.roam; };
                if let Ok(mut g) = st.sound_item.lock() { *g = checks.sound; };
                if let Ok(mut g) = st.key_sound_item.lock() { *g = checks.key_sound; };
                if let Ok(mut g) = st.power_item.lock() { *g = checks.power; };
                if let Ok(mut g) = st.water_item.lock() { *g = checks.water; };
                if let Ok(mut g) = st.offwork_item.lock() { *g = checks.offwork; };
                if let Ok(mut g) = st.size_small_item.lock() { *g = checks.size_small; };
                if let Ok(mut g) = st.size_medium_item.lock() { *g = checks.size_medium; };
                if let Ok(mut g) = st.size_large_item.lock() { *g = checks.size_large; };
                if let Ok(mut g) = st.pin_item.lock() { *g = checks.pin; };
                if let Ok(mut g) = st.lock_item.lock() { *g = checks.lock; };
                if let Ok(mut g) = st.autostart_item.lock() { *g = checks.autostart; };
            }
            if let Some(tray) = app_main.tray_by_id("chiikawa-tray") {
                let _ = tray.set_menu(Some(menu));
                let _ = tray.set_tooltip(Some(tr(&cfg.lang, "吉伊桌宠")));
            }
        }
    });
}

/// Shared native menu builder for System Tray & Right-Click Context Menu.
/// When `cfg.christmas_mode` is ON, builds the ultra-clean Pure Christmas Special Edition menu
/// with zero everyday tool clutter; when OFF, builds the full everyday menu with a 1-click
/// entry into Christmas Special Mode.
fn build_pet_menu(
    app: &AppHandle,
    cfg: &PetConfig,
    for_tray: bool,
) -> tauri::Result<(Menu<tauri::Wry>, MenuChecks)> {
    let lang = cfg.lang.as_str();
    let l = |s: &str| tr(lang, s);
    let version_str = env!("CARGO_PKG_VERSION");

    // Shared Size, Opacity & Boss-Hide items used by both modes
    let size_s = CheckMenuItem::with_id(
        app,
        "size_small",
        l("迷你 (170px)"),
        true,
        cfg.size_key == "small",
        None::<&str>,
    )?;
    let size_m = CheckMenuItem::with_id(
        app,
        "size_medium",
        l("经典 (220px)"),
        true,
        cfg.size_key != "small" && cfg.size_key != "large",
        None::<&str>,
    )?;
    let size_l = CheckMenuItem::with_id(
        app,
        "size_large",
        l("大号 (280px)"),
        true,
        cfg.size_key == "large",
        None::<&str>,
    )?;
    let size_sub = Submenu::with_items(app, l("📐 宠物大小"), true, &[&size_s, &size_m, &size_l])?;

    let op_100 = CheckMenuItem::with_id(
        app,
        "opacity_100",
        l("100% 不透明"),
        true,
        cfg.opacity_level != "80" && cfg.opacity_level != "60",
        None::<&str>,
    )?;
    let op_80 = CheckMenuItem::with_id(
        app,
        "opacity_80",
        l("80% 轻透"),
        true,
        cfg.opacity_level == "80",
        None::<&str>,
    )?;
    let op_60 = CheckMenuItem::with_id(
        app,
        "opacity_60",
        l("60% 柔和半透"),
        true,
        cfg.opacity_level == "60",
        None::<&str>,
    )?;
    let opacity_sub = Submenu::with_items(app, l("🎨 透明度"), true, &[&op_100, &op_80, &op_60])?;

    let is_boss_hidden = app
        .try_state::<AppState>()
        .map(|s| s.motion.boss_hidden.load(Ordering::Relaxed))
        .unwrap_or(false);
    #[cfg(target_os = "macos")]
    let boss_shortcut_hint = "⇧⌘H";
    #[cfg(not(target_os = "macos"))]
    let boss_shortcut_hint = "Ctrl+Shift+H";
    let boss_label = if is_boss_hidden {
        l(&format!("👁️ 显示桌宠 ({})", boss_shortcut_hint))
    } else {
        l(&format!("🙈 老板键隐藏 ({})", boss_shortcut_hint))
    };
    let boss_hide_item = MenuItem::with_id(app, "boss_hide", boss_label, true, None::<&str>)?;

    let lock_item = CheckMenuItem::with_id(
        app,
        "lock",
        l("🔒 穿透锁定"),
        true,
        cfg.click_through_locked,
        None::<&str>,
    )?;
    let quit_item = MenuItem::with_id(app, "quit", l("退出吉伊桌宠"), true, None::<&str>)?;

    // ═══════════════════════════════════════════════════════════════════════
    // PURE CHRISTMAS SPECIAL EDITION MENU (Zero Everyday Clutter!)
    // ═══════════════════════════════════════════════════════════════════════
    if cfg.christmas_mode {
        let title_item = MenuItem::with_id(
            app,
            "title",
            l(&format!("🎄 吉伊桌宠 · 圣诞特辑 v{}", version_str)),
            false,
            None::<&str>,
        )?;
        let sep_top = PredefinedMenuItem::separator(app)?;
        let desk_item = CheckMenuItem::with_id(
            app,
            "desk_mode",
            l("🎀 圣诞工位模式"),
            true,
            cfg.desk_mode,
            None::<&str>,
        )?;
        let handoff_item = MenuItem::with_id(
            app,
            "desk_handoff",
            l("🤝 圣诞换班（吉伊 / 小八 / 乌萨奇）"),
            true,
            None::<&str>,
        )?;
        let xrt = cfg.xmas_roam_theme.as_str();
        let xmas_r_snowy = CheckMenuItem::with_id(
            app,
            "xmas_roam_snowy",
            l("❄️ 雪地圣诞派对"),
            true,
            xrt != "globe",
            None::<&str>,
        )?;
        let xmas_r_globe = CheckMenuItem::with_id(
            app,
            "xmas_roam_globe",
            l("🔮 梦幻圣诞水晶球"),
            true,
            xrt == "globe",
            None::<&str>,
        )?;
        let xmas_ambient_item = CheckMenuItem::with_id(
            app,
            "xmas_ambient",
            l("✨ 全屏松枝花环与飘雪"),
            true,
            cfg.xmas_ambient_overlay,
            None::<&str>,
        )?;
        let sep_mid1 = PredefinedMenuItem::separator(app)?;

        let feed_ginger = MenuItem::with_id(app, "feed_gingerbread", l("🍪 糖霜姜饼人"), true, None::<&str>)?;
        let feed_milk = MenuItem::with_id(app, "feed_milk", l("☕ 棉花糖热可可"), true, None::<&str>)?;
        let feed_cake = MenuItem::with_id(app, "feed_cake", l("🍰 圣诞草莓糕"), true, None::<&str>)?;
        let feed_ramen = MenuItem::with_id(app, "feed_ramen", l("🍜 暖心热拉面"), true, None::<&str>)?;
        let feed_sub = Submenu::with_items(
            app,
            l("🍪 圣诞冬日茶点"),
            true,
            &[&feed_ginger, &feed_milk, &feed_cake, &feed_ramen],
        )?;

        let xmas_gift_item = MenuItem::with_id(
            app,
            "xmas_gift",
            l("🎁 拆今日圣诞礼盒"),
            true,
            None::<&str>,
        )?;
        let xmas_trio_item = MenuItem::with_id(
            app,
            "xmas_trio",
            l("📸 三小只圣诞同框庆祝"),
            true,
            None::<&str>,
        )?;
        let sep_mid2 = PredefinedMenuItem::separator(app)?;

        let sound_item = CheckMenuItem::with_id(
            app,
            "sound",
            l("🔔 圣诞互动音效"),
            true,
            cfg.sound_enabled,
            None::<&str>,
        )?;
        let roam_item = CheckMenuItem::with_id(
            app,
            "roam",
            l("🐾 自由漫步"),
            true,
            cfg.roam_enabled,
            None::<&str>,
        )?;
        let reset_pos = MenuItem::with_id(
            app,
            "reset_pos",
            l("↺ 回到桌面右下角"),
            true,
            None::<&str>,
        )?;
        let sep_bot = PredefinedMenuItem::separator(app)?;

        let whats_new_item = MenuItem::with_id(
            app,
            "whats_new",
            l(&format!("✨ 圣诞特辑指引 (v{})", version_str)),
            true,
            None::<&str>,
        )?;
        let xmas_exit_item = MenuItem::with_id(
            app,
            "xmas_toggle",
            l("🌿 退出圣诞特辑（回日常版）"),
            true,
            None::<&str>,
        )?;

        let mut top_items: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = Vec::with_capacity(20);
        if for_tray {
            top_items.push(&title_item);
            top_items.push(&sep_top);
        }
        top_items.push(&desk_item);
        if cfg.desk_mode {
            top_items.push(&handoff_item);
        } else {
            top_items.push(&xmas_r_snowy);
            top_items.push(&xmas_r_globe);
        }
        top_items.push(&xmas_ambient_item);
        top_items.push(&sep_mid1);
        top_items.push(&feed_sub);
        top_items.push(&xmas_gift_item);
        top_items.push(&xmas_trio_item);
        top_items.push(&sep_mid2);
        top_items.push(&size_sub);
        top_items.push(&opacity_sub);
        if !cfg.desk_mode {
            top_items.push(&roam_item);
        }
        top_items.push(&sound_item);
        top_items.push(&lock_item);
        top_items.push(&boss_hide_item);
        top_items.push(&reset_pos);
        top_items.push(&sep_bot);
        top_items.push(&whats_new_item);
        top_items.push(&xmas_exit_item);
        top_items.push(&quit_item);

        let menu = Menu::with_items(app, &top_items)?;
        return Ok((
            menu,
            MenuChecks {
                desk: Some(desk_item),
                roam: if cfg.desk_mode { None } else { Some(roam_item) },
                sound: Some(sound_item),
                key_sound: None,
                power: None,
                water: None,
                offwork: None,
                size_small: Some(size_s),
                size_medium: Some(size_m),
                size_large: Some(size_l),
                pin: None,
                lock: Some(lock_item),
                autostart: None,
            },
        ));
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CLASSIC EVERYDAY MENU (With 1-Click Entry Into Christmas Special Mode!)
    // ═══════════════════════════════════════════════════════════════════════
    let title_item = MenuItem::with_id(
        app,
        "title",
        l(&format!("✨ 吉伊桌宠 · v{}", version_str)),
        false,
        None::<&str>,
    )?;
    let sep1 = PredefinedMenuItem::separator(app)?;

    // 1. Mode & Desk Shift + 1-click Christmas Special entry
    let desk_item = CheckMenuItem::with_id(
        app,
        "desk_mode",
        l("⌨️ 工位打工模式"),
        true,
        cfg.desk_mode,
        None::<&str>,
    )?;
    let handoff_item = MenuItem::with_id(
        app,
        "desk_handoff",
        l("🤝 交接换班（吉伊 / 小八 / 乌萨奇）"),
        true,
        None::<&str>,
    )?;
    let offwork_demo_item = MenuItem::with_id(
        app,
        "desk_offwork_demo",
        l("🚪 蹬桌下班动画"),
        true,
        None::<&str>,
    )?;
    let xmas_enter_item = MenuItem::with_id(
        app,
        "xmas_toggle",
        l("🎄 开启圣诞特辑 ✨"),
        true,
        None::<&str>,
    )?;
    let sep_desk = PredefinedMenuItem::separator(app)?;

    // 2. Treats submenu
    let feed_cake = MenuItem::with_id(app, "feed_cake", l("🍰 草莓奶油蛋糕"), true, None::<&str>)?;
    let feed_ginger = MenuItem::with_id(app, "feed_gingerbread", l("🍪 香脆姜饼人"), true, None::<&str>)?;
    let feed_milk = MenuItem::with_id(app, "feed_milk", l("🥛 暖暖热牛奶"), true, None::<&str>)?;
    let feed_ramen = MenuItem::with_id(app, "feed_ramen", l("🍜 郎拉面"), true, None::<&str>)?;
    let feed_sub = Submenu::with_items(
        app,
        l("🍰 投喂零食"),
        true,
        &[&feed_cake, &feed_ginger, &feed_milk, &feed_ramen],
    )?;

    // 3. Play & Poses submenu (grouped cleanly!)
    let act_happy = MenuItem::with_id(app, "pose_happy", l("😊 开心欢呼"), true, None::<&str>)?;
    let act_pochette = MenuItem::with_id(app, "pose_pochette", l("🎀 背粉色小熊包"), true, None::<&str>)?;
    let act_brave = MenuItem::with_id(app, "brave", l("⚔️ 举起粉色讨伐棒"), true, None::<&str>)?;
    let act_study = MenuItem::with_id(app, "pose_study", l("📝 复习除草检定5级"), true, None::<&str>)?;
    let act_sleep = MenuItem::with_id(app, "pose_sleep", l("💤 吹泡泡打瞌睡"), true, None::<&str>)?;
    let act_cry = MenuItem::with_id(app, "pose_cry", l("🥺 委屈大哭"), true, None::<&str>)?;
    let pose_sub = Submenu::with_items(
        app,
        l("✨ 快捷互动姿态"),
        true,
        &[&act_happy, &act_pochette, &act_brave, &act_study, &act_sleep, &act_cry],
    )?;

    let weed_item = MenuItem::with_id(app, "weed_game", l("🌿 一起拔草解压"), true, None::<&str>)?;
    let cameo_item = MenuItem::with_id(app, "cameo", l("📣 喊小伙伴串门（小八 / 乌萨奇）"), true, None::<&str>)?;
    let decide_item = MenuItem::with_id(app, "decide", l("🎲 吉伊帮我做决定"), true, None::<&str>)?;
    let fortune_item = MenuItem::with_id(app, "fortune", l("🎁 今日欧皇抽签"), true, None::<&str>)?;
    let sep_play_desk = PredefinedMenuItem::separator(app)?;
    let sep_play_pose = PredefinedMenuItem::separator(app)?;
    let play_sub = if cfg.desk_mode {
        Submenu::with_items(
            app,
            l("🎮 互动玩法"),
            true,
            &[
                &offwork_demo_item,
                &sep_play_desk,
                &weed_item,
                &cameo_item,
                &decide_item,
                &fortune_item,
                &sep_play_pose,
                &pose_sub,
            ],
        )?
    } else {
        Submenu::with_items(
            app,
            l("🎮 互动玩法"),
            true,
            &[
                &weed_item,
                &cameo_item,
                &decide_item,
                &fortune_item,
                &sep_play_pose,
                &pose_sub,
            ],
        )?
    };

    // 4. Focus & Daily Reminders combined submenu
    let focus_15 = MenuItem::with_id(app, "focus_15", l("⏱ 轻度专注 · 15 分钟"), true, None::<&str>)?;
    let focus_25 = MenuItem::with_id(app, "focus_25", l("⏱ 经典打工 · 25 分钟"), true, None::<&str>)?;
    let focus_45 = MenuItem::with_id(app, "focus_45", l("⏱ 深度专注 · 45 分钟"), true, None::<&str>)?;
    let sep_focus_rem = PredefinedMenuItem::separator(app)?;
    let water_item = CheckMenuItem::with_id(
        app,
        "water_reminder",
        l("💧 喝水护眼提醒（每45分钟）"),
        true,
        cfg.water_reminder,
        None::<&str>,
    )?;
    let offwork_label = match &cfg.offwork_time {
        Some(t) => l(&format!("🌇 下班倒计时（已设 {}）", t)),
        None => l("🌇 设置下班倒计时…"),
    };
    let offwork_item = MenuItem::with_id(app, "offwork_setup", offwork_label, true, None::<&str>)?;
    let focus_remind_sub = Submenu::with_items(
        app,
        l("⏱ 专注与提醒"),
        true,
        &[
            &focus_15,
            &focus_25,
            &focus_45,
            &sep_focus_rem,
            &water_item,
            &offwork_item,
        ],
    )?;

    // 5. Companion Diary (direct high-frequency entry)
    let diary_item = MenuItem::with_id(app, "diary", l("📓 陪伴小本本 & 今日小事"), true, None::<&str>)?;

    let sep2 = PredefinedMenuItem::separator(app)?;

    // 6. Preferences submenu items
    let roam_item = CheckMenuItem::with_id(
        app,
        "roam",
        l("🐾 自由漫步"),
        true,
        cfg.roam_enabled,
        None::<&str>,
    )?;
    let sound_item = CheckMenuItem::with_id(
        app,
        "sound",
        l("🔊 互动声音"),
        true,
        cfg.sound_enabled,
        None::<&str>,
    )?;
    let key_sound_item = CheckMenuItem::with_id(
        app,
        "key_sound",
        l("🎵 敲键机械轴音效"),
        true,
        cfg.key_sound_enabled,
        None::<&str>,
    )?;
    let power_item = CheckMenuItem::with_id(
        app,
        "power_save",
        l("🌙 省电休眠模式"),
        true,
        cfg.power_save,
        None::<&str>,
    )?;

    let lang_label = if lang == "zh-TW" {
        "🌐 介面語言：繁體中文（切換簡體）"
    } else {
        "🌐 界面语言：简体中文（切换繁體）"
    };
    let lang_item = MenuItem::with_id(app, "toggle_lang", lang_label, true, None::<&str>)?;

    let pin_item = CheckMenuItem::with_id(
        app,
        "pin",
        l("📌 桌面置顶悬浮"),
        true,
        cfg.always_on_top,
        None::<&str>,
    )?;

    let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);
    let autostart_item = CheckMenuItem::with_id(
        app,
        "autostart",
        l("🚀 开机自动启动"),
        true,
        autostart_enabled,
        None::<&str>,
    )?;
    let reset_pos = MenuItem::with_id(app, "reset_pos", l("↺ 回到桌面右下角"), true, None::<&str>)?;

    let sep_pref1 = PredefinedMenuItem::separator(app)?;
    let sep_pref2 = PredefinedMenuItem::separator(app)?;
    let prefs_sub = if for_tray {
        Submenu::with_items(
            app,
            l("⚙️ 偏好设置"),
            true,
            &[
                &sound_item,
                &key_sound_item,
                &power_item,
                &roam_item,
                &sep_pref1,
                &size_sub,
                &opacity_sub,
                &lang_item,
                &sep_pref2,
                &pin_item,
                &autostart_item,
                &reset_pos,
            ],
        )?
    } else {
        Submenu::with_items(
            app,
            l("⚙️ 偏好设置"),
            true,
            &[
                &sound_item,
                &key_sound_item,
                &power_item,
                &roam_item,
                &sep_pref1,
                &size_sub,
                &opacity_sub,
                &lang_item,
                &sep_pref2,
                &pin_item,
                &reset_pos,
            ],
        )?
    };

    // 7. About & Help submenu
    let whats_new_item = MenuItem::with_id(
        app,
        "whats_new",
        l(&format!("✨ 新版功能导览 (v{})", version_str)),
        true,
        None::<&str>,
    )?;
    let check_update_item = MenuItem::with_id(
        app,
        "check_update",
        l("🆕 检查版本更新"),
        true,
        None::<&str>,
    )?;
    let guide_item = MenuItem::with_id(app, "guide", l("❓ 玩法新手引导"), true, None::<&str>)?;
    let help_sub = Submenu::with_items(
        app,
        l("✨ 关于与帮助"),
        true,
        &[&whats_new_item, &check_update_item, &guide_item],
    )?;

    let sep3 = PredefinedMenuItem::separator(app)?;

    let mut top_items: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = Vec::with_capacity(16);
    if for_tray {
        top_items.push(&title_item);
        top_items.push(&sep1);
    }
    top_items.push(&desk_item);
    if cfg.desk_mode {
        top_items.push(&handoff_item);
    }
    top_items.push(&xmas_enter_item);
    top_items.push(&sep_desk);
    top_items.push(&feed_sub);
    top_items.push(&play_sub);
    top_items.push(&focus_remind_sub);
    top_items.push(&diary_item);
    top_items.push(&sep2);
    top_items.push(&boss_hide_item);
    top_items.push(&lock_item);
    top_items.push(&prefs_sub);
    top_items.push(&help_sub);
    top_items.push(&sep3);
    top_items.push(&quit_item);

    let menu = Menu::with_items(app, &top_items)?;

    Ok((
        menu,
        MenuChecks {
            desk: Some(desk_item),
            roam: Some(roam_item),
            sound: Some(sound_item),
            key_sound: Some(key_sound_item),
            power: Some(power_item),
            water: Some(water_item),
            offwork: Some(offwork_item),
            size_small: Some(size_s),
            size_medium: Some(size_m),
            size_large: Some(size_l),
            pin: Some(pin_item),
            lock: Some(lock_item),
            autostart: Some(autostart_item),
        },
    ))
}

fn handle_menu_action(app: &AppHandle, id: &str) {
    let st = app.state::<AppState>();
    match id {
        "desk_mode" => {
            let (next, size_key) = if let Ok(mut c) = st.config.lock() {
                c.desk_mode = !c.desk_mode;
                save_config(app, &c);
                (c.desk_mode, c.size_key.clone())
            } else {
                (true, "medium".to_string())
            };
            st.motion.desk_active.store(next, Ordering::Relaxed);
            if next {
                st.motion.walk_active.store(false, Ordering::Relaxed);
            }
            apply_window_dimensions(app, &size_key, next, false);
            rebuild_tray_menu(app);
            emit_cmd(app, "desk-mode", serde_json::json!(next));
        }
        "desk_handoff" => emit_cmd(app, "desk-handoff", serde_json::json!(null)),
        "desk_offwork_demo" => emit_cmd(app, "desk-offwork-demo", serde_json::json!(null)),
        "xmas_toggle" => {
            let (next, want_amb) = if let Ok(mut c) = st.config.lock() {
                c.christmas_mode = !c.christmas_mode;
                if c.christmas_mode && !c.power_save {
                    c.xmas_ambient_overlay = true;
                } else if !c.christmas_mode {
                    c.xmas_ambient_overlay = false;
                }
                save_config(app, &c);
                (c.christmas_mode, c.xmas_ambient_overlay)
            } else {
                (true, true)
            };
            st.motion.christmas_mode.store(next, Ordering::Relaxed);
            let app_clone = app.clone();
            tauri::async_runtime::spawn(async move {
                sync_ambient_overlay_window(&app_clone, next && want_amb);
            });
            rebuild_tray_menu(app);
            emit_cmd(app, "xmas-mode", serde_json::json!(next));
        }
        "xmas_ambient" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.xmas_ambient_overlay = !c.xmas_ambient_overlay;
                if c.xmas_ambient_overlay {
                    c.christmas_mode = true;
                }
                save_config(app, &c);
                c.xmas_ambient_overlay
            } else {
                false
            };
            if next {
                st.motion.christmas_mode.store(true, Ordering::Relaxed);
            }
            let app_clone = app.clone();
            tauri::async_runtime::spawn(async move {
                sync_ambient_overlay_window(&app_clone, next);
            });
            rebuild_tray_menu(app);
            emit_cmd(app, "xmas-ambient", serde_json::json!(next));
        }
        "xmas_roam_globe" | "xmas_roam_snowy" => {
            let theme = id.trim_start_matches("xmas_roam_").to_string();
            let mut switched_mode = false;
            let mut size_key = "medium".to_string();
            if let Ok(mut c) = st.config.lock() {
                c.christmas_mode = true;
                c.xmas_roam_theme = theme.clone();
                if c.desk_mode {
                    c.desk_mode = false;
                    switched_mode = true;
                }
                size_key = c.size_key.clone();
                save_config(app, &c);
            }
            st.motion.christmas_mode.store(true, Ordering::Relaxed);
            if switched_mode {
                apply_window_dimensions(app, &size_key, false, false);
            }
            rebuild_tray_menu(app);
            emit_cmd(app, "xmas-roam-theme", serde_json::json!(theme));
        }
        "xmas_desk_garland" => {
            let mut switched_mode = false;
            let mut size_key = "medium".to_string();
            if let Ok(mut c) = st.config.lock() {
                c.christmas_mode = true;
                c.xmas_desk_theme = "garland".to_string();
                if !c.desk_mode {
                    c.desk_mode = true;
                    switched_mode = true;
                }
                size_key = c.size_key.clone();
                save_config(app, &c);
            }
            st.motion.christmas_mode.store(true, Ordering::Relaxed);
            if switched_mode {
                apply_window_dimensions(app, &size_key, true, false);
            }
            rebuild_tray_menu(app);
            emit_cmd(app, "xmas-desk-theme", serde_json::json!("garland"));
        }
        "xmas_gift" => emit_cmd(app, "xmas-gift", serde_json::json!(null)),
        "xmas_trio" => emit_cmd(app, "xmas-trio", serde_json::json!(null)),
        "pose_happy" => emit_cmd(app, "pose", serde_json::json!("happy")),
        "pose_pochette" => emit_cmd(app, "pose", serde_json::json!("pochette")),
        "pose_study" => emit_cmd(app, "pose", serde_json::json!("study")),
        "pose_sleep" => emit_cmd(app, "pose", serde_json::json!("sleep")),
        "pose_cry" => emit_cmd(app, "pose", serde_json::json!("cry")),
        "brave" => emit_cmd(app, "brave", serde_json::json!(null)),
        "feed_cake" => emit_cmd(app, "feed", serde_json::json!("cake")),
        "feed_gingerbread" => emit_cmd(app, "feed", serde_json::json!("gingerbread")),
        "feed_milk" => emit_cmd(app, "feed", serde_json::json!("milk")),
        "feed_ramen" => emit_cmd(app, "feed", serde_json::json!("ramen")),
        "weed_game" => emit_cmd(app, "weed-game", serde_json::json!(null)),
        "cameo" => emit_cmd(app, "cameo", serde_json::json!(null)),
        "decide" => emit_cmd(app, "decide", serde_json::json!(null)),
        "fortune" => emit_cmd(app, "fortune", serde_json::json!(null)),
        "diary" => emit_cmd(app, "diary", serde_json::json!(null)),
        "focus_15" => emit_cmd(app, "focus", serde_json::json!(15)),
        "focus_25" => emit_cmd(app, "focus", serde_json::json!(25)),
        "focus_45" => emit_cmd(app, "focus", serde_json::json!(45)),
        "offwork_setup" => emit_cmd(app, "offwork-setup", serde_json::json!(null)),
        "whats_new" => emit_cmd(app, "whats-new", serde_json::json!(null)),
        "check_update" => emit_cmd(app, "check-update", serde_json::json!(null)),
        "boss_hide" => {
            toggle_boss_hide(app);
        }
        "key_sound" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.key_sound_enabled = !c.key_sound_enabled;
                save_config(app, &c);
                c.key_sound_enabled
            } else {
                false
            };
            if let Ok(g) = st.key_sound_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            emit_cmd(app, "key-sound", serde_json::json!(next));
        }
        "opacity_100" => apply_opacity_level(app, "100"),
        "opacity_80" => apply_opacity_level(app, "80"),
        "opacity_60" => apply_opacity_level(app, "60"),
        "guide" => emit_cmd(app, "guide", serde_json::json!(null)),
        "water_reminder" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.water_reminder = !c.water_reminder;
                save_config(app, &c);
                c.water_reminder
            } else {
                false
            };
            if let Ok(g) = st.water_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            emit_cmd(app, "water-reminder", serde_json::json!(next));
        }
        "roam" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.roam_enabled = !c.roam_enabled;
                save_config(app, &c);
                c.roam_enabled
            } else {
                true
            };
            if let Ok(g) = st.roam_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            if !next {
                st.motion.walk_active.store(false, Ordering::Relaxed);
            }
            emit_cmd(app, "roam", serde_json::json!(next));
        }
        "sound" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.sound_enabled = !c.sound_enabled;
                save_config(app, &c);
                c.sound_enabled
            } else {
                false
            };
            if let Ok(g) = st.sound_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            emit_cmd(app, "sound", serde_json::json!(next));
        }
        "power_save" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.power_save = !c.power_save;
                save_config(app, &c);
                c.power_save
            } else {
                false
            };
            st.motion.power_save.store(next, Ordering::Relaxed);
            if next {
                st.motion.walk_active.store(false, Ordering::Relaxed);
                sync_ambient_overlay_window(app, false);
            } else {
                let want_amb = st
                    .config
                    .lock()
                    .ok()
                    .map(|c| c.christmas_mode && c.xmas_ambient_overlay)
                    .unwrap_or(false);
                if want_amb {
                    let app_clone = app.clone();
                    tauri::async_runtime::spawn(async move {
                        sync_ambient_overlay_window(&app_clone, true);
                    });
                }
            }
            if let Ok(g) = st.power_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            emit_cmd(app, "power-save", serde_json::json!(next));
        }
        "size_small" => apply_size_preset(app, SIZE_PRESETS[0]),
        "size_medium" => apply_size_preset(app, SIZE_PRESETS[1]),
        "size_large" => apply_size_preset(app, SIZE_PRESETS[2]),
        "toggle_lang" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.lang = if c.lang == "zh-TW" {
                    "zh-CN".to_string()
                } else {
                    "zh-TW".to_string()
                };
                save_config(app, &c);
                c.lang.clone()
            } else {
                "zh-TW".to_string()
            };
            rebuild_tray_menu(app);
            emit_cmd(app, "lang-changed", serde_json::json!(next));
        }
        "pin" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.always_on_top = !c.always_on_top;
                save_config(app, &c);
                c.always_on_top
            } else {
                true
            };
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_always_on_top(next);
            }
            if let Some(panel) = app.get_webview_window("panel") {
                let _ = panel.set_always_on_top(next);
            }
            if let Some(amb) = app.get_webview_window("ambient") {
                let _ = amb.set_always_on_top(next);
            }
            if let Ok(g) = st.pin_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
        }
        "lock" => {
            let next = if let Ok(mut c) = st.config.lock() {
                c.click_through_locked = !c.click_through_locked;
                save_config(app, &c);
                c.click_through_locked
            } else {
                false
            };
            st.motion.click_through_locked.store(next, Ordering::Relaxed);
            if next {
                hide_card_panel_window(app);
            }
            // On Windows, set_ignore_cursor_events(true) sets WS_EX_LAYERED without LWA_ALPHA on a
            // DirectComposition WebView2 window, making it invisible. Use pure interaction lock on Windows!
            #[cfg(not(target_os = "windows"))]
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_ignore_cursor_events(next);
            }
            if let Ok(g) = st.lock_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
            emit_cmd(app, "lock-changed", serde_json::json!(next));
        }
        "autostart" => {
            let mgr = app.autolaunch();
            let enabled = mgr.is_enabled().unwrap_or(false);
            let next = !enabled;
            let _ = if enabled { mgr.disable() } else { mgr.enable() };
            if let Ok(g) = st.autostart_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(next);
                }
            };
        }
        "reset_pos" => {
            hide_card_panel_window(app);
            let (size_key, desk_mode, always_on_top) = st
                .config
                .lock()
                .ok()
                .map(|c| (c.size_key.clone(), c.desk_mode, c.always_on_top))
                .unwrap_or_else(|| ("medium".to_string(), false, true));
            let preset = find_effective_preset(&size_key, desk_mode);
            let (rx, ry) = default_bottom_right(app, preset.width as i32, preset.height as i32);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.set_position(PhysicalPosition::new(rx, ry));
                let _ = win.show();
                let _ = win.set_always_on_top(always_on_top);
            }
            if let Ok(mut c) = st.config.lock() {
                c.x = Some(rx);
                c.y = Some(ry);
                save_config(app, &c);
            };
            reposition_ambient_to_current_monitor(app);
        }
        "quit" => {
            sync_ambient_overlay_window(app, false);
            if st.motion.desk_active.load(Ordering::Relaxed) {
                hide_card_panel_window(app);
                emit_cmd(app, "desk-quit-anim", serde_json::json!(null));
                let app_clone = app.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_millis(1350));
                    let app_main = app_clone.clone();
                    let _ = app_clone.run_on_main_thread(move || {
                        app_main.exit(0);
                    });
                    // Guaranteed exit fallback on Windows if Win32 hook / WebView2 teardown stalls
                    thread::sleep(Duration::from_millis(350));
                    std::process::exit(0);
                });
            } else {
                app.exit(0);
                #[cfg(target_os = "windows")]
                std::process::exit(0);
            }
        }
        _ => {}
    }
}

#[tauri::command]
fn get_initial_config(state: State<'_, AppState>) -> PetConfig {
    state.config.lock().map(|c| c.clone()).unwrap_or_default()
}

#[tauri::command]
fn set_walk_state(state: State<'_, AppState>, walking: bool, dir: i32) {
    let clamped_dir = if dir < 0 { -1 } else { 1 };
    state.motion.walk_dir.store(clamped_dir, Ordering::Relaxed);
    state.motion.walk_active.store(
        walking && !state.motion.power_save.load(Ordering::Relaxed),
        Ordering::Relaxed,
    );
}

#[tauri::command]
fn begin_lift(app: AppHandle, state: State<'_, AppState>) {
    hide_card_panel_window(&app);
    let now = now_ms();
    state.motion.walk_active.store(false, Ordering::Relaxed);
    state.motion.lift_moved.store(false, Ordering::Relaxed);
    state.motion.lift_start_ms.store(now, Ordering::Relaxed);
    state.motion.last_move_ms.store(now, Ordering::Relaxed);
    #[cfg(target_os = "windows")]
    if let Some(win) = app.get_webview_window("main") {
        if let (Ok(cursor), Ok(pos)) = (app.cursor_position(), win.outer_position()) {
            state
                .motion
                .drag_offset_x
                .store(cursor.x.round() as i32 - pos.x, Ordering::Relaxed);
            state
                .motion
                .drag_offset_y
                .store(cursor.y.round() as i32 - pos.y, Ordering::Relaxed);
        }
    }
    state.motion.is_lifted.store(true, Ordering::Relaxed);
}

#[tauri::command]
fn show_context_menu(app: AppHandle, state: State<'_, AppState>) {
    let cfg = state.config.lock().map(|c| c.clone()).unwrap_or_default();
    if let Some(win) = app.get_webview_window("main") {
        if let Ok((menu, _)) = build_pet_menu(&app, &cfg, false) {
            let _ = win.popup_menu(&menu);
        }
    }
}

#[tauri::command]
fn set_overlay_open(state: State<'_, AppState>, open: bool) {
    state.motion.overlay_open.store(open, Ordering::Relaxed);
}

/// Opens the dedicated zero-flash transparent companion card window snugly beside Chiikawa.
/// - `async fn` is REQUIRED so `WebviewWindowBuilder::build()` runs off the Win32 UI thread
///   and never deadlocks WebView2 initialization on Windows!
/// - Created lazily on demand & auto-destroyed 15s after closing so 8h idle uses ZERO panel RAM!
/// - NEVER moves or resizes the `main` pet window -> 100% zero flicker!
#[tauri::command]
async fn open_card_panel(
    app: AppHandle,
    state: State<'_, AppState>,
    card: String,
    data: serde_json::Value,
) -> Result<String, String> {
    let Some(main_win) = app.get_webview_window("main") else {
        return Ok("left".to_string());
    };

    // Cancel any scheduled 15s auto-destroy immediately
    state.panel_destroy_gen.fetch_add(1, Ordering::Relaxed);
    state.motion.walk_active.store(false, Ordering::Relaxed);

    let scale = main_win.scale_factor().unwrap_or(1.0);
    let (Ok(main_pos), Ok(main_size)) = (main_win.outer_position(), main_win.outer_size()) else {
        return Ok("left".to_string());
    };
    let monitor = main_win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.primary_monitor().ok().flatten());

    let panel_w_px = (PANEL_LOGICAL_W as f64 * scale).round() as i32;
    let panel_h_px = (PANEL_LOGICAL_H as f64 * scale).round() as i32;
    // Tuck slightly into Chiikawa's transparent outer margin so the manga pointer arrow points right beside Chiikawa without ever touching it!
    let tuck_px = (8.0 * scale).round() as i32;

    let (side, px, py) = if let Some(mon) = &monitor {
        let wa = mon.work_area();
        let pad = (6.0 * scale).round() as i32;
        let left_x = main_pos.x - panel_w_px + tuck_px;
        let right_x = main_pos.x + main_size.width as i32 - tuck_px;
        let can_left = left_x >= wa.position.x + pad;
        let can_right = right_x + panel_w_px <= wa.position.x + wa.size.width as i32 - pad;

        let chosen_side = if can_left {
            "left"
        } else if can_right {
            "right"
        } else {
            let center_x = main_pos.x + main_size.width as i32 / 2;
            let mon_mid = wa.position.x + wa.size.width as i32 / 2;
            if center_x >= mon_mid { "left" } else { "right" }
        };

        let raw_x = if chosen_side == "left" { left_x } else { right_x };
        let clamped_x = raw_x.clamp(
            wa.position.x + pad,
            (wa.position.x + wa.size.width as i32 - panel_w_px - pad).max(wa.position.x + pad),
        );
        let ideal_y = main_pos.y + main_size.height as i32 - panel_h_px - (6.0 * scale).round() as i32;
        let clamped_y = ideal_y.clamp(
            wa.position.y + pad,
            (wa.position.y + wa.size.height as i32 - panel_h_px - pad).max(wa.position.y + pad),
        );
        (chosen_side, clamped_x, clamped_y)
    } else {
        ("left", main_pos.x - panel_w_px + tuck_px, main_pos.y)
    };

    let always_on_top = state
        .config
        .lock()
        .ok()
        .map(|c| c.always_on_top)
        .unwrap_or(true);

    if let Some(panel) = app.get_webview_window("panel") {
        let is_booting = state
            .panel_pending
            .lock()
            .map(|p| p.is_some())
            .unwrap_or(false);
        if is_booting {
            if let Ok(mut pending) = state.panel_pending.lock() {
                *pending = Some(PendingPanelShow {
                    card,
                    side: side.to_string(),
                    data,
                    px,
                    py,
                    always_on_top,
                });
            }
        } else {
            let _ = panel.set_always_on_top(always_on_top);
            let _ = panel.set_position(PhysicalPosition::new(px, py));
            let _ = app.emit_to(
                "panel",
                "panel-show",
                serde_json::json!({ "card": card, "side": side, "data": data }),
            );
            let _ = panel.show();
            let _ = panel.set_position(PhysicalPosition::new(px, py));
            let _ = panel.set_focus();
        }
        return Ok(side.to_string());
    }

    if let Ok(mut pending) = state.panel_pending.lock() {
        *pending = Some(PendingPanelShow {
            card,
            side: side.to_string(),
            data,
            px,
            py,
            always_on_top,
        });
    }

    // Prevent concurrent cold-start calls from invoking WebviewWindowBuilder::build() twice
    if state.panel_creating.swap(true, Ordering::SeqCst) {
        return Ok(side.to_string());
    }

    let mut builder = WebviewWindowBuilder::new(
        &app,
        "panel",
        WebviewUrl::App("index.html?view=panel".into()),
    )
    .title("Chiikawa 小画板")
    .inner_size(PANEL_LOGICAL_W as f64, PANEL_LOGICAL_H as f64)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(always_on_top)
    .skip_taskbar(true)
    .visible(false);

    #[cfg(target_os = "macos")]
    {
        builder = builder.accept_first_mouse(true);
    }

    let build_res = builder.build();
    state.panel_creating.store(false, Ordering::SeqCst);

    match build_res {
        Ok(panel) => {
            #[cfg(target_os = "macos")]
            let _ = panel.set_visible_on_all_workspaces(true);
            let _ = panel.set_position(PhysicalPosition::new(px, py));
            let close_app = app.clone();
            panel.on_window_event(move |event| {
                if let WindowEvent::Destroyed = event {
                    let _ = close_app.emit_to("main", "panel-closed", serde_json::json!(null));
                }
            });
        }
        Err(_) => {
            // Clear pending payload only if panel window truly does not exist
            if app.get_webview_window("panel").is_none() {
                if let Ok(mut pending) = state.panel_pending.lock() {
                    *pending = None;
                }
            }
        }
    }

    Ok(side.to_string())
}

#[tauri::command]
fn panel_ready(state: State<'_, AppState>) -> Option<serde_json::Value> {
    state.panel_pending.lock().ok().and_then(|g| {
        g.as_ref().map(|p| {
            serde_json::json!({
                "card": p.card,
                "side": p.side,
                "data": p.data,
            })
        })
    })
}

#[tauri::command]
fn panel_commit_show(app: AppHandle, state: State<'_, AppState>) {
    let pending = state.panel_pending.lock().ok().and_then(|mut g| g.take());
    if let (Some(p), Some(panel)) = (pending, app.get_webview_window("panel")) {
        let _ = panel.set_always_on_top(p.always_on_top);
        let _ = panel.set_position(PhysicalPosition::new(p.px, p.py));
        let _ = panel.show();
        let _ = panel.set_position(PhysicalPosition::new(p.px, p.py));
        let _ = panel.set_focus();
    }
}

#[tauri::command]
fn close_card_panel(app: AppHandle) {
    hide_card_panel_window(&app);
}

#[tauri::command]
fn send_panel_action(app: AppHandle, action: serde_json::Value) {
    let _ = app.emit_to("main", "panel-action", action);
}

#[tauri::command]
fn set_desk_mode(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
    desk_char: Option<String>,
) {
    let size_key = if let Ok(mut cfg) = state.config.lock() {
        cfg.desk_mode = enabled;
        if let Some(ch) = desk_char {
            cfg.desk_char = ch;
        }
        save_config(&app, &cfg);
        cfg.size_key.clone()
    } else {
        "medium".to_string()
    };

    state.motion.desk_active.store(enabled, Ordering::Relaxed);
    if enabled {
        state.motion.walk_active.store(false, Ordering::Relaxed);
    }
    apply_window_dimensions(&app, &size_key, enabled, false);

    if let Ok(g) = state.desk_item.lock() {
        if let Some(item) = g.as_ref() {
            let _ = item.set_checked(enabled);
        }
    };
}

#[tauri::command]
fn get_input_status() -> bool {
    input_monitor::has_input_permission()
}

#[tauri::command]
fn request_input_permission() -> bool {
    input_monitor::request_input_permission()
}

#[tauri::command]
fn get_system_idle_secs() -> f64 {
    input_monitor::system_idle_seconds()
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0);
    #[cfg(target_os = "windows")]
    std::process::exit(0);
}

#[tauri::command]
fn restart_app(app: AppHandle) {
    app.restart();
}

#[tauri::command]
fn cycle_size_preset(app: AppHandle, state: State<'_, AppState>) -> String {
    let cur = state
        .config
        .lock()
        .ok()
        .map(|c| c.size_key.clone())
        .unwrap_or_else(|| "medium".to_string());
    let next = match cur.as_str() {
        "small" => SIZE_PRESETS[1],
        "medium" => SIZE_PRESETS[2],
        _ => SIZE_PRESETS[0],
    };
    apply_size_preset(&app, next);
    next.key.to_string()
}

#[tauri::command]
fn set_app_lang(app: AppHandle, state: State<'_, AppState>, lang: String) -> String {
    let norm = if lang == "zh-TW" { "zh-TW" } else { "zh-CN" }.to_string();
    let mut changed = false;
    if let Ok(mut cfg) = state.config.lock() {
        if cfg.lang != norm {
            cfg.lang = norm.clone();
            changed = true;
        }
        save_config(&app, &cfg);
    }
    if changed {
        rebuild_tray_menu(&app);
    }
    norm
}

fn toggle_boss_hide(app: &AppHandle) -> bool {
    let st = app.state::<AppState>();
    let was_hidden = st.motion.boss_hidden.load(Ordering::Relaxed);
    let next_hidden = !was_hidden;
    st.motion.boss_hidden.store(next_hidden, Ordering::Relaxed);
    if next_hidden {
        st.motion.walk_active.store(false, Ordering::Relaxed);
        hide_card_panel_window(app);
        if let Some(amb) = app.get_webview_window("ambient") {
            let _ = amb.hide();
        }
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.hide();
        }
    } else if let Some(win) = app.get_webview_window("main") {
        let always_on_top = st
            .config
            .lock()
            .ok()
            .map(|c| c.always_on_top)
            .unwrap_or(true);
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_always_on_top(always_on_top);
        if let Some(amb) = app.get_webview_window("ambient") {
            let _ = amb.show();
        }
        emit_cmd(app, "boss-visibility", serde_json::json!(true));
    }
    rebuild_tray_menu(app);
    next_hidden
}

fn apply_opacity_level(app: &AppHandle, level: &str) {
    let norm = match level {
        "80" => "80",
        "60" => "60",
        _ => "100",
    };
    let st = app.state::<AppState>();
    if let Ok(mut c) = st.config.lock() {
        c.opacity_level = norm.to_string();
        save_config(app, &c);
    }
    rebuild_tray_menu(app);
    emit_cmd(app, "opacity-changed", serde_json::json!(norm));
}

#[tauri::command]
fn toggle_boss_hide_cmd(app: AppHandle) -> bool {
    toggle_boss_hide(&app)
}

#[tauri::command]
fn set_click_through(app: AppHandle, state: State<'_, AppState>, enabled: bool) -> bool {
    if let Ok(mut c) = state.config.lock() {
        c.click_through_locked = enabled;
        save_config(&app, &c);
    }
    state
        .motion
        .click_through_locked
        .store(enabled, Ordering::Relaxed);
    if enabled {
        hide_card_panel_window(&app);
    }
    #[cfg(not(target_os = "windows"))]
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_ignore_cursor_events(enabled);
    }
    if let Ok(g) = state.lock_item.lock() {
        if let Some(item) = g.as_ref() {
            let _ = item.set_checked(enabled);
        }
    };
    emit_cmd(&app, "lock-changed", serde_json::json!(enabled));
    enabled
}

#[tauri::command]
fn cycle_opacity(app: AppHandle, state: State<'_, AppState>) -> String {
    let cur = state
        .config
        .lock()
        .ok()
        .map(|c| c.opacity_level.clone())
        .unwrap_or_else(|| "100".to_string());
    let next = match cur.as_str() {
        "100" => "80",
        "80" => "60",
        _ => "100",
    };
    apply_opacity_level(&app, next);
    next.to_string()
}

fn resolve_ambient_work_area(app: &AppHandle) -> (i32, i32, u32, u32, f64) {
    let monitor = app
        .get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten());
    monitor
        .map(|m| {
            let wa = m.work_area();
            (
                wa.position.x,
                wa.position.y,
                wa.size.width,
                wa.size.height,
                m.scale_factor().max(1.0),
            )
        })
        .unwrap_or((0, 0, 1440, 900, 1.0))
}

fn reposition_ambient_to_current_monitor(app: &AppHandle) {
    let Some(amb) = app.get_webview_window("ambient") else {
        return;
    };
    let (wx, wy, ww, wh, scale) = resolve_ambient_work_area(app);
    #[cfg(target_os = "macos")]
    {
        let _ = amb.set_size(LogicalSize::new(
            (ww as f64 / scale).max(400.0),
            (wh as f64 / scale).max(300.0),
        ));
        let _ = amb.set_position(PhysicalPosition::new(wx, wy));
    }
    #[cfg(target_os = "windows")]
    {
        let phys_h = (96.0 * scale).round().max(64.0) as u32;
        let _ = amb.set_resizable(true);
        let _ = amb.set_size(PhysicalSize::new(ww.max(400), phys_h));
        let _ = amb.set_position(PhysicalPosition::new(wx, wy));
        let _ = amb.set_resizable(false);
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        let _ = amb.set_size(LogicalSize::new(
            (ww as f64 / scale).max(400.0),
            96.0,
        ));
        let _ = amb.set_position(PhysicalPosition::new(wx, wy));
    }
}

fn sync_ambient_overlay_window(app: &AppHandle, enabled: bool) {
    if !enabled {
        let app_close = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_close.get_webview_window("ambient") {
                let _ = win.destroy();
            }
        });
        return;
    }

    let always_on_top = app
        .try_state::<AppState>()
        .and_then(|st| st.config.lock().ok().map(|c| c.always_on_top))
        .unwrap_or(true);

    if let Some(win) = app.get_webview_window("ambient") {
        reposition_ambient_to_current_monitor(app);
        let _ = win.set_always_on_top(always_on_top);
        let _ = win.show();
        return;
    }

    let (wx, wy, ww, wh, scale) = resolve_ambient_work_area(app);

    let logical_w = (ww as f64 / scale).max(400.0);
    #[cfg(target_os = "macos")]
    let logical_h = (wh as f64 / scale).max(300.0);
    // On Windows, keep ambient overlay as a slim non-blocking top evergreen garland ribbon (zero DirectComposition hide bug!)
    #[cfg(not(target_os = "macos"))]
    let logical_h = 96.0_f64;

    let builder = WebviewWindowBuilder::new(
        app,
        "ambient",
        WebviewUrl::App("index.html?view=ambient".into()),
    )
    .title("Chiikawa Christmas Ambient")
    .inner_size(logical_w, logical_h)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(always_on_top)
    .skip_taskbar(true)
    .focused(false)
    .visible(false);

    if let Ok(win) = builder.build() {
        #[cfg(target_os = "windows")]
        {
            let phys_h = (96.0 * scale).round().max(64.0) as u32;
            let _ = win.set_resizable(true);
            let _ = win.set_size(PhysicalSize::new(ww.max(400), phys_h));
            let _ = win.set_position(PhysicalPosition::new(wx, wy));
            let _ = win.set_resizable(false);
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = win.set_position(PhysicalPosition::new(wx, wy));
        }
        #[cfg(target_os = "macos")]
        {
            let _ = win.set_visible_on_all_workspaces(true);
            let _ = win.set_ignore_cursor_events(true);
        }
        let _ = win.set_always_on_top(always_on_top);
        let _ = win.show();
    }
}

#[tauri::command]
async fn set_xmas_ambient_overlay(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<bool, String> {
    if let Ok(mut c) = state.config.lock() {
        c.xmas_ambient_overlay = enabled;
        if enabled {
            c.christmas_mode = true;
        }
        save_config(&app, &c);
    }
    if enabled {
        state.motion.christmas_mode.store(true, Ordering::Relaxed);
    }
    sync_ambient_overlay_window(&app, enabled);
    rebuild_tray_menu(&app);
    Ok(enabled)
}

#[tauri::command]
fn open_external_url(url: String) -> bool {
    if !url.starts_with("https://github.com/luckymlb/chiikawa-pet") {
        return false;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open").arg(&url).spawn().is_ok()
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .creation_flags(0x08000000)
            .spawn()
            .is_ok()
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        std::process::Command::new("xdg-open").arg(&url).spawn().is_ok()
    }
}

#[tauri::command]
fn sync_pet_state(app: AppHandle, state: State<'_, AppState>, patch: StatePatch) {
    if let Ok(mut cfg) = state.config.lock() {
        if let Some(roam) = patch.roam_enabled {
            cfg.roam_enabled = roam;
            if !roam {
                state.motion.walk_active.store(false, Ordering::Relaxed);
            }
            if let Ok(g) = state.roam_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(roam);
                }
            };
        }
        if let Some(sound) = patch.sound_enabled {
            cfg.sound_enabled = sound;
            if let Ok(g) = state.sound_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(sound);
                }
            };
        }
        if let Some(ks) = patch.key_sound_enabled {
            cfg.key_sound_enabled = ks;
            if let Ok(g) = state.key_sound_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(ks);
                }
            };
        }
        let mut opacity_changed = false;
        if let Some(op) = patch.opacity_level {
            let norm = match op.as_str() {
                "80" => "80",
                "60" => "60",
                _ => "100",
            };
            if cfg.opacity_level != norm {
                cfg.opacity_level = norm.to_string();
                opacity_changed = true;
            }
        }
        if let Some(ps) = patch.power_save {
            cfg.power_save = ps;
            state.motion.power_save.store(ps, Ordering::Relaxed);
            if ps {
                state.motion.walk_active.store(false, Ordering::Relaxed);
            }
            if let Ok(g) = state.power_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(ps);
                }
            };
        }
        if let Some(fa) = patch.focus_active {
            state.motion.focus_active.store(fa, Ordering::Relaxed);
        }
        if let Some(wr) = patch.water_reminder {
            cfg.water_reminder = wr;
            if let Ok(g) = state.water_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(wr);
                }
            };
        }
        if let Some(ow) = patch.offwork_time {
            let label = match &ow {
                Some(t) => tr(&cfg.lang, &format!("🌇 下班倒计时（已设 {}）", t)),
                None => tr(&cfg.lang, "🌇 设置下班倒计时…"),
            };
            cfg.offwork_time = ow;
            if let Ok(g) = state.offwork_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_text(label);
                }
            };
        }
        let mut desk_mode_changed = false;
        if let Some(dm) = patch.desk_mode {
            if cfg.desk_mode != dm {
                desk_mode_changed = true;
            }
            cfg.desk_mode = dm;
            state.motion.desk_active.store(dm, Ordering::Relaxed);
            if let Ok(g) = state.desk_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_checked(dm);
                }
            };
        }
        if let Some(dc) = patch.desk_char {
            cfg.desk_char = dc;
        }
        let mut lang_changed = false;
        if let Some(new_lang) = patch.lang {
            let norm = if new_lang == "zh-TW" { "zh-TW" } else { "zh-CN" };
            if cfg.lang != norm {
                cfg.lang = norm.to_string();
                lang_changed = true;
            }
        }
        let mut xmas_changed = false;
        if let Some(xm) = patch.christmas_mode {
            if cfg.christmas_mode != xm {
                xmas_changed = true;
            }
            cfg.christmas_mode = xm;
            state.motion.christmas_mode.store(xm, Ordering::Relaxed);
        }
        if let Some(xrt) = patch.xmas_roam_theme {
            let norm = if xrt == "globe" { "globe" } else { "snowy" }.to_string();
            if cfg.xmas_roam_theme != norm {
                xmas_changed = true;
            }
            cfg.xmas_roam_theme = norm;
        }
        if let Some(_xdt) = patch.xmas_desk_theme {
            let norm = "garland".to_string();
            if cfg.xmas_desk_theme != norm {
                xmas_changed = true;
            }
            cfg.xmas_desk_theme = norm;
        }
        if let Some(xa) = patch.xmas_ambient_overlay {
            if cfg.xmas_ambient_overlay != xa {
                xmas_changed = true;
            }
            cfg.xmas_ambient_overlay = xa;
        }
        save_config(&app, &cfg);
        drop(cfg);
        if lang_changed || opacity_changed || desk_mode_changed || xmas_changed {
            rebuild_tray_menu(&app);
        }
    };
}

/// Tray icon: crisp monochrome template silhouette on macOS Menu Bar;
/// crisp embedded pure-white Chiikawa 32x32 PNG icon on Windows System Tray!
#[cfg(target_os = "macos")]
fn create_tray_icon() -> Image<'static> {
    let size: usize = 32;
    let mut rgba = vec![0u8; size * size * 4];
    let cx = 15.5_f32;
    let cy = 17.5_f32;
    for y in 0..size as i32 {
        for x in 0..size as i32 {
            let fx = x as f32;
            let fy = y as f32;
            let ear_l = ((fx - 9.5).powi(2) + (fy - 8.5).powi(2)).sqrt();
            let ear_r = ((fx - 21.5).powi(2) + (fy - 8.5).powi(2)).sqrt();
            let face = (((fx - cx) / 10.8).powi(2) + ((fy - cy) / 9.8).powi(2)).sqrt();
            let eye_l = ((fx - 12.2).powi(2) + (fy - 16.5).powi(2)).sqrt();
            let eye_r = ((fx - 18.8).powi(2) + (fy - 16.5).powi(2)).sqrt();
            let in_ear = ear_l < 3.6 || ear_r < 3.6;
            let in_face = face < 1.0;
            if (in_face || in_ear) && eye_l > 1.75 && eye_r > 1.75 {
                let edge_a = if in_face {
                    ((1.0 - face) * 9.0).min(1.0)
                } else {
                    ((3.6 - ear_l.min(ear_r)) * 1.5).min(1.0)
                };
                let idx = (y as usize * size + x as usize) * 4;
                rgba[idx + 3] = (edge_a.clamp(0.0, 1.0) * 255.0).round() as u8;
            }
        }
    }
    Image::new_owned(rgba, size as u32, size as u32)
}

#[cfg(not(target_os = "macos"))]
fn create_tray_icon() -> Image<'static> {
    Image::from_bytes(include_bytes!("../icons/32x32.png"))
        .map(|img| img.to_owned())
        .unwrap_or_else(|_| Image::new_owned(vec![255; 32 * 32 * 4], 32, 32))
}

fn point_hits_pet(
    nx: f64,
    ny: f64,
    dock_open: bool,
    focus_active: bool,
    christmas_mode: bool,
    desk_mode: bool,
) -> bool {
    if !(0.0..=1.0).contains(&nx) || !(0.0..=1.0).contains(&ny) {
        return false;
    }
    if focus_active && (0.14..=0.86).contains(&nx) && (0.0..=0.22).contains(&ny) {
        return true;
    }
    if christmas_mode && (0.48..=0.99).contains(&nx) && (0.04..=0.22).contains(&ny) {
        return true;
    }
    if desk_mode {
        let max_x = if christmas_mode { 0.99 } else { 0.95 };
        if (0.02..=max_x).contains(&nx) && (0.12..=0.88).contains(&ny) {
            return true;
        }
    } else if christmas_mode {
        if (0.02..=0.98).contains(&nx) && (0.10..=0.88).contains(&ny) {
            return true;
        }
    } else if (0.18..=0.82).contains(&nx) && (0.20..=0.86).contains(&ny) {
        return true;
    }
    if dock_open {
        if (0.04..=0.96).contains(&nx) && (0.78..=1.0).contains(&ny) {
            return true;
        }
        if (0.18..=0.82).contains(&nx) && (0.0..=0.22).contains(&ny) {
            return true;
        }
    }
    false
}

/// Unified low-power Rust background loop:
/// - Smooth 30Hz native window roaming within `work_area()` horizontal bounds
/// - Accurate lift-drop detection + flush `work_area()` bottom magnetic snap
/// - 85ms calm cursor hit-testing
fn spawn_motion_and_cursor_loop(app: AppHandle, motion: Arc<SharedMotion>) {
    thread::spawn(move || {
        #[cfg(not(target_os = "windows"))]
        let mut last_ignore: Option<bool> = None;
        #[cfg(target_os = "windows")]
        let mut amb_dodged = false;
        let mut last_hover: bool = false;
        let mut last_cursor: Option<(i32, i32)> = None;
        let mut walk_frac: f64 = 0.0;
        let mut cursor_check_accum: u64 = 0;

        loop {
            let walking = motion.walk_active.load(Ordering::Relaxed);
            let lifted = motion.is_lifted.load(Ordering::Relaxed);
            let power_save = motion.power_save.load(Ordering::Relaxed);
            let overlay_open = motion.overlay_open.load(Ordering::Relaxed);
            let active_hover = last_hover || overlay_open;

            let sleep_ms = if lifted {
                #[cfg(target_os = "windows")]
                { 16 }
                #[cfg(not(target_os = "windows"))]
                { 33 }
            } else if walking || active_hover {
                33
            } else if power_save {
                140
            } else {
                85
            };
            thread::sleep(Duration::from_millis(sleep_ms));

            let Some(win) = app.get_webview_window("main") else {
                break;
            };

            // 1. Accurate Lift-Drop Detection + 60Hz Native Drag on Windows + WorkArea Bottom Magnetic Snap
            if lifted {
                #[cfg(target_os = "windows")]
                {
                    if is_left_mouse_down() {
                        if let Ok(cursor) = app.cursor_position() {
                            let ox = motion.drag_offset_x.load(Ordering::Relaxed);
                            let oy = motion.drag_offset_y.load(Ordering::Relaxed);
                            let nx = cursor.x.round() as i32 - ox;
                            let ny = cursor.y.round() as i32 - oy;
                            let _ = win.set_position(PhysicalPosition::new(nx, ny));
                            motion.lift_moved.store(true, Ordering::Relaxed);
                            motion.last_move_ms.store(now_ms(), Ordering::Relaxed);
                        }
                        continue;
                    }
                    motion.is_lifted.store(false, Ordering::Relaxed);
                    let snapped = maybe_magnetic_snap_bottom(&app);
                    if !snapped {
                        if let Ok(pos) = win.outer_position() {
                            if pos.x > -10000 && pos.y > -10000 {
                                let st = app.state::<AppState>();
                                if let Ok(mut c) = st.config.lock() {
                                    c.x = Some(pos.x);
                                    c.y = Some(pos.y);
                                    save_config(&app, &c);
                                };
                            }
                        }
                    }
                    reposition_ambient_to_current_monitor(&app);
                    let _ = app.emit_to("main", "pet-dropped", snapped);
                    continue;
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let now = now_ms();
                    let moved = motion.lift_moved.load(Ordering::Relaxed);
                    let since_move = now.saturating_sub(motion.last_move_ms.load(Ordering::Relaxed));
                    let since_start = now.saturating_sub(motion.lift_start_ms.load(Ordering::Relaxed));

                    let finished = (moved && since_move >= 180) || (!moved && since_start >= 600);
                    if finished {
                        motion.is_lifted.store(false, Ordering::Relaxed);
                        let snapped = maybe_magnetic_snap_bottom(&app);
                        if !snapped {
                            if let Ok(pos) = win.outer_position() {
                                let st = app.state::<AppState>();
                                if let Ok(mut c) = st.config.lock() {
                                    c.x = Some(pos.x);
                                    c.y = Some(pos.y);
                                    save_config(&app, &c);
                                };
                            }
                        }
                        reposition_ambient_to_current_monitor(&app);
                        let _ = app.emit_to("main", "pet-dropped", snapped);
                    }
                    continue;
                }
            }

            // 2. Smooth Rust-Driven Horizontal Roaming within `work_area()`
            // Never walk while any popover, side card (`panel`), or Desk Mode is active!
            let desk_mode = motion.desk_active.load(Ordering::Relaxed);
            if walking && !power_save && !overlay_open && !desk_mode {
                if let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) {
                    let scale = win.scale_factor().unwrap_or(1.0);
                    let dir = motion.walk_dir.load(Ordering::Relaxed) as f64;
                    walk_frac += dir * 1.45 * scale;
                    let step_px = walk_frac.trunc() as i32;
                    if step_px != 0 {
                        walk_frac -= step_px as f64;
                        let monitor = win
                            .current_monitor()
                            .ok()
                            .flatten()
                            .or_else(|| app.primary_monitor().ok().flatten());

                        if let Some(mon) = monitor {
                            let wa = mon.work_area();
                            let pad = (10.0 * scale).round() as i32;
                            let min_x = wa.position.x + pad;
                            let max_x = wa.position.x + wa.size.width as i32 - size.width as i32 - pad;
                            let next_x = pos.x + step_px;

                            if next_x <= min_x {
                                let _ = win.set_position(PhysicalPosition::new(min_x, pos.y));
                                motion.walk_dir.store(1, Ordering::Relaxed);
                                let _ = app.emit_to("main", "pet-edge-turn", 1);
                            } else if next_x >= max_x {
                                let _ = win.set_position(PhysicalPosition::new(max_x, pos.y));
                                motion.walk_dir.store(-1, Ordering::Relaxed);
                                let _ = app.emit_to("main", "pet-edge-turn", -1);
                            } else {
                                let _ = win.set_position(PhysicalPosition::new(next_x, pos.y));
                            }
                        }
                    }
                }
            }

            // 3. Cursor Hit-Testing (~85ms calm idle, ~33ms smooth when hovering/overlay open)
            cursor_check_accum += sleep_ms;
            let cursor_interval = if active_hover { 30 } else { 80 };
            if cursor_check_accum < cursor_interval {
                continue;
            }
            cursor_check_accum = 0;

            if motion.click_through_locked.load(Ordering::Relaxed) {
                #[cfg(not(target_os = "windows"))]
                if last_ignore != Some(true) {
                    let _ = win.set_ignore_cursor_events(true);
                    last_ignore = Some(true);
                }
                if last_hover {
                    let _ = app.emit_to("main", "pet-hover", false);
                    last_hover = false;
                }
                if last_cursor.is_some() {
                    last_cursor = None;
                    let _ = app.emit_to("main", "pet-cursor", serde_json::json!(null));
                }
                continue;
            }

            let (Ok(cursor), Ok(pos), Ok(size)) =
                (app.cursor_position(), win.outer_position(), win.outer_size())
            else {
                continue;
            };
            if size.width == 0 || size.height == 0 {
                continue;
            }

            let nx = (cursor.x - pos.x as f64) / size.width as f64;
            let ny = (cursor.y - pos.y as f64) / size.height as f64;
            let in_window = (0.0..=1.0).contains(&nx) && (0.0..=1.0).contains(&ny);

            let hit = if overlay_open {
                true
            } else {
                let focus_on = motion.focus_active.load(Ordering::Relaxed);
                let xmas_on = motion.christmas_mode.load(Ordering::Relaxed);
                point_hits_pet(nx, ny, last_hover, focus_on, xmas_on, desk_mode)
            };

            // On Windows, auto-hide the top fairy-lights ribbon whenever the cursor nears the top bar
            // so browser tabs and window buttons stay 100% unobstructed without touching WS_EX_LAYERED!
            #[cfg(target_os = "windows")]
            if !motion.boss_hidden.load(Ordering::Relaxed) {
                if let Some(amb) = app.get_webview_window("ambient") {
                    let (wx, wy, ww, _wh, scale) = resolve_ambient_work_area(&app);
                    let in_x = cursor.x >= wx as f64 && cursor.x <= (wx + ww as i32) as f64;
                    let near_top =
                        in_x && cursor.y >= (wy - 8) as f64 && cursor.y <= wy as f64 + 74.0 * scale;
                    let clear_top = !in_x || cursor.y > wy as f64 + 98.0 * scale;
                    if near_top && !amb_dodged {
                        let _ = amb.hide();
                        amb_dodged = true;
                    } else if clear_top && amb_dodged {
                        let _ = amb.show();
                        amb_dodged = false;
                    }
                } else {
                    amb_dodged = false;
                }
            }

            // On Windows, NEVER call set_ignore_cursor_events (which mutates WS_EX_LAYERED on
            // DirectComposition WebView2 and makes the pet window vanish). macOS handles it natively.
            #[cfg(not(target_os = "windows"))]
            {
                let should_ignore = !hit && !overlay_open;
                if last_ignore != Some(should_ignore) {
                    let _ = win.set_ignore_cursor_events(should_ignore);
                    last_ignore = Some(should_ignore);
                }
            }
            if hit != last_hover {
                let _ = app.emit_to("main", "pet-hover", hit);
                last_hover = hit;
            }

            // Drive smooth button hover highlights even when the window is unfocused
            // (macOS WKWebView suppresses CSS :hover on non-key windows).
            let next_cursor = if (hit || overlay_open) && in_window {
                Some(((nx * 1000.0).round() as i32, (ny * 1000.0).round() as i32))
            } else {
                None
            };
            if next_cursor != last_cursor {
                last_cursor = next_cursor;
                match next_cursor {
                    Some((qx, qy)) => {
                        let _ = app.emit_to(
                            "main",
                            "pet-cursor",
                            serde_json::json!([qx as f64 / 1000.0, qy as f64 / 1000.0]),
                        );
                    }
                    None => {
                        let _ = app.emit_to("main", "pet-cursor", serde_json::json!(null));
                    }
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // Prevent duplicate pets on double-launch: gently bring the existing Chiikawa forward!
            if let Some(win) = app.get_webview_window("main") {
                let always_on_top = app
                    .state::<AppState>()
                    .config
                    .lock()
                    .ok()
                    .map(|c| c.always_on_top)
                    .unwrap_or(true);
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_always_on_top(always_on_top);
                let _ = win.set_focus();
                emit_cmd(app, "ping-wake", serde_json::json!(null));
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_boss_hide(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            get_initial_config,
            set_walk_state,
            begin_lift,
            show_context_menu,
            set_overlay_open,
            open_card_panel,
            panel_ready,
            panel_commit_show,
            close_card_panel,
            send_panel_action,
            set_desk_mode,
            get_input_status,
            request_input_permission,
            get_system_idle_secs,
            exit_app,
            restart_app,
            cycle_size_preset,
            set_app_lang,
            toggle_boss_hide_cmd,
            set_click_through,
            cycle_opacity,
            set_xmas_ambient_overlay,
            open_external_url,
            sync_pet_state
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let handle = app.handle().clone();
            let cfg = load_config(&handle);
            let preset = find_effective_preset(&cfg.size_key, cfg.desk_mode);
            let desk_active = Arc::new(AtomicBool::new(cfg.desk_mode));

            let motion = Arc::new(SharedMotion {
                overlay_open: AtomicBool::new(false),
                focus_active: AtomicBool::new(false),
                click_through_locked: AtomicBool::new(cfg.click_through_locked),
                boss_hidden: AtomicBool::new(false),
                walk_active: AtomicBool::new(false),
                walk_dir: AtomicI32::new(1),
                power_save: AtomicBool::new(cfg.power_save),
                christmas_mode: AtomicBool::new(cfg.christmas_mode),
                desk_active: desk_active.clone(),
                is_lifted: AtomicBool::new(false),
                lift_moved: AtomicBool::new(false),
                last_move_ms: AtomicU64::new(0),
                lift_start_ms: AtomicU64::new(0),
                #[cfg(target_os = "windows")]
                drag_offset_x: AtomicI32::new(0),
                #[cfg(target_os = "windows")]
                drag_offset_y: AtomicI32::new(0),
            });

            app.manage(AppState {
                config: Mutex::new(cfg.clone()),
                motion: motion.clone(),
                panel_pending: Mutex::new(None),
                panel_creating: AtomicBool::new(false),
                panel_destroy_gen: Arc::new(AtomicU64::new(0)),
                desk_item: Mutex::new(None),
                roam_item: Mutex::new(None),
                sound_item: Mutex::new(None),
                key_sound_item: Mutex::new(None),
                power_item: Mutex::new(None),
                water_item: Mutex::new(None),
                offwork_item: Mutex::new(None),
                size_small_item: Mutex::new(None),
                size_medium_item: Mutex::new(None),
                size_large_item: Mutex::new(None),
                pin_item: Mutex::new(None),
                lock_item: Mutex::new(None),
                autostart_item: Mutex::new(None),
            });

            if let Some(win) = app.get_webview_window("main") {
                let scale = win.scale_factor().unwrap_or(1.0);
                let pw = (preset.width as f64 * scale).round() as i32;
                let ph = (preset.height as f64 * scale).round() as i32;
                let (x, y) = match (cfg.x, cfg.y) {
                    (Some(sx), Some(sy)) if is_on_any_monitor(&handle, sx, sy, pw, ph) => (sx, sy),
                    _ => default_bottom_right(&handle, preset.width as i32, preset.height as i32),
                };

                #[cfg(target_os = "windows")]
                {
                    let _ = win.set_resizable(true);
                    let _ = win.set_size(PhysicalSize::new(
                        pw.max(100) as u32,
                        ph.max(100) as u32,
                    ));
                    let _ = win.set_position(PhysicalPosition::new(x, y));
                    let _ = win.set_resizable(false);
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let _ = win.set_size(LogicalSize::new(preset.width as f64, preset.height as f64));
                    let _ = win.set_position(PhysicalPosition::new(x, y));
                }

                let _ = win.set_always_on_top(cfg.always_on_top);
                let _ = win.set_skip_taskbar(true);

                #[cfg(target_os = "macos")]
                let _ = win.set_visible_on_all_workspaces(true);

                #[cfg(not(target_os = "windows"))]
                if cfg.click_through_locked {
                    let _ = win.set_ignore_cursor_events(true);
                }

                let _ = win.show();

                let move_handle = handle.clone();
                let move_motion = motion.clone();
                win.on_window_event(move |event| {
                    if let WindowEvent::Moved(pos) = event {
                        // Ignore Windows minimized sentinel coordinates (-32000, -32000)
                        if pos.x <= -10000 || pos.y <= -10000 {
                            return;
                        }
                        if move_motion.is_lifted.load(Ordering::Relaxed) {
                            move_motion.lift_moved.store(true, Ordering::Relaxed);
                            move_motion.last_move_ms.store(now_ms(), Ordering::Relaxed);
                        } else if !move_motion.walk_active.load(Ordering::Relaxed) {
                            let st = move_handle.state::<AppState>();
                            if let Ok(mut c) = st.config.lock() {
                                if c.x != Some(pos.x) || c.y != Some(pos.y) {
                                    c.x = Some(pos.x);
                                    c.y = Some(pos.y);
                                    save_config(&move_handle, &c);
                                }
                            };
                        }
                    }
                });
            }

            // Side panel window (`panel`) is created lazily on demand and auto-destroyed
            // 15s after closing to keep long-running desktop memory footprint minimal!

            // Single global menu event listener handles BOTH the tray menu and
            // right-click popup_menu exactly once (registering both win.on_menu_event
            // and tray.on_menu_event causes every toggle to fire twice!).
            app.on_menu_event(|app, event| {
                handle_menu_action(app, event.id().as_ref());
            });

            let (menu, checks) = build_pet_menu(&handle, &cfg, true)?;
            {
                let st = app.state::<AppState>();
                if let Ok(mut g) = st.desk_item.lock() { *g = checks.desk; };
                if let Ok(mut g) = st.roam_item.lock() { *g = checks.roam; };
                if let Ok(mut g) = st.sound_item.lock() { *g = checks.sound; };
                if let Ok(mut g) = st.key_sound_item.lock() { *g = checks.key_sound; };
                if let Ok(mut g) = st.power_item.lock() { *g = checks.power; };
                if let Ok(mut g) = st.water_item.lock() { *g = checks.water; };
                if let Ok(mut g) = st.offwork_item.lock() { *g = checks.offwork; };
                if let Ok(mut g) = st.size_small_item.lock() { *g = checks.size_small; };
                if let Ok(mut g) = st.size_medium_item.lock() { *g = checks.size_medium; };
                if let Ok(mut g) = st.size_large_item.lock() { *g = checks.size_large; };
                if let Ok(mut g) = st.pin_item.lock() { *g = checks.pin; };
                if let Ok(mut g) = st.lock_item.lock() { *g = checks.lock; };
                if let Ok(mut g) = st.autostart_item.lock() { *g = checks.autostart; };
            }

            let tray_builder = TrayIconBuilder::with_id("chiikawa-tray")
                .tooltip(tr(&cfg.lang, "吉伊桌宠"))
                .menu(&menu)
                .on_tray_icon_event(|tray, event| {
                    // On Windows, left-clicking tray icon quickly brings Chiikawa forward!
                    #[cfg(not(target_os = "macos"))]
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let st = tray.app_handle().state::<AppState>();
                        st.motion.boss_hidden.store(false, Ordering::Relaxed);
                        if let Some(win) = tray.app_handle().get_webview_window("main") {
                            let always_on_top = st
                                .config
                                .lock()
                                .ok()
                                .map(|c| c.always_on_top)
                                .unwrap_or(true);
                            let _ = win.unminimize();
                            let _ = win.show();
                            let _ = win.set_always_on_top(always_on_top);
                            let _ = win.set_focus();
                        }
                        rebuild_tray_menu(tray.app_handle());
                    }
                    #[cfg(target_os = "macos")]
                    let _ = (tray, event);
                });

            #[cfg(target_os = "macos")]
            let tray_builder = tray_builder.icon_templated(create_tray_icon());
            #[cfg(not(target_os = "macos"))]
            let tray_builder = tray_builder.icon(create_tray_icon());

            tray_builder.build(app)?;

            // Register Boss Key global shortcut (Cmd+Shift+H on macOS / Ctrl+Shift+H on Windows).
            // Fails gracefully if another app already claimed the shortcut.
            let _ = app.global_shortcut().register("CommandOrControl+Shift+H");

            // Restore Christmas ambient overlay if user left it enabled (and not in power-save)
            if cfg.christmas_mode && cfg.xmas_ambient_overlay && !cfg.power_save {
                let amb_handle = handle.clone();
                tauri::async_runtime::spawn(async move {
                    sync_ambient_overlay_window(&amb_handle, true);
                });
            }

            spawn_motion_and_cursor_loop(handle.clone(), motion);
            input_monitor::start_global_input_monitor(handle, desk_active);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Chiikawa Pet");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn state_patch_deserializes_lang_only() {
        let patch: StatePatch = serde_json::from_str(r#"{"lang":"zh-TW"}"#).unwrap();
        assert_eq!(patch.lang.as_deref(), Some("zh-TW"));
        assert!(patch.offwork_time.is_none());
    }

    #[test]
    fn pet_config_persists_zh_tw_and_defaults_missing_lang() {
        let mut cfg = PetConfig::default();
        assert_eq!(cfg.lang, "");
        cfg.lang = "zh-TW".to_string();
        let json = serde_json::to_string_pretty(&cfg).unwrap();
        let loaded: PetConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(loaded.lang, "zh-TW");

        let legacy: PetConfig = serde_json::from_str(r#"{"size_key":"large"}"#).unwrap();
        assert_eq!(legacy.size_key, "large");
        assert_eq!(legacy.lang, "");
        assert_eq!(legacy.opacity_level, "100");
        assert!(!legacy.key_sound_enabled);
    }

    #[test]
    fn pet_config_persists_v130_fields_usagi_opacity_keysound() {
        let mut cfg = PetConfig::default();
        cfg.desk_char = "usagi".to_string();
        cfg.opacity_level = "80".to_string();
        cfg.key_sound_enabled = true;
        let json = serde_json::to_string(&cfg).unwrap();
        let loaded: PetConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(loaded.desk_char, "usagi");
        assert_eq!(loaded.opacity_level, "80");
        assert!(loaded.key_sound_enabled);
    }

    #[test]
    fn pet_config_persists_v140_christmas_fields() {
        let mut cfg = PetConfig::default();
        assert!(!cfg.christmas_mode);
        assert_eq!(cfg.xmas_roam_theme, "snowy");
        assert_eq!(cfg.xmas_desk_theme, "garland");
        assert!(!cfg.xmas_ambient_overlay);
        cfg.christmas_mode = true;
        cfg.xmas_roam_theme = "globe".to_string();
        cfg.xmas_desk_theme = "garland".to_string();
        cfg.xmas_ambient_overlay = true;
        let json = serde_json::to_string(&cfg).unwrap();
        let loaded: PetConfig = serde_json::from_str(&json).unwrap();
        assert!(loaded.christmas_mode);
        assert_eq!(loaded.xmas_roam_theme, "globe");
        assert_eq!(loaded.xmas_desk_theme, "garland");
        assert!(loaded.xmas_ambient_overlay);
    }

    #[test]
    fn point_hits_pet_covers_xmas_gift_pill_and_desk_tree() {
        assert!(point_hits_pet(0.88, 0.12, false, false, true, false));
        assert!(!point_hits_pet(0.88, 0.12, false, false, false, false));
        assert!(point_hits_pet(0.05, 0.45, false, false, true, true));
        // Snowy Party far-left tree (left: 6px) & far-right hot cocoa (right: 8px) must be clickable!
        assert!(point_hits_pet(0.04, 0.62, false, false, true, false));
        assert!(point_hits_pet(0.96, 0.62, false, false, true, false));
    }
}
