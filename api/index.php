<?php
/**
 * ADPC — Centralized Persistent Data & RBAC API (Hostinger PHP 8+)
 * Shared across all authorized managers and devices on https://adpc.social/
 * Security: OWASP input validation, Bearer token sessions, atomic file locking,
 *           protected data dir, private/public upload isolation, max 5 users.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

$allowedOrigins = [
    'https://adpc.social',
    'https://www.adpc.social',
    'https://adpc-social.vercel.app',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-ADPC-Token');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const MAX_USERS = 5;
const SESSION_TTL_SECONDS = 43200; // 12 hours
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const DATA_DIR = __DIR__ . '/data';
const DB_FILE = DATA_DIR . '/adpc_db.json';
const SESSIONS_FILE = DATA_DIR . '/sessions.json';
const UPLOAD_PUBLIC_DIR = __DIR__ . '/uploads/public';
const UPLOAD_PRIVATE_DIR = __DIR__ . '/uploads/private';

function ensureDirs(): void {
    foreach ([DATA_DIR, UPLOAD_PUBLIC_DIR, UPLOAD_PRIVATE_DIR] as $dir) {
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
    }
    $denyRules = "Require all denied\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\nOptions -Indexes\n";
    if (!file_exists(DATA_DIR . '/.htaccess')) {
        @file_put_contents(DATA_DIR . '/.htaccess', $denyRules);
    }
    $noExecRules = "<FilesMatch \"\\.(php|phtml|php3|php4|php5|phar|cgi|pl|py|sh|exe)$\">\n  Require all denied\n</FilesMatch>\nOptions -Indexes\n";
    foreach ([__DIR__ . '/uploads', UPLOAD_PUBLIC_DIR, UPLOAD_PRIVATE_DIR] as $uDir) {
        if (is_dir($uDir) && !file_exists($uDir . '/.htaccess')) {
            @file_put_contents($uDir . '/.htaccess', $noExecRules);
        }
    }
    if (!file_exists(UPLOAD_PRIVATE_DIR . '/.htaccess')) {
        @file_put_contents(UPLOAD_PRIVATE_DIR . '/.htaccess', $denyRules);
    }
}

function respond(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getClientIp(): string {
    $candidates = [
        $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '',
        $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '',
        $_SERVER['REMOTE_ADDR'] ?? '',
    ];
    foreach ($candidates as $raw) {
        if (!$raw) continue;
        $ip = trim(explode(',', $raw)[0]);
        if (filter_var($ip, FILTER_VALIDATE_IP)) {
            return $ip;
        }
    }
    return 'indisponivel';
}

function getBearerToken(): string {
    $xTok = $_SERVER['HTTP_X_ADPC_TOKEN'] ?? '';
    if (is_string($xTok) && preg_match('/^[a-f0-9]{48,128}$/i', trim($xTok))) {
        return trim($xTok);
    }
    $hdr = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if (!$hdr && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $hdr = $headers['Authorization'] ?? $headers['authorization'] ?? $headers['X-ADPC-Token'] ?? $headers['x-adpc-token'] ?? '';
    }
    if (preg_match('/^Bearer\s+([a-f0-9]{48,128})$/i', trim($hdr), $m)) {
        return $m[1];
    }
    if (preg_match('/^[a-f0-9]{48,128}$/i', trim($hdr))) {
        return trim($hdr);
    }
    $qToken = $_GET['token'] ?? '';
    if (is_string($qToken) && preg_match('/^[a-f0-9]{48,128}$/i', $qToken)) {
        return $qToken;
    }
    return '';
}

function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        respond(['error' => 'JSON inválido.'], 400);
    }
    return $decoded;
}

function isValidCpf(string $cpf): bool {
    $c = preg_replace('/\D/', '', $cpf);
    if (strlen($c) !== 11 || preg_match('/^(\d)\1{10}$/', $c)) {
        return false;
    }
    for ($t = 9; $t < 11; $t++) {
        $sum = 0;
        for ($i = 0; $i < $t; $i++) {
            $sum += intval($c[$i]) * (($t + 1) - $i);
        }
        $rem = ($sum * 10) % 11;
        if ($rem >= 10) $rem = 0;
        if (intval($c[$t]) !== $rem) {
            return false;
        }
    }
    return true;
}

function hashCpf(string $cpfDigits): string {
    return hash('sha256', 'ADPC-CPF-2026:' . $cpfDigits);
}

function hashPass(string $cpfDigits, string $password): string {
    return hash('sha256', "ADPC-AUTH-2026:{$cpfDigits}:{$password}");
}

function maskCpf(string $cpfDigits): string {
    $c = preg_replace('/\D/', '', $cpfDigits);
    if (strlen($c) !== 11) return '***.***.***-**';
    return substr($c, 0, 3) . '.***.***-' . substr($c, 9, 2);
}

function defaultSeedDocs(): array {
    return [
        [
            'id' => 'seed-cnpj',
            'title' => 'Comprovante de Inscrição e Situação Cadastral (CNPJ)',
            'category' => 'Documentos institucionais',
            'year' => 2005,
            'source' => 'Receita Federal do Brasil',
            'summary' => 'CNPJ 07.359.564/0001-64 · Associação Desportiva Porto Colegiense · Situação Ativa · Abertura 28/03/2005 · Sede em Porto Real do Colégio – AL.',
            'status' => 'Verificado',
            'fileUrl' => './assets/docs/cnpj-adpc.pdf',
            'fileName' => 'CNPJ-ADPC.pdf',
            'createdAt' => '2005-03-28T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-cneas-suas',
            'title' => 'Cadastro Nacional de Entidades de Assistência Social (CNEAS / SUAS)',
            'category' => 'Documentos institucionais',
            'year' => 2026,
            'source' => 'Ministério do Desenvolvimento Social · SNAS / SUAS',
            'summary' => 'Status do CNEAS: Concluído (atualizado em 02/07/2026). Programa de Assessoramento e Defesa e Garantia de Direitos. Visita técnica realizada em 08/04/2025 pela Secretaria Municipal de Assistência Social.',
            'status' => 'Concluído',
            'fileUrl' => './assets/docs/cneas-suas-adpc.pdf',
            'fileName' => 'CNEAS-SUAS-ADPC.pdf',
            'createdAt' => '2026-07-02T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-lei-municipal',
            'title' => 'Utilidade Pública Municipal — Lei nº 030/2005 (de 03/08/2005)',
            'category' => 'Documentos institucionais',
            'year' => 2005,
            'source' => 'Município de Porto Real do Colégio – AL',
            'summary' => 'Lei sancionada em 03/08/2005 pelo Prefeito Eraldo Cavante Silva. Reconhece a ADPC (fundada em 02/05/2004, registro nº 1.059 no Cartório do Único Ofício) como de Utilidade Pública Municipal.',
            'status' => 'Vigente',
            'fileUrl' => './assets/docs/utilidade-publica-municipal-estadual-adpc.pdf',
            'fileName' => 'Utilidade-Publica-Municipal-Estadual-ADPC.pdf',
            'createdAt' => '2005-08-03T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-lei-estadual',
            'title' => 'Utilidade Pública Estadual — Lei nº 6.740/2006 (DOE-AL 05/07/2006)',
            'category' => 'Documentos institucionais',
            'year' => 2006,
            'source' => 'Governo do Estado de Alagoas · Diário Oficial',
            'summary' => 'Lei Estadual nº 6.740, de 04/07/2006, publicada no Diário Oficial do Estado de Alagoas em 05/07/2006 (Ano XCIV, nº 124), assinada pelo Governador Luís Abílio de Sousa Neto.',
            'status' => 'Vigente',
            'fileUrl' => './assets/docs/utilidade-publica-municipal-estadual-adpc.pdf',
            'fileName' => 'Utilidade-Publica-Municipal-Estadual-ADPC.pdf',
            'createdAt' => '2006-07-05T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-ata-eleicao-2025',
            'title' => 'Ata de Eleição e Posse — Diretoria Executiva e Conselho Fiscal (2025–2027)',
            'category' => 'Documentos institucionais',
            'year' => 2025,
            'source' => 'Assembleia Geral Ordinária · Cartório do Único Ofício',
            'summary' => 'Assembleia Geral Ordinária de 17/05/2025 (registro nº 112, Livro 3, fls. 139, em 05/08/2025). Diretoria: Pedro de Castro Neri Júnior (Presidente), Claudete Bezerra da Silva (Vice-Presidente), Luís Lindebergue Barros da Silva (Tesoureiro) e Emerson Ferreira Leite (Secretário). Conselho Fiscal: Daniela Ramos Fortes, Djalma Santos de Castro e Cintia Santos de Castro Ferreira.',
            'status' => 'Vigente',
            'fileUrl' => './assets/docs/ata-eleicao-posse-2025-2027-adpc.pdf',
            'fileName' => 'Ata-Eleicao-Posse-ADPC-2025-2027.pdf',
            'createdAt' => '2025-08-05T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-estatuto-social-2026',
            'title' => 'Estatuto Social e Primeira Alteração Estatutária (Lei nº 13.019/2014)',
            'category' => 'Documentos institucionais',
            'year' => 2026,
            'source' => 'Assembleia Geral Extraordinária · Cartório do Único Ofício',
            'summary' => 'Estatuto Social consolidado da ADPC com Primeira Alteração Estatutária aprovada em Assembleia Geral Extraordinária de 24/04/2026 (adequação à Lei nº 13.019/2014), registrada no Cartório do Único Ofício de Porto Real do Colégio – AL em 20/05/2026 (Livro 4 / Averbação AV.1/147).',
            'status' => 'Vigente',
            'fileUrl' => './assets/docs/estatuto-social-alteracao-2026-adpc.pdf',
            'fileName' => 'Estatuto-Social-ADPC-2026.pdf',
            'createdAt' => '2026-05-20T00:00:00.000Z',
            'isSeed' => true,
        ],
        [
            'id' => 'seed-form-oficial',
            'title' => 'Formulário Oficial de Inscrição — Bom na Escola, Bom de Bola',
            'category' => 'Relatórios de atividades',
            'year' => 2026,
            'source' => 'Projeto Bom na Escola, Bom de Bola',
            'summary' => 'Modelo oficial da ficha de matrícula de atletas (5 a 14 anos) contendo dados escolares, saúde, uniforme e documentação exigida.',
            'status' => 'Publicado',
            'fileUrl' => './assets/docs/formulario-bom-na-escola-bom-de-bola.pdf',
            'fileName' => 'Formulario-Inscricao-ADPC.pdf',
            'createdAt' => '2026-01-15T00:00:00.000Z',
            'isSeed' => true,
        ],
    ];
}

function defaultSeedUsers(): array {
    return [
        [
            'id' => 'USR-MASTER-DANIEL',
            'name' => 'Daniél Santtos',
            'cpf' => '',
            'cpfHash' => 'fb14c683fdf53f4654ac225c6e9fceb691500587892ab1daeccf38b86168c7ea',
            'cpfMasked' => '***.***.***-21',
            'role' => 'master',
            'passwordHash' => null,
            'needsPasswordSetup' => true,
            'isSeed' => true,
            'createdAt' => '2026-12-22T00:00:00.000Z',
        ],
        [
            'id' => 'USR-PRES-DJALMA',
            'name' => 'Djalma Santos de Castro',
            'cpf' => '',
            'cpfHash' => '31f3f5ad6cd69477fa22ae578ae9e1a2dbf86f49d4293e6b618836eb0914305d',
            'cpfMasked' => '***.***.***-91',
            'role' => 'presidente',
            'passwordHash' => null,
            'needsPasswordSetup' => true,
            'isSeed' => true,
            'createdAt' => '2026-12-22T00:00:00.000Z',
        ],
    ];
}

function defaultPixConfig(): array {
    return [
        'pixKey' => '07.359.564/0001-64',
        'bankInfo' => '403 - Cora SCFI · Ag. 0001 · Conta 1558175-7',
        'qrUrl' => './assets/qrcode-pix-adpc.jpg',
    ];
}

function initialDbState(): array {
    return [
        'documents' => defaultSeedDocs(),
        'deletedSeeds' => [],
        'registrations' => [],
        'users' => defaultSeedUsers(),
        'logs' => [],
        'pixConfig' => defaultPixConfig(),
    ];
}

/**
 * Atomic read-modify-write with exclusive file lock.
 */
