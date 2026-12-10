import {
  Accessibility,
  FileText,
  Scale,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface LegalViewProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LegalView({ isOpen, onClose }: LegalViewProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, isOpen, onClose);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-[1150] flex items-end justify-center bg-stone-950/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl"
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Yasal Uyumluluk, KVKK &amp; Standartlar
              </p>
              <h2
                id="legal-modal-title"
                className="text-base sm:text-lg font-bold text-stone-950 dark:text-white"
              >
                Şeffaflık, Gizlilik ve Mevzuat Beyanı
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yasal bilgilendirme sayfasını kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* İçerik */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 text-xs sm:text-sm leading-relaxed text-stone-700 dark:text-slate-300">
          {/* 1. KVKK */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-stone-950 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>1. 6698 Sayılı KVKK ve Veri Minimasyonu İlkesi</span>
            </h3>
            <p>
              ERİŞTE platformu, <strong>tasarım gereği gizlilik (Privacy by Design)</strong>{' '}
              yaklaşımıyla çalışır. Uygulamada kullanıcı hesabı, kimlik numarası,
              e-posta, telefon numarası, çerez tabanlı reklam takibi veya sunucu
              taraflı analitik verisi <strong>toplanmaz ve işlenmez</strong>.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>
                Saha teyitleri, yeni eklenen mekanlar, ziyaretçi geri
                bildirimleri ve erişilebilirlik tercihleri (koyu mod, yüksek
                kontrast, TTS) yalnızca kendi tarayıcınızdaki{' '}
                <code>localStorage</code> alanında saklanır.
              </li>
              <li>
                Geri bildirim formunda girilen rumuz alanı isteğe bağlıdır;
                gerçek ad veya kişisel iletişim bilgisi paylaşılmaması önerilir.
              </li>
              <li>
                <strong>Silme / Sıfırlama Hakkı:</strong> Ayarlar menüsündeki{' '}
                <em>Verileri Sıfırla</em> düğmesi veya tarayıcı önbellek
                temizliği ile tüm yerel kayıtlar anında kalıcı olarak
                silinebilir.
              </li>
            </ul>
          </section>

          {/* 2. Sensör & Konum İzinleri */}
          <section className="space-y-2 border-t border-stone-200 pt-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-stone-950 dark:text-white">
              <Smartphone className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <span>2. Cihaz Sensörleri, Konum (GPS) ve Sesli Sentez (TTS)</span>
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>
                <strong>Eğim Sensörü (DeviceOrientation):</strong> Yalnızca siz
                rampa ölçüm aracını açtığınızda cihazınızın eğim açısını
                hesaplamak için anlık olarak okunur; ham sensör verileri
                kaydedilmez veya dışarı aktarılmaz.
              </li>
              <li>
                <strong>Konum Bilgisi (Geolocation API):</strong> Yalnızca yeni
                mekan eklerken <em>&ldquo;Konumumu Kullan&rdquo;</em> butonuna
                tıkladığınızda enlem/boylam bilgisini almak için kullanılır; arka
                planda konum takibi yapılmaz.
              </li>
              <li>
                <strong>Sesli Okuma (Web Speech API):</strong> Cihazınızın yerel
                Türkçe ses sentezleyicisini kullanır; ses kaydı veya mikrofon
                erişimi talep edilmez.
              </li>
            </ul>
          </section>

          {/* 3. Bilgilendirme Amaçlı Endeks & Sorumluluk Sınırı */}
          <section className="space-y-2 border-t border-stone-200 pt-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-stone-950 dark:text-white">
              <FileText className="h-4 w-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>3. Tahmini Endeks Beyanı ve Sorumluluk Sınırı</span>
            </h3>
            <p className="text-xs">
              ERİŞTE üzerinde görüntülenen erişilebilirlik skorları ve veri
              tazeliği yüzdeleri; topluluk gözlemlerine ve sensör ölçümlerine
              dayanan <strong>bilgilendirme amaçlı tahmini endekslerdir</strong>.
              Resmi belediye yapı ruhsatı, TSE Erişilebilirlik Belgesi veya
              hukuki denetim raporu yerine geçmez.
            </p>
            <p className="text-xs">
              <strong>Asansör Güvenliği Uyarısı:</strong> Kırmızı kontrol
              etiketine sahip asansörler teknik mevzuat gereği{' '}
              <em>güvensiz</em> kabul edilir ve kullanılmamalıdır. Mekan
              sahipleri, hatalı veya güncelliğini yitirmiş kayıtların
              iyileştirilmesi için saha teyidi ve düzenleme araçlarıyla verinin
              güncellenmesine katkıda bulunabilir.
            </p>
          </section>

          {/* 4. Mevzuat & Teknik Standart Referansları */}
          <section className="space-y-2 border-t border-stone-200 pt-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-stone-950 dark:text-white">
              <Accessibility className="h-4 w-4 text-stone-700 dark:text-slate-300" aria-hidden="true" />
              <span>4. Referans Alınan Mevzuat ve Teknik Standartlar</span>
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>
                <strong>5378 Sayılı Engelliler Hakkında Kanun:</strong> Kamusal
                alanlarda ve hizmet mekanlarında erişilebilirlik yükümlülüğü ve
                rehber köpeklerin erişim hakkı çerçevesi.
              </li>
              <li>
                <strong>TS 9111 (TSE):</strong> Özürlüler ve Hareket Kısıtlılığı
                Bulunan Kişiler İçin Binalarda Ulaşılabilirlik Gerekleri (rampa
                eğimi &le; %8, engelsiz kapı açıklığı &ge; 90 cm,
                hissedilebilir yüzey ve engelli WC ölçüleri).
              </li>
              <li>
                <strong>W3C WCAG 2.1 Seviye AA:</strong> Klavye ile tam gezinme,
                odak kapanı, ARIA canlı bildirimleri, yüksek kontrast, büyük
                metin ölçeği ve renk körlüğü uyumlu simge kodlaması.
              </li>
              <li>
                <strong>Asansör Periyodik Kontrol Yönetmeliği:</strong> Yeşil,
                Mavi, Sarı ve Kırmızı güvenlik etiketlerinin puanlama modeli.
              </li>
            </ul>
          </section>

          {/* 5. Açık Kaynak ve Harita Lisansları */}
          <section className="space-y-1.5 border-t border-stone-200 pt-4 text-xs dark:border-slate-800">
            <h3 className="text-sm font-bold text-stone-950 dark:text-white">
              5. Açık Veri ve Üçüncü Taraf Harita Lisansları
            </h3>
            <p>
              Harita altlığı <strong>OpenStreetMap</strong> (ODbL lisansı,{' '}
              &copy; OpenStreetMap katkıda bulunanlar) üzerinden sunulmaktadır.
              Arayüzde Leaflet (BSD-2-Clause) ve Lucide Icons (ISC) açık kaynak
              kütüphaneleri kullanılmaktadır.
            </p>
          </section>
        </div>

        {/* Alt Kapat */}
        <div className="flex items-center justify-end border-t border-stone-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-stone-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
          >
            Anladım, Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
