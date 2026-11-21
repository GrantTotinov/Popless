// Page world, every frame, before any page script. Registered by the background script with the
// user's allowed sites excluded. Answers "no" to notification requests, without a prompt.
// Sites the user already allowed or blocked in the browser are left alone.
import { BLOCKED_EVENT, wrap } from '../lib/events';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  world: 'MAIN',
  registration: 'runtime',
  main() {
    guardNotifications();
  },
});

function guardNotifications() {
  const N = window.Notification;
  if (!N) return;
  const dispatch = EventTarget.prototype.dispatchEvent; // before a page script can replace it
  let reported = false; // pages ask again and again: one message per page is enough
  const report = () => {
    if (reported) return;
    reported = true;
    const detail = JSON.stringify({ kind: 'notification' });
    dispatch.call(window, new CustomEvent(BLOCKED_EVENT, { detail }));
  };
  const undecided = () => N.permission === 'default';

  wrap(
    N,
    'requestPermission',
    (request) =>
      function (callback?: NotificationPermissionCallback) {
        if (!undecided()) return request.call(N, callback);
        report();
        callback?.('denied');
        return Promise.resolve<NotificationPermission>('denied');
      },
  );
  // Subscribing to push messages shows the same prompt.
  wrap(
    window.PushManager?.prototype,
    'subscribe',
    (subscribe) =>
      function (this: PushManager, options?: PushSubscriptionOptionsInit) {
        if (!undecided()) return subscribe.call(this, options);
        report();
        return Promise.reject(
          new DOMException('Registration failed - permission denied', 'NotAllowedError'),
        );
      },
  );
}
