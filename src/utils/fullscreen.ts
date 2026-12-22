/**
 * Fullscreen + optional landscape orientation lock helper for mobile & desktop.
 */
export async function toggleAppFullscreen(): Promise<boolean> {
  const doc = document as Document & {
    webkitFullscreenElement?: Element;
    webkitExitFullscreen?: () => Promise<void>;
  };
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void>;
  };

  try {
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
      // Best-effort lock to horizontal landscape on mobile browsers
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (orientation && typeof orientation.lock === 'function') {
          await orientation.lock('landscape');
        }
      } catch {
        // Orientation lock unsupported on iOS Safari / desktop — fail silently
      }
      return true;
    } else {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
      return false;
    }
  } catch {
    return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  }
}

export function isAppFullscreen(): boolean {
  const doc = document as Document & { webkitFullscreenElement?: Element };
  return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
}
