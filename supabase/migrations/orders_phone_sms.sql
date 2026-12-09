-- Orders: customer phone (required at checkout, used by UPS) and SMS marketing consent.
-- Safe to run more than once.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS phone         TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS sms_opt_in    BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS sms_opt_in_at TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';

-- Check
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'orders' AND column_name IN ('phone', 'sms_opt_in', 'sms_opt_in_at');
