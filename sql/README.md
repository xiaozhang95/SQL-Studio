# 本地测试数据库

服务型数据库使用独立的 Docker Compose 文件和初始化脚本，端口绑定 `127.0.0.1`，各项目和版本使用独立的数据卷。SQLite 使用本地文件。在仓库根目录可指定配置文件启动所需数据库，例如 MySQL。

```powershell
docker compose -f sql/mysql/docker-compose.yml up -d
docker compose -f sql/mysql/docker-compose.yml ps -a
```

MySQL、MariaDB、PostgreSQL 和 Oracle 由各自镜像的初始化入口加载数据。SQL Server 在启动后等待实例可用，再用 `sqlcmd` 初始化。GreptimeDB 与 Redis 的 `*-init` 是一次性任务，初始化完成后显示 `Exited (0)`。Oracle 首次启动需要展开数据库文件，等待容器状态变为 `healthy`。

## 默认连接

在 SQL Studio 中新建对应类型的连接。主机都填 `127.0.0.1`。Redis 用户名和密码留空。达梦和 SQL Server 的测试密码见各自小节，其余服务的测试密码为 `00000000`。

| 引擎 | Compose 文件 | 默认镜像 | 宿主端口 | 用户名 | 数据库或服务名 |
| --- | --- | --- | ---: | --- | --- |
| MySQL | [mysql/docker-compose.yml](mysql/docker-compose.yml) | `mysql:8.4.10` | 13306 | `root` | `sql_studio_demo` |
| MariaDB | [mariadb/docker-compose.yml](mariadb/docker-compose.yml) | `mariadb:11.4` | 13307 | `root` | `sql_studio_demo` |
| PostgreSQL | [postgresql/docker-compose.yml](postgresql/docker-compose.yml) | `postgres:17-alpine` | 15432 | `postgres` | `sql_studio_demo` |
| Oracle Free | [oracle/docker-compose.yml](oracle/docker-compose.yml) | `gvenzl/oracle-free:23-slim` | 11521 | `SQL_STUDIO_DEMO` | 服务 `FREEPDB1`，Schema `SQL_STUDIO_DEMO` |
| 达梦 | [dameng/docker-compose.yml](dameng/docker-compose.yml) | `dm8_single:latest`（本地导入） | 15236 | `SYSDBA` | 由实例返回 |
| SQL Server 2025 | [sqlserver/docker-compose.yml](sqlserver/docker-compose.yml) | `mcr.microsoft.com/mssql/server:2025-latest` | 11433 | `sa` | `sql_studio_demo` |
| GreptimeDB | [greptimedb/docker-compose.yml](greptimedb/docker-compose.yml) | `greptime/greptimedb:v1.3.0` | MySQL 14002，PostgreSQL 14003 | `sqlstudio` | `sql_studio_demo` |
| Redis | [redis/docker-compose.yml](redis/docker-compose.yml) | `redis:7.4-alpine` | 16379 | 留空 | 逻辑库 0 和 1 |

MySQL 和 MariaDB 在工作台打开连接后选择 `sql_studio_demo`。PostgreSQL 可填写 `postgres` 作为维护库，打开后再选择测试库。Oracle 的 `SYSTEM` 测试账号也使用 `00000000`，工作台日常使用上表中的 Schema 账号。

### SQL Server

