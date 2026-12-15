import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BookRecord, MosaicRecord, PaperSize } from '../types';
import { useMosaics } from '../hooks';
import { deleteBook, getBook, newId, putBook } from '../lib/db';
import { MODES } from '../lib/modes';
import { href, navigate, useLeaveGuard } from '../router';
import { Logo } from './Header';
import { IconArrowLeft, IconBook, IconGrip, IconInfo, IconPlus, IconPrinter, IconSave, IconTrash } from './Icons';
import { moveItem, useSortable } from './Sortable';
import { PrintRoot, PuzzleSheet, Sheet, SheetFooter } from './Sheet';
import { PuzzleSvg, puzzleSummary } from './PuzzleSvg';
import { Segmented, Toggle } from './ui';
import { useT } from '../i18n';

interface BookOptions {
  title: string;
  subtitle: string;
  paper: PaperSize;
  includeSolutions: boolean;
  includeHowTo: boolean;
  includeContents: boolean;
  showRules: boolean;
}

const DEFAULTS: BookOptions = {
  title: '',
  subtitle: '',
  paper: 'A4',
  includeSolutions: true,
  includeHowTo: true,
  includeContents: true,
  showRules: true,
};

/** Options for a new book: the last ones used, so a fresh book starts where the previous one left off. */
function loadOptions(): BookOptions {
  try {
    const raw = localStorage.getItem('mosaica.book');
    const saved = raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<BookOptions>) } : DEFAULTS;
    // The old English default was stored as a real title; clear it so the default follows the language.
    return saved.title === 'My Mosaic Book' ? { ...saved, title: '' } : saved;
  } catch {
    return DEFAULTS;
  }
}

function optionsOf(book: BookRecord): BookOptions {
  const { title, subtitle, paper, includeSolutions, includeHowTo, includeContents, showRules } = book;
  return { title, subtitle, paper, includeSolutions, includeHowTo, includeContents, showRules };
}

/** What a save stores, as a string to compare against. */
const snapshot = (opts: BookOptions, ids: string[]) => JSON.stringify([opts, ids]);

