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

### Sign-in (Amazon Cognito, email one-time code)

Users sign in without a password: they enter their email and type the code they receive.
The frontend talks to Cognito directly (`src/api/auth.js`) and sends the ID token as
`Authorization: Bearer <token>`. API Gateway verifies it with the `CognitoAuthorizer`.

The **profile ID is the user's Cognito `sub`**, read from the verified token on the server.
It is never accepted from the request body and never shown in the UI.

| Route | Access |
|-------|--------|
| `POST /analyze-route`, `GET /departure-window`, `POST /alerts/cron` | Public (guests can use the dashboard) |
| `GET/POST /users/profile`, `POST /trip/lifecycle`, `POST /trip/sos`, `POST /alerts/dispatch` | Signed-in users only |

### `GET /users/profile` (signed in)

Returns `{ "user": { ... } }`, or `404` when the user has not saved a profile yet.

### `POST /users/profile` (signed in)

Creates or updates the caller's profile. Only the fields sent are changed, so an active trip is never erased.

```json
{
  "name": "Swastika",
  "mobile": "+919876543210",
  "emergency_contact": "+919876543210",
  "commute_mode": "four_wheeler",
  "corridor_name": "AIIMS → India Gate",
  "origin": { "lat": 28.5672, "lon": 77.21, "label": "AIIMS" },
  "destination": { "lat": 28.6129, "lon": 77.2295, "label": "India Gate" },
  "route_waypoints": [{ "lat": 28.5672, "lon": 77.21 }, { "lat": 28.6129, "lon": 77.2295 }]
}
```

The caller's verified email is stored alongside.

### `POST /trip/lifecycle`

```json
{
  "status": "IN_TRANSIT",
  "lat": 28.58,
  "lon": 77.22,
  "visibility_m": 180
}
```

States: `SCHEDULED` → `IN_TRANSIT` → `COMPLETED` | `ESCALATED`. Signed in; the user comes from the token. Trip expiry is stored on the trip (`active_trip.expires_at`), never as an item-level TTL, so the profile is not deleted.

### `POST /trip/sos`

```json
{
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

On deploy, set these parameters. Default stack name suggestion: `drishti-backend`.

| Parameter | Value |
|-----------|-------|
| `OpenWeatherApiKey` | OpenWeatherMap API key |
| `SesFromEmail` | Sender for sign-in codes, e.g. `Drishti <no-reply@yourdomain.com>` |
| `SesIdentityArn` | ARN of that address's (or domain's) **verified** SES identity in the same region, e.g. `arn:aws:ses:ap-south-1:123456789012:identity/yourdomain.com` |

Email codes need Amazon SES: verify the sender identity first. While the SES account is in the
sandbox, codes are delivered only to verified recipient addresses; request production access before launch.
The user pool uses the Cognito **Essentials** tier, which passwordless sign-in requires.

After deploy, copy these stack outputs into `Drishti_Frontend/.env`:

```
VITE_API_BASE_URL=<HttpApiUrl>
VITE_COGNITO_REGION=<stack region>
VITE_COGNITO_CLIENT_ID=<UserPoolClientId>
```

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