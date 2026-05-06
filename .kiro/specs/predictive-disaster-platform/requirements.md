# Requirements Document

## Introduction

This document defines the requirements for transforming the existing manual-report-based Disaster Management Coordination Platform into an **AI-Powered Predictive Disaster Management Platform**. The transformation eliminates dependency on manual user submissions and replaces it with automated environmental data ingestion, AI-driven disaster prediction, real-time alert generation, map-based situational awareness, and intelligent rescue coordination — all designed to be hackathon-friendly with mock data fallbacks where live APIs are unavailable.

The existing Node.js + Express backend (`app.js`) and single-page frontend (`index.html`) serve as the foundation. The new platform extends and replaces the manual reporting workflow with automated pipelines while preserving the existing infrastructure.

---

## Glossary

- **Platform**: The AI-Powered Predictive Disaster Management Platform (the system under specification).
- **Data_Ingestion_Engine**: The backend module responsible for fetching weather and environmental data from external APIs or mock sources on a scheduled interval.
- **AI_Prediction_Engine**: The backend module that applies heuristic and/or ML-based logic to ingested environmental data to predict disaster risk levels.
- **Alert_System**: The backend and frontend subsystem that generates, stores, and displays emergency alerts for citizens and rescue teams.
- **Map_Dashboard**: The frontend map-based view showing disaster-prone areas, rescue team locations, safe zones, and evacuation routes.
- **Rescue_Coordinator**: The backend module that assigns rescue teams, selects evacuation routes, and estimates response times.
- **Severity_Level**: A discrete classification of disaster risk: `low`, `moderate`, `high`, or `critical`.
- **Alert_Banner**: A prominent UI element displayed at the top of the dashboard indicating the current highest active Severity_Level.
- **Rescue_Team**: A named unit with a geographic location and availability status, stored in the Platform's data layer.
- **Safe_Zone**: A designated geographic area considered safe for civilian evacuation.
- **Evacuation_Route**: A named path from a disaster-prone area to a Safe_Zone.
- **Mock_Provider**: A fallback data source that returns realistic synthetic environmental readings when a live API key is absent or unavailable.
- **Environmental_Reading**: A single snapshot of weather/environmental metrics (rainfall, temperature, wind speed, storm alert status) for a given location and timestamp.
- **Disaster_Event**: A predicted or confirmed disaster incident produced by the AI_Prediction_Engine, including type, location, Severity_Level, and associated alerts.

---

## Requirements

### Requirement 1: Automated Environmental Data Ingestion

**User Story:** As a platform operator, I want the system to automatically fetch weather and environmental data, so that disaster prediction runs without any manual input.

#### Acceptance Criteria

1. THE Data_Ingestion_Engine SHALL fetch Environmental_Readings at a configurable interval (default: 60 seconds).
2. WHEN a live weather API key is configured in the environment, THE Data_Ingestion_Engine SHALL retrieve rainfall, temperature, wind speed, and storm alert status from the external API for each monitored location.
3. IF a live weather API key is absent or the external API returns an error, THEN THE Data_Ingestion_Engine SHALL fall back to the Mock_Provider and return synthetic Environmental_Readings without interrupting the prediction cycle.
4. THE Data_Ingestion_Engine SHALL support at least the following environmental parameters per reading: rainfall (mm/hr), temperature (°C), wind speed (km/h), and storm alert flag (boolean).
5. WHEN an Environmental_Reading is successfully ingested, THE Data_Ingestion_Engine SHALL store it in the Platform's in-memory data layer with a UTC timestamp and location identifier.
6. THE Platform SHALL expose a `GET /api/environment/latest` endpoint that returns the most recent Environmental_Reading for each monitored location.

---

### Requirement 2: AI-Driven Disaster Prediction

**User Story:** As an emergency manager, I want the platform to automatically predict disaster risks from environmental data, so that early warnings are issued before disasters occur.

#### Acceptance Criteria

