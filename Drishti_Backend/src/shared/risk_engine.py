"""
Deterministic route risk heuristics for fog / low visibility commutes.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Literal

VehicleMode = Literal["two_wheeler", "four_wheeler", "transit"]


class SegmentRisk(str, Enum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    CRITICAL = "CRITICAL"


class RiskColor(str, Enum):
    GREEN = "GREEN"
    AMBER = "AMBER"
    RED = "RED"


RISK_TO_COLOR = {
    SegmentRisk.LOW: RiskColor.GREEN,
    SegmentRisk.MODERATE: RiskColor.AMBER,
    SegmentRisk.CRITICAL: RiskColor.RED,
}

# Visibility thresholds (meters)
VIS_SAFE = 500
VIS_MODERATE = 200

# Dew-point depression (°C); at or below this, fog condensation risk rises sharply
DEW_POINT_CRITICAL_SPREAD_C = 2.0


@dataclass(frozen=True)
class WeatherSample:
    visibility_m: float | None
    temp_c: float
    dew_point_c: float


@dataclass(frozen=True)
class SegmentAssessment:
    index: int
    lat: float
    lon: float
    visibility_m: float | None
    temp_c: float
    dew_point_c: float
    dew_point_spread_c: float
    rapid_condensation_risk: bool
    segment_risk: SegmentRisk
    color: RiskColor
    segment_score: int  # 0–100, higher = riskier


def dew_point_spread(temp_c: float, dew_point_c: float) -> float:
    return temp_c - dew_point_c


def classify_visibility(visibility_m: float | None) -> SegmentRisk:
    if visibility_m is None:
        return SegmentRisk.MODERATE
    if visibility_m >= VIS_SAFE:
        return SegmentRisk.LOW
    if visibility_m >= VIS_MODERATE:
        return SegmentRisk.MODERATE
    return SegmentRisk.CRITICAL


def vehicle_visibility_penalty(mode: VehicleMode, visibility_m: float | None) -> int:
    """Extra score points for vehicle exposure in poor visibility."""
    if visibility_m is None:
        return 5
    if mode == "two_wheeler" and visibility_m < VIS_MODERATE:
        return 25
    if mode == "two_wheeler" and visibility_m < VIS_SAFE:
        return 12
    if visibility_m < VIS_MODERATE:
        return 10
    return 0


def segment_score(
    visibility_m: float | None,
    spread: float,
    mode: VehicleMode,
) -> int:
    base = {SegmentRisk.LOW: 15, SegmentRisk.MODERATE: 50, SegmentRisk.CRITICAL: 85}[
        classify_visibility(visibility_m)
    ]
    if spread <= DEW_POINT_CRITICAL_SPREAD_C:
        base = min(100, base + 15)
    base = min(100, base + vehicle_visibility_penalty(mode, visibility_m))
    return base


def assess_segment(
    index: int,
    lat: float,
    lon: float,
    weather: WeatherSample,
    mode: VehicleMode,
) -> SegmentAssessment:
    spread = dew_point_spread(weather.temp_c, weather.dew_point_c)
    risk = classify_visibility(weather.visibility_m)
    score = segment_score(weather.visibility_m, spread, mode)
    # Escalate classification if score pushes into higher band
    if score >= 75:
        risk = SegmentRisk.CRITICAL
    elif score >= 40 and risk == SegmentRisk.LOW:
        risk = SegmentRisk.MODERATE

    return SegmentAssessment(
        index=index,
        lat=lat,
        lon=lon,
        visibility_m=weather.visibility_m,
        temp_c=weather.temp_c,
        dew_point_c=weather.dew_point_c,
        dew_point_spread_c=round(spread, 2),
        rapid_condensation_risk=spread <= DEW_POINT_CRITICAL_SPREAD_C,
        segment_risk=risk,
        color=RISK_TO_COLOR[risk],
        segment_score=score,
    )


def route_risk_score(segments: list[SegmentAssessment]) -> int:
    if not segments:
        return 0
    # Weight toward worst segments (commuter safety: weakest link matters)
    scores = [s.segment_score for s in segments]
    max_s = max(scores)
    mean_s = sum(scores) / len(scores)
    blended = 0.6 * max_s + 0.4 * mean_s
    return int(round(min(100, blended)))


def fog_trend(spreads: list[float]) -> Literal["thickening", "dissipating", "stable"]:
    if len(spreads) < 2:
        return "stable"
    delta = spreads[-1] - spreads[0]
    if delta < -0.5:
        return "thickening"
    if delta > 0.5:
        return "dissipating"
    return "stable"


def driving_advisory(mode: VehicleMode, visibility_m: float | None, route_score: int) -> dict:
    vis = visibility_m if visibility_m is not None else 300
    use_fog_lamps = vis < VIS_SAFE
    high_beam = False
    if mode == "two_wheeler":
        max_speed_kmh = 25 if vis < VIS_MODERATE else (40 if vis < VIS_SAFE else 50)
    else:
        max_speed_kmh = 30 if vis < VIS_MODERATE else (50 if vis < VIS_SAFE else 80)

    stopping_distance_m = max(20, int(vis * 0.4)) if vis < VIS_SAFE else int(vis * 0.25)

    return {
        "max_speed_kmh": max_speed_kmh,
        "use_low_beam_or_fog_lamps": use_fog_lamps,
        "avoid_high_beams": True,
        "recommended_stopping_distance_m": stopping_distance_m,
        "two_wheeler_exposure_warning": mode == "two_wheeler" and vis < VIS_MODERATE,
        "overall_urgency": "critical" if route_score >= 75 else ("elevated" if route_score >= 40 else "normal"),
    }