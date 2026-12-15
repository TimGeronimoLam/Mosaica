import { Header } from './components/Header';
import { Tooltips } from './components/Tooltips';
import { Gallery } from './components/Gallery';
import { Editor } from './components/Editor';
import { WhodunitEditor } from './components/WhodunitEditor';
import { PrintView } from './components/PrintView';
import { BookView } from './components/BookView';
import { PlayView } from './components/PlayView';
import { RESTART_EVENT, useRoute } from './router';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { tr, useT } from './i18n';

export function App() {
  const route = useRoute();
  const t = useT();
  const [first, second] = route.segments;
  // Bumped when "New mosaic" is clicked on the new-mosaic page, so the editor starts over.
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    const restart = () => setFresh((n) => n + 1);
    window.addEventListener(RESTART_EVENT, restart);
    return () => window.removeEventListener(RESTART_EVENT, restart);
  }, []);

  let page: React.ReactNode;
  let printMode = false;
  if (!first) {
    page = <Gallery />;
  } else if (first === 'new') {
    page = <Editor key={`new-${fresh}`} id={null} />;
  } else if (first === 'edit' && second) {
    page = <Editor key={second} id={second} />;
  } else if (first === 'whodunit') {
    page = <WhodunitEditor key={second ?? 'new'} id={second ?? null} />;
  } else if (first === 'play') {
    page = <PlayView key={second ?? route.query.get('p') ?? ''} id={second ?? null} code={second ? null : route.query.get('p')} />;
  } else if (first === 'print' && (second || route.query.get('p'))) {
    page = <PrintView key={second ?? route.query.get('p') ?? ''} id={second ?? null} code={second ? null : route.query.get('p')} />;
    printMode = true;
  } else if (first === 'book') {
    page = <BookView key={second ?? 'new'} id={second ?? null} query={route.query} />;
    printMode = true;
  } else {
    page = (
      <div className="page narrow">
        <h1>{t.notFound}</h1>
        <p>
          <a href="#/">{t.backToMosaics}</a>
        </p>
      </div>
    );
  }

  return (
    <div className={printMode ? 'app print-mode' : 'app'}>
      <Header />
      <Tooltips />
      <PageBoundary key={route.segments.join('/') + (route.query.get('p') ?? '')}>{page}</PageBoundary>
    </div>
  );
}

/** Keeps a page that fails to render from blanking the whole app; a new route starts fresh. */
class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = tr();
    return (
      <div className="page narrow">
        <h1>{t.crashed}</h1>
        <p className="muted">{t.crashedHint}</p>
        <p>
          <a className="btn primary" href="#/">
            {t.backToMosaics}
          </a>
        </p>
      </div>
    );
  }
}
