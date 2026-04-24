use axum::{response::Json, routing::get, Router};
use serde_json::{json, Value};

use crate::middleware::auth::InternalApiKey;

/// GET /demo/ping — protected example route.
///
/// Demonstrates the auth pattern: add `_auth: InternalApiKey` to protect any handler.
/// The extractor validates the header before the handler body runs.
/// Remove or replace this with real business logic.
pub async fn ping(_auth: InternalApiKey) -> Json<Value> {
    Json(json!({ "ping": "pong" }))
}

pub fn router() -> Router {
    Router::new().route("/demo/ping", get(ping))
}
