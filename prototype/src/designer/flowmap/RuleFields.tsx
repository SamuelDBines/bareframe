import { useEffect, useId, useState } from 'react';
import { listQuestions, questionKey } from '@bareframe/designer-core';
import { useDesigner } from '../store';
import type { Connector, LinkRule } from '../types';

export const FIRST_RULE: LinkRule = { question: 'Signed in?', answer: 'Yes' };

/** The rule to suggest next: the other answer to a question this button already asks. */
export function nextRule(siblings: Connector[]): LinkRule {
	const [asked] = listQuestions(siblings);
	if (!asked) return FIRST_RULE;
	const used = siblings.filter((c) => c.when && questionKey(c.when.question) === questionKey(asked.question)).map((c) => c.when!.answer.trim().toLowerCase());
	const free = asked.answers.find((a) => !used.includes(a.toLowerCase()));
	return { question: asked.question, answer: free ?? 'Something else' };
}

/** "Only if [Signed in?] is [Yes]" for one link. */
export function RuleFields({ link, to }: { link: Connector; to: string }) {
	const { state, dispatch } = useDesigner();
	const id = useId();
	const saved = link.when!;
	const [draft, setDraft] = useState(saved);
	useEffect(() => setDraft(saved), [saved.question, saved.answer]);

	const questions = listQuestions(state.project.connectors);
	const answers = questions.find((q) => questionKey(q.question) === questionKey(draft.question))?.answers ?? ['Yes', 'No'];
	const change = (patch: Partial<LinkRule>) => {
		const when = { ...draft, ...patch };
		setDraft(when);
		if (when.question.trim() && when.answer.trim()) dispatch({ type: 'setConnectorRule', connectorId: link.id, when });
	};
	// A rule needs both halves: leaving one empty puts it back.
	const settle = () => setDraft(saved);

	return (
		<div className="link-rule" data-testid="link-rule" role="group" aria-label={`Rule for ${to}`}>
			<span>Only if</span>
			<input aria-label="Question" list={`${id}-q`} value={draft.question} maxLength={80} onChange={(e) => change({ question: e.target.value })} onBlur={settle} />
			<input aria-label="Answer" list={`${id}-a`} value={draft.answer} maxLength={40} onChange={(e) => change({ answer: e.target.value })} onBlur={settle} />
			<button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove the rule for ${to}`} onClick={() => dispatch({ type: 'setConnectorRule', connectorId: link.id, when: null })}>
				<span aria-hidden>✕</span>
			</button>
			<datalist id={`${id}-q`}>
				{[...new Set([...questions.map((q) => q.question), 'Signed in?', 'Already has an account?', 'Payment accepted?'])].map((q) => (
					<option key={q} value={q} />
				))}
			</datalist>
			<datalist id={`${id}-a`}>
				{answers.map((a) => (
					<option key={a} value={a} />
				))}
			</datalist>
		</div>
	);
}
