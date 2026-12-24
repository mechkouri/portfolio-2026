import { images } from '../../data/content';
import { ArrowUpRight } from 'lucide-react';
import { useLang } from '../../i18n/LangProvider';

export function Footer() {
  const { t, content } = useLang();
  const { navLinks, site } = content;
  const contacts = [
    { label: 'GitHub', href: site.github, external: true },
    { label: 'LinkedIn', href: site.linkedin, external: true },
    { label: t.footer.email, href: `mailto:${site.email}`, external: false },
  ];

  return (
    <footer className="relative w-full overflow-clip border-t border-slate-200 bg-slate-100 px-4 pt-14 sm:px-8 lg:px-16">
      <div className="relative mx-auto max-w-7xl">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <a href="#top" aria-label={t.header.backToTopNamed(site.name)} className="inline-flex items-center gap-2.5">
              <span className="flex items-center justify-center rounded-lg bg-slate-900 p-1.5">
                <img src={images.logo} alt="" width={200} height={142} loading="lazy" className="h-5 w-auto brightness-0 invert" />
              </span>
              <span className="font-display text-base font-bold tracking-wide text-slate-900">{site.name}</span>
            </a>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">{t.footer.tagline(site.location)}</p>
          </div>

          <nav aria-label={t.footer.footerNav}>
            <ul className="flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium md:max-w-md md:justify-end">
              {navLinks.map((link) => (
                <li key={link.id}>
                  <a href={`#${link.id}`} className="text-slate-700 transition-colors hover:text-indigo-600">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <ul className="mt-10 flex flex-wrap gap-2.5">
          {contacts.map((c) => (
            <li key={c.label}>
              <a
                href={c.href}
                {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="group inline-flex items-center gap-1.5 rounded-pill border border-slate-300 bg-white px-4 py-2 font-mono text-xs font-semibold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:text-indigo-600 hover:shadow-md hover:shadow-indigo-500/10"
              >
                {c.label}
                <ArrowUpRight aria-hidden="true" size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                {c.external && <span className="sr-only">{t.footer.newTab}</span>}
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 font-mono text-xs text-slate-600 sm:flex-row sm:items-center">
          <p>© 2026 {site.name}</p>
          <p className="flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            <span>
              {t.header.available} · {site.location} · {site.timezone}
            </span>
          </p>
        </div>
      </div>

      {/* Oversized wordmark, fading into the page edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none -mb-[0.16em] pt-6 text-center font-display text-[13vw] leading-none font-black tracking-tighter whitespace-nowrap uppercase select-none [mask-image:linear-gradient(to_bottom,#000_30%,transparent)] min-[1600px]:text-[13rem]"
      >
        <span className="bg-gradient-to-b from-indigo-500/30 to-cyan-400/10 bg-clip-text text-transparent">Mechkouri</span>
      </div>
    </footer>
  );
}
