//! 数据库操作

use sea_orm::{Database, DatabaseConnection, DbErr};
use sso_config::database::Config;
use thiserror::Error;
use tracing::{Level, event};

mod entity;

#[derive(Error, Debug)]
pub enum DatabaseError {
    #[error("Database Error")]
    Database(#[from] DbErr),
}

pub async fn connect_database(cfg: &Config) -> Result<DatabaseConnection, DatabaseError> {
    let dsn = cfg.dsn();
    event!(Level::INFO, dsn = dsn, "connecting to database");
    let db = Database::connect(dsn).await?;
    db.get_schema_registry(module_path!().split("::").next().unwrap())
        .sync(&db)
        .await?;
    Ok(db)
}
