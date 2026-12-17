"""Simple geospatial helpers for corridor waypoint interpolation."""

from __future__ import annotations


def interpolate_waypoints(
    origin: dict,
    destination: dict,
    *,
    max_segments: int = 8,
) -> list[dict]:
    """
    Linear interpolation between origin and destination.
    Each waypoint: {"lat": float, "lon": float}
    """
    lat0, lon0 = float(origin["lat"]), float(origin["lon"])
    lat1, lon1 = float(destination["lat"]), float(destination["lon"])

    n = max(2, min(max_segments, 12))
    points: list[dict] = []
    for i in range(n):
        t = i / (n - 1)
        points.append(
            {
                "lat": round(lat0 + t * (lat1 - lat0), 6),
                "lon": round(lon0 + t * (lon1 - lon0), 6),
            }
        )
    return points