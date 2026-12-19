"""POST /trip/lifecycle — trip state machine in DynamoDB."""

from __future__ import annotations

import json
import time
from decimal import Decimal
from typing import Any

from shared import dynamodb_store
from shared.auth import caller_user_id
from shared.responses import error_response, json_response


ALLOWED_TRANSITIONS = {
    "SCHEDULED": {"IN_TRANSIT", "COMPLETED", "CANCELLED"},
    "IN_TRANSIT": {"COMPLETED", "ESCALATED"},
    "COMPLETED": set(),
    "ESCALATED": set(),
    "CANCELLED": set(),
}


def _parse_body(event: dict) -> dict:
    raw = event.get("body") or "{}"
    if isinstance(raw, str):
        return json.loads(raw, parse_float=Decimal) if raw else {}
    return raw


def lambda_handler(event: dict, context: Any) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method")
    if method == "OPTIONS":
        return json_response(200, {"ok": True})

    try:
        body = _parse_body(event)
    except json.JSONDecodeError:
        return error_response(400, "Invalid JSON body")

    # Identity comes from the verified Cognito token, never the request body.
    user_id = caller_user_id(event)
    if not user_id:
        return error_response(401, "Sign in to use trip monitoring")

    new_status = (body.get("status") or "").upper()
    trip_id = body.get("trip_id")

    if not new_status:
        return error_response(400, "status is required")

    if new_status not in ALLOWED_TRANSITIONS:
        return error_response(400, f"Unknown status: {new_status}")

    user = dynamodb_store.get_user(user_id)
    if not user and new_status == "SCHEDULED":
        user = {
            "user_id": user_id,
            "commute_mode": body.get("commute_mode", "four_wheeler"),
            "emergency_contact": body.get("emergency_contact"),
            "route_waypoints": body.get("route_waypoints"),
        }
        dynamodb_store.put_user(user)
    elif not user:
        return error_response(404, "User not found; register profile first")

    current = (user.get("active_trip_status") or "SCHEDULED").upper()
    if new_status != "SCHEDULED" and new_status not in ALLOWED_TRANSITIONS.get(current, set()):
        return error_response(
            409,
            f"Invalid transition {current} -> {new_status}",
            details={"current_status": current},
        )

    if not trip_id:
        trip_id = user.get("active_trip", {}).get("trip_id") or dynamodb_store.new_trip_id()

    extra = {
        "started_at": body.get("started_at") or int(time.time()),
        "last_lat": body.get("lat"),
        "last_lon": body.get("lon"),
        "visibility_m": body.get("visibility_m"),
        "arrival_sla_minutes": body.get("arrival_sla_minutes", 90),
    }
    if new_status == "COMPLETED":
        extra["completed_at"] = int(time.time())

    trip = dynamodb_store.update_trip_state(user_id, trip_id=trip_id, status=new_status, extra=extra)

    return json_response(
        200,
        {
            "user_id": user_id,
            "trip_id": trip_id,
            "status": new_status,
            "trip": trip,
        },
    )