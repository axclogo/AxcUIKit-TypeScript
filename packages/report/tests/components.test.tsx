import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ConditionCatalog } from '@axclogo/uikit/condition';
import type { ConditionReport, PluginReport } from '@axclogo/eval';
import {
	ConditionReportView,
	PluginReportView,
	StrategyExecutionReport,
	type HostExecutionReport,
} from '../src/index.js';
import { completedReport, failedReport, pendingReport } from '../demo/data.js';
afterEach(cleanup);
const fixture = JSON.parse(readFileSync(new URL('./fixtures/condition.json', import.meta.url), 'utf8')) as {
	catalog: ConditionCatalog;
	expected: ConditionReport;
	skipExpected: ConditionReport;
};
const extra = JSON.parse(readFileSync(new URL('./fixtures/extra.json', import.meta.url), 'utf8')) as {
	not: ConditionReport;
	values: ConditionReport;
};
const plugins = JSON.parse(readFileSync(new URL('./fixtures/plugins.json', import.meta.url), 'utf8')) as Record<
	'need' | 'decided' | 'skipped',
	PluginReport
>;
const at = (view: ReturnType<typeof render>, path: readonly (string | number)[]) =>
	[...view.container.querySelectorAll<HTMLElement>('[data-report-path]')].find(
		(element) => element.dataset.reportPath === JSON.stringify(path),
	) as HTMLElement;
/** Text of a rule or group with whitespace collapsed, the way a reader sees the sentence. */
const sentence = (element: HTMLElement) =>
	[...element.childNodes]
		.map((node) => node.textContent)
		.filter(Boolean)
		.join(' ')
		.replace(/\s+/g, ' ');
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test('condition reports read as numbered sentences with field, operands, operator and status', () => {
	const ref = createRef<HTMLDivElement>();
	const view = render(
		<ConditionReportView ref={ref} report={fixture.expected} catalog={fixture.catalog} id="condition-report" />,
	);
	assert.equal(ref.current, view.container.firstElementChild);
	assert.equal(ref.current!.id, 'condition-report');
	assert.match(view.container.textContent!, /条件执行报告/);
	assert.equal(sentence(at(view, ['rules', 0])), '#1 信用分 score 的值 80 大于等于 最低分 的值 60 满足');
	assert.equal(sentence(at(view, ['rules', 1])), '#2 关键条件 已启用 active 的值 false 等于 true 不满足');
	assert.equal(sentence(at(view, ['rules', 2, 'rules', 0])), '#3 标题 title 的值 不为空 未执行');
	assert.equal(at(view, ['rules', 1]).classList.contains('axc-report-decisive'), true);
	assert.equal(at(view, ['rules', 0]).classList.contains('axc-report-decisive'), false);
	const root = at(view, []);
	assert.equal(root.classList.contains('axc-report-group-root'), true);
	assert.ok(within(root).getAllByRole('button', { name: '全部满足' })[0]);
	assert.ok(within(at(view, ['rules', 2])).getByRole('button', { name: '都不满足' }));
	assert.doesNotMatch(view.container.textContent!, /[（(][且或][）)]|取反|技术详情/);
});

test('skipped rules keep their configured comparison and explain the skip on hover', async () => {
	const view = render(<ConditionReportView report={fixture.skipExpected} showSummary={false} />);
	assert.equal(sentence(at(view, ['rules', 0])), '#1 信用分 score 的值 大于等于 minimum 的值 未执行');
	assert.equal(sentence(at(view, ['rules', 1])), '#2 已启用 active 的值 等于 true 未执行');
	const hint = at(view, ['rules', 1]).querySelector<HTMLElement>('.axc-report-status-hint')!;
	assert.equal(hint.tabIndex, 0, 'keyboard and touch users can reach the skip reason');
	await act(async () => {
		fireEvent.focus(hint);
		await sleep(120);
	});
	assert.ok(screen.getByText('前面的分支已命中，本分支未执行'));
	const custom = render(
		<ConditionReportView
			report={fixture.skipExpected}
			catalog={{ fields: [{ name: 'title', label: '标题', operators: [{ name: 'notNull', valueShape: 'scalar' }] }] }}
		/>,
	);
	assert.equal(sentence(at(custom, ['rules', 2, 'rules', 0])), '#3 标题 title 的值 不为空 null 未执行');
});

