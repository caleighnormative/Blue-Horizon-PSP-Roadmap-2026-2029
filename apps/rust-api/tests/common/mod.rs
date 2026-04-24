use std::sync::Arc;

use axum::{middleware, Extension, Router};
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};

use rust_api::{config::Config, db, middleware::request_id::enrich_span_with_request_id, routes};

/// Build the full application router backed by a real PgPool.
/// Requires DATABASE_URL in the environment (set by CI; falls back to local default).
pub async fn build_test_router() -> Router {
    let config = Arc::new(Config {
        env: "test".into(),
        database_url: std::env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgresql://normative:localdev1234@localhost:5432/normative-stack".into()
        }),
        is_pgbouncer: false,
        internal_api_key: std::env::var("INTERNAL_API_KEY").unwrap_or_else(|_| "test-key".into()),
        internal_api_key_next: String::new(),
        sentry_dsn: String::new(),
        port: 8001,
    });

    let pool = db::create_pool(&config)
        .await
        .expect("test DB pool — is DATABASE_URL set to a running Postgres?");

    build_router_with(config, pool)
}

/// Build the router with a pool that will fail on first query.
/// Uses localhost:1 (connection refused immediately) and a short acquire timeout
/// to ensure deterministic failure without DNS-resolution delays.
#[allow(dead_code)]
pub fn build_router_with_bad_db() -> Router {
    let config = Arc::new(Config {
        env: "test".into(),
        // Port 1 is always connection-refused on Linux/macOS — no DNS, no TCP timeout
        database_url: "postgresql://normative:localdev1234@localhost:1/normative-stack".into(),
        is_pgbouncer: false,
        internal_api_key: "test-key".into(),
        internal_api_key_next: String::new(),
        sentry_dsn: String::new(),
        port: 8001,
    });

    // connect_lazy defers the actual connection until the first query.
    // acquire_timeout(200ms) ensures the handler fails fast.
    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(1)
        .acquire_timeout(std::time::Duration::from_millis(200))
        .connect_lazy(&config.database_url)
        .expect("connect_lazy should not fail synchronously");

    build_router_with(config, pool)
}

/// Build the router with no internal_api_key set (any env), to test the
/// unconditional readiness auth-check gate.
#[allow(dead_code)]
pub async fn build_router_no_key() -> Router {
    let config = Arc::new(Config {
        env: "test".into(),
        database_url: std::env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgresql://normative:localdev1234@localhost:5432/normative-stack".into()
        }),
        is_pgbouncer: false,
        internal_api_key: String::new(), // deliberately empty
        internal_api_key_next: String::new(),
        sentry_dsn: String::new(),
        port: 8001,
    });

    let pool = db::create_pool(&config).await.expect("test DB pool");

    build_router_with(config, pool)
}

fn build_router_with(config: Arc<Config>, pool: sqlx::PgPool) -> Router {
    Router::new()
        .merge(routes::health::router())
        .merge(routes::demo::router())
        .layer(Extension(pool))
        .layer(Extension(config))
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(middleware::from_fn(enrich_span_with_request_id))
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid))
}
