import { Link } from 'react-router-dom';
import { HomeStory } from '../../marketing/HomeStory';
import '../../marketing/marketing.css';
import '../../designer/pages/page-designer.css';

const ASKS = [
	'Design a sign-up journey for a dog walking app',
	'Add a page for when the payment is declined',
	'Check my journey and save where people would give up',
];

export function LandingPage() {
	return (
		<div className="landing">
			<section className="hero bx-container">
				<h1 className="hero__title">Rough out your pages and the journey between them</h1>
				<p className="hero__lead">
					Bareframe is a free design canvas built on real React components. Sketch responsive pages, link them into a
					journey and see where people would leave.
				</p>
				<div className="hero__cta">
					<Link to="/app" className="btn btn-primary btn-lg">
						Start designing
					</Link>
					<Link to="/demo/find-a-walk" className="btn btn-secondary btn-lg">
						Explore the example
					</Link>
				</div>
				<div className="hero__demo">
					<HomeStory />
				</div>
			</section>

			<section className="bx-section" aria-labelledby="ai-title">
				<div className="bx-container ai-build">
					<div>
						<h2 id="ai-title">Let your AI build it</h2>
						<p>
							Connect Claude, Cursor or any AI that supports MCP. It uses the same blocks you do, and its pages appear on
							your canvas, linked up and ready to click through. It can check the journey too.
						</p>
						<Link to="/components/mcp" className="btn btn-secondary">
							Connect your AI
						</Link>
					</div>
					<div>
						<h3>Things to ask for</h3>
						<ul className="ai-build__asks">
							{ASKS.map((ask) => (
								<li key={ask}>{ask}</li>
							))}
						</ul>
					</div>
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
