import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BUSINESS_INFO } from '../../lib/constants';
import { PublicTrackWidget } from '../../components/PublicTrackWidget';

export function TrackBookingPage() {
  return (
    <div className="min-h-screen bg-ekvant-surface">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/">
            <img src={BUSINESS_INFO.logoPath} alt={BUSINESS_INFO.name} className="h-9 w-auto" />
          </Link>
          <Link
            to="/book"
            className="rounded-lg bg-ekvant-royal px-3 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
          >
            Book a Service
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ekvant-royal hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <PublicTrackWidget />
      </main>

      <footer className="py-6 text-center text-xs text-slate-500">
        {BUSINESS_INFO.footerBranding} • {BUSINESS_INFO.location}
      </footer>
    </div>
  );
}
