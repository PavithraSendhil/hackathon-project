require('dotenv').config();
const OpenAI = require('openai');

// ── OpenAI client (lazy init) ──────────────────────────────────────────────
let openai = null;
function getClient() {
  if (!openai && process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here') {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openai;
}

// ── Prediction rules (exact thresholds as specified) ──────────────────────
//  Flood:      rainfall > 80  AND humidity > 70
//  Cyclone:    windSpeed > 60
//  Wildfire:   temperature > 40 AND humidity < 30
//  Earthquake: seismicActivity > 6

// ── Severity bands per disaster type ──────────────────────────────────────
//  Each band defines the threshold at which that severity kicks in.
//  Values are checked from critical → high → moderate so the highest match wins.

const SEVERITY_BANDS = {
  Flood: [
    // { severity, minRainfall, minHumidity, riskScoreBase, confidenceBase }
    { severity: 'critical', minRainfall: 160, minHumidity: 85, riskBase: 90, confBase: 0.95 },
    { severity: 'high',     minRainfall: 120, minHumidity: 78, riskBase: 72, confBase: 0.85 },
    { severity: 'moderate', minRainfall:  80, minHumidity: 70, riskBase: 52, confBase: 0.72 },
  ],
  Cyclone: [
    { severity: 'critical', minWindSpeed: 140, riskBase: 92, confBase: 0.93 },
    { severity: 'high',     minWindSpeed: 100, riskBase: 74, confBase: 0.83 },
    { severity: 'moderate', minWindSpeed:  60, riskBase: 54, confBase: 0.68 },
  ],
  Wildfire: [
    { severity: 'critical', minTemp: 50, maxHumidity: 15, riskBase: 91, confBase: 0.92 },
    { severity: 'high',     minTemp: 45, maxHumidity: 22, riskBase: 73, confBase: 0.82 },
    { severity: 'moderate', minTemp: 40, maxHumidity: 30, riskBase: 53, confBase: 0.70 },
  ],
  Earthquake: [
    { severity: 'critical', minSeismic: 8.0, riskBase: 95, confBase: 0.94 },
    { severity: 'high',     minSeismic: 7.0, riskBase: 78, confBase: 0.84 },
    { severity: 'moderate', minSeismic: 6.0, riskBase: 55, confBase: 0.65 },
  ],
};

const SEVERITY_ORDER = { low: 0, moderate: 1, high: 2, critical: 3 };

// ── Evacuation recommendations ─────────────────────────────────────────────
const EVACUATION_RECS = {
  Flood: {
    critical: 'IMMEDIATE EVACUATION: Move to high ground now. Avoid all roads near rivers or drainage channels. Use designated evacuation routes only.',
    high:     'PREPARE TO EVACUATE: Pack essentials and be ready to move. Monitor water levels. Avoid low-lying areas.',
    moderate: 'STAY ALERT: Avoid flood-prone areas. Keep emergency kit ready. Follow local authority instructions.',
  },
  Cyclone: {
    critical: 'IMMEDIATE EVACUATION: Leave coastal and low-lying areas now. Seek reinforced shelter inland. Do not return until all-clear is issued.',
    high:     'EVACUATE COASTAL ZONES: Move inland immediately. Secure loose objects. Stay away from windows.',
    moderate: 'SHELTER IN PLACE: Secure your home. Stock emergency supplies. Monitor weather updates closely.',
  },
  Wildfire: {
    critical: 'IMMEDIATE EVACUATION: Leave the area now via designated routes. Do not delay. Cover nose and mouth. Avoid smoke-filled roads.',
    high:     'PREPARE TO EVACUATE: Pack go-bag. Clear vegetation around home. Be ready to leave within minutes.',
    moderate: 'FIRE WATCH: Avoid outdoor burning. Keep garden watered. Know your nearest evacuation route.',
  },
  Earthquake: {
    critical: 'DROP, COVER, HOLD ON: Move away from buildings immediately after shaking stops. Expect aftershocks. Evacuate damaged structures.',
    high:     'EVACUATE UNSAFE BUILDINGS: Check for structural damage. Avoid elevators. Move to open areas away from power lines.',
    moderate: 'STAY CAUTIOUS: Secure heavy furniture. Know your safe spots. Keep emergency kit accessible.',
  },
};

// ── Alert messages ─────────────────────────────────────────────────────────
const ALERT_MESSAGES = {
  Flood: {
    critical: '🚨 CRITICAL FLOOD WARNING: Extreme rainfall and high humidity detected. Catastrophic flooding imminent. Evacuate immediately.',
    high:     '⚠️ FLOOD WARNING: Heavy rainfall with elevated humidity. Significant flooding expected. Prepare for evacuation.',
    moderate: '⚠️ FLOOD WATCH: Rainfall and humidity levels rising. Flood risk developing. Stay alert.',
  },
  Cyclone: {
    critical: '🚨 CRITICAL CYCLONE WARNING: Extreme wind speeds detected. Destructive cyclone imminent. Evacuate coastal areas now.',
    high:     '⚠️ CYCLONE WARNING: Dangerous wind speeds recorded. Severe cyclone conditions developing. Evacuate coastal zones.',
    moderate: '⚠️ CYCLONE WATCH: Wind speeds exceeding safe thresholds. Cyclone conditions possible. Monitor updates.',
  },
  Wildfire: {
    critical: '🚨 CRITICAL WILDFIRE WARNING: Extreme heat and very low humidity. Catastrophic fire conditions. Evacuate immediately.',
    high:     '⚠️ WILDFIRE WARNING: High temperature and low humidity detected. Dangerous fire conditions. Prepare to evacuate.',
    moderate: '⚠️ WILDFIRE WATCH: Elevated temperature with low humidity. Fire risk elevated. Avoid outdoor burning.',
  },
  Earthquake: {
    critical: '🚨 CRITICAL SEISMIC ALERT: Major seismic activity detected. Severe earthquake risk. Evacuate unstable structures immediately.',
    high:     '⚠️ EARTHQUAKE WARNING: High seismic activity recorded. Significant earthquake risk. Secure yourself and prepare to evacuate.',
    moderate: '⚠️ SEISMIC WATCH: Elevated seismic activity detected. Earthquake risk present. Review emergency procedures.',
  },
};

// ── Response actions ───────────────────────────────────────────────────────
const RESPONSE_ACTIONS = {
  Flood: [
    'Deploy water rescue teams immediately',
    'Issue evacuation orders for low-lying areas',
    'Set up emergency shelters on high ground',
    'Coordinate with water management authorities',
    'Distribute clean water and food supplies',
  ],
  Cyclone: [
    'Issue mandatory evacuation orders for coastal zones',
    'Reinforce emergency shelters',
    'Pre-position relief supplies inland',
    'Coordinate with coast guard for sea rescues',
    'Monitor storm surge levels continuously',
  ],
  Wildfire: [
    'Mobilize firefighting units immediately',
    'Establish firebreaks to contain spread',
    'Evacuate residents in the fire path',
    'Deploy aerial water-bombing aircraft',
    'Set up air quality monitoring stations',
  ],
  Earthquake: [
    'Deploy urban search and rescue (USAR) teams',
    'Assess structural integrity of buildings',
    'Set up field hospitals for casualties',
    'Restore critical utilities (gas, water, power)',
    'Issue aftershock warnings to the public',
  ],
};

// ── Estimated impact by severity ───────────────────────────────────────────
const IMPACT_ESTIMATES = {
  critical: { affectedKm2: '500–2000', populationAtRisk: '50,000–500,000', infrastructureRisk: 'Catastrophic' },
  high:     { affectedKm2: '100–500',  populationAtRisk: '10,000–50,000',  infrastructureRisk: 'Severe' },
  moderate: { affectedKm2: '20–100',   populationAtRisk: '1,000–10,000',   infrastructureRisk: 'Moderate' },
  low:      { affectedKm2: '<20',       populationAtRisk: '<1,000',          infrastructureRisk: 'Minor' },
};

// ── Risk score calculation ─────────────────────────────────────────────────
// Returns 0–100 based on how far the reading exceeds the trigger threshold.
function calcRiskScore(type, severity, reading) {
  const { rainfall = 0, humidity = 50, windSpeed = 0, temperature = 25, seismicActivity = 0 } = reading;
  let raw = 0;

  switch (type) {
    case 'Flood': {
      // Normalise: rainfall 80→160 maps to 50→100, humidity 70→100 maps to 0→50
      const rScore = Math.min(100, ((rainfall - 80) / 80) * 50 + 50);
      const hScore = Math.min(50, ((humidity - 70) / 30) * 50);
      raw = Math.min(100, (rScore * 0.7 + hScore * 0.3));
      break;
    }
    case 'Cyclone': {
      // windSpeed 60→180 maps to 50→100
      raw = Math.min(100, ((windSpeed - 60) / 120) * 50 + 50);
      break;
    }
    case 'Wildfire': {
      // temp 40→55 maps to 50→100, humidity 30→0 maps to 0→50
      const tScore = Math.min(100, ((temperature - 40) / 15) * 50 + 50);
      const hScore = Math.min(50, ((30 - humidity) / 30) * 50);
      raw = Math.min(100, (tScore * 0.6 + hScore * 0.4));
      break;
    }
    case 'Earthquake': {
      // seismic 6→10 maps to 50→100
      raw = Math.min(100, ((seismicActivity - 6) / 4) * 50 + 50);
      break;
    }
    default:
      raw = 50;
  }

  return Math.max(1, Math.round(raw));
}

// ── Core heuristic prediction engine ──────────────────────────────────────
function predictFromEnvironment(reading) {
  const {
    rainfall = 0,
    humidity = 50,
    windSpeed = 0,
    temperature = 25,
    seismicActivity = 0,
  } = reading;

  const predictions = [];

  // ── Flood: rainfall > 80 AND humidity > 70 ────────────────────────────
  if (rainfall > 80 && humidity > 70) {
    for (const band of SEVERITY_BANDS.Flood) {
      if (rainfall >= band.minRainfall && humidity >= band.minHumidity) {
        predictions.push(buildPrediction('Flood', band, reading));
        break;
      }
    }
    // If no band matched (just above base threshold), use moderate
    if (!predictions.find(p => p.type === 'Flood')) {
      predictions.push(buildPrediction('Flood', SEVERITY_BANDS.Flood[2], reading));
    }
  }

  // ── Cyclone: windSpeed > 60 ───────────────────────────────────────────
  if (windSpeed > 60) {
    for (const band of SEVERITY_BANDS.Cyclone) {
      if (windSpeed >= band.minWindSpeed) {
        predictions.push(buildPrediction('Cyclone', band, reading));
        break;
      }
    }
    if (!predictions.find(p => p.type === 'Cyclone')) {
      predictions.push(buildPrediction('Cyclone', SEVERITY_BANDS.Cyclone[2], reading));
    }
  }

  // ── Wildfire: temperature > 40 AND humidity < 30 ──────────────────────
  if (temperature > 40 && humidity < 30) {
    for (const band of SEVERITY_BANDS.Wildfire) {
      if (temperature >= band.minTemp && humidity <= band.maxHumidity) {
        predictions.push(buildPrediction('Wildfire', band, reading));
        break;
      }
    }
    if (!predictions.find(p => p.type === 'Wildfire')) {
      predictions.push(buildPrediction('Wildfire', SEVERITY_BANDS.Wildfire[2], reading));
    }
  }

  // ── Earthquake: seismicActivity > 6 ──────────────────────────────────
  if (seismicActivity > 6) {
    for (const band of SEVERITY_BANDS.Earthquake) {
      if (seismicActivity >= band.minSeismic) {
        predictions.push(buildPrediction('Earthquake', band, reading));
        break;
      }
    }
    if (!predictions.find(p => p.type === 'Earthquake')) {
      predictions.push(buildPrediction('Earthquake', SEVERITY_BANDS.Earthquake[2], reading));
    }
  }

  return predictions;
}

function buildPrediction(type, band, reading) {
  const { severity, riskBase, confBase } = band;
  const riskScore   = calcRiskScore(type, severity, reading);
  // Confidence: base + small boost from how far above threshold we are
  const confidence  = Math.min(0.99, confBase + (riskScore - riskBase) / 1000);
  const onsetMin    = severity === 'critical' ? 10 : severity === 'high' ? 25 : 55;

  return {
    type,
    severity,
    severityScore:          SEVERITY_ORDER[severity],
    riskScore,                          // 0–100 percentage
    confidence:             Math.round(confidence * 100) / 100,
    alertMessage:           ALERT_MESSAGES[type]?.[severity]     || '',
    evacuationRecommendation: EVACUATION_RECS[type]?.[severity]  || '',
    estimatedImpact:        IMPACT_ESTIMATES[severity],
    actions:                RESPONSE_ACTIONS[type] || [],
    reading,
    predictedOnset:         new Date(Date.now() + onsetMin * 60 * 1000).toISOString(),
    source:                 'heuristic',
    aiReason:               '',
  };
}

// ── OpenAI-enhanced prediction ─────────────────────────────────────────────
async function enhanceWithAI(predictions, reading) {
  const client = getClient();
  if (!client || predictions.length === 0) return predictions;

  try {
    const prompt = `You are a disaster prediction AI. Given these environmental readings and rule-based predictions, refine the severity and confidence values and add a brief aiReason for each.

Environmental Reading:
${JSON.stringify({ rainfall: reading.rainfall, humidity: reading.humidity, windSpeed: reading.windSpeed, temperature: reading.temperature, seismicActivity: reading.seismicActivity, location: reading.location }, null, 2)}

Rule-based Predictions:
${JSON.stringify(predictions.map(p => ({ type: p.type, severity: p.severity, riskScore: p.riskScore, confidence: p.confidence })), null, 2)}

Return a JSON object: { "predictions": [ { "type": "...", "severity": "low|moderate|high|critical", "confidence": 0.0-1.0, "riskScore": 0-100, "aiReason": "..." } ] }
Return ONLY valid JSON.`;

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: 'json_object' },
    });

    const raw = JSON.parse(response.choices[0].message.content);
    const refined = raw.predictions || [];

    return predictions.map((p, i) => {
      const r = refined.find(x => x.type === p.type) || refined[i] || {};
      return {
        ...p,
        severity:  r.severity  || p.severity,
        confidence: r.confidence != null ? Math.round(r.confidence * 100) / 100 : p.confidence,
        riskScore: r.riskScore  != null ? r.riskScore : p.riskScore,
        aiReason:  r.aiReason   || '',
        source:    'openai',
      };
    });
  } catch (err) {
    console.warn('[AI] OpenAI enhancement failed, using heuristic:', err.message);
    return predictions;
  }
}

// ── Public API ─────────────────────────────────────────────────────────────
/**
 * Predict disasters from an environmental reading.
 * Rules:
 *   Flood:      rainfall > 80 AND humidity > 70
 *   Cyclone:    windSpeed > 60
 *   Wildfire:   temperature > 40 AND humidity < 30
 *   Earthquake: seismicActivity > 6
 *
 * @param {object} reading - { rainfall, humidity, windSpeed, temperature, seismicActivity, location, ... }
 * @returns {Promise<Array>} predictions sorted by severityScore desc
 */
async function predictDisasters(reading) {
  const predictions = predictFromEnvironment(reading);
  const enhanced    = await enhanceWithAI(predictions, reading);
  return enhanced.sort((a, b) => b.severityScore - a.severityScore);
}

module.exports = { predictDisasters, RESPONSE_ACTIONS, IMPACT_ESTIMATES };
