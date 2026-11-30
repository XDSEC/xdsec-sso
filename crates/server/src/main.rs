//! 服务端主程序

use std::process::exit;

use clap::Parser;
use cli::*;
use logger::*;
use tokio;
use tracing::*;

mod api;
mod cli;
mod logger;
mod middleware;
mod server;
mod state;
mod util;

pub use state::{SharedState, StateType};
pub use util::rate_limit::RateLimit;

/// 程序入口点
fn main() -> ! {
    let cli = Cli::parse();
    init_tracing(&cli.log_control).expect("cannot apply logging configurations");
    trace!("Command-line parse result: {:?}", cli);

    let config = match cli.config {
        None => sso_config::GlobalConfig::load(),
        Some(path) => sso_config::GlobalConfig::from_file(path),
    }
    .expect("failed to load config");
    trace!("Config parse result: {:?}", config);

    // 禁用默认密码以提高安全性
    #[cfg(not(debug_assertions))]
    if config.database.password == "P45SW0RD_1N_D3VEL0PMENT" {
        event!(Level::ERROR, "DO NOT USE DEFAULT PASSWORD IN RELEASE PROFILE!");
        panic!("Development password detected in release profile.");
    }

    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .expect("failed to create asynchronous runtime");

    match runtime.block_on(server::launch(&config)) {
        Ok(()) => exit(0),
        Err(e) => {
            error!("{}", e);
            let mut err = e.source();
            while let Some(e) = err {
                error!("{}", e);
                err = e.source();
            }
            exit(1);
        },
    }
}
