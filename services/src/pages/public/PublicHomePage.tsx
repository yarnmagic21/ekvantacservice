import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  PhoneCall,
  MessageCircle,
  Mail,
  MapPin,
  ShieldCheck,
  Snowflake,
  Building2,
  Wrench,
  Star,
  Globe,
  Menu,
  X,
  QrCode,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { BUSINESS_INFO } from '../../lib/constants';
import type { ServiceCatalogItem } from '../../lib/types';
import { buildWhatsAppLink } from '../../lib/formatters';
import { PublicBookingForm } from '../../components/PublicBookingForm';
import { PublicTrackWidget } from '../../components/PublicTrackWidget';
import { QrBookingCard } from '../../components/QrBookingCard';

interface PublicReview {
  id: string;
  rating: number;
  comments: string | null;
  customer_first_name: string;
  service_type: string;
  area: string;
}

interface PublicCompany {
  business_name?: string;
  parent_company?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  location?: string;
  service_catalog?: ServiceCatalogItem[];
}

export function PublicHomePage() {
  const { t, i18n } = useTranslation();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [company, setCompany] = useState<PublicCompany>({});

  const loadPublicSite = useCallback(async () => {
    const { data } = await supabase.rpc('get_public_site_data');
    if (data?.reviews && Array.isArray(data.reviews)) {
      setReviews(data.reviews as PublicReview[]);
    }
    if (data?.company && typeof data.company === 'object') {
      setCompany(data.company as PublicCompany);
    }
  }, []);

  useEffect(() => {
    loadPublicSite();
    const interval = window.setInterval(loadPublicSite, 20000);
    const onFocus = () => loadPublicSite();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadPublicSite]);

  const liveName = company.business_name || BUSINESS_INFO.name;
  const liveParent = company.parent_company || BUSINESS_INFO.parentCompany;
  const livePhone = company.phone || BUSINESS_INFO.phone;
  const liveWhatsapp = company.whatsapp || BUSINESS_INFO.whatsapp;
  const liveEmail = company.email || BUSINESS_INFO.email;
  const liveLocation = company.location || BUSINESS_INFO.location;

  const toggleLanguage = () => {
    const next = i18n.language === 'hi' ? 'en' : 'hi';
    i18n.changeLanguage(next);
    localStorage.setItem('ekvant_lang', next);
  };

  const faqItems = t('faq.items', { returnObjects: true }) as Array<{ q: string; a: string }>;

  const navLinks = [
    { href: '#home', label: t('nav.home') },
    { href: '#about', label: t('nav.about') },
    { href: '#services', label: t('nav.services') },
    { href: '#book', label: t('nav.book') },
    { href: '#track', label: t('nav.track') },
    { href: '#reviews', label: t('nav.reviews') },
    { href: '#faq', label: t('nav.faq') },
    { href: '#contact', label: t('nav.contact') },
  ];

  return (
    <div className="min-h-screen bg-ekvant-surface text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#home" className="flex items-center gap-3">
            <img src={BUSINESS_INFO.logoPath} alt={BUSINESS_INFO.name} className="h-10 w-auto object-contain sm:h-11" />
          </a>

          <nav className="hidden items-center gap-5 lg:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-xs font-semibold text-slate-700 transition hover:text-ekvant-royal"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-navy hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-ekvant-royal" />
              {i18n.language === 'hi' ? 'English' : 'हिन्दी'}
            </button>
            <Link
              to="/staff/login"
              className="hidden rounded-xl bg-ekvant-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-royal sm:inline-flex"
            >
              {t('nav.staffLogin')}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenu(!mobileMenu)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Toggle Menu"
            >
              {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenu(false)}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-ekvant-surface"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <Link
              to="/staff/login"
              className="mt-3 block rounded-xl bg-ekvant-navy py-2.5 text-center text-xs font-semibold text-white"
            >
              {t('nav.staffLogin')}
            </Link>
          </div>
        )}
      </header>

      {/* 1. HOME / HERO */}
      <section id="home" className="ekvant-gradient relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-ekvant-cyan ring-1 ring-ekvant-cyan/30">
              <ShieldCheck className="h-4 w-4" />
              {t('hero.badge')}
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">{t('hero.title')}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">{t('hero.subtitle')}</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#book"
                className="ekvant-cyan-glow inline-flex items-center gap-2 rounded-xl bg-ekvant-cyan px-5 py-3 text-sm font-bold text-ekvant-navy transition hover:bg-cyan-300"
              >
                {t('hero.bookNow')}
              </a>
              <a
                href="#track"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                {t('hero.trackBooking')}
              </a>
              <a
                href={`tel:${livePhone}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                <PhoneCall className="h-4 w-4 text-ekvant-cyan" />
                {i18n.language === 'hi' ? `कॉल करें ${livePhone}` : `Call ${livePhone}`}
              </a>
              <a
                href={buildWhatsAppLink(liveWhatsapp, 'Hello EKVANT AC SERVICE, I want to book an AC service.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <MessageCircle className="h-4 w-4" />
                {t('hero.whatsappNow')}
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-xs">
              <QrBookingCard />
              <div className="mt-3 text-center">
                <Link
                  to="/book?src=qr"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ekvant-cyan hover:underline"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Open Direct QR Booking Page (/book)
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT US */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2">
              <span className="text-xs font-bold uppercase tracking-widest text-ekvant-royal">
                {BUSINESS_INFO.parentCompany}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-ekvant-navy sm:text-3xl">{t('about.title')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{t('about.body')}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-ekvant-surface p-4">
                <p className="text-2xl font-extrabold text-ekvant-royal">100%</p>
                <p className="mt-1 text-xs font-medium text-slate-600">Verified Booking IDs</p>
              </div>
              <div className="rounded-2xl bg-ekvant-surface p-4">
                <p className="text-2xl font-extrabold text-ekvant-royal">Split &amp; Window</p>
                <p className="mt-1 text-xs font-medium text-slate-600">All Major Brands</p>
              </div>
              <div className="col-span-2 rounded-2xl bg-ekvant-navy p-4 text-white">
                <p className="text-xs font-semibold text-ekvant-cyan">Fast Doorstep AC Service</p>
                <p className="mt-1 text-sm font-bold">Residential &amp; Commercial Specialists</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. OUR SERVICES (NO AC Repairing advertised at launch) */}
      <section id="services" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-ekvant-navy sm:text-3xl">{t('services.title')}</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">{t('services.subtitle')}</p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="inline-flex rounded-2xl bg-ekvant-cyanSoft p-3 text-ekvant-royal">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-ekvant-navy">{t('services.installTitle')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('services.installDesc')}</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="inline-flex rounded-2xl bg-ekvant-cyanSoft p-3 text-ekvant-royal">
              <Snowflake className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-ekvant-navy">{t('services.serviceTitle')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('services.serviceDesc')}</p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="inline-flex rounded-2xl bg-ekvant-cyanSoft p-3 text-ekvant-royal">
              <Building2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-ekvant-navy">{t('services.commercialTitle')}</h3>
            <p className="mt-2 text-sm text-slate-600">{t('services.commercialDesc')}</p>
          </div>
        </div>
      </section>

      {/* 4. BOOK A SERVICE */}
      <section id="book" className="mx-auto max-w-5xl px-4 pb-14 sm:px-6">
        <PublicBookingForm source="website" />
      </section>

      {/* 5. TRACK BOOKING */}
      <section id="track" className="mx-auto max-w-5xl px-4 pb-14 sm:px-6">
        <PublicTrackWidget />
      </section>

      {/* 6. CUSTOMER REVIEWS */}
      <section id="reviews" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <h2 className="text-center text-2xl font-extrabold text-ekvant-navy sm:text-3xl">{t('nav.reviews')}</h2>
        {reviews.length === 0 ? (
          <p className="mt-4 text-center text-sm text-slate-500">
            Verified customer ratings appear here automatically after completed services.
          </p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-amber-400" />
                  ))}
                </div>
                <p className="mt-3 text-sm text-slate-700">
                  {rev.comments || 'Great service experience with EKVANT AC SERVICE.'}
                </p>
                <p className="mt-3 text-xs font-semibold text-ekvant-navy">
                  {rev.customer_first_name} • {rev.area} ({rev.service_type})
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="mx-auto max-w-5xl px-4 pb-14 sm:px-6">
        <h2 className="text-center text-2xl font-extrabold text-ekvant-navy sm:text-3xl">{t('faq.title')}</h2>
        <div className="mt-6 space-y-3">
          {faqItems.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-ekvant-navy sm:text-base">{item.q}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. CONTACT US */}
      <section id="contact" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="ekvant-gradient rounded-3xl p-6 text-white sm:p-10">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ekvant-cyan">Business</p>
              <p className="mt-1 text-lg font-bold">{liveName}</p>
              <p className="text-xs text-slate-300">Powered by {liveParent}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ekvant-cyan">Customer Care &amp; WhatsApp</p>
              <a href={`tel:${livePhone}`} className="mt-1 flex items-center gap-2 text-base font-bold hover:underline">
                <PhoneCall className="h-4 w-4 text-ekvant-cyan" />
                {livePhone}
              </a>
              <a
                href={buildWhatsAppLink(liveWhatsapp)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Chat on WhatsApp ({liveWhatsapp})
              </a>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ekvant-cyan">Official Email</p>
              <a
                href={`mailto:${liveEmail}`}
                className="mt-1 flex items-center gap-2 text-sm font-semibold break-all hover:underline"
              >
                <Mail className="h-4 w-4 shrink-0 text-ekvant-cyan" />
                {liveEmail}
              </a>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ekvant-cyan">Location</p>
              <p className="mt-1 flex items-start gap-2 text-sm font-semibold">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ekvant-cyan" />
                {liveLocation}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9 & 10. PRIVACY POLICY & TERMS AND CONDITIONS */}
      <section id="legal" className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div id="privacy" className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-ekvant-navy">{t('legal.privacyTitle')}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{t('legal.privacyBody')}</p>
          </div>
          <div id="terms" className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-ekvant-navy">{t('legal.termsTitle')}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{t('legal.termsBody')}</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <img src={BUSINESS_INFO.logoPath} alt={BUSINESS_INFO.name} className="h-8 w-auto" />
            <span className="text-xs font-semibold text-ekvant-navy">{BUSINESS_INFO.footerBranding}</span>
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} {BUSINESS_INFO.name} • {BUSINESS_INFO.location} • {t('footer.rights')}
          </p>
        </div>
      </footer>
    </div>
  );
}
