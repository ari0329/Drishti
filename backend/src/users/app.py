"""GET / POST /users/profile — load or save the signed-in commuter's profile.

Both routes sit behind the Cognito JWT authorizer. The profile ID is the
caller's Cognito `sub`, taken from the verified token and never from the
request body, so a user can only read or change their own profile.
"""

from __future__ import annotations

import json
from decimal import Decimal, InvalidOperation
from typing import Any

from shared import dynamodb_store
from shared.auth import caller_email, caller_user_id
from shared.responses import error_response, json_response

VALID_MODES = {"two_wheeler", "four_wheeler", "heavy_vehicle"}
TEXT_FIELDS = {"name": 80, "mobile": 20, "emergency_contact": 20, "corridor_name": 120}
MAX_WAYPOINTS = 25


class ValidationError(ValueError):
    pass


def _parse_body(event: dict) -> dict:
    raw = event.get("body") or "{}"
    if isinstance(raw, str):
        # DynamoDB rejects Python floats; keep numbers as Decimal end to end.
        return json.loads(raw, parse_float=Decimal) if raw else {}
    return raw


def _text(value: Any, field: str, max_len: int) -> str:
    if not isinstance(value, str):
        raise ValidationError(f"{field} must be text")
    value = value.strip()
    if len(value) > max_len:
        raise ValidationError(f"{field} must be at most {max_len} characters")
    return value


def _point(value: Any, field: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValidationError(f"{field} must be an object with lat and lon")
    try:
        lat = Decimal(str(value.get("lat")))
        lon = Decimal(str(value.get("lon")))
    except (InvalidOperation, TypeError):
        raise ValidationError(f"{field} needs numeric lat and lon") from None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValidationError(f"{field} coordinates are out of range")
    point: dict[str, Any] = {"lat": lat, "lon": lon}
    if value.get("label"):
        point["label"] = _text(value["label"], f"{field}.label", 200)
    return point


def _profile_fields(body: dict) -> dict[str, Any]:
    fields: dict[str, Any] = {}
    for key, max_len in TEXT_FIELDS.items():
        if body.get(key) is not None:
            fields[key] = _text(body[key], key, max_len)

    if body.get("commute_mode") is not None:
        if body["commute_mode"] not in VALID_MODES:
            raise ValidationError("commute_mode is not recognised")
        fields["commute_mode"] = body["commute_mode"]

    for key in ("origin", "destination"):
        if body.get(key) is not None:
            fields[key] = _point(body[key], key)

    if body.get("route_waypoints") is not None:
        waypoints = body["route_waypoints"]
        if not isinstance(waypoints, list) or len(waypoints) > MAX_WAYPOINTS:
            raise ValidationError(f"route_waypoints must be a list of up to {MAX_WAYPOINTS} points")
        fields["route_waypoints"] = [
            _point(wp, f"route_waypoints[{index}]") for index, wp in enumerate(waypoints)
        ]
    return fields


def lambda_handler(event: dict, context: Any) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method")
    if method == "OPTIONS":
        return json_response(200, {"ok": True})

    user_id = caller_user_id(event)
    if not user_id:
        return error_response(401, "Sign in to access your profile")

    if method == "GET":
        user = dynamodb_store.get_user(user_id)
        if not user:
            return error_response(404, "No saved profile yet")
        return json_response(200, {"user": user})

    try:
        body = _parse_body(event)
    except json.JSONDecodeError:
        return error_response(400, "Invalid JSON body")

    try:
        fields = _profile_fields(body)
    except ValidationError as exc:
        return error_response(400, str(exc))

    email = caller_email(event)
    if email:
        fields["email"] = email

    item = dynamodb_store.upsert_profile(
        user_id,
        fields,
        defaults={"commute_mode": "four_wheeler", "active_trip_status": "SCHEDULED"},
    )
    return json_response(200, {"saved": True, "user": item})
