mod common;

use std::sync::Arc;

use axum::{http::StatusCode, middleware, Extension, Router};
use axum_test::TestServer;
use serde_json::Value;
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};

use rust_api::{config::Config, db, middleware::request_id::enrich_span_with_request_id, routes};

async fn server() -> TestServer {
    TestServer::new(common::build_test_router().await)
}

/// Build a router where INTERNAL_API_KEY_NEXT is also set (rotation scenario).
async fn server_with_rotation_key() -> TestServer {
    let config = Arc::new(Config {
        env: "test".into(),
        database_url: std::env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgresql://normative:localdev1234@localhost:5432/normative-stack".into()
        }),
        is_pgbouncer: false,
        internal_api_key: "new-key".into(),
        internal_api_key_next: "old-key".into(),
        sentry_dsn: String::new(),
        port: 8001,
    });

    let pool = db::create_pool(&config).await.expect("test DB pool");

    let app = Router::new()
        .merge(routes::health::router())
        .merge(routes::demo::router())
        .layer(Extension(pool))
        .layer(Extension(config))
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(middleware::from_fn(enrich_span_with_request_id))
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid));

    TestServer::new(app)
}

#[tokio::test]
async fn protected_route_missing_key_returns_401() {
    let server = server().await;
    let res = server.get("/demo/ping").await;
    res.assert_status(StatusCode::UNAUTHORIZED);
    let body: Value = res.json();
    assert_eq!(body["code"], "auth/unauthorized");
}

#[tokio::test]
async fn protected_route_wrong_key_returns_401() {
    let server = server().await;
    let res = server
        .get("/demo/ping")
        .add_header("x-internal-api-key", "wrong-key")
        .await;
    res.assert_status(StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn protected_route_correct_key_returns_200() {
    let server = server().await;
    let res = server
        .get("/demo/ping")
        .add_header("x-internal-api-key", "test-key")
        .await;
    res.assert_status_ok();
    let body: Value = res.json();
    assert_eq!(body["ping"], "pong");
}

#[tokio::test]
async fn rotation_key_is_also_accepted() {
    let server = server_with_rotation_key().await;
    // Both new-key and old-key should be accepted during rotation window
    let res_new = server
        .get("/demo/ping")
        .add_header("x-internal-api-key", "new-key")
        .await;
    res_new.assert_status_ok();

    let res_old = server
        .get("/demo/ping")
        .add_header("x-internal-api-key", "old-key")
        .await;
    res_old.assert_status_ok();
}

#[tokio::test]
async fn health_endpoints_are_public() {
    let server = server().await;
    // No auth header — health routes must not require one
    let live = server.get("/health/live").await;
    live.assert_status_ok();

    let ready = server.get("/health/ready").await;
    ready.assert_status_ok();
}
