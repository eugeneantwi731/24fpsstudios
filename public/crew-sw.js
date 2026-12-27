// Shows Crew notifications and opens the right screen when one is pressed.
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.title || '24FPS Crew', { icon: '/images/email/24fps-email-logo.png', badge: '/images/email/24fps-email-logo.png', data: { url: m.url || '/' } }).then(async () => {
    // While Crew is closed the icon counts the notifications still waiting.  Opening it puts the true number there.
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge((await self.registration.getNotifications()).length).catch(() => {});
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data.url;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => 'focus' in c);
    return open ? open.navigate(url).then((c) => c && c.focus()) : clients.openWindow(url);
  }));
});
