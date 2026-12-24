import { DesignerWorkspace } from '../../designer/DesignerWorkspace';
import { demoReviewProjectId } from '../../designer/demoReviewProject';
import { TRAILHEAD } from '../../designer/demoProjects/trailhead';
import { ExampleShell } from '../designer/DemoFlowMapExamplePage';
import { AppReviewPanel } from './AppReviewPanel';

/** The homepage's journey, opened up: look around, click through it, read the check. */
export function DemoFindAWalkPage() {
  return (
    <ExampleShell
      kicker="Example journey"
      title="Find a walk"
      lead="Six pages from search to booking. The notes beside them show where people would give up. Press Prototype to click through."
    >
      <DesignerWorkspace
        readOnly
        compactChrome
        embedded
        initialDocument={TRAILHEAD.document}
        review={{ demo: true, demoIssues: TRAILHEAD.findings }}
        aside={<AppReviewPanel />}
      />
    </ExampleShell>
  );
}

/** Example project with sample review findings, linked from the homepage and Examples. */
export function DemoJourneyReviewPage() {
  return (
    <ExampleShell
      kicker="Example journey + AI check"
      title="Social queue sign-in"
      lead="Three pages from landing to queue, with the AI check’s notes beside them. Open the prototype to click through."
    >
      <DesignerWorkspace
        projectId={demoReviewProjectId}
        demoReview
        embedded
        review={{ demo: true }}
        aside={<AppReviewPanel />}
      />
    </ExampleShell>
  );
}

export function DemoShareCanvasPage() {
  return (
    <ExampleShell
      kicker="Example share link"
      title="Shared prototype link"
      lead="What a stakeholder sees when you send a share link: the read-only journey and the click-through prototype."
    >
      <div className="app-share-layout">
        <DesignerWorkspace demoReview readOnly embedded review={{ demo: true }} />
        <footer className="app-share-footer">
          Made with <a href="#/">Bareframe</a>
        </footer>
      </div>
    </ExampleShell>
  );
}
