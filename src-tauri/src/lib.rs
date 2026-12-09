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
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, State, WindowEvent};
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
    power_save: bool,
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
            power_save: false,
        }
    }
}

#[derive(Clone, Serialize)]
struct CommandPayload {
    cmd: String,
    payload: serde_json::Value,
}

#[derive(Deserialize)]
struct StatePatch {
    roam_enabled: Option<bool>,
    sound_enabled: Option<bool>,
    power_save: Option<bool>,
    focus_active: Option<bool>,
}

struct SharedMotion {
    overlay_open: AtomicBool,
    focus_active: AtomicBool,
    click_through_locked: AtomicBool,
    walk_active: AtomicBool,
    walk_dir: AtomicI32, // -1 left, +1 right
    power_save: AtomicBool,
    is_lifted: AtomicBool,
    lift_moved: AtomicBool,
    last_move_ms: AtomicU64,
    lift_start_ms: AtomicU64,
}

struct AppState {
    config: Mutex<PetConfig>,
    motion: Arc<SharedMotion>,
    roam_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    sound_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    power_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    pin_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
    lock_item: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn find_preset(key: &str) -> SizePreset {
    SIZE_PRESETS
        .iter()
        .copied()
        .find(|p| p.key == key)
        .unwrap_or(SIZE_PRESETS[1])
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
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.emit(
            "pet-command",
            CommandPayload {
                cmd: cmd.to_string(),
                payload,
            },
        );
    }
}

fn bottom_dock_y_for_monitor(mon: &tauri::Monitor, win_phys_h: i32) -> i32 {
    let pos = mon.position();
    let size = mon.size();
    let scale = mon.scale_factor();
    // Cleanly sits just above macOS Dock / Windows Taskbar
    let margin_y = (52.0 * scale).round() as i32;
    pos.y + size.height as i32 - win_phys_h - margin_y
}

