import { useEffect, useState } from 'react';
import { getMosaic } from '../lib/db';
import { decodePuzzle } from '../lib/share';
import { href } from '../router';
import { useT } from '../i18n';
import type { Loaded } from './play/Frame';
import { fingerprint } from './play/session';
import { GridGame } from './play/GridGame';
import { LogipixGame } from './play/LogipixGame';
import { MazeGame } from './play/MazeGame';
import { DotsGame } from './play/DotsGame';
import { WhodunitGame } from './play/WhodunitGame';

/** Loads a saved mosaic or a shared link and puts the right board on screen. */
export function PlayView({ id, code }: { id: string | null; code: string | null }) {
  const t = useT();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    (async () => {
      try {
        if (id) {
          const rec = await getMosaic(id);
          if (!rec) throw new Error(t.play.notFound);
          if (!cancelled) setData({ title: rec.title, mode: rec.mode, puzzle: rec.puzzle, id, code: null });
        } else if (code) {
          const shared = await decodePuzzle(code);
          if (!cancelled) setData({ ...shared, id: null, code });
        } else throw new Error(t.play.badLink);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
    // The language only changes error wording; do not reload for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, code]);

  if (error) {
    return (
      <div className="page narrow">
        <h1>{t.play.shared}</h1>
        <p className="muted">{error}</p>
        <p className="page-actions-row">
          <a className="btn primary" href={href('/')}>
            {t.backToMosaics}
          </a>
        </p>
      </div>
    );
  }
  if (!data) return <div className="page narrow muted">{t.play.loading}</div>;
  // A changed puzzle is a new game: nothing of the old one carries over.
  const key = `${data.id ?? 'link'}-${fingerprint(data.puzzle)}`;
  const p = data.puzzle;
  switch (p.kind) {
    case 'logipix':
      return <LogipixGame key={key} data={data} puzzle={p} />;
    case 'labymage':
      return <MazeGame key={key} data={data} puzzle={p} />;
    case 'dots':
      return <DotsGame key={key} data={data} puzzle={p} />;
    case 'whodunit':
      return <WhodunitGame key={key} data={data} puzzle={p} />;
    default:
      return <GridGame key={key} data={data} puzzle={p} />;
  }
}
