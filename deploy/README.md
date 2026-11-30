# 测试部署

## 一次性部署

> [!IMPORTANT]
> 该部署方式**仅开放** Nginx 端口，所有流量均通过反向代理。

使用 `docker-compose` 直接部署：

```bash
docker compose up -d                                # 构建并启动
docker compose stop                                 # 停止
docker compose start                                # 启动
docker compose restart                              # 重启
docker compose down -v --rmi local --remove-orphans # 停止并删除
```

## 环境部署

除项目本体外，所需的其他环境均采用 Docker 容器方式部署。端口使用情况如下：

|端口|服务|
|-|-|
|127.0.0.1:7091|PostgreSQL|
|127.0.0.1:7092|Redis|
|0.0.0.0:7097 / [::]:7097|Nginx|

切换到本目录（`deploy`），编辑 `.env` 文件，修改必要字段后使用 `docker-compose` 部署。

```bash
docker -f docker-compose-dev.yml compose up -d
```

其他常用操作：

```bash
docker -f docker-compose-dev.yml compose stop    # 停止服务
docker -f docker-compose-dev.yml compose restart # 重启服务
```

使用完毕需要清理时，使用以下指令：

```bash
docker -f docker-compose-dev.yml compose down -v --rmi local --remove-orphans
```

该命令将会停止已启动的服务，并且删除**容器、数据卷（`-v`）、本地构建的镜像（`--rmi local`）**。

## 后端单独部署

创建文件 `~/.config/xdsec-sso/config.toml`，依照 `/deploy/config/config.example.toml` 编写配置文件。

在项目根目录使用 `cargo` 构建并运行：

```bash
cargo run -p xdsec-sso-server           # 运行 debug 配置
cargo run -p xdsec-sso-server --release # 运行 release 配置
cargo run -p xdsec-sso-server -- -v     # 可以通过 -- 来指定传递给服务端主程序的参数
```
