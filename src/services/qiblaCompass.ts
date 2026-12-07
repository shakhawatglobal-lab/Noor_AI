export type CompassPermissionState = 'not_needed' | 'pending' | 'granted' | 'denied';

let cachedPermissionState: CompassPermissionState | null = null;
let inFlightPermissionPromise: Promise<CompassPermissionState> | null = null;

export function getCompassPermissionNeedsGesture(): boolean {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    return false;
  }
  const DO = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<string>;
  };
  return typeof DO.requestPermission === 'function';
}

export function getCachedCompassPermissionState(): CompassPermissionState | null {
  return cachedPermissionState;
}

export function getInFlightCompassPermission(): Promise<CompassPermissionState> | null {
  return inFlightPermissionPromise;
}

/**
 * Requests iOS DeviceOrientation permission synchronously inside a user click/touchend gesture.
 * On Android/Desktop where requestPermission does not exist, immediately resolves to 'not_needed'.
 */
export function primeQiblaCompassPermissionFromGesture(): Promise<CompassPermissionState> {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    cachedPermissionState = 'not_needed';
    return Promise.resolve('not_needed');
  }

  const DO = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<string>;
  };

  if (typeof DO.requestPermission !== 'function') {
    cachedPermissionState = 'not_needed';
    return Promise.resolve('not_needed');
  }

  if (cachedPermissionState === 'granted') {
    return Promise.resolve('granted');
  }

  if (inFlightPermissionPromise) {
    return inFlightPermissionPromise;
  }

  try {
    const req = DO.requestPermission();
    const wrapped = Promise.resolve(req)
      .then((res) => {
        const next: CompassPermissionState = res === 'granted' ? 'granted' : 'denied';
        cachedPermissionState = next;
        return next;
      })
      .catch(() => {
        // NotAllowedError when invoked outside an active iOS click/touchend gesture
        return 'pending' as CompassPermissionState;
      })
      .finally(() => {
        if (inFlightPermissionPromise === wrapped) {
          inFlightPermissionPromise = null;
        }
      });

    inFlightPermissionPromise = wrapped;
    return wrapped;
  } catch {
    return Promise.resolve('pending');
  }
}
