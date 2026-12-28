// Shows Crew notifications and opens the right screen when one is pressed.
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.title || '24FPS Crew', { icon: '/images/email/24fps-email-logo.png', badge: '/images/email/24fps-email-logo.png', data: { url: m.url || '/', conv: m.conv }, body: m.body,
    // A chat keeps to one notification, which can be answered where the phone allows it.
    ...(m.conv ? { tag: 'chat-' + m.conv, renotify: true, actions: [{ action: 'reply', type: 'text', title: 'Reply', placeholder: 'Message' }] } : {}) }).then(async () => {
    // While Crew is closed the icon counts the notifications still waiting.  Opening it puts the true number there.
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge((await self.registration.getNotifications()).length).catch(() => {});
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url, conv } = e.notification.data;
  const words = e.action === 'reply' && (e.reply || '').trim();
  if (words) {
    e.waitUntil(fetch('/api/crew/classroom', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'chat', act: 'reply', conv, text: words }) })
      .then((r) => r.json().then((d) => { if (!r.ok || d.error) throw new Error(d.error); }))
      .catch(() => self.registration.showNotification('Your reply was not sent', { body: words, icon: '/images/email/24fps-email-logo.png', data: { url } })));
    return;
  }
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => 'focus' in c);
    return open ? open.navigate(url).then((c) => c && c.focus()) : clients.openWindow(url);
  }));
});
