"""POST /alerts/cron — EventBridge pre-dawn proactive fog warnings."""

from __future__ import annotations

import json
import os
import time
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import boto3
from boto3.dynamodb.conditions import Attr

from shared import sns_alerts
from shared.risk_engine import VIS_SAFE, assess_segment
from shared.responses import json_response
from shared.weather import WeatherClientError, fetch_current_at

IST = ZoneInfo("Asia/Kolkata")
dynamodb = boto3.resource("dynamodb")


def _scan_commuters() -> list[dict]:
    table_name = os.environ.get("DRISHTI_USERS_TABLE", "DrishtiUsers")
    table = dynamodb.Table(table_name)
    users: list[dict] = []
    scan_kwargs: dict = {
        "FilterExpression": Attr("route_waypoints").exists()
        | Attr("active_trip_status").eq("SCHEDULED"),
    }
    while True:
        resp = table.scan(**scan_kwargs)
        users.extend(resp.get("Items", []))
        if not resp.get("LastEvaluatedKey"):
            break
        scan_kwargs["ExclusiveStartKey"] = resp["LastEvaluatedKey"]
    return users


def _origin_from_user(user: dict) -> tuple[float, float] | None:
    wps = user.get("route_waypoints")
    if isinstance(wps, list) and wps:
        first = wps[0]
        if "lat" in first and "lon" in first:
            return float(first["lat"]), float(first["lon"])
    return None


def lambda_handler(event: dict, context: Any) -> dict:
    # Invoked by EventBridge (no HTTP) or optional HTTP for manual test
    now_ist = datetime.now(IST)
    sent: list[dict] = []
    errors: list[dict] = []

    for user in _scan_commuters():
        user_id = user.get("user_id")
        if not user_id:
            continue
        origin = _origin_from_user(user)
        if not origin:
            continue

        mode = user.get("commute_mode", "four_wheeler")
        try:
            weather = fetch_current_at(origin[0], origin[1])
            assessment = assess_segment(0, origin[0], origin[1], weather, mode)
        except WeatherClientError as exc:
            errors.append({"user_id": user_id, "error": str(exc)})
            continue

        vis = assessment.visibility_m
        if vis is not None and vis >= VIS_SAFE and not assessment.rapid_condensation_risk:
            continue

        phone = user.get("emergency_contact")
        msg = (
            f"Drishti fog advisory ({now_ist.strftime('%H:%M IST')}): "
            f"Low visibility near your route start (~{vis if vis is not None else 'unknown'}m). "
            f"Risk {assessment.color.value}. Consider delaying departure."
        )

        try:
            sns_alerts.publish_to_topic(
                "Drishti morning fog advisory",
                json.dumps(
                    {
                        "user_id": user_id,
                        "visibility_m": vis,
                        "risk": assessment.segment_risk.value,
                        "color": assessment.color.value,
                        "message": msg,
                    }
                ),
                attributes={"alert_type": "proactive", "user_id": str(user_id)},
            )
            if isinstance(phone, str) and phone.startswith("+"):
                sns_alerts.send_sms_direct(phone, msg)
            sent.append({"user_id": user_id, "visibility_m": vis, "at": int(time.time())})
        except Exception as exc:  # noqa: BLE001
            errors.append({"user_id": user_id, "error": str(exc)})

    return json_response(
        200,
        {
            "checked_at_ist": now_ist.isoformat(),
            "notifications_sent": len(sent),
            "sent": sent,
            "errors": errors,
        },
    )