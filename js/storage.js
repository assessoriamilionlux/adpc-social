/* ==========================================================================
   ADPC — Camada de Armazenamento Centralizada (API PHP Hostinger + Fallback IndexedDB)
   Garante sincronização real entre todos os perfis e dispositivos em adpc.social
   ========================================================================== */

window.ADPCStorage = (() => {
  'use strict';

  const API_BASE =
    window.location.hostname === 'adpc.social' || window.location.hostname === 'www.adpc.social'
      ? './api/index.php'
      : 'https://adpc.social/api/index.php';
  const DB_NAME = 'adpc_portal_db';
  const DB_VERSION = 7;
  const STORE_DOCS = 'documents';
  const STORE_REGS = 'registrations';
  const STORE_USERS = 'users';
  const STORE_LOGS = 'access_logs';
  const DELETED_SEEDS_KEY = 'adpc_deleted_seeds_v1';
  const PIX_CONFIG_KEY = 'adpc_pix_support_v1';
  const MAX_USERS = 5;

  const DEFAULT_PIX_CONFIG = {
    pixKey: '07.359.564/0001-64',
    bankInfo: '403 - Cora SCFI · Ag. 0001 · Conta 1558175-7',
    qrUrl: './assets/qrcode-pix-adpc.jpg',
  };

  let authToken = '';
  let serverCheckPromise = null;
  let serverAvailable = false;

  const setAuthToken = (tok) => {
    authToken = typeof tok === 'string' ? tok : '';
  };

  const getAuthToken = () => authToken;

  const isServerMode = () => serverAvailable;

  const checkServer = async () => {
    if (serverCheckPromise) return serverCheckPromise;
    serverCheckPromise = (async () => {
      if (window.location.protocol === 'file:') {
        serverAvailable = false;
        return false;
      }
      try {
        const res = await fetch(`${API_BASE}?action=health`, {
          method: 'GET',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          serverAvailable = false;
          return false;
        }
        const json = await res.json();
        serverAvailable = Boolean(json && json.ok === true);
        return serverAvailable;
      } catch {
        serverAvailable = false;
        return false;
      }
    })();
    return serverCheckPromise;
  };

  const apiRequest = async (action, { method = 'GET', body = null, auth = false } = {}) => {
    const headers = { Accept: 'application/json' };
    if (body !== null) headers['Content-Type'] = 'application/json';
    if (auth && authToken) {
      headers.Authorization = `Bearer ${authToken}`;
      headers['X-ADPC-Token'] = authToken;
    }

    const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}`, {
      method,
      cache: 'no-store',
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: 'Resposta inválida do servidor.' };
    }
    if (!res.ok) {
      const err = new Error(data.error || `Erro no servidor (${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return data;
  };

  /* ------------------------------------------------------------------------
     Fallback Local (IndexedDB — usado apenas se PHP não estiver disponível)
     ------------------------------------------------------------------------ */
  const SEED_DOCS = [
    {
      id: 'seed-cnpj',
      title: 'Comprovante de Inscrição e Situação Cadastral (CNPJ)',
      category: 'Documentos institucionais',
      year: 2005,
      source: 'Receita Federal do Brasil',
      summary: 'CNPJ 07.359.564/0001-64 · Associação Desportiva Porto Colegiense · Situação Ativa · Abertura 28/03/2005 · Sede em Porto Real do Colégio – AL.',
      status: 'Verificado',
      fileUrl: './assets/docs/cnpj-adpc.pdf',
      fileName: 'CNPJ-ADPC.pdf',
      createdAt: '2005-03-28T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-cneas-suas',
      title: 'Cadastro Nacional de Entidades de Assistência Social (CNEAS / SUAS)',
      category: 'Documentos institucionais',
      year: 2026,
      source: 'Ministério do Desenvolvimento Social · SNAS / SUAS',
      summary: 'Status do CNEAS: Concluído (atualizado em 02/07/2026). Programa de Assessoramento e Defesa e Garantia de Direitos. Visita técnica realizada em 08/04/2025 pela Secretaria Municipal de Assistência Social.',
      status: 'Concluído',
      fileUrl: './assets/docs/cneas-suas-adpc.pdf',
      fileName: 'CNEAS-SUAS-ADPC.pdf',
      createdAt: '2026-07-02T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-lei-municipal',
      title: 'Utilidade Pública Municipal — Lei nº 030/2005 (de 03/08/2005)',
      category: 'Documentos institucionais',
      year: 2005,
      source: 'Município de Porto Real do Colégio – AL',
      summary: 'Lei sancionada em 03/08/2005 pelo Prefeito Eraldo Cavante Silva. Reconhece a ADPC (fundada em 02/05/2004, registro nº 1.059 no Cartório do Único Ofício) como de Utilidade Pública Municipal.',
      status: 'Vigente',
      fileUrl: './assets/docs/utilidade-publica-municipal-estadual-adpc.pdf',
      fileName: 'Utilidade-Publica-Municipal-Estadual-ADPC.pdf',
      createdAt: '2005-08-03T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-lei-estadual',
      title: 'Utilidade Pública Estadual — Lei nº 6.740/2006 (DOE-AL 05/07/2006)',
      category: 'Documentos institucionais',
      year: 2006,
      source: 'Governo do Estado de Alagoas · Diário Oficial',
      summary: 'Lei Estadual nº 6.740, de 04/07/2006, publicada no Diário Oficial do Estado de Alagoas em 05/07/2006 (Ano XCIV, nº 124), assinada pelo Governador Luís Abílio de Sousa Neto.',
      status: 'Vigente',
      fileUrl: './assets/docs/utilidade-publica-municipal-estadual-adpc.pdf',
      fileName: 'Utilidade-Publica-Municipal-Estadual-ADPC.pdf',
      createdAt: '2006-07-05T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-ata-eleicao-2025',
      title: 'Ata de Eleição e Posse — Diretoria Executiva e Conselho Fiscal (2025–2027)',
      category: 'Documentos institucionais',
      year: 2025,
      source: 'Assembleia Geral Ordinária · Cartório do Único Ofício',
      summary: 'Assembleia Geral Ordinária de 17/05/2025 (registro nº 112, Livro 3, fls. 139, em 05/08/2025). Diretoria: Pedro de Castro Neri Júnior (Presidente), Claudete Bezerra da Silva (Vice-Presidente), Luís Lindebergue Barros da Silva (Tesoureiro) e Emerson Ferreira Leite (Secretário). Conselho Fiscal: Daniela Ramos Fortes, Djalma Santos de Castro e Cintia Santos de Castro Ferreira.',
      status: 'Vigente',
      fileUrl: './assets/docs/ata-eleicao-posse-2025-2027-adpc.pdf',
      fileName: 'Ata-Eleicao-Posse-ADPC-2025-2027.pdf',
      createdAt: '2025-08-05T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-estatuto-social-2026',
      title: 'Estatuto Social e Primeira Alteração Estatutária (Lei nº 13.019/2014)',
      category: 'Documentos institucionais',
      year: 2026,
      source: 'Assembleia Geral Extraordinária · Cartório do Único Ofício',
      summary: 'Estatuto Social consolidado da ADPC com Primeira Alteração Estatutária aprovada em Assembleia Geral Extraordinária de 24/04/2026 (adequação à Lei nº 13.019/2014), registrada no Cartório do Único Ofício de Porto Real do Colégio – AL em 20/05/2026 (Livro 4 / Averbação AV.1/147).',
      status: 'Vigente',
      fileUrl: './assets/docs/estatuto-social-alteracao-2026-adpc.pdf',
      fileName: 'Estatuto-Social-ADPC-2026.pdf',
      createdAt: '2026-05-20T00:00:00.000Z',
      isSeed: true,
    },
    {
      id: 'seed-form-oficial',
      title: 'Formulário Oficial de Inscrição — Bom na Escola, Bom de Bola',
      category: 'Relatórios de atividades',
      year: 2026,
      source: 'Projeto Bom na Escola, Bom de Bola',
      summary: 'Modelo oficial da ficha de matrícula de atletas (5 a 14 anos) contendo dados escolares, saúde, uniforme e documentação exigida.',
      status: 'Publicado',
      fileUrl: './assets/docs/formulario-bom-na-escola-bom-de-bola.pdf',
      fileName: 'Formulario-Inscricao-ADPC.pdf',
      createdAt: '2026-01-15T00:00:00.000Z',
      isSeed: true,
    },
  ];

  const SEED_USERS = [
    {
      id: 'USR-MASTER-DANIEL',
      name: 'Daniél Santtos',
      cpf: '',
      cpfHash: 'fb14c683fdf53f4654ac225c6e9fceb691500587892ab1daeccf38b86168c7ea',
      cpfMasked: '***.***.***-21',
      role: 'master',
      passwordHash: null,
      needsPasswordSetup: true,
      isSeed: true,
      createdAt: '2026-12-22T00:00:00.000Z',
    },
    {
      id: 'USR-PRES-DJALMA',
      name: 'Djalma Santos de Castro',
      cpf: '',
      cpfHash: '31f3f5ad6cd69477fa22ae578ae9e1a2dbf86f49d4293e6b618836eb0914305d',
      cpfMasked: '***.***.***-91',
      role: 'presidente',
      passwordHash: null,
      needsPasswordSetup: true,
      isSeed: true,
      createdAt: '2026-12-22T00:00:00.000Z',
    },
  ];

  let dbPromise = null;

  const openDB = () => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_REGS)) db.createObjectStore(STORE_REGS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_USERS)) db.createObjectStore(STORE_USERS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_LOGS)) db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  };

  const tx = async (storeName, mode, fn) => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      const result = fn(store);
      transaction.oncomplete = () => resolve(result?.result ?? result);
      transaction.onerror = () => reject(transaction.error);
    });
  };

  const getDeletedSeeds = () => {
    try {
      const arr = JSON.parse(localStorage.getItem(DELETED_SEEDS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const markSeedDeleted = (id) => {
    const list = new Set(getDeletedSeeds());
    list.add(id);
    localStorage.setItem(DELETED_SEEDS_KEY, JSON.stringify(Array.from(list)));
  };

  const ALLOWED_DATA_MIMES = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  const isSafeFileUrl = (url) => {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (/^\.\/assets\/(docs\/)?[a-zA-Z0-9._-]+\.(pdf|png|jpg|jpeg|webp|csv|xlsx)$/i.test(trimmed)) {
      return true;
    }
    if (/^(https:\/\/adpc\.social\/|\.?\/)api\/index\.php\?action=file&scope=(public|private)&name=[a-zA-Z0-9._%-]+(&token=[a-f0-9]+)?$/i.test(trimmed)) {
      return true;
    }
    if (trimmed.startsWith('data:')) {
      const m = trimmed.match(/^data:([a-z0-9.+\/-]+);base64,/i);
      return Boolean(m && ALLOWED_DATA_MIMES.includes(m[1].toLowerCase()));
    }
    return false;
  };

  const isValidCPFDigits = (cpf) => {
    const d = String(cpf || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i += 1) sum += parseInt(d[i], 10) * (10 - i);
    let d1 = (sum * 10) % 11;
    if (d1 === 10) d1 = 0;
    if (d1 !== parseInt(d[9], 10)) return false;
    sum = 0;
    for (let i = 0; i < 10; i += 1) sum += parseInt(d[i], 10) * (11 - i);
    let d2 = (sum * 10) % 11;
    if (d2 === 10) d2 = 0;
    return d2 === parseInt(d[10], 10);
  };

  const getAllDocsRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_DOCS, 'readonly').objectStore(STORE_DOCS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  };

  const ensureSeedLocal = async () => {
    const existing = await getAllDocsRaw();
    const deleted = new Set(getDeletedSeeds());
    const byId = new Map(existing.map((d) => [d.id, d]));
    for (const doc of SEED_DOCS) {
      if (deleted.has(doc.id)) continue;
      const cur = byId.get(doc.id);
      if (!cur || (cur.isSeed && (!cur.fileUrl || cur.title.includes('1740/2006') || cur.title.includes('30/2005')))) {
        await tx(STORE_DOCS, 'readwrite', (s) => s.put(doc));
      }
    }
  };

  const getAllRegsRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_REGS, 'readonly').objectStore(STORE_REGS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  };

  const getAllUsersRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_USERS, 'readonly').objectStore(STORE_USERS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  };

  const ensureSeedUsersLocal = async () => {
    const existing = await getAllUsersRaw();
    for (const seed of SEED_USERS) {
      const hasSameRole = existing.some((u) => u.id === seed.id || u.role === seed.role);
      if (!hasSameRole) {
        await tx(STORE_USERS, 'readwrite', (s) => s.put(seed));
      }
    }
  };

  const hashLocal = async (str) => {
    const data = new TextEncoder().encode(str);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };

  /* ------------------------------------------------------------------------
     Unified Public + Admin API (Server-First, Local-Fallback)
     ------------------------------------------------------------------------ */
  const getPublicState = async () => {
    if (await checkServer()) {
      return apiRequest('public_state');
    }
    await ensureSeedLocal();
    await ensureSeedUsersLocal();
    const [docs, regs, users] = await Promise.all([getAllDocsRaw(), getAllRegsRaw(), getAllUsersRaw()]);
    docs.sort((a, b) => (b.year - a.year) || String(b.createdAt).localeCompare(String(a.createdAt)));
    let pixConfig = { ...DEFAULT_PIX_CONFIG };
    try {
      const parsed = JSON.parse(localStorage.getItem(PIX_CONFIG_KEY) || '{}');
      pixConfig = {
        pixKey: parsed.pixKey || DEFAULT_PIX_CONFIG.pixKey,
        bankInfo: parsed.bankInfo || DEFAULT_PIX_CONFIG.bankInfo,
        qrUrl: parsed.qrDataUrl || parsed.qrUrl || DEFAULT_PIX_CONFIG.qrUrl,
      };
    } catch { /* defaults */ }
    return {
      documents: docs,
      pixConfig,
      hasMaster: users.some((u) => u.role === 'master'),
      stats: { docsCount: docs.length, regsCount: regs.length },
    };
  };

  const getAllDocs = async () => {
    const st = await getPublicState();
    return st.documents || [];
  };

  const saveDoc = async (doc) => {
    if (await checkServer()) {
      const res = await apiRequest('doc_save', { method: 'POST', body: doc, auth: true });
      return res.document;
    }
    const existingList = await getAllDocsRaw();
    const prev = doc.id ? existingList.find((d) => d.id === doc.id) : null;
    const safeFileUrl = isSafeFileUrl(doc.fileUrl) ? doc.fileUrl.trim() : (prev?.fileUrl || '');
    const safeFileDataUrl = isSafeFileUrl(doc.fileDataUrl) ? doc.fileDataUrl.trim() : (prev?.fileDataUrl || '');
    const record = {
      id: String(doc.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
      title: String(doc.title || '').trim().slice(0, 200),
      category: String(doc.category || 'Documentos institucionais').slice(0, 80),
      year: Math.min(2099, Math.max(2004, Number(doc.year) || new Date().getFullYear())),
      source: String(doc.source || 'ADPC').trim().slice(0, 120),
      summary: String(doc.summary || '').trim().slice(0, 1000),
      status: prev ? 'Atualizado' : String(doc.status || 'Publicado').slice(0, 40),
      fileUrl: safeFileDataUrl ? '' : safeFileUrl,
      fileDataUrl: safeFileDataUrl,
      fileName: String(doc.fileName || prev?.fileName || '').replace(/[^\w.\-\s]/g, '').slice(0, 120),
      fileType: String(doc.fileType || prev?.fileType || '').slice(0, 100),
      createdAt: prev?.createdAt || doc.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSeed: Boolean(prev?.isSeed || doc.isSeed),
    };
    await tx(STORE_DOCS, 'readwrite', (s) => s.put(record));
    return record;
  };

  const deleteDoc = async (id) => {
    if (await checkServer()) {
      await apiRequest('doc_delete', { method: 'POST', body: { id }, auth: true });
      return;
    }
    markSeedDeleted(id);
    await tx(STORE_DOCS, 'readwrite', (s) => s.delete(id));
  };

  const saveRegistration = async (data) => {
    if (await checkServer()) {
      return apiRequest('register', { method: 'POST', body: data });
    }
    const cleanCpf = String(data.cpf || '').replace(/\D/g, '');
    if (!isValidCPFDigits(cleanCpf)) {
      throw new Error('CPF do aluno inválido.');
    }
    const all = await getAllRegsRaw();
    const normName = String(data.atleta || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const existing = all.find((r) => {
      const rCpf = String(r.cpf || '').replace(/\D/g, '');
      const rName = String(r.atleta || '').trim().toLowerCase().replace(/\s+/g, ' ');
      return (rCpf && rCpf === cleanCpf) || (normName && data.nascimento && rName === normName && r.nascimento === data.nascimento);
    });
    if (existing) {
      return { duplicate: true, record: existing, existing };
    }
    const year = new Date().getFullYear();
    const maxSeq = all.reduce((max, r) => {
      const m = String(r.protocol || '').match(new RegExp(`^ADPC-${year}-(\\d{4,})$`));
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const protocol = `ADPC-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
    const record = {
      id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      protocol,
      createdAt: new Date().toISOString(),
      ...data,
    };
    await tx(STORE_REGS, 'readwrite', (s) => s.put(record));
    return { duplicate: false, record };
  };

  const updateRegistration = async (data) => {
    if (await checkServer()) {
      const res = await apiRequest('reg_update', { method: 'POST', body: data, auth: true });
      return res.record;
    }
    const all = await getAllRegsRaw();
    const cur = all.find((r) => r.id === data.id);
    if (!cur) throw new Error('Inscrição não encontrada.');
    const updated = { ...cur, ...data, updatedAt: new Date().toISOString() };
    await tx(STORE_REGS, 'readwrite', (s) => s.put(updated));
    return updated;
  };

  const deleteRegistration = async (id) => {
    if (await checkServer()) {
      await apiRequest('reg_delete', { method: 'POST', body: { id }, auth: true });
      return;
    }
    await tx(STORE_REGS, 'readwrite', (s) => s.delete(id));
  };

  const clearRegistrations = async () => {
    if (await checkServer()) {
      await apiRequest('reg_clear', { method: 'POST', body: {}, auth: true });
      return;
    }
    await tx(STORE_REGS, 'readwrite', (s) => s.clear());
  };

  const authLogin = async ({ cpf, password }) => {
    if (await checkServer()) {
      const res = await apiRequest('auth_login', {
        method: 'POST',
        body: { cpf, password },
      });
      setAuthToken(res.token);
      return res.user;
    }
    await ensureSeedUsersLocal();
    const cleanCpf = String(cpf || '').replace(/\D/g, '');
    if (!isValidCPFDigits(cleanCpf)) throw new Error('CPF inválido.');
    const users = await getAllUsersRaw();
    const cpfHash = await hashLocal(`ADPC-CPF-2026:${cleanCpf}`);
    const passHash = await hashLocal(`ADPC-AUTH-2026:${cleanCpf}:${password}`);
    const found = users.find((u) => (u.cpf && u.cpf === cleanCpf) || (u.cpfHash && u.cpfHash === cpfHash));
    if (!found) throw new Error('CPF ou senha incorretos.');
    if (found.needsPasswordSetup) {
      if (password.length < 8) {
        throw new Error(`Primeiro acesso de ${found.name}: defina uma senha particular com no mínimo 8 caracteres e clique em Entrar no Painel.`);
      }
      const updated = {
        ...found,
        cpf: cleanCpf,
        cpfHash,
        cpfMasked: cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.***.***-$4'),
        passwordHash: passHash,
        needsPasswordSetup: false,
      };
      await tx(STORE_USERS, 'readwrite', (s) => s.put(updated));
      return updated;
    }
    if (found.passwordHash !== passHash) throw new Error('CPF ou senha incorretos.');
    return found;
  };

  const authLogout = async () => {
    if (await checkServer()) {
      try {
        await apiRequest('auth_logout', { method: 'POST', body: {}, auth: true });
      } catch { /* ignore */ }
    }
    setAuthToken('');
  };

  const getAdminState = async () => {
    if (await checkServer()) {
      return apiRequest('admin_state', { method: 'GET', auth: true });
    }
    await ensureSeedLocal();
    await ensureSeedUsersLocal();
    const [documents, registrations, users] = await Promise.all([
      getAllDocsRaw(),
      getAllRegsRaw(),
      getAllUsersRaw(),
    ]);
    documents.sort((a, b) => (b.year - a.year) || String(b.createdAt).localeCompare(String(a.createdAt)));
    registrations.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const st = await getPublicState();
    return {
      documents,
      registrations,
      users,
      logs: [],
      pixConfig: st.pixConfig,
      maxUsers: MAX_USERS,
    };
  };

  const saveUser = async ({ name, cpf, role, password }) => {
    if (await checkServer()) {
      const res = await apiRequest('user_save', {
        method: 'POST',
        body: { name, cpf, role, password },
        auth: true,
      });
      return res.user;
    }
    const cleanCpf = String(cpf || '').replace(/\D/g, '');
    if (!isValidCPFDigits(cleanCpf)) throw new Error('CPF inválido.');
    const all = await getAllUsersRaw();
    if (all.length >= MAX_USERS) throw new Error(`Limite máximo de ${MAX_USERS} usuários autorizados atingido.`);
    const cpfHash = await hashLocal(`ADPC-CPF-2026:${cleanCpf}`);
    if (all.some((u) => u.cpf === cleanCpf || u.cpfHash === cpfHash)) {
      throw new Error('Já existe um gestor cadastrado com este CPF.');
    }
    if (role === 'presidente' && all.some((u) => u.role === 'presidente')) {
      throw new Error('Só é permitido 1 usuário com perfil Presidente.');
    }
    const passwordHash = await hashLocal(`ADPC-AUTH-2026:${cleanCpf}:${password}`);
    const record = {
      id: `USR-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      name: String(name || '').trim().slice(0, 100),
      cpf: cleanCpf,
      cpfHash,
      cpfMasked: cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.***.***-$4'),
      role,
      passwordHash,
      needsPasswordSetup: false,
      createdAt: new Date().toISOString(),
    };
    await tx(STORE_USERS, 'readwrite', (s) => s.put(record));
    return record;
  };

  const updateUser = async ({ id, name, role, password }) => {
    if (await checkServer()) {
      const res = await apiRequest('user_update', {
        method: 'POST',
        body: { id, name, role, password },
        auth: true,
      });
      return res.user;
    }
    const all = await getAllUsersRaw();
    const cur = all.find((u) => u.id === id);
    if (!cur) throw new Error('Usuário não encontrado.');
    const updated = { ...cur, name, role };
    if (password && password.length >= 8 && cur.cpf) {
      updated.passwordHash = await hashLocal(`ADPC-AUTH-2026:${cur.cpf}:${password}`);
      updated.needsPasswordSetup = false;
    }
    await tx(STORE_USERS, 'readwrite', (s) => s.put(updated));
    return updated;
  };

  const deleteUser = async (id) => {
    if (await checkServer()) {
      await apiRequest('user_delete', { method: 'POST', body: { id }, auth: true });
      return;
    }
    await tx(STORE_USERS, 'readwrite', (s) => s.delete(id));
  };

  const savePixConfig = async ({ pixKey, bankInfo, qrDataUrl }) => {
    if (await checkServer()) {
      const res = await apiRequest('pix_save', {
        method: 'POST',
        body: { pixKey, bankInfo, qrDataUrl },
        auth: true,
      });
      return res.pixConfig;
    }
    const prev = (await getPublicState()).pixConfig;
    const nextCfg = {
      pixKey: pixKey || DEFAULT_PIX_CONFIG.pixKey,
      bankInfo: bankInfo || DEFAULT_PIX_CONFIG.bankInfo,
      qrUrl: qrDataUrl || prev.qrUrl || DEFAULT_PIX_CONFIG.qrUrl,
      qrDataUrl: qrDataUrl || '',
    };
    localStorage.setItem(PIX_CONFIG_KEY, JSON.stringify(nextCfg));
    return nextCfg;
  };

  const exportBackupJSON = async () => {
    if (await checkServer()) {
      const data = await apiRequest('backup_export', { method: 'GET', auth: true });
      return JSON.stringify(data, null, 2);
    }
    const [documents, registrations] = await Promise.all([getAllDocsRaw(), getAllRegsRaw()]);
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        organization: 'Associação Desportiva Porto Colegiense (ADPC)',
        cnpj: '07.359.564/0001-64',
        documents,
        registrations,
      },
      null,
      2
    );
  };

  const importBackupJSON = async (jsonText) => {
    if (typeof jsonText !== 'string' || jsonText.length > 25 * 1024 * 1024) {
      throw new Error('Backup excede o tamanho permitido.');
    }
    const parsed = JSON.parse(jsonText);
    if (await checkServer()) {
      await apiRequest('backup_import', { method: 'POST', body: parsed, auth: true });
      return;
    }
    if (Array.isArray(parsed.documents)) {
      for (const doc of parsed.documents.slice(0, 500)) {
        if (doc && doc.id && doc.title) await saveDoc(doc);
      }
    }
    if (Array.isArray(parsed.registrations)) {
      for (const reg of parsed.registrations.slice(0, 2000)) {
        if (reg && typeof reg.id === 'string') {
          await tx(STORE_REGS, 'readwrite', (s) => s.put(reg));
        }
      }
    }
  };

  return {
    MAX_USERS,
    DEFAULT_PIX_CONFIG,
    checkServer,
    isServerMode,
    setAuthToken,
    getAuthToken,
    isSafeFileUrl,
    isValidCPFDigits,
    getPublicState,
    getAllDocs,
    saveDoc,
    deleteDoc,
    saveRegistration,
    updateRegistration,
    deleteRegistration,
    clearRegistrations,
    authLogin,
    authLogout,
    getAdminState,
    saveUser,
    updateUser,
    deleteUser,
    savePixConfig,
    exportBackupJSON,
    importBackupJSON,
  };
})();
