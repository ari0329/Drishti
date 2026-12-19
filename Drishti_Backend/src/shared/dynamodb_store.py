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


def upsert_profile(
    user_id: str,
    fields: dict[str, Any],
    *,
    defaults: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Create or update a profile, touching only the given attributes.

    Unlike put_user this never erases attributes it was not given (such as an
    active trip). `defaults` are written only when the attribute is missing.
    """
    now = int(time.time())
    names: dict[str, str] = {}
    values: dict[str, Any] = {":now": now}
    clauses = ["updated_at = :now", "created_at = if_not_exists(created_at, :now)"]

    for index, (key, value) in enumerate(fields.items()):
        names[f"#f{index}"] = key
        values[f":f{index}"] = value
        clauses.append(f"#f{index} = :f{index}")

    # A default must not also be set explicitly: DynamoDB rejects an update
    # that names the same attribute twice.
    pending_defaults = {k: v for k, v in (defaults or {}).items() if k not in fields}
    for index, (key, value) in enumerate(pending_defaults.items()):
        names[f"#d{index}"] = key
        values[f":d{index}"] = value
        clauses.append(f"#d{index} = if_not_exists(#d{index}, :d{index})")

    kwargs: dict[str, Any] = {
        "Key": {"user_id": user_id},
        "UpdateExpression": "SET " + ", ".join(clauses),
        "ExpressionAttributeValues": values,
        "ReturnValues": "ALL_NEW",
    }
    if names:
        kwargs["ExpressionAttributeNames"] = names
    return table().update_item(**kwargs).get("Attributes", {})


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

    # The trip expiry lives on the trip itself. A table-level `ttl` would make
    # DynamoDB delete the whole item, i.e. the user's saved profile, so any
    # left over from earlier versions is removed here.
    ttl_hours = int(os.environ.get("TRIP_TTL_HOURS", "12"))
    trip_patch["expires_at"] = now + ttl_hours * 3600

    expr = """
        SET active_trip = :trip,
            active_trip_status = :status
        REMOVE #ttl
    """
    values = {
        ":trip": trip_patch,
        ":status": status,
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