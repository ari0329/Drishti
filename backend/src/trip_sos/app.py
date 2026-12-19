"""POST /trip/sos — manual distress + SNS emergency dispatch."""

from __future__ import annotations

import json
from decimal import Decimal
from typing import Any

from shared import dynamodb_store, sns_alerts
from shared.auth import caller_user_id
from shared.responses import error_response, json_response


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
        return error_response(401, "Sign in to send an SOS alert")

    user = dynamodb_store.get_user(user_id)
    if not user:
        return error_response(404, "User not found")

    trip_id = body.get("trip_id") or user.get("active_trip", {}).get("trip_id") or dynamodb_store.new_trip_id()
    lat = body.get("lat") or user.get("active_trip", {}).get("last_lat")
    lon = body.get("lon") or user.get("active_trip", {}).get("last_lon")
    visibility_m = body.get("visibility_m") or user.get("active_trip", {}).get("visibility_m")
    mode = user.get("commute_mode", "four_wheeler")

    dynamodb_store.update_trip_state(
        user_id,
        trip_id=trip_id,
        status="ESCALATED",
        extra={
            "last_lat": lat,
            "last_lon": lon,
            "visibility_m": visibility_m,
            "sos_reason": body.get("reason", "manual_sos"),
        },
    )

    message = sns_alerts.format_emergency_payload(
        user_id=user_id,
        trip_id=trip_id,
        lat=float(lat) if lat is not None else None,
        lon=float(lon) if lon is not None else None,
        visibility_m=float(visibility_m) if visibility_m is not None else None,
        vehicle_mode=mode,
        reason=body.get("reason", "manual_sos"),
    )

    message_ids: list[str] = []
    try:
        message_ids.append(
            sns_alerts.publish_to_topic(
                "Drishti SOS Alert",
                message,
                attributes={"alert_type": "sos", "user_id": user_id},
            )
        )
    except RuntimeError as exc:
        return error_response(503, "Alert topic not configured", details=str(exc))

    phone = user.get("emergency_contact")
    if isinstance(phone, str) and phone.startswith("+"):
        try:
            sms = (
                f"DRISHTI SOS: {user.get('name') or 'A Drishti commuter'} needs help. "
                f"Location: {lat},{lon}. Visibility: {visibility_m}m."
            )
            message_ids.append(sns_alerts.send_sms_direct(phone, sms))
        except Exception as exc:  # noqa: BLE001 — log via response for demo
            return json_response(
                200,
                {
                    "escalated": True,
                    "topic_message_ids": message_ids,
                    "sms_warning": str(exc),
                },
            )

    return json_response(
        200,
        {
            "escalated": True,
            "trip_id": trip_id,
            "message_ids": message_ids,
        },
    )