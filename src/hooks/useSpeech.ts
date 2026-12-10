import { useCallback, useEffect, useState } from 'react';
import {
  ELEVATOR_LABEL_META,
  FEATURE_META,
  GUIDE_DOG_META,
  PROFILE_META,
  SCORE_BAND_META,
} from '../core/labels';
import { FEATURE_KEYS } from '../core/scoring';
import type { UserProfile, Venue, VenueScoreResult } from '../core/types';

export function buildVenueSpeechSummary(
  venue: Venue,
  profile: UserProfile,
  scoreResult: VenueScoreResult,
): string {
  const profileLabel = PROFILE_META[profile].label;
  const bandLabel = SCORE_BAND_META[scoreResult.band].label;
  const roundedScore = Math.round(scoreResult.score);
  const roundedConfidence = Math.round(scoreResult.confidencePercent);

  const priorityFeatures = FEATURE_KEYS.filter(
    (k) => scoreResult.breakdown[k].weight > 0,
  ).sort(
    (a, b) => scoreResult.breakdown[b].weight - scoreResult.breakdown[a].weight,
  );

  const availableLabels: string[] = [];
  const missingLabels: string[] = [];

  for (const key of priorityFeatures) {
    const item = scoreResult.breakdown[key];
    if (item.notApplicable) {
      continue;
    }
    const label = FEATURE_META[key].label;
    const audit = venue.features[key];
    if (item.exists) {
      if (key === 'ramp' && typeof audit.measuredSlopePercent === 'number') {
        availableLabels.push(
          `${label} yüzde ${audit.measuredSlopePercent} eğimli`,
        );
      } else if (key === 'elevator' && audit.elevatorLabel) {
        availableLabels.push(
          `${label} ${ELEVATOR_LABEL_META[audit.elevatorLabel].label.split(' ')[0].toLowerCase()} etiketli`,
        );
      } else {
        availableLabels.push(label);
      }
    } else {
      missingLabels.push(label);
    }
  }

  const parts: string[] = [
    `${venue.name}. ${venue.district} bölgesinde ${venue.category}.`,
    `${profileLabel} profili için erişilebilirlik puanı 100 üzerinden ${roundedScore}, ${bandLabel}.`,
    `Veri güncellik güveni yüzde ${roundedConfidence}.`,
  ];

  if (availableLabels.length > 0) {
    parts.push(`Mevcut öncelikli olanaklar: ${availableLabels.join(', ')}.`);
  }
  if (missingLabels.length > 0) {
    parts.push(`Eksik öncelikli olanaklar: ${missingLabels.join(', ')}.`);
  }

  const dogPolicy = venue.guideDogPolicy ?? 'unknown';
  if (dogPolicy !== 'unknown') {
    parts.push(`${GUIDE_DOG_META[dogPolicy].label}.`);
  }

  if (venue.notes) {
    parts.push(`Saha notu: ${venue.notes}`);
  }

  return parts.join(' ');
}

export function useSpeech() {
  const isSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [isSpeaking, setIsSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!isSupported) {
      return;
    }
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported || !text.trim()) {
        return;
      }
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'tr-TR';
      utterance.rate = 0.98;

      const voices = window.speechSynthesis.getVoices();
      const turkishVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith('tr'),
      );
      if (turkishVoice) {
        utterance.voice = turkishVoice;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [isSupported],
  );

  const toggle = useCallback(
    (text: string) => {
      if (isSpeaking) {
        stop();
      } else {
        speak(text);
      }
    },
    [isSpeaking, speak, stop],
  );

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return {
    isSupported,
    isSpeaking,
    speak,
    stop,
    toggle,
  };
}
