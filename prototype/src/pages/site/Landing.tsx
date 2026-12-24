import { Link } from 'react-router-dom';
import { PageDemo } from '../../marketing/PageDemo';
import '../../marketing/marketing.css';

const STEPS = [
	{ title: 'Design your pages', body: 'Drag in headings, forms, cards and tables. Switch between desktop, tablet and mobile as you go.' },
	{ title: 'Lay out the journey', body: 'Drag pages onto the canvas and link them, so you can see how people get from one to the next.' },
	{ title: 'Try it and share it', body: 'Click through the journey as a prototype, then send the link to anyone. They don’t need an account.' },
];

export function LandingPage() {
	return (
		<div className="landing">
			<section className="hero bx-container">
				<h1 className="hero__title">Rough out your pages and the journey between them</h1>
				<p className="hero__lead">
					Bareframe is a free design canvas built on real React components. Sketch responsive pages, link them into a
					journey and share a prototype.
				</p>
				<div className="hero__cta">
					<Link to="/app" className="btn btn-primary btn-lg">
						Start designing
					</Link>
					<Link to="/examples" className="btn btn-secondary btn-lg">
						See examples
					</Link>
				</div>
				<div className="hero__demo">
					<PageDemo />
				</div>
			</section>

			<section className="bx-section" aria-labelledby="how-title">
				<div className="bx-container">
					<div className="bx-section-head">
						<h2 id="how-title">How it works</h2>
					</div>
					<ol className="how">
						{STEPS.map((s) => (
							<li key={s.title}>
								<h3>{s.title}</h3>
								<p>{s.body}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			<section className="bx-section bx-section--tint" aria-labelledby="library-title">
				<div className="bx-container">
					<div className="bx-section-head">
						<h2 id="library-title">The blocks are real components</h2>
						<p>
							Everything you place on a page comes from <code>@bareframe/react</code>, our open component library. Use the
							same components when you build it.
						</p>
						<Link to="/components" className="btn btn-secondary">
							Browse components
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
