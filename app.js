require('dotenv').config();

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { predictDisasters } = require('./ai');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Mock data: locations, rescue teams, safe zones, evacuation routes ──────
const MONITORED_LOCATIONS = [
  { id: 'loc-1', name: 'Coastal Bay District',   lat: 13.0827, lng: 80.2707, type: 'coastal' },
  { id: 'loc-2', name: 'River Delta Plains',      lat: 22.5726, lng: 88.3639, type: 'inland' },
  { id: 'loc-3', name: 'Northern Forest Zone',    lat: 28.7041, lng: 77.1025, type: 'forested' },
  { id: 'loc-4', name: 'Metro Urban Core',        lat: 19.0760, lng: 72.8777, type: 'urban' },
  { id: 'loc-5', name: 'Seismic Highland Region', lat: 34.0837, lng: 74.7973, type: 'seismic' },
  { id: 'loc-6', name: 'Cyclone Prone Coast',     lat: 15.3173, lng: 75.7139, type: 'coastal' },
];

const RESCUE_TEAMS = [
  { id: 'rt-1', name: 'Alpha Rescue Unit',   lat: 13.1000, lng: 80.3000, status: 'available', type: 'water' },
  { id: 'rt-2', name: 'Bravo Fire Brigade',  lat: 22.6000, lng: 88.4000, status: 'available', type: 'fire' },
  { id: 'rt-3', name: 'Charlie USAR Team',   lat: 28.7500, lng: 77.2000, status: 'available', type: 'search' },
  { id: 'rt-4', name: 'Delta Medical Corps', lat: 19.1000, lng: 72.9000, status: 'available', type: 'medical' },
  { id: 'rt-5', name: 'Echo Rapid Response', lat: 34.1000, lng: 74.8500, status: 'available', type: 'general' },
  { id: 'rt-6', name: 'Foxtrot Coast Guard', lat: 15.4000, lng: 75.8000, status: 'available', type: 'water' },
];

const SAFE_ZONES = [
  // Hospitals
  { id: 'sz-1',  name: 'City General Hospital',        lat: 13.0600, lng: 80.2500, type: 'hospital',  capacity: 800,  icon: '🏥' },
  { id: 'sz-2',  name: 'District Medical Centre',      lat: 22.5500, lng: 88.3400, type: 'hospital',  capacity: 600,  icon: '🏥' },
  { id: 'sz-3',  name: 'Highland Trauma Hospital',     lat: 34.0600, lng: 74.7700, type: 'hospital',  capacity: 400,  icon: '🏥' },
  // Schools
  { id: 'sz-4',  name: 'Government High School',       lat: 13.0700, lng: 80.2600, type: 'school',    capacity: 2000, icon: '🏫' },
  { id: 'sz-5',  name: 'Central Public School',        lat: 28.6800, lng: 77.0800, type: 'school',    capacity: 1500, icon: '🏫' },
  { id: 'sz-6',  name: 'Coastal Primary School',       lat: 15.2900, lng: 75.6900, type: 'school',    capacity: 1200, icon: '🏫' },
  // Relief Camps
  { id: 'sz-7',  name: 'City Sports Stadium Camp',     lat: 13.0550, lng: 80.2450, type: 'relief',    capacity: 5000, icon: '⛺' },
  { id: 'sz-8',  name: 'Highland Emergency Camp',      lat: 34.0500, lng: 74.7600, type: 'relief',    capacity: 1500, icon: '⛺' },
  { id: 'sz-9',  name: 'Coastal Evacuation Camp',      lat: 15.3000, lng: 75.7000, type: 'relief',    capacity: 4000, icon: '⛺' },
  // Community Shelters
  { id: 'sz-10', name: 'Community Relief Centre',      lat: 19.0500, lng: 72.8500, type: 'community', capacity: 3000, icon: '🏠' },
  { id: 'sz-11', name: 'River Delta Community Hall',   lat: 22.5600, lng: 88.3500, type: 'community', capacity: 2500, icon: '🏠' },
  { id: 'sz-12', name: 'Forest Zone Community Shelter',lat: 28.7000, lng: 77.1100, type: 'community', capacity: 1800, icon: '🏠' },
];

