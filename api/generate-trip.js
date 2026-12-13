// api/generate-trip.js
// Vercel Serverless Function — Groq API is called SERVER-SIDE here.
// GROQ_API_KEY is read from server environment variables (never exposed to browser).

const ALLOWED_BUDGETS = new Set(['Low', 'Medium', 'High']);
const ALLOWED_TRAVEL_TYPES = new Set(['Solo', 'Family', 'Friends', 'Couple']);
const GROQ_TIMEOUT_MS = 45000;

export default async function handler(req, res) {
  // Set CORS headers before handling preflight or method checks
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GROQ_API_KEY || GROQ_API_KEY === 'your_groq_api_key_here') {
    return res.status(500).json({ error: 'Server configuration error: GROQ_API_KEY is not set.' });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const rawDestination = typeof body?.destination === 'string' ? body.destination.trim() : '';
  const daysNum = Number(body?.days);
  const budget = typeof body?.budget === 'string' ? body.budget.trim() : '';
  const travelType = typeof body?.travelType === 'string' ? body.travelType.trim() : '';
  const interests = Array.isArray(body?.interests)
    ? body.interests.filter((i) => typeof i === 'string' && i.trim()).slice(0, 10)
    : [];
  const foodPreference = typeof body?.foodPreference === 'string' && body.foodPreference.trim()
    ? body.foodPreference.trim().slice(0, 40)
    : 'Any';

  if (!rawDestination || rawDestination.length > 120) {
    return res.status(400).json({ error: 'Please provide a valid destination (1-120 characters).' });
  }
  if (!Number.isInteger(daysNum) || daysNum < 1 || daysNum > 30) {
    return res.status(400).json({ error: 'Duration must be an integer between 1 and 30 days.' });
  }
  if (!ALLOWED_BUDGETS.has(budget)) {
    return res.status(400).json({ error: 'Invalid budget tier. Must be Low, Medium, or High.' });
  }
  if (!ALLOWED_TRAVEL_TYPES.has(travelType)) {
    return res.status(400).json({ error: 'Invalid travel type. Must be Solo, Family, Friends, or Couple.' });
  }

  const interestsList = interests.length > 0 ? interests.join(', ') : 'General exploration';

  const prompt = `Create a detailed, realistic, and personalized travel itinerary for the following parameters:

- Destination: ${rawDestination}
- Duration: ${daysNum} days
- Budget Tier: ${budget}
- Travel Style: ${travelType}
- Traveler Interests: ${interestsList}
- Food Preference: ${foodPreference}

Return ONLY a valid, raw JSON object matching the exact structure below (no text before or after the JSON):

{
  "destination": ${JSON.stringify(rawDestination)},
  "days": ${daysNum},
  "budget": ${JSON.stringify(budget)},
  "travelType": ${JSON.stringify(travelType)},
  "interests": ${JSON.stringify(interests)},
  "foodPreference": ${JSON.stringify(foodPreference)},
  "bestTimeToVisit": "string (e.g. October to March)",
  "overallEstimatedBudget": "string (e.g. ₹15,000 - ₹20,000 per person)",
  "travelTips": [
    "Tip 1 regarding transport or culture",
    "Tip 2 regarding local etiquette or tickets",
    "Tip 3 regarding clothing or safety"
  ],
  "recommendedHotels": [
    {
      "name": "Hotel Name 1",
      "address": "Locality, City",
      "pricePerNight": "₹X,XXX/night"
    },
    {
      "name": "Hotel Name 2",
      "address": "Locality, City",
      "pricePerNight": "₹X,XXX/night"
    }
  ],
  "itinerary": [
    {
      "day": 1,
      "title": "Day 1 Title (e.g. Arrival & Heritage Tour)",
      "estimatedDailyBudget": "₹X,XXX",
      "foodRecommendations": ["Famous local dish 1", "Recommended eatery 2"],
      "morning": {
        "timeSlot": "Morning",
        "title": "Morning Activity Title",
        "description": "Detailed description of morning activity",
        "placesToVisit": ["Place 1", "Place 2"],
        "recommendedFood": "Breakfast recommendation matching ${foodPreference} preference"
      },
      "afternoon": {
        "timeSlot": "Afternoon",
        "title": "Afternoon Activity Title",
        "description": "Detailed description of afternoon activity",
        "placesToVisit": ["Place 3"],
        "recommendedFood": "Lunch recommendation matching ${foodPreference} preference"
      },
      "evening": {
        "timeSlot": "Evening",
        "title": "Evening Activity Title",
        "description": "Detailed description of evening activity",
        "placesToVisit": ["Place 4"],
        "recommendedFood": "Dinner recommendation matching ${foodPreference} preference"
      }
    }
  ]
}

Ensure the itinerary array has exactly ${daysNum} day objects (day 1 through day ${daysNum}). Tailor all food recommendations strictly to the "${foodPreference}" preference, and make locations, costs in INR (₹), and food suggestions authentic to ${rawDestination}, India.`;

  // Use openai/gpt-oss-20b as the only Groq model
  const model = 'openai/gpt-oss-20b';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert AI Travel Planner specializing in Indian travel and tourism. Output ONLY valid, raw JSON with no markdown backticks or commentary.'
          },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
        max_tokens: 8192
      })
    });

    clearTimeout(timeoutId);

    if (!groqRes.ok) {
      const errData = await groqRes.json().catch(() => ({}));
      const errMsg = errData?.error?.message || `Groq API error ${groqRes.status}`;
      const status = groqRes.status === 429 ? 429 : 502;
      console.warn(`Model ${model} failed (${groqRes.status}): ${errMsg}`);
      return res.status(status).json({ error: getApiErrorMessage(errMsg) });
    }

    const groqData = await groqRes.json();
    const content = groqData.choices?.[0]?.message?.content;
    if (!content) {
      return res.status(502).json({ error: 'Empty response from AI server. Please try again.' });
    }

    // Clean markdown fences if present
    let cleanJson = content.trim();
    if (cleanJson.startsWith('```json')) {
      cleanJson = cleanJson.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(cleanJson);
    if (!parsed || !Array.isArray(parsed.itinerary) || parsed.itinerary.length === 0) {
      return res.status(502).json({ error: 'AI returned an invalid itinerary format. Please try again.' });
    }

    const normalizedItinerary = parsed.itinerary.map((dayItem, idx) => ({
      day: Number(dayItem?.day) || idx + 1,
      title: typeof dayItem?.title === 'string' && dayItem.title.trim() ? dayItem.title : `Day ${idx + 1} Exploration`,
      estimatedDailyBudget: typeof dayItem?.estimatedDailyBudget === 'string' ? dayItem.estimatedDailyBudget : '',
      foodRecommendations: Array.isArray(dayItem?.foodRecommendations) ? dayItem.foodRecommendations : [],
      morning: normalizeSlot(dayItem?.morning, 'Morning'),
      afternoon: normalizeSlot(dayItem?.afternoon, 'Afternoon'),
      evening: normalizeSlot(dayItem?.evening, 'Evening')
    }));

    return res.status(200).json({
      destination: rawDestination,
      days: daysNum,
      budget,
      travelType,
      interests,
      foodPreference,
      bestTimeToVisit: typeof parsed.bestTimeToVisit === 'string' ? parsed.bestTimeToVisit : 'October to March',
      overallEstimatedBudget: typeof parsed.overallEstimatedBudget === 'string' ? parsed.overallEstimatedBudget : '',
      travelTips: Array.isArray(parsed.travelTips) ? parsed.travelTips : [],
      recommendedHotels: Array.isArray(parsed.recommendedHotels) ? parsed.recommendedHotels : [],
      itinerary: normalizedItinerary,
      _model: model
    });
  } catch (err) {
    clearTimeout(timeoutId);
    const isTimeout = err?.name === 'AbortError';
    const message = isTimeout ? 'timeout: Groq AI request timed out' : (err?.message || 'Unknown error');
    console.warn(`Model ${model} threw error:`, message);
    return res.status(isTimeout ? 504 : 502).json({
      error: getApiErrorMessage(message)
    });
  }
}

function normalizeSlot(slot, timeSlot) {
  return {
    timeSlot,
    title: typeof slot?.title === 'string' ? slot.title : `${timeSlot} Exploration`,
    description: typeof slot?.description === 'string' ? slot.description : '',
    placesToVisit: Array.isArray(slot?.placesToVisit) ? slot.placesToVisit : [],
    recommendedFood: typeof slot?.recommendedFood === 'string' ? slot.recommendedFood : undefined
  };
}

function getApiErrorMessage(message) {
  if (!message) return 'Failed to generate itinerary. Please try again.';
  if (message.includes('rate_limit') || message.includes('429')) return 'AI rate limit exceeded. Please try again in a few moments.';
  if (message.includes('401') || message.includes('invalid_api_key')) return 'Server AI configuration error. Please contact support.';
  if (message.includes('model_not_found') || message.includes('404')) return 'AI model unavailable. Please try again later.';
  if (message.includes('timeout') || message.includes('504')) return 'AI request timed out. Please try again.';
  return 'Failed to generate itinerary. Please try again.';
}
