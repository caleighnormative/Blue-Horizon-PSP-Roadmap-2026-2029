mod common;

use axum::http::StatusCode;
use axum_test::TestServer;
use serde_json::Value;

async fn server() -> TestServer {
    TestServer::new(common::build_test_router().await)
}

#[tokio::test]
async fn liveness_returns_200() {
    let server = server().await;
    let res = server.get("/health/live").await;
    res.assert_status_ok();
    let body: Value = res.json();
    assert_eq!(body["status"], "ok");
}

#[tokio::test]
async fn readiness_with_db_returns_200() {
    let server = server().await;
    let res = server.get("/health/ready").await;
    res.assert_status_ok();
    let body: Value = res.json();
    assert_eq!(body["status"], "ok");
    assert_eq!(body["database"], "connected");
}

#[tokio::test]
async fn readiness_db_down_returns_503() {
    let server = TestServer::new(common::build_router_with_bad_db());
    let res = server.get("/health/ready").await;
    res.assert_status(StatusCode::SERVICE_UNAVAILABLE);
    let body: Value = res.json();
    assert_eq!(body["code"], "health/db_unavailable");
    assert_eq!(body["retryable"], true);
    // Raw error detail must not leak to the client
    assert!(body.get("detail").is_none());
}

#[tokio::test]
async fn readiness_no_auth_returns_503() {
    let server = TestServer::new(common::build_router_no_key().await);
    let res = server.get("/health/ready").await;
    res.assert_status(StatusCode::SERVICE_UNAVAILABLE);
    let body: Value = res.json();
    assert_eq!(body["code"], "health/auth_not_configured");
    assert_eq!(body["retryable"], false);
}

#[tokio::test]
async fn response_has_x_request_id_header() {
    let server = server().await;
    let res = server.get("/health/live").await;
    res.assert_status_ok();
    // tower-http's PropagateRequestIdLayer adds the header to every response
    assert!(
        res.headers().contains_key("x-request-id"),
        "x-request-id header missing from response"
    );
}