function withDb(callable $fn, bool $write = false) {
    ensureDirs();
    $fp = fopen(DB_FILE, 'c+');
    if (!$fp) {
        respond(['error' => 'Não foi possível abrir a base de dados do servidor.'], 500);
    }
    flock($fp, $write ? LOCK_EX : LOCK_SH);
    rewind($fp);
    $raw = stream_get_contents($fp);
    $db = ($raw !== false && trim($raw) !== '') ? json_decode($raw, true) : null;
    $changed = false;

    if (!is_array($db)) {
        $db = initialDbState();
        $changed = true;
    } else {
        $db['documents'] = $db['documents'] ?? [];
        $db['deletedSeeds'] = $db['deletedSeeds'] ?? [];
        $db['registrations'] = $db['registrations'] ?? [];
        $db['users'] = $db['users'] ?? [];
        $db['logs'] = $db['logs'] ?? [];
        $db['pixConfig'] = array_merge(defaultPixConfig(), is_array($db['pixConfig'] ?? null) ? $db['pixConfig'] : []);

        // Ensure missing non-deleted seed docs exist
        $docIds = array_column($db['documents'], 'id');
        foreach (defaultSeedDocs() as $seedDoc) {
            if (!in_array($seedDoc['id'], $docIds, true) && !in_array($seedDoc['id'], $db['deletedSeeds'], true)) {
                $db['documents'][] = $seedDoc;
                $changed = true;
            }
        }
        // Ensure Master Developer (Daniél Santtos) and Presidente (Djalma) seed users exist
        $hasMaster = false;
        $hasPres = false;
        foreach ($db['users'] as $u) {
            if (($u['role'] ?? '') === 'master' || ($u['id'] ?? '') === 'USR-MASTER-DANIEL') {
                $hasMaster = true;
            }
            if (($u['role'] ?? '') === 'presidente' || ($u['id'] ?? '') === 'USR-PRES-DJALMA') {
                $hasPres = true;
            }
        }
        foreach (defaultSeedUsers() as $su) {
            if ($su['role'] === 'master' && !$hasMaster) {
                array_unshift($db['users'], $su);
                $changed = true;
            } elseif ($su['role'] === 'presidente' && !$hasPres) {
                $db['users'][] = $su;
                $changed = true;
            }
        }
    }

    $result = $fn($db, $changed);

    if ($write || $changed) {
        if (!$write) {
            flock($fp, LOCK_EX);
        }
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($db, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        fflush($fp);
    }

    flock($fp, LOCK_UN);
    fclose($fp);
    return $result;
}

function withSessions(callable $fn, bool $write = false) {
    ensureDirs();
    $fp = fopen(SESSIONS_FILE, 'c+');
    if (!$fp) return null;
    flock($fp, $write ? LOCK_EX : LOCK_SH);
    rewind($fp);
    $raw = stream_get_contents($fp);
    $sessions = ($raw !== false && trim($raw) !== '') ? json_decode($raw, true) : [];
    if (!is_array($sessions)) $sessions = [];

    $now = time();
    foreach ($sessions as $tok => $meta) {
        if (($meta['expiresAt'] ?? 0) < $now) {
            unset($sessions[$tok]);
        }
    }

    $res = $fn($sessions);

    if ($write) {
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($sessions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        fflush($fp);
    }
    flock($fp, LOCK_UN);
    fclose($fp);
    return $res;
}

function createSession(array $user): string {
    $token = bin2hex(random_bytes(32));
    withSessions(function (array &$sessions) use ($token, $user): void {
        $sessions[$token] = [
            'userId' => $user['id'],
            'role' => $user['role'],
            'expiresAt' => time() + SESSION_TTL_SECONDS,
        ];
    }, true);
    return $token;
}

function revokeSession(string $token): void {
    if (!$token) return;
    withSessions(function (array &$sessions) use ($token): void {
        unset($sessions[$token]);
    }, true);
}

function requireAuth(array $db, array $allowedRoles = []): array {
    $token = getBearerToken();
    if (!$token) {
        respond(['error' => 'Sessão expirada ou não autenticada. Faça login novamente.'], 401);
    }
    $session = withSessions(function (array $sessions) use ($token) {
        return $sessions[$token] ?? null;
    }, false);
    if (!$session) {
        respond(['error' => 'Sessão inválida ou expirada. Faça login novamente.'], 401);
    }
    $found = null;
    foreach ($db['users'] as $u) {
        if (($u['id'] ?? '') === $session['userId']) {
            $found = $u;
            break;
        }
    }
    if (!$found) {
        respond(['error' => 'Usuário não autorizado ou revogado.'], 401);
    }
    if (!empty($allowedRoles) && !in_array($found['role'], $allowedRoles, true)) {
        respond(['error' => 'Seu perfil não tem permissão para esta ação.'], 403);
    }
    return $found;
}

function sanitizeUserPublic(array $u): array {
    return [
        'id' => $u['id'],
        'name' => $u['name'],
        'cpfMasked' => $u['cpfMasked'] ?? maskCpf($u['cpf'] ?? ''),
        'role' => $u['role'],
        'needsPasswordSetup' => !empty($u['needsPasswordSetup']),
        'createdAt' => $u['createdAt'] ?? '',
    ];
}

function appendLog(array &$db, array $entry): void {
    $log = [
        'id' => 'LOG-' . round(microtime(true) * 1000) . '-' . strtoupper(bin2hex(random_bytes(2))),
        'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z'),
        'userId' => $entry['userId'] ?? 'N/A',
        'userName' => $entry['userName'] ?? 'Desconhecido',
        'role' => $entry['role'] ?? '',
        'action' => $entry['action'] ?? 'EVENTO',
        'ip' => getClientIp(),
        'userAgent' => substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 180),
    ];
    array_unshift($db['logs'], $log);
    if (count($db['logs']) > 300) {
        $db['logs'] = array_slice($db['logs'], 0, 300);
    }
}

