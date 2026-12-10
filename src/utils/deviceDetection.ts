import { useEffect, useState } from 'react';

export type DeviceCategory = 'desktop' | 'tablet' | 'mobile';
export type PlatformReportedDeviceType = 'desktop' | 'tablet' | 'mobile' | null;

export interface DeviceSignals {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly hasCoarsePrimaryPointer: boolean;
  readonly hasNoHoverPrimary: boolean;
  readonly hasFineAnyPointer: boolean;
  readonly hasHoverAnyPointer: boolean;
  readonly platformDeviceType?: PlatformReportedDeviceType;
}

export interface DeviceProfile {
  readonly category: DeviceCategory;
  readonly isTouchPrimary: boolean;
  readonly isMobile: boolean;
  readonly isTablet: boolean;
  readonly isDesktop: boolean;
  readonly isLandscape: boolean;
  readonly isCompactViewport: boolean;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

/**
 * Pure multi-signal device classifier.
 *
 * Deliberately does NOT rely solely on `navigator.maxTouchPoints` or `'ontouchstart' in window`,
 * because modern Windows/Chromebook touchscreen laptops expose touch capabilities while remaining
 * primary desktop pointer/keyboard devices.
 */
export function classifyDeviceProfile(signals: DeviceSignals): DeviceProfile {
  const width = Math.max(1, Math.round(signals.viewportWidth));
  const height = Math.max(1, Math.round(signals.viewportHeight));
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  const isLandscape = width >= height;
  const isCompactViewport = width < 768 || height < 520;

  let category: DeviceCategory;
  if (signals.platformDeviceType === 'mobile') {
    category = 'mobile';
  } else if (signals.platformDeviceType === 'tablet') {
    category = 'tablet';
  } else if (signals.platformDeviceType === 'desktop') {
    category = 'desktop';
  } else {
    const primaryTouchOnly = signals.hasCoarsePrimaryPointer && signals.hasNoHoverPrimary;
    const desktopPointerAvailable = signals.hasFineAnyPointer && signals.hasHoverAnyPointer;

    if (primaryTouchOnly && !desktopPointerAvailable) {
      category = shortSide <= 560 || longSide <= 940 ? 'mobile' : 'tablet';
    } else if (signals.hasCoarsePrimaryPointer && shortSide <= 520 && longSide <= 940) {
      category = 'mobile';
    } else if (signals.hasCoarsePrimaryPointer && !desktopPointerAvailable && shortSide <= 900) {
      category = 'tablet';
    } else {
      category = 'desktop';
    }
  }

  const isTouchPrimary = category === 'mobile' || category === 'tablet';

  return {
    category,
    isTouchPrimary,
    isMobile: category === 'mobile',
    isTablet: category === 'tablet',
    isDesktop: category === 'desktop',
    isLandscape,
    isCompactViewport,
    viewportWidth: width,
    viewportHeight: height,
  };
}

function safeMatchMedia(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch (err) {
    console.warn(`[deviceDetection] matchMedia failed for "${query}".`, err);
    return false;
  }
}

export function detectDeviceProfile(
  platformDeviceType: PlatformReportedDeviceType = null,
): DeviceProfile {
  if (typeof window === 'undefined') {
    return classifyDeviceProfile({
      viewportWidth: 1280,
      viewportHeight: 720,
      hasCoarsePrimaryPointer: false,
      hasNoHoverPrimary: false,
      hasFineAnyPointer: true,
      hasHoverAnyPointer: true,
      platformDeviceType,
    });
  }

  return classifyDeviceProfile({
    viewportWidth: window.innerWidth || 1280,
    viewportHeight: window.innerHeight || 720,
    hasCoarsePrimaryPointer: safeMatchMedia('(pointer: coarse)'),
    hasNoHoverPrimary: safeMatchMedia('(hover: none)'),
    hasFineAnyPointer: safeMatchMedia('(any-pointer: fine)'),
    hasHoverAnyPointer: safeMatchMedia('(any-hover: hover)'),
    platformDeviceType,
  });
}

export function useDeviceProfile(
  platformDeviceType: PlatformReportedDeviceType = null,
): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() =>
    detectDeviceProfile(platformDeviceType),
  );

  useEffect(() => {
    const refresh = () => {
      setProfile(detectDeviceProfile(platformDeviceType));
    };

    refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);

    const mediaQueries: MediaQueryList[] = [];
    if (typeof window.matchMedia === 'function') {
      for (const q of [
        '(pointer: coarse)',
        '(hover: none)',
        '(any-pointer: fine)',
        '(any-hover: hover)',
      ]) {
        try {
          const mq = window.matchMedia(q);
          if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', refresh);
            mediaQueries.push(mq);
          }
        } catch (err) {
          console.warn(`[deviceDetection] Failed to attach media query listener for "${q}".`, err);
        }
      }
    }

    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      for (const mq of mediaQueries) {
        mq.removeEventListener('change', refresh);
      }
    };
  }, [platformDeviceType]);

  return profile;
}
