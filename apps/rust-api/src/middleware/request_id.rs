use axum::{extract::Request, middleware::Next, response::Response};
use tower_http::request_id::RequestId;
use tracing::Span;

/// Axum middleware function that reads the `RequestId` extension set by
/// tower-http's `SetRequestIdLayer` and records it on the current tracing span.
///
/// This is the Rust equivalent of structlog's `bind_contextvars(request_id=...)`.
/// All log lines emitted within a request will carry the `request_id` field.
///
/// Register after `SetRequestIdLayer` in the layer stack.
pub async fn enrich_span_with_request_id(request: Request, next: Next) -> Response {
    if let Some(request_id) = request.extensions().get::<RequestId>() {
        let id = request_id
            .header_value()
            .to_str()
            .unwrap_or("unknown")
            .to_owned();
        Span::current().record("request_id", id.as_str());
    }
    next.run(request).await
}
