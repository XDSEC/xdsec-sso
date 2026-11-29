use axum::{Router, routing::get};

use crate::StateType;

pub fn router() -> (Router<StateType>, Router<StateType>) {
    let query_router = Router::new().route("/status", get(get_status));
    let blocking_router = Router::new().route("/fake-blocking-status", get(get_status));
    (query_router, blocking_router)
}

async fn get_status() -> &'static str { "alive" }
