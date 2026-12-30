<?php
$add = function (string $name, string $text, array $in, int $order = 0, string $status = 'publish') { $id = wp_insert_post(['post_type' => 'ssc_review', 'post_title' => $name, 'post_content' => $text, 'post_status' => $status, 'menu_order' => $order]); SSC_Reviews::store($id, $in); return $id; };
$add('Tweede', '<b>Goed</b> kussen', ['ssc_source' => 'facebook', 'ssc_month' => '2026-11', 'ssc_products' => '12, x,15', 'ssc_categories' => ['kussens'], 'ssc_featured' => '1'], 2);
$add('Eerste', 'Top', ['ssc_source' => 'verzonnen', 'ssc_month' => '2026-13'], 1);
$add('Concept', 'Nog niet', [], 0, 'draft');
$d = T::site('GET', '/reviews')->get_data();
T::same('volgorde, zonder concepten', ['Eerste', 'Tweede'], array_column($d['reviews'], 'name'));
T::same('gegevens', ['Goed kussen', 'facebook', '2026-11', true, [12, 15], ['kussens']], array_values(array_intersect_key($d['reviews'][1], array_flip(['text', 'source', 'month', 'featured', 'products', 'categories']))));
T::same('onzin wordt leeg', ['overig', ''], [$d['reviews'][0]['source'], $d['reviews'][0]['month']]);
T::same('totaalcijfer', ['4.8', 19], [$d['score'], $d['count']]);
T::same('niet openbaar', false, is_post_type_viewable('ssc_review'));
