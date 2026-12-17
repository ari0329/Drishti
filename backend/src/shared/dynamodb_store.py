"""DynamoDB access for Drishti user profiles and trip state."""

from __future__ import annotations

import os
import time
import uuid
from typing import Any

import boto3

dynamodb = boto3.resource("dynamodb")


def table():
    name = os.environ.get("DRISHTI_USERS_TABLE", "DrishtiUsers")
    return dynamodb.Table(name)


def get_user(user_id: str) -> dict[str, Any] | None:
    resp = table().get_item(Key={"user_id": user_id})
    return resp.get("Item")


def put_user(item: dict[str, Any]) -> None:
    table().put_item(Item=item)


def update_trip_state(
    user_id: str,
    *,
    trip_id: str,
    status: str,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    now = int(time.time())
    trip_patch: dict[str, Any] = {
        "trip_id": trip_id,
        "status": status,
        "updated_at": now,
    }
    if extra:
        trip_patch.update(extra)

    ttl_hours = int(os.environ.get("TRIP_TTL_HOURS", "12"))
    ttl = now + ttl_hours * 3600

    expr = """
        SET active_trip = :trip,
            active_trip_status = :status,
            #ttl = :ttl
    """
    values = {
        ":trip": trip_patch,
        ":status": status,
        ":ttl": ttl,
    }
    table().update_item(
        Key={"user_id": user_id},
        UpdateExpression=expr,
        ExpressionAttributeNames={"#ttl": "ttl"},
        ExpressionAttributeValues=values,
    )
    return trip_patch


def new_trip_id() -> str:
    return str(uuid.uuid4())