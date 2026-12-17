import { useCallback, useEffect, useRef, useState } from 'react';

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

/**
 * Provides smoothed device-orientation (gyroscope) tilt values in [-1, 1]
 * for both 3D spatial parallax and hands-free tilt steering in NOID-80.
 * Safely handles iOS 13+ permission prompts inside user gestures.
 */
export function useGyroTilt({ enabled = true, reducedMotion = false } = {}) {
  const isSupported =
    typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const needsExplicitPermission =
    isSupported &&
    typeof window.DeviceOrientationEvent?.requestPermission === 'function';

  const [permissionState, setPermissionState] = useState(() =>
    !isSupported ? 'unsupported' : needsExplicitPermission ? 'prompt' : 'granted'
  );
  const [tiltEnabled, setTiltEnabled] = useState(() => isSupported && !needsExplicitPermission);

  // Normalized smoothed tilt [-1, 1] + raw baseline calibration
  const gyroRef = useRef({
    x: 0,
    y: 0,
    active: false,
    rawGamma: 0,
    rawBeta: 45,
    baseGamma: null,
    baseBeta: null,
  });

  const calibrate = useCallback(() => {
    gyroRef.current.baseGamma = gyroRef.current.rawGamma;
    gyroRef.current.baseBeta = gyroRef.current.rawBeta;
  }, []);

  const requestTiltPermission = useCallback(async () => {
    if (!isSupported) return false;
    if (!needsExplicitPermission) {
      setPermissionState('granted');
      setTiltEnabled(true);
      calibrate();
      return true;
    }

    try {
      const res = await window.DeviceOrientationEvent.requestPermission();
      const granted = res === 'granted';
      setPermissionState(granted ? 'granted' : 'denied');
      setTiltEnabled(granted);
      if (granted) calibrate();
      return granted;
    } catch {
      setPermissionState('denied');
      setTiltEnabled(false);
      return false;
    }
  }, [isSupported, needsExplicitPermission, calibrate]);

  const toggleTilt = useCallback(async () => {
    if (!isSupported) return;
    if (permissionState !== 'granted') {
      await requestTiltPermission();
      return;
    }
    setTiltEnabled((prev) => {
      const next = !prev;
      if (next) calibrate();
      else gyroRef.current.active = false;
      return next;
    });
  }, [isSupported, permissionState, requestTiltPermission, calibrate]);

  useEffect(() => {
    if (!isSupported || !enabled || !tiltEnabled || permissionState !== 'granted' || reducedMotion) {
      gyroRef.current.active = false;
      return undefined;
    }

    const onOrientation = (e) => {
      if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;

      gyroRef.current.rawGamma = e.gamma;
      gyroRef.current.rawBeta = e.beta;

      if (gyroRef.current.baseGamma === null) {
        gyroRef.current.baseGamma = clamp(e.gamma, -20, 20);
        gyroRef.current.baseBeta = clamp(e.beta, 20, 65);
      }

      const dGamma = e.gamma - gyroRef.current.baseGamma;
      const dBeta = e.beta - gyroRef.current.baseBeta;

      const targetX = clamp(dGamma / 26, -1, 1);
      const targetY = clamp(-dBeta / 26, -1, 1);

      // Low-pass smoothing for buttery spatial motion
      gyroRef.current.x += (targetX - gyroRef.current.x) * 0.22;
      gyroRef.current.y += (targetY - gyroRef.current.y) * 0.22;
      gyroRef.current.active = true;
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }, [isSupported, enabled, tiltEnabled, permissionState, reducedMotion]);

  return {
    isSupported,
    needsExplicitPermission,
    permissionState,
    tiltEnabled,
    gyroRef,
    requestTiltPermission,
    toggleTilt,
    calibrate,
  };
}
