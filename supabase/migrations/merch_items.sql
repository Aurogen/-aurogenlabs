-- Merch shown in the "coming soon" section, editable from Supabase (Table Editor > merch_items).
-- visible = false hides an item; sort_order sets the order (the home page shows the first 4).
-- Safe to run more than once: existing rows are kept as they are.

CREATE TABLE IF NOT EXISTS merch_items (
  slug       TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  detail     TEXT,
  detail_es  TEXT,
  image      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  visible    BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE merch_items ENABLE ROW LEVEL SECURITY;

INSERT INTO merch_items (slug, name, detail, detail_es, image, sort_order) VALUES
  ('logo-tee', 'Aurogen Logo Tee', 'White · Cotton', 'Blanca · Algodón', '/merch/logo-tee-v2.webp', 10),
  ('polo', 'Aurogen Polo', 'White with navy collar · Piqué cotton', 'Blanca con cuello azul marino · Algodón piqué', '/merch/polo-v2.webp', 20),
  ('half-zip-hoodie', 'Half-Zip Hoodie', 'White · Oversized fit', 'Blanco · Corte oversized', '/merch/half-zip-hoodie-v2.webp', 30),
  ('vial-case', 'Vial Travel Case', 'Black · Holds 9 vials', 'Negro · Para 9 viales', '/merch/vial-case-v2.webp', 40),
  ('raglan-crop-tee', 'Move Your Way Crop Tee', 'Off-white · Raglan, boxy fit', 'Blanco hueso · Raglán, corte amplio', '/merch/raglan-crop-tee-v2.webp', 50),
  ('fitted-crop-tee', 'Own Your Power Crop Tee', 'Sand · Fitted', 'Arena · Ajustada', '/merch/fitted-crop-tee-v2.webp', 60),
  ('cap-brown', 'Own Your Progress Cap', 'Brown · Embroidered', 'Café · Bordada', '/merch/cap-brown-v2.webp', 70),
  ('cap-navy', 'Move Beyond Cap', 'Navy · Embroidered', 'Azul marino · Bordada', '/merch/cap-navy-v2.webp', 80),
  ('cap-corduroy', 'Corduroy Cap', 'Navy corduroy, grey brim · Embroidered', 'Pana azul marino, visera gris · Bordada', '/merch/cap-corduroy.webp', 90),
  ('cap-performance-grey', 'Performance Cap', 'Charcoal · Perforated panels', 'Gris carbón · Paneles perforados', '/merch/cap-performance-grey.webp', 100),
  ('cap-built-for-progress', 'Built for Progress Cap', 'Cream, black brim · Perforated', 'Crema, visera negra · Perforada', '/merch/cap-built-for-progress.webp', 110),
  ('cap-trucker-navy', 'Trucker Cap', 'Navy · Mesh back, rubber patches', 'Azul marino · Malla trasera, parches de goma', '/merch/cap-trucker-navy.webp', 120),
  ('cap-padel-club', 'Padel Club Cap', 'Navy five-panel · Perforated, rubber patches', 'Azul marino, cinco paneles · Perforada, parches de goma', '/merch/cap-padel-club.webp', 130)
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';

SELECT slug, name, sort_order, visible FROM merch_items ORDER BY sort_order;
