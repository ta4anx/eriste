import {
  ClipboardCheck,
  Compass,
  Crosshair,
  List,
  Map as MapIcon,
  Navigation,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddVenueModal } from './components/AddVenueModal';
import { AdminDashboard } from './components/AdminDashboard';
import { AuditModal } from './components/AuditModal';
import { EditVenueModal } from './components/EditVenueModal';
import { ExplorePanel } from './components/ExplorePanel';
import { LegalView } from './components/LegalView';
import { MapView } from './components/MapView';
import { ProfileSelector } from './components/ProfileSelector';
import { SettingsModal } from './components/SettingsModal';
import { VenueDrawer } from './components/VenueDrawer';
import { WelcomeScreen } from './components/WelcomeScreen';
import { PROFILE_META } from './core/labels';
import type { AppMode, FeatureKey, UserProfile } from './core/types';
import { useSettings } from './hooks/useSettings';
import { type CreateVenueInput, useVenues } from './hooks/useVenues';

export function App() {
  const {
    venues,
    hasCustomEdits,
    syncStatus,
    lastSyncedAt,
    refreshVenues,
    confirmFeature,
    updateFeatureAudit,
    addVenue,
    updateVenueDetails,
    addVenueFeedback,
    deleteVenue,
    importVenues,
    exportVenuesJson,
    resetVenues,
  } = useVenues();

  const { settings, updateSetting } = useSettings();

  const [showWelcome, setShowWelcome] = useState(true);
  const [appMode, setAppMode] = useState<AppMode>('explore');
  const [mobileExploreTab, setMobileExploreTab] = useState<'list' | 'map'>(
    'list',
  );
  const [selectedProfile, setSelectedProfile] =
    useState<UserProfile>('wheelchair');
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [auditTarget, setAuditTarget] = useState<{
    venueId: string;
    feature: FeatureKey;
  } | null>(null);
  const [editingVenueId, setEditingVenueId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLegalOpen, setIsLegalOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isFooterVisible, setIsFooterVisible] = useState(true);

  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [draftCoordinates, setDraftCoordinates] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [locationPickError, setLocationPickError] = useState<string | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    window.setTimeout(() => setAnnouncement(message), 40);
  }, []);

  // İpucu göstermeden yalnızca geniş ekranda 'u' tuşuyla Admin & İstatistik panelini aç/kapat
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key.toLowerCase() !== 'u') {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        isSettingsOpen ||
        isLegalOpen ||
        isAddModalOpen ||
        auditTarget !== null ||
        editingVenueId !== null
      ) {
        return;
      }
      event.preventDefault();
      setIsAdminOpen((prev) => !prev);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    auditTarget,
    editingVenueId,
    isAddModalOpen,
    isLegalOpen,
    isSettingsOpen,
  ]);

  const selectedVenue = useMemo(
    () => venues.find((venue) => venue.id === selectedVenueId) ?? null,
    [venues, selectedVenueId],
  );

  const auditVenue = useMemo(
    () =>
      auditTarget
        ? venues.find((venue) => venue.id === auditTarget.venueId) ?? null
        : null,
    [venues, auditTarget],
  );

  const editingVenue = useMemo(
    () =>
      editingVenueId
        ? venues.find((venue) => venue.id === editingVenueId) ?? null
        : null,
    [venues, editingVenueId],
  );

  const handleStartFromWelcome = (profile: UserProfile, mode: AppMode) => {
    setSelectedProfile(profile);
    setAppMode(mode);
    setShowWelcome(false);
    announce(
      `${PROFILE_META[profile].label} profili ve ${mode === 'explore' ? 'Keşfet görünümü' : 'Saha katkısı görünümü'} açıldı.`,
    );
  };

  const handleSelectProfile = (profile: UserProfile) => {
    setSelectedProfile(profile);
    announce(`${PROFILE_META[profile].label} profiline geçildi.`);
  };

  const handleSwitchMode = (nextMode: AppMode) => {
    setAppMode(nextMode);
    if (nextMode === 'explore') {
      setIsPickingLocation(false);
      setDraftCoordinates(null);
    }
    announce(
      nextMode === 'explore'
        ? 'Keşfet görünümüne geçildi. Salt-okunur durum özeti ve liste aktif.'
        : 'Saha katkısı görünümüne geçildi. Denetim ve yeni mekan araçları aktif.',
    );
  };

  const handleSelectVenue = (venueId: string) => {
    setSelectedVenueId(venueId);
    const target = venues.find((v) => v.id === venueId);
    if (target) {
      announce(`${target.name} detayları açıldı.`);
    }
  };

  const handleStartAddVenue = () => {
    setSelectedVenueId(null);
    setDraftCoordinates(null);
    setIsAddModalOpen(false);
    setLocationPickError(null);
    setIsPickingLocation(true);
    announce(
      'Yeni mekan konum seçimi aktif. Haritadan bir nokta seçin veya Konumumu Kullan düğmesine basın.',
    );
  };

  const handleCancelAddVenue = () => {
    setIsPickingLocation(false);
    setDraftCoordinates(null);
    setIsAddModalOpen(false);
    setLocationPickError(null);
  };

  const handlePickLocation = (lat: number, lng: number) => {
    setDraftCoordinates({ lat, lng });
    setIsPickingLocation(false);
    setLocationPickError(null);
    setIsAddModalOpen(true);
  };

  const handleUseGpsForNewVenue = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationPickError(
        'Tarayıcınız konum servisini desteklemiyor; haritaya tıklayarak konum seçebilirsiniz.',
      );
      return;
    }
    setLocationPickError('Konum alınıyor...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handlePickLocation(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocationPickError(
          'GPS izni alınamadı; harita üzerinde bir noktaya tıklayın.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleCreateVenue = (input: CreateVenueInput) => {
    const created = addVenue(input);
    setIsAddModalOpen(false);
    setIsPickingLocation(false);
    setDraftCoordinates(null);
    setSelectedVenueId(created.id);
    announce(`${created.name} haritaya eklendi.`);
  };

  const handleDeleteVenue = (venueId: string) => {
    const removed = venues.find((v) => v.id === venueId);
    deleteVenue(venueId);
    if (selectedVenueId === venueId) {
      setSelectedVenueId(null);
    }
    if (removed) {
      announce(`${removed.name} kaydı silindi.`);
    }
  };

  const isMapVisible = appMode === 'contribute' || mobileExploreTab === 'map';

  return (
    <>
      {/* Ekran Okuyucu Canlı Bildirim Bölgesi */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>

      {showWelcome ? (
        <WelcomeScreen
          venues={venues}
          selectedProfile={selectedProfile}
          initialMode={appMode}
          onStart={handleStartFromWelcome}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenLegal={() => setIsLegalOpen(true)}
        />
      ) : (
        <div className="flex h-screen w-full flex-col overflow-hidden bg-stone-50 text-stone-900 dark:bg-slate-950 dark:text-slate-100">
          <a
            href="#main-workspace"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1200] focus:rounded-md focus:bg-stone-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
          >
            Ana çalışma alanına atla
          </a>

          {/* Üst Bar */}
          <header className="z-[600] border-b border-stone-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900 sm:px-5 sm:py-2.5">
            <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
              {/* Satır 1: Logo + Mod Geçişi + Aksiyonlar (Mobilde tek satırda taşmadan hizalı) */}
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowWelcome(true)}
                  title="Karşılama ekranına dön"
                  className="flex shrink-0 items-center gap-2 rounded-lg text-left transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block text-sm font-bold leading-none tracking-tight text-stone-950 dark:text-white">
                      ERİŞTE
                    </span>
                    <span className="mt-0.5 hidden text-[10px] font-medium text-stone-500 dark:text-slate-400 sm:block">
                      Eskişehir Endeksi
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-1.5">
                  {/* Mod Geçiş Anahtarı */}
                  <nav
                    aria-label="Görünüm modu"
                    className="inline-flex rounded-lg border border-stone-200 bg-stone-100/90 p-0.5 dark:border-slate-800 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      aria-current={appMode === 'explore' ? 'page' : undefined}
                      onClick={() => handleSwitchMode('explore')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:px-2.5 sm:text-xs ${
                        appMode === 'explore'
                          ? 'bg-white text-stone-950 shadow-sm dark:bg-slate-950 dark:text-white'
                          : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <Search className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      <span>Keşfet</span>
                    </button>
                    <button
                      type="button"
                      aria-current={
                        appMode === 'contribute' ? 'page' : undefined
                      }
                      onClick={() => handleSwitchMode('contribute')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:px-2.5 sm:text-xs ${
                        appMode === 'contribute'
                          ? 'bg-white text-stone-950 shadow-sm dark:bg-slate-950 dark:text-white'
                          : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <ClipboardCheck
                        className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                        aria-hidden="true"
                      />
                      <span className="sm:hidden">Katkı</span>
                      <span className="hidden sm:inline">Saha Katkısı</span>
                    </button>
                  </nav>

                  {/* Mobil Sağ Aksiyonlar */}
                  {appMode === 'contribute' && (
                    <button
                      type="button"
                      onClick={handleStartAddVenue}
                      aria-label="Yeni mekan ekle"
                      title="Yeni Mekan Ekle"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-stone-900 px-2 text-xs font-semibold text-white transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-slate-100 dark:text-slate-950 xl:hidden"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Yeni Mekan</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    aria-label="Erişilebilirlik ve demo ayarlarını aç"
                    title="Ayarlar"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 xl:hidden"
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Satır 2: Profil Seçici + Masaüstü Sağ Aksiyonlar */}
              <div className="flex items-center justify-between gap-2.5">
                <ProfileSelector
                  selectedProfile={selectedProfile}
                  onSelectProfile={handleSelectProfile}
                />

                <div className="hidden items-center gap-2 xl:flex">
                  {appMode === 'contribute' && (
                    <button
                      type="button"
                      onClick={handleStartAddVenue}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Yeni Mekan Ekle</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    aria-label="Erişilebilirlik ve demo ayarlarını aç"
                    title="Ayarlar"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Keşfet Modunda Mobil Liste / Harita Sekmesi */}
            {appMode === 'explore' && (
              <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-800 dark:bg-slate-800 md:hidden">
                <button
                  type="button"
                  aria-pressed={mobileExploreTab === 'list'}
                  onClick={() => setMobileExploreTab('list')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1 text-xs font-semibold ${
                    mobileExploreTab === 'list'
                      ? 'bg-white text-stone-950 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-stone-600 dark:text-slate-300'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mekan Listesi</span>
                </button>
                <button
                  type="button"
                  aria-pressed={mobileExploreTab === 'map'}
                  onClick={() => setMobileExploreTab('map')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1 text-xs font-semibold ${
                    mobileExploreTab === 'map'
                      ? 'bg-white text-stone-950 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-stone-600 dark:text-slate-300'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Harita</span>
                </button>
              </div>
            )}
          </header>

          {/* Ana Çalışma Alanı */}
          <main
            id="main-workspace"
            className="relative flex min-h-0 flex-1 flex-col md:flex-row"
          >
            {/* Keşfet Modu Sol Rehber Paneli */}
            {appMode === 'explore' && (
              <div
                className={`min-h-0 flex-1 md:flex-none ${
                  mobileExploreTab === 'list' ? 'flex' : 'hidden md:flex'
                }`}
              >
                <ExplorePanel
                  venues={venues}
                  selectedProfile={selectedProfile}
                  selectedVenueId={selectedVenueId}
                  onSelectVenue={handleSelectVenue}
                />
              </div>
            )}

            {/* Harita Görünümü */}
            <div
              className={`relative min-h-0 flex-1 ${
                appMode === 'explore' && mobileExploreTab === 'list'
                  ? 'hidden md:block'
                  : 'block'
              }`}
            >
              <MapView
                venues={venues}
                selectedProfile={selectedProfile}
                selectedVenueId={selectedVenueId}
                onSelectVenue={handleSelectVenue}
                mode={appMode}
                isVisible={isMapVisible}
                isPickingLocation={isPickingLocation}
                draftCoordinates={draftCoordinates}
                onPickLocation={handlePickLocation}
                darkMode={settings.darkMode}
                colorblindMode={settings.colorblindMode}
              />

              {/* Konum Seçim Modu Çubuğu (Saha Katkısı) */}
              {isPickingLocation && (
                <div className="pointer-events-none absolute inset-x-3 top-3 z-[450] flex justify-center">
                  <div className="pointer-events-auto flex max-w-xl flex-wrap items-center justify-between gap-2.5 rounded-xl border border-stone-900 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur dark:border-slate-300 dark:bg-slate-900/95">
                    <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-slate-100">
                      <Crosshair
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div>
                        <div>Haritada yeni mekanın konumuna tıklayın</div>
                        {locationPickError && (
                          <div className="text-[11px] font-normal text-stone-600 dark:text-slate-300">
                            {locationPickError}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUseGpsForNewVenue}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
                      >
                        <Navigation className="h-3 w-3" aria-hidden="true" />
                        <span>Konumumu Kullan</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelAddVenue}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        <span>İptal</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Saha Katkısı Modunda Yönlendirme İpucu */}
              {appMode === 'contribute' &&
                !selectedVenue &&
                !isPickingLocation && (
                  <div className="pointer-events-none absolute left-14 right-3 top-3 z-[400] hidden md:flex">
                    <div className="pointer-events-auto rounded-lg border border-stone-200 bg-white/95 px-3 py-1.5 text-xs text-stone-700 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
                      Saha teyidi veya sensörlü ölçüm için haritadan bir mekan
                      seçin ya da sağ üstten yeni mekan ekleyin.
                    </div>
                  </div>
                )}
            </div>

            {/* Mekan Detay Çekmecesi */}
            <VenueDrawer
              venue={selectedVenue}
              selectedProfile={selectedProfile}
              mode={appMode}
              autoReadVenue={settings.autoReadVenue}
              onClose={() => setSelectedVenueId(null)}
              onConfirmFeature={confirmFeature}
              onOpenAudit={(venueId, feature) =>
                setAuditTarget({ venueId, feature })
              }
              onEditVenue={(venueId) => setEditingVenueId(venueId)}
              onDeleteVenue={handleDeleteVenue}
              onAddFeedback={addVenueFeedback}
              onAnnounce={announce}
            />
          </main>

          {/* Kapatılabilir KVKK & Şeffaflık Altbilgisi */}
          {isFooterVisible && (
            <footer className="z-[600] border-t border-stone-200 bg-white px-3 py-1.5 text-[11px] text-stone-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="truncate">
                    <strong className="font-semibold text-stone-800 dark:text-slate-200">
                      KVKK &amp; Şeffaflık:
                    </strong>{' '}
                    Kişisel veri tutulmaz; skorlar tahmini endekstir.
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsLegalOpen(true)}
                    className="shrink-0 font-semibold text-stone-900 underline underline-offset-2 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-200 dark:hover:text-blue-400"
                  >
                    Yasal &amp; KVKK Detayı
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFooterVisible(false)}
                  aria-label="KVKK alt bilgi çubuğunu gizle"
                  title="Alan kazanmak için gizle (Ayarlar'dan her zaman erişilebilir)"
                  className="shrink-0 rounded p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </footer>
          )}
        </div>
      )}

      <AuditModal
        venue={auditVenue}
        feature={auditTarget?.feature ?? null}
        onClose={() => setAuditTarget(null)}
        onSave={(venueId, feature, input) => {
          updateFeatureAudit(venueId, feature, input);
          announce('Denetim kaydı güncellendi.');
        }}
      />

      <AddVenueModal
        isOpen={isAddModalOpen}
        coordinates={draftCoordinates}
        selectedProfile={selectedProfile}
        onRepickLocation={() => {
          setIsAddModalOpen(false);
          setIsPickingLocation(true);
        }}
        onUseCurrentLocation={(coords) => setDraftCoordinates(coords)}
        onClose={handleCancelAddVenue}
        onCreate={handleCreateVenue}
      />

      <EditVenueModal
        venue={editingVenue}
        onClose={() => setEditingVenueId(null)}
        onSave={(venueId, input) => {
          updateVenueDetails(venueId, input);
          announce('Mekan bilgileri güncellendi.');
        }}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSetting={updateSetting}
        venues={venues}
        hasCustomEdits={hasCustomEdits}
        onEditVenue={(venueId) => setEditingVenueId(venueId)}
        onDeleteVenue={handleDeleteVenue}
        onExportJson={exportVenuesJson}
        onImportJson={importVenues}
        onResetVenues={() => {
          resetVenues();
          announce('Tüm mekan verileri başlangıç durumuna sıfırlandı.');
        }}
        onOpenLegal={() => setIsLegalOpen(true)}
      />

      <LegalView isOpen={isLegalOpen} onClose={() => setIsLegalOpen(false)} />

      <AdminDashboard
        isOpen={isAdminOpen}
        venues={venues}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        onRefresh={() => {
          void refreshVenues();
        }}
        onClose={() => setIsAdminOpen(false)}
        onInspectVenue={(venueId) => {
          setIsAdminOpen(false);
          setShowWelcome(false);
          setSelectedVenueId(venueId);
          setMobileExploreTab('map');
        }}
        onEditVenue={(venueId) => setEditingVenueId(venueId)}
        onDeleteVenue={handleDeleteVenue}
        onStartAddVenue={() => {
          setShowWelcome(false);
          setAppMode('contribute');
          handleStartAddVenue();
        }}
        onExportJson={exportVenuesJson}
      />
    </>
  );
}

export default App;
