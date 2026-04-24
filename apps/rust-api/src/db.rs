use anyhow::Result;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use std::str::FromStr;
use std::time::Duration;

use crate::config::Config;

/// Initialize the sqlx PgPool.
///
/// Mirrors Python database.py:
///   pool_size=5 + max_overflow=10 → max_connections=15
///   statement cache disabled when pgbouncer=true
pub async fn create_pool(config: &Config) -> Result<sqlx::PgPool> {
    let url = strip_pgbouncer_param(&config.database_url);

    let opts = PgPoolOptions::new()
        .max_connections(15)
        .min_connections(1)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(600));

    // PgBouncer in transaction mode is incompatible with named prepared statements.
    if config.is_pgbouncer {
        let connect_opts = PgConnectOptions::from_str(&url)?.statement_cache_capacity(0);
        let pool = opts.connect_with(connect_opts).await?;
        return Ok(pool);
    }

    let pool = opts.connect(&url).await?;
    Ok(pool)
}

/// Remove `pgbouncer=true` from the query string of a Postgres URL.
/// sqlx rejects unknown connection parameters, so this must be stripped first.
pub fn strip_pgbouncer_param(url: &str) -> String {
    match url.split_once('?') {
        None => url.to_string(),
        Some((base, qs)) => {
            let filtered: Vec<&str> = qs
                .split('&')
                .filter(|kv| !kv.starts_with("pgbouncer="))
                .collect();
            if filtered.is_empty() {
                base.to_string()
            } else {
                format!("{}?{}", base, filtered.join("&"))
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::strip_pgbouncer_param;

    #[test]
    fn strips_pgbouncer_param_only() {
        let url = "postgresql://user:pass@host/db?pgbouncer=true";
        assert_eq!(strip_pgbouncer_param(url), "postgresql://user:pass@host/db");
    }

    #[test]
    fn preserves_other_params() {
        let url = "postgresql://user:pass@host/db?sslmode=require&pgbouncer=true";
        assert_eq!(
            strip_pgbouncer_param(url),
            "postgresql://user:pass@host/db?sslmode=require"
        );
    }

    #[test]
    fn preserves_other_params_before_pgbouncer() {
        let url = "postgresql://user:pass@host/db?pgbouncer=true&sslmode=require";
        assert_eq!(
            strip_pgbouncer_param(url),
            "postgresql://user:pass@host/db?sslmode=require"
        );
    }

    #[test]
    fn no_op_without_pgbouncer() {
        let url = "postgresql://user:pass@host/db?sslmode=require";
        assert_eq!(strip_pgbouncer_param(url), url);
    }

    #[test]
    fn no_op_without_query_string() {
        let url = "postgresql://user:pass@host/db";
        assert_eq!(strip_pgbouncer_param(url), url);
    }
}