1. WHEN a new Environmental_Reading is ingested, THE AI_Prediction_Engine SHALL evaluate it against prediction rules for flood, cyclone, wildfire, and earthquake risk.
2. THE AI_Prediction_Engine SHALL assign a Severity_Level (`low`, `moderate`, `high`, or `critical`) to each evaluated Disaster_Event based on the combination of environmental parameters.
3. WHEN rainfall exceeds 50 mm/hr, THE AI_Prediction_Engine SHALL predict a flood risk of at least `moderate` Severity_Level.
4. WHEN wind speed exceeds 120 km/h AND a storm alert flag is true, THE AI_Prediction_Engine SHALL predict a cyclone risk of at least `high` Severity_Level.
5. WHEN temperature exceeds 40°C AND rainfall is below 2 mm/hr, THE AI_Prediction_Engine SHALL predict a wildfire risk of at least `moderate` Severity_Level.
6. WHERE an OpenAI API key is configured, THE AI_Prediction_Engine SHALL use the OpenAI API to refine Severity_Level and generate contextual response recommendations; otherwise THE AI_Prediction_Engine SHALL use heuristic rules as the sole prediction mechanism.
7. THE AI_Prediction_Engine SHALL produce a Disaster_Event record containing: disaster type, location, Severity_Level, predicted onset time, confidence score, and a list of recommended actions.
8. THE Platform SHALL expose a `GET /api/predictions` endpoint that returns all active Disaster_Events sorted by Severity_Level descending.

---

### Requirement 3: Automated Alert Generation

**User Story:** As a citizen or rescue team member, I want to receive automatically generated alerts when a disaster risk is detected, so that I can take protective action immediately.

#### Acceptance Criteria

1. WHEN the AI_Prediction_Engine produces a Disaster_Event with Severity_Level `moderate` or higher, THE Alert_System SHALL automatically generate a citizen-facing emergency alert containing: disaster type, affected location, Severity_Level, and recommended citizen actions.
2. WHEN the AI_Prediction_Engine produces a Disaster_Event with Severity_Level `high` or `critical`, THE Alert_System SHALL automatically generate a rescue-team notification containing: disaster type, location coordinates, Severity_Level, assigned Rescue_Team name, and estimated response time.
3. WHEN a Disaster_Event reaches Severity_Level `critical`, THE Alert_System SHALL include an evacuation instruction specifying the nearest Safe_Zone and primary Evacuation_Route in the citizen alert.
4. THE Alert_System SHALL assign a unique identifier and UTC creation timestamp to every generated alert.
5. THE Platform SHALL expose a `GET /api/alerts` endpoint that returns all active alerts sorted by creation timestamp descending.
6. THE Platform SHALL expose a `PATCH /api/alerts/:id/acknowledge` endpoint that marks an alert as acknowledged without deleting it.
7. IF the Alert_System fails to generate an alert due to an internal error, THEN THE Platform SHALL log the error with the associated Disaster_Event identifier and continue processing subsequent events.

---

### Requirement 4: Map Dashboard

**User Story:** As an emergency coordinator, I want a map-based dashboard showing disaster zones, rescue teams, safe zones, and evacuation routes, so that I can visualise the full situational picture at a glance.

#### Acceptance Criteria

1. THE Map_Dashboard SHALL render an interactive map as the primary view of the Platform's frontend.
2. THE Map_Dashboard SHALL display markers for all active Disaster_Events, colour-coded by Severity_Level: green for `low`, yellow for `moderate`, orange for `high`, and red for `critical`.
3. THE Map_Dashboard SHALL display markers for all Rescue_Team locations with a distinct icon differentiating them from disaster markers.
4. THE Map_Dashboard SHALL display Safe_Zone boundaries as shaded overlay regions on the map.
5. THE Map_Dashboard SHALL display Evacuation_Routes as polylines connecting disaster-prone areas to Safe_Zones.
6. WHEN a user clicks a disaster marker, THE Map_Dashboard SHALL display a popup containing the Disaster_Event's type, Severity_Level, predicted onset time, and top recommended action.
7. WHEN a user clicks a Rescue_Team marker, THE Map_Dashboard SHALL display a popup showing the team name, availability status, and current assignment.
8. THE Map_Dashboard SHALL refresh its data automatically every 30 seconds without requiring a page reload.
9. WHERE a live map tile provider (e.g., OpenStreetMap via Leaflet.js) is available, THE Map_Dashboard SHALL use it; otherwise THE Map_Dashboard SHALL render a simplified SVG-based placeholder map.

---

### Requirement 5: AI-Generated Rescue Coordination

**User Story:** As a rescue coordinator, I want the platform to automatically assign the nearest available rescue team, select the safest evacuation route, and estimate response time, so that coordination decisions are made faster and more accurately.

#### Acceptance Criteria

