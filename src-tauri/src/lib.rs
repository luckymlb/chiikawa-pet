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

const PANEL_LOGICAL_W: u32 = 232;
const PANEL_LOGICAL_H: u32 = 268;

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
    water_reminder: bool,
    offwork_time: Option<String>, // e.g. Some("18:00")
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
            water_reminder: false, // Off by default (unobtrusive!)
            offwork_time: None,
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

#[derive(Deserialize)]
struct StatePatch {
    roam_enabled: Option<bool>,
    sound_enabled: Option<bool>,
    power_save: Option<bool>,
    focus_active: Option<bool>,
    water_reminder: Option<bool>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    offwork_time: Option<Option<String>>,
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
    if let Some(panel) = app.get_webview_window("panel") {
        let _ = panel.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.emit("panel-closed", serde_json::json!(null));
    }
}

fn apply_size_preset(app: &AppHandle, preset: SizePreset) {
    hide_card_panel_window(app);
    if let Some(win) = app.get_webview_window("main") {
        let old_pos = win.outer_position().ok();
        let old_size = win.outer_size().ok();
        let scale = win.scale_factor().unwrap_or(1.0);

        let _ = win.set_size(LogicalSize::new(preset.width as f64, preset.height as f64));

        if let (Some(pos), Some(sz)) = (old_pos, old_size) {
            let new_pw = (preset.width as f64 * scale).round() as i32;
            let new_ph = (preset.height as f64 * scale).round() as i32;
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
            sync_size_checkmarks(&state, preset.key);
            emit_cmd(app, "size-changed", serde_json::json!(preset.key));
        }
    }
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
    roam: CheckMenuItem<tauri::Wry>,
    sound: CheckMenuItem<tauri::Wry>,
    power: CheckMenuItem<tauri::Wry>,
    water: CheckMenuItem<tauri::Wry>,
    offwork: MenuItem<tauri::Wry>,
    size_small: CheckMenuItem<tauri::Wry>,
    size_medium: CheckMenuItem<tauri::Wry>,
    size_large: CheckMenuItem<tauri::Wry>,
    pin: CheckMenuItem<tauri::Wry>,
    lock: CheckMenuItem<tauri::Wry>,
    autostart: CheckMenuItem<tauri::Wry>,
}

