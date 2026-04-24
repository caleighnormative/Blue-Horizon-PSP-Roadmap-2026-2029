use std::sync::Arc;

use anyhow::Result;
use axum::{middleware, Extension, Router};
use tokio::net::TcpListener;
use tower_http::{
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    sensitive_headers::SetSensitiveHeadersLayer,
    trace::TraceLayer,
};

use rust_api::{
    config::Config, db, middleware::request_id::enrich_span_with_request_id, observability, routes,
};

#[tokio::main]
async fn main() -> Result<()> {
    let config = Config::from_env()?;

    // Logging must be initialized before any tracing calls.
    observability::logging::init_logging(config.env == "production");

    // Hold the guard for the process lifetime so Sentry flushes on exit.
    let _sentry_guard = observability::sentry::init_sentry(&config.sentry_dsn, &config.env);

    tracing::info!(env = %config.env, port = config.port, "rust-api starting");

    let pool = db::create_pool(&config).await?;
    let config = Arc::new(config);

    let app = Router::new()
        .merge(routes::health::router())
        .merge(routes::demo::router())
        .merge(routes::chat::router())
        // ── Layers (tower applies bottom-up, so innermost listed last) ──────
        .layer(Extension(pool))
        .layer(Extension(config.clone()))
        .layer(SetSensitiveHeadersLayer::new(std::iter::once(
            axum::http::HeaderName::from_static("x-internal-api-key"),
        )))
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(middleware::from_fn(enrich_span_with_request_id))
        .layer(TraceLayer::new_for_http())
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid));

    let addr = format!("0.0.0.0:{}", config.port);
    let listener = TcpListener::bind(&addr).await?;
    tracing::info!("listening on {}", listener.local_addr()?);

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    tracing::info!("rust-api stopped");
    Ok(())
}

/// Wait for SIGTERM (Heroku) or Ctrl-C (local dev).
async fn shutdown_signal() {
    use tokio::signal;

    let ctrl_c = async {
        signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        signal::unix::signal(signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
