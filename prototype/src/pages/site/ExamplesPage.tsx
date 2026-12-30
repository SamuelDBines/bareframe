import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EXAMPLES, loadSharedExample, type ExampleInfo } from '../../designer/demoProjects/examples';
import { PageView } from '../../designer/pages/PageView';
import '../../marketing/marketing.css';

type Card = Omit<ExampleInfo, 'slug'> & { to: string };

const CARDS: Card[] = [
  ...EXAMPLES.map(({ slug, ...info }) => ({ ...info, to: `/demo/${slug}` })),
  {
    title: 'Shared prototype link',
    body: 'What people see when you send them a link to look at and click through.',
    tag: 'Share link',
    to: '/demo/share-canvas',
    load: loadSharedExample,
  },
];

/** The first page at desktop size, and the third on a phone in front of it. */
function Picture({ load }: Pick<Card, 'load'>) {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const { document, pages } = load();
  const themeId = document.project.defaultThemeId;
  return (
    <span className="example-card__art" ref={ref} aria-hidden>
      {width ? (
        <>
          <span className="example-card__desktop" style={{ scale: width / 1100 }}>
            <PageView page={pages[0]!} width={1100} minHeight={800} themeId={themeId} still />
          </span>
          <span className="example-card__phone" style={{ scale: (width * 0.24) / 390 }}>
            <PageView page={pages[2]!} width={390} minHeight={700} themeId={themeId} still />
          </span>
        </>
      ) : null}
    </span>
  );
}

export function ExamplesPage() {
  return (
    <div className="bx-page">
      <header className="bx-page-head">
        <span className="bx-kicker">Examples</span>
        <h1>See Bareframe on a real flow</h1>
        <p className="bx-lead">
          Projects you can open without an account. Each one has a journey, a prototype to click through, and notes on where people would struggle.
          The companies are made up.
        </p>
      </header>
      <ul className="examples">
        {CARDS.map((card) => (
          <li key={card.to}>
            <Link to={card.to} className="example-card">
              <Picture load={card.load} />
              <span className="bx-chip">{card.tag}</span>
              <h2>{card.title}</h2>
              <p>{card.body}</p>
              <span className="example-card__cta">Open example →</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
