import { useCallback, useEffect, useState } from 'react';

export interface MobileLandscapeState {
  isMobileDevice: boolean;
  isPortraitViewport: boolean;
  isCssRotatedLandscape: boolean;
  isCompactLandscape: boolean;
  isFullscreen: boolean;
  viewportWidth: number;
  viewportHeight: number;
  requestLandscapeFullscreen: () => Promise<void>;
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const maxSide = Math.max(window.innerWidth, window.innerHeight);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );

  // Phones have a short edge <= 560px; tablets/desktops with narrow windows won't falsely rotate unless touch phone
  if (mobileUa && minSide <= 600) return true;
  if ((coarsePointer || hasTouch) && minSide <= 540 && maxSide <= 1050) return true;
  return false;
}

async function tryNativeLandscapeLock(): Promise<boolean> {
  try {
    const orient = screen?.orientation as (ScreenOrientation & { lock?: (mode: string) => Promise<void> }) | undefined;
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
      return true;
    }
  } catch {
    // Browsers frequently block orientation.lock unless in fullscreen or installed PWA
  }
  return false;
}

export function useMobileLandscapeState(): MobileLandscapeState {
  const readSnapshot = useCallback(() => {
    if (typeof window === 'undefined') {
      return {
        isMobileDevice: false,
        isPortraitViewport: false,
        isCssRotatedLandscape: false,
        isCompactLandscape: false,
        isFullscreen: false,
        viewportWidth: 1280,
        viewportHeight: 720,
      };
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = detectMobileDevice();
    const isPortrait = h > w;
    // If on a phone in portrait mode, enforce horizontal layout via 90deg shell rotation
    const isCssRotated = isMobile && isPortrait;
    const effectiveHeight = isCssRotated ? w : h;
    const isCompactLandscape = isMobile || effectiveHeight <= 540;

    return {
      isMobileDevice: isMobile,
      isPortraitViewport: isPortrait,
      isCssRotatedLandscape: isCssRotated,
      isCompactLandscape,
      isFullscreen: Boolean(document.fullscreenElement),
      viewportWidth: isCssRotated ? h : w,
      viewportHeight: isCssRotated ? w : h,
    };
  }, []);

  const [state, setState] = useState(readSnapshot);

  useEffect(() => {
    const sync = () => {
      const next = readSnapshot();
      setState(next);
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.compactLandscape = next.isCompactLandscape ? 'true' : 'false';
        document.documentElement.dataset.cssRotated = next.isCssRotatedLandscape ? 'true' : 'false';
      }
    };

    sync();

    // Attempt native OS orientation lock immediately and on first touch gesture
    void tryNativeLandscapeLock();

    const handleFirstGesture = () => {
      if (detectMobileDevice()) {
        void tryNativeLandscapeLock();
      }
    };

    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
  }, [readSnapshot]);

  const requestLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore if fullscreen denied
    }
    await tryNativeLandscapeLock();
    setState(readSnapshot());
  }, [readSnapshot]);

  return {
    ...state,
    requestLandscapeFullscreen,
  };
}
