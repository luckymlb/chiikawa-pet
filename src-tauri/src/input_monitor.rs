use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use tauri::{AppHandle, Emitter};

/// Cross-platform zero-dependency passive global input monitor for Desk Mode.
/// - Privacy-first: never stores, logs, or buffers text. Strictly maps keydowns
///   to visual keycap labels + left/mid/right keyboard zones while Desk Mode is active.
/// - macOS: uses passive `CGEventTapCreate(ListenOnly)` + `CGEventSourceSecondsSinceLastEventType`.
///   Never crashes if Input Monitoring permission isn't granted yet, and auto-activates
///   within 3s once the user grants permission without restarting!
/// - Windows: uses passive `WH_KEYBOARD_LL` + `WH_MOUSE_LL` + `GetLastInputInfo` (zero permission needed).

#[derive(Clone, serde::Serialize)]
pub struct GlobalKeyPayload {
    pub key: &'static str,
    pub zone: &'static str, // "left" | "mid" | "right"
}

#[derive(Clone, serde::Serialize)]
pub struct GlobalMousePayload {
    pub button: &'static str, // "left" | "right"
}

/// Returns whether passive global keyboard monitoring is currently permitted/active.
pub fn has_input_permission() -> bool {
    #[cfg(target_os = "macos")]
    {
        unsafe { macos::CGPreflightListenEventAccess() }
    }
    #[cfg(target_os = "windows")]
    {
        true
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        false
    }
}

/// Requests macOS Input Monitoring permission and opens the Privacy pane if needed.
pub fn request_input_permission() -> bool {
    #[cfg(target_os = "macos")]
    {
        let granted = unsafe { macos::CGRequestListenEventAccess() };
        if !granted {
            let _ = std::process::Command::new("open")
                .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent")
                .spawn();
        }
        granted
    }
    #[cfg(target_os = "windows")]
    {
        true
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        false
    }
}

/// Returns real OS-level idle seconds since the last keyboard or mouse event
/// (works on BOTH macOS and Windows with zero special permissions!).
pub fn system_idle_seconds() -> f64 {
    #[cfg(target_os = "macos")]
    {
        // kCGEventSourceStateHIDSystemState = 1, kCGAnyInputEventType = u32::MAX
        let secs = unsafe { macos::CGEventSourceSecondsSinceLastEventType(1, u32::MAX) };
        if secs.is_finite() && secs >= 0.0 {
            secs
        } else {
            0.0
        }
    }
    #[cfg(target_os = "windows")]
    {
        windows::get_idle_seconds()
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        0.0
    }
}

