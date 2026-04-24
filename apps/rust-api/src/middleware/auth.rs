use std::sync::Arc;

use axum::{extract::FromRequestParts, http::request::Parts};
use subtle::ConstantTimeEq;

use crate::{config::Config, errors::AppError};

/// Axum extractor that validates `X-Internal-Api-Key`.
///
/// Usage: list `_auth: InternalApiKey` as a handler parameter to protect it.
/// Health routes simply omit it — no auth enforced on those paths.
/// This mirrors FastAPI's `Depends(require_internal_key)` at the router level.
///
/// Key rotation: `INTERNAL_API_KEY_NEXT` is checked as a secondary key so both
/// old and new keys are valid during a rolling rotation window.
pub struct InternalApiKey;

impl<S> FromRequestParts<S> for InternalApiKey
where
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let config = parts
            .extensions
            .get::<Arc<Config>>()
            .expect("Arc<Config> extension must be registered via Extension layer");

        if config.internal_api_key.is_empty() {
            return Err(AppError::AuthNotConfigured);
        }

        let provided = parts
            .headers
            .get("x-internal-api-key")
            .and_then(|v| v.to_str().ok())
            .ok_or(AppError::Unauthorized)?;

        // constant-time comparison — equivalent to Python's secrets.compare_digest
        let primary_match: bool = provided
            .as_bytes()
            .ct_eq(config.internal_api_key.as_bytes())
            .into();

        // Check rotation key only when one is configured.
        // Both comparisons always complete before branching to prevent timing oracles.
        let rotation_match: bool = if config.internal_api_key_next.is_empty() {
            false
        } else {
            provided
                .as_bytes()
                .ct_eq(config.internal_api_key_next.as_bytes())
                .into()
        };

        if primary_match || rotation_match {
            Ok(InternalApiKey)
        } else {
            Err(AppError::Unauthorized)
        }
    }
}
