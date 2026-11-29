//! 数据库操作

use sea_orm::{Database, DatabaseConnection, DbErr};
use sso_config::database::Config;
use thiserror::Error;

mod entity;

#[derive(Error, Debug)]
pub enum DatabaseError {
    #[error("Database Error")]
    Database(#[from] DbErr),
}

pub async fn connect_database(cfg: &Config) -> Result<DatabaseConnection, DatabaseError> {
    let db = Database::connect(cfg.dsn()).await?;
    db.get_schema_registry(module_path!().split("::").next().unwrap())
        .sync(&db)
        .await?;
    Ok(db)
}
