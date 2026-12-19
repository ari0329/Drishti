"""SNS SMS / email fan-out for emergencies and proactive fog warnings."""

from __future__ import annotations

import json
import os
from typing import Any

import boto3

sns = boto3.client("sns")


def publish_to_topic(subject: str, message: str, *, attributes: dict[str, str] | None = None) -> str:
    topic_arn = os.environ.get("ALERTS_TOPIC_ARN", "").strip()
    if not topic_arn:
        raise RuntimeError("ALERTS_TOPIC_ARN is not configured")

    params: dict[str, Any] = {
        "TopicArn": topic_arn,
        "Subject": subject[:100],
        "Message": message,
    }
    if attributes:
        params["MessageAttributes"] = {
            k: {"DataType": "String", "StringValue": v} for k, v in attributes.items()
        }
    resp = sns.publish(**params)
    return resp.get("MessageId", "")


def send_sms_direct(phone_e164: str, message: str) -> str:
    """Publish transactional SMS (requires SNS SMS sandbox / production access)."""
    resp = sns.publish(PhoneNumber=phone_e164, Message=message[:1600])
    return resp.get("MessageId", "")


def format_emergency_payload(
    *,
    user_id: str,
    trip_id: str,
    lat: float | None,
    lon: float | None,
    visibility_m: float | None,
    vehicle_mode: str,
    reason: str,
) -> str:
    payload = {
        "type": "DRISHTI_EMERGENCY",
        "user_id": user_id,
        "trip_id": trip_id,
        "reason": reason,
        "last_known_location": {"lat": lat, "lon": lon},
        "visibility_m": visibility_m,
        "vehicle_mode": vehicle_mode,
    }
    return json.dumps(payload, default=str)