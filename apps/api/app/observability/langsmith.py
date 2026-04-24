"""
LangSmith observability integration.

LangSmith traces AI SDK calls (Anthropic, OpenAI) automatically via environment
variables — no manual instrumentation is required. This module exists to make
the wiring explicit and to document which env vars control the integration.

Required env vars (set in Heroku config vars or .env):
  LANGSMITH_TRACING=true          — enable trace export (set to "false" to disable)
  LANGSMITH_API_KEY=<key>         — LangSmith account API key
  LANGSMITH_PROJECT=<name>        — project name, e.g. "normative-stack-prod"

When LANGSMITH_TRACING=true, the langsmith SDK auto-patches any anthropic or
openai client instances created in the same process. No code changes are needed
in the callers — traces appear in the LangSmith UI automatically.

See: https://docs.smith.langchain.com/how_to_guides/tracing/trace_with_langgraph
"""

import os

import structlog

logger = structlog.get_logger()


def log_langsmith_status() -> None:
    """Log whether LangSmith tracing is active. Called during app startup."""
    tracing = os.getenv("LANGSMITH_TRACING", "false").lower() == "true"
    project = os.getenv("LANGSMITH_PROJECT", "(not set)")

    if tracing:
        logger.info("LangSmith tracing enabled", project=project)
    else:
        logger.info("LangSmith tracing disabled — set LANGSMITH_TRACING=true to enable")
