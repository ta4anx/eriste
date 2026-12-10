import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TS9111_MAX_SLOPE_PERCENT,
  calculateRampQualityFromSlope,
  calculateSlopePercentFromDegrees,
} from '../core/scoring';

export type OrientationMode = 'flat' | 'edge_landscape' | 'edge_portrait';

export type SensorPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported';

export type CaptureState = 'idle' | 'sampling' | 'locked';

export interface LockedSlopeMeasurement {
  slopePercent: number;
  angleDegrees: number;
  qualityScore: number;
  isTS9111Compliant: boolean;
  isStable: boolean;
  spreadPercent: number;
  sampleCount: number;
  mode: OrientationMode;
  source: 'sensor' | 'simulation';
  capturedAt: string;
}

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

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Seçilen tutuş pozisyonuna göre DeviceOrientation (beta, gamma) değerlerinden
 * rampa eğim açısını (derece) hesaplar.
 */
export function computeAngleForMode(
  beta: number,
  gamma: number,
  mode: OrientationMode,
): number {
  if (mode === 'flat') {
    // Telefon yüz üstü yatırıldığında z-normalinin yatayla yaptığı gerçek açı
    const bRad = (beta * Math.PI) / 180;
    const gRad = (gamma * Math.PI) / 180;
    const cosTotal = Math.min(
      1,
      Math.max(-1, Math.cos(bRad) * Math.cos(gRad)),
    );
    const totalDeg = (Math.acos(Math.abs(cosTotal)) * 180) / Math.PI;
    return Math.min(45, round1(totalDeg));
  }

  if (mode === 'edge_landscape') {
    // Uzun kenar rampaya oturtulduğunda beta uzun eksen eğimini verir
    return Math.min(45, round1(Math.abs(beta)));
  }

  // Dik tutuşta telefon düşey eksenden sapma açısı (beta 90°'ye yakındır)
  const deviationFromVertical = Math.abs(90 - Math.abs(beta));
  return Math.min(45, round1(deviationFromVertical));
}

