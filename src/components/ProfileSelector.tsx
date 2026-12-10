import { Accessibility, Baby, Eye, PersonStanding } from 'lucide-react';
import { PROFILE_META } from '../core/labels';
import type { UserProfile } from '../core/types';

interface ProfileSelectorProps {
  selectedProfile: UserProfile;
  onSelectProfile: (profile: UserProfile) => void;
}

const PROFILE_OPTIONS: Array<{
  id: UserProfile;
  icon: typeof Accessibility;
}> = [
  { id: 'wheelchair', icon: Accessibility },
  { id: 'vision', icon: Eye },
  { id: 'stroller', icon: Baby },
  { id: 'elderly', icon: PersonStanding },
];

export function ProfileSelector({
  selectedProfile,
  onSelectProfile,
}: ProfileSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Erişilebilirlik profili seçimi"
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 bg-stone-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
    >
      {PROFILE_OPTIONS.map(({ id, icon: Icon }) => {
        const isActive = selectedProfile === id;
        const meta = PROFILE_META[id];

        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelectProfile(id)}
            title={`${meta.label}: ${meta.description}`}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              isActive
                ? 'bg-stone-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950'
                : 'text-stone-700 hover:bg-white/80 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="md:hidden">{meta.shortLabel}</span>
            <span className="hidden md:inline">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
