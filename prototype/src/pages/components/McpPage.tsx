import { Link } from 'react-router-dom';

const CLAUDE_CODE = `claude mcp add --transport http bareframe-studio https://bareframe.org/mcp/studio --header "Authorization: Bearer <your token>"`;

const STUDIO_SNIPPET = `{
  "mcpServers": {
    "bareframe-studio": {
      "type": "http",
      "url": "https://bareframe.org/mcp/studio",
      "headers": {
        "Authorization": "Bearer <your token>"
      }
    }
  }
}`;

const LIBRARY_SNIPPET = `{
  "mcpServers": {
    "bareframe": {
      "type": "http",
      "url": "https://bareframe.org/mcp"
    }
  }
}`;

const STUDIO_TOOLS = [
	['list_projects', 'Find a project by name.'],
	['create_project', 'Start a new one.'],
	['read_journey', 'Read every page as plain blocks, and the links between them.'],
	['design_pages', 'Add or change pages and link them, all in one go. Links can have rules, such as “Signed in? Yes”.'],
	['save_check', 'Save where people would get stuck, shown beside your canvas.'],
	['create_share_link', 'Get a link to the click-through prototype.'],
] as const;

const PUBLIC_TOOLS = [
	['list_components', 'Every component, with optional detail=full.'],
	['get_component', 'Props and example code.'],
	['list_themes', 'Built-in themes and their CSS paths.'],
	['get_design_tokens', 'Semantic tokens from a theme.'],
	['scaffold_screen', 'Write a page layout in React.'],
	['search_docs', 'Search the guides and component reference.'],
	['get_install_steps', 'Install and CSS import steps.'],
	['get_migration_guide', 'Moving from Repkit to Bareframe.'],
] as const;

const ASKS = [
	'Design a sign-up journey for a dog walking app in Bareframe, including what happens when the email is already used.',
	'In my Walks project, add a page for when the payment is declined and link it back to checkout.',
	'Check my Walks project as a first-time visitor and save where people would give up.',
];

function ToolTable({ rows }: { rows: readonly (readonly [string, string])[] }) {
	return (
		<div className="table-wrap" style={{ marginTop: '0.75rem' }}>
			<table className="props-table">
				<thead>
					<tr>
						<th>Tool</th>
						<th>Description</th>
					</tr>
				</thead>
				<tbody>
					{rows.map(([name, description]) => (
						<tr key={name}>
							<td>
								<code>{name}</code>
							</td>
							<td>{description}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export function McpPage() {
	return (
		<>
			<div className="page-hero">
				<h1>Connect your AI</h1>
				<p className="lead">
					Claude, Cursor and other AI tools that support MCP can design on your Bareframe canvas, using the same
					components you do. The pages appear as they are made, linked up and ready to click through.
				</p>
			</div>

			<section>
				<h2>Design and check journeys</h2>
				<ol className="doc-prose">
					<li>
						Sign in and make a token in <Link to="/app/settings" className="text-link">Account settings</Link>. Treat it like a password: it can
						change your projects.
					</li>
					<li>Add Bareframe to your AI tool with that token.</li>
					<li>Open your project beside it and ask for a page.</li>
				</ol>
				<h3 style={{ marginTop: '1.25rem' }}>Claude Code</h3>
				<pre className="code-block" tabIndex={0}>{CLAUDE_CODE}</pre>
				<h3 style={{ marginTop: '1.25rem' }}>Cursor and others</h3>
				<p>
					Add this to the tool’s MCP config, such as <code>.cursor/mcp.json</code>:
				</p>
				<pre className="code-block" tabIndex={0}>{STUDIO_SNIPPET}</pre>
				<h3 style={{ marginTop: '1.25rem' }}>Things to ask for</h3>
				<ul className="doc-prose">
					{ASKS.map((ask) => (
						<li key={ask}>{ask}</li>
					))}
				</ul>
				<h3 style={{ marginTop: '1.25rem' }}>What it can do</h3>
				<ToolTable rows={STUDIO_TOOLS} />
			</section>

			<section style={{ marginTop: '2.5rem' }}>
				<h2>Build with the component library</h2>
				<p>
					A second server helps your AI write code with <code>@bareframe/react</code>. It’s read-only and needs no token.
				</p>
				<pre className="code-block" tabIndex={0}>{LIBRARY_SNIPPET}</pre>
				<ToolTable rows={PUBLIC_TOOLS} />
			</section>

			<p style={{ marginTop: '1.5rem' }}>
				Migrating from <code>@repkit/components</code>? Read{' '}
				<Link to="/components/migrating" className="text-link">Migrating to @bareframe/react</Link>.
			</p>
		</>
	);
}