test('negated groups use their wording and final status without a second negation', () => {
	const view = render(<ConditionReportView report={extra.not} showSummary={false} />);
	const header = at(view, []).querySelector('.axc-report-group-header')!;
	assert.equal(header.textContent, '都不满足不满足');
	assert.equal(sentence(at(view, ['rules', 1])), '#2 分数 score 的值 大于等于 80 未执行');
});

test('false, zero, null, arrays, objects and empty text stay distinguishable', () => {
	const view = render(<ConditionReportView report={extra.values} showSummary={false} />);
	const chips = (path: (string | number)[]) =>
		[...at(view, path).querySelectorAll('.axc-report-chip')].map((chip) => chip.textContent);
	assert.deepEqual(chips(['rules', 0]), ['false', 'false']);
	assert.deepEqual(chips(['rules', 1]), ['0', '0']);
	assert.deepEqual(chips(['rules', 2]), ['null']);
	assert.deepEqual(chips(['rules', 3]), ['["x"]', 'x']);
	assert.deepEqual(chips(['rules', 4]), ['{"a":1}']);
	assert.deepEqual(chips(['rules', 5]), ['""', 'x']);
});

test('filters preserve ancestors and keep rule numbers; collapse hides and restores children', () => {
	const view = render(<ConditionReportView report={fixture.expected} filter={{ status: 'notMatched' }} />);
	assert.ok(!at(view, ['rules', 0]));
	assert.match(sentence(at(view, ['rules', 1])), /^#2 /);
	const toggle = within(at(view, [])).getByRole('button', { name: '全部满足' });
	fireEvent.click(toggle);
	assert.equal(toggle.getAttribute('aria-expanded'), 'false');
	assert.ok(!at(view, ['rules', 1]));
	fireEvent.click(toggle);
	assert.ok(at(view, ['rules', 1]));
	const decisive = render(<ConditionReportView report={fixture.expected} filter={{ decisiveOnly: true }} />);
	assert.ok(!at(decisive, ['rules', 0]));
	assert.ok(at(decisive, ['rules', 1]));
	const noSkipped = render(<ConditionReportView report={fixture.skipExpected} filter={{ showSkipped: false }} />);
	assert.match(noSkipped.container.textContent!, /没有符合筛选条件的条件/);
	const changes: string[][] = [];
	const controlled = render(
		<ConditionReportView
			report={fixture.expected}
			collapsedPaths={[]}
			onCollapsedPathsChange={(paths) => changes.push(paths)}
		/>,
	);
	fireEvent.click(within(at(controlled, [])).getAllByRole('button', { name: '全部满足' })[0]);
	assert.deepEqual(changes, [['[]']]);
});

test('plugin reports distinguish waiting, skipped and completed host call states', () => {
	const waiting = render(<PluginReportView report={plugins.need} />);
	assert.match(waiting.container.textContent!, /等待插件/);
	assert.match(waiting.container.textContent!, /等待调用插件/);
	assert.match(waiting.container.textContent!, /等待插件回复，后置条件未执行/);
	assert.match(waiting.container.textContent!, /插件输入：\{"minimum":80\}/);
	assert.match(waiting.container.textContent!, /未配置前置条件/);
	assert.doesNotMatch(waiting.container.textContent!, /不满足/);
	const skipped = render(<PluginReportView report={plugins.skipped} />);
	assert.match(skipped.container.textContent!, /插件跳过/);
	assert.match(skipped.container.textContent!, /插件未调用/);
	assert.match(skipped.container.textContent!, /插件前置条件未满足，插件未调用/);
	assert.match(skipped.container.textContent!, /#1关键条件最低值minimum的值80大于等于100不满足/);
	const decided = render(<PluginReportView report={plugins.decided} />);
	assert.match(decided.container.textContent!, /插件已调用/);
	assert.match(decided.container.textContent!, /插件输出：\{"score":90\}插件结果：满足/);
});

test('strategy shell shows branch decisions, final decision and host metadata only in details', () => {
	const view = render(<StrategyExecutionReport report={completedReport} catalog={fixture.catalog} />);
	const header = view.container.querySelector('.axc-report-header')!;
	assert.match(header.textContent!, /执行完成 · 共执行 3 个策略/);
	assert.match(header.textContent!, /最终决策通过/);
	assert.match(header.querySelector('details')!.textContent!, /执行 ID：execution-completed.*耗时：42ms/);
	const strategy = view.container.querySelector('.axc-report-strategy')!;
	assert.match(strategy.textContent!, /#1 条件分支策略正式运行命中分支：Else/);
	const branch = strategy.querySelector('.axc-report-branch-header')!;
	assert.equal(branch.textContent, 'If不满足决策拒绝账号未启用');
	assert.equal(branch.querySelector('.axc-report-description')!.textContent, '账号未启用');
	assert.doesNotMatch(strategy.textContent!, /耗时/);
	const selected = [...strategy.querySelectorAll('.axc-report-branch-selected')];
	assert.deepEqual(
		selected.map((item) => item.getAttribute('data-branch-status')),
		['selectedElse'],
		'only the host-selected branch is marked',
	);
	assert.equal(selected[0].querySelector('.axc-report-hit')!.textContent, '命中');
	const elseBranch = view.container.querySelector<HTMLElement>('[data-branch-status="selectedElse"]')!;
	assert.match(elseBranch.textContent!, /进入 Else.*前面分支均未满足，进入 Else 分支/);
	assert.equal(elseBranch.querySelector('.axc-report-condition'), null);
	assert.match(view.container.textContent!, /前面的分支已命中，本分支未执行/);
	assert.match(
		view.container.querySelectorAll('.axc-report-branch-header')[1].textContent!,
		/^Else if 1未执行决策拒绝$/,
	);
	const failed = render(<StrategyExecutionReport report={failedReport} />);
	assert.match(failed.container.textContent!, /执行失败，后续策略已停止/);
	assert.match(failed.container.textContent!, /记录缺少必需字段/);
	assert.match(failed.container.textContent!, /上游执行失败，本分支未执行/);
});

test('decisions show their host label as written; only the host tone chooses the color', () => {
	const strategy = completedReport.strategies[0];
	const report: HostExecutionReport = {
		...completedReport,
		finalDecision: { label: 'deny', tone: 'success' },
		strategies: [
			{
				...strategy,
				branches: [
					{ ...strategy.branches[0], configuredDecision: { label: '通过' } },
					{ ...strategy.branches[1], configuredDecision: { label: '放行', tone: 'success' } },
					{
						...strategy.branches[2],
						configuredDecision: { label: '拒绝' },
						outcome: { status: 'failed', error: { code: 'E1', message: 'boom' } },
					},
				],
			},
		],
	};
	const view = render(<StrategyExecutionReport report={report} />);
	const headers = [...view.container.querySelectorAll('.axc-report-branch-header')].map((item) => item.textContent);
	assert.deepEqual(headers, [
		'If不满足决策通过账号未启用',
		'Else if 1未执行决策放行',
		'Else命中执行失败决策拒绝其余情况',
	]);
	const tones = [...view.container.querySelectorAll('.axc-report-branch-header .axc-report-pill')].map((pill) =>
		pill.classList.contains('axc-report-pill-success'),
	);
	assert.deepEqual(tones, [false, true, false], 'the label 通过 alone never turns green');
	const final = view.container.querySelector('.axc-report-final .axc-report-pill')!;
	assert.equal(final.textContent, 'deny');
	assert.equal(final.classList.contains('axc-report-pill-success'), true);
	assert.equal(
		view.container.querySelector('[data-branch-status="failed"] .axc-report-branch-body .axc-report-chip')!.textContent,
		'{"code":"E1","message":"boom"}',
	);
	const failure = view.container.querySelector('[data-branch-status="failed"] .axc-report-branch-header .semi-tag')!;
	assert.equal(failure.textContent, '执行失败', 'a host failure is the only status shown as a tag');
});

test('condition results are operator chips, never green, red or iconified judgments', () => {
	const view = render(<ConditionReportView report={fixture.expected} showSummary={false} />);
	const statuses = [...view.container.querySelectorAll<HTMLElement>('.axc-report-status')];
	assert.deepEqual(
		statuses.map((status) => [status.tagName, status.dataset.status, status.textContent]),
		[
			['SPAN', 'notMatched', '不满足'],
			['SPAN', 'matched', '满足'],
			['SPAN', 'notMatched', '不满足'],
			['SPAN', 'skipped', '未执行'],
			['SPAN', 'skipped', '未执行'],
		],
	);
	assert.equal(view.container.querySelectorAll('.axc-report-rule .semi-tag, .axc-report-rule .semi-icon').length, 0);
});

test('strategy filters, collapse controls and pending reports work through real controls', () => {
	const view = render(<StrategyExecutionReport report={completedReport} />);
	fireEvent.click(screen.getByRole('checkbox', { name: '仅看不满足' }));
	assert.ok(!at(view, ['rules', 0]));
	assert.ok(at(view, ['rules', 1]));
	fireEvent.click(screen.getByRole('button', { name: '全部收起' }));
	assert.equal(view.container.querySelectorAll('.axc-report-branches').length, 0);
	fireEvent.click(screen.getByRole('button', { name: '全部展开' }));
	assert.ok(view.container.querySelectorAll('.axc-report-group-children').length > 0);
	fireEvent.click(screen.getByRole('checkbox', { name: '显示未执行' }));
	assert.equal(view.container.querySelectorAll('[data-report-status="skipped"]').length, 0);
	assert.equal(view.container.querySelectorAll('[data-branch-status="skipped"]').length, 0);
	fireEvent.click(screen.getByRole('checkbox', { name: '仅看关键条件' }));
	assert.ok(at(view, ['rules', 1]));
	const pending = render(<StrategyExecutionReport report={pendingReport} />);
	assert.match(pending.container.textContent!, /仍在等待插件返回结果/);
	assert.match(pending.container.textContent!, /耗时：—/);
});

test('strategy, branch and group disclosures toggle without losing report state', () => {
	const view = render(<StrategyExecutionReport report={completedReport} />);
	const strategy = view.container.querySelector<HTMLElement>('.axc-report-strategy')!;
	const strategyToggle = within(strategy).getByRole('button', { name: '#1 条件分支策略' });
	fireEvent.click(strategyToggle);
	assert.equal(strategy.querySelector('.axc-report-branches'), null);
	fireEvent.click(strategyToggle);
	const branch = strategy.querySelector<HTMLElement>('.axc-report-branch')!;
	const branchToggle = within(branch).getByRole('button', { name: 'If' });
	fireEvent.click(branchToggle);
	assert.equal(branch.querySelector('.axc-report-branch-body'), null);
	fireEvent.click(branchToggle);
	const groupToggle = within(branch).getAllByRole('button', { name: '全部满足' })[0];
	fireEvent.click(groupToggle);
	assert.equal(branch.querySelector('.axc-report-group-children'), null);
	fireEvent.click(groupToggle);
	assert.ok(branch.querySelector('.axc-report-group-children'));
	const pluginSkipReport = {
		...completedReport,
		strategies: [
			{
				...completedReport.strategies[0],
				selectedBranchId: undefined,
				branches: [
					{
						...completedReport.strategies[0].branches[0],
						outcome: { status: 'evaluated' as const, report: plugins.skipped },
					},
				],
			},
		],
	};
	const skipped = render(<StrategyExecutionReport report={pluginSkipReport} />);
	assert.match(skipped.container.textContent!, /插件跳过/);
	fireEvent.click(screen.getAllByRole('button', { name: '全部收起' }).at(-1)!);
	assert.equal(skipped.container.querySelectorAll('.axc-report-branches').length, 0);
	fireEvent.click(within(skipped.container).getByRole('button', { name: '#1 条件分支策略' }));
	assert.equal(skipped.container.querySelectorAll('.axc-report-branch-body').length, 0);
});

test('JSON export writes the exact host report', async () => {
	const originalCreate = URL.createObjectURL;
	const originalRevoke = URL.revokeObjectURL;
	const originalClick = HTMLAnchorElement.prototype.click;
	let blob: Blob | undefined;
	let name = '';
	URL.createObjectURL = (value) => {
		blob = value as Blob;
		return 'blob:report';
	};
	URL.revokeObjectURL = () => {};
	HTMLAnchorElement.prototype.click = function () {
		name = this.download;
	};
	try {
		render(<StrategyExecutionReport report={completedReport} />);
		fireEvent.click(screen.getByRole('button', { name: '导出 JSON' }));
		assert.equal(name, 'execution-execution-completed.json');
		assert.deepEqual(JSON.parse(await blob!.text()), completedReport);
	} finally {
		URL.createObjectURL = originalCreate;
		URL.revokeObjectURL = originalRevoke;
		HTMLAnchorElement.prototype.click = originalClick;
	}
});

test('views are named landmarks and disclosures point at the content they toggle', () => {
	const view = render(<StrategyExecutionReport report={completedReport} aria-label="本次执行" />);
	assert.ok(screen.getByRole('region', { name: '本次执行' }), 'the host can rename the report');
	assert.ok(screen.getAllByRole('group', { name: '条件执行报告' }).length > 0);
	assert.ok(screen.getByRole('group', { name: '插件执行报告' }));
	for (const button of within(view.container).getAllByRole('button', { name: /^#\d|^If$|^Else/ })) {
		const target = button.getAttribute('aria-controls')!;
		assert.ok(document.getElementById(target), button.textContent!);
	}
});

test('host text wraps in pills and the strategy mode is host text too', () => {
	const strategy = completedReport.strategies[0];
	const long = '很长的宿主决策文字'.repeat(8);
	const view = render(
		<StrategyExecutionReport
			report={{
				...completedReport,
				strategies: [
					{
						...strategy,
						mode: '试运行',
						branches: [{ ...strategy.branches[2], configuredDecision: { label: long } }],
					},
				],
			}}
		/>,
	);
	const pills = [...view.container.querySelectorAll('.axc-report-pill')].map((pill) => pill.textContent);
	assert.deepEqual(pills, ['通过', long]);
	assert.equal(view.container.querySelector('.axc-report-mode')!.textContent, '试运行');
});

test('duplicate ids and a missing selected branch are configuration errors', () => {
	const strategy = completedReport.strategies[0];
	const original = console.error;
	console.error = () => {};
	try {
		const cases: Array<[HostExecutionReport, RegExp]> = [
			[{ ...completedReport, strategies: [strategy, strategy] }, /Duplicate strategy id "condition-strategy"/],
			[
				{ ...completedReport, strategies: [{ ...strategy, branches: [strategy.branches[0], strategy.branches[0]] }] },
				/Duplicate branch id "if"/,
			],
			[
				{ ...completedReport, strategies: [{ ...strategy, selectedBranchId: 'gone' }] },
				/Selected branch "gone" does not exist/,
			],
		];
		for (const [report, message] of cases)
			assert.throws(() => render(<StrategyExecutionReport report={report} />), { name: 'TypeError', message });
	} finally {
		console.error = original;
	}
});
