use anyhow::{Context, Result};
use std::env;

#[derive(Debug, Clone)]
pub struct Config {
    /// "development" | "production"
    pub env: String,
    /// Raw DATABASE_URL from environment
    pub database_url: String,
    /// True when ?pgbouncer=true appears in DATABASE_URL
    pub is_pgbouncer: bool,
    pub internal_api_key: String,
    /// Optional second key for zero-downtime rotation
    pub internal_api_key_next: String,
    /// Empty string means Sentry is disabled
    pub sentry_dsn: String,
    /// Defaults to 8001; Heroku overrides with $PORT
    pub port: u16,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        // Silent no-op when .env doesn't exist (production)
        dotenvy::dotenv().ok();

        let database_url = env::var("DATABASE_URL").context("DATABASE_URL must be set")?;

        let is_pgbouncer = database_url
            .split_once('?')
            .map(|(_, qs)| {
                qs.split('&').any(|kv| {
                    let mut parts = kv.splitn(2, '=');
                    parts.next() == Some("pgbouncer") && parts.next() == Some("true")
                })
            })
            .unwrap_or(false);

        Ok(Self {
            // ENV takes precedence; fall back to NODE_ENV (set by Heroku automatically);
            // then default to "development" for local dev.
            env: env::var("ENV")
                .or_else(|_| env::var("NODE_ENV"))
                .unwrap_or_else(|_| "development".into()),
            database_url,
            is_pgbouncer,
            internal_api_key: env::var("INTERNAL_API_KEY").unwrap_or_default(),
            internal_api_key_next: env::var("INTERNAL_API_KEY_NEXT").unwrap_or_default(),
            sentry_dsn: env::var("SENTRY_DSN").unwrap_or_default(),
            port: env::var("PORT")
                .ok()
                .and_then(|p| p.parse().ok())
                .unwrap_or(8001),
        })
    }
}
