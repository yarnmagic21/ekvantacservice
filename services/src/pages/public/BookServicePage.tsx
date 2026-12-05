import { Link, useSearchParams } from 'react-router-dom';
import { PhoneCall, MessageCircle, ArrowLeft } from 'lucide-react';
import { BUSINESS_INFO } from '../../lib/constants';
import { buildWhatsAppLink } from '../../lib/formatters';
import { PublicBookingForm } from '../../components/PublicBookingForm';

export function BookServicePage() {
  const [params] = useSearchParams();
  const source = params.get('src') === 'qr' ? 'qr' : 'website';

  return (
    <div className="min-h-screen bg-ekvant-surface">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={BUSINESS_INFO.logoPath} alt={BUSINESS_INFO.name} className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              className="inline-flex items-center gap-1 rounded-lg bg-ekvant-navy px-3 py-1.5 text-xs font-semibold text-white"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              {BUSINESS_INFO.phone}
            </a>
            <a
              href={buildWhatsAppLink(BUSINESS_INFO.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-ekvant-royal hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <Link to="/track" className="text-xs font-semibold text-ekvant-navy hover:underline">
            Already booked? Track Booking →
          </Link>
        </div>

        <PublicBookingForm source={source} />
      </main>

      <footer className="py-6 text-center text-xs text-slate-500">
        {BUSINESS_INFO.footerBranding} • {BUSINESS_INFO.location}
      </footer>
    </div>
  );
}
