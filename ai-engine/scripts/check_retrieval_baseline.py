"""CI gate: fails when retrieval quality drops below the committed baseline.

Compares the output of eval_retrieval_quality.py with
data/evaluations/retrieval_baseline_v1.json:
  * every group metric (all, creole, french, multi_article) must stay at or
    above its baseline (tolerance 0.005 for floating-point noise);
  * every case must keep its Recall@5, Recall@10, context recall and MRR, so a
    gain on one question cannot hide a loss on another.
Improvements are reported, never fail the gate. Writes a Markdown summary
(stdout, and $GITHUB_STEP_SUMMARY when set).

The baseline is only valid for the corpus snapshot it was measured on: when
--manifest is given, the run fails if the snapshot SHA-256 or the embedding
revision in deploy/corpus/MANIFEST.json differ from the baseline's (a new
corpus needs a new, reviewed baseline, not a silent comparison).

Usage: python scripts/check_retrieval_baseline.py RESULT.json [--baseline FILE] [--manifest FILE]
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


def snapshot_mismatches(baseline: dict, manifest: dict) -> list[str]:
    problems = []
    if manifest.get("sha256") != baseline.get("corpus_snapshot_sha256"):
        problems.append(f"corpus snapshot {manifest.get('sha256')} is not the baseline's "
                        f"{baseline.get('corpus_snapshot_sha256')}: regenerate the baseline in a reviewed commit")
    revision = manifest.get("embedding", {}).get("revision")
    if revision != baseline.get("embedding", {}).get("revision"):
        problems.append(f"embedding revision {revision} is not the baseline's "
                        f"{baseline.get('embedding', {}).get('revision')}: regenerate the baseline")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("result")
    parser.add_argument("--baseline", default=str(DEFAULT_BASELINE))
    parser.add_argument("--manifest", help="deploy/corpus/MANIFEST.json of the snapshot that was evaluated")
    args = parser.parse_args()
    result = json.loads(Path(args.result).read_text(encoding="utf-8"))
    baseline = json.loads(Path(args.baseline).read_text(encoding="utf-8"))
    rows, regressions, improvements = compare(result, baseline)
    if args.manifest:
        regressions = snapshot_mismatches(baseline, json.loads(Path(args.manifest).read_text(encoding="utf-8"))) + regressions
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
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdout.write(report)
    summary = os.getenv("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(report)
    return 1 if regressions else 0


if __name__ == "__main__":
    raise SystemExit(main())