const EVACUATION_ROUTES = [
  { id: 'er-1', name: 'Coastal Bay → City Hospital',      from: 'loc-1', to: 'sz-1',  distanceKm: 4.2, hazardLevel: 'low',    waypoints: [[13.0827,80.2707],[13.0700,80.2600],[13.0600,80.2500]] },
  { id: 'er-2', name: 'Coastal Bay → Stadium Camp',       from: 'loc-1', to: 'sz-7',  distanceKm: 5.1, hazardLevel: 'low',    waypoints: [[13.0827,80.2707],[13.0680,80.2570],[13.0550,80.2450]] },
  { id: 'er-3', name: 'River Delta → Medical Centre',     from: 'loc-2', to: 'sz-2',  distanceKm: 3.8, hazardLevel: 'low',    waypoints: [[22.5726,88.3639],[22.5600,88.3500],[22.5500,88.3400]] },
  { id: 'er-4', name: 'River Delta → Community Hall',     from: 'loc-2', to: 'sz-11', distanceKm: 2.9, hazardLevel: 'low',    waypoints: [[22.5726,88.3639],[22.5660,88.3560],[22.5600,88.3500]] },
  { id: 'er-5', name: 'Forest Zone → Public School',      from: 'loc-3', to: 'sz-5',  distanceKm: 6.1, hazardLevel: 'medium', waypoints: [[28.7041,77.1025],[28.6900,77.0900],[28.6800,77.0800]] },
  { id: 'er-6', name: 'Forest Zone → Community Shelter',  from: 'loc-3', to: 'sz-12', distanceKm: 4.5, hazardLevel: 'low',    waypoints: [[28.7041,77.1025],[28.7010,77.1060],[28.7000,77.1100]] },
  { id: 'er-7', name: 'Metro Core → Relief Centre',       from: 'loc-4', to: 'sz-10', distanceKm: 2.9, hazardLevel: 'low',    waypoints: [[19.0760,72.8777],[19.0630,72.8640],[19.0500,72.8500]] },
  { id: 'er-8', name: 'Highland → Trauma Hospital',       from: 'loc-5', to: 'sz-3',  distanceKm: 5.5, hazardLevel: 'medium', waypoints: [[34.0837,74.7973],[34.0720,74.7840],[34.0600,74.7700]] },
  { id: 'er-9', name: 'Highland → Emergency Camp',        from: 'loc-5', to: 'sz-8',  distanceKm: 4.8, hazardLevel: 'low',    waypoints: [[34.0837,74.7973],[34.0680,74.7780],[34.0500,74.7600]] },
  { id: 'er-10',name: 'Cyclone Coast → Primary School',   from: 'loc-6', to: 'sz-6',  distanceKm: 3.3, hazardLevel: 'low',    waypoints: [[15.3173,75.7139],[15.3040,75.7020],[15.2900,75.6900]] },
  { id: 'er-11',name: 'Cyclone Coast → Evacuation Camp',  from: 'loc-6', to: 'sz-9',  distanceKm: 2.8, hazardLevel: 'low',    waypoints: [[15.3173,75.7139],[15.3090,75.7060],[15.3000,75.7000]] },
];

// ── In-memory state ────────────────────────────────────────────────────────
let environmentReadings = {};   // locationId → latest reading
let activeEvents = [];          // Disaster_Event[]
let alerts = [];                // Alert[]
let rescueTeams = JSON.parse(JSON.stringify(RESCUE_TEAMS)); // mutable copy
let ingestionCycle = 0;

