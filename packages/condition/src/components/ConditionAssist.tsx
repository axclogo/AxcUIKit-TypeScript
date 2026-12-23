import { forwardRef } from 'react';
import { ConditionEditor, type ConditionEditorProps } from './ConditionEditor.js';
import { AssistAction } from '../internal/AssistAction.js';
import { ui } from '../core/locales/index.js';
import { conditionAssistRequest, parseConditionResult } from '../core/assist.js';
import { validateCondition } from '../core/condition.js';
import type { AssistTransport } from '../core/types.js';

/** Props for the condition editor with an optional host-connected model assistant. */
export interface ConditionAssistProps extends ConditionEditorProps {
	/** Host-side model access. Axc adds no SDK, endpoint or credentials. */
	assist: AssistTransport;
}

/**
 * `ConditionEditor` plus a design-time AI assistant. A candidate is previewed (and editable) first;
 * only applying it calls `onChange`. Candidates must be non-empty even if `allowEmpty` is set.
 * The assistant is hidden when `readOnly` and disabled when `disabled`.
 */
export const ConditionAssist = forwardRef<HTMLDivElement, ConditionAssistProps>(function ConditionAssist(
	{
		assist,
		value,
		onChange,
		fields,
		maxLevels,
		allowNot,
		allowEmpty,
		additionalIssues,
		disabled,
		readOnly,
		className,
		style,
		...htmlProps
	},
	ref,
) {
	const catalog = { fields, maxLevels, allowNot };
	return (
		<div
			{...htmlProps}
			ref={ref}
			className={['axc-condition-assist', className].filter(Boolean).join(' ')}
			style={style}
		>
			{!readOnly && (
				<AssistAction
					transport={assist}
					current={{ value, ...catalog }}
					disabled={disabled}
					label={ui.assistCondition}
					build={(model, requirement) => conditionAssistRequest({ model, requirement, current: value, catalog })}
					parse={(input) => parseConditionResult(input, catalog)}
					validate={(candidate) => validateCondition(candidate, catalog)}
					preview={(candidate, change) => <ConditionEditor {...catalog} value={candidate} onChange={change} />}
					onApply={onChange}
				/>
			)}
			<ConditionEditor
				{...catalog}
				value={value}
				onChange={onChange}
				allowEmpty={allowEmpty}
				additionalIssues={additionalIssues}
				disabled={disabled}
				readOnly={readOnly}
			/>
		</div>
	);
});
