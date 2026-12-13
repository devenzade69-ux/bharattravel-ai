export interface WeatherData {
  cityName: string;
  temperature: number;
  feelsLike: number;
  weatherCondition: string;
  weatherDescription: string;
  humidity: number;
  windSpeed: number;
  weatherIcon: string;
  error?: string;
}

/**
 * Extracts primary city name from location strings (e.g. "Udaipur, Rajasthan, India" -> "Udaipur")
 */
export const extractCityName = (cityInput: string): string => {
  if (!cityInput) return 'Delhi';
  const parts = cityInput.split(/[,/]/);
  return parts[0].trim();
};

/**
 * Fetch live destination weather via the secure server-side /api/weather endpoint.
 * Keeps OpenWeather API credentials off the client bundle.
 */
export const getWeather = async (city: string): Promise<WeatherData> => {
  const cleanCity = extractCityName(city);

  try {
    const response = await fetch(`/api/weather?city=${encodeURIComponent(cleanCity)}`);
    if (!response.ok) {
      return getFallbackWeatherData(cleanCity, `Weather service unavailable (${response.status}).`);
    }

    const data = await response.json();
    if (data.fallback || !data.cityName) {
      return getFallbackWeatherData(cleanCity, data.reason || 'Showing estimated climate profile.');
    }

    return data as WeatherData;
  } catch (err: any) {
    console.error('Error fetching weather via /api/weather:', err);
    return getFallbackWeatherData(cleanCity, 'Network error while fetching weather data.');
  }
};

/**
 * Backward compatibility alias for existing components
 */
export const fetchDestinationWeather = getWeather;

const getFallbackWeatherData = (city: string, errorMessage?: string): WeatherData => {
  const lower = city.toLowerCase();

  let temp = 27;
  let feels = 28;
  let condition = 'Clear';
  let desc = 'Pleasant & Moderate Climate';
  let hum = 55;
  let wind = 12;
  let icon = 'https://openweathermap.org/img/wn/01d@2x.png';

  if (lower.includes('goa') || lower.includes('mumbai') || lower.includes('kochi') || lower.includes('kerala')) {
    temp = 29;
    feels = 32;
    condition = 'Clouds';
    desc = 'Humid Tropical Breeze';
    hum = 78;
    wind = 14;
    icon = 'https://openweathermap.org/img/wn/02d@2x.png';
  } else if (lower.includes('manali') || lower.includes('shimla') || lower.includes('leh') || lower.includes('ladakh') || lower.includes('dharamshala')) {
    temp = 16;
    feels = 15;
    condition = 'Clear';
    desc = 'Crisp Mountain Air';
    hum = 45;
    wind = 8;
    icon = 'https://openweathermap.org/img/wn/01d@2x.png';
  } else if (lower.includes('jaipur') || lower.includes('udaipur') || lower.includes('jaisalmer') || lower.includes('rajasthan')) {
    temp = 28;
    feels = 29;
    condition = 'Sunny';
    desc = 'Clear & Sunny Skies';
    hum = 38;
    wind = 10;
    icon = 'https://openweathermap.org/img/wn/01d@2x.png';
  }

  return {
    cityName: city,
    temperature: temp,
    feelsLike: feels,
    weatherCondition: condition,
    weatherDescription: desc,
    humidity: hum,
    windSpeed: wind,
    weatherIcon: icon,
    error: errorMessage
  };
};
