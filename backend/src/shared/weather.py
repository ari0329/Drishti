"""
OpenWeatherMap ingestion for visibility, temperature, and dew point.
"""

from __future__ import annotations

import os
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import requests

from shared.risk_engine import WeatherSample

IST = ZoneInfo("Asia/Kolkata")
OWM_BASE = "https://api.openweathermap.org/data/2.5"


class WeatherClientError(Exception):
    pass


def _api_key() -> str:
    key = os.environ.get("OPENWEATHER_API_KEY", "").strip()
    if not key:
        raise WeatherClientError("OPENWEATHER_API_KEY is not configured")
    return key


def fetch_current_at(lat: float, lon: float) -> WeatherSample:
    params = {
        "lat": lat,
        "lon": lon,
        "appid": _api_key(),
        "units": "metric",
    }
    resp = requests.get(f"{OWM_BASE}/weather", params=params, timeout=15)
    if resp.status_code != 200:
        raise WeatherClientError(f"OpenWeather current failed: {resp.status_code} {resp.text[:200]}")
    data = resp.json()
    main = data.get("main") or {}
    vis = data.get("visibility")
    visibility_m = float(vis) if vis is not None else None
    temp = float(main.get("temp", 0))
    dew = main.get("dew_point")
    if dew is None:
        # Approximate dew point from temp + humidity if API omits dew_point
        rh = float(main.get("humidity", 70))
        dew = temp - ((100 - rh) / 5.0)
    return WeatherSample(
        visibility_m=visibility_m,
        temp_c=temp,
        dew_point_c=float(dew),
    )


def fetch_forecast_list(lat: float, lon: float) -> list[dict[str, Any]]:
    params = {
        "lat": lat,
        "lon": lon,
        "appid": _api_key(),
        "units": "metric",
    }
    resp = requests.get(f"{OWM_BASE}/forecast", params=params, timeout=15)
    if resp.status_code != 200:
        raise WeatherClientError(f"OpenWeather forecast failed: {resp.status_code} {resp.text[:200]}")
    data = resp.json()
    return list(data.get("list") or [])


def forecast_items_in_ist_window(
    items: list[dict[str, Any]],
    *,
    start_hour: int = 5,
    end_hour: int = 11,
) -> list[dict[str, Any]]:
    """Filter 3-hourly forecast slots whose local (IST) hour falls in [start_hour, end_hour]."""
    out: list[dict] = []
    for item in items:
        dt_txt = item.get("dt_txt")
        if not dt_txt:
            continue
        # OpenWeather dt_txt is UTC
        dt_utc = datetime.strptime(dt_txt, "%Y-%m-%d %H:%M:%S").replace(tzinfo=ZoneInfo("UTC"))
        local = dt_utc.astimezone(IST)
        if start_hour <= local.hour <= end_hour:
            out.append({**item, "local_time_ist": local.isoformat()})
    return sorted(out, key=lambda x: x["local_time_ist"])


def item_to_weather_sample(item: dict[str, Any]) -> WeatherSample:
    main = item.get("main") or {}
    vis = item.get("visibility")
    visibility_m = float(vis) if vis is not None else None
    temp = float(main.get("temp", 0))
    dew = main.get("dew_point")
    if dew is None:
        rh = float(main.get("humidity", 70))
        dew = temp - ((100 - rh) / 5.0)
    return WeatherSample(
        visibility_m=visibility_m,
        temp_c=temp,
        dew_point_c=float(dew),
    )