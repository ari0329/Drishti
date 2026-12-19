"""Caller identity from the API Gateway Cognito JWT authorizer.

API Gateway has already verified the token's signature, issuer, audience and
expiry before the Lambda runs, so the claims here can be trusted. The user's
Cognito `sub` is used as the internal profile ID and is never shown to users.
"""

from __future__ import annotations

from typing import Any


def _claims(event: dict) -> dict[str, Any]:
    authorizer = (event.get("requestContext") or {}).get("authorizer") or {}
    return (authorizer.get("jwt") or {}).get("claims") or {}


def caller_user_id(event: dict) -> str | None:
    sub = _claims(event).get("sub")
    return str(sub) if sub else None


def caller_email(event: dict) -> str | None:
    email = _claims(event).get("email")
    return str(email) if email else None