export function useInclinometer(initialSlopePercent = 6) {
  const [orientationMode, setOrientationMode] =
    useState<OrientationMode>('flat');
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [simulatedSlopePercent, setSimulatedSlopePercentState] = useState(() =>
    clampSlope(initialSlopePercent),
  );
  const [rawOrientation, setRawOrientation] = useState<{
    beta: number;
    gamma: number;
  } | null>(null);
  const [zeroOffsetDegrees, setZeroOffsetDegrees] = useState(0);
  const [permissionState, setPermissionState] = useState<SensorPermissionState>(
    getInitialPermissionState,
  );

  const [captureState, setCaptureState] = useState<CaptureState>('idle');
  const [captureProgress, setCaptureProgress] = useState(0);
  const [lockedMeasurement, setLockedMeasurement] =
    useState<LockedSlopeMeasurement | null>(null);

  const samplesRef = useRef<number[]>([]);
  const latestSlopeRef = useRef<number>(clampSlope(initialSlopePercent));
  const latestAngleRef = useRef<number>(0);

  const needsPermission = permissionState === 'prompt';
  const hasSensorReading = rawOrientation !== null;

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
      if (
        typeof event.beta !== 'number' ||
        Number.isNaN(event.beta) ||
        typeof event.gamma !== 'number' ||
        Number.isNaN(event.gamma)
      ) {
        return;
      }
      setRawOrientation({
        beta: event.beta,
        gamma: event.gamma,
      });
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isSimulationMode, permissionState]);

  const rawSensorAngleDegrees = useMemo(() => {
    if (!rawOrientation) {
      return null;
    }
    return computeAngleForMode(
      rawOrientation.beta,
      rawOrientation.gamma,
      orientationMode,
    );
  }, [orientationMode, rawOrientation]);

  const activeAngleDegrees = useMemo(() => {
    if (!isSimulationMode && rawSensorAngleDegrees !== null) {
      return round1(Math.abs(rawSensorAngleDegrees - zeroOffsetDegrees));
    }
    const radians = Math.atan(simulatedSlopePercent / 100);
    return round1((radians * 180) / Math.PI);
  }, [
    isSimulationMode,
    rawSensorAngleDegrees,
    simulatedSlopePercent,
    zeroOffsetDegrees,
  ]);

  const activeSlopePercent = useMemo(() => {
    if (isSimulationMode || rawSensorAngleDegrees === null) {
      return simulatedSlopePercent;
    }
    return clampSlope(calculateSlopePercentFromDegrees(activeAngleDegrees));
  }, [
    activeAngleDegrees,
    isSimulationMode,
    rawSensorAngleDegrees,
    simulatedSlopePercent,
  ]);

  useEffect(() => {
    latestSlopeRef.current = activeSlopePercent;
    latestAngleRef.current = activeAngleDegrees;
  }, [activeAngleDegrees, activeSlopePercent]);

  const calibrateZero = useCallback(() => {
    if (rawSensorAngleDegrees !== null && !isSimulationMode) {
      setZeroOffsetDegrees(rawSensorAngleDegrees);
    } else {
      setZeroOffsetDegrees(0);
    }
  }, [isSimulationMode, rawSensorAngleDegrees]);

  const clearCalibration = useCallback(() => {
    setZeroOffsetDegrees(0);
  }, []);

  const resetCapture = useCallback(() => {
    samplesRef.current = [];
    setCaptureProgress(0);
    setCaptureState('idle');
    setLockedMeasurement(null);
  }, []);

  const startGuidedCapture = useCallback(() => {
    samplesRef.current = [latestSlopeRef.current];
    setLockedMeasurement(null);
    setCaptureProgress(10);
    setCaptureState('sampling');
  }, []);

  useEffect(() => {
    if (captureState !== 'sampling') {
      return;
    }

    const totalTicks = 12;
    let tick = 1;

    const timer = window.setInterval(() => {
      tick += 1;
      samplesRef.current.push(latestSlopeRef.current);
      setCaptureProgress(Math.min(100, Math.round((tick / totalTicks) * 100)));

      if (tick >= totalTicks) {
        window.clearInterval(timer);
        const samples = samplesRef.current;
        const avgSlope = clampSlope(
          samples.reduce((sum, val) => sum + val, 0) / samples.length,
        );
        const minSlope = Math.min(...samples);
        const maxSlope = Math.max(...samples);
        const spreadPercent = round1(maxSlope - minSlope);
        const avgAngle = round1(
          (Math.atan(avgSlope / 100) * 180) / Math.PI,
        );

        setLockedMeasurement({
          slopePercent: avgSlope,
          angleDegrees: avgAngle,
          qualityScore: calculateRampQualityFromSlope(avgSlope),
          isTS9111Compliant: avgSlope <= TS9111_MAX_SLOPE_PERCENT,
          isStable: spreadPercent <= 1.2,
          spreadPercent,
          sampleCount: samples.length,
          mode: orientationMode,
          source:
            isSimulationMode || rawSensorAngleDegrees === null
              ? 'simulation'
              : 'sensor',
          capturedAt: new Date().toISOString(),
        });
        setCaptureState('locked');
      }
    }, 110);

    return () => {
      window.clearInterval(timer);
    };
  }, [captureState, isSimulationMode, orientationMode, rawSensorAngleDegrees]);

  const isTS9111Compliant = activeSlopePercent <= TS9111_MAX_SLOPE_PERCENT;
  const rampQualityScore = calculateRampQualityFromSlope(activeSlopePercent);

  return {
    orientationMode,
    setOrientationMode,
    isSimulationMode,
    setIsSimulationMode,
    simulatedSlopePercent,
    setSimulatedSlopePercent,
    activeSlopePercent,
    activeAngleDegrees,
    zeroOffsetDegrees,
    calibrateZero,
    clearCalibration,
    isTS9111Compliant,
    rampQualityScore,
    permissionState,
    needsPermission,
    hasSensorReading,
    requestPermission,
    captureState,
    captureProgress,
    lockedMeasurement,
    startGuidedCapture,
    resetCapture,
  };
}
