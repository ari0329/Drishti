"""GET /departure-window — optimal departure time from forecast warming."""

from __future__ import annotations

import json
from typing import Any

from shared.responses import error_response, json_response
from shared.risk_engine import VIS_SAFE, dew_point_spread
from shared.weather import (
    WeatherClientError,
    fetch_forecast_list,
    forecast_items_in_ist_window,
    item_to_weather_sample,
)


def lambda_handler(event: dict, context: Any) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method")
    if method == "OPTIONS":
        return json_response(200, {"ok": True})

    params = event.get("queryStringParameters") or {}
    try:
        lat = float(params.get("lat", ""))
        lon = float(params.get("lon", ""))
    except (TypeError, ValueError):
        return error_response(400, "Query params lat and lon are required")

    min_visibility = float(params.get("min_visibility_m", VIS_SAFE))
    start_hour = int(params.get("start_hour_ist", 5))
    end_hour = int(params.get("end_hour_ist", 11))

    try:
        items = fetch_forecast_list(lat, lon)
        window_items = forecast_items_in_ist_window(items, start_hour=start_hour, end_hour=end_hour)
    except WeatherClientError as exc:
        return error_response(502, "Weather service error", details=str(exc))

    timeline: list[dict] = []
    optimal: dict | None = None

    for item in window_items:
        sample = item_to_weather_sample(item)
        spread = dew_point_spread(sample.temp_c, sample.dew_point_c)
        vis = sample.visibility_m
        safe = vis is not None and vis >= min_visibility
        # If visibility missing, infer: warming + spread opening often improves conditions
        inferred_safe = vis is None and spread > 3.0 and sample.temp_c >= 8.0

        entry = {
            "local_time_ist": item.get("local_time_ist"),
            "visibility_m": vis,
            "temp_c": sample.temp_c,
            "dew_point_c": sample.dew_point_c,
            "dew_point_spread_c": round(spread, 2),
            "meets_safety_threshold": bool(safe or inferred_safe),
        }
        timeline.append(entry)
        if optimal is None and entry["meets_safety_threshold"]:
            optimal = {
                "depart_after_ist": item.get("local_time_ist"),
                "reason": "visibility_above_threshold"
                if safe
                else "inferred_improving_conditions",
                "expected_visibility_m": vis,
            }

    return json_response(
        200,
        {
            "lat": lat,
            "lon": lon,
            "min_visibility_m": min_visibility,
            "optimal_departure_window": optimal,
            "forecast_timeline_ist": timeline,
            "recommendation": (
                "Delay departure until after the optimal window."
                if optimal
                else "No clear safe window in forecast range; avoid non-essential travel or use maximum caution."
            ),
        },
    )