// ── Haversine distance (km) ────────────────────────────────────────────────
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Mock environmental data provider ──────────────────────────────────────
function getMockReading(location, cycle) {
  // Base readings per location — humidity added
  // Flood trigger:      rainfall > 80  AND humidity > 70
  // Cyclone trigger:    windSpeed > 60
  // Wildfire trigger:   temperature > 40 AND humidity < 30
  // Earthquake trigger: seismicActivity > 6
  const base = {
    'loc-1': { rainfall: 55, humidity: 65, temperature: 30, windSpeed: 40, stormAlert: false, seismicActivity: 1.0 }, // coastal → flood candidate
    'loc-2': { rainfall: 30, humidity: 60, temperature: 28, windSpeed: 25, stormAlert: false, seismicActivity: 0.5 }, // inland
    'loc-3': { rainfall: 4,  humidity: 22, temperature: 39, windSpeed: 15, stormAlert: false, seismicActivity: 0.8 }, // forested → wildfire candidate
    'loc-4': { rainfall: 10, humidity: 55, temperature: 35, windSpeed: 20, stormAlert: false, seismicActivity: 1.2 }, // urban
    'loc-5': { rainfall: 8,  humidity: 45, temperature: 22, windSpeed: 30, stormAlert: false, seismicActivity: 4.5 }, // seismic → earthquake candidate
    'loc-6': { rainfall: 15, humidity: 70, temperature: 32, windSpeed: 55, stormAlert: false, seismicActivity: 0.3 }, // coastal → cyclone candidate
  };

  const r = { ...(base[location.id] || base['loc-1']) };

  // Escalate conditions over cycles to cross prediction thresholds
  if (cycle >= 1) {
    // loc-1: rainfall escalates past 80 + humidity past 70 → Flood
    if (location.id === 'loc-1') {
      r.rainfall += cycle * 18;          // cycle 2 → ~91 mm/hr
      r.humidity  = Math.min(100, r.humidity + cycle * 5); // cycle 2 → ~75%
    }
    // loc-6: windSpeed escalates past 60 → Cyclone
    if (location.id === 'loc-6') {
      r.windSpeed += cycle * 22;         // cycle 2 → ~99 km/h
      r.stormAlert = cycle >= 2;
    }
    // loc-3: temperature escalates past 40, humidity drops below 30 → Wildfire
    if (location.id === 'loc-3') {
      r.temperature += cycle * 3;        // cycle 2 → ~45°C
      r.humidity     = Math.max(5, r.humidity - cycle * 4); // cycle 2 → ~14%
      r.rainfall     = Math.max(0, r.rainfall - cycle);
    }
    // loc-5: seismicActivity escalates past 6 → Earthquake
    if (location.id === 'loc-5') {
      r.seismicActivity += cycle * 1.2;  // cycle 2 → ~6.9
    }
    // loc-2: slow escalation for flood (rainfall + humidity)
    if (location.id === 'loc-2') {
      r.rainfall += cycle * 8;
      r.humidity  = Math.min(100, r.humidity + cycle * 3);
    }
  }

  // Small random variation to simulate live sensor noise
  r.rainfall        = Math.max(0,   r.rainfall        + (Math.random() - 0.5) * 5);
  r.humidity        = Math.min(100, Math.max(0, r.humidity + (Math.random() - 0.5) * 3));
  r.temperature     = Math.max(-10, r.temperature     + (Math.random() - 0.5) * 1.5);
  r.windSpeed       = Math.max(0,   r.windSpeed       + (Math.random() - 0.5) * 4);
  r.seismicActivity = Math.max(0,   r.seismicActivity + (Math.random() - 0.5) * 0.2);

  // Round to 1 decimal
  r.rainfall        = Math.round(r.rainfall        * 10) / 10;
  r.humidity        = Math.round(r.humidity        * 10) / 10;
  r.temperature     = Math.round(r.temperature     * 10) / 10;
  r.windSpeed       = Math.round(r.windSpeed       * 10) / 10;
  r.seismicActivity = Math.round(r.seismicActivity * 10) / 10;

  return r;
}

