import { createRoot } from 'react-dom/client';
import { ChatComposer } from '../../packages/chat/src/composer/index.js';
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import '../../packages/chat/src/styles.css';
createRoot(document.getElementById('root')!).render(
	<div style={{ padding: 32, width: 640 }}>
		<h2>消息输入框 · 悬停与聚焦</h2>
		<ChatComposer threadId="visual" running={false} sendModes={['send']} onSend={async () => undefined} />
	</div>,
);
