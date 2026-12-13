// api/weather.js
// Vercel Serverless Function — OpenWeather API proxy so OPENWEATHER_API_KEY can remain server-side.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cityRaw = typeof req.query?.city === 'string' ? req.query.city.trim() : '';
  if (!cityRaw) {
    return res.status(400).json({ error: 'Missing required query parameter: city' });
  }

  const API_KEY = process.env.OPENWEATHER_API_KEY;
  if (!API_KEY || API_KEY === 'your_openweather_api_key_here' || API_KEY === 'YOUR_OPENWEATHER_API_KEY_HERE') {
    return res.status(200).json({ fallback: true, reason: 'OpenWeather API Key is unconfigured.' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(cityRaw)}&appid=${API_KEY}&units=metric`;
    let response = await fetch(url, { signal: controller.signal });

    if (response.status === 404 && cityRaw.includes(' ')) {
      const firstWord = cityRaw.split(' ')[0];
      const retryUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(firstWord)}&appid=${API_KEY}&units=metric`;
      response = await fetch(retryUrl, { signal: controller.signal });
    }

    clearTimeout(timeoutId);

    if (!response.ok) {
      return res.status(200).json({
        fallback: true,
        status: response.status,
        reason: response.status === 404
          ? `City "${cityRaw}" not found on OpenWeather.`
          : `Weather service returned status ${response.status}.`
      });
    }

    const data = await response.json();
    const iconCode = data.weather?.[0]?.icon || '01d';
    return res.status(200).json({
      cityName: data.name,
      temperature: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      weatherCondition: data.weather?.[0]?.main || 'Clear',
      weatherDescription: data.weather?.[0]?.description || 'Clear sky',
      humidity: data.main.humidity,
      windSpeed: Math.round((data.wind?.speed || 0) * 3.6),
      weatherIcon: `https://openweathermap.org/img/wn/${iconCode}@2x.png`
    });
  } catch (err) {
    clearTimeout(timeoutId);
    return res.status(200).json({
      fallback: true,
      reason: err?.name === 'AbortError' ? 'Weather request timed out.' : 'Network error while fetching weather.'
    });
  }
}

