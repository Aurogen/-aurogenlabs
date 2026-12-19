-- Orders created by hand in the admin (WhatsApp, phone, in-store sales)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS channel        TEXT;  -- 'manual' for admin-created orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT;  -- cash | zelle | card | square_link | other
ALTER TABLE orders ADD COLUMN IF NOT EXISTS notes          TEXT;
