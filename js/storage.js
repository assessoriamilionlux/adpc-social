/* ==========================================================================
   ADPC — Ambiente de Armazenamento Local Persistente (IndexedDB)
   Armazena Documentos da Transparência (com arquivos reais) e Inscrições
   ========================================================================== */

window.ADPCStorage = (() => {
  'use strict';

  const DB_NAME = 'adpc_portal_db';
  const DB_VERSION = 6;
  const STORE_DOCS = 'documents';
  const STORE_REGS = 'registrations';
  const STORE_USERS = 'users';
  const STORE_LOGS = 'access_logs';
  const MAX_USERS = 10;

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

  let dbPromise = null;

  const openDB = () => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_REGS)) {
          db.createObjectStore(STORE_REGS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_USERS)) {
          db.createObjectStore(STORE_USERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_LOGS)) {
          db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
        }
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

  const ensureSeed = async () => {
    const existing = await getAllDocsRaw();
    const byId = new Map(existing.map((d) => [d.id, d]));
    for (const doc of SEED_DOCS) {
      const cur = byId.get(doc.id);
      if (!cur || (cur.isSeed && cur.fileUrl !== doc.fileUrl) || (cur.isSeed && cur.title !== doc.title)) {
        await tx(STORE_DOCS, 'readwrite', (s) => s.put(doc));
      }
    }
  };

  const getAllDocsRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_DOCS, 'readonly').objectStore(STORE_DOCS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  };

  const getAllDocs = async () => {
    await ensureSeed();
    const list = await getAllDocsRaw();
    return list.sort((a, b) => (b.year - a.year) || String(b.createdAt).localeCompare(String(a.createdAt)));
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
    if (/^\.\/assets\/docs\/[a-zA-Z0-9._-]+\.(pdf|png|jpg|jpeg|csv|xlsx)$/i.test(trimmed)) {
      return true;
    }
    if (trimmed.startsWith('data:')) {
      const m = trimmed.match(/^data:([a-z0-9.+\/-]+);base64,/i);
      return Boolean(m && ALLOWED_DATA_MIMES.includes(m[1].toLowerCase()));
    }
    return false;
  };

  const saveDoc = async (doc) => {
    const safeFileUrl = isSafeFileUrl(doc.fileUrl) ? doc.fileUrl.trim() : '';
    const safeFileDataUrl = isSafeFileUrl(doc.fileDataUrl) ? doc.fileDataUrl.trim() : '';
    const record = {
      id: String(doc.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
      title: String(doc.title || '').trim().slice(0, 200),
      category: String(doc.category || 'Documentos institucionais').slice(0, 80),
      year: Math.min(2099, Math.max(2004, Number(doc.year) || new Date().getFullYear())),
      source: String(doc.source || 'ADPC').trim().slice(0, 120),
      summary: String(doc.summary || '').trim().slice(0, 1000),
      status: String(doc.status || 'Publicado').slice(0, 40),
      fileUrl: safeFileUrl,
      fileDataUrl: safeFileDataUrl,
      fileName: String(doc.fileName || '').replace(/[^\w.\-\s]/g, '').slice(0, 120),
      fileType: String(doc.fileType || '').slice(0, 100),
      createdAt: doc.createdAt || new Date().toISOString(),
      isSeed: Boolean(doc.isSeed),
    };
    await tx(STORE_DOCS, 'readwrite', (s) => s.put(record));
    return record;
  };

  const deleteDoc = async (id) => {
    await tx(STORE_DOCS, 'readwrite', (s) => s.delete(id));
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

  let sanitizedOnce = false;
  const sanitizeLegacyRegistrations = async () => {
    if (sanitizedOnce) return;
    sanitizedOnce = true;
    const all = await getAllRegistrationsRaw();
    const seenCpfs = new Set();
    for (const r of all) {
      const cleanCpf = String(r.cpf || '').replace(/\D/g, '');
      if (!isValidCPFDigits(cleanCpf) || seenCpfs.has(cleanCpf)) {
        await tx(STORE_REGS, 'readwrite', (s) => s.delete(r.id));
      } else {
        seenCpfs.add(cleanCpf);
      }
    }
  };

  const getAllRegistrationsRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_REGS, 'readonly').objectStore(STORE_REGS).getAll();
      req.onsuccess = () => {
        const list = req.result || [];
        list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  };

  const getAllRegistrations = async () => {
    await sanitizeLegacyRegistrations();
    return getAllRegistrationsRaw();
  };

  const findDuplicateRegistration = async (data) => {
    const cleanCpf = String(data.cpf || '').replace(/\D/g, '');
    const normName = String(data.atleta || '').trim().toLowerCase();
    const dob = String(data.nascimento || '').trim();
    const all = await getAllRegistrations();
    return (
      all.find((r) => {
        const rCpf = String(r.cpf || '').replace(/\D/g, '');
        if (cleanCpf && rCpf === cleanCpf) return true;
        const rName = String(r.atleta || '').trim().toLowerCase();
        const rDob = String(r.nascimento || '').trim();
        return Boolean(normName && dob && rName === normName && rDob === dob);
      }) || null
    );
  };

  const saveRegistration = async (data) => {
    if (!isValidCPFDigits(data.cpf)) {
      throw new Error('CPF do aluno inválido.');
    }
    const existing = await findDuplicateRegistration(data);
    if (existing) {
      return { duplicate: true, record: existing };
    }

    const all = await getAllRegistrations();
    const used = new Set(all.map((r) => r.protocol));
    const year = new Date().getFullYear();
    let seq = all.length + 1;
    let protocol = `ADPC-${year}-${String(seq).padStart(4, '0')}`;
    while (used.has(protocol)) {
      seq += 1;
      protocol = `ADPC-${year}-${String(seq).padStart(4, '0')}`;
    }

    const record = {
      id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      protocol,
      createdAt: new Date().toISOString(),
      ...data,
    };
    await tx(STORE_REGS, 'readwrite', (s) => s.put(record));
    return { duplicate: false, record };
  };

  const clearRegistrations = async () => {
    await tx(STORE_REGS, 'readwrite', (s) => s.clear());
  };

  const SEED_USERS = [
    {
      id: 'USR-PRES-DJALMA',
      name: 'Djalma Santos de Castro',
      cpfHash: '31f3f5ad6cd69477fa22ae578ae9e1a2dbf86f49d4293e6b618836eb0914305d',
      cpfMasked: '***.***.***-91',
      role: 'presidente',
      passwordHash: null,
      needsPasswordSetup: true,
      isSeed: true,
      createdAt: '2026-12-22T00:00:00.000Z',
    },
  ];

  /* Users (RBAC — Max 10) & Access Logs (Master Audit) */
  const getAllUsersRaw = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_USERS, 'readonly').objectStore(STORE_USERS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  };

  const ensureSeedUsers = async () => {
    const existing = await getAllUsersRaw();
    for (const seed of SEED_USERS) {
      const hasSameId = existing.some((u) => u.id === seed.id);
      const hasSameHash = existing.some((u) => u.cpfHash && u.cpfHash === seed.cpfHash);
      const hasSameRole = seed.role === 'presidente' && existing.some((u) => u.role === 'presidente');
      if (!hasSameId && !hasSameHash && !hasSameRole) {
        await tx(STORE_USERS, 'readwrite', (s) => s.put(seed));
      }
    }
  };

  const getAllUsers = async () => {
    await ensureSeedUsers();
    return getAllUsersRaw();
  };

  const saveUser = async (user) => {
    const cleanCpf = String(user.cpf || '').replace(/\D/g, '');
    if (!isValidCPFDigits(cleanCpf)) {
      throw new Error('CPF inválido.');
    }
    const all = await getAllUsers();
    const existing = all.find((u) => u.id === user.id);
    if (!existing && all.length >= MAX_USERS) {
      throw new Error('Limite máximo de 10 usuários autorizados atingido.');
    }
    if (all.some((u) => ((u.cpf && u.cpf === cleanCpf) || (u.cpfHash && user.cpfHash && u.cpfHash === user.cpfHash)) && u.id !== user.id)) {
      throw new Error('Já existe um gestor cadastrado com este CPF.');
    }
    if (user.role === 'master' && all.some((u) => u.role === 'master' && u.id !== user.id)) {
      throw new Error('Só é permitido 1 usuário Master Developer.');
    }
    if (user.role === 'presidente' && all.some((u) => u.role === 'presidente' && u.id !== user.id)) {
      throw new Error('Só é permitido 1 usuário com perfil Presidente.');
    }
    const record = {
      id: user.id || `USR-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      name: String(user.name || '').trim().slice(0, 100),
      cpf: cleanCpf,
      cpfHash: user.cpfHash || existing?.cpfHash || '',
      cpfMasked: cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.***.***-$4'),
      role: user.role,
      passwordHash: user.passwordHash,
      needsPasswordSetup: Boolean(user.needsPasswordSetup),
      isSeed: Boolean(existing?.isSeed || user.isSeed),
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    await tx(STORE_USERS, 'readwrite', (s) => s.put(record));
    return record;
  };

  const deleteUser = async (id) => {
    await tx(STORE_USERS, 'readwrite', (s) => s.delete(id));
  };

  const addAccessLog = async (entry) => {
    const record = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      userId: entry.userId || 'N/A',
      userName: entry.userName || 'Desconhecido',
      cpf: entry.cpf || '',
      role: entry.role || '',
      action: entry.action || 'LOGIN',
      ip: entry.ip || 'indisponível',
      userAgent: String(entry.userAgent || navigator.userAgent || '').slice(0, 180),
    };
    await tx(STORE_LOGS, 'readwrite', (s) => s.put(record));
    return record;
  };

  const getAllAccessLogs = async () => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE_LOGS, 'readonly').objectStore(STORE_LOGS).getAll();
      req.onsuccess = () => {
        const list = req.result || [];
        list.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  };

  const deleteRegistration = async (id) => {
    await tx(STORE_REGS, 'readwrite', (s) => s.delete(id));
  };

  const exportBackupJSON = async () => {
    const [documents, registrations] = await Promise.all([getAllDocs(), getAllRegistrations()]);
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
    if (Array.isArray(parsed.documents)) {
      for (const doc of parsed.documents.slice(0, 500)) {
        if (doc && doc.id && doc.title) {
          await saveDoc(doc);
        }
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
    isSafeFileUrl,
    isValidCPFDigits,
    MAX_USERS,
    getAllDocs,
    saveDoc,
    deleteDoc,
    getAllRegistrations,
    findDuplicateRegistration,
    saveRegistration,
    deleteRegistration,
    clearRegistrations,
    getAllUsers,
    saveUser,
    deleteUser,
    addAccessLog,
    getAllAccessLogs,
    exportBackupJSON,
    importBackupJSON,
  };
})();