pub fn start_global_input_monitor(app: AppHandle, desk_active: Arc<AtomicBool>) {
    #[cfg(target_os = "macos")]
    {
        thread::spawn(move || macos::run_monitor(app, desk_active));
    }
    #[cfg(target_os = "windows")]
    {
        thread::spawn(move || windows::run_monitor(app, desk_active));
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        let _ = (app, desk_active);
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use super::*;
    use std::sync::atomic::{AtomicPtr, AtomicU64};
    use std::time::{Duration, SystemTime, UNIX_EPOCH};

    const K_CG_SESSION_EVENT_TAP: u32 = 1;
    const K_CG_HEAD_INSERT_EVENT_TAP: u32 = 0;
    const K_CG_EVENT_TAP_OPTION_LISTEN_ONLY: u32 = 1;

    const K_CG_EVENT_LEFT_MOUSE_DOWN: u32 = 1;
    const K_CG_EVENT_RIGHT_MOUSE_DOWN: u32 = 3;
    const K_CG_EVENT_KEY_DOWN: u32 = 10;
    const K_CG_EVENT_TAP_DISABLED_BY_TIMEOUT: u32 = 0xFFFFFFFE;
    const K_CG_KEYBOARD_EVENT_AUTOREPEAT: u32 = 8;
    const K_CG_KEYBOARD_EVENT_KEYCODE: u32 = 9;

    type CGEventTapCallBack = unsafe extern "C" fn(
        proxy: *mut c_void,
        event_type: u32,
        event: *mut c_void,
        user_info: *mut c_void,
    ) -> *mut c_void;

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        pub fn CGPreflightListenEventAccess() -> bool;
        pub fn CGRequestListenEventAccess() -> bool;
        pub fn CGEventSourceSecondsSinceLastEventType(state_id: i32, event_type: u32) -> f64;
        fn CGEventTapCreate(
            tap: u32,
            place: u32,
            options: u32,
            events_of_interest: u64,
            callback: CGEventTapCallBack,
            user_info: *mut c_void,
        ) -> *mut c_void;
        fn CGEventTapEnable(tap: *mut c_void, enable: bool);
        fn CGEventGetIntegerValueField(event: *mut c_void, field: u32) -> i64;
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        static kCFRunLoopCommonModes: *const c_void;
        fn CFMachPortCreateRunLoopSource(
            allocator: *const c_void,
            port: *mut c_void,
            order: isize,
        ) -> *mut c_void;
        fn CFRunLoopGetCurrent() -> *mut c_void;
        fn CFRunLoopAddSource(rl: *mut c_void, source: *mut c_void, mode: *const c_void);
        fn CFRunLoopRun();
        fn CFRelease(cf: *const c_void);
    }

    fn now_ms() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0)
    }

    struct TapContext {
        app: AppHandle,
        desk_active: Arc<AtomicBool>,
        tap_port: AtomicPtr<c_void>,
        last_emit_ms: AtomicU64,
        last_mouse_ms: AtomicU64,
    }

    fn map_mac_keycode(code: i64) -> (&'static str, &'static str) {
        match code {
            // Left hand zone
            0 => ("A", "left"),
            1 => ("S", "left"),
            2 => ("D", "left"),
            3 => ("F", "left"),
            6 => ("Z", "left"),
            7 => ("X", "left"),
            8 => ("C", "left"),
            9 => ("V", "left"),
            12 => ("Q", "left"),
            13 => ("W", "left"),
            14 => ("E", "left"),
            15 => ("R", "left"),
            18 => ("1", "left"),
            19 => ("2", "left"),
            20 => ("3", "left"),
            21 => ("4", "left"),
            48 => ("TAB", "left"),
            53 => ("ESC", "left"),
            // Mid zone
            4 => ("H", "mid"),
            5 => ("G", "mid"),
            11 => ("B", "mid"),
            16 => ("Y", "mid"),
            17 => ("T", "mid"),
            22 => ("6", "mid"),
            23 => ("5", "mid"),
            26 => ("7", "mid"),
            45 => ("N", "mid"),
            49 => ("SPACE", "mid"),
            // Right hand zone
            25 => ("9", "right"),
            28 => ("8", "right"),
            29 => ("0", "right"),
            31 => ("O", "right"),
            32 => ("U", "right"),
            34 => ("I", "right"),
            35 => ("P", "right"),
            36 => ("↵", "right"),
            37 => ("L", "right"),
            38 => ("J", "right"),
            40 => ("K", "right"),
            46 => ("M", "right"),
            51 => ("⌫", "right"),
            123 => ("←", "right"),
            124 => ("→", "right"),
            125 => ("↓", "right"),
            126 => ("↑", "right"),
            _ => ("✦", "mid"),
        }
    }

    unsafe extern "C" fn tap_callback(
        _proxy: *mut c_void,
        event_type: u32,
        event: *mut c_void,
        user_info: *mut c_void,
    ) -> *mut c_void {
        if user_info.is_null() {
            return event;
        }
        let ctx = &*(user_info as *const TapContext);

        if event_type == K_CG_EVENT_TAP_DISABLED_BY_TIMEOUT {
            let port = ctx.tap_port.load(Ordering::Relaxed);
            if !port.is_null() {
                CGEventTapEnable(port, true);
            }
            return event;
        }

        if !ctx.desk_active.load(Ordering::Relaxed) {
            return event;
        }

        match event_type {
            K_CG_EVENT_KEY_DOWN => {
                // Throttle rapid OS key-repeat floods (e.g. holding Backspace/Arrow) to protect CPU & IPC
                let is_repeat = CGEventGetIntegerValueField(event, K_CG_KEYBOARD_EVENT_AUTOREPEAT) != 0;
                let now = now_ms();
                let prev = ctx.last_emit_ms.load(Ordering::Relaxed);
                let min_gap = if is_repeat { 115 } else { 42 };
                if now.saturating_sub(prev) < min_gap {
                    return event;
                }
                ctx.last_emit_ms.store(now, Ordering::Relaxed);
                let code = CGEventGetIntegerValueField(event, K_CG_KEYBOARD_EVENT_KEYCODE);
                let (key, zone) = map_mac_keycode(code);
                let _ = ctx
                    .app
                    .emit_to("main", "global-key", GlobalKeyPayload { key, zone });
            }
            K_CG_EVENT_LEFT_MOUSE_DOWN => {
                let now = now_ms();
                let prev = ctx.last_mouse_ms.load(Ordering::Relaxed);
                if now.saturating_sub(prev) < 45 {
                    return event;
                }
                ctx.last_mouse_ms.store(now, Ordering::Relaxed);
                let _ = ctx
                    .app
                    .emit_to("main", "global-mouse", GlobalMousePayload { button: "left" });
            }
            K_CG_EVENT_RIGHT_MOUSE_DOWN => {
                let now = now_ms();
                let prev = ctx.last_mouse_ms.load(Ordering::Relaxed);
                if now.saturating_sub(prev) < 45 {
                    return event;
                }
                ctx.last_mouse_ms.store(now, Ordering::Relaxed);
                let _ = ctx
                    .app
                    .emit_to("main", "global-mouse", GlobalMousePayload { button: "right" });
            }
            _ => {}
        }

        event
    }

    pub fn run_monitor(app: AppHandle, desk_active: Arc<AtomicBool>) {
        // Wait gently until user grants Input Monitoring permission (near-zero CPU, backs off to 10s when not in Desk Mode!)
        loop {
            if unsafe { CGPreflightListenEventAccess() } {
                break;
            }
            let sleep_secs = if desk_active.load(Ordering::Relaxed) { 3 } else { 10 };
            thread::sleep(Duration::from_secs(sleep_secs));
        }

        let mask: u64 = (1u64 << K_CG_EVENT_KEY_DOWN)
            | (1u64 << K_CG_EVENT_LEFT_MOUSE_DOWN)
            | (1u64 << K_CG_EVENT_RIGHT_MOUSE_DOWN);

        let ctx = Box::new(TapContext {
            app: app.clone(),
            desk_active,
            tap_port: AtomicPtr::new(std::ptr::null_mut()),
            last_emit_ms: AtomicU64::new(0),
            last_mouse_ms: AtomicU64::new(0),
        });
        let ctx_ptr = Box::into_raw(ctx);

        unsafe {
            let tap = CGEventTapCreate(
                K_CG_SESSION_EVENT_TAP,
                K_CG_HEAD_INSERT_EVENT_TAP,
                K_CG_EVENT_TAP_OPTION_LISTEN_ONLY,
                mask,
                tap_callback,
                ctx_ptr as *mut c_void,
            );
            if tap.is_null() {
                let _ = Box::from_raw(ctx_ptr);
                return;
            }
            (*ctx_ptr).tap_port.store(tap, Ordering::Relaxed);
            let source = CFMachPortCreateRunLoopSource(std::ptr::null(), tap, 0);
            if source.is_null() {
                CFRelease(tap);
                let _ = Box::from_raw(ctx_ptr);
                return;
            }
            let rl = CFRunLoopGetCurrent();
            CFRunLoopAddSource(rl, source, kCFRunLoopCommonModes);
            CGEventTapEnable(tap, true);
            let _ = app.emit_to("main", "input-permission-changed", true);
            CFRunLoopRun();
        }
    }
}

