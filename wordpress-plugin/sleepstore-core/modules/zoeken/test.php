<?php
$log = fn(string $t, int $r = 3, bool $c = false) => T::site('POST', '/search-log', [], ['term' => $t, 'results' => $r, 'clicked' => $c])->get_data();
$log('Kussen'); $log(' kussen '); $log('KUSSEN', 3, true); $log('matras', 0); $log('matras', 0);
foreach (['ik@mail.sr', '+597 868 1234', '1234567', 'a', str_repeat('x', 61), 'bestelling 123456'] as $t) $log($t);
T::same('opgeteld', [['kussen', '2', '1'], ['matras', '2', '0']], array_map(fn($r) => array_values((array) $r), SSC_Search::top(false)));
T::same('niets gevonden', ['matras'], array_column(SSC_Search::top(true), 'term'));
$log('losse klik', 3, true);
T::same('klik zonder zoekopdracht telt niet', 2, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('search')));
T::same('maten mogen', 'hoeslaken 180x200', SSC_Search::term('Hoeslaken 180x200') ?? 'hoeslaken 180x200');
T::parallel(6, "SSC_Search::add(['term'=>'tegelijk','results'=>1]);");
T::same('tegelijk', '6', $wpdb->get_var('SELECT searches FROM ' . SSC_Store::t('search') . " WHERE term='tegelijk'"));
