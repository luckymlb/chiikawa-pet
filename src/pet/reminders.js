import { getOffworkStatus } from './diary.js';

/**
 * Modular Focus Pomodoro + 45-min Water/Eye-Care Reminder + Off-Work Countdown Controller.
 * Extracted from main.js for clean separation of concerns & desk/roam parity.
 */
export function createRemindersController({
  getState,
  onFocusTick,
  onFocusStart,
  onFocusStop,
  onFocusPauseChange,
  onWaterReminder,
  onOffworkReached,
}) {
  let focusRemainingSec = 0;
  let focusPaused = false;
  let focusInterval = null;
  let waterInterval = null;
  let offworkPoll = null;
  let offworkCelebratedDate = null;

  function formatMmSs(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function startFocus(minutes = 25) {
    const mins = [15, 25, 45].includes(Number(minutes)) ? Number(minutes) : 25;
    focusRemainingSec = mins * 60;
    focusPaused = false;
    onFocusStart?.(mins, formatMmSs(focusRemainingSec));

    clearInterval(focusInterval);
    focusInterval = setInterval(() => {
      if (focusPaused) return;
      focusRemainingSec -= 1;
      onFocusTick?.(focusRemainingSec, formatMmSs(focusRemainingSec));
      if (focusRemainingSec <= 0) {
        stopFocus(true);
      }
    }, 1000);
  }

  function toggleFocusPause() {
    if (focusRemainingSec <= 0) return false;
    focusPaused = !focusPaused;
    onFocusPauseChange?.(focusPaused);
    return focusPaused;
  }

  function stopFocus(completed = false) {
    clearInterval(focusInterval);
    focusInterval = null;
    focusRemainingSec = 0;
    focusPaused = false;
    onFocusStop?.(completed);
  }

  function syncWaterTimer(enabled) {
    clearInterval(waterInterval);
    waterInterval = null;
    if (!enabled) return;
    waterInterval = setInterval(() => {
      const st = getState();
      if (!st.waterReminder || st.powerSave || focusRemainingSec > 0) return;
      onWaterReminder?.();
    }, 45 * 60 * 1000);
  }

  function startOffworkMonitor() {
    clearInterval(offworkPoll);
    offworkPoll = setInterval(() => {
      const st = getState();
      if (!st.offworkTime || st.powerSave) return;
      const ow = getOffworkStatus(st.offworkTime);
      if (!ow || !ow.justReached) return;
      const todayKey = new Date().toDateString();
      if (offworkCelebratedDate === todayKey) return;
      offworkCelebratedDate = todayKey;
      onOffworkReached?.();
    }, 20000);
  }

  function resetOffworkCelebrated() {
    offworkCelebratedDate = null;
  }

  return {
    getFocusRemaining: () => focusRemainingSec,
    isFocusPaused: () => focusPaused,
    isFocusing: () => focusRemainingSec > 0,
    formatMmSs,
    startFocus,
    toggleFocusPause,
    stopFocus,
    syncWaterTimer,
    startOffworkMonitor,
    resetOffworkCelebrated,
  };
}
