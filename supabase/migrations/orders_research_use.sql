-- Orders: research-use details required by the card processor (company, research field,
-- time the buyer confirmed research-only use). Safe to run more than once.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS company        TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS research_field TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ruo_ack_at     TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';

SELECT column_name FROM information_schema.columns
WHERE table_name = 'orders' AND column_name IN ('company', 'research_field', 'ruo_ack_at');
