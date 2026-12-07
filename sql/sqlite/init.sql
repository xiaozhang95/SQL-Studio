-- SQLite 3.38+ sample data. Prices are stored as exact integer cents.
PRAGMA foreign_keys = ON;
BEGIN;

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  notes TEXT
) STRICT;

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  attributes TEXT NOT NULL CHECK (json_valid(attributes)),
  barcode BLOB
) STRICT;

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  order_no TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at);

CREATE TABLE order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders (id),
  product_id INTEGER NOT NULL REFERENCES products (id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL,
  subtotal_cents INTEGER GENERATED ALWAYS AS (quantity * unit_price_cents) STORED
) STRICT;
CREATE INDEX idx_order_items_order ON order_items (order_id);

INSERT INTO customers (id, name, email, notes) VALUES
  (1, '演示客户 张三', 'customer1@example.test', '中文与分号;示例'),
  (2, 'O''Reilly', 'customer2@example.test', NULL),
  (3, '演示客户 李四', 'customer3@example.test', '');

INSERT INTO products (id, name, price_cents, attributes, barcode) VALUES
  (1, '键盘', 12990, '{"category":"数码","featured":true}', X'00FF'),
  (2, '笔记本', 1650, '{"category":"办公","featured":false}', NULL),
  (3, '保温杯', 4800, '{"category":"家居","featured":false}', X'1020');

INSERT INTO orders (id, order_no, customer_id, status, created_at) VALUES
  (1, 'DEMO-001', 1, 'paid', '2026-01-01 08:00:00'),
  (2, 'DEMO-002', 2, 'shipped', '2026-01-02 09:30:00'),
  (3, 'DEMO-003', 1, 'pending', '2026-01-03 11:00:00');

INSERT INTO order_items (id, order_id, product_id, quantity, unit_price_cents) VALUES
  (1, 1, 1, 1, 12990), (2, 1, 2, 2, 1650),
  (3, 2, 3, 2, 4800), (4, 3, 2, 3, 1650);

CREATE VIEW v_order_summary AS
SELECT o.order_no, c.name AS customer_name, o.status, o.created_at,
       COALESCE(SUM(i.subtotal_cents), 0) AS total_cents
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
LEFT JOIN order_items AS i ON i.order_id = o.id
GROUP BY o.order_no, c.name, o.status, o.created_at;

COMMIT;
