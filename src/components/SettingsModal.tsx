import {
  Contrast,
  Download,
  Eye,
  Lock,
  MapPin,
  Moon,
  Pencil,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { Venue } from '../core/types';
import { useDialogFocus } from '../hooks/useDialogFocus';
import type { AppSettings } from '../hooks/useSettings';
import { isSeedVenue } from '../hooks/useVenues';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K],
  ) => void;
  venues: Venue[];
  hasCustomEdits: boolean;
  onEditVenue: (venueId: string) => void;
  onDeleteVenue: (venueId: string) => void;
  onExportJson: () => string;
  onImportJson: (
    rawJson: string,
  ) => { ok: true; count: number } | { ok: false; error: string };
  onResetVenues: () => void;
  onOpenLegal: () => void;
}

interface ToggleRowProps {
  icon: typeof Moon;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function SettingToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div>
          <div className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-slate-100">
            {title}
          </div>
          <div className="text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
            {description}
          </div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          checked
            ? 'bg-stone-900 dark:bg-blue-600'
            : 'bg-stone-300 dark:bg-slate-600'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSetting,
  venues,
  hasCustomEdits,
  onEditVenue,
  onDeleteVenue,
  onExportJson,
  onImportJson,
  onResetVenues,
  onOpenLegal,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, isOpen, onClose);

  const [venueQuery, setVenueQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredVenues = useMemo(() => {
    const q = venueQuery.trim().toLowerCase();
    if (!q) {
      return venues;
    }
    return venues.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.district.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q),
    );
  }, [venues, venueQuery]);

  if (!isOpen) {
    return null;
  }

  const handleExport = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eriste-mekanlar-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage({
      type: 'success',
      text: `${venues.length} mekan JSON dosyası olarak indirildi.`,
    });
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    try {
      const content = await file.text();
      const result = onImportJson(content);
      if (result.ok) {
        setStatusMessage({
          type: 'success',
          text: `${result.count} mekan kaydı içe aktarıldı.`,
        });
      } else {
        setStatusMessage({ type: 'error', text: result.error });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Dosya okunurken bir hata oluştu.',
      });
    }
  };

  const handleConfirmReset = () => {
    onResetVenues();
    setConfirmReset(false);
    setConfirmDeleteId(null);
    setStatusMessage({
      type: 'success',
      text: 'Tüm mekanlar ve saha denetimleri başlangıç verisine sıfırlandı.',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-[1050] flex items-end justify-center bg-stone-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl"
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Tercihler &amp; Veri Araçları
            </p>
            <h2
              id="settings-modal-title"
              className="mt-0.5 text-base sm:text-lg font-bold text-stone-950 dark:text-white"
            >
              Erişilebilirlik ve Demo Ayarları
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Ayarlar penceresini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Gövde */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {statusMessage && (
            <div
              role="status"
              className={`rounded-lg border px-3.5 py-2.5 text-xs font-semibold ${
                statusMessage.type === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* 1. Sesli & Görsel Erişilebilirlik */}
          <section aria-label="Görünüm ve sesli erişilebilirlik ayarları">
            <h3 className="border-b border-stone-200 pb-1.5 text-xs font-bold uppercase tracking-wider text-stone-600 dark:border-slate-800 dark:text-slate-400">
              Sesli &amp; Görsel Erişilebilirlik
            </h3>

            <div className="divide-y divide-stone-200 dark:divide-slate-800">
              <SettingToggleRow
                icon={Volume2}
                title="Mekan Seçildiğinde Otomatik Sesli Oku (TTS)"
                description="Bir mekan açıldığında puan, veri güveni ve kritik olanak özetini Türkçe seslendirir."
                checked={settings.autoReadVenue}
                onChange={(val) => onUpdateSetting('autoReadVenue', val)}
              />

              <SettingToggleRow
                icon={Moon}
                title="Koyu Mod (Dark Mode)"
                description="Harita karolarını ve tüm panelleri düşük ışığa uygun koyu temaya geçirir."
                checked={settings.darkMode}
                onChange={(val) => onUpdateSetting('darkMode', val)}
              />

              <SettingToggleRow
                icon={Contrast}
                title="Yüksek Kontrast Modu"
                description="Az gören kullanıcılar için metin kontrastını ve klavye odak halkasını güçlendirir."
                checked={settings.highContrast}
                onChange={(val) => onUpdateSetting('highContrast', val)}
              />

              <SettingToggleRow
                icon={Type}
                title="Büyük Yazı Tipi Ölçeği"
                description="Tüm arayüz yazılarını ve etkileşim alanlarını %12,5 oranında büyütür."
                checked={settings.largeText}
                onChange={(val) => onUpdateSetting('largeText', val)}
              />

              <SettingToggleRow
                icon={Eye}
                title="Renk Körü Dostu Harita Pinleri"
                description="Pinlerde Mavi/Kehribar/Bordo paletiyle birlikte şekil ve sembol (✓, !, ✕) kullanır."
                checked={settings.colorblindMode}
                onChange={(val) => onUpdateSetting('colorblindMode', val)}
              />
            </div>
          </section>

          {/* 2. Mekan Yönetimi */}
          <section
            aria-label="Mekan yönetimi"
            className="space-y-2.5 border-t border-stone-200 pt-4 dark:border-slate-800"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                Kayıtlı Mekan Yönetimi ({venues.length})
              </h3>
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={venueQuery}
                  onChange={(e) => setVenueQuery(e.target.value)}
                  aria-label="Yönetilecek mekanı ara"
                  placeholder="Mekan veya semt ara..."
                  className="w-full rounded-lg border border-stone-300 bg-stone-50 py-1.5 pl-8 pr-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="max-h-52 divide-y divide-stone-200 overflow-y-auto rounded-lg border border-stone-200 dark:divide-slate-800 dark:border-slate-800">
              {filteredVenues.length === 0 ? (
                <p className="py-4 text-center text-xs text-stone-500 dark:text-slate-400">
                  Eşleşen mekan bulunamadı.
                </p>
              ) : (
                filteredVenues.map((venue) => {
                  const isConfirming = confirmDeleteId === venue.id;
                  const readOnlySeed = isSeedVenue(venue.id);
                  return (
                    <div
                      key={venue.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-stone-900 dark:text-slate-100">
                          {venue.name}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {venue.category} • {venue.district}
                          </span>
                        </div>
                      </div>

                      {readOnlySeed ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[10px] font-semibold text-stone-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>Referans (Salt Okunur)</span>
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditVenue(venue.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Düzenle</span>
                          </button>

                          {isConfirming ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteVenue(venue.id);
                                  setConfirmDeleteId(null);
                                  setStatusMessage({
                                    type: 'success',
                                    text: `"${venue.name}" listeden kaldırıldı.`,
                                  });
                                }}
                                className="rounded-md bg-rose-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                              >
                                Onayla
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                Vazgeç
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(venue.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-rose-800 transition hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Sil</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 3. JSON Dışa/İçe Aktar & Sıfırlama */}
          <section
            aria-label="Veri yedekleme ve sıfırlama"
            className="space-y-2.5 border-t border-stone-200 pt-4 dark:border-slate-800"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
              Veri Yedekleme &amp; Sıfırlama
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON Dışa Aktar</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON İçe Aktar</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />

              {confirmReset ? (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 dark:border-rose-800 dark:bg-rose-950/60">
                  <span className="text-[11px] font-semibold text-rose-900 dark:text-rose-200">
                    Başlangıç verisine dönülsün mü?
                  </span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="rounded bg-rose-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                  >
                    Evet, Sıfırla
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-1.5 text-[11px] font-semibold text-stone-700 dark:text-slate-300"
                  >
                    İptal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  disabled={!hasCustomEdits}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verileri Sıfırla</span>
                </button>
              )}
            </div>
          </section>

          {/* 4. Yasal Uyumluluk & KVKK */}
          <section
            aria-label="Yasal uyumluluk ve KVKK"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4 dark:border-slate-800"
          >
            <div className="text-xs text-stone-600 dark:text-slate-400">
              KVKK, cihaz sensör izinleri, TS 9111 ve WCAG 2.1 AA detayları
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yasal, KVKK &amp; Uyumluluk Sayfası</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
