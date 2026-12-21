'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';

export interface ProctorOptions {
  active: boolean;
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
  detectMultiScreen: boolean;
  /** When true (e.g. while submitting), nothing is reported. */
  suspendedRef: MutableRefObject<boolean>;
  report: (type: string, detail?: string) => void;
  onFullscreenChange: (isFullscreen: boolean) => void;
}

/**
 * Browser-side anti-cheat. Watches for:
 *  - leaving the tab / switching window (counted as violations on the server)
 *  - leaving fullscreen, a second monitor (counted if the exam enables them)
 *  - copy / paste / right-click / devtools shortcuts (blocked + logged)
 *  - devtools docked open, split-screen resizing, going offline (logged)
 * The server decides what counts and what happens; this hook only reports.
 */
export function useProctor(opts: ProctorOptions) {
  const ref = useRef(opts);
  ref.current = opts;
  const { active, requireFullscreen, blockCopyPaste, detectMultiScreen } = opts;

  useEffect(() => {
    if (!active) return;
    const report = (type: string, detail?: string) => {
      if (!ref.current.suspendedRef.current) ref.current.report(type, detail);
    };

    let blurTimer: ReturnType<typeof setTimeout> | undefined;
    const onVisibility = () => {
      if (document.hidden) report('TAB_HIDDEN', 'The exam tab was hidden (switched tab, minimised or locked screen)');
    };
    const onBlur = () => {
      clearTimeout(blurTimer);
      // wait a moment: switching tabs fires blur + hidden; we only want one event
      blurTimer = setTimeout(() => {
        if (!document.hidden && !document.hasFocus()) report('WINDOW_BLUR', 'Focus moved to another window or app');
      }, 400);
    };
    const onFullscreen = () => {
      const fs = !!document.fullscreenElement;
      ref.current.onFullscreenChange(fs);
      if (requireFullscreen && !fs) report('FULLSCREEN_EXIT', 'Left fullscreen mode');
    };

    const blocker = (type: string, detail?: string) => (e: Event) => {
      if (!blockCopyPaste) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      report(type, detail);
    };
    const onCopy = blocker('COPY_BLOCKED', 'Tried to copy');
    const onCut = blocker('COPY_BLOCKED', 'Tried to cut');
    const onPaste = blocker('PASTE_BLOCKED', 'Tried to paste');
    const onDrop = blocker('PASTE_BLOCKED', 'Tried to drag & drop text');
    const onContext = blocker('CONTEXT_MENU', 'Right-click');

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const devtools = k === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) || (mod && k === 'u');
      const print = mod && (k === 'p' || k === 's');
      if (devtools || print) {
        e.preventDefault();
        e.stopImmediatePropagation();
        report('SHORTCUT_BLOCKED', `${mod ? 'Ctrl+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.key}`);
        return;
      }
      if (blockCopyPaste && ((mod && ['c', 'x', 'v', 'insert'].includes(k)) || (e.shiftKey && k === 'insert'))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        report(k === 'v' || (e.shiftKey && k === 'insert') ? 'PASTE_BLOCKED' : 'COPY_BLOCKED', `Keyboard shortcut ${e.key}`);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') report('PRINT_SCREEN', 'Print Screen key pressed');
    };

    let offlineSince = 0;
    const onOffline = () => {
      offlineSince = Date.now();
    };
    const onOnline = () => {
      if (offlineSince) report('ONLINE', `Was offline for ${Math.round((Date.now() - offlineSince) / 1000)}s`);
      offlineSince = 0;
    };

    // second monitor (Chromium: window.screen.isExtended)
    const scr = window.screen as unknown as {
      isExtended?: boolean;
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    };
    const checkScreens = () => {
      if (detectMultiScreen && scr.isExtended) report('MULTI_SCREEN', 'An extended (second) display is connected');
    };
    checkScreens();
    scr.addEventListener?.('change', checkScreens);

    // devtools docked open / split screen (heuristics, logged only)
    let devtoolsOpen = false;
    let lastSplit = 0;
    const heuristic = setInterval(() => {
      const open = !document.fullscreenElement && (window.outerWidth - window.innerWidth > 170 || window.outerHeight - window.innerHeight > 220);
      if (open && !devtoolsOpen) report('DEVTOOLS_SUSPECTED', 'Browser window size suggests developer tools are open');
      devtoolsOpen = open;
      if (window.innerWidth < screen.availWidth * 0.66 && Date.now() - lastSplit > 30_000) {
        lastSplit = Date.now();
        report('SPLIT_SCREEN', `Window is only ${window.innerWidth}×${window.innerHeight}`);
      }
    }, 3000);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('copy', onCopy, true);
    window.addEventListener('cut', onCut, true);
    window.addEventListener('paste', onPaste, true);
    window.addEventListener('drop', onDrop, true);
    window.addEventListener('contextmenu', onContext, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      clearTimeout(blurTimer);
      clearInterval(heuristic);
      scr.removeEventListener?.('change', checkScreens);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('copy', onCopy, true);
      window.removeEventListener('cut', onCut, true);
      window.removeEventListener('paste', onPaste, true);
      window.removeEventListener('drop', onDrop, true);
      window.removeEventListener('contextmenu', onContext, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [active, requireFullscreen, blockCopyPaste, detectMultiScreen]);
}
