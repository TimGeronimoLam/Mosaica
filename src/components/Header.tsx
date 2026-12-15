import type { ReactNode } from 'react';
import { confirmLeave, href, RESTART_EVENT, useRoute } from '../router';
import { LANGS, useI18n } from '../i18n';
import { useMedia } from './ui';
import { IconBook, IconMosaics, IconPlus } from './Icons';
import { Logo } from './Logo';

export { Logo };

export function Header() {
  const route = useRoute();
  const { t, lang, setLang } = useI18n();
  const first = route.segments[0] ?? '';
  const current = LANGS.find((l) => l.value === lang) ?? LANGS[0];
  const next = LANGS[(LANGS.indexOf(current) + 1) % LANGS.length];
  // Phones show only the icons; the name stays for screen readers and comes up as a tooltip.
  const iconsOnly = useMedia('(max-width: 640px)');
  const link = (path: string, icon: ReactNode, label: string, active: boolean) => (
    <a
      className={active ? 'nav-link active' : 'nav-link'}
      href={href(path)}
      aria-current={active ? 'page' : undefined}
      data-tip={iconsOnly ? label : undefined}
      onClick={(e) => {
        // Following the link to the page already open does nothing. The new-mosaic page starts over instead.
        if (window.location.hash === href(path)) {
          e.preventDefault();
          if (path === '/new' && confirmLeave()) window.dispatchEvent(new Event(RESTART_EVENT));
        }
      }}
    >
      {icon}
      <span className="nav-full">{label}</span>
    </a>
  );
  return (
    <header className="header no-print">
      <a className="brand" href={href('/')} aria-label={t.header.home}>
        <Logo size={26} />
        <span className="brand-name">Mosaica</span>
      </a>
      <nav className="nav" aria-label={t.header.main}>
        {link('/', <IconMosaics size={16} />, t.header.mosaics, first === '')}
        {link('/new', <IconPlus size={16} />, t.header.newMosaic, first === 'new' || first === 'edit')}
        {link('/book', <IconBook size={16} />, t.header.book, first === 'book')}
      </nav>
      <div className="lang-switch" role="group" aria-label={t.language}>
        {LANGS.map((l) => (
          <button key={l.value} type="button" lang={l.value} className={l.value === lang ? 'on' : ''} aria-pressed={l.value === lang} data-tip={l.name} onClick={() => setLang(l.value)}>
            {l.label}
          </button>
        ))}
      </div>
      {/* Phones get one button that switches to the other language. */}
      <button type="button" className="lang-toggle" lang={next.value} aria-label={`${t.language}: ${next.name}`} data-tip={next.name} onClick={() => setLang(next.value)}>
        {current.label}
      </button>
    </header>
  );
}
