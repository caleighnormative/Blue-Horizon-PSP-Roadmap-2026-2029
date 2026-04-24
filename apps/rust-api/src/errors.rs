use axum::{
    http::StatusCode,
    response::{IntoResponse, Json, Response},
};
use serde::Serialize;
use thiserror::Error;

/// Wire-format for all error responses.
/// Shape mirrors the Python API: { code, message, request_id, retryable }
#[derive(Debug, Serialize)]
pub struct ErrorResponse {
    pub code: String,
    pub message: String,
    pub request_id: Option<String>,
    pub retryable: bool,
}

impl ErrorResponse {
    pub fn new(code: impl Into<String>, message: impl Into<String>, retryable: bool) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            request_id: None,
            retryable,
        }
    }
}

/// Typed application errors.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("Unauthorized")]
    Unauthorized,

    #[error("Internal auth not configured")]
    AuthNotConfigured,

    #[error("Database unavailable: {0}")]
    DatabaseUnavailable(#[source] sqlx::Error),

    #[error("Internal server error")]
    Internal(#[from] anyhow::Error),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, code, message, retryable) = match &self {
            AppError::Unauthorized => (
                StatusCode::UNAUTHORIZED,
                "auth/unauthorized",
                "Unauthorized",
                false,
            ),
            AppError::AuthNotConfigured => (
                StatusCode::SERVICE_UNAVAILABLE,
                "auth/not_configured",
                "Internal auth not configured",
                true,
            ),
            AppError::DatabaseUnavailable(_) => (
                StatusCode::SERVICE_UNAVAILABLE,
                "health/db_unavailable",
                "Database is unavailable",
                true,
            ),
            AppError::Internal(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "internal/server_error",
                "An unexpected error occurred",
                true,
            ),
        };

        let body = ErrorResponse::new(code, message, retryable);
        (status, Json(body)).into_response()
    }
}
