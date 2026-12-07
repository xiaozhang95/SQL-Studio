-- SQL Server 2019/2022/2025 local fixture. sqlcmd starts in master.
IF DB_ID(N'sql_studio_demo') IS NULL
  EXEC(N'CREATE DATABASE [sql_studio_demo];');
GO

USE [sql_studio_demo];
GO

SET QUOTED_IDENTIFIER ON;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.v_order_summary', N'V') IS NOT NULL
  RETURN;

BEGIN TRANSACTION;

CREATE TABLE dbo.customers (
  id int NOT NULL PRIMARY KEY,
  name nvarchar(80) NOT NULL,
  email varchar(160) NOT NULL UNIQUE,
  notes nvarchar(255) NULL
);

CREATE TABLE dbo.products (
  id int NOT NULL PRIMARY KEY,
  name nvarchar(100) NOT NULL,
  price decimal(12,2) NOT NULL CHECK (price >= 0),
  attributes nvarchar(400) NOT NULL CHECK (ISJSON(attributes) = 1)
);

CREATE TABLE dbo.orders (
  id int NOT NULL PRIMARY KEY,
  order_no varchar(32) NOT NULL UNIQUE,
  customer_id int NOT NULL REFERENCES dbo.customers (id),
  status varchar(16) NOT NULL,
  created_at datetime2(0) NOT NULL
);
CREATE INDEX idx_orders_customer_created ON dbo.orders (customer_id, created_at);

CREATE TABLE dbo.order_items (
  id int NOT NULL PRIMARY KEY,
  order_id int NOT NULL REFERENCES dbo.orders (id),
  product_id int NOT NULL REFERENCES dbo.products (id),
  quantity int NOT NULL CHECK (quantity > 0),
  unit_price decimal(12,2) NOT NULL,
  subtotal AS (quantity * unit_price) PERSISTED
);
CREATE INDEX idx_order_items_order ON dbo.order_items (order_id);

INSERT INTO dbo.customers (id, name, email, notes) VALUES
  (1, N'演示客户 张三', 'customer1@example.test', N'中文与分号;示例'),
  (2, N'O''Reilly', 'customer2@example.test', NULL),
  (3, N'演示客户 李四', 'customer3@example.test', N'');

INSERT INTO dbo.products (id, name, price, attributes) VALUES
  (1, N'键盘', 129.90, N'{"category":"数码","featured":true}'),
  (2, N'笔记本', 16.50, N'{"category":"办公","featured":false}'),
  (3, N'保温杯', 48.00, N'{"category":"家居","featured":false}');

INSERT INTO dbo.orders (id, order_no, customer_id, status, created_at) VALUES
  (1, 'DEMO-001', 1, 'paid', '2026-01-01T08:00:00'),
  (2, 'DEMO-002', 2, 'shipped', '2026-01-02T09:30:00'),
  (3, 'DEMO-003', 1, 'pending', '2026-01-03T11:00:00');

INSERT INTO dbo.order_items (id, order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 1, 1, 129.90), (2, 1, 2, 2, 16.50),
  (3, 2, 3, 2, 48.00), (4, 3, 2, 3, 16.50);

EXEC sys.sp_executesql N'
CREATE VIEW dbo.v_order_summary AS
SELECT o.order_no, c.name AS customer_name, o.status, o.created_at,
       COALESCE(SUM(i.subtotal), 0) AS total_amount
FROM dbo.orders AS o
JOIN dbo.customers AS c ON c.id = o.customer_id
LEFT JOIN dbo.order_items AS i ON i.order_id = o.id
GROUP BY o.order_no, c.name, o.status, o.created_at;';

COMMIT;
GO