使用 Docker Compose 2.30 或更新版本。阅读并接受 Microsoft 的 SQL Server 容器许可后，将 `SQLSTUDIO_MSSQL_ACCEPT_EULA` 设为 `Y`。默认启动 Developer 版，测试账号为 `sa`，测试密码为 `SqlStudioDemo!2026`，也可通过 `SQLSTUDIO_MSSQL_PASSWORD` 设置符合 SQL Server 密码规则的值。密码在空数据卷首次初始化时生效。 [Microsoft SQL Server 容器说明](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker) [Docker Compose 生命周期钩子](https://docs.docker.com/compose/how-tos/lifecycle/)

```powershell
$env:SQLSTUDIO_MSSQL_ACCEPT_EULA = 'Y'
docker compose -f sql/sqlserver/docker-compose.yml up -d --wait sqlserver
```

容器健康检查会读取样例视图。SQL Studio 的维护库可填 `master` 或 `sql_studio_demo`。如连接回环测试端口时遇到容器自签名证书，可在该测试连接的 SSL 页关闭证书验证。

### 达梦

从[达梦下载中心](https://eco.dameng.com/download/)取得对应版本的官方单机容器归档并用 `docker load -i` 导入。将 `SQLSTUDIO_DM_IMAGE` 设为导入的镜像标签，再运行 `docker compose -f sql/dameng/docker-compose.yml up -d dameng`。连接端口为 `15236`，默认账户 `SYSDBA`，默认测试密码为 `SqlStudioDm2026Demo`，可用 `SQLSTUDIO_DM_PASSWORD` 覆盖。不同版本作为 `dameng-compat` 服务启动，使用 `SQLSTUDIO_DM_COMPAT_IMAGE` 和独立端口 `25236`。镜像应使用标准 `/opt/dmdbms/data` 容器数据目录。导入、授权和实例启动条件由相应版本决定。

[样例 SQL](dameng/init.sql) 可从工作台在一次性测试 Schema 中执行，覆盖中文、金额、CLOB、索引、外键和视图。

### SQLite

在仓库根目录用 Node.js 24 生成样例库，启动测试时将命令输出的绝对路径填到 SQLite 连接的「数据库文件」。脚本要求目标文件不存在，也可通过末尾的参数指定其他路径。 [Node.js SQLite 接口](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html)

```powershell
node sql/sqlite/create-demo.mjs
```

默认生成 `sql/sqlite/sql_studio_demo.sqlite`，该文件是本地测试产物。样例包含四张订单相关表及一个汇总视图，金额以整数分保存。

## 兼容版本

这些服务与默认版本使用独立端口及数据卷。连接账号和测试密码沿用同引擎的默认版本。

| 版本 | 镜像 | 服务 | 宿主端口 | 数据库或服务名 |
| --- | --- | --- | ---: | --- |
| MySQL 8.0 | `mysql:8.0` | `mysql-80` | 23306 | `sql_studio_demo` |
| MySQL 5.7 | `mysql:5.7` | `mysql-57` | 33306 | `sql_studio_demo` |
| MariaDB 10.11 | `mariadb:10.11` | `mariadb-1011` | 23307 | `sql_studio_demo` |
| PostgreSQL 16 | `postgres:16-alpine` | `postgresql-16` | 25432 | `sql_studio_demo` |
| PostgreSQL 13 | `postgres:13-alpine` | `postgresql-13` | 35432 | `sql_studio_demo` |
| PostgreSQL 15 | `postgres:15-alpine` | `postgresql-15` | 45432 | `sql_studio_demo` |
| PostgreSQL 18 | `postgres:18-alpine` | `postgresql-18` | 55432 | `sql_studio_demo` |
| 达梦兼容版 | `dm8_single:compat`（本地导入） | `dameng-compat` | 25236 | 由实例返回 |
| SQL Server 2022 | `mcr.microsoft.com/mssql/server:2022-latest` | `sqlserver-2022` | 21433 | `sql_studio_demo` |
| SQL Server 2019 | `mcr.microsoft.com/mssql/server:2019-latest` | `sqlserver-2019` | 31433 | `sql_studio_demo` |
| Redis 6.2 | `redis:6.2` | `redis-62` | 26379 | 逻辑库 0 和 1 |
| Redis 5 | `redis:5.0.14` | `redis-5` | 36379 | 逻辑库 0 和 1 |
| Oracle XE 21c | `gvenzl/oracle-xe:21-slim` | `oracle-xe` | 21521 | 服务 `XEPDB1`，Schema `SQL_STUDIO_DEMO` |

在对应的 Compose 文件中指定服务名，就能按需启动兼容版本。Redis 6.2 和 5 可分别选择 `redis-62-init` 和 `redis-5-init` 启动服务并加载数据。

```powershell
docker compose -f sql/mysql/docker-compose.yml up -d mysql-57
docker compose -f sql/postgresql/docker-compose.yml up -d postgresql-13
docker compose -f sql/sqlserver/docker-compose.yml up -d --wait sqlserver-2022
docker compose -f sql/redis/docker-compose.yml up -d redis-62-init
docker compose -f sql/oracle/docker-compose.yml up -d oracle-xe
```

指定同一文件的 `--profile compat up -d` 可同时启动该数据库的默认版本和兼容版本。端口可通过文件中的 `SQLSTUDIO_*_PORT` 环境变量调整。

测试结束后需要一并删除测试容器和数据卷时，使用相同 Compose 文件和 `down -v`。清理 Oracle XE 等兼容服务时带上 `--profile compat`，即使启动时通过服务名隐式启用了该 profile。

## 初始化脚本与数据

| 目录 | 初始化入口 | 样例 |
| --- | --- | --- |
| MySQL | [mysql/init.sql](mysql/init.sql) | 订单、客户、商品与订单明细 |
| MariaDB | [mariadb/init.sql](mariadb/init.sql) | 同结构的订单数据 |
| PostgreSQL | [postgresql/init.sql](postgresql/init.sql) | 同结构的订单数据，含 JSONB |
| Oracle | [oracle/init.sql](oracle/init.sql) | 在预置 PDB 创建测试 Schema，含 JSON CLOB 和 RAW |
| SQL Server | [sqlserver/init.sql](sqlserver/init.sql) | Unicode、JSON、精确金额、计算列、外键和汇总视图 |
| SQLite | [sqlite/init.sql](sqlite/init.sql) | STRICT 表、JSON、BLOB、整数分、生成列、外键和汇总视图 |
| GreptimeDB | [greptimedb/init.sql](greptimedb/init.sql) | 8 条设备指标、4 条事件和汇总视图 |
| Redis | [redis/init.lua](redis/init.lua) | 字符串、TTL、哈希、列表、集合、有序集合与流 |

MySQL、MariaDB、PostgreSQL 和 Oracle 的脚本各包含 1,000 个客户、100 件商品、5,000 张订单、15,000 条明细和一张订单视图，并输出行数及金额校验结果。SQL Server 和 SQLite 使用结构相近的小型样例。

MySQL 和 MariaDB 脚本用相应命令行客户端在同一会话执行。PostgreSQL 脚本由 `psql` 执行，包含创建数据库和切库命令。Oracle 脚本由 SQL*Plus 管理员会话从容器根数据库运行，目标为 Oracle Free 或 XE 的预置应用 PDB。GreptimeDB 使用 MySQL 客户端。Redis 使用 `redis-cli -n 0 --eval sql/redis/init.lua`，可用 `-n 1` 初始化逻辑库 1。

基础镜像的初始化脚本在数据卷为空时执行。SQL Server 脚本在建表前启用 `QUOTED_IDENTIFIER`，以创建持久化计算列。启动钩子在样例视图已存在时保留原数据。使用同一文件运行 `--profile '*' stop` 可停止该数据库的各个版本，重启后继续使用已有数据。先前的合并项目若仍在运行，可在 Docker Desktop 停止 `sql-studio-test` 项目后使用原映射端口。

镜像与初始化行为参考 [MySQL](https://hub.docker.com/_/mysql)、[MariaDB](https://hub.docker.com/_/mariadb)、[PostgreSQL](https://hub.docker.com/_/postgres)、[Oracle Free](https://github.com/gvenzl/oci-oracle-free)、[Oracle XE](https://github.com/gvenzl/oci-oracle-xe)、[GreptimeDB](https://docs.greptime.com/getting-started/installation/greptimedb-standalone/) 和 [Redis](https://hub.docker.com/_/redis)。