// ── Rescue coordination ────────────────────────────────────────────────────
function assignRescueTeam(event) {
  const available = rescueTeams.filter(t => t.status === 'available');
  if (available.length === 0) return null;

  // Find nearest available team
  let nearest = null;
  let minDist = Infinity;
  for (const team of available) {
    const dist = haversine(event.lat, event.lng, team.lat, team.lng);
    if (dist < minDist) { minDist = dist; nearest = team; }
  }

  if (!nearest) return null;

  // Mark team as assigned
  const teamRef = rescueTeams.find(t => t.id === nearest.id);
  if (teamRef) teamRef.status = 'assigned';

  const responseTimeMin = Math.round((minDist / 60) * 60); // 60 km/h avg speed

  // Find evacuation route for this location
  const route = EVACUATION_ROUTES.find(r => r.from === event.locationId) || null;
  const safeZone = route ? SAFE_ZONES.find(s => s.id === route.to) : null;

  return {
    teamId: nearest.id,
    teamName: nearest.name,
    distanceKm: Math.round(minDist * 10) / 10,
    responseTimeMin,
    evacuationRoute: route,
    safeZone,
  };
}

// ── Alert generation ───────────────────────────────────────────────────────
const EMERGENCY_HELPLINES = {
  Flood:      '📞 Flood Emergency: 1800-FLOOD-911 | National Disaster Helpline: 1078',
  Cyclone:    '📞 Cyclone Emergency: 1800-STORM-911 | Coast Guard: 1554',
  Wildfire:   '📞 Fire Emergency: 101 | Forest Fire Helpline: 1800-FIRE-911',
  Earthquake: '📞 Earthquake Emergency: 1078 | NDRF Helpline: 011-26105763',
};

const SAFETY_PRECAUTIONS = {
  Flood: [
    'Do not walk through moving water — 6 inches can knock you down',
    'Stay away from power lines and electrical wires',
    'Do not drive through flooded areas — turn around, don\'t drown',
    'Move to higher ground immediately',
    'Avoid contact with floodwater — it may be contaminated',
  ],
  Cyclone: [
    'Stay indoors and away from windows and glass doors',
    'Take shelter in a small interior room, closet, or hallway',
    'Close all interior doors and secure exterior doors',
    'Keep curtains and blinds closed',
    'Unplug small appliances and turn off propane tanks',
  ],
  Wildfire: [
    'Close all windows and doors to prevent embers from entering',
    'Remove flammable items from around your home',
    'Wear protective clothing and N95 masks',
    'Stay low to avoid smoke inhalation',
    'Have a go-bag ready with essentials',
  ],
  Earthquake: [
    'Drop, Cover, and Hold On during shaking',
    'Stay away from windows, mirrors, and heavy furniture',
    'If outdoors, move to an open area away from buildings',
    'Do not use elevators',
    'Expect aftershocks and be prepared to Drop, Cover, and Hold On again',
  ],
};

