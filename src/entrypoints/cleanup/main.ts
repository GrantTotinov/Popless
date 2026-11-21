import '../../lib/ui.css';
import { localize, t, type MessageKey } from '../../lib/i18n';

localize();
const firefox = import.meta.env.FIREFOX;
const steps: MessageKey[] = firefox
  ? ['cleanupFirefox1', 'cleanupFirefox2', 'cleanupFirefox3']
  : ['cleanupChrome1', 'cleanupChrome2', 'cleanupChrome3'];
const list = document.getElementById('steps')!;
for (const key of steps)
  list.append(Object.assign(document.createElement('li'), { textContent: t(key) }));

// Chrome and Edge let extensions open their settings pages. Firefox does not open about:preferences.
if (!firefox) {
  const url = `${import.meta.env.EDGE ? 'edge' : 'chrome'}://settings/content/notifications`;
  document.getElementById('open-row')!.hidden = false;
  document
    .getElementById('open')!
    .addEventListener('click', () => void browser.tabs.create({ url }));
}
