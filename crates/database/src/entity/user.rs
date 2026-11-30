use sea_orm::{ActiveValue, entity::prelude::async_trait::async_trait, prelude::*};
use uuid::Uuid;

#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "user")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub uid: Uuid,
    #[sea_orm(column_type = "String(StringLen::N(31))")]
    pub username: String,
    #[sea_orm(column_type = "String(StringLen::N(127))")]
    pub email: String,
    #[sea_orm(column_type = "String(StringLen::N(31))")]
    pub nickname: String,
    pub password: String,
    #[sea_orm(column_type = "String(StringLen::N(31))")]
    pub totp_secret: Option<String>,
    #[sea_orm(default_value = false)]
    pub banned: bool,
    #[sea_orm(default_value = true)]
    pub admin: bool,
    #[sea_orm(has_many)]
    pub passkeys: HasMany<super::user_passkey::Entity>,
}

#[async_trait]
impl ActiveModelBehavior for ActiveModel {
    fn new() -> Self {
        Self {
            uid: ActiveValue::Set(Uuid::new_v4()),
            ..Default::default()
        }
    }
}
