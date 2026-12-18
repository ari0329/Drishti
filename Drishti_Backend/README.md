# Drishti — Cloud Backend (AWS Serverless)

Event-driven backend for **hyperlocal fog visibility**, route risk scoring, departure-window inference, trip lifecycle state, and SNS alerting.

## Architecture

| Component | AWS service |
|-----------|-------------|
| HTTP API | API Gateway HTTP API (`prod` stage) |
| Compute | Python 3.12 Lambda (`src/`) |
| Profiles & trips | DynamoDB table `DrishtiUsers` (`user_id` PK, `ttl`) |
| Alerts | SNS topic `drishti-alerts` + direct SMS to `emergency_contact` |
| Pre-dawn cron | EventBridge → `AlertsCronFunction` |

## API (for frontend)

Base URL: stack output `HttpApiUrl` (e.g. `https://{api-id}.execute-api.ap-south-1.amazonaws.com/prod`).

### `POST /analyze-route`

```json
{
  "origin": { "lat": 28.5672, "lon": 77.2100 },
  "destination": { "lat": 28.6129, "lon": 77.2295 },
  "commute_mode": "two_wheeler",
  "waypoints": [{ "lat": 28.58, "lon": 77.22 }]
}
```

Returns `route_risk_score` (0–100), per-segment `risk` / `color` (GREEN, AMBER, RED), `dew_point_spread_c`, `fog_trend`, and `advisory`.

### `GET /departure-window?lat=28.56&lon=77.21&min_visibility_m=500`

IST forecast window (default 05:00–11:00) with `optimal_departure_window`.

### `POST /users/profile`

Register commuter profile:

```json
{
  "user_id": "user-123",
  "commute_mode": "four_wheeler",
  "emergency_contact": "+919876543210",
  "route_waypoints": [{ "lat": 28.56, "lon": 77.21 }]
}
```

### `POST /trip/lifecycle`

```json
{
  "user_id": "user-123",
  "status": "IN_TRANSIT",
  "lat": 28.58,
  "lon": 77.22,
  "visibility_m": 180
}
```

States: `SCHEDULED` → `IN_TRANSIT` → `COMPLETED` | `ESCALATED`.

### `POST /trip/sos`

```json
{
  "user_id": "user-123",
  "lat": 28.58,
  "lon": 77.22,
  "visibility_m": 120,
  "reason": "manual_sos"
}
```

Publishes to SNS and SMS to `emergency_contact` when set.

### `POST /alerts/cron`

Manual trigger of the proactive morning scan (same logic as EventBridge).

## Deploy (AWS SAM)

**Prerequisites:** [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html), AWS credentials, OpenWeatherMap API key.

```powershell
cd backend
sam build
sam deploy --guided
```

On deploy, set parameter `OpenWeatherApiKey`. Default stack name suggestion: `drishti-backend`.

## SNS SMS sandbox

1. In **Amazon SNS** → **Text messaging (SMS)** → add and verify destination phone numbers.
2. Subscribe an email to `drishti-alerts` for topic fan-out testing.
3. Store commuter phone as E.164 on the user profile (`+91...`).

## Local tests

```powershell
cd backend
pip install -r requirements.txt
python -m pytest tests/ -q
```

## Environment variables (set in `template.yaml`)

| Variable | Purpose |
|----------|---------|
| `OPENWEATHER_API_KEY` | Weather / forecast ingestion |
| `DRISHTI_USERS_TABLE` | DynamoDB table name |
| `ALERTS_TOPIC_ARN` | SNS topic for advisories / SOS payload |
| `TRIP_TTL_HOURS` | TTL on active trip records (default 12) |

## IAM

SAM policies grant each function least-privilege access (DynamoDB CRUD/read, SNS publish). SOS and cron jobs include `sns:Publish` for direct SMS where required.

## Project layout

```
backend/
  template.yaml          # Infrastructure + API routes
  src/
    shared/              # risk_engine, weather, dynamodb, sns
    analyze_route/
    departure_window/
    trip_lifecycle/
    trip_sos/
    alerts_cron/
    users/
  tests/
```