export function BookView({ id, query }: { id: string | null; query: URLSearchParams }) {
  const t = useT();
  const b = t.book;
  const { mosaics, loading: mosaicsLoading } = useMosaics();
  // undefined while a saved book is loading, null for a new (or missing) book.
  const [book, setBook] = useState<BookRecord | null | undefined>(id ? undefined : null);
  const [opts, setOpts] = useState<BookOptions>(() => (id ? DEFAULTS : loadOptions()));
  const [order, setOrder] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [saved, setSaved] = useState<{ opts: BookOptions; ids: string[]; at: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loading = mosaicsLoading || book === undefined;

  useEffect(() => {
    if (!id) return;
    let live = true;
    getBook(id)
      .then((rec) => {
        if (!live) return;
        setBook(rec ?? null);
        if (!rec) {
          setError(b.notFound);
          return;
        }
        setOpts(optionsOf(rec));
        setSaved({ opts: optionsOf(rec), ids: rec.mosaicIds, at: rec.updatedAt });
      })
      .catch((e) => {
        if (!live) return;
        setBook(null);
        setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      live = false;
    };
  }, [id, b.notFound]);

  // A new book remembers its options for next time; a saved book keeps them in the book.
  useEffect(() => {
    if (id) return;
    try {
      localStorage.setItem('mosaica.book', JSON.stringify(opts));
    } catch {
      /* ignore */
    }
  }, [id, opts]);

  // Initial order: a saved book's own order, then the other mosaics oldest first (a book reads chronologically).
  // A new book honours ?ids= from the gallery.
  useEffect(() => {
    if (loading || order) return;
    const all = mosaics
      .slice()
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((m) => m.id);
    if (book) {
      const inBook = book.mosaicIds.filter((mid) => all.includes(mid));
      setOrder([...inBook, ...all.filter((mid) => !inBook.includes(mid))]);
      setSelected(new Set(inBook));
      return;
    }
    setOrder(all);
    const wanted = query.get('ids');
    setSelected(new Set(wanted ? wanted.split(',').filter((mid) => all.includes(mid)) : all));
  }, [loading, mosaics, order, query, book]);

  const byId = useMemo(() => new Map(mosaics.map((m) => [m.id, m])), [mosaics]);
  const chosen: MosaicRecord[] = useMemo(
    () => (order ?? []).filter((id) => selected?.has(id)).map((id) => byId.get(id)!).filter(Boolean),
    [order, selected, byId],
  );

  const chosenIds = useMemo(() => chosen.map((c) => c.id), [chosen]);
  // Mosaics deleted since the last save drop out of the book without counting as a change.
  const dirty = !saved || snapshot(saved.opts, saved.ids.filter((mid) => byId.has(mid))) !== snapshot(opts, chosenIds);

  const deleted = useRef(false);
  // The save being written, so a second one waits for it instead of being dropped.
  const inFlight = useRef<Promise<void> | null>(null);

  const write = useCallback(async () => {
    const now = Date.now();
    const rec: BookRecord = { ...opts, id: book?.id ?? newId(), mosaicIds: chosenIds, createdAt: book?.createdAt ?? now, updatedAt: now };
    await putBook(rec);
    setBook(rec);
    setSaved({ opts, ids: chosenIds, at: now });
    setError(null);
    if (!id) navigate(`/book/${rec.id}`, { force: true });
  }, [opts, book, chosenIds, id]);

  const save = useCallback(async () => {
    if (loading || inFlight.current || deleted.current || (id && !book)) return;
    setSaving(true);
    const run = write()
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => {
        inFlight.current = null;
        setSaving(false);
      });
    inFlight.current = run;
    await run;
  }, [loading, id, book, write]);

  const autosave = useRef(0);
  const remove = async () => {
    if (!book || !window.confirm(b.confirmDelete(book.title || b.defaultTitle))) return;
    // No save may land after the delete and bring the book back.
    deleted.current = true;
    window.clearTimeout(autosave.current);
    await inFlight.current;
    try {
      await deleteBook(book.id);
    } catch (e) {
      deleted.current = false;
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    navigate('/', { force: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  // A saved book keeps itself up to date; only a new one waits for "Save book".
  useEffect(() => {
    if (!book || !dirty || saving) return;
    autosave.current = window.setTimeout(() => void save(), 600);
    return () => window.clearTimeout(autosave.current);
  }, [book, dirty, saving, save]);

  // Leaving a saved book within the autosave delay saves at once; closing the tab asks.
  const flush = useRef<(() => Promise<void>) | null>(null);
  // The latest changes are written even when a save is still running: they wait for it.
  flush.current = id && book && dirty ? write : null;
  useEffect(
    () => () => {
      const run = flush.current;
      if (!run) return;
      void (inFlight.current ?? Promise.resolve())
        .then(() => (deleted.current ? undefined : run()))
        .catch(() => {
          /* The page is gone; nothing to show the error on. */
        });
    },
    [],
  );
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (book && dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [book, dirty]);

  // A new book's options are remembered anyway; only a changed selection or order would be lost.
  const [startIds, setStartIds] = useState<string | null>(null);
  useEffect(() => {
    if (!book && order && selected && startIds === null) setStartIds(chosenIds.join());
  }, [book, order, selected, startIds, chosenIds]);
  useLeaveGuard(!book && startIds !== null && chosenIds.join() !== startIds ? t.unsavedLeave : null);

  const set = <K extends keyof BookOptions>(k: K, v: BookOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const sortable = useSortable(order?.length ?? 0, (from, to) => setOrder((o) => (o ? moveItem(o, from, to) : o)));
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const modesUsed = MODES.filter((m) => chosen.some((c) => c.mode === m.id));

  // Page numbering: cover is page 1 (unnumbered), then front matter, puzzles, solutions.
  let page = 1;
  const frontPages: React.ReactNode[] = [];
  if (opts.includeHowTo && modesUsed.length) {
    page++;
    frontPages.push(
      <Sheet key="howto" className="text-sheet">
        <div className="sheet-head">
          <h2 className="sheet-title">{t.sheet.howToPlay}</h2>
        </div>
        <div className="sheet-body text-body">
          {modesUsed.map((m) => (
            <div key={m.id} className="howto-entry">
              <h3>{t.modes[m.id].name}</h3>
              <p>{t.modes[m.id].rules}</p>
            </div>
          ))}
        </div>
        <SheetFooter page={page} />
      </Sheet>,
    );
  }
  if (opts.includeContents && chosen.length) {
    page++;
    frontPages.push(
      <Sheet key="contents" className="text-sheet">
        <div className="sheet-head">
          <h2 className="sheet-title">{t.sheet.contents}</h2>
        </div>
        <div className="sheet-body text-body">
          <ol className="contents-list">
            {chosen.map((c, i) => (
              <li key={c.id}>
                <span className="contents-title">
                  {c.title || t.untitled} <em>{t.modes[c.mode].name}</em>
                </span>
                <span className="contents-dots" />
                <span className="contents-page">{page + 1 + i}</span>
              </li>
            ))}
          </ol>
        </div>
        <SheetFooter page={page} />
      </Sheet>,
    );
  }
  const firstPuzzlePage = page + 1;
  const puzzlePages = chosen.map((c, i) => <PuzzleSheet key={c.id} record={c} number={i + 1} solution={false} showRules={opts.showRules} page={firstPuzzlePage + i} />);
  page = firstPuzzlePage + chosen.length - 1;

  const solutionPages: React.ReactNode[] = [];
  if (opts.includeSolutions) {
    for (let i = 0; i < chosen.length; i += 2) {
      page++;
      const pair = chosen.slice(i, i + 2);
      solutionPages.push(
        <Sheet key={`sol-${i}`} className="solution-sheet">
          <div className="sheet-head">
            <h2 className="sheet-title">{t.sheet.solutions}</h2>
          </div>
          <div className="sheet-body solutions-grid">
            {pair.map((c, k) => (
              <div key={c.id} className="solution-cell">
                <div className="solution-label">
                  <span className="sheet-number small">{i + k + 1}</span> {c.title || t.untitled} <span className="sheet-meta">{puzzleSummary(c.puzzle, t)}</span>
                </div>
                <div className="solution-svg">
                  <PuzzleSvg puzzle={c.puzzle} solution />
                </div>
              </div>
            ))}
          </div>
          <SheetFooter page={page} />
        </Sheet>,
      );
    }
  }

  const totalPages = chosen.length ? page : 0;

  return (
    <div className="print-layout book-page">
      <aside className="print-panel no-print" aria-label={b.options}>
        <div className="print-panel-body">
          <a className="back-link" href={href('/')}>
            <IconArrowLeft size={16} /> {b.back}
          </a>
          <h1>{b.title}</h1>

          <div className="option-group">
            <label className="field">
              <span>{b.bookTitle}</span>
              <input value={opts.title} onChange={(e) => set('title', e.target.value)} placeholder={b.defaultTitle} />
            </label>
            <label className="field">
              <span>{b.subtitle}</span>
              <input value={opts.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={b.subtitlePlaceholder} />
            </label>
            <div className="option-row">
              <span className="option-label">{b.paper}</span>
              <Segmented
                className="block"
                label={b.paper}
                value={opts.paper}
                onChange={(v) => set('paper', v)}
                options={[
                  { value: 'A4', label: 'A4' },
                  { value: 'Letter', label: 'Letter' },
                ]}
              />
            </div>
          </div>

          <div className="option-group">
            <Toggle label={b.howTo} checked={opts.includeHowTo} onChange={(v) => set('includeHowTo', v)} />
            <Toggle label={b.contents} checked={opts.includeContents} onChange={(v) => set('includeContents', v)} />
            <Toggle label={b.rules} checked={opts.showRules} onChange={(v) => set('showRules', v)} />
            <Toggle label={b.solutions} checked={opts.includeSolutions} onChange={(v) => set('includeSolutions', v)} />
          </div>

          <div className="option-group book-picker">
            <div className="book-picker-head">
              <span className="option-label">
                {b.mosaics} <span className="muted">{b.count(chosen.length, mosaics.length)}</span>
              </span>
              {mosaics.length > 0 && (
                <span className="book-picker-tools">
                  <button className="link" aria-label={b.selectAll} onClick={() => setSelected(new Set(order ?? []))}>
                    {b.all}
                  </button>
                  <button className="link" aria-label={b.selectNone} onClick={() => setSelected(new Set())}>
                    {b.none}
                  </button>
                </span>
              )}
            </div>
            {mosaics.length > 0 && (
              <ul className={`book-list sort-list${sortable.dragging ? ' is-sorting' : ''}`} ref={sortable.listRef}>
                {(order ?? []).map((id, i) => {
                  const m = byId.get(id);
                  if (!m) return null;
                  const title = m.title || t.untitled;
                  return (
                    <li key={id} {...sortable.itemProps(i)} className={`${selected?.has(id) ? 'on' : ''} ${sortable.itemProps(i).className}`}>
                      <label>
                        <input type="checkbox" checked={!!selected?.has(id)} onChange={() => toggle(id)} />
                        <img src={m.thumbnail} alt="" />
                        <span className="book-list-text">
                          <span className="book-list-title">{title}</span>
                          <span className="book-list-mode">{t.modes[m.mode].name}</span>
                        </span>
                      </label>
                      <button className="sort-handle" {...sortable.handleProps(i)} aria-label={b.reorderTitle(title, i + 1, order?.length ?? 0)} data-tip={b.reorder}>
                        <IconGrip size={18} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!loading && mosaics.length === 0 && (
              <p className="muted small">
                {b.emptyBefore}
                <a href={href('/new')}>{b.emptyLink}</a>
                {b.emptyAfter}
              </p>
            )}
          </div>
        </div>
        <div className="print-panel-foot">
          <div className="book-save-row">
            {!book && (
              <button className="btn" onClick={() => void save()} disabled={loading || saving || !!id} data-tip={b.saveTitle}>
                <IconSave size={17} /> {b.save}
              </button>
            )}
            {book && (
              <button className="btn ghost icon-only" onClick={() => void remove()} aria-label={b.deleteBook} data-tip={b.deleteBook}>
                <IconTrash size={17} />
              </button>
            )}
          </div>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <button className="btn primary large block" onClick={() => window.print()} disabled={chosen.length === 0}>
            <IconPrinter /> {totalPages ? b.printPages(totalPages) : b.printBook}
          </button>
          <p className="print-tip">
            <IconInfo size={15} />
            <span>{t.print.tip(opts.paper)}</span>
          </p>
        </div>
      </aside>

      <div className="print-stage">
        {chosen.length === 0 ? (
          !loading && (
            <div className="stage-empty">
              <IconBook size={32} />
              {mosaics.length === 0 ? (
                <>
                  <p>{b.builtFrom}</p>
                  <a className="btn primary" href={href('/new')}>
                    <IconPlus /> {b.makeMosaic}
                  </a>
                </>
              ) : (
                <p>{b.pickOne}</p>
              )}
            </div>
          )
        ) : (
          <PrintRoot paper={opts.paper} orientation="portrait">
            <Sheet className="cover-sheet">
              <div className="cover">
                <div className="cover-art">
                  {chosen.slice(0, 9).map((c) => (
                    <img key={c.id} src={c.thumbnail} alt="" />
                  ))}
                </div>
                <h1 className="cover-title">{opts.title || b.defaultTitle}</h1>
                {opts.subtitle && <p className="cover-subtitle">{opts.subtitle}</p>}
                <p className="cover-meta">
                  {t.sheet.puzzles(chosen.length)} · {modesUsed.map((m) => t.modes[m.id].name).join(', ')}
                </p>
                <div className="cover-brand">
                  <Logo size={18} /> {t.sheet.madeWith}
                </div>
              </div>
            </Sheet>
            {frontPages}
            {puzzlePages}
            {solutionPages}
          </PrintRoot>
        )}
      </div>
    </div>
  );
}