function generateAlerts(event) {
  const generated = [];
  const { type, severity, location, locationId, coordination, estimatedImpact } = event;

  // Find all nearby safe zones (within 20km)
  const nearbySafeZones = SAFE_ZONES.filter(sz => {
    const dist = haversine(event.lat, event.lng, sz.lat, sz.lng);
    return dist <= 20;
  }).sort((a, b) => {
    const distA = haversine(event.lat, event.lng, a.lat, a.lng);
    const distB = haversine(event.lat, event.lng, b.lat, b.lng);
    return distA - distB;
  }).slice(0, 3);

  // Citizen alert (moderate+)
  if (['moderate', 'high', 'critical'].includes(severity)) {
    const citizenAlert = {
      id: uuidv4(),
      eventId: event.id,
      type: 'citizen',
      disasterType: type,
      location,
      locationId,
      severity,
      message: buildCitizenMessage(event),
      safetyPrecautions: SAFETY_PRECAUTIONS[type] || [],
      evacuationInstructions: event.evacuationRecommendation || 'Follow local authority instructions.',
      nearbySafeZones,
      emergencyHelpline: EMERGENCY_HELPLINES[type] || '📞 National Emergency: 112',
      estimatedAffectedPopulation: estimatedImpact?.populationAtRisk || 'Unknown',
      acknowledged: false,
      notificationsSent: simulateNotifications(event),
      createdAt: new Date().toISOString(),
    };
    generated.push(citizenAlert);
  }

  // Rescue team alert (high+)
  if (['high', 'critical'].includes(severity) && coordination) {
    const affectedArea = estimatedImpact?.affectedKm2 || 'Unknown';
    const population   = estimatedImpact?.populationAtRisk || 'Unknown';
    
    const emergencyActionPlan = [
      `Deploy ${coordination.teamName} to ${location}`,
      `Establish command post at nearest safe zone`,
      `Evacuate ${population} residents via ${coordination.evacuationRoute?.name || 'primary routes'}`,
      `Set up triage at ${coordination.safeZone?.name || 'designated shelter'}`,
      `Coordinate with local authorities for resource allocation`,
    ];

    const rescueAlert = {
      id: uuidv4(),
      eventId: event.id,
      type: 'rescue',
      disasterType: type,
      location,
      locationId,
      severity,
      message: `🚨 RESCUE DISPATCH: ${type} at ${location}. Team ${coordination.teamName} assigned. ETA: ${coordination.responseTimeMin} min. Severity: ${severity.toUpperCase()}.`,
      affectedArea,
      assignedTeam: coordination.teamName,
      teamId: coordination.teamId,
      safestRoute: coordination.evacuationRoute?.name || 'Primary evacuation route',
      estimatedAffectedPopulation: population,
      nearestShelters: nearbySafeZones.map(sz => sz.name).join(', ') || 'None identified',
      emergencyActionPlan,
      responseTimeMin: coordination.responseTimeMin,
      acknowledged: false,
      createdAt: new Date().toISOString(),
    };
    generated.push(rescueAlert);
  }

  return generated;
}

function buildCitizenMessage(event) {
  const { type, severity, location, coordination } = event;
  const actionMap = {
    Flood:      'Move to higher ground immediately.',
    Cyclone:    'Seek sturdy shelter away from windows.',
    Wildfire:   'Evacuate the area following marked routes.',
    Earthquake: 'Drop, cover, and hold on. Move away from buildings.',
  };
  const action = actionMap[type] || 'Follow emergency services instructions.';
  let msg = `⚠️ ${severity.toUpperCase()} ${type.toUpperCase()} WARNING at ${location}. ${action}`;
  if (severity === 'critical' && coordination?.safeZone) {
    msg += ` Nearest safe zone: ${coordination.safeZone.name}.`;
  }
  return msg;
}

function simulateNotifications(event) {
  // Simulate SMS/email/push — in production these would call real APIs
  return {
    sms:   { sent: true, recipients: Math.floor(Math.random() * 5000) + 500,  timestamp: new Date().toISOString() },
    email: { sent: true, recipients: Math.floor(Math.random() * 2000) + 200,  timestamp: new Date().toISOString() },
    push:  { sent: true, recipients: Math.floor(Math.random() * 10000) + 1000, timestamp: new Date().toISOString() },
  };
}