fn default_bottom_right(app: &AppHandle, logical_w: i32, logical_h: i32) -> (i32, i32) {
    if let Ok(Some(monitor)) = app.primary_monitor() {
        let pos = monitor.position();
        let size = monitor.size();
        let scale = monitor.scale_factor();
        let pw = (logical_w as f64 * scale).round() as i32;
        let ph = (logical_h as f64 * scale).round() as i32;
        let margin_x = (48.0 * scale).round() as i32;
        return (
            pos.x + size.width as i32 - pw - margin_x,
            bottom_dock_y_for_monitor(&monitor, ph),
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

fn apply_size_preset(app: &AppHandle, preset: SizePreset) {
    if let Some(win) = app.get_webview_window("main") {
        let old_pos = win.outer_position().ok();
        let old_size = win.outer_size().ok();
        let scale = win.scale_factor().unwrap_or(1.0);

        let _ = win.set_size(LogicalSize::new(preset.width as f64, preset.height as f64));

        if let (Some(pos), Some(sz)) = (old_pos, old_size) {
            let new_pw = (preset.width as f64 * scale).round() as i32;
            let new_ph = (preset.height as f64 * scale).round() as i32;
            // Anchor bottom-center so Chiikawa's feet remain planted!
            let nx = pos.x + (sz.width as i32 - new_pw) / 2;
            let ny = pos.y + (sz.height as i32 - new_ph);
            let (fx, fy) = if is_on_any_monitor(app, nx, ny, new_pw, new_ph) {
                (nx, ny)
            } else {
                default_bottom_right(app, preset.width as i32, preset.height as i32)
            };
            let _ = win.set_position(PhysicalPosition::new(fx, fy));

            let state = app.state::<AppState>();
            if let Ok(mut cfg) = state.config.lock() {
                cfg.size_key = preset.key.to_string();
                cfg.x = Some(fx);
                cfg.y = Some(fy);
                save_config(app, &cfg);
            };
        }
    }
}

/// Magnetic snap to screen bottom (just above Dock/Taskbar) if released nearby!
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
    let target_y = bottom_dock_y_for_monitor(&mon, size.height as i32);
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

/// Builds a shared native menu (used for both System Tray and Right-Click Context Menu!)
fn build_pet_menu(
    app: &AppHandle,
    cfg: &PetConfig,
    for_tray: bool,
) -> tauri::Result<(
    Menu<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
    CheckMenuItem<tauri::Wry>,
)> {
    let title_item = MenuItem::with_id(app, "title", "✨ 原皮吉伊桌宠", false, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;

    let act_happy = MenuItem::with_id(app, "pose_happy", "😊 开心欢呼", true, None::<&str>)?;
    let act_pochette = MenuItem::with_id(app, "pose_pochette", "🎀 背粉色小熊包", true, None::<&str>)?;
    let act_brave = MenuItem::with_id(app, "brave", "⚔️ 举起粉色讨伐棒", true, None::<&str>)?;
    let act_study = MenuItem::with_id(app, "pose_study", "📝 复习除草检定5级", true, None::<&str>)?;
    let act_sleep = MenuItem::with_id(app, "pose_sleep", "💤 吹泡泡打瞌睡", true, None::<&str>)?;
    let act_cry = MenuItem::with_id(app, "pose_cry", "🥺 委屈大哭", true, None::<&str>)?;
    let pose_sub = Submenu::with_items(
        app,
        "✨ 快捷互动姿态",
        true,
        &[&act_happy, &act_pochette, &act_brave, &act_study, &act_sleep, &act_cry],
    )?;

    let feed_cake = MenuItem::with_id(app, "feed_cake", "🍰 草莓奶油蛋糕", true, None::<&str>)?;
    let feed_ginger = MenuItem::with_id(app, "feed_gingerbread", "🍪 香脆姜饼人", true, None::<&str>)?;
    let feed_milk = MenuItem::with_id(app, "feed_milk", "🥛 暖暖热牛奶", true, None::<&str>)?;
    let feed_ramen = MenuItem::with_id(app, "feed_ramen", "🍜 郎拉面", true, None::<&str>)?;
    let feed_sub = Submenu::with_items(
        app,
        "🍰 投喂零食",
        true,
        &[&feed_cake, &feed_ginger, &feed_milk, &feed_ramen],
    )?;

    let fortune_item = MenuItem::with_id(app, "fortune", "🎁 今日欧皇抽签", true, None::<&str>)?;
    let focus_item = MenuItem::with_id(app, "focus", "📖 一起打工 25 分钟", true, None::<&str>)?;

    let sep2 = PredefinedMenuItem::separator(app)?;

    let roam_item = CheckMenuItem::with_id(
        app,
        "roam",
        "🐾 自由漫步（取消则安静蹲角）",
        true,
        cfg.roam_enabled,
        None::<&str>,
    )?;
    let sound_item = CheckMenuItem::with_id(
        app,
        "sound",
        "🔊 开启互动声音",
        true,
        cfg.sound_enabled,
        None::<&str>,
    )?;
    let power_item = CheckMenuItem::with_id(
        app,
        "power_save",
        "🌙 省电休眠模式（超低 CPU）",
        true,
        cfg.power_save,
        None::<&str>,
    )?;

    let size_s = MenuItem::with_id(app, "size_small", "迷你 (170px)", true, None::<&str>)?;
    let size_m = MenuItem::with_id(app, "size_medium", "经典 (220px)", true, None::<&str>)?;
    let size_l = MenuItem::with_id(app, "size_large", "大号 (280px)", true, None::<&str>)?;
    let size_sub = Submenu::with_items(app, "📐 宠物大小", true, &[&size_s, &size_m, &size_l])?;

    let pin_item = CheckMenuItem::with_id(
        app,
        "pin",
        "📌 桌面置顶悬浮",
        true,
        cfg.always_on_top,
        None::<&str>,
    )?;
    let lock_item = CheckMenuItem::with_id(
        app,
        "lock",
        "🔒 穿透锁定（防误触）",
        true,
        cfg.click_through_locked,
        None::<&str>,
    )?;

    let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(false);
    let autostart_item = CheckMenuItem::with_id(
        app,
        "autostart",
        "🚀 开机自动启动",
        true,
        autostart_enabled,
        None::<&str>,
    )?;
    let guide_item = MenuItem::with_id(app, "guide", "❓ 玩法新手引导", true, None::<&str>)?;
    let reset_pos = MenuItem::with_id(app, "reset_pos", "↺ 回到桌面右下角", true, None::<&str>)?;

    let sep3 = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "quit", "退出吉伊桌宠", true, None::<&str>)?;

    let menu = if for_tray {
        Menu::with_items(
            app,
            &[
                &title_item,
                &sep1,
                &pose_sub,
                &feed_sub,
                &fortune_item,
                &focus_item,
                &sep2,
                &roam_item,
                &sound_item,
                &power_item,
                &size_sub,
                &pin_item,
                &lock_item,
                &autostart_item,
                &guide_item,
                &reset_pos,
                &sep3,
                &quit_item,
            ],
        )?
    } else {
        Menu::with_items(
            app,
            &[
                &pose_sub,
                &feed_sub,
                &fortune_item,
                &focus_item,
                &sep2,
                &roam_item,
                &sound_item,
                &power_item,
                &size_sub,
                &pin_item,
                &lock_item,
                &guide_item,
                &reset_pos,
                &sep3,
                &quit_item,
            ],
        )?
    };

    Ok((
        menu,
        roam_item,
        sound_item,
        power_item,
        pin_item,
        lock_item,
        autostart_item,
    ))
}

fn handle_menu_action(app: &AppHandle, id: &str) {
    let st = app.state::<AppState>();
    match id {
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
        "fortune" => emit_cmd(app, "fortune", serde_json::json!(null)),
        "focus" => emit_cmd(app, "focus", serde_json::json!(null)),
        "guide" => emit_cmd(app, "guide", serde_json::json!(null)),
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
            let _ = if enabled { mgr.disable() } else { mgr.enable() };
        }
        "reset_pos" => {
            let preset = st
                .config
                .lock()
                .ok()
                .map(|c| find_preset(&c.size_key))
                .unwrap_or(SIZE_PRESETS[1]);
            let (rx, ry) = default_bottom_right(app, preset.width as i32, preset.height as i32);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_position(PhysicalPosition::new(rx, ry));
            }
            if let Ok(mut c) = st.config.lock() {
                c.x = Some(rx);
                c.y = Some(ry);
                save_config(app, &c);
            };
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

#[tauri::command]
fn get_initial_config(state: State<'_, AppState>) -> PetConfig {
    state
        .config
        .lock()
        .map(|c| c.clone())
        .unwrap_or_default()
}

/// Rust-side smooth walking controller — zero per-step JS<->Rust IPC overhead!
#[tauri::command]
fn set_walk_state(state: State<'_, AppState>, walking: bool, dir: i32) {
    let clamped_dir = if dir < 0 { -1 } else { 1 };
    state.motion.walk_dir.store(clamped_dir, Ordering::Relaxed);
    state.motion.walk_active.store(
        walking && !state.motion.power_save.load(Ordering::Relaxed),
        Ordering::Relaxed,
    );
}

/// Called by JS right before OS native `startDragging()` so Rust tracks exact drop + bottom magnetic snap.
#[tauri::command]
fn begin_lift(state: State<'_, AppState>) {
    let now = now_ms();
    state.motion.walk_active.store(false, Ordering::Relaxed);
    state.motion.lift_moved.store(false, Ordering::Relaxed);
    state.motion.lift_start_ms.store(now, Ordering::Relaxed);
    state.motion.last_move_ms.store(now, Ordering::Relaxed);
    state.motion.is_lifted.store(true, Ordering::Relaxed);
}

#[tauri::command]
fn show_context_menu(app: AppHandle, state: State<'_, AppState>) {
    let cfg = state
        .config
        .lock()
        .map(|c| c.clone())
        .unwrap_or_default();
    if let Some(win) = app.get_webview_window("main") {
        if let Ok((menu, _, _, _, _, _, _)) = build_pet_menu(&app, &cfg, false) {
            let _ = win.popup_menu(&menu);
        }
    }
}

#[tauri::command]
fn set_overlay_open(state: State<'_, AppState>, open: bool) {
    state.motion.overlay_open.store(open, Ordering::Relaxed);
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
        save_config(&app, &cfg);
    };
}

/// Generates a crisp 32x32 RGBA cute Chiikawa silhouette icon for macOS Menu Bar & Windows System Tray.
fn create_tray_icon() -> Image<'static> {
    let size: usize = 32;
    let mut rgba = vec![0u8; size * size * 4];

    let mut set_px = |x: i32, y: i32, r: u8, g: u8, b: u8, a: f32| {
        if x < 0 || y < 0 || x >= size as i32 || y >= size as i32 {
            return;
        }
        let idx = (y as usize * size + x as usize) * 4;
        let alpha = (a.clamp(0.0, 1.0) * 255.0).round() as u8;
        if alpha > rgba[idx + 3] {
            if cfg!(target_os = "macos") {
                rgba[idx] = 0;
                rgba[idx + 1] = 0;
                rgba[idx + 2] = 0;
            } else {
                rgba[idx] = r;
                rgba[idx + 1] = g;
                rgba[idx + 2] = b;
            }
            rgba[idx + 3] = alpha;
        }
    };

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

            if cfg!(target_os = "macos") {
                if (in_face || in_ear) && eye_l > 1.75 && eye_r > 1.75 {
                    let edge_a = if in_face {
                        ((1.0 - face) * 9.0).min(1.0)
                    } else {
                        ((3.6 - ear_l.min(ear_r)) * 1.5).min(1.0)
                    };
                    set_px(x, y, 0, 0, 0, edge_a);
                }
            } else if in_face || in_ear {
                let mut r = 255;
                let mut g = 255;
                let mut b = 255;
                if eye_l < 1.65 || eye_r < 1.65 {
                    r = 62;
                    g = 44;
                    b = 38;
                } else if ((fx - 9.8).powi(2) + (fy - 19.5).powi(2)).sqrt() < 2.1
                    || ((fx - 21.2).powi(2) + (fy - 19.5).powi(2)).sqrt() < 2.1
                {
                    r = 255;
                    g = 158;
                    b = 181;
                }
                set_px(x, y, r, g, b, 1.0);
            }
        }
    }

    Image::new_owned(rgba, size as u32, size as u32)
}

