"""POST /analyze-route — corridor risk profiling."""

from __future__ import annotations

import json
from typing import Any

from shared.geospatial import interpolate_waypoints
from shared.responses import error_response, json_response
from shared.risk_engine import VehicleMode, assess_segment, driving_advisory, fog_trend
from shared.weather import WeatherClientError, fetch_current_at


def _parse_body(event: dict) -> dict:
    raw = event.get("body") or "{}"
    if isinstance(raw, str):
        return json.loads(raw) if raw else {}
    return raw


def _blend_route_score(segment_scores: list[int]) -> int:
    if not segment_scores:
        return 0
    max_s = max(segment_scores)
    mean_s = sum(segment_scores) / len(segment_scores)
    return int(round(min(100, 0.6 * max_s + 0.4 * mean_s)))


def lambda_handler(event: dict, context: Any) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method")
    if method == "OPTIONS":
        return json_response(200, {"ok": True})

    try:
        body = _parse_body(event)
    except json.JSONDecodeError:
        return error_response(400, "Invalid JSON body")

    origin = body.get("origin")
    destination = body.get("destination")
    waypoints = body.get("waypoints")
    mode: VehicleMode = body.get("commute_mode") or body.get("vehicle_mode") or "four_wheeler"

    if not origin or not destination:
        return error_response(400, "origin and destination are required (lat/lon)")

    for label, pt in (("origin", origin), ("destination", destination)):
        if "lat" not in pt or "lon" not in pt:
            return error_response(400, f"{label} must include lat and lon")

    if waypoints and isinstance(waypoints, list) and len(waypoints) >= 2:
        corridor = [{"lat": float(w["lat"]), "lon": float(w["lon"])} for w in waypoints]
    else:
        corridor = interpolate_waypoints(origin, destination)

    segments_out: list[dict] = []
    spreads: list[float] = []
    segment_scores: list[int] = []

    try:
        for idx, pt in enumerate(corridor):
            weather = fetch_current_at(pt["lat"], pt["lon"])
            assessment = assess_segment(idx, pt["lat"], pt["lon"], weather, mode)
            spreads.append(assessment.dew_point_spread_c)
            segment_scores.append(assessment.segment_score)
            segments_out.append(
                {
                    "index": assessment.index,
                    "lat": assessment.lat,
                    "lon": assessment.lon,
                    "visibility_m": assessment.visibility_m,
                    "temp_c": assessment.temp_c,
                    "dew_point_c": assessment.dew_point_c,
                    "dew_point_spread_c": assessment.dew_point_spread_c,
                    "rapid_condensation_risk": assessment.rapid_condensation_risk,
                    "risk": assessment.segment_risk.value,
                    "color": assessment.color.value,
                    "segment_score": assessment.segment_score,
                }
            )
    except WeatherClientError as exc:
        return error_response(502, "Weather service error", details=str(exc))

    score = _blend_route_score(segment_scores)
    visibilities = [s["visibility_m"] for s in segments_out if s["visibility_m"] is not None]
    min_vis = min(visibilities) if visibilities else None

    return json_response(
        200,
        {
            "route_risk_score": score,
            "fog_trend": fog_trend(spreads),
            "segments": segments_out,
            "advisory": driving_advisory(mode, min_vis, score),
            "commute_mode": mode,
        },
    )