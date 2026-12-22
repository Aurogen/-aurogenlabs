-- Show NAD+ 500mg and the TB-500 + BPC-157 blend again (one vial, 5mg + 5mg)
UPDATE products
   SET size             = '1 Vial',
       description      = 'TB-500 and BPC-157 blended in a single lyophilized vial (5mg each).',
       long_description = 'One vial containing a blend of TB-500 (5mg) and BPC-157 (5mg), supplied as a lyophilized powder. For laboratory research use only.',
       updated_at       = NOW()
 WHERE slug = 'tb-500-bpc-157-combo';

UPDATE products
   SET visible = true, in_stock = COALESCE(stock_count, 0) > 0, updated_at = NOW()
 WHERE slug IN ('tb-500-bpc-157-combo', 'nad-plus-500mg');

SELECT slug, name, concentration, size, price, stock_count, in_stock, visible
  FROM products WHERE slug IN ('tb-500-bpc-157-combo', 'nad-plus-500mg');