#[cfg(target_os = "windows")]
mod windows {
    use super::*;
    use std::sync::OnceLock;

    const WH_KEYBOARD_LL: i32 = 13;
    const WH_MOUSE_LL: i32 = 14;
    const WM_KEYDOWN: usize = 0x0100;
    const WM_SYSKEYDOWN: usize = 0x0104;
    const WM_LBUTTONDOWN: usize = 0x0201;
    const WM_RBUTTONDOWN: usize = 0x0204;

    #[repr(C)]
    struct KBDLLHOOKSTRUCT {
        vk_code: u32,
        scan_code: u32,
        flags: u32,
        time: u32,
        dw_extra_info: usize,
    }

    #[repr(C)]
    struct LASTINPUTINFO {
        cb_size: u32,
        dw_time: u32,
    }

    #[repr(C)]
    struct MSG {
        hwnd: *mut c_void,
        message: u32,
        w_param: usize,
        l_param: isize,
        time: u32,
        pt_x: i32,
        pt_y: i32,
    }

    type HookProc = unsafe extern "system" fn(i32, usize, isize) -> isize;

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowsHookExW(
            id_hook: i32,
            lpfn: HookProc,
            hmod: *mut c_void,
            dw_thread_id: u32,
        ) -> *mut c_void;
        fn CallNextHookEx(hhk: *mut c_void, n_code: i32, w_param: usize, l_param: isize) -> isize;
        fn GetMessageW(lp_msg: *mut MSG, hwnd: *mut c_void, min: u32, max: u32) -> i32;
        fn GetLastInputInfo(plii: *mut LASTINPUTINFO) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GetTickCount() -> u32;
    }

    use std::sync::atomic::AtomicU32;
    use std::sync::mpsc::{sync_channel, SyncSender};
    use std::sync::Mutex;

    enum WinInputEvent {
        Key(&'static str, &'static str),
        Mouse(&'static str),
    }

    struct WinContext {
        tx: Mutex<SyncSender<WinInputEvent>>,
        desk_active: Arc<AtomicBool>,
        last_key_ms: AtomicU32,
        last_vk: AtomicU32,
        last_mouse_ms: AtomicU32,
    }

    static WIN_CTX: OnceLock<WinContext> = OnceLock::new();

    pub fn get_idle_seconds() -> f64 {
        let mut lii = LASTINPUTINFO {
            cb_size: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dw_time: 0,
        };
        unsafe {
            if GetLastInputInfo(&mut lii) != 0 {
                let now = GetTickCount();
                let diff = now.wrapping_sub(lii.dw_time);
                return diff as f64 / 1000.0;
            }
        }
        0.0
    }

    fn map_vk(vk: u32) -> (&'static str, &'static str) {
        match vk {
            0x41 => ("A", "left"),
            0x53 => ("S", "left"),
            0x44 => ("D", "left"),
            0x46 => ("F", "left"),
            0x5A => ("Z", "left"),
            0x58 => ("X", "left"),
            0x43 => ("C", "left"),
            0x56 => ("V", "left"),
            0x51 => ("Q", "left"),
            0x57 => ("W", "left"),
            0x45 => ("E", "left"),
            0x52 => ("R", "left"),
            0x31 => ("1", "left"),
            0x32 => ("2", "left"),
            0x33 => ("3", "left"),
            0x34 => ("4", "left"),
            0x09 => ("TAB", "left"),
            0x1B => ("ESC", "left"),
            0x47 => ("G", "mid"),
            0x48 => ("H", "mid"),
            0x54 => ("T", "mid"),
            0x59 => ("Y", "mid"),
            0x42 => ("B", "mid"),
            0x4E => ("N", "mid"),
            0x35 => ("5", "mid"),
            0x36 => ("6", "mid"),
            0x37 => ("7", "mid"),
            0x20 => ("SPACE", "mid"),
            0x55 => ("U", "right"),
            0x49 => ("I", "right"),
            0x4F => ("O", "right"),
            0x50 => ("P", "right"),
            0x4A => ("J", "right"),
            0x4B => ("K", "right"),
            0x4C => ("L", "right"),
            0x4D => ("M", "right"),
            0x38 => ("8", "right"),
            0x39 => ("9", "right"),
            0x30 => ("0", "right"),
            0x0D => ("↵", "right"),
            0x08 => ("⌫", "right"),
            0x25 => ("←", "right"),
            0x26 => ("↑", "right"),
            0x27 => ("→", "right"),
            0x28 => ("↓", "right"),
            _ => ("✦", "mid"),
        }
    }

    unsafe extern "system" fn kb_hook(code: i32, w_param: usize, l_param: isize) -> isize {
        if code >= 0 && (w_param == WM_KEYDOWN || w_param == WM_SYSKEYDOWN) {
            if let Some(ctx) = WIN_CTX.get() {
                if ctx.desk_active.load(Ordering::Relaxed) && l_param != 0 {
                    let info = &*(l_param as *const KBDLLHOOKSTRUCT);
                    let now = info.time;
                    let prev_t = ctx.last_key_ms.load(Ordering::Relaxed);
                    let prev_vk = ctx.last_vk.load(Ordering::Relaxed);
                    let min_gap = if info.vk_code == prev_vk { 115 } else { 42 };
                    if now.wrapping_sub(prev_t) >= min_gap {
                        ctx.last_key_ms.store(now, Ordering::Relaxed);
                        ctx.last_vk.store(info.vk_code, Ordering::Relaxed);
                        let (key, zone) = map_vk(info.vk_code);
                        // Non-blocking try_lock + try_send (<50ns): NEVER block OS input pipeline or trigger LowLevelHooksTimeout!
                        if let Ok(tx) = ctx.tx.try_lock() {
                            let _ = tx.try_send(WinInputEvent::Key(key, zone));
                        }
                    }
                }
            }
        }
        CallNextHookEx(std::ptr::null_mut(), code, w_param, l_param)
    }

    unsafe extern "system" fn mouse_hook(code: i32, w_param: usize, l_param: isize) -> isize {
        if code >= 0 && (w_param == WM_LBUTTONDOWN || w_param == WM_RBUTTONDOWN) {
            if let Some(ctx) = WIN_CTX.get() {
                if ctx.desk_active.load(Ordering::Relaxed) {
                    let now = GetTickCount();
                    let prev_t = ctx.last_mouse_ms.load(Ordering::Relaxed);
                    if now.wrapping_sub(prev_t) >= 45 {
                        ctx.last_mouse_ms.store(now, Ordering::Relaxed);
                        let button = if w_param == WM_LBUTTONDOWN { "left" } else { "right" };
                        if let Ok(tx) = ctx.tx.try_lock() {
                            let _ = tx.try_send(WinInputEvent::Mouse(button));
                        }
                    }
                }
            }
        }
        CallNextHookEx(std::ptr::null_mut(), code, w_param, l_param)
    }

    pub fn run_monitor(app: AppHandle, desk_active: Arc<AtomicBool>) {
        let (tx, rx) = sync_channel::<WinInputEvent>(32);
        let _ = WIN_CTX.set(WinContext {
            tx: Mutex::new(tx),
            desk_active,
            last_key_ms: AtomicU32::new(0),
            last_vk: AtomicU32::new(0),
            last_mouse_ms: AtomicU32::new(0),
        });
        // Dedicated emitter thread keeps WH_KEYBOARD_LL / WH_MOUSE_LL callbacks 100% wait-free!
        thread::spawn(move || {
            for ev in rx {
                match ev {
                    WinInputEvent::Key(key, zone) => {
                        let _ = app.emit_to("main", "global-key", GlobalKeyPayload { key, zone });
                    }
                    WinInputEvent::Mouse(button) => {
                        let _ = app.emit_to("main", "global-mouse", GlobalMousePayload { button });
                    }
                }
            }
        });
        unsafe {
            let _kh = SetWindowsHookExW(WH_KEYBOARD_LL, kb_hook, std::ptr::null_mut(), 0);
            let _mh = SetWindowsHookExW(WH_MOUSE_LL, mouse_hook, std::ptr::null_mut(), 0);
            let mut msg = MSG {
                hwnd: std::ptr::null_mut(),
                message: 0,
                w_param: 0,
                l_param: 0,
                time: 0,
                pt_x: 0,
                pt_y: 0,
            };
            while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {}
        }
    }
}
