"""Environment-specific rules for editorial workflow."""

from app.core.config import settings


def requires_separate_publisher(resource_type: str) -> bool:
    """Allow an authorized route author to publish in staging."""
    return settings.APP_ENV != "staging" or resource_type != "route"
