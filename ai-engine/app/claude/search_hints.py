"""Search hints from the query understanding, added to the existing search plan.

Same contract as app/demo/query_expansion.py: hints only widen the search. They
never replace the user's wording (the plan's first queries stay the ones the
question produces), are never shown and never reach the generation model.
"""

from __future__ import annotations

from app.demo.query_expansion import SearchPlan, split_subquestions

REFERENCE_WEIGHT = 0.8
CONCEPTS_WEIGHT = 0.7
SUB_QUESTION_WEIGHT = 0.75


PRIORITY_WEIGHTS = {"high": 0.8, "medium": 0.65, "low": 0.5}


def add_expansion_queries(plan: SearchPlan, expansion, question: str) -> None:
    """Queries of the retrieval query expansion (already sanitized), by priority.

    SUBQUESTION_QUERY entries become facets (each keeps its best passage), unless
    the question already has explicit sub-questions the plan split itself.
    """
    explicit_parts = bool(split_subquestions(question))
    ordered = sorted(expansion.search_queries, key=lambda q: -PRIORITY_WEIGHTS[q.priority])
    for item in ordered:
        facet = item.query_type == "SUBQUESTION_QUERY" and not explicit_parts
        plan.add(item.query, SUB_QUESTION_WEIGHT if facet else PRIORITY_WEIGHTS[item.priority], facet=facet)


def add_understanding_hints(plan: SearchPlan, understanding, question: str) -> None:
    prep = understanding.retrieval_preparation
    # Articles the user named (checked against the question by sanitize()).
    for reference in prep.explicit_legal_references:
        plan.add(reference, REFERENCE_WEIGHT)
    # French legal concepts: the corpus is French, the question may be in Creole.
    if prep.primary_concepts:
        plan.add(" ".join(prep.primary_concepts), CONCEPTS_WEIGHT)
    # Distinct legal issues become facets (each keeps its best passage), unless
    # the question already has explicit sub-questions the plan split itself.
    if len(prep.sub_questions) >= 2 and not split_subquestions(question):
        for sub_question in prep.sub_questions:
            plan.add(sub_question, SUB_QUESTION_WEIGHT, facet=True)