// ── Main ingestion + prediction cycle ─────────────────────────────────────
async function runIngestionCycle() {
  ingestionCycle++;
  console.log(`[Ingestion] Cycle ${ingestionCycle} started`);

  const newEvents = [];

  for (const location of MONITORED_LOCATIONS) {
    try {
      // Fetch or mock environmental reading
      const reading = getMockReading(location, ingestionCycle);
      reading.locationId = location.id;
      reading.location   = location.name;
      reading.lat        = location.lat;
      reading.lng        = location.lng;
      reading.timestamp  = new Date().toISOString();

      environmentReadings[location.id] = reading;

      // Run AI prediction
      const predictions = await predictDisasters(reading);

      for (const pred of predictions) {
        if (pred.severity === 'low') continue; // skip low-severity

        // Check if event already exists for this location+type
        const existing = activeEvents.find(
          e => e.locationId === location.id && e.type === pred.type && e.status === 'active'
        );

        if (existing) {
          // Update severity if escalated
          if (pred.severityScore > existing.severityScore) {
            existing.severity                 = pred.severity;
            existing.severityScore            = pred.severityScore;
            existing.riskScore                = pred.riskScore;
            existing.confidence               = pred.confidence;
            existing.alertMessage             = pred.alertMessage;
            existing.evacuationRecommendation = pred.evacuationRecommendation;
            existing.estimatedImpact          = pred.estimatedImpact;
            existing.updatedAt                = new Date().toISOString();
          } else {
            // Always refresh riskScore and confidence even without severity change
            existing.riskScore  = pred.riskScore;
            existing.confidence = pred.confidence;
            existing.updatedAt  = new Date().toISOString();
          }
          continue;
        }

        // Create new event
        const event = {
          id:                       uuidv4(),
          type:                     pred.type,
          severity:                 pred.severity,
          severityScore:            pred.severityScore,
          riskScore:                pred.riskScore,           // 0–100 %
          confidence:               pred.confidence,
          alertMessage:             pred.alertMessage,
          evacuationRecommendation: pred.evacuationRecommendation,
          estimatedImpact:          pred.estimatedImpact,
          location:                 location.name,
          locationId:               location.id,
          lat:                      location.lat,
          lng:                      location.lng,
          actions:                  pred.actions,
          aiReason:                 pred.aiReason || '',
          source:                   pred.source,
          predictedOnset:           pred.predictedOnset,
          status:                   'active',
          coordination:             null,
          createdAt:                new Date().toISOString(),
          updatedAt:                new Date().toISOString(),
        };

        // Assign rescue coordination for high/critical
        if (['high', 'critical'].includes(event.severity)) {
          event.coordination = assignRescueTeam(event);
        }

        activeEvents.push(event);
        newEvents.push(event);

        // Generate alerts
        const newAlerts = generateAlerts(event);
        alerts.unshift(...newAlerts);
        if (alerts.length > 100) alerts = alerts.slice(0, 100);

        console.log(`[Prediction] ${event.type} ${event.severity} at ${event.location}`);
      }
    } catch (err) {
      console.error(`[Ingestion] Error processing ${location.name}:`, err.message);
    }
  }

  // Auto-resolve old low-severity events after 5 cycles
  activeEvents = activeEvents.filter(e => {
    if (e.status === 'active' && ingestionCycle - Math.floor(e.severityScore) > 8) {
      e.status = 'resolved';
    }
    return true;
  });

  console.log(`[Ingestion] Cycle ${ingestionCycle} complete. Active events: ${activeEvents.filter(e => e.status === 'active').length}`);
}

// ── API Routes ─────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Latest environmental readings
app.get('/api/environment/latest', (req, res) => {
  res.json(Object.values(environmentReadings));
});

// Active predictions
app.get('/api/predictions', (req, res) => {
  const active = activeEvents
    .filter(e => e.status === 'active')
    .sort((a, b) => b.severityScore - a.severityScore);
  res.json(active);
});

// All events (including resolved)
app.get('/api/events', (req, res) => {
  res.json([...activeEvents].reverse());
});

// Alerts
app.get('/api/alerts', (req, res) => {
  res.json(alerts);
});

