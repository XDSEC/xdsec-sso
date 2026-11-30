use axum::{Router, routing::get};

use crate::StateType;

pub fn router() -> (Router<StateType>, Router<StateType>) {
    let query_router = Router::new().route("/ping", get(get_ping));
    let blocking_router = Router::new().route("/fake-blocking-ping", get(get_ping));
    (query_router, blocking_router)
}

async fn get_ping() -> &'static str { "pong" }
