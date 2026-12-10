import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { ESKISEHIR_DISTRICTS, VENUE_CATEGORIES } from '../core/labels';
import type { GuideDogPolicy, Venue } from '../core/types';
import { useDialogFocus } from '../hooks/useDialogFocus';
import type { UpdateVenueDetailsInput } from '../hooks/useVenues';

interface EditVenueModalProps {
  venue: Venue | null;
  onClose: () => void;
  onSave: (venueId: string, input: UpdateVenueDetailsInput) => void;
}

export function EditVenueModal({ venue, onClose, onSave }: EditVenueModalProps) {
  if (!venue) {
    return null;
  }

  return (
    <EditVenueModalContent
      key={venue.id}
      venue={venue}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function EditVenueModalContent({
  venue,
  onClose,
  onSave,
}: {
  venue: Venue;
  onClose: () => void;
  onSave: (venueId: string, input: UpdateVenueDetailsInput) => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, true, onClose);

  const [name, setName] = useState(venue.name);
  const [category, setCategory] = useState(venue.category);
  const [district, setDistrict] = useState(venue.district);
  const [address, setAddress] = useState(venue.address);
  const [guideDogPolicy, setGuideDogPolicy] = useState<GuideDogPolicy>(
    venue.guideDogPolicy ?? 'unknown',
  );
  const [notes, setNotes] = useState(venue.notes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Mekan adı boş bırakılamaz.');
      return;
    }
    onSave(venue.id, {
      name,
      category,
      district,
      address,
      guideDogPolicy,
      notes,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-venue-title"
      className="fixed inset-0 z-[1100] flex items-end justify-center bg-stone-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Kayıt Güncelleme
            </p>
            <h2
              id="edit-venue-title"
              className="mt-0.5 text-base font-bold text-stone-950 dark:text-white"
            >
              Mekan Bilgilerini Düzenle
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Düzenleme penceresini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4"
        >
          <div>
            <label
              htmlFor="edit-venue-name"
              className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
            >
              Mekan Adı *
            </label>
            <input
              id="edit-venue-name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-venue-category"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Kategori
              </label>
              <select
                id="edit-venue-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {VENUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-venue-district"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Bölge / Semt
              </label>
              <select
                id="edit-venue-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {!ESKISEHIR_DISTRICTS.includes(
                  district as (typeof ESKISEHIR_DISTRICTS)[number],
                ) && <option value={district}>{district}</option>}
                {ESKISEHIR_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-venue-address"
              className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
            >
              Adres
            </label>
            <input
              id="edit-venue-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="edit-venue-guidedog"
              className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
            >
              Rehber Köpek Politikası
            </label>
            <select
              id="edit-venue-guidedog"
              value={guideDogPolicy}
              onChange={(e) =>
                setGuideDogPolicy(e.target.value as GuideDogPolicy)
              }
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="unknown">Henüz Teyit Edilmedi</option>
              <option value="welcome">Rehber Köpek Dostu (Kabul Ediliyor)</option>
              <option value="restricted">Kısıtlı / Sorun Bildirildi</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-venue-notes"
              className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
            >
              Saha Notu
            </label>
            <textarea
              id="edit-venue-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-stone-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
            >
              Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
