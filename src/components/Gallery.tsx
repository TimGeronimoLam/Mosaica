import { useMemo, useRef, useState } from 'react';
import type { BookRecord, MosaicRecord } from '../types';
import { formatDate, useBooks, useMosaics } from '../hooks';
import { deleteBook, deleteMosaic, newId, putBook, putMosaic } from '../lib/db';
import { MODES, MODE_BY_ID, editorPath } from '../lib/modes';
import { downloadJson, exportMosaics, importBackup } from '../lib/serialize';
import { href } from '../router';
import { shareLink, shareUrl } from '../lib/share';
import { bestTime, forgetSolved } from '../lib/progress';
import { formatTime } from './play/Frame';
import { Logo } from './Header';
import { IconArchive, IconBook, IconCheck, IconChevronDown, IconCopy, IconDownload, IconMore, IconPlay, IconPlus, IconPrinter, IconShare, IconTrash, IconUpload, ModeBadge, ModeChip } from './Icons';
import { puzzleSummary } from './PuzzleSvg';
import { Menu, MenuItem } from './ui';
import { useT } from '../i18n';

export function Gallery() {
  const t = useT();
  const g = t.gallery;
  const { mosaics, loading, error, refresh } = useMosaics();
  /** Best times of the puzzles solved on this device, as they are now. */
  const solved = useMemo(() => {
    const out = new Map<string, number>();
    for (const m of mosaics) {
      const best = bestTime(m.id, m.puzzle);
      if (best !== null) out.set(m.id, best);
    }
    return out;
  }, [mosaics]);
  const { books, refresh: refreshBooks } = useBooks();
  const byId = new Map(mosaics.map((m) => [m.id, m]));
  const [notice, setNotice] = useState<string | null>(null);
  const importInput = useRef<HTMLInputElement>(null);

  const duplicate = async (m: MosaicRecord) => {
    const now = Date.now();
    await putMosaic({ ...m, id: newId(), title: g.copyTitle(m.title || t.untitled), createdAt: now, updatedAt: now });
    await refresh();
  };

  const remove = async (m: MosaicRecord) => {
    if (!window.confirm(g.confirmDelete(m.title || t.untitled))) return;
    await deleteMosaic(m.id);
    forgetSolved(m.id);
    await refresh();
  };

  const duplicateBook = async (bk: BookRecord) => {
    const now = Date.now();
    await putBook({ ...bk, id: newId(), title: g.copyTitle(bk.title || t.book.defaultTitle), createdAt: now, updatedAt: now });
    await refreshBooks();
  };

  const removeBook = async (bk: BookRecord) => {
    if (!window.confirm(t.book.confirmDelete(bk.title || t.book.defaultTitle))) return;
    await deleteBook(bk.id);
    await refreshBooks();
  };

  const shareOne = async (m: MosaicRecord) => {
    try {
      const how = await shareLink(await shareUrl({ title: m.title, mode: m.mode, puzzle: m.puzzle }), m.title || t.untitled);
      if (how !== 'cancelled') setNotice(how === 'shared' ? t.play.linkShared : t.play.linkCopied);
    } catch {
      setNotice(t.play.shareFailed);
    }
  };

  const exportOne = async (m: MosaicRecord) => {
    downloadJson(await exportMosaics([m]), `${(m.title || 'mosaic').replace(/[^\w-]+/g, '_')}.mosaica.json`);
  };

  const exportAll = async () => {
    downloadJson(await exportMosaics(mosaics, books), `mosaica-backup-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { mosaics: records, books: imported } = await importBackup(JSON.parse(await file.text()));
      for (const r of records) await putMosaic(r);
      for (const bk of imported) await putBook(bk);
      await Promise.all([refresh(), refreshBooks()]);
      setNotice(g.imported(records.length));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      if (importInput.current) importInput.current.value = '';
    }
  };

  const chooseImport = () => importInput.current?.click();

  const alerts = (
    <>
      {notice && (
        <div className="alert info" role="status">
          <span>{notice}</span>
          <button className="link" onClick={() => setNotice(null)}>
            {t.dismiss}
          </button>
        </div>
      )}
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
    </>
  );

  return (
    <div className="page">
      <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={(e) => void onImport(e.target.files?.[0])} />
      {loading ? (
        <p className="muted">{t.loading}</p>
      ) : mosaics.length === 0 ? (
        <>
          {alerts}
          <section className="hero">
            <div>
              <span className="eyebrow">
                <Logo size={18} /> {g.eyebrow}
              </span>
              <h1>
                {g.heroTitle}
                <em>{g.heroTitleEm}</em>
              </h1>
              <p className="hero-lead">
                {g.heroLead}
              </p>
              <div className="hero-actions">
                <a className="btn primary large" href={href('/new')}>
                  <IconPlus /> {g.makeFirst}
                </a>
                <button className="btn large" onClick={chooseImport}>
                  <IconUpload /> {g.importBackup}
                </button>
              </div>
              <p className="hero-note">{g.heroNote}</p>
            </div>
            <ul className="mode-showcase" aria-label={g.puzzleTypes}>
              {MODES.map((m) => (
                <li key={m.id}>
                  <ModeBadge mode={m.id} size={36} />
                  <div>
                    <strong>{t.modes[m.id].name}</strong>
                    <span className="tagline">{t.modes[m.id].tagline}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h1>
                {g.title} <span className="count">{mosaics.length}</span>
              </h1>
            </div>
            <div className="page-actions">
              <Menu
                label={g.backup}
                triggerClassName="btn"
                trigger={
                  <>
                    <IconArchive /> {g.backup} <IconChevronDown size={16} />
                  </>
                }
              >
                <MenuItem icon={<IconDownload />} onSelect={() => void exportAll()}>
                  {g.exportAll}
                </MenuItem>
                <MenuItem icon={<IconUpload />} onSelect={chooseImport}>
                  {g.importFile}
                </MenuItem>
              </Menu>
              <a className="btn" href={href('/book')}>
                <IconBook /> {g.printBook}
              </a>
              <a className="btn primary" href={href('/new')}>
                <IconPlus /> {g.newMosaic}
              </a>
            </div>
          </div>
          {alerts}
          <div className="cards">
            {mosaics.map((m) => {
              const title = m.title || t.untitled;
              const mode = MODE_BY_ID[m.mode];
              return (
                <article key={m.id} className="card">
                  <a className="card-thumb" href={href(editorPath(m.mode, m.id))} tabIndex={-1} aria-hidden="true">
                    <img src={m.thumbnail} alt="" />
                  </a>
                  <div className="card-main">
                    <div className="card-body">
                      <div className="card-chips">
                        {mode ? <ModeChip mode={m.mode} name={t.modes[m.mode].name} /> : <span className="mode-chip">{m.mode}</span>}
                        {solved.has(m.id) && (
                          <span className="solved-chip" data-tip={t.play.solved} aria-label={`${t.play.solved} ${formatTime(solved.get(m.id)!)}`}>
                            <IconCheck size={13} /> {formatTime(solved.get(m.id)!)}
                          </span>
                        )}
                      </div>
                      <h2 className="card-title" data-tip={title}>
                        <a href={href(editorPath(m.mode, m.id))}>{title}</a>
                      </h2>
                      <p className="card-meta">
                        {puzzleSummary(m.puzzle, t)} · {formatDate(m.updatedAt)}
                      </p>
                    </div>
                    <div className="card-actions">
                      <a className="btn small primary" href={href(editorPath(m.mode, m.id))} aria-label={g.openTitle(title)}>
                        {g.open}
                      </a>
                      <a className="btn small icon-only play-btn" href={href(`/play/${m.id}`)} aria-label={t.play.playTitle(title)} data-tip={t.play.playTitle(title)}>
                        <IconPlay size={15} />
                      </a>
                      <a className="btn small print-btn" href={href(`/print/${m.id}`)} aria-label={g.printTitle(title)}>
                        <IconPrinter size={16} />
                        <span className="btn-label">{g.print}</span>
                      </a>
                      <Menu label={g.moreActions(title)} trigger={<IconMore />}>
                        <MenuItem icon={<IconShare size={16} />} onSelect={() => void shareOne(m)}>
                          {t.play.share}
                        </MenuItem>
                        <MenuItem icon={<IconCopy size={16} />} onSelect={() => void duplicate(m)}>
                          {g.duplicate}
                        </MenuItem>
                        <MenuItem icon={<IconDownload size={16} />} onSelect={() => void exportOne(m)}>
                          {g.exportJson}
                        </MenuItem>
                        <MenuItem danger icon={<IconTrash size={16} />} onSelect={() => void remove(m)}>
                          {g.delete}
                        </MenuItem>
                      </Menu>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {books.length > 0 && (
            <section className="books-section" aria-labelledby="books-heading">
              <div className="page-head">
                <div>
                  <h2 id="books-heading">
                    {g.books} <span className="count">{books.length}</span>
                  </h2>
                </div>
                <div className="page-actions">
                  <a className="btn" href={href('/book')}>
                    <IconPlus /> {g.newBook}
                  </a>
                </div>
              </div>
              <div className="cards">
                {books.map((bk) => {
                  const title = bk.title || t.book.defaultTitle;
                  const inBook = bk.mosaicIds.map((mid) => byId.get(mid)).filter((m): m is MosaicRecord => !!m);
                  const path = href(`/book/${bk.id}`);
                  return (
                    <article key={bk.id} className="card">
                      <a className="card-thumb book-cover-thumb" data-n={Math.min(inBook.length, 4)} href={path} tabIndex={-1} aria-hidden="true">
                        {inBook.slice(0, 4).map((m) => (
                          <img key={m.id} src={m.thumbnail} alt="" />
                        ))}
                      </a>
                      <div className="card-main">
                        <div className="card-body">
                          <h2 className="card-title" data-tip={title}>
                            <a href={path}>{title}</a>
                          </h2>
                          <p className="card-meta">
                            {t.sheet.puzzles(inBook.length)} · {formatDate(bk.updatedAt)}
                          </p>
                        </div>
                        <div className="card-actions">
                          <a className="btn small primary" href={path} aria-label={g.openTitle(title)}>
                            <IconPrinter size={16} /> {g.open}
                          </a>
                          <Menu label={g.moreActions(title)} trigger={<IconMore />}>
                            <MenuItem icon={<IconCopy size={16} />} onSelect={() => void duplicateBook(bk)}>
                              {g.duplicate}
                            </MenuItem>
                            <MenuItem danger icon={<IconTrash size={16} />} onSelect={() => void removeBook(bk)}>
                              {g.delete}
                            </MenuItem>
                          </Menu>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
