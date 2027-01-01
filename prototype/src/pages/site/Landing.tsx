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
				<h1 className="hero__title">Ask your AI for a user journey. Get pages you can click through.</h1>
				<p className="hero__lead">
					Connect Claude, Cursor or another AI that supports MCP. It lays out responsive pages on a free canvas and links
					them up, so you can try the journey before you build it.
				</p>
				<div className="hero__cta">
					<Link to="/components/mcp" className="btn btn-primary btn-lg">
						Connect your AI
					</Link>
				</div>
				<p className="hero__aside">
					or <Link to="/app">design one yourself</Link> or <Link to="/demo/find-a-walk">click through an example</Link>, no
					account needed
				</p>
				<div className="hero__demo">
					<HomeStory />
				</div>
			</section>

			<section className="bx-section" aria-labelledby="ai-title">
				<div className="bx-container ai-build">
					<div>
						<h2 id="ai-title">Connect once, then ask</h2>
						<ol className="ai-build__steps">
							<li>Sign in and make a token. It’s free.</li>
							<li>Add Bareframe to your AI tool with that token.</li>
							<li>Ask for a journey. The pages appear on your canvas as they’re made.</li>
						</ol>
						<p>
							Prefer to do it by hand? <Link to="/app">Start with a blank canvas</Link>. It uses the same blocks.
						</p>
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
