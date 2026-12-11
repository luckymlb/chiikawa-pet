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
      closeCardPanel() {},
      sendPanelAction() {},
      async cycleSizePreset() {
        return null;
      },
      syncState() {},
      onCommand() {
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
      appWindow.startDragging().catch(() => {});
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
    syncState(patch) {
      invoke('sync_pet_state', { patch }).catch(() => {});
    },
    onCommand(cb) {
      return subscribe('pet-command', (data) => {
        const d = data || {};
        cb(d.cmd, d.payload);
      });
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
