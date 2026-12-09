"""CI gate: fails when retrieval quality drops below the committed baseline.

Compares the output of eval_retrieval_quality.py with
data/evaluations/retrieval_baseline_v1.json:
  * every group metric (all, creole, french, multi_article) must stay at or
    above its baseline (tolerance 0.005 for floating-point noise);
  * every case must keep its Recall@5, Recall@10, context recall and MRR, so a
    gain on one question cannot hide a loss on another.
Improvements are reported, never fail the gate. Writes a Markdown summary
(stdout, and $GITHUB_STEP_SUMMARY when set).

Usage: python scripts/check_retrieval_baseline.py RESULT.json [--baseline FILE]
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

DEFAULT_BASELINE = Path(__file__).resolve().parents[1] / "data/evaluations/retrieval_baseline_v1.json"
TOLERANCE = 0.005
GROUP_METRICS = ("recall_at_5", "recall_at_10", "context_recall", "precision_at_5", "mrr", "ndcg_at_10")
CASE_METRICS = ("recall_at_5", "recall_at_10", "context_recall", "mrr")


def compare(result: dict, baseline: dict) -> tuple[list[str], list[str], list[str]]:
    """Returns (markdown table rows, regressions, improvements)."""
    rows, regressions, improvements = [], [], []
    for group, expected in baseline["summary"].items():
        actual = result["summary"].get(group)
        if actual is None:
            regressions.append(f"group `{group}` missing from the result")
            continue
        if actual.get("cases") != expected["cases"]:
            regressions.append(f"group `{group}`: {actual.get('cases')} cases instead of {expected['cases']}")
        for metric in GROUP_METRICS:
            before, after = expected[metric], actual[metric]
            delta = after - before
            mark = "✅"
            if delta < -TOLERANCE:
                mark = "❌"
                regressions.append(f"{group}.{metric}: {before:.3f} → {after:.3f}")
            elif delta > TOLERANCE:
                mark = "⬆️"
                improvements.append(f"{group}.{metric}: {before:.3f} → {after:.3f}")
            rows.append(f"| {group} | {metric} | {before:.3f} | {after:.3f} | {delta:+.3f} | {mark} |")
    cases = {case["id"]: case for case in result["cases"]}
    for case_id, expected in baseline["cases"].items():
        actual = cases.get(case_id)
        if actual is None:
            regressions.append(f"case `{case_id}` missing from the result")
            continue
        for metric in CASE_METRICS:
            if actual[metric] < expected[metric] - TOLERANCE:
                regressions.append(f"case `{case_id}` {metric}: {expected[metric]:.3f} → {actual[metric]:.3f}")
            elif actual[metric] > expected[metric] + TOLERANCE:
                improvements.append(f"case `{case_id}` {metric}: {expected[metric]:.3f} → {actual[metric]:.3f}")
    return rows, regressions, improvements


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("result")
    parser.add_argument("--baseline", default=str(DEFAULT_BASELINE))
    args = parser.parse_args()
    result = json.loads(Path(args.result).read_text(encoding="utf-8"))
    baseline = json.loads(Path(args.baseline).read_text(encoding="utf-8"))
    rows, regressions, improvements = compare(result, baseline)
    lines = [
        "## Retrieval evaluation (gold set, 27 cases)",
        "",
        f"Baseline: code `{baseline['code_commit']}`, measured {baseline['measured_on']}. Tolerance {TOLERANCE}.",
        "",
        "| Group | Metric | Baseline | Now | Δ | |",
        "|---|---|---:|---:|---:|---|",
        *rows,
        "",
        f"**Regressions: {len(regressions)}** · Improvements: {len(improvements)}",
    ]
    lines += [f"- ❌ {item}" for item in regressions] + [f"- ⬆️ {item}" for item in improvements]
    if improvements and not regressions:
        lines += ["", "Improvements do not update the baseline: change it in a reviewed commit that explains why."]
    report = "\n".join(lines) + "\n"
    sys.stdout.write(report)
    summary = os.getenv("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(report)
    return 1 if regressions else 0


if __name__ == "__main__":
    raise SystemExit(main())
