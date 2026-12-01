"""Hackathon demo mode (unverified corpus).

Everything in this package is reachable only when AI_ENGINE_DEMO_MODE is set
to ``unverified_local_demo``. It never writes official eligibility data and
labels every passage and answer as not legally verified.
"""

DEMO_MODE_VALUE = "unverified_local_demo"
