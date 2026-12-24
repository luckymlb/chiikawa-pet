import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';

/**
 * Clean Tauri 2 <-> Web Preview bridge:
 * - Zero-IPC-spam Rust walking (`setWalkState`)
 * - Accurate OS lift-drop + magnetic bottom snap (`beginLift` + `onDropped`)
 * - Native right-click context menu (`showContextMenu`)
 * - Full config hydration (`getInitialConfig`)
 */
export function createDesktopBridge() {
  const isTauri =
    typeof window !== 'undefined' &&
    Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);

  if (!isTauri) {
    return {
      isDesktop: false,
      async getInitialConfig() {
        return null;
      },
      startLiftDrag() {},
      setWalkState() {},
      showContextMenu() {},
      setOverlayOpen() {},
      async openCardPanel() {
        return null;
      },
      async panelReady() {
        return null;
      },
      panelCommitShow() {},
      closeCardPanel() {},
      sendPanelAction() {},
      async cycleSizePreset() {
        return null;
      },
      setDeskMode() {},
      async getInputStatus() {
        return true;
      },
      async requestInputPermission() {
        return true;
      },
      async getSystemIdleSecs() {
        return 0;
      },
      exitApp() {},
      restartApp() {},
      async setAppLang(lang) {
        return lang;
      },
      async toggleBossHide() {
        return false;
      },
      async setClickThrough(enabled) {
        return Boolean(enabled);
      },
      async cycleOpacity() {
        return null;
      },
      async setXmasAmbientOverlay(enabled) {
        return Boolean(enabled);
      },
      async openExternalUrl(url) {
        try {
          window.open(url, '_blank', 'noopener,noreferrer');
          return true;
        } catch {
          return false;
        }
      },
      syncState() {},
      onCommand() {
        return () => {};
      },
      onGlobalKey() {
        return () => {};
      },
      onGlobalMouse() {
        return () => {};
      },
      onInputPermissionChanged() {
        return () => {};
      },
      onHoverChange() {
        return () => {};
      },
      onCursorMove() {
        return () => {};
      },
      onPanelShow() {
        return () => {};
      },
      onPanelAction() {
        return () => {};
      },
      onPanelClosed() {
        return () => {};
      },
      onDropped() {
        return () => {};
      },
      onEdgeTurn() {
        return () => {};
      },
    };
  }

  const appWindow = getCurrentWindow();
  const isWindows =
    typeof navigator !== 'undefined' && /windows/i.test(navigator.userAgent || '');

  const subscribe = (eventName, cb) => {
    let unlistenFn = null;
    listen(eventName, (event) => cb(event.payload))
      .then((fn) => {
        unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      if (unlistenFn) unlistenFn();
    };
  };

  return {
    isDesktop: true,
    async getInitialConfig() {
      try {
        return await invoke('get_initial_config');
      } catch {
        return null;
      }
    },
    startLiftDrag() {
      invoke('begin_lift').catch(() => {});
      // On Windows, Rust drives smooth 60Hz native cursor-delta drag directly (bypassing tao's
      // broken async WM_NCLBUTTONDOWN stack-pointer bug on transparent WebView2 windows!).
      if (!isWindows) {
        appWindow.startDragging().catch(() => {});
      }
    },
    setWalkState(walking, dir) {
      invoke('set_walk_state', {
        walking: Boolean(walking),
        dir: dir < 0 ? -1 : 1,
      }).catch(() => {});
    },
    showContextMenu() {
      invoke('show_context_menu').catch(() => {});
    },
    setOverlayOpen(open) {
      invoke('set_overlay_open', { open: Boolean(open) }).catch(() => {});
    },
    async openCardPanel(card, data = {}) {
      try {
        return await invoke('open_card_panel', { card, data });
      } catch {
        return null;
      }
    },
    async panelReady() {
      try {
        return await invoke('panel_ready');
      } catch {
        return null;
      }
    },
    panelCommitShow() {
      invoke('panel_commit_show').catch(() => {});
    },
    closeCardPanel() {
      invoke('close_card_panel').catch(() => {});
    },
    sendPanelAction(action) {
      invoke('send_panel_action', { action }).catch(() => {});
    },
    async cycleSizePreset() {
      try {
        return await invoke('cycle_size_preset');
      } catch {
        return null;
      }
    },
    setDeskMode(enabled, deskChar = null) {
      invoke('set_desk_mode', {
        enabled: Boolean(enabled),
        deskChar: deskChar || null,
      }).catch(() => {});
    },
    async getInputStatus() {
      try {
        return Boolean(await invoke('get_input_status'));
      } catch {
        return false;
      }
    },
    async requestInputPermission() {
      try {
        return Boolean(await invoke('request_input_permission'));
      } catch {
        return false;
      }
    },
    async getSystemIdleSecs() {
      try {
        return Number(await invoke('get_system_idle_secs')) || 0;
      } catch {
        return 0;
      }
    },
    exitApp() {
      invoke('exit_app').catch(() => {});
    },
    restartApp() {
      invoke('restart_app').catch(() => {});
    },
    async setAppLang(lang) {
      try {
        return await invoke('set_app_lang', { lang: String(lang || 'zh-CN') });
      } catch {
        return null;
      }
    },
    async toggleBossHide() {
      try {
        return Boolean(await invoke('toggle_boss_hide_cmd'));
      } catch {
        return false;
      }
    },
    async setClickThrough(enabled) {
      try {
        return Boolean(await invoke('set_click_through', { enabled: Boolean(enabled) }));
      } catch {
        return false;
      }
    },
    async cycleOpacity() {
      try {
        return await invoke('cycle_opacity');
      } catch {
        return null;
      }
    },
    async setXmasAmbientOverlay(enabled) {
      try {
        return Boolean(await invoke('set_xmas_ambient_overlay', { enabled: Boolean(enabled) }));
      } catch {
        return false;
      }
    },
    async openExternalUrl(url) {
      try {
        return Boolean(await invoke('open_external_url', { url: String(url || '') }));
      } catch {
        return false;
      }
    },
    syncState(patch) {
      invoke('sync_pet_state', { patch }).catch(() => {});
    },
    onCommand(cb) {
      return subscribe('pet-command', (data) => {
        const d = data || {};
        cb(d.cmd, d.payload);
      });
    },
    onGlobalKey(cb) {
      return subscribe('global-key', (data) => {
        if (data) cb(data);
      });
    },
    onGlobalMouse(cb) {
      return subscribe('global-mouse', (data) => {
        if (data) cb(data);
      });
    },
    onInputPermissionChanged(cb) {
      return subscribe('input-permission-changed', (granted) => cb(Boolean(granted)));
    },
    onHoverChange(cb) {
      return subscribe('pet-hover', (val) => cb(Boolean(val)));
    },
    onCursorMove(cb) {
      return subscribe('pet-cursor', (pos) => {
        if (Array.isArray(pos) && pos.length >= 2) {
          cb(Number(pos[0]), Number(pos[1]));
        } else {
          cb(null, null);
        }
      });
    },
    onPanelShow(cb) {
      return subscribe('panel-show', (payload) => cb(payload || {}));
    },
    onPanelAction(cb) {
      return subscribe('panel-action', (payload) => cb(payload || {}));
    },
    onPanelClosed(cb) {
      return subscribe('panel-closed', () => cb());
    },
    onDropped(cb) {
      return subscribe('pet-dropped', (snapped) => cb(Boolean(snapped)));
    },
    onEdgeTurn(cb) {
      return subscribe('pet-edge-turn', (dir) => cb(Number(dir) || 1));
    },
  };
}
