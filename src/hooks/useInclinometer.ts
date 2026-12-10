import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TS9111_MAX_SLOPE_PERCENT,
  calculateRampQualityFromSlope,
  calculateSlopePercentFromDegrees,
} from '../core/scoring';

export type SensorPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported';

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function getInitialPermissionState(): SensorPermissionState {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return 'unsupported';
  }
  const ctor =
    window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
  if (typeof ctor.requestPermission === 'function') {
    return 'prompt';
  }
  return 'granted';
}

function clampSlope(value: number): number {
  return Math.round(Math.min(20, Math.max(0, value)) * 10) / 10;
}

export function useInclinometer(initialSlopePercent = 6) {
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [simulatedSlopePercent, setSimulatedSlopePercentState] = useState(() =>
    clampSlope(initialSlopePercent),
  );
  const [sensorAngleDegrees, setSensorAngleDegrees] = useState<number | null>(
    null,
  );
  const [permissionState, setPermissionState] = useState<SensorPermissionState>(
    getInitialPermissionState,
  );

  const needsPermission = permissionState === 'prompt';
  const hasSensorReading = sensorAngleDegrees !== null;

  const setSimulatedSlopePercent = useCallback((value: number) => {
    setSimulatedSlopePercentState(clampSlope(value));
  }, []);

  const requestPermission = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      !('DeviceOrientationEvent' in window)
    ) {
      setPermissionState('unsupported');
      return;
    }

    const ctor =
      window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor.requestPermission !== 'function') {
      setPermissionState('granted');
      return;
    }

    try {
      const result = await ctor.requestPermission();
      setPermissionState(result === 'granted' ? 'granted' : 'denied');
    } catch {
      setPermissionState('denied');
    }
  }, []);

  useEffect(() => {
    if (isSimulationMode || permissionState !== 'granted') {
      return;
    }
    if (
      typeof window === 'undefined' ||
      !('DeviceOrientationEvent' in window)
    ) {
      return;
    }

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (typeof event.beta !== 'number' || Number.isNaN(event.beta)) {
        return;
      }
      // Telefon yüzeyi rampaya paralel tutulduğunda beta (-45..45) eğim açısını verir
      const clampedAngle = Math.min(45, Math.abs(event.beta));
      setSensorAngleDegrees(Math.round(clampedAngle * 10) / 10);
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isSimulationMode, permissionState]);

  const activeSlopePercent = useMemo(() => {
    if (isSimulationMode) {
      return simulatedSlopePercent;
    }
    if (sensorAngleDegrees === null) {
      return simulatedSlopePercent;
    }
    return clampSlope(calculateSlopePercentFromDegrees(sensorAngleDegrees));
  }, [isSimulationMode, sensorAngleDegrees, simulatedSlopePercent]);

  const activeAngleDegrees = useMemo(() => {
    if (!isSimulationMode && sensorAngleDegrees !== null) {
      return sensorAngleDegrees;
    }
    const radians = Math.atan(activeSlopePercent / 100);
    return Math.round(((radians * 180) / Math.PI) * 10) / 10;
  }, [activeSlopePercent, isSimulationMode, sensorAngleDegrees]);

  const isTS9111Compliant = activeSlopePercent <= TS9111_MAX_SLOPE_PERCENT;
  const rampQualityScore = calculateRampQualityFromSlope(activeSlopePercent);

  return {
    isSimulationMode,
    setIsSimulationMode,
    simulatedSlopePercent,
    setSimulatedSlopePercent,
    activeSlopePercent,
    activeAngleDegrees,
    isTS9111Compliant,
    rampQualityScore,
    permissionState,
    needsPermission,
    hasSensorReading,
    requestPermission,
  };
}