function saveDataUrlUpload(string $dataUrl, string $origName, string $scope = 'public'): array {
    $allowedMimes = [
        'application/pdf' => 'pdf',
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/webp' => 'webp',
        'text/csv' => 'csv',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'xlsx',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
    ];
    if (!preg_match('/^data:([a-zA-Z0-9.+\/-]+);base64,(.+)$/s', $dataUrl, $m)) {
        respond(['error' => 'Formato de arquivo inválido.'], 400);
    }
    $mime = strtolower($m[1]);
    if (!isset($allowedMimes[$mime])) {
        respond(['error' => 'Tipo de arquivo não permitido: ' . $mime], 400);
    }
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) === 0) {
        respond(['error' => 'Arquivo corrompido ou vazio.'], 400);
    }
    if (strlen($bin) > MAX_UPLOAD_BYTES) {
        respond(['error' => 'Arquivo excede o limite de 10 MB.'], 413);
    }
    $ext = $allowedMimes[$mime];
    $safeBase = preg_replace('/[^a-zA-Z0-9._-]/', '-', pathinfo($origName ?: 'arquivo', PATHINFO_FILENAME));
    $safeBase = substr(trim($safeBase, '-_.') ?: 'arquivo', 0, 48);
    $storedName = $safeBase . '-' . time() . '-' . bin2hex(random_bytes(4)) . '.' . $ext;

    $dir = ($scope === 'private') ? UPLOAD_PRIVATE_DIR : UPLOAD_PUBLIC_DIR;
    ensureDirs();
    if (file_put_contents($dir . '/' . $storedName, $bin) === false) {
        respond(['error' => 'Erro ao gravar arquivo no servidor.'], 500);
    }
    return [
        'storedName' => $storedName,
        'fileName' => $origName ? substr(preg_replace('/[^\w.\- ()À-ÿ]/u', '', $origName), 0, 100) : $storedName,
        'fileUrl' => "./api/index.php?action=file&scope={$scope}&name=" . rawurlencode($storedName),
        'mime' => $mime,
    ];
}

