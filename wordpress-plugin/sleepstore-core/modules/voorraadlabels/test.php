<?php
$p = T::product('48', ['manage_stock' => true, 'stock_quantity' => 2, 'low_stock_amount' => 3]);
$view = fn() => array_column(T::site('GET', '/stock')->get_data()['products'], null, 'id')[$p->get_id()];
T::same('standaard geen label', [true, false], [$view()['inStock'], $view()['low']]);
$p->update_meta_data('_ssc_low_label', 'yes'); $p->save();
T::same('aan en echt weinig', true, $view()['low']);
wc_update_product_stock($p, 10);
T::same('genoeg voorraad: nooit een label', false, $view()['low']);
wc_update_product_stock($p, 0);
T::same('op', [false, false], [$view()['inStock'], $view()['low']]);
T::ok('geen aantallen naar buiten', !isset($view()['qty']));
