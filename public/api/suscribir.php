<?php
/**
 * Alta de suscriptores al newsletter de Comunidad FAN Marcos Juárez.
 *
 * Recibe un correo por POST y lo da de alta como contacto en una audiencia
 * de Resend. No guarda la lista acá: la lista vive en Resend, que es quien
 * después manda los envíos (ver NEWSLETTER.md).
 *
 * La API key NO está en el repositorio, que es público. Se lee de un archivo
 * aparte que se sube por FTP una sola vez. Ver buscar_credenciales() abajo.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'metodo']);
    exit;
}

/**
 * Busca el archivo con la API key y el id de audiencia. Se prueban, en orden:
 *   1. Una carpeta hermana de la raíz web, fuera de todo lo que sirve Apache.
 *      Es la ubicación recomendada: ni se puede pedir por HTTP ni la pisa el deploy.
 *   2. Un archivo oculto al lado de este script, como último recurso.
 * El archivo devuelve un array con 'api_key' y 'audiencia'.
 */
function buscar_credenciales(): ?array {
    $raiz = $_SERVER['DOCUMENT_ROOT'] ?? '';
    $candidatos = [];
    if ($raiz !== '') $candidatos[] = dirname($raiz) . '/comunidad-mj-secretos/resend.php';
    $candidatos[] = __DIR__ . '/.resend.php';

    foreach ($candidatos as $c) {
        if (is_file($c) && is_readable($c)) {
            $datos = @include $c;
            if (is_array($datos) && !empty($datos['api_key']) && !empty($datos['audiencia'])) {
                return $datos;
            }
        }
    }
    return null;
}

/** IP del visitante, teniendo en cuenta que el sitio pasa por Cloudflare. */
function sus_ip(): string {
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $k) {
        if (!empty($_SERVER[$k])) {
            $v = explode(',', (string) $_SERVER[$k])[0];
            return trim($v);
        }
    }
    return '0.0.0.0';
}

/**
 * Carpeta de trabajo para el limitador. Misma lógica que el formulario de
 * contacto: fuera de la raíz web si se puede, y si no, protegida por .htaccess.
 */
function sus_carpeta(): ?string {
    $raiz = $_SERVER['DOCUMENT_ROOT'] ?? '';
    $candidatos = [];
    if ($raiz !== '') $candidatos[] = dirname($raiz) . '/comunidad-mj-newsletter';
    $candidatos[] = __DIR__ . '/.datos-newsletter';

    foreach ($candidatos as $c) {
        if (is_dir($c) || @mkdir($c, 0750, true)) {
            if (!is_file("$c/.htaccess")) {
                @file_put_contents("$c/.htaccess", "Require all denied\nDeny from all\n");
            }
            if (!is_file("$c/index.html")) @file_put_contents("$c/index.html", '');
            return $c;
        }
    }
    return null;
}

/**
 * Deja pasar hasta 5 altas por IP por hora. No es para frenar a un atacante
 * decidido: es para que un script tonto no llene la audiencia de basura.
 */
function sus_permitido(string $carpeta): bool {
    $archivo = $carpeta . '/limite-' . substr(hash('sha256', sus_ip()), 0, 24) . '.json';
    $ahora = time();
    $f = @fopen($archivo, 'c+');
    if (!$f) return true;              // si falla el limitador, no bloqueamos al vecino
    @flock($f, LOCK_EX);
    $crudo = stream_get_contents($f) ?: '';
    $marcas = json_decode($crudo, true);
    if (!is_array($marcas)) $marcas = [];
    $marcas = array_values(array_filter($marcas, fn($t) => is_int($t) && $t > $ahora - 3600));
    $ok = count($marcas) < 5;
    if ($ok) $marcas[] = $ahora;
    ftruncate($f, 0);
    rewind($f);
    fwrite($f, json_encode($marcas));
    @flock($f, LOCK_UN);
    fclose($f);
    return $ok;
}

// ---------------------------------------------------------------- entrada

$crudo = file_get_contents('php://input') ?: '';
$entrada = json_decode($crudo, true);
if (!is_array($entrada)) $entrada = $_POST;

$correo = trim((string) ($entrada['correo'] ?? $entrada['email'] ?? ''));
$nombre = trim((string) ($entrada['nombre'] ?? ''));
// Campo trampa: los navegadores lo dejan vacío, muchos robots lo completan.
$trampa = trim((string) ($entrada['apellido'] ?? ''));

if ($trampa !== '') {
    // No le decimos al robot que lo descubrimos.
    echo json_encode(['ok' => true]);
    exit;
}

if ($correo === '' || !filter_var($correo, FILTER_VALIDATE_EMAIL) || mb_strlen($correo) > 190) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'correo', 'mensaje' => 'Revisá la dirección de correo.']);
    exit;
}
if (mb_strlen($nombre) > 80) $nombre = mb_substr($nombre, 0, 80);

$carpeta = sus_carpeta();
if ($carpeta !== null && !sus_permitido($carpeta)) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'limite', 'mensaje' => 'Probá de nuevo en un rato.']);
    exit;
}

$cred = buscar_credenciales();
if ($cred === null) {
    error_log('suscribir.php: no se encontró el archivo de credenciales de Resend');
    http_response_code(503);
    echo json_encode(['ok' => false, 'error' => 'config', 'mensaje' => 'El alta no está disponible en este momento.']);
    exit;
}

// ------------------------------------------------------- alta en Resend

$cuerpo = ['email' => $correo, 'unsubscribed' => false];
if ($nombre !== '') $cuerpo['first_name'] = $nombre;

$url = 'https://api.resend.com/audiences/' . rawurlencode((string) $cred['audiencia']) . '/contacts';

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => json_encode($cuerpo, JSON_UNESCAPED_UNICODE),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT        => 12,
    CURLOPT_HTTPHEADER     => [
        'Authorization: Bearer ' . $cred['api_key'],
        'Content-Type: application/json',
        'User-Agent: comunidadfanmj.com.ar',
    ],
]);
$respuesta = curl_exec($ch);
$estado = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$fallo = curl_error($ch);
curl_close($ch);

if ($respuesta === false || $estado === 0) {
    error_log('suscribir.php: no se pudo contactar a Resend: ' . $fallo);
    http_response_code(502);
    echo json_encode(['ok' => false, 'error' => 'red', 'mensaje' => 'No pudimos completar el alta. Probá más tarde.']);
    exit;
}

// Resend responde 201 en el alta. Si el contacto ya existía también lo damos
// por bueno: para quien se suscribe el resultado es el mismo y no tiene
// sentido avisarle que ya estaba en la lista.
if ($estado >= 200 && $estado < 300) {
    echo json_encode(['ok' => true, 'mensaje' => 'Listo, te vas a enterar de todo.']);
    exit;
}
if ($estado === 409 || $estado === 422) {
    echo json_encode(['ok' => true, 'mensaje' => 'Listo, te vas a enterar de todo.']);
    exit;
}

error_log('suscribir.php: Resend respondió ' . $estado . ' ' . substr((string) $respuesta, 0, 300));
http_response_code(502);
echo json_encode(['ok' => false, 'error' => 'resend', 'mensaje' => 'No pudimos completar el alta. Probá más tarde.']);