function sortDocs(array $docs): array {
    usort($docs, function (array $a, array $b): int {
        $ya = intval($a['year'] ?? 0);
        $yb = intval($b['year'] ?? 0);
        if ($yb !== $ya) return $yb <=> $ya;
        return strcmp((string)($b['createdAt'] ?? ''), (string)($a['createdAt'] ?? ''));
    });
    return $docs;
}

$action = $_GET['action'] ?? '';

/* --- FILE DOWNLOAD ENDPOINT --- */
if ($action === 'file') {
    $scope = ($_GET['scope'] ?? 'public') === 'private' ? 'private' : 'public';
    $name = basename((string)($_GET['name'] ?? ''));
    if (!preg_match('/^[a-zA-Z0-9._-]+$/', $name)) {
        http_response_code(400);
        exit('Invalid file name');
    }
    if ($scope === 'private') {
        withDb(function (array $db): void {
            requireAuth($db);
        }, false);
    }
    $path = ($scope === 'private' ? UPLOAD_PRIVATE_DIR : UPLOAD_PUBLIC_DIR) . '/' . $name;
    if (!is_file($path)) {
        http_response_code(404);
        exit('File not found');
    }
    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
    $mimeMap = [
        'pdf' => 'application/pdf',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
        'csv' => 'text/csv; charset=utf-8',
        'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'doc' => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    header('Content-Type: ' . ($mimeMap[$ext] ?? 'application/octet-stream'));
    header('Content-Disposition: inline; filename="' . $name . '"');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}

/* --- JSON API ROUTES --- */
switch ($action) {
    case 'health':
        respond(['ok' => true, 'server' => 'adpc-php', 'maxUsers' => MAX_USERS]);

    case 'public_state':
        $data = withDb(function (array $db): array {
            return [
                'documents' => sortDocs($db['documents']),
                'pixConfig' => $db['pixConfig'],
                'stats' => [
                    'docsCount' => count($db['documents']),
                    'regsCount' => count($db['registrations']),
                ],
            ];
        }, false);
        respond($data);

    case 'register':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $cpfDigits = preg_replace('/\D/', '', (string)($body['cpf'] ?? ''));
        if (!isValidCpf($cpfDigits)) {
            respond(['error' => 'CPF do aluno inválido.'], 400);
        }
        $atleta = trim((string)($body['atleta'] ?? ''));
        if ($atleta === '') {
            respond(['error' => 'Nome do atleta é obrigatório.'], 400);
        }

        $res = withDb(function (array &$db) use ($body, $cpfDigits, $atleta): array {
            $normName = mb_strtolower(preg_replace('/\s+/', ' ', $atleta));
            $nasc = trim((string)($body['nascimento'] ?? ''));
            foreach ($db['registrations'] as $r) {
                $rCpf = preg_replace('/\D/', '', (string)($r['cpf'] ?? ''));
                $rName = mb_strtolower(preg_replace('/\s+/', ' ', trim((string)($r['atleta'] ?? ''))));
                if (($rCpf && $rCpf === $cpfDigits) || ($normName && $nasc && $rName === $normName && ($r['nascimento'] ?? '') === $nasc)) {
                    return ['duplicate' => true, 'record' => $r, 'existing' => $r];
                }
            }

            $year = date('Y');
            $maxSeq = 0;
            foreach ($db['registrations'] as $r) {
                if (preg_match('/^ADPC-' . $year . '-(\d{4,})$/', (string)($r['protocol'] ?? ''), $m)) {
                    $maxSeq = max($maxSeq, intval($m[1]));
                }
            }
            $protocol = sprintf('ADPC-%s-%04d', $year, $maxSeq + 1);

            // Store private attachments on server disk so JSON stays lean & fast
            $savedAnexos = [];
            if (!empty($body['anexos']) && is_array($body['anexos'])) {
                foreach (array_slice($body['anexos'], 0, 10) as $ax) {
                    if (!empty($ax['dataUrl']) && is_string($ax['dataUrl'])) {
                        $up = saveDataUrlUpload($ax['dataUrl'], (string)($ax['fileName'] ?? 'documento'), 'private');
                        $savedAnexos[] = [
                            'field' => (string)($ax['field'] ?? ''),
                            'label' => (string)($ax['label'] ?? 'Documento'),
                            'fileName' => $up['fileName'],
                            'fileUrl' => $up['fileUrl'],
                            'mime' => $up['mime'],
                        ];
                    }
                }
            }

            $record = $body;
            unset($record['anexos']);
            $record['id'] = 'reg-' . round(microtime(true) * 1000) . '-' . bin2hex(random_bytes(2));
            $record['protocol'] = $protocol;
            $record['createdAt'] = gmdate('Y-m-d\TH:i:s.000\Z');
            $record['anexos'] = $savedAnexos;

            array_unshift($db['registrations'], $record);
            return ['duplicate' => false, 'record' => $record];
        }, true);

        respond($res);

    case 'auth_login':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $cpfDigits = preg_replace('/\D/', '', (string)($body['cpf'] ?? ''));
        $pass = (string)($body['password'] ?? '');
        if (!isValidCpf($cpfDigits)) {
            respond(['error' => 'CPF inválido.'], 400);
        }

        $res = withDb(function (array &$db) use ($cpfDigits, $pass): array {
            $cpfH = hashCpf($cpfDigits);
            $idx = -1;
            foreach ($db['users'] as $i => $u) {
                if ((($u['cpf'] ?? '') !== '' && $u['cpf'] === $cpfDigits) || (($u['cpfHash'] ?? '') !== '' && $u['cpfHash'] === $cpfH)) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx === -1) {
                appendLog($db, [
                    'userId' => 'DESCONHECIDO',
                    'userName' => 'Tentativa inválida',
                    'role' => 'N/A',
                    'action' => 'LOGIN_FALHOU',
                ]);
                return ['ok' => false, 'status' => 401, 'error' => 'CPF ou senha incorretos.'];
            }

            $u = $db['users'][$idx];
            $hash = hashPass($cpfDigits, $pass);

            if (!empty($u['needsPasswordSetup'])) {
                if (strlen($pass) < 8) {
                    return [
                        'ok' => false,
                        'status' => 400,
                        'error' => "Primeiro acesso de {$u['name']}: defina uma senha particular com no mínimo 8 caracteres e clique em Entrar no Painel.",
                    ];
                }
                $u['cpf'] = $cpfDigits;
                $u['cpfHash'] = $cpfH;
                $u['cpfMasked'] = maskCpf($cpfDigits);
                $u['passwordHash'] = $hash;
                $u['needsPasswordSetup'] = false;
                $db['users'][$idx] = $u;
                appendLog($db, [
                    'userId' => $u['id'],
                    'userName' => $u['name'],
                    'role' => $u['role'],
                    'action' => 'PRIMEIRO_ACESSO_E_LOGIN',
                ]);
                return ['ok' => true, 'user' => $u];
            }

            if (!hash_equals((string)$u['passwordHash'], $hash)) {
                appendLog($db, [
                    'userId' => $u['id'],
                    'userName' => $u['name'],
                    'role' => $u['role'],
                    'action' => 'LOGIN_FALHOU',
                ]);
                return ['ok' => false, 'status' => 401, 'error' => 'CPF ou senha incorretos.'];
            }

            appendLog($db, [
                'userId' => $u['id'],
                'userName' => $u['name'],
                'role' => $u['role'],
                'action' => 'LOGIN_OK',
            ]);
            return ['ok' => true, 'user' => $u];
        }, true);

        if (!$res['ok']) {
            respond(['error' => $res['error']], $res['status']);
        }
        $token = createSession($res['user']);
        respond(['token' => $token, 'user' => sanitizeUserPublic($res['user'])]);

    case 'auth_logout':
        $token = getBearerToken();
        if ($token) {
            withDb(function (array &$db): void {
                try {
                    $tok = getBearerToken();
                    $session = withSessions(fn($s) => $s[$tok] ?? null, false);
                    if ($session) {
                        foreach ($db['users'] as $u) {
                            if ($u['id'] === $session['userId']) {
                                appendLog($db, [
                                    'userId' => $u['id'],
                                    'userName' => $u['name'],
                                    'role' => $u['role'],
                                    'action' => 'LOGOUT',
                                ]);
                                break;
                            }
                        }
                    }
                } catch (Throwable $e) {}
            }, true);
            revokeSession($token);
        }
        respond(['ok' => true]);

    case 'admin_state':
        $data = withDb(function (array $db): array {
            $user = requireAuth($db);
            $visibleUsers = ($user['role'] === 'master')
                ? $db['users']
                : array_values(array_filter($db['users'], fn($u) => ($u['role'] ?? '') !== 'master'));
            return [
                'user' => sanitizeUserPublic($user),
                'documents' => sortDocs($db['documents']),
                'registrations' => $db['registrations'],
                'users' => array_map('sanitizeUserPublic', $visibleUsers),
                'logs' => ($user['role'] === 'master') ? $db['logs'] : [],
                'pixConfig' => $db['pixConfig'],
                'maxUsers' => MAX_USERS,
            ];
        }, false);
        respond($data);

    case 'doc_save':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $saved = withDb(function (array &$db) use ($body): array {
            $user = requireAuth($db, ['master', 'presidente', 'secretario', 'tesoureiro']);
            $id = trim((string)($body['id'] ?? ''));
            $title = trim((string)($body['title'] ?? ''));
            $category = trim((string)($body['category'] ?? 'Documentos institucionais'));
            $year = intval($body['year'] ?? date('Y'));
            $source = trim((string)($body['source'] ?? 'ADPC')) ?: 'ADPC';
            $summary = trim((string)($body['summary'] ?? ''));
            if ($title === '' || $summary === '') {
                respond(['error' => 'Título e resumo são obrigatórios.'], 400);
            }

            $existingIdx = -1;
            if ($id !== '') {
                foreach ($db['documents'] as $i => $d) {
                    if (($d['id'] ?? '') === $id) {
                        $existingIdx = $i;
                        break;
                    }
                }
            }

            $existing = ($existingIdx >= 0) ? $db['documents'][$existingIdx] : null;
            $fileUrl = $existing['fileUrl'] ?? '';
            $fileName = $existing['fileName'] ?? '';

            if (!empty($body['fileDataUrl']) && is_string($body['fileDataUrl'])) {
                $up = saveDataUrlUpload($body['fileDataUrl'], (string)($body['fileName'] ?? 'documento.pdf'), 'public');
                $fileUrl = $up['fileUrl'];
                $fileName = $up['fileName'];
            }

            $docRecord = [
                'id' => $existing ? $existing['id'] : ('doc-' . round(microtime(true) * 1000) . '-' . bin2hex(random_bytes(2))),
                'title' => substr($title, 0, 180),
                'category' => substr($category, 0, 80),
                'year' => max(2004, min(2040, $year)),
                'source' => substr($source, 0, 120),
                'summary' => substr($summary, 0, 800),
                'status' => $existing ? ($existing['status'] ?? 'Atualizado') : 'Publicado',
                'fileUrl' => $fileUrl,
                'fileName' => $fileName,
                'createdAt' => $existing ? ($existing['createdAt'] ?? gmdate('Y-m-d\TH:i:s.000\Z')) : gmdate('Y-m-d\TH:i:s.000\Z'),
                'updatedAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
                'updatedBy' => $user['name'],
                'isSeed' => !empty($existing['isSeed']),
            ];

            if ($existingIdx >= 0) {
                $db['documents'][$existingIdx] = $docRecord;
                $actionName = 'ATUALIZOU_DOCUMENTO:' . $docRecord['id'];
            } else {
                array_unshift($db['documents'], $docRecord);
                $actionName = 'PUBLICOU_DOCUMENTO:' . $docRecord['id'];
            }

            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => $actionName,
            ]);
            return $docRecord;
        }, true);
        respond(['ok' => true, 'document' => $saved]);

    case 'doc_delete':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        if ($id === '') respond(['error' => 'ID do documento inválido.'], 400);

        withDb(function (array &$db) use ($id): void {
            $user = requireAuth($db, ['master', 'presidente']);
            $found = false;
            $newDocs = [];
            foreach ($db['documents'] as $d) {
                if (($d['id'] ?? '') === $id) {
                    $found = true;
                    if (!empty($d['isSeed']) && !in_array($id, $db['deletedSeeds'], true)) {
                        $db['deletedSeeds'][] = $id;
                    }
                    continue;
                }
                $newDocs[] = $d;
            }
            if (!$found) {
                respond(['error' => 'Documento não encontrado.'], 404);
            }
            $db['documents'] = $newDocs;
            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => 'EXCLUIU_DOCUMENTO:' . $id,
            ]);
        }, true);
        respond(['ok' => true]);

    case 'reg_update':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        if ($id === '') respond(['error' => 'ID da inscrição inválido.'], 400);
        $updatedReg = withDb(function (array &$db) use ($body, $id): array {
            $user = requireAuth($db, ['master', 'presidente', 'secretario']);
            $idx = -1;
            foreach ($db['registrations'] as $i => $r) {
                if (($r['id'] ?? '') === $id) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx === -1) respond(['error' => 'Inscrição não encontrada.'], 404);
            $cur = $db['registrations'][$idx];
            $allowedFields = ['atleta', 'unidade', 'turma', 'horario', 'escola', 'ano', 'camiseta', 'calcado', 'responsavel', 'tel1'];
            foreach ($allowedFields as $f) {
                if (array_key_exists($f, $body)) {
                    $cur[$f] = substr(trim((string)$body[$f]), 0, 140);
                }
            }
            if (isset($body['modalidades']) && is_array($body['modalidades'])) {
                $cur['modalidades'] = array_values(array_slice(array_map(fn($v) => substr(trim((string)$v), 0, 60), $body['modalidades']), 0, 10));
            }
            $cur['updatedAt'] = gmdate('Y-m-d\TH:i:s.000\Z');
            $cur['updatedBy'] = $user['name'];
            $db['registrations'][$idx] = $cur;
            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => 'ATUALIZOU_INSCRICAO:' . $id,
            ]);
            return $cur;
        }, true);
        respond(['ok' => true, 'record' => $updatedReg]);

    case 'reg_delete':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        withDb(function (array &$db) use ($id): void {
            $user = requireAuth($db, ['master', 'presidente']);
            $db['registrations'] = array_values(array_filter($db['registrations'], fn($r) => ($r['id'] ?? '') !== $id));
            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => 'EXCLUIU_INSCRICAO:' . $id,
            ]);
        }, true);
        respond(['ok' => true]);

    case 'reg_clear':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        withDb(function (array &$db): void {
            $user = requireAuth($db, ['master', 'presidente']);
            $db['registrations'] = [];
            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => 'LIMPOU_INSCRICOES',
            ]);
        }, true);
        respond(['ok' => true]);

    case 'pix_save':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $cfg = withDb(function (array &$db) use ($body): array {
            $user = requireAuth($db, ['master', 'presidente', 'tesoureiro']);
            $prev = $db['pixConfig'];
            $qrUrl = $prev['qrUrl'] ?? './assets/qrcode-pix-adpc.jpg';
            if (!empty($body['qrDataUrl']) && is_string($body['qrDataUrl'])) {
                $up = saveDataUrlUpload($body['qrDataUrl'], 'qrcode-pix.png', 'public');
                $qrUrl = $up['fileUrl'];
            }
            $db['pixConfig'] = [
                'pixKey' => trim((string)($body['pixKey'] ?? '')) ?: '07.359.564/0001-64',
                'bankInfo' => trim((string)($body['bankInfo'] ?? '')) ?: '403 - Cora SCFI · Ag. 0001 · Conta 1558175-7',
                'qrUrl' => $qrUrl,
            ];
            appendLog($db, [
                'userId' => $user['id'],
                'userName' => $user['name'],
                'role' => $user['role'],
                'action' => 'ATUALIZOU_PIX_CONTA',
            ]);
            return $db['pixConfig'];
        }, true);
        respond(['ok' => true, 'pixConfig' => $cfg]);

    case 'user_save':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $created = withDb(function (array &$db) use ($body): array {
            $actor = requireAuth($db, ['master', 'presidente']);
            $name = trim((string)($body['name'] ?? ''));
            $cpfDigits = preg_replace('/\D/', '', (string)($body['cpf'] ?? ''));
            $role = trim((string)($body['role'] ?? ''));
            $pass = (string)($body['password'] ?? '');

            if (!in_array($role, ['presidente', 'secretario', 'tesoureiro', 'fiscal'], true)) {
                respond(['error' => 'Perfil inválido.'], 400);
            }
            if ($actor['role'] !== 'master' && $role === 'presidente') {
                respond(['error' => 'Apenas o Master Developer pode cadastrar Presidente.'], 403);
            }
            if ($name === '' || !isValidCpf($cpfDigits) || strlen($pass) < 8) {
                respond(['error' => 'Informe nome, CPF válido e senha com no mínimo 8 caracteres.'], 400);
            }
            if (count($db['users']) >= MAX_USERS) {
                respond(['error' => 'Limite máximo de ' . MAX_USERS . ' usuários autorizados atingido.'], 400);
            }
            $cpfH = hashCpf($cpfDigits);
            foreach ($db['users'] as $u) {
                if (($u['cpf'] ?? '') === $cpfDigits || ($u['cpfHash'] ?? '') === $cpfH) {
                    respond(['error' => 'Já existe um gestor cadastrado com este CPF.'], 409);
                }
                if ($role === 'presidente' && ($u['role'] ?? '') === 'presidente') {
                    respond(['error' => 'Só é permitido 1 usuário com perfil Presidente.'], 409);
                }
            }

            $newUser = [
                'id' => 'USR-' . round(microtime(true) * 1000) . '-' . strtoupper(bin2hex(random_bytes(2))),
                'name' => substr($name, 0, 100),
                'cpf' => $cpfDigits,
                'cpfHash' => $cpfH,
                'cpfMasked' => maskCpf($cpfDigits),
                'role' => $role,
                'passwordHash' => hashPass($cpfDigits, $pass),
                'needsPasswordSetup' => false,
                'createdAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
            ];
            $db['users'][] = $newUser;
            appendLog($db, [
                'userId' => $actor['id'],
                'userName' => $actor['name'],
                'role' => $actor['role'],
                'action' => "CADASTROU_USUARIO:{$role}({$newUser['id']})",
            ]);
            return $newUser;
        }, true);
        respond(['ok' => true, 'user' => sanitizeUserPublic($created)]);

    case 'user_update':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        if ($id === '') respond(['error' => 'ID do usuário inválido.'], 400);
        $updatedUser = withDb(function (array &$db) use ($body, $id): array {
            $actor = requireAuth($db, ['master', 'presidente']);
            $idx = -1;
            foreach ($db['users'] as $i => $u) {
                if (($u['id'] ?? '') === $id) {
                    $idx = $i;
                    break;
                }
            }
            if ($idx === -1) respond(['error' => 'Usuário não encontrado.'], 404);
            $target = $db['users'][$idx];
            if (($target['role'] ?? '') === 'master') {
                respond(['error' => 'Não é permitido alterar o perfil Master Developer por esta rota.'], 403);
            }
            if ($actor['role'] !== 'master' && ($target['role'] ?? '') === 'presidente') {
                respond(['error' => 'Apenas o Master Developer pode alterar o perfil Presidente.'], 403);
            }
            $name = trim((string)($body['name'] ?? $target['name']));
            $role = trim((string)($body['role'] ?? $target['role']));
            $pass = (string)($body['password'] ?? '');
            if ($name === '') respond(['error' => 'Nome é obrigatório.'], 400);
            if (!in_array($role, ['presidente', 'secretario', 'tesoureiro', 'fiscal'], true)) {
                respond(['error' => 'Perfil inválido.'], 400);
            }
            if ($actor['role'] !== 'master' && $role === 'presidente') {
                respond(['error' => 'Apenas o Master Developer pode atribuir o perfil Presidente.'], 403);
            }
            if ($role === 'presidente') {
                foreach ($db['users'] as $u) {
                    if (($u['role'] ?? '') === 'presidente' && ($u['id'] ?? '') !== $id) {
                        respond(['error' => 'Só é permitido 1 usuário com perfil Presidente.'], 409);
                    }
                }
            }
            $target['name'] = substr($name, 0, 100);
            $target['role'] = $role;
            if ($pass !== '') {
                if (strlen($pass) < 8) respond(['error' => 'A nova senha deve ter no mínimo 8 caracteres.'], 400);
                if (!empty($target['cpf'])) {
                    $target['passwordHash'] = hashPass($target['cpf'], $pass);
                    $target['needsPasswordSetup'] = false;
                }
            }
            $db['users'][$idx] = $target;
            appendLog($db, [
                'userId' => $actor['id'],
                'userName' => $actor['name'],
                'role' => $actor['role'],
                'action' => 'ATUALIZOU_USUARIO:' . $id,
            ]);
            return $target;
        }, true);
        respond(['ok' => true, 'user' => sanitizeUserPublic($updatedUser)]);

    case 'user_delete':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        withDb(function (array &$db) use ($id): void {
            $actor = requireAuth($db, ['master', 'presidente']);
            $newUsers = [];
            $removed = false;
            foreach ($db['users'] as $u) {
                if (($u['id'] ?? '') === $id) {
                    if ($u['role'] === 'master' || $u['id'] === $actor['id']) {
                        respond(['error' => 'Não é permitido revogar este perfil.'], 403);
                    }
                    if ($actor['role'] !== 'master' && $u['role'] === 'presidente') {
                        respond(['error' => 'Apenas o Master Developer pode revogar o Presidente.'], 403);
                    }
                    $removed = true;
                    continue;
                }
                $newUsers[] = $u;
            }
            if (!$removed) respond(['error' => 'Usuário não encontrado.'], 404);
            $db['users'] = $newUsers;
            appendLog($db, [
                'userId' => $actor['id'],
                'userName' => $actor['name'],
                'role' => $actor['role'],
                'action' => 'REVOGOU_USUARIO:' . $id,
            ]);
        }, true);
        respond(['ok' => true]);

    case 'backup_export':
        $backup = withDb(function (array $db): array {
            requireAuth($db, ['master', 'presidente']);
            return [
                'exportedAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
                'organization' => 'Associação Desportiva Porto Colegiense (ADPC)',
                'cnpj' => '07.359.564/0001-64',
                'documents' => sortDocs($db['documents']),
                'registrations' => $db['registrations'],
            ];
        }, false);
        respond($backup);

    case 'backup_import':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Método não permitido.'], 405);
        $body = getJsonBody();
        withDb(function (array &$db) use ($body): void {
            $actor = requireAuth($db, ['master', 'presidente']);
            if (!empty($body['documents']) && is_array($body['documents'])) {
                $byId = [];
                foreach ($db['documents'] as $d) $byId[$d['id']] = $d;
                foreach (array_slice($body['documents'], 0, 500) as $doc) {
                    if (is_array($doc) && !empty($doc['id']) && !empty($doc['title'])) {
                        $byId[$doc['id']] = $doc;
                    }
                }
                $db['documents'] = array_values($byId);
            }
            if (!empty($body['registrations']) && is_array($body['registrations'])) {
                $byId = [];
                foreach ($db['registrations'] as $r) $byId[$r['id']] = $r;
                foreach (array_slice($body['registrations'], 0, 2000) as $reg) {
                    if (is_array($reg) && !empty($reg['id'])) {
                        $byId[$reg['id']] = $reg;
                    }
                }
                $db['registrations'] = array_values($byId);
            }
            appendLog($db, [
                'userId' => $actor['id'],
                'userName' => $actor['name'],
                'role' => $actor['role'],
                'action' => 'RESTAUROU_BACKUP',
            ]);
        }, true);
        respond(['ok' => true]);

    default:
        respond(['error' => 'Ação inválida.'], 404);
}