1. WHEN a Disaster_Event with Severity_Level `high` or `critical` is created, THE Rescue_Coordinator SHALL automatically identify the nearest available Rescue_Team based on geographic proximity to the disaster location.
2. THE Rescue_Coordinator SHALL select the Evacuation_Route with the fewest known hazards and shortest estimated travel time to the nearest Safe_Zone.
3. THE Rescue_Coordinator SHALL calculate an estimated response time in minutes based on the distance between the assigned Rescue_Team's location and the disaster location, using an average travel speed of 60 km/h.
4. WHEN a Rescue_Team is assigned to a Disaster_Event, THE Rescue_Coordinator SHALL update the Rescue_Team's availability status to `assigned` and record the assignment in the Disaster_Event record.
5. THE Platform SHALL expose a `GET /api/coordination/:eventId` endpoint that returns the coordination plan for a given Disaster_Event, including assigned Rescue_Team, selected Evacuation_Route, and estimated response time.
6. IF no Rescue_Team is available, THEN THE Rescue_Coordinator SHALL flag the Disaster_Event as `unassigned` and include a warning in the citizen alert.

---

### Requirement 6: Alert Banners

**User Story:** As a dashboard user, I want prominent alert banners at the top of the screen indicating the current risk level, so that I immediately understand the severity of the situation.

#### Acceptance Criteria

1. THE Alert_System SHALL display an Alert_Banner at the top of the dashboard reflecting the highest active Severity_Level across all current Disaster_Events.
2. WHEN the highest active Severity_Level is `high`, THE Alert_System SHALL display a banner labelled "⚠️ High Risk" with an orange background.
3. WHEN the highest active Severity_Level is `critical`, THE Alert_System SHALL display a banner labelled "🚨 Critical Risk" with a red background and a pulsing animation.
4. WHEN one or more active Disaster_Events require evacuation (Severity_Level `critical`), THE Alert_System SHALL display a banner labelled "🚨 Evacuation Required" with the affected location name.
5. WHEN no Disaster_Events with Severity_Level `moderate` or higher are active, THE Alert_System SHALL display a banner labelled "✅ All Clear" with a green background.
6. THE Alert_Banner SHALL update automatically within 5 seconds of a change in the highest active Severity_Level without requiring a page reload.

---

### Requirement 7: Modern Dashboard UI

**User Story:** As a platform user, I want a modern, information-dense dashboard with cards, charts, and live alerts, so that I can monitor the disaster situation efficiently.

#### Acceptance Criteria

1. THE Platform SHALL replace the existing manual report submission form as the primary UI with the Map_Dashboard and live alert feed.
2. THE Platform SHALL display summary stat cards showing: total active Disaster_Events, counts by Severity_Level, number of active alerts, and number of assigned Rescue_Teams.
3. THE Platform SHALL display a live alert feed panel listing the five most recent alerts with type, location, Severity_Level badge, and timestamp.
4. THE Platform SHALL display a chart (bar or doughnut) showing the distribution of active Disaster_Events by type.
5. WHEN new data is fetched from the backend, THE Platform SHALL update all stat cards, the alert feed, and the chart without a full page reload.
6. THE Platform SHALL use a colour scheme consistent with Severity_Level coding: green (`low`), yellow (`moderate`), orange (`high`), red (`critical`).
7. THE Platform SHALL be responsive and usable on screen widths from 375px (mobile) to 1440px (desktop).

---

### Requirement 8: Hackathon-Friendly Mock Data Support

**User Story:** As a hackathon developer, I want the platform to work fully with mock data when live API keys are unavailable, so that I can demonstrate all features without external dependencies.

#### Acceptance Criteria

1. THE Mock_Provider SHALL generate realistic Environmental_Readings for a set of at least 5 predefined locations covering diverse geographic scenarios (coastal, inland, forested, urban, seismic zone).
2. THE Mock_Provider SHALL vary its output over time to simulate changing conditions, including at least one location that escalates to `high` or `critical` Severity_Level within 3 ingestion cycles.
3. THE Mock_Provider SHALL produce mock Rescue_Team records with names, coordinates, and availability statuses for at least 4 teams.
4. THE Mock_Provider SHALL produce mock Safe_Zone and Evacuation_Route records sufficient to demonstrate the Map_Dashboard's overlay features.
5. WHEN the Platform starts with no external API keys configured, THE Platform SHALL log a message indicating it is running in mock/demo mode.
6. THE Platform SHALL expose a `GET /api/mock/status` endpoint that returns whether the Platform is running in mock mode and lists which data sources are mocked.
