/* QALB Service Worker v3 — Web Push, Notification Deep-Link & Safe Cache Cleanup */
/* Loaded via Workbox importScripts('push-sw.js') in production and directly in dev mode. */

const LEGACY_STATIC_CACHE_NAMES = new Set([
  'noor-pdfjs-runtime-v1',
  'noor-google-fonts-v1',
]);

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (typeof caches === 'undefined') return;
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (LEGACY_STATIC_CACHE_NAMES.has(key)) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        })
      );
    })()
  );
});

function buildScopeAssetUrl(relativePath) {
  try {
    return new URL(relativePath, self.registration.scope).href;
  } catch {
    return relativePath;
  }
}

function buildTargetAppUrl(rawUrl) {
  try {
    const scopeUrl = new URL(self.registration.scope);
    if (!rawUrl || typeof rawUrl !== 'string') {
      return scopeUrl.href;
    }
    const trimmed = rawUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    if (trimmed.startsWith('?')) {
      return `${scopeUrl.origin}${scopeUrl.pathname}${trimmed}`;
    }
    const cleaned = trimmed.replace(/^\/+/, '');
    return new URL(cleaned, scopeUrl).href;
  } catch {
    return '/';
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      if (event.data) {
        try {
          data = event.data.json();
        } catch {
          try {
            const text = event.data.text();
            data = { title: 'QALB', body: text };
          } catch {
            data = {};
          }
        }
      }

      const title =
        typeof data.title === 'string' && data.title.trim()
          ? data.title.trim()
          : 'QALB Reminder';
      const body =
        typeof data.body === 'string' && data.body.trim()
          ? data.body.trim()
          : 'Open QALB to view your Islamic schedule.';
      const tag =
        typeof data.tag === 'string' && data.tag.trim()
          ? data.tag.trim()
          : `noor-push-${Date.now()}`;

      await self.registration.showNotification(title, {
        body,
        icon: buildScopeAssetUrl('pwa-192x192.png'),
        badge: buildScopeAssetUrl('pwa-192x192.png'),
        tag,
        renotify: true,
        requireInteraction: false,
        vibrate: [160, 80, 160],
        data: {
          url: typeof data.url === 'string' ? data.url : '',
          category: typeof data.category === 'string' ? data.category : 'prayer',
          prayerKey: typeof data.prayerKey === 'string' ? data.prayerKey : undefined,
          duaCategory: typeof data.duaCategory === 'string' ? data.duaCategory : undefined,
        },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const payloadData = (event.notification && event.notification.data) || {};
  const targetUrl = buildTargetAppUrl(payloadData.url);

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const scopeHref = self.registration.scope;
      for (const client of windowClients) {
        if (client.url && (client.url.startsWith(scopeHref) || new URL(client.url).origin === new URL(scopeHref).origin)) {
          if ('focus' in client) {
            await client.focus();
          }
          client.postMessage({
            type: 'NOOR_NOTIFICATION_NAVIGATE',
            data: payloadData,
          });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const oldSub = event.oldSubscription;
        const appServerKey = oldSub && oldSub.options ? oldSub.options.applicationServerKey : null;
        if (!appServerKey || !self.registration.pushManager) {
          return;
        }
        const nextSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        const json = nextSub.toJSON();
        for (const client of windowClients) {
          client.postMessage({
            type: 'NOOR_PUSH_SUBSCRIPTION_CHANGED',
            subscription: json,
          });
        }
      } catch {
        // Client will re-verify subscription on next app open
      }
    })()
  );
});
