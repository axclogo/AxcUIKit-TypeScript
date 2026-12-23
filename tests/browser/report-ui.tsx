import { createRoot } from 'react-dom/client';
import { StrategyExecutionReport } from '@axclogo/uikit/report';
import { catalog, completedReport } from '../../packages/report/demo/data.js';
import '@axclogo/uikit/report/styles.css';

createRoot(document.getElementById('root')!).render(
	<StrategyExecutionReport report={completedReport} catalog={catalog} />,
);
