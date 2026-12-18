import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from shared.risk_engine import (
    WeatherSample,
    assess_segment,
    classify_visibility,
    dew_point_spread,
    route_risk_score,
)


def test_dew_point_spread():
    assert dew_point_spread(10.0, 8.0) == 2.0


def test_visibility_classification():
    assert classify_visibility(600).value == "LOW"
    assert classify_visibility(300).value == "MODERATE"
    assert classify_visibility(100).value == "CRITICAL"


def test_two_wheeler_penalty_in_critical_vis():
    w = WeatherSample(visibility_m=150, temp_c=8, dew_point_c=7.5)
    seg = assess_segment(0, 28.6, 77.2, w, "two_wheeler")
    assert seg.segment_risk.value == "CRITICAL"
    assert seg.segment_score >= 75


def test_route_score_weights_worst_segment():
    segments = [
        assess_segment(0, 0, 0, WeatherSample(800, 12, 5), "four_wheeler"),
        assess_segment(1, 0, 0, WeatherSample(100, 8, 7.9), "four_wheeler"),
    ]
    score = route_risk_score(segments)
    assert score > 50