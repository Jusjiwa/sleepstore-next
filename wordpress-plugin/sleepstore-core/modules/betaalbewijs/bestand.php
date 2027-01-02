<?php
/**
 * Het bestand van een betaalbewijs: nakijken, schoonmaken en bewaren buiten de webmap.
 *
 * Een foto slaan we opnieuw op als JPEG. Alles wat geen beeld is (locatie, toestel, verstopte code) valt daarmee weg.
 * Een pdf kunnen we niet schoonmaken zonder hem te openen, en dat doen we op de server nooit: we kijken alleen of er geen script,
 * bijlage of wachtwoord in zit, en laten hem daarna alleen door de browser van een medewerker tonen.
 *
 * De map: SLEEPSTORE_PROOF_DIR in wp-config.php, of anders private_html naast de webmap (zo staat het bij Cloudways).
 * Is geen van beide er, dan kan er niets worden geüpload. Nooit een map waar de webserver bij kan.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Proof_File {
    const MAX_BYTES = 4 * 1024 * 1024;
    const MAX_SIDE = 3000;          // een lange schermafbeelding moet leesbaar blijven
    const MAX_PIXELS = 40_000_000;

    /** De map, of null als er geen veilige is. Maakt hem zo nodig aan. */
    public static function dir(): ?string {
        $set = defined('SLEEPSTORE_PROOF_DIR') ? rtrim((string) SLEEPSTORE_PROOF_DIR, '/') : '';
        $private = dirname(ABSPATH) . '/private_html';
        if ($set === '' && !is_dir($private)) return null;
        $dir = $set !== '' ? $set : "$private/sleepstore-betaalbewijzen";
        if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return null;
        $real = realpath($dir);
        foreach ([ABSPATH, WP_CONTENT_DIR, $_SERVER['DOCUMENT_ROOT'] ?? ''] as $web) {
            $web = $web !== '' ? realpath($web) : false;
            if ($web && str_starts_with("$real/", rtrim($web, '/') . '/')) return null;
        }
        return $real && is_writable($real) ? $real : null;
    }

    /** Base64 uit een verzoek naar de bytes, of een fout die naar het scherm mag. */
    public static function decode($b64): string {
        if (!is_string($b64) || $b64 === '') throw new SSC_Error('ssc_proof_unreadable', self::UNREADABLE, 422);
        if (strlen($b64) > (int) (self::MAX_BYTES * 4 / 3) + 8) throw self::too_big();
        $raw = base64_decode($b64, true);
        if ($raw === false || $raw === '') throw new SSC_Error('ssc_proof_unreadable', self::UNREADABLE, 422);
        return $raw;
    }

    const UNREADABLE = 'Dit bestand kunnen we niet lezen. Stuur een schermafbeelding of pdf.';

    private static function too_big(): SSC_Error {
        return new SSC_Error('ssc_proof_size', 'Dit bestand is te groot. Stuur een schermafbeelding.', 413);
    }

    /** Kijkt naar de inhoud, nooit naar een naam of opgegeven soort. Geeft [mime, schone bytes]. */
    public static function clean(string $raw, int $max = self::MAX_BYTES): array {
        if (strlen($raw) > $max) throw self::too_big();
        if (str_contains(substr($raw, 0, 1024), '%PDF-')) return ['application/pdf', self::pdf($raw)];
        $unreadable = new SSC_Error('ssc_proof_unreadable', self::UNREADABLE, 422);
        if (substr($raw, 4, 4) === 'ftyp' && preg_match('/^(heic|heix|heim|heis|hevc|hevx|mif1|msf1)/', substr($raw, 8, 4))) $raw = self::heic($raw) ?? throw $unreadable;
        // Eerst alleen de maten lezen: een klein bestand kan uitpakken tot een beeld dat de server stillegt.
        $size = @getimagesizefromstring($raw);
        if (!$size || !in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
            throw new SSC_Error('ssc_proof_type', 'Dit soort bestand kunnen we niet gebruiken. Stuur een foto, schermafbeelding of pdf.', 415);
        }
        [$w, $h] = $size;
        if ($w < 1 || $h < 1) throw $unreadable;
        if ($w * $h > self::MAX_PIXELS || !self::fits($w * $h)) throw self::too_big();
        $img = @imagecreatefromstring($raw);
        if (!$img) throw $unreadable;
        $scale = min(1, self::MAX_SIDE / max($w, $h));
        $nw = max(1, (int) round($w * $scale));
        $nh = max(1, (int) round($h * $scale));
        $out = imagecreatetruecolor($nw, $nh); // wit onder een doorzichtige schermafbeelding, anders wordt die zwart
        imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
        imagecopyresampled($out, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
        $turn = $size[2] === IMAGETYPE_JPEG ? [3 => 180, 6 => 270, 8 => 90][self::orientation($raw)] ?? 0 : 0;
        if ($turn) $out = imagerotate($out, $turn, 0);
        ob_start();
        $ok = imagejpeg($out, null, 85);
        $jpg = (string) ob_get_clean();
        if (!$ok || !str_starts_with($jpg, "\xFF\xD8")) throw $unreadable;
        return ['image/jpeg', $jpg];
    }

    /** Past het uitgepakte beeld (plus de kopie op eindmaat) in het geheugen? */
    private static function fits(int $pixels): bool {
        wp_raise_memory_limit('image');
        $max = wp_convert_hr_to_bytes((string) ini_get('memory_limit'));
        if ($max <= 0) return true;
        $copy = min($pixels, self::MAX_SIDE ** 2) * 2; // en nog een keer bij het draaien
        return memory_get_usage(true) + ($pixels + $copy) * 5 + 16 * MB_IN_BYTES < $max;
    }

    private static function orientation(string $raw): int {
        if (!function_exists('exif_read_data')) return 1;
        $f = fopen('php://temp', 'r+');
        fwrite($f, $raw);
        rewind($f);
        $exif = @exif_read_data($f);
        fclose($f);
        return (int) ($exif['Orientation'] ?? 1);
    }

    /** Foto van een iPhone naar JPEG, als de server dat kan. */
    private static function heic(string $raw): ?string {
        if (!class_exists('Imagick') || !Imagick::queryFormats('HEIC')) return null;
        try {
            $im = new Imagick();
            $im->pingImageBlob($raw);
            $pixels = $im->getImageWidth() * $im->getImageHeight();
            if ($pixels > self::MAX_PIXELS) throw self::too_big();
            $im = new Imagick();
            $im->readImageBlob($raw);
            $im->autoOrient();
            $im->stripImage();
            $im->setImageFormat('jpeg');
            return $im->getImageBlob();
        } catch (ImagickException $e) {
            return null;
        }
    }

    private static function pdf(string $raw): string {
        // De inhoud van ingepakte stukken telt niet mee: daar staat na genoeg bytes vanzelf ergens /JS.
        $plain = '';
        $at = 0;
        while (($from = strpos($raw, 'stream', $at)) !== false && ($to = strpos($raw, 'endstream', $from)) !== false) {
            $plain .= substr($raw, $at, $from - $at);
            $at = $to + 9;
        }
        $plain .= substr($raw, $at);
        // Namen in een pdf mogen vermomd zijn als /J#61vaScript.
        $plain = (string) preg_replace_callback('/#([0-9a-f]{2})/i', fn($m) => chr((int) hexdec($m[1])), $plain);
        if (!str_contains(substr($raw, -2048), '%%EOF') || preg_match('~/(Encrypt|JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA)\b~', $plain)) {
            throw new SSC_Error('ssc_proof_unreadable', self::UNREADABLE, 422);
        }
        return $raw;
    }

    /** Bewaart onder een willekeurige naam zonder extensie, zodat niets het ooit als programma kan uitvoeren. */
    public static function store(string $data): string {
        $dir = self::dir();
        if (!$dir) throw new SSC_Error('ssc_off', 'Uploaden kan nu niet. Stuur je betaalbewijs via WhatsApp.', 503);
        $name = bin2hex(random_bytes(20));
        $tmp = "$dir/$name.tmp";
        if (@file_put_contents($tmp, $data) !== strlen($data) || !@chmod($tmp, 0600) || !@rename($tmp, "$dir/$name")) {
            @unlink($tmp);
            throw new SSC_Error('ssc_off', 'Uploaden kan nu niet. Stuur je betaalbewijs via WhatsApp.', 503);
        }
        return $name;
    }

    private static function path(string $name): ?string {
        $dir = self::dir();
        return $dir && preg_match('/^[0-9a-f]{40}$/D', $name) ? "$dir/$name" : null;
    }

    public static function read(string $name): ?string {
        $p = self::path($name);
        $data = $p && is_file($p) ? @file_get_contents($p) : false;
        return $data === false ? null : $data;
    }

    public static function delete(string $name): void {
        $p = self::path($name);
        if ($p && is_file($p)) @unlink($p);
    }
}
