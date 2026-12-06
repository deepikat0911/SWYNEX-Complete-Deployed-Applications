CREATE TABLE IF NOT EXISTS menu_items (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  token BIGINT GENERATED ALWAYS AS IDENTITY (START WITH 1001),
  student_name VARCHAR(120) NOT NULL,
  total NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Placed'
    CHECK (status IN ('Placed','Preparing','Ready','Collected','Cancelled')),
  payment_method VARCHAR(20) NOT NULL DEFAULT 'Counter'
    CHECK (payment_method IN ('UPI','Counter')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'due'
    CHECK (payment_status IN ('due','paid','failed')),
  pickup_slot TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id BIGINT REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name VARCHAR(120) NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_token ON orders(token);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

INSERT INTO menu_items (id, name, category, price) VALUES
  (1,'Masala Dosa','Breakfast',50),
  (2,'Idli Sambar','Breakfast',35),
  (3,'Upma','Breakfast',30),
  (4,'Veg Thali','Meals',90),
  (5,'Veg Biryani','Meals',80),
  (6,'Chole Bhature','Meals',60),
  (7,'Fried Rice','Meals',70),
  (8,'Samosa','Snacks',15),
  (9,'Vada Pav','Snacks',20),
  (10,'Paneer Roll','Snacks',55),
  (11,'Veg Sandwich','Snacks',40),
  (12,'Masala Chai','Drinks',12),
  (13,'Filter Coffee','Drinks',20),
  (14,'Cold Coffee','Drinks',40),
  (15,'Lime Soda','Drinks',25)
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('menu_items','id'), GREATEST((SELECT COALESCE(MAX(id),1) FROM menu_items),1));
