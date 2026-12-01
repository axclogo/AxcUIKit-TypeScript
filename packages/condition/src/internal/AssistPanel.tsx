import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Cascader, TextArea, Typography } from '@douyinfe/semi-ui';
import { ui } from '../core/locales/index.js';
import type { AxcAssistRequest, AxcModelOption, AxcAssistResult, AxcAssistTransport } from '../core/types.js';
import { AxcValidationError, type AxcIssue } from '../core/issues.js';
import { messages } from './Hint.js';

export interface AxcAssistActionProps<T> {
	transport: AxcAssistTransport;
	/** Anything whose change makes an in-flight request or candidate stale. */
	current: unknown;
	disabled?: boolean;
	label: string;
	build: (model: string, requirement: string) => AxcAssistRequest;
	parse: (value: unknown) => AxcAssistResult<T>;
	validate: (value: T) => AxcIssue[];
	preview: (value: T, onChange: (value: T) => void) => ReactNode;
	onApply: (value: T) => void;
}

/** Provider → model tree; a model without provider sits at the top level. */
function modelTree(models: AxcModelOption[]) {
	const tree: { value: string; label: string; children?: { value: string; label: string }[] }[] = [];
	for (const model of models) {
		if (!model.provider) {
			tree.push({ value: model.id, label: model.label });
			continue;
		}
		const key = `provider:${model.provider}`;
		let group = tree.find((node) => node.value === key);
		if (!group) tree.push((group = { value: key, label: model.provider, children: [] }));
		group.children!.push({ value: model.id, label: model.label });
	}
	return tree;
}
type Failure = { message: string } | { issues: AxcIssue[] };

/**
 * Runs at most one request and holds at most one unapplied candidate. A request is discarded when
 * cancelled, when `current` or `disabled` changes, or on unmount; late results are ignored.
 */
export function AxcAssistAction<T>({
	transport,
	current,
	disabled,
	label,
	build,
	parse,
	validate,
	preview,
	onApply,
}: AxcAssistActionProps<T>) {
	const [open, setOpen] = useState(false);
	const [model, setModel] = useState<string | null>(null);
	const [requirement, setRequirement] = useState('');
	const [busy, setBusy] = useState(false);
	const [failure, setFailure] = useState<Failure | null>(null);
	const [candidate, setCandidate] = useState<AxcAssistResult<T> | null>(null);
	const active = useRef<AbortController | null>(null);
	const cancel = () => {
		active.current?.abort();
		active.current = null;
		setBusy(false);
	};
	const currentText = JSON.stringify(current);
	useEffect(() => {
		cancel();
		setCandidate(null);
		setFailure(null);
		return () => active.current?.abort();
	}, [currentText, disabled, transport]);
	const tree = useMemo(() => modelTree(transport.models), [transport.models]);
	const ready = !disabled && !busy && Boolean(requirement.trim()) && transport.models.some((item) => item.id === model);
	const generate = async () => {
		const controller = new AbortController();
		active.current = controller;
		setBusy(true);
		setFailure(null);
		setCandidate(null);
		try {
			const result = await transport.generate(build(model!, requirement), controller.signal);
			if (!controller.signal.aborted) setCandidate(parse(result));
		} catch (reason) {
			if (!controller.signal.aborted)
				setFailure(
					reason instanceof AxcValidationError
						? { issues: reason.issues }
						: { message: reason instanceof Error ? reason.message : String(reason) },
				);
		} finally {
			if (active.current === controller) {
				active.current = null;
				setBusy(false);
			}
		}
	};
	const candidateIssues = candidate ? validate(candidate.value) : [];
	return (
		<div className="axc-assist">
			<Button
				size="small"
				theme="borderless"
				disabled={disabled}
				onClick={() => {
					if (open) {
						cancel();
						setCandidate(null);
					}
					setOpen(!open);
				}}
			>
				{open ? ui.assistClose : label}
			</Button>
			{open && (
				<div className="axc-panel">
					<span role="group" aria-label={ui.assistModel}>
						<Cascader
							size="small"
							filterTreeNode
							style={{ width: '100%' }}
							disabled={busy || disabled}
							placeholder={ui.chooseModel}
							treeData={tree}
							value={model ?? undefined}
							onChange={(next) => setModel(String(Array.isArray(next) ? next[next.length - 1] : next))}
						/>
					</span>
					<span role="group" aria-label={ui.requirement}>
						<TextArea
							value={requirement}
							disabled={busy || disabled}
							rows={3}
							placeholder={ui.requirementPlaceholder}
							onChange={setRequirement}
						/>
					</span>
					<div className="axc-toolbar">
						<Button size="small" theme="borderless" type="primary" disabled={!ready} onClick={() => void generate()}>
							{ui.generate}
						</Button>
						{busy && (
							<Button size="small" theme="borderless" onClick={cancel}>
								{ui.cancel}
							</Button>
						)}
						<Typography.Text type="tertiary" size="small">
							{busy ? ui.generating : ui.assistHint}
						</Typography.Text>
					</div>
					{failure && 'message' in failure && (
						<Typography.Text type="danger">{ui.assistFailed(failure.message)}</Typography.Text>
					)}
					{failure && 'issues' in failure && (
						<Typography.Text type="danger">
							{ui.assistInvalid} {messages(failure.issues)}
						</Typography.Text>
					)}
					{candidate && (
						<div className="axc-panel">
							<Typography.Text strong>{ui.candidate}</Typography.Text>
							<Typography.Paragraph>{candidate.explanation}</Typography.Paragraph>
							{preview(candidate.value, (value) => setCandidate({ ...candidate, value }))}
							<div className="axc-toolbar">
								<Button
									size="small"
									theme="borderless"
									type="primary"
									disabled={disabled || candidateIssues.length > 0}
									onClick={() => {
										onApply(candidate.value);
										setCandidate(null);
									}}
								>
									{ui.apply}
								</Button>
								<Button size="small" theme="borderless" onClick={() => setCandidate(null)}>
									{ui.discard}
								</Button>
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
