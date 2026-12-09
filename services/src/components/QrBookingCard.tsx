import { QRCodeCanvas } from 'qrcode.react';
import { Download } from 'lucide-react';

export function QrBookingCard({ compact = false }: { compact?: boolean }) {
  const envUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isRealBrowserOrigin = Boolean(
    browserOrigin && !browserOrigin.includes('127.0.0.1') && !browserOrigin.includes('localhost'),
  );

  // On any live hosted domain, ALWAYS encode the exact live domain so QR never hits "Site not found"
  const baseUrl = isRealBrowserOrigin
    ? browserOrigin
    : envUrl || browserOrigin || 'https://ekvantacservice.netlify.app';

  const qrUrl = `${baseUrl.replace(/\/$/, '')}/book?src=qr`;

  const handleDownload = () => {
    const canvas = document.getElementById('ekvant-booking-qr') as HTMLCanvasElement | null;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = 'ekvant-ac-service-booking-qr.png';
    a.click();
  };

  return (
    <div className={`rounded-2xl border border-slate-100 bg-white ${compact ? 'px-5 pb-4 pt-5' : 'p-6'} shadow-[0_10px_24px_rgba(15,23,42,.10)]`}>
      <div className="flex flex-col items-center text-center">
        <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
          <QRCodeCanvas id="ekvant-booking-qr" value={qrUrl} size={compact ? 132 : 168} level="H" includeMargin />
        </div>
        <p className="mt-3 text-sm font-bold text-ekvant-navy">Scan QR to Book AC Service</p>
        <p className="mt-0.5 break-all text-xs text-slate-500">{qrUrl}</p>
        <button
          type="button"
          onClick={handleDownload}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-ekvant-royal px-3 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
        >
          <Download className="h-3.5 w-3.5" />
          Download QR PNG
        </button>
      </div>
    </div>
  );
}