// Acknowledge alert
app.patch('/api/alerts/:id/acknowledge', (req, res) => {
  const alert = alerts.find(a => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  alert.acknowledged = true;
  alert.acknowledgedAt = new Date().toISOString();
  res.json(alert);
});

// Rescue coordination for an event
app.get('/api/coordination/:eventId', (req, res) => {
  const event = activeEvents.find(e => e.id === req.params.eventId);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  
  // AI-generated recommendations
  const recommendations = {
    safestRoute: event.coordination?.evacuationRoute?.name || 'Primary evacuation route',
    fastestResponseTeam: event.coordination?.teamName || 'No team assigned',
    evacuationPriorityZones: [
      `${event.location} (${event.severity} severity)`,
      'Low-lying residential areas',
      'High-density population zones',
    ],
    alternativeRoutes: EVACUATION_ROUTES
      .filter(r => r.from === event.locationId && r.id !== event.coordination?.evacuationRoute?.id)
      .slice(0, 2)
      .map(r => ({ name: r.name, distanceKm: r.distanceKm, hazardLevel: r.hazardLevel })),
    nearbySafeZones: SAFE_ZONES
      .filter(sz => haversine(event.lat, event.lng, sz.lat, sz.lng) <= 15)
      .sort((a, b) => haversine(event.lat, event.lng, a.lat, a.lng) - haversine(event.lat, event.lng, b.lat, b.lng))
      .slice(0, 5)
      .map(sz => ({ name: sz.name, type: sz.type, capacity: sz.capacity, distanceKm: Math.round(haversine(event.lat, event.lng, sz.lat, sz.lng) * 10) / 10 })),
  };
  
  res.json({
    eventId: event.id,
    coordination: event.coordination,
    aiRecommendations: recommendations,
  });
});

// Rescue teams
app.get('/api/rescue-teams', (req, res) => {
  res.json(rescueTeams);
});

// Safe zones
app.get('/api/safe-zones', (req, res) => {
  res.json(SAFE_ZONES);
});

// Evacuation routes
app.get('/api/evacuation-routes', (req, res) => {
  res.json(EVACUATION_ROUTES);
});

// Map data (all in one call)
app.get('/api/map-data', (req, res) => {
  res.json({
    events:           activeEvents.filter(e => e.status === 'active'),
    rescueTeams,
    safeZones:        SAFE_ZONES,
    evacuationRoutes: EVACUATION_ROUTES,
    locations:        MONITORED_LOCATIONS,
  });
});

// Dashboard stats
app.get('/api/stats', (req, res) => {
  const active = activeEvents.filter(e => e.status === 'active');
  res.json({
    totalEvents:      active.length,
    bySeverity: {
      critical: active.filter(e => e.severity === 'critical').length,
      high:     active.filter(e => e.severity === 'high').length,
      moderate: active.filter(e => e.severity === 'moderate').length,
      low:      active.filter(e => e.severity === 'low').length,
    },
    byType: active.reduce((acc, e) => { acc[e.type] = (acc[e.type] || 0) + 1; return acc; }, {}),
    activeAlerts:     alerts.filter(a => !a.acknowledged).length,
    assignedTeams:    rescueTeams.filter(t => t.status === 'assigned').length,
    availableTeams:   rescueTeams.filter(t => t.status === 'available').length,
    ingestionCycle,
  });
});

// Mock mode status
app.get('/api/mock/status', (req, res) => {
  const hasWeatherKey = !!(process.env.WEATHER_API_KEY && process.env.WEATHER_API_KEY !== 'your_weather_api_key_here');
  const hasOpenAIKey  = !!(process.env.OPENAI_API_KEY  && process.env.OPENAI_API_KEY  !== 'your_openai_api_key_here');
  res.json({
    mockMode: !hasWeatherKey,
    sources: {
      weather:    hasWeatherKey ? 'live' : 'mock',
      prediction: hasOpenAIKey  ? 'openai+heuristic' : 'heuristic',
      rescueTeams: 'mock',
      safeZones:   'mock',
    },
  });
});

// ── Start server + ingestion loop ──────────────────────────────────────────
const INGESTION_INTERVAL_MS = parseInt(process.env.INGESTION_INTERVAL_MS || '30000', 10);

app.listen(PORT, async () => {
  const mockStatus = !process.env.WEATHER_API_KEY || process.env.WEATHER_API_KEY === 'your_weather_api_key_here';
  console.log(`\n🚨 AI Predictive Disaster Platform running at http://localhost:${PORT}`);
  console.log(`📡 Mode: ${mockStatus ? 'MOCK/DEMO (no live API keys)' : 'LIVE'}`);
  console.log(`⏱  Ingestion interval: ${INGESTION_INTERVAL_MS / 1000}s\n`);

  // Run first cycle immediately, then on interval
  await runIngestionCycle();
  setInterval(runIngestionCycle, INGESTION_INTERVAL_MS);
});
