"""POST /users/profile — register or update commuter profile (helper for frontend)."""

from __future__ import annotations

import json
from typing import Any

from shared import dynamodb_store
from shared.responses import error_response, json_response


def _parse_body(event: dict) -> dict:
    raw = event.get("body") or "{}"
    if isinstance(raw, str):
        return json.loads(raw) if raw else {}
    return raw


def lambda_handler(event: dict, context: Any) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method")
    if method == "OPTIONS":
        return json_response(200, {"ok": True})

    try:
        body = _parse_body(event)
    except json.JSONDecodeError:
        return error_response(400, "Invalid JSON body")

    user_id = body.get("user_id")
    if not user_id:
        return error_response(400, "user_id is required")

    item = {
        "user_id": user_id,
        "commute_mode": body.get("commute_mode", "four_wheeler"),
        "emergency_contact": body.get("emergency_contact"),
        "route_waypoints": body.get("route_waypoints"),
        "active_trip_status": body.get("active_trip_status", "SCHEDULED"),
    }
    dynamodb_store.put_user(item)
    return json_response(200, {"saved": True, "user": item})