fn point_hits_pet(nx: f64, ny: f64, dock_open: bool, focus_active: bool) -> bool {
    if !(0.0..=1.0).contains(&nx) || !(0.0..=1.0).contains(&ny) {
        return false;
    }
    // Always keep the top focus timer pill (25:00 ×) directly clickable with zero dead gap!
    if focus_active && (0.16..=0.84).contains(&nx) && (0.0..=0.22).contains(&ny) {
        return true;
    }
    if (0.18..=0.82).contains(&nx) && (0.20..=0.86).contains(&ny) {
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
/// - Smooth 30Hz native window roaming when walking (zero JS IPC spam!)
/// - 85ms calm cursor hit-testing when idle/sleeping (ultra-low CPU!)
/// - Accurate lift-drop detection + magnetic bottom snap!
fn spawn_motion_and_cursor_loop(app: AppHandle, motion: Arc<SharedMotion>) {
    thread::spawn(move || {
        let mut last_ignore: Option<bool> = None;
        let mut last_hover: bool = false;
        let mut walk_frac: f64 = 0.0;
        let mut cursor_check_accum: u64 = 0;

        loop {
            let walking = motion.walk_active.load(Ordering::Relaxed);
            let lifted = motion.is_lifted.load(Ordering::Relaxed);
            let power_save = motion.power_save.load(Ordering::Relaxed);

            let sleep_ms = if walking || lifted {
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

            // 1. Accurate Lift-Drop Detection + Magnetic Bottom Snap
            if lifted {
                let now = now_ms();
                let moved = motion.lift_moved.load(Ordering::Relaxed);
                let since_move = now.saturating_sub(motion.last_move_ms.load(Ordering::Relaxed));
                let since_start = now.saturating_sub(motion.lift_start_ms.load(Ordering::Relaxed));

                let finished = (moved && since_move >= 180) || (!moved && since_start >= 600);
                if finished {
                    motion.is_lifted.store(false, Ordering::Relaxed);
                    let snapped = maybe_magnetic_snap_bottom(&app);
                    let _ = win.emit("pet-dropped", snapped);
                }
                continue;
            }

            // 2. Smooth Rust-Driven Horizontal Roaming (zero JS IPC per step!)
            if walking && !power_save {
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
                            let m_pos = mon.position();
                            let m_size = mon.size();
                            let pad = (12.0 * scale).round() as i32;
                            let min_x = m_pos.x + pad;
                            let max_x = m_pos.x + m_size.width as i32 - size.width as i32 - pad;
                            let next_x = pos.x + step_px;

                            if next_x <= min_x {
                                let _ = win.set_position(PhysicalPosition::new(min_x, pos.y));
                                motion.walk_dir.store(1, Ordering::Relaxed);
                                let _ = win.emit("pet-edge-turn", 1);
                            } else if next_x >= max_x {
                                let _ = win.set_position(PhysicalPosition::new(max_x, pos.y));
                                motion.walk_dir.store(-1, Ordering::Relaxed);
                                let _ = win.emit("pet-edge-turn", -1);
                            } else {
                                let _ = win.set_position(PhysicalPosition::new(next_x, pos.y));
                            }
                        }
                    }
                }
            }

            // 3. Cursor Hit-Testing (~85ms cadence even while walking at 33ms)
            cursor_check_accum += sleep_ms;
            if cursor_check_accum < 80 {
                continue;
            }
            cursor_check_accum = 0;

            if motion.click_through_locked.load(Ordering::Relaxed) {
                if last_ignore != Some(true) {
                    let _ = win.set_ignore_cursor_events(true);
                    last_ignore = Some(true);
                }
                if last_hover {
                    let _ = win.emit("pet-hover", false);
                    last_hover = false;
                }
                continue;
            }

            if motion.overlay_open.load(Ordering::Relaxed) {
                if last_ignore != Some(false) {
                    let _ = win.set_ignore_cursor_events(false);
                    last_ignore = Some(false);
                }
                if !last_hover {
                    let _ = win.emit("pet-hover", true);
                    last_hover = true;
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
            let focus_on = motion.focus_active.load(Ordering::Relaxed);
            let hit = point_hits_pet(nx, ny, last_hover, focus_on);
            let should_ignore = !hit;

            if last_ignore != Some(should_ignore) {
                let _ = win.set_ignore_cursor_events(should_ignore);
                last_ignore = Some(should_ignore);
            }
            if hit != last_hover {
                let _ = win.emit("pet-hover", hit);
                last_hover = hit;
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .invoke_handler(tauri::generate_handler![
            get_initial_config,
            set_walk_state,
            begin_lift,
            show_context_menu,
            set_overlay_open,
            sync_pet_state
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let handle = app.handle().clone();
            let cfg = load_config(&handle);
            let preset = find_preset(&cfg.size_key);

            let motion = Arc::new(SharedMotion {
                overlay_open: AtomicBool::new(false),
                focus_active: AtomicBool::new(false),
                click_through_locked: AtomicBool::new(cfg.click_through_locked),
                walk_active: AtomicBool::new(false),
                walk_dir: AtomicI32::new(1),
                power_save: AtomicBool::new(cfg.power_save),
                is_lifted: AtomicBool::new(false),
                lift_moved: AtomicBool::new(false),
                last_move_ms: AtomicU64::new(0),
                lift_start_ms: AtomicU64::new(0),
            });

            app.manage(AppState {
                config: Mutex::new(cfg.clone()),
                motion: motion.clone(),
                roam_item: Mutex::new(None),
                sound_item: Mutex::new(None),
                power_item: Mutex::new(None),
                pin_item: Mutex::new(None),
                lock_item: Mutex::new(None),
            });

            if let Some(win) = app.get_webview_window("main") {
                let scale = win.scale_factor().unwrap_or(1.0);
                let _ = win.set_size(LogicalSize::new(preset.width as f64, preset.height as f64));

                let pw = (preset.width as f64 * scale).round() as i32;
                let ph = (preset.height as f64 * scale).round() as i32;
                let (x, y) = match (cfg.x, cfg.y) {
                    (Some(sx), Some(sy)) if is_on_any_monitor(&handle, sx, sy, pw, ph) => (sx, sy),
                    _ => default_bottom_right(&handle, preset.width as i32, preset.height as i32),
                };

                let _ = win.set_position(PhysicalPosition::new(x, y));
                let _ = win.set_always_on_top(cfg.always_on_top);
                let _ = win.set_skip_taskbar(true);

                #[cfg(target_os = "macos")]
                let _ = win.set_visible_on_all_workspaces(true);

                if cfg.click_through_locked {
                    let _ = win.set_ignore_cursor_events(true);
                }

                let _ = win.show();

                // Track window movements for exact lift-drop detection + debounced config saving
                let move_handle = handle.clone();
                let move_motion = motion.clone();
                win.on_window_event(move |event| {
                    if let WindowEvent::Moved(pos) = event {
                        if move_motion.is_lifted.load(Ordering::Relaxed) {
                            move_motion.lift_moved.store(true, Ordering::Relaxed);
                            move_motion.last_move_ms.store(now_ms(), Ordering::Relaxed);
                        }
                        // Only save to disk when not mid-walk to avoid disk write churn!
                        if !move_motion.walk_active.load(Ordering::Relaxed) {
                            let st = move_handle.state::<AppState>();
                            if let Ok(mut c) = st.config.lock() {
                                c.x = Some(pos.x);
                                c.y = Some(pos.y);
                                save_config(&move_handle, &c);
                            };
                        }
                    }
                });

                // Handle right-click popup menu selections directly on window
                let menu_handle = handle.clone();
                win.on_menu_event(move |_w, event| {
                    handle_menu_action(&menu_handle, event.id().as_ref());
                });
            }

            // Build Native System Tray Menu
            let (menu, roam_item, sound_item, power_item, pin_item, lock_item, _auto_item) =
                build_pet_menu(&handle, &cfg, true)?;

            {
                let st = app.state::<AppState>();
                if let Ok(mut g) = st.roam_item.lock() { *g = Some(roam_item); };
                if let Ok(mut g) = st.sound_item.lock() { *g = Some(sound_item); };
                if let Ok(mut g) = st.power_item.lock() { *g = Some(power_item); };
                if let Ok(mut g) = st.pin_item.lock() { *g = Some(pin_item); };
                if let Ok(mut g) = st.lock_item.lock() { *g = Some(lock_item); };
            }

            let tray_builder = TrayIconBuilder::with_id("chiikawa-tray")
                .tooltip("原皮吉伊桌宠")
                .menu(&menu)
                .on_menu_event(|app, event| {
                    handle_menu_action(app, event.id().as_ref());
                });

            #[cfg(target_os = "macos")]
            let tray_builder = tray_builder.icon_templated(create_tray_icon());
            #[cfg(not(target_os = "macos"))]
            let tray_builder = tray_builder.icon(create_tray_icon());

            tray_builder.build(app)?;

            spawn_motion_and_cursor_loop(handle, motion);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Chiikawa Pet");
}
