/// Initialize Sentry. Returns a `ClientInitGuard` that must be held for the
/// lifetime of the process — dropping it flushes the event queue.
///
/// Returns None when `dsn` is empty (no-op). Mirrors Python's early return
/// when `settings.sentry_dsn` is falsy.
pub fn init_sentry(dsn: &str, env: &str) -> Option<sentry::ClientInitGuard> {
    if dsn.is_empty() {
        return None;
    }

    let traces_sample_rate = if env == "production" { 0.2 } else { 1.0 };

    let guard = sentry::init((
        dsn,
        sentry::ClientOptions {
            release: sentry::release_name!(),
            environment: Some(env.to_string().into()),
            traces_sample_rate,
            send_default_pii: true,
            ..Default::default()
        },
    ));

    Some(guard)
}
