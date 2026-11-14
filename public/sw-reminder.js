// public/sw-reminder.js
// Custom service worker logic for WeatherBoard daily reminders.
// Plain JS, loaded via workbox.importScripts in vite.config.ts. No external imports.

const SETTINGS_CACHE_NAME = 'weatherboard-settings';
const SETTINGS_CACHE_KEY = '/__reminder-settings';

function getLocalDateString(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLocalTimeString(d) {
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function getWeatherDesc(code) {
  if (code === 0) return 'clear sky';
  if (code === 1) return 'mainly clear';
  if (code === 2) return 'few clouds';
  if (code === 3) return 'overcast';
  if (code >= 45 && code <= 48) return 'foggy';
  if (code >= 51 && code <= 55) return 'drizzle';
  if (code >= 61 && code <= 65) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'rain showers';
  if (code >= 85 && code <= 86) return 'snow showers';
  if (code >= 95) return 'thunderstorm';
  return 'few clouds';
}

async function handleDailyReminder() {
  try {
    if (!('caches' in self)) return;
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    const response = await cache.match(SETTINGS_CACHE_KEY);
    if (!response) return;

    let settings;
    try {
      settings = await response.json();
    } catch {
      return;
    }

    if (!settings || !settings.enabled || !settings.time || !settings.city) {
      return;
    }

    const now = new Date();
    const todayStr = getLocalDateString(now);
    const currentTimeStr = getLocalTimeString(now);

    if (currentTimeStr < settings.time || settings.lastShownDate === todayStr) {
      return;
    }

    const city = settings.city;
    const cityName = city.name || 'your city';
    let body = `Check today's weather in ${cityName}`;

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(city.lat)}&longitude=${encodeURIComponent(city.lon)}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.current && typeof data.current.temperature_2m === 'number') {
          const curTemp = Math.round(data.current.temperature_2m);
          const desc = getWeatherDesc(data.current.weather_code);
          let summary = `${curTemp}°C, ${desc}.`;
          if (
            data.daily &&
            Array.isArray(data.daily.temperature_2m_max) &&
            Array.isArray(data.daily.temperature_2m_min) &&
            typeof data.daily.temperature_2m_max[0] === 'number' &&
            typeof data.daily.temperature_2m_min[0] === 'number'
          ) {
            const high = Math.round(data.daily.temperature_2m_max[0]);
            const low = Math.round(data.daily.temperature_2m_min[0]);
            summary += ` High ${high}°, low ${low}°.`;
          }
          body = summary;
        }
      }
    } catch {
      // If the fetch fails, still show "Check today's weather in {city}"
      body = `Check today's weather in ${cityName}`;
    }

    await self.registration.showNotification(`Weather in ${cityName}`, {
      body,
      tag: `weatherboard-daily-${todayStr}`,
      icon: '/pwa-192x192.png',
      badge: '/favicon.svg',
    });

    settings.lastShownDate = todayStr;
    await cache.put(
      SETTINGS_CACHE_KEY,
      new Response(JSON.stringify(settings), {
        headers: { 'Content-Type': 'application/json' },
      })
    );
  } catch {
    // Never throw
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'weatherboard-daily') {
    event.waitUntil(
      handleDailyReminder().catch(() => {
        // Never throw
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  try {
    event.notification.close();
    event.waitUntil(
      (async () => {
        try {
          const windowClients = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
          });
          for (const client of windowClients) {
            if ('focus' in client) {
              return await client.focus();
            }
          }
          if (self.clients.openWindow) {
            return await self.clients.openWindow('/');
          }
        } catch {
          // Never throw
        }
      })()
    );
  } catch {
    // Never throw
  }
});
