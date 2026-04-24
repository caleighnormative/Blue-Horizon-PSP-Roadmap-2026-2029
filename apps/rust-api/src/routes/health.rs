use std::sync::Arc;

use axum::{extract::Extension, http::StatusCode, response::Json, routing::get, Router};
use serde_json::{json, Value};

use crate::{config::Config, errors::ErrorResponse};

/// GET /health/live — process is up.
/// Public, no auth. Used by Heroku and load balancers.
pub async fn liveness() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

/// GET /health/ready — DB connectivity check.
///
/// Always checks that `INTERNAL_API_KEY` is configured. Protected routes
/// fail with 503 when the key is absent regardless of environment, so a
/// passing readiness probe without a key would be a false healthy signal.
/// Returns 503 with ErrorResponse when the DB is unavailable or the auth
/// key is not configured.
pub async fn readiness(
    Extension(pool): Extension<sqlx::PgPool>,
    Extension(config): Extension<Arc<Config>>,
) -> Result<Json<Value>, (StatusCode, Json<ErrorResponse>)> {
    // Auth gate: service is unusable for internal callers without a key.
    // Unconditional — applies in all environments so a missing key is never
    // masked by a false-positive healthy readiness response.
    if config.internal_api_key.is_empty() {
        tracing::error!("health/ready: INTERNAL_API_KEY is not configured");
        return Err((
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ErrorResponse::new(
                "health/auth_not_configured",
                "INTERNAL_API_KEY is not configured",
                false,
            )),
        ));
    }

    sqlx::query("SELECT 1").execute(&pool).await.map_err(|e| {
        tracing::error!(error = %e, "health/ready: database unavailable");
        (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(ErrorResponse::new(
                "health/db_unavailable",
                "Database is unavailable",
                true,
            )),
        )
    })?;

    Ok(Json(json!({ "status": "ok", "database": "connected" })))
}

pub fn router() -> Router {
    Router::new()
        .route("/health/live", get(liveness))
        .route("/health/ready", get(readiness))
}