/// Shared native menu builder for System Tray & Right-Click Context Menu.
fn build_pet_menu(
    app: &AppHandle,
    cfg: &PetConfig,
    for_tray: bool,
) -> tauri::Result<(Menu<tauri::Wry>, MenuChecks)> {
    let version_str = env!("CARGO_PKG_VERSION");
    let title_item = MenuItem::with_id(
        app,
        "title",
        format!("✨ 吉伊桌宠 · v{}", version_str),
        false,
        None::<&str>,
    )?;
    let sep1 = PredefinedMenuItem::separator(app)?;

    // Poses submenu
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

    // Treats submenu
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

    // Play & Companion items
    let weed_item = MenuItem::with_id(app, "weed_game", "🌿 一起拔草解压", true, None::<&str>)?;
    let cameo_item = MenuItem::with_id(app, "cameo", "📣 喊小伙伴串门（小八/乌萨奇）", true, None::<&str>)?;
    let decide_item = MenuItem::with_id(app, "decide", "🎲 吉伊帮我做决定", true, None::<&str>)?;
    let fortune_item = MenuItem::with_id(app, "fortune", "🎁 今日欧皇抽签", true, None::<&str>)?;
    let diary_item = MenuItem::with_id(app, "diary", "📓 陪伴小本本 & 今日小事", true, None::<&str>)?;

    // Upgraded Focus Pomodoro submenu (15 / 25 / 45 min)
    let focus_15 = MenuItem::with_id(app, "focus_15", "⏱ 轻度专注 · 15 分钟", true, None::<&str>)?;
    let focus_25 = MenuItem::with_id(app, "focus_25", "⏱ 经典打工 · 25 分钟", true, None::<&str>)?;
    let focus_45 = MenuItem::with_id(app, "focus_45", "⏱ 深度专注 · 45 分钟", true, None::<&str>)?;
    let focus_sub = Submenu::with_items(
        app,
        "📖 一起打工专注钟",
        true,
        &[&focus_15, &focus_25, &focus_45],
    )?;

    // Caring daily reminders submenu (default OFF!)
    let water_item = CheckMenuItem::with_id(
        app,
        "water_reminder",
        "💧 喝水护眼提醒（每45分钟）",
        true,
        cfg.water_reminder,
        None::<&str>,
    )?;
    let offwork_label = match &cfg.offwork_time {
        Some(t) => format!("🌇 下班倒计时（已设 {}）", t),
        None => "🌇 设置下班倒计时…".to_string(),
    };
    let offwork_item = MenuItem::with_id(app, "offwork_setup", offwork_label, true, None::<&str>)?;
    let remind_sub = Submenu::with_items(
        app,
        "⏰ 贴心日常提醒",
        true,
        &[&water_item, &offwork_item],
    )?;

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

    let size_s = CheckMenuItem::with_id(
        app,
        "size_small",
        "迷你 (170px)",
        true,
        cfg.size_key == "small",
        None::<&str>,
    )?;
    let size_m = CheckMenuItem::with_id(
        app,
        "size_medium",
        "经典 (220px)",
        true,
        cfg.size_key != "small" && cfg.size_key != "large",
        None::<&str>,
    )?;
    let size_l = CheckMenuItem::with_id(
        app,
        "size_large",
        "大号 (280px)",
        true,
        cfg.size_key == "large",
        None::<&str>,
    )?;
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
    let whats_new_item = MenuItem::with_id(
        app,
        "whats_new",
        format!("✨ 新版功能导览 (v{})", version_str),
        true,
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
                &weed_item,
                &cameo_item,
                &decide_item,
                &fortune_item,
                &diary_item,
                &focus_sub,
                &remind_sub,
                &sep2,
                &roam_item,
                &sound_item,
                &power_item,
                &size_sub,
                &pin_item,
                &lock_item,
                &autostart_item,
                &whats_new_item,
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
                &weed_item,
                &cameo_item,
                &decide_item,
                &fortune_item,
                &diary_item,
                &focus_sub,
                &remind_sub,
                &sep2,
                &roam_item,
                &sound_item,
                &power_item,
                &size_sub,
                &pin_item,
                &lock_item,
                &whats_new_item,
                &guide_item,
                &reset_pos,
                &sep3,
                &quit_item,
            ],
        )?
    };

    Ok((
        menu,
        MenuChecks {
            roam: roam_item,
            sound: sound_item,
            power: power_item,
            water: water_item,
            offwork: offwork_item,
            size_small: size_s,
            size_medium: size_m,
            size_large: size_l,
            pin: pin_item,
            lock: lock_item,
            autostart: autostart_item,
        },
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
            if let Some(panel) = app.get_webview_window("panel") {
                let _ = panel.set_always_on_top(next);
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
/// NEVER moves or resizes the `main` pet window -> 100% zero flicker!
#[tauri::command]
fn open_card_panel(
    app: AppHandle,
    state: State<'_, AppState>,
    card: String,
    data: serde_json::Value,
) -> String {
    let Some(main_win) = app.get_webview_window("main") else {
        return "left".to_string();
    };
    let Some(panel) = app.get_webview_window("panel") else {
        return "left".to_string();
    };

    state.motion.walk_active.store(false, Ordering::Relaxed);

    let scale = main_win.scale_factor().unwrap_or(1.0);
    let (Ok(main_pos), Ok(main_size)) = (main_win.outer_position(), main_win.outer_size()) else {
        return "left".to_string();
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

    let _ = panel.set_always_on_top(always_on_top);
    let _ = panel.set_size(LogicalSize::new(PANEL_LOGICAL_W as f64, PANEL_LOGICAL_H as f64));
    let _ = panel.set_position(PhysicalPosition::new(px, py));
    let _ = panel.emit(
        "panel-show",
        serde_json::json!({ "card": card, "side": side, "data": data }),
    );
    let _ = panel.show();
    let _ = panel.set_position(PhysicalPosition::new(px, py));
    let _ = panel.set_focus();

    side.to_string()
}

#[tauri::command]
fn close_card_panel(app: AppHandle) {
    hide_card_panel_window(&app);
}

#[tauri::command]
fn send_panel_action(app: AppHandle, action: serde_json::Value) {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.emit("panel-action", action);
    }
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
                Some(t) => format!("🌇 下班倒计时（已设 {}）", t),
                None => "🌇 设置下班倒计时…".to_string(),
            };
            cfg.offwork_time = ow;
            if let Ok(g) = state.offwork_item.lock() {
                if let Some(item) = g.as_ref() {
                    let _ = item.set_text(label);
                }
            };
        }
        save_config(&app, &cfg);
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

fn point_hits_pet(nx: f64, ny: f64, dock_open: bool, focus_active: bool) -> bool {
    if !(0.0..=1.0).contains(&nx) || !(0.0..=1.0).contains(&ny) {
        return false;
    }
    if focus_active && (0.14..=0.86).contains(&nx) && (0.0..=0.22).contains(&ny) {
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
/// - Smooth 30Hz native window roaming within `work_area()` horizontal bounds
/// - Accurate lift-drop detection + flush `work_area()` bottom magnetic snap
/// - 85ms calm cursor hit-testing
fn spawn_motion_and_cursor_loop(app: AppHandle, motion: Arc<SharedMotion>) {
    thread::spawn(move || {
        let mut last_ignore: Option<bool> = None;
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

            let sleep_ms = if walking || lifted || active_hover {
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

            // 1. Accurate Lift-Drop Detection + WorkArea Bottom Magnetic Snap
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

            // 2. Smooth Rust-Driven Horizontal Roaming within `work_area()`
            // Never walk while any popover or side card (`panel`) is open!
            if walking && !power_save && !overlay_open {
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

            // 3. Cursor Hit-Testing (~85ms calm idle, ~33ms smooth when hovering/overlay open)
            cursor_check_accum += sleep_ms;
            let cursor_interval = if active_hover { 30 } else { 80 };
            if cursor_check_accum < cursor_interval {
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
                if last_cursor.is_some() {
                    last_cursor = None;
                    let _ = win.emit("pet-cursor", serde_json::json!(null));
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

            let (hit, should_ignore) = if overlay_open {
                (true, false)
            } else {
                let focus_on = motion.focus_active.load(Ordering::Relaxed);
                let h = point_hits_pet(nx, ny, last_hover, focus_on);
                (h, !h)
            };

            if last_ignore != Some(should_ignore) {
                let _ = win.set_ignore_cursor_events(should_ignore);
                last_ignore = Some(should_ignore);
            }
            if hit != last_hover {
                let _ = win.emit("pet-hover", hit);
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
                        let _ = win.emit(
                            "pet-cursor",
                            serde_json::json!([qx as f64 / 1000.0, qy as f64 / 1000.0]),
                        );
                    }
                    None => {
                        let _ = win.emit("pet-cursor", serde_json::json!(null));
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
                let _ = win.show();
                let _ = win.set_focus();
                emit_cmd(app, "ping-wake", serde_json::json!(null));
            }
        }))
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
            open_card_panel,
            close_card_panel,
            send_panel_action,
            cycle_size_preset,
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

                let move_handle = handle.clone();
                let move_motion = motion.clone();
                win.on_window_event(move |event| {
                    if let WindowEvent::Moved(pos) = event {
                        if move_motion.is_lifted.load(Ordering::Relaxed) {
                            move_motion.lift_moved.store(true, Ordering::Relaxed);
                            move_motion.last_move_ms.store(now_ms(), Ordering::Relaxed);
                        }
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
            }

            if let Some(panel) = app.get_webview_window("panel") {
                let _ = panel.set_always_on_top(cfg.always_on_top);
                let _ = panel.set_skip_taskbar(true);
                #[cfg(target_os = "macos")]
                let _ = panel.set_visible_on_all_workspaces(true);
                let _ = panel.hide();
            }

            // Single global menu event listener handles BOTH the tray menu and
            // right-click popup_menu exactly once (registering both win.on_menu_event
            // and tray.on_menu_event causes every toggle to fire twice!).
            app.on_menu_event(|app, event| {
                handle_menu_action(app, event.id().as_ref());
            });

            let (menu, checks) = build_pet_menu(&handle, &cfg, true)?;
            {
                let st = app.state::<AppState>();
                if let Ok(mut g) = st.roam_item.lock() { *g = Some(checks.roam); };
                if let Ok(mut g) = st.sound_item.lock() { *g = Some(checks.sound); };
                if let Ok(mut g) = st.power_item.lock() { *g = Some(checks.power); };
                if let Ok(mut g) = st.water_item.lock() { *g = Some(checks.water); };
                if let Ok(mut g) = st.offwork_item.lock() { *g = Some(checks.offwork); };
                if let Ok(mut g) = st.size_small_item.lock() { *g = Some(checks.size_small); };
                if let Ok(mut g) = st.size_medium_item.lock() { *g = Some(checks.size_medium); };
                if let Ok(mut g) = st.size_large_item.lock() { *g = Some(checks.size_large); };
                if let Ok(mut g) = st.pin_item.lock() { *g = Some(checks.pin); };
                if let Ok(mut g) = st.lock_item.lock() { *g = Some(checks.lock); };
                if let Ok(mut g) = st.autostart_item.lock() { *g = Some(checks.autostart); };
            }

            let tray_builder = TrayIconBuilder::with_id("chiikawa-tray")
                .tooltip("原皮吉伊桌宠")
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
                        if let Some(win) = tray.app_handle().get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    #[cfg(target_os = "macos")]
                    let _ = (tray, event);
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
