-- Egg Mayo and Garlic Mushroom get their own photos (MoMo's, 2026-12-22).
-- Only rows still on the shared photo change, so a staff edit is kept.
update public.menu_items set photo_url = '/menu/egg-mayo.jpg'
  where code = 'egg-mayo' and photo_url = '/menu/egg-mayo-garlic-mushroom.jpg';
update public.menu_items set photo_url = '/menu/garlic-mushroom.jpg'
  where code = 'garlic-mushroom' and photo_url = '/menu/egg-mayo-garlic-mushroom.jpg';
