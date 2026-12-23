/* ==========================================================================
   ADPC — Associação Desportiva Porto Colegiense
   Interactive Modules, Official Print Sheet & Persistent Storage Integration
   ========================================================================== */

(() => {
  'use strict';

  const WHATSAPP_NUMBER = '5579996402779';
  const DEFAULT_PIX_CNPJ = '07.359.564/0001-64';
  const PASSWORD_SALT = 'ADPC-2004-RBAC-v1::';

  const ROLE_LABELS = {
    master: 'Master Developer',
    presidente: 'Presidente',
    secretario: 'Secretário(a)',
    tesoureiro: 'Tesoureiro(a)',
    fiscal: 'Fiscal',
  };

  const hashPassword = async (cpfDigits, password) => {
    const data = new TextEncoder().encode(`${PASSWORD_SALT}${cpfDigits}:${password}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };

  const fetchClientIp = async () => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch('https://api.ipify.org?format=json', { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const j = await res.json();
        return j.ip || 'indisponível';
      }
    } catch {
      // Offline or blocked
    }
    return 'local / indisponível';
  };

  const sanitizeCsvCell = (value) => {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const formatDateBR = (isoDate) => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '____/____/________';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}/${y}`;
  };

  const isValidCPF = (rawCpf) => {
    const cpf = String(rawCpf || '').replace(/\D/g, '');
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i += 1) sum += parseInt(cpf[i], 10) * (10 - i);
    let d1 = (sum * 10) % 11;
    if (d1 === 10) d1 = 0;
    if (d1 !== parseInt(cpf[9], 10)) return false;
    sum = 0;
    for (let i = 0; i < 10; i += 1) sum += parseInt(cpf[i], 10) * (11 - i);
    let d2 = (sum * 10) % 11;
    if (d2 === 10) d2 = 0;
    return d2 === parseInt(cpf[10], 10);
  };

  const resizePhotoToDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler foto'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Imagem inválida'));
        img.onload = () => {
          const maxW = 300;
          const maxH = 400;
          const scale = Math.min(maxW / img.width, maxH / img.height, 1);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  /* ------------------------------------------------------------------------
     1. Sticky Header & Mobile Navigation
     ------------------------------------------------------------------------ */
  const header = document.getElementById('site-header');
  const menuToggle = document.getElementById('menu-toggle');
  const primaryNav = document.getElementById('primary-nav');

  const onScroll = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 16);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (menuToggle && primaryNav) {
    const closeNav = () => {
      primaryNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
    };

    menuToggle.addEventListener('click', () => {
      const expanded = primaryNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(expanded));
    });

    primaryNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && primaryNav.classList.contains('is-open')) {
        closeNav();
        menuToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Interactive Tactical Arena ("Campo de Sonhos" — 4 Pillars)
     ------------------------------------------------------------------------ */
  const PILLARS = {
    escola: {
      kicker: 'PILAR 01 • EDUCAÇÃO',
      title: 'Primeiro aluno.<br />Depois atleta.',
      desc: 'Para entrar em campo, é preciso estar matriculado e manter frequência e bom desempenho escolar. A bola é o incentivo para os estudos.',
      tag: 'BOM NA ESCOLA, BOM DE BOLA',
      h1: { cx: 170, cy: 145 },
      h2: { cx: 445, cy: 285 },
    },
    inclusao: {
      kicker: 'PILAR 02 • INCLUSÃO',
      title: 'Esporte para<br />meninos e meninas.',
      desc: 'Acolhemos crianças e adolescentes de 5 a 14 anos com respeito às diferenças, atenção à saúde e convivência comunitária saudável.',
      tag: 'ACOLHIMENTO & RESPEITO',
      h1: { cx: 300, cy: 210 },
      h2: { cx: 150, cy: 295 },
    },
    disciplina: {
      kicker: 'PILAR 03 • DISCIPLINA',
      title: 'Valores dentro e<br />fora das 4 linhas.',
      desc: 'Pontualidade, trabalho em equipe, saber vencer e saber aprender com as derrotas formam a base esportiva e humana da ADPC.',
      tag: 'COOPERAÇÃO & COMPROMISSO',
      h1: { cx: 445, cy: 145 },
      h2: { cx: 185, cy: 270 },
    },
    cidadania: {
      kicker: 'PILAR 04 • CIDADANIA',
      title: 'Orgulho do<br />Velho Chico.',
      desc: 'Desde 2004 em Porto Real do Colégio, fortalecendo laços familiares e abrindo horizontes às margens do Rio São Francisco.',
      tag: 'UTILIDADE PÚBLICA · ALAGOAS',
      h1: { cx: 300, cy: 130 },
      h2: { cx: 300, cy: 300 },
    },
  };

  const pillarButtons = document.querySelectorAll('[data-pillar]');
  const arenaKicker = document.getElementById('arena-kicker');
  const arenaTitle = document.getElementById('arena-title');
  const arenaDesc = document.getElementById('arena-desc');
  const arenaTag = document.getElementById('arena-tag');
  const heat1 = document.getElementById('heat-zone-1');
  const heat2 = document.getElementById('heat-zone-2');

  pillarButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-pillar');
      const data = PILLARS[key];
      if (!data) return;

      pillarButtons.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      if (arenaKicker) arenaKicker.textContent = data.kicker;
      if (arenaTitle) arenaTitle.innerHTML = data.title;
      if (arenaDesc) arenaDesc.textContent = data.desc;
      if (arenaTag) arenaTag.textContent = data.tag;
      if (heat1) {
        heat1.setAttribute('cx', String(data.h1.cx));
        heat1.setAttribute('cy', String(data.h1.cy));
      }
      if (heat2) {
        heat2.setAttribute('cx', String(data.h2.cx));
        heat2.setAttribute('cy', String(data.h2.cy));
      }
    });
  });

  /* ------------------------------------------------------------------------
     3. Athlete Journey Simulator (5–14 Years)
     ------------------------------------------------------------------------ */
  const STAGES = {
    iniciacao: {
      tag: 'Sub-7 · 5 a 7 anos',
      heading: 'Iniciação, Coordenação e Alegria de Jogar',
      text: 'Primeiro contato com a bola e com o grupo. Trabalhamos coordenação motora, regras simples de convivência e o gosto pelo esporte desde cedo.',
      items: [
        'Exercícios lúdicos de coordenação motora e domínio básico',
        'Convivência entre meninos e meninas em ambiente acolhedor',
        'Apoio à rotina escolar desde os primeiros anos',
      ],
      age: '5 a 7 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    fundamentos: {
      tag: 'Sub-10 · 8 a 10 anos',
      heading: 'Fundamentos Técnicos e Jogo Coletivo',
      text: 'Treino de passe, condução, noção de espaço e espírito de equipe. O aluno aprende a jogar junto e a respeitar colegas, professores e adversários.',
      items: [
        'Fundamentos técnicos no futebol de campo e no futsal',
        'Trabalho em equipe e respeito às regras do jogo',
        'Acompanhamento frequente da vida escolar',
      ],
      age: '8 a 10 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    desenvolvimento: {
      tag: 'Sub-12 · 11 a 12 anos',
      heading: 'Leitura de Jogo e Responsabilidade',
      text: 'Consolidação técnica com introdução à leitura de jogo, posicionamento coletivo e compromisso com horários, materiais e estudos.',
      items: [
        'Tomada de decisão, posicionamento e jogos educativos',
        'Estímulo à disciplina, pontualidade e autocontrole',
        'Participação nas atividades culturais e esportivas da ADPC',
      ],
      age: '11 a 12 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    formacao: {
      tag: 'Sub-14 · 13 a 14 anos',
      heading: 'Formação Cidadã e Referência na Base',
      text: 'Preparação esportiva mais completa aliada ao exemplo dentro do grupo: os atletas mais velhos ajudam a orientar os colegas das turmas menores.',
      items: [
        'Aprimoramento técnico e tático no campo e na quadra',
        'Compromisso com boas notas, respeito e postura exemplar',
        'Integração com as famílias e a comunidade colegiense',
      ],
      age: '13 a 14 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
  };

  const journeyTabs = document.querySelectorAll('[data-stage]');
  const journeyTag = document.getElementById('journey-tag');
  const journeyHeading = document.getElementById('journey-heading');
  const journeyText = document.getElementById('journey-text');
  const journeyList = document.getElementById('journey-list');
  const journeyAge = document.getElementById('journey-age');
  const journeyUnit = document.getElementById('journey-unit');

  journeyTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute('data-stage');
      const stage = STAGES[key];
      if (!stage) return;

      journeyTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      if (journeyTag) journeyTag.textContent = stage.tag;
      if (journeyHeading) journeyHeading.textContent = stage.heading;
      if (journeyText) journeyText.textContent = stage.text;
      if (journeyAge) journeyAge.textContent = stage.age;
      if (journeyUnit) journeyUnit.textContent = stage.unit;
      if (journeyList) {
        journeyList.innerHTML = stage.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
      }
    });
  });

  /* ------------------------------------------------------------------------
     4. Modalidades Filter
     ------------------------------------------------------------------------ */
  const filterPills = document.querySelectorAll('[data-filter]');
  const modalityCards = document.querySelectorAll('#modalities-grid .modality-card');

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const filter = pill.getAttribute('data-filter');
      filterPills.forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
      modalityCards.forEach((card) => {
        const cat = card.getAttribute('data-category');
        card.hidden = filter !== 'all' && cat !== filter;
      });
    });
  });

  /* ------------------------------------------------------------------------
     5. Portal da Transparência (IndexedDB + Consulta Pública + Download Real)
     ------------------------------------------------------------------------ */
  const docSearch = document.getElementById('doc-search');
  const docCat = document.getElementById('doc-cat');
  const docYear = document.getElementById('doc-year');
  const docReset = document.getElementById('doc-reset');
  const docsList = document.getElementById('docs-list');
  const kpiDocsCount = document.getElementById('kpi-docs-count');
  const kpiRegsCount = document.getElementById('kpi-regs-count');

  let cachedDocs = [];
  let cachedPixConfig = {
    pixKey: '07.359.564/0001-64',
    bankInfo: '403 - Cora SCFI · Ag. 0001 · Conta 1558175-7',
    qrUrl: './assets/qrcode-pix-adpc.jpg',
  };

  const updateTransparencyKPIs = async () => {
    if (!window.ADPCStorage) return;
    const state = await window.ADPCStorage.getPublicState();
    const docs = state.documents || [];
    cachedDocs = docs;
    if (state.pixConfig) {
      cachedPixConfig = { ...cachedPixConfig, ...state.pixConfig };
      if (typeof renderPixPublic === 'function') renderPixPublic();
    }
    if (kpiDocsCount) kpiDocsCount.textContent = String(state.stats?.docsCount ?? docs.length).padStart(2, '0');
    if (kpiRegsCount) kpiRegsCount.textContent = String(state.stats?.regsCount ?? 0).padStart(2, '0');
    renderPublicDocs();
  };

  const renderPublicDocs = () => {
    if (!docsList) return;
    const q = (docSearch?.value || '').trim().toLowerCase();
    const cat = docCat?.value || '';
    const year = (docYear?.value || '').trim();

    const filtered = cachedDocs.filter((d) => {
      const matchQ =
        !q ||
        (d.title || '').toLowerCase().includes(q) ||
        (d.summary || '').toLowerCase().includes(q) ||
        (d.source || '').toLowerCase().includes(q) ||
        (d.category || '').toLowerCase().includes(q);
      const matchCat = !cat || d.category === cat;
      const matchYear = !year || String(d.year) === year;
      return matchQ && matchCat && matchYear;
    });

    if (filtered.length === 0) {
      docsList.innerHTML = `<div class="notice-box" role="status">Nenhum documento encontrado para os filtros selecionados. A diretoria pode publicar novos documentos clicando em "Gerenciar / Publicar Documentos".</div>`;
      return;
    }

    docsList.innerHTML = filtered
      .map((d) => {
        let rawHref = d.fileDataUrl || d.fileUrl || '';
        if (
          rawHref.startsWith('./api/index.php') &&
          window.location.hostname !== 'adpc.social' &&
          window.location.hostname !== 'www.adpc.social'
        ) {
          rawHref = `https://adpc.social/${rawHref.slice(2)}`;
        }
        const href = window.ADPCStorage?.isSafeFileUrl(rawHref) ? rawHref : '';
        const actionBtn = href
          ? `<a class="btn btn--outline-dark btn--sm" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" download="${escapeHtml(d.fileName || 'documento-adpc.pdf')}">Abrir / Baixar PDF</a>`
          : '';
        return `
        <article class="doc-item">
          <div class="doc-item__info">
            <div class="doc-item__meta">
              <span class="doc-cat-pill">${escapeHtml(d.category)}</span>
              <span class="doc-year-pill">${escapeHtml(d.year)} · ${escapeHtml(d.source || 'ADPC')}</span>
            </div>
            <strong>${escapeHtml(d.title)}</strong>
            <p>${escapeHtml(d.summary)}</p>
          </div>
          <div class="doc-item__actions">
            ${actionBtn}
          </div>
        </article>`;
      })
      .join('');
  };

  if (docsList) {
    docSearch?.addEventListener('input', renderPublicDocs);
    docCat?.addEventListener('change', renderPublicDocs);
    docYear?.addEventListener('input', renderPublicDocs);
    docReset?.addEventListener('click', () => {
      if (docSearch) docSearch.value = '';
      if (docCat) docCat.value = '';
      if (docYear) docYear.value = '';
      renderPublicDocs();
    });
  }

  /* ------------------------------------------------------------------------
     6. Official Printable Athlete Sheet (With ADPC Crest & Foto 3x4 Box)
     ------------------------------------------------------------------------ */
  const printAthleteSheet = (data) => {
    const crestUrl = new URL('./assets/escudo-adpc.jpg', window.location.href).href;
    const val = (k, fallback = '________________') => {
      const v = data[k];
      if (Array.isArray(v)) return v.length ? escapeHtml(v.join(', ')) : 'Não informado';
      return v && String(v).trim() ? escapeHtml(String(v).trim()) : fallback;
    };

    const today = new Date();
    const months = [
      'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
      'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
    ];
    const dateLine = `Porto Real do Colégio – AL, ${today.getDate()} de ${months[today.getMonth()]} de ${today.getFullYear()}.`;
    const protocolHtml = data.protocol
      ? `<div class="protocol">PROTOCOLO: ${escapeHtml(data.protocol)}</div>`
      : '';

    const win = window.open('', '_blank', 'width=900,height=980');
    if (!win) {
      alert('Permita pop-ups no navegador para gerar e imprimir a ficha oficial.');
      return;
    }

    const anexoLabels = new Set((data.anexos || []).map((a) => a.label));
    const chk = (ok) => (ok ? '&#9745;' : '&#9744;');
    const hasPhoto = Boolean(data.fotoDataUrl && /^data:image\/(jpeg|png|webp);base64,/i.test(data.fotoDataUrl));
    const photoHtml = hasPhoto
      ? `<div class="photo-box photo-box--filled"><img class="photo-img" src="${escapeHtml(data.fotoDataUrl)}" alt="Foto 3×4 do aluno" /></div>`
      : `<div class="photo-box">FOTO<br />3 × 4</div>`;

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Ficha de Inscrição Oficial — Associação Desportiva Porto Colegiense</title>
<style>
  @page { size: A4 portrait; margin: 8mm 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0b1c2e; margin: 0; padding: 12px; font-size: 10.5px; line-height: 1.32; }
  .sheet-wrap { max-width: 190mm; margin: 0 auto; page-break-inside: avoid; }
  .sheet-head { display: grid; grid-template-columns: 72px 1fr 68px; gap: 10px; align-items: center; border-bottom: 2px solid #041526; padding-bottom: 8px; margin-bottom: 8px; }
  .sheet-crest { width: 68px; height: 68px; object-fit: contain; border-radius: 50%; border: 1px solid #d9e4ef; }
  .sheet-org { text-align: center; }
  .sheet-org h1 { font-size: 13.5px; margin: 0 0 2px; color: #041526; letter-spacing: 0.02em; }
  .sheet-org p { margin: 1px 0; font-size: 9.8px; color: #334155; }
  .sheet-title { display: inline-block; margin-top: 4px; padding: 2px 8px; background: #0066b3; color: #fff; font-weight: 700; font-size: 9.8px; border-radius: 3px; letter-spacing: 0.04em; }
  .photo-box { width: 66px; height: 84px; border: 1.5px dashed #64748b; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9px; color: #64748b; font-weight: 700; border-radius: 4px; overflow: hidden; }
  .photo-box--filled { border: 1.5px solid #041526; }
  .photo-img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .protocol { text-align: right; font-size: 10px; font-weight: 700; color: #0066b3; margin-bottom: 4px; }
  h2 { font-size: 10px; background: #041526; color: #fff; padding: 3.5px 8px; margin: 7px 0 4px; text-transform: uppercase; letter-spacing: 0.06em; border-left: 3.5px solid #ffb800; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 14px; }
  .full { grid-column: 1 / -1; }
  .field { border-bottom: 1px solid #e2e8f0; padding: 2px 0; }
  .field strong { color: #041526; }
  .docs-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 4px; padding: 6px 8px; font-size: 9.8px; margin-top: 7px; }
  .docs-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 2px 12px; margin-top: 3px; }
  .sign { margin-top: 12px; text-align: center; page-break-inside: avoid; }
  .sign-line { border-top: 1px solid #0b1c2e; width: 300px; margin: 22px auto 4px; }
  .print-bar { text-align: right; margin-bottom: 8px; }
  .print-btn { background: #0066b3; color: #fff; border: 0; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  @media print { .print-bar { display: none; } body { padding: 0; } }
</style>
</head>
<body>
<div class="sheet-wrap">
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Imprimir / Salvar em PDF</button>
  </div>
  ${protocolHtml}
  <header class="sheet-head">
    <img class="sheet-crest" src="${escapeHtml(crestUrl)}" alt="Escudo Oficial ADPC" />
    <div class="sheet-org">
      <h1>ASSOCIAÇÃO DESPORTIVA PORTO COLEGIENSE</h1>
      <p>PORTO REAL DO COLÉGIO – ALAGOAS · CNPJ: 07.359.564/0001-64</p>
      <p>Reconhecida como de Utilidade Pública Municipal (Lei nº 030/2005) e Estadual (Lei nº 6.740/2006) · CNEAS/SUAS Concluído</p>
      <span class="sheet-title">FORMULÁRIO OFICIAL DE INSCRIÇÃO — BOM NA ESCOLA, BOM DE BOLA</span>
    </div>
    ${photoHtml}
  </header>

  <h2>1. Informações da Turma &amp; Modalidades</h2>
  <div class="grid">
    <div class="field"><strong>Unidade:</strong> ${val('unidade')}</div>
    <div class="field"><strong>Turma:</strong> ${val('turma')}</div>
    <div class="field"><strong>Horário:</strong> ${val('horario')}</div>
    <div class="field"><strong>Professor(a):</strong> ${val('professor')}</div>
    <div class="field full"><strong>Modalidade(s) escolhida(s):</strong> ${val('modalidades', 'Não informada')}</div>
  </div>

  <h2>2. Dados do Aluno</h2>
  <div class="grid">
    <div class="field full"><strong>Nome completo:</strong> ${val('atleta')}</div>
    <div class="field"><strong>Data de nascimento:</strong> ${escapeHtml(formatDateBR(data.nascimento))}</div>
    <div class="field"><strong>CPF:</strong> ${val('cpf')}</div>
    <div class="field"><strong>Gênero:</strong> ${val('genero')}</div>
    <div class="field"><strong>Etnia:</strong> ${val('etnia', 'Não informado')}</div>
    <div class="field full"><strong>Endereço:</strong> ${val('endereco')}, nº ${val('numero', 'S/N')} ${data.complemento ? '— ' + escapeHtml(data.complemento) : ''}</div>
    <div class="field"><strong>Bairro:</strong> ${val('bairro')}</div>
    <div class="field"><strong>Cidade / UF / CEP:</strong> ${val('cidade')} – ${val('uf')} · CEP ${val('cep')}</div>
  </div>

  <h2>3. Informações Escolares &amp; Material Didático</h2>
  <div class="grid">
    <div class="field"><strong>Rede escolar:</strong> ${val('rede')}</div>
    <div class="field"><strong>Escola:</strong> ${val('escola')}</div>
    <div class="field"><strong>Ano letivo / série:</strong> ${val('ano')}</div>
    <div class="field"><strong>Horário escolar:</strong> ${val('entrada')} às ${val('saida')}</div>
    <div class="field"><strong>Camiseta:</strong> ${val('camiseta')}</div>
    <div class="field"><strong>Calçado:</strong> ${val('calcado')}</div>
  </div>

  <h2>4. Dados de Saúde</h2>
  <div class="grid">
    <div class="field"><strong>Peso / Altura:</strong> ${val('peso', '__')} kg / ${val('altura', '__')} cm</div>
    <div class="field"><strong>Medicamento controlado:</strong> ${val('medicamento', 'Não informado')} ${data.qual ? '(' + escapeHtml(data.qual) + ')' : ''}</div>
    <div class="field full"><strong>Deficiência / TEA:</strong> ${val('deficiencia', 'Nenhuma')}</div>
  </div>

  <h2>5. Dados do Responsável Legal</h2>
  <div class="grid">
    <div class="field full"><strong>Nome (${val('parentesco')}):</strong> ${val('responsavel')}</div>
    <div class="field"><strong>Data de nascimento:</strong> ${escapeHtml(formatDateBR(data.resp_nascimento))}</div>
    <div class="field"><strong>CPF:</strong> ${val('resp_cpf')}</div>
    <div class="field"><strong>Gênero / Etnia:</strong> ${val('resp_genero')} / ${val('resp_etnia', 'Não informado')}</div>
    <div class="field"><strong>Telefones:</strong> ${val('tel1')} ${data.tel2 ? '· ' + escapeHtml(data.tel2) : ''} ${data.tel3 ? '· ' + escapeHtml(data.tel3) : ''}</div>
    <div class="field"><strong>E-mail:</strong> ${val('email', 'Não informado')}</div>
    <div class="field"><strong>Estado civil:</strong> ${val('civil', 'Não informado')}</div>
    <div class="field"><strong>Escolaridade:</strong> ${val('escolaridade', 'Não informado')}</div>
    <div class="field"><strong>Status de trabalho:</strong> ${val('trabalho', 'Não informado')}</div>
  </div>

  <div class="docs-box">
    <strong>Documentos obrigatórios anexados digitalmente / entrega na secretaria:</strong>
    <div class="docs-grid">
      <div>${chk(hasPhoto)} Foto 3×4 do aluno</div>
      <div>${chk(anexoLabels.has('CPF do Aluno'))} CPF do aluno</div>
      <div>${chk(anexoLabels.has('RG do Aluno'))} RG do aluno</div>
      <div>${chk(anexoLabels.has('Certidão de Nascimento'))} Certidão de Nascimento do aluno</div>
      <div>${chk(anexoLabels.has('Declaração Escolar'))} Declaração Escolar</div>
      <div>${chk(anexoLabels.has('Comprovante de Matrícula'))} Comprovante de Matrícula</div>
      <div>${chk(anexoLabels.has('CPF do Responsável'))} CPF do responsável legal</div>
      <div>${chk(anexoLabels.has('RG do Responsável'))} RG do responsável legal</div>
    </div>
  </div>

  <div class="sign">
    <div>${escapeHtml(dateLine)}</div>
    <div class="sign-line"></div>
    <div><strong>${val('assinatura')}</strong> — Assinatura do Responsável Legal</div>
  </div>
</div>

  <script>
    window.addEventListener('load', () => {
      setTimeout(() => window.print(), 350);
    });
  </script>
</body>
</html>`);
    win.document.close();
  };

  /* ------------------------------------------------------------------------
     7. Modals & Safe Backdrop Handling
     ------------------------------------------------------------------------ */
  const modalInterest = document.getElementById('modal-interest');
  const modalRegistration = document.getElementById('modal-registration');
  const modalAdmin = document.getElementById('modal-admin');

  // Only allow backdrop close on simple modals (NEVER on the 7-step registration wizard)
  const bindSafeBackdropClose = (dialog) => {
    if (!dialog) return;
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        dialog.close();
      }
    });
  };

  bindSafeBackdropClose(modalInterest);

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      dlg?.classList.remove('is-maximized');
      dlg?.close();
    });
  });

  document.querySelectorAll('[data-toggle-max]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      if (!dlg) return;
      const isMax = dlg.classList.toggle('is-maximized');
      btn.textContent = isMax ? '⤡' : '⤢';
    });
  });

  // Interest Modal
  const interestType = document.getElementById('interest-type');
  const interestForm = document.getElementById('interest-form');

  document.querySelectorAll('[data-open-interest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-open-interest') || 'Patrocinador';
      if (interestType) interestType.value = type;
      modalInterest?.showModal();
    });
  });

  interestForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = interestType?.value || 'Apoiador';
    const name = document.getElementById('interest-name')?.value.trim() || '';
    const msg = document.getElementById('interest-msg')?.value.trim() || '';
    const text = `Olá, ADPC! Tenho interesse em participar como ${type}. Nome/Empresa: ${name}.${msg ? ' Mensagem: ' + msg : ''}`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    modalInterest?.close();
  });

  /* ------------------------------------------------------------------------
     8. 7-Step Official Athlete Registration Wizard (Auto-Save + Never Closes Randomly)
     ------------------------------------------------------------------------ */
  const regForm = document.getElementById('reg-form');
  const regUnidade = document.getElementById('reg-unidade');
  const regCloseBtn = document.getElementById('reg-close-btn');
  const wizardSteps = regForm ? Array.from(regForm.querySelectorAll('.wizard-step')) : [];
  const wizardPrev = document.getElementById('wizard-prev');
  const wizardNext = document.getElementById('wizard-next');
  const wizardClear = document.getElementById('wizard-clear');
  const wizardStepLabel = document.getElementById('wizard-step-label');
  const wizardStepPct = document.getElementById('wizard-step-pct');
  const wizardBar = document.getElementById('wizard-bar');
  const wizardBarFill = document.getElementById('wizard-bar-fill');
  const wizardStatus = document.getElementById('wizard-status');
  const regFotoInput = document.getElementById('reg-foto-input');
  const fotoPreviewWrap = document.getElementById('foto-preview-wrap');
  const fotoPreviewImg = document.getElementById('foto-preview-img');
  const regToast = document.getElementById('reg-toast');
  const regToastTitle = document.getElementById('reg-toast-title');
  const regToastDesc = document.getElementById('reg-toast-desc');
  const regToastClose = document.getElementById('reg-toast-close');
  const regToastPrint = document.getElementById('reg-toast-print');
  const regToastWhatsapp = document.getElementById('reg-toast-whatsapp');

  let currentStep = 0;
  let lastSavedRegistration = null;
  let currentPhotoDataUrl = '';
  let isSubmittingReg = false;

  regFotoInput?.addEventListener('change', async () => {
    const file = regFotoInput.files?.[0];
    if (!file) {
      currentPhotoDataUrl = '';
      if (fotoPreviewWrap) fotoPreviewWrap.hidden = true;
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      regFotoInput.setCustomValidity('A foto deve ter no máximo 10 MB.');
      regFotoInput.reportValidity();
      return;
    }
    regFotoInput.setCustomValidity('');
    try {
      currentPhotoDataUrl = await resizePhotoToDataUrl(file);
      if (fotoPreviewImg) fotoPreviewImg.src = currentPhotoDataUrl;
      if (fotoPreviewWrap) fotoPreviewWrap.hidden = false;
    } catch {
      currentPhotoDataUrl = '';
      regFotoInput.setCustomValidity('Envie uma imagem válida (JPG, PNG ou WebP).');
      regFotoInput.reportValidity();
    }
  });

  const collectFormData = () => {
    if (!regForm) return {};
    const prevDisabled = wizardSteps.map((s) => s.disabled);
    wizardSteps.forEach((s) => (s.disabled = false));
    const fd = new FormData(regForm);
    wizardSteps.forEach((s, i) => (s.disabled = prevDisabled[i]));

    const obj = {};
    for (const [k, v] of fd.entries()) {
      if (v instanceof File) continue;
      if (k === 'deficiencia' || k === 'modalidades') {
        if (!obj[k]) obj[k] = [];
        obj[k].push(v);
      } else {
        obj[k] = v;
      }
    }
    return obj;
  };

  const renderWizard = () => {
    if (!wizardSteps.length) return;
    wizardSteps.forEach((step, idx) => {
      const active = idx === currentStep;
      step.hidden = !active;
      step.disabled = !active;
    });

    const total = wizardSteps.length;
    const stepNum = currentStep + 1;
    const pct = Math.round((stepNum / total) * 100);
    const title = wizardSteps[currentStep].getAttribute('data-step-title') || '';

    if (wizardStepLabel) wizardStepLabel.textContent = `Etapa ${stepNum} de ${total} — ${title}`;
    if (wizardStepPct) wizardStepPct.textContent = `${pct}%`;
    if (wizardBar) wizardBar.setAttribute('aria-valuenow', String(stepNum));
    if (wizardBarFill) wizardBarFill.style.width = `${pct}%`;

    if (wizardPrev) wizardPrev.disabled = currentStep === 0;
    if (wizardNext) {
      wizardNext.disabled = false;
      wizardNext.textContent = currentStep === total - 1 ? 'Registre-se ✓' : 'Continuar →';
    }
    if (wizardStatus) {
      wizardStatus.textContent = '';
      wizardStatus.classList.remove('wizard-status--error');
    }
  };

  // Prevent accidental Enter submit
  regForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    wizardNext?.click();
  });

  // Open registration modal ALWAYS clean so every user enters their own data
  regCloseBtn?.addEventListener('click', () => {
    modalRegistration?.classList.remove('is-maximized');
    modalRegistration?.close();
  });

  document.querySelectorAll('[data-open-registration]').forEach((btn) => {
    btn.addEventListener('click', () => {
      regForm?.reset();
      currentPhotoDataUrl = '';
      if (fotoPreviewWrap) fotoPreviewWrap.hidden = true;
      if (fotoPreviewImg) fotoPreviewImg.removeAttribute('src');
      regForm?.querySelectorAll('input[type="file"]').forEach(updateDocBadge);
      regForm?.querySelectorAll('.field-error-highlight').forEach((el) => el.classList.remove('field-error-highlight'));
      const unit = btn.getAttribute('data-open-registration');
      if (unit && regUnidade) {
        regUnidade.value = unit;
      }
      currentStep = 0;
      isSubmittingReg = false;
      renderWizard();
      modalRegistration?.showModal();
    });
  });

  wizardPrev?.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      renderWizard();
    }
  });

  wizardClear?.addEventListener('click', () => {
    if (!confirm('Deseja limpar todos os campos preenchidos do formulário?')) return;
    regForm?.reset();
    currentPhotoDataUrl = '';
    if (fotoPreviewWrap) fotoPreviewWrap.hidden = true;
    if (fotoPreviewImg) fotoPreviewImg.removeAttribute('src');
    regForm?.querySelectorAll('input[type="file"]').forEach(updateDocBadge);
    currentStep = 0;
    renderWizard();
  });

  // Dynamic check badges on Step 7 file inputs
  const updateDocBadge = (input) => {
    const badge = regForm?.querySelector(`[data-doc-badge="${CSS.escape(input.name)}"]`);
    if (!badge) return;
    const hasFile = Boolean(input.files && input.files[0]);
    badge.classList.toggle('is-ok', hasFile);
    if (hasFile) {
      badge.textContent = '✓ Anexado';
    } else {
      badge.textContent = input.required ? 'Obrigatório' : 'Opcional se enviar Certidão';
    }
  };

  regForm?.querySelectorAll('input[type="file"]').forEach((input) => {
    input.addEventListener('change', () => {
      input.classList.remove('field-error-highlight');
      updateDocBadge(input);
    });
  });

  const validateStepAtIndex = (stepIndex) => {
    const fieldset = wizardSteps[stepIndex];
    if (!fieldset) return true;
    const wasDisabled = fieldset.disabled;
    fieldset.disabled = false;

    const fields = Array.from(fieldset.querySelectorAll('input, select, textarea'));
    for (const field of fields) {
      field.classList.remove('field-error-highlight');
      if (field.getAttribute('data-mask') === 'cpf') {
        if (!isValidCPF(field.value)) {
          field.setCustomValidity('CPF inválido. Informe um CPF brasileiro válido.');
        } else {
          field.setCustomValidity('');
        }
      }
      if (!field.checkValidity()) {
        if (stepIndex !== currentStep) {
          currentStep = stepIndex;
          renderWizard();
        }
        field.classList.add('field-error-highlight');
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        field.focus();
        field.reportValidity();
        if (wizardStatus) {
          wizardStatus.textContent = `Preencha o campo obrigatório destacado na Etapa ${stepIndex + 1} para prosseguir.`;
          wizardStatus.classList.add('wizard-status--error');
        }
        return false;
      }
      if (field.type === 'file' && field.files && field.files[0]) {
        if (field.files[0].size > 10 * 1024 * 1024) {
          if (stepIndex !== currentStep) {
            currentStep = stepIndex;
            renderWizard();
          }
          field.classList.add('field-error-highlight');
          field.scrollIntoView({ behavior: 'smooth', block: 'center' });
          field.focus();
          if (wizardStatus) {
            wizardStatus.textContent = 'Cada arquivo deve ter no máximo 10 MB.';
            wizardStatus.classList.add('wizard-status--error');
          }
          return false;
        }
      }
    }

    // Step 1: require at least one modality checked
    if (stepIndex === 0) {
      const modBox = document.getElementById('reg-modalidades-box');
      const checkedMods = fieldset.querySelectorAll('input[name="modalidades"]:checked');
      if (modBox) modBox.classList.remove('field-error-highlight');
      if (checkedMods.length === 0) {
        if (stepIndex !== currentStep) {
          currentStep = stepIndex;
          renderWizard();
        }
        const firstCb = fieldset.querySelector('input[name="modalidades"]');
        if (modBox) {
          modBox.classList.add('field-error-highlight');
          modBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        firstCb?.focus();
        if (wizardStatus) {
          wizardStatus.textContent = 'Selecione pelo menos uma modalidade que o atleta irá participar na Etapa 1.';
          wizardStatus.classList.add('wizard-status--error');
        }
        fieldset.disabled = wasDisabled;
        return false;
      }
    }

    fieldset.disabled = wasDisabled;
    return true;
  };

  const validateCurrentStep = () => validateStepAtIndex(currentStep);

  const validateAllSteps = () => {
    for (let idx = 0; idx < wizardSteps.length; idx += 1) {
      if (!validateStepAtIndex(idx)) {
        return false;
      }
    }
    return true;
  };

  const DOC_FIELD_LABELS = [
    ['doc_cpf_aluno', 'CPF do Aluno'],
    ['doc_rg_aluno', 'RG do Aluno'],
    ['doc_certidao_aluno', 'Certidão de Nascimento'],
    ['doc_declaracao', 'Declaração Escolar'],
    ['doc_matricula', 'Comprovante de Matrícula'],
    ['doc_cpf_resp', 'CPF do Responsável'],
    ['doc_rg_resp', 'RG do Responsável'],
  ];

  wizardNext?.addEventListener('click', async () => {
    if (isSubmittingReg) return;
    if (!validateCurrentStep()) return;

    if (currentStep < wizardSteps.length - 1) {
      currentStep += 1;
      renderWizard();
      return;
    }

    // Re-validate ALL 7 steps before finalizing; redirect user to any missing/invalid field
    if (!validateAllSteps()) return;

    // Final Step: Lock button immediately to guarantee single unique protocol
    isSubmittingReg = true;
    if (wizardNext) {
      wizardNext.disabled = true;
      wizardNext.textContent = 'Registrando...';
    }

    try {
      const formData = collectFormData();

      // Guarantee photo is read and attached
      const photoFile = regFotoInput?.files?.[0];
      if (!currentPhotoDataUrl && photoFile) {
        currentPhotoDataUrl = await resizePhotoToDataUrl(photoFile);
      }
      if (!currentPhotoDataUrl) {
        isSubmittingReg = false;
        if (wizardNext) {
          wizardNext.disabled = false;
          wizardNext.textContent = 'Registre-se ✓';
        }
        if (wizardStatus) {
          wizardStatus.textContent = 'A Foto 3×4 do aluno é obrigatória para concluir o registro.';
          wizardStatus.classList.add('wizard-status--error');
        }
        return;
      }
      formData.fotoDataUrl = currentPhotoDataUrl;

      // Read all optional document attachments so the board can access them in Admin
      const anexos = [];
      for (const [fieldName, label] of DOC_FIELD_LABELS) {
        const input = regForm?.querySelector(`input[name="${fieldName}"]`);
        const file = input?.files?.[0];
        if (file) {
          const dataUrl = await readFileAsDataUrl(file);
          anexos.push({ label, fileName: file.name, dataUrl });
        }
      }
      formData.anexos = anexos;

      const result = await window.ADPCStorage.saveRegistration(formData);

      if (result.duplicate) {
        isSubmittingReg = false;
        if (wizardNext) {
          wizardNext.disabled = false;
          wizardNext.textContent = 'Registre-se ✓';
        }
        if (wizardStatus) {
          wizardStatus.textContent = `Este CPF já possui inscrição registrada sob o protocolo exclusivo ${result.record.protocol}. Não é permitido duplicar cadastro.`;
          wizardStatus.classList.add('wizard-status--error');
        }
        return;
      }

      const saved = result.record;
      lastSavedRegistration = saved;
      regForm?.reset();
      currentPhotoDataUrl = '';
      if (fotoPreviewWrap) fotoPreviewWrap.hidden = true;
      currentStep = 0;
      await updateTransparencyKPIs();

      // Close modal and redirect immediately to home page (#inicio)
      modalRegistration?.close();
      isSubmittingReg = false;
      window.location.hash = '#inicio';
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Show exclusive protocol confirmation toast on Home
      if (regToastTitle) {
        regToastTitle.textContent = `Inscrição registrada · Protocolo ${saved.protocol}`;
      }
      if (regToastDesc) {
        regToastDesc.textContent = `Cadastro de ${saved.atleta || 'atleta'} concluído com foto 3×4 e ${anexos.length} documento(s) anexado(s).`;
      }
      if (regToast) regToast.hidden = false;
    } catch (err) {
      isSubmittingReg = false;
      if (wizardNext) {
        wizardNext.disabled = false;
        wizardNext.textContent = 'Registre-se ✓';
      }
      if (wizardStatus) {
        wizardStatus.textContent = 'Erro ao registrar inscrição. Verifique os anexos e tente novamente.';
        wizardStatus.classList.add('wizard-status--error');
      }
    }
  });

  regToastClose?.addEventListener('click', () => {
    if (regToast) regToast.hidden = true;
  });

  regToastPrint?.addEventListener('click', () => {
    if (lastSavedRegistration) printAthleteSheet(lastSavedRegistration);
  });

  regToastWhatsapp?.addEventListener('click', () => {
    if (!lastSavedRegistration) return;
    const d = lastSavedRegistration;
    const text = `Olá, ADPC! Inscrição registrada no Projeto Bom na Escola, Bom de Bola.\nProtocolo exclusivo: ${d.protocol}\nUnidade: ${d.unidade || ''}\nResponsável: ${d.responsavel || ''}\nTelefone: ${d.tel1 || ''}`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  });

  // Input Masks (CPF, CEP, Phone)
  const applyMask = (input) => {
    const type = input.getAttribute('data-mask');
    let v = input.value.replace(/\D/g, '');
    if (type === 'cpf') {
      v = v.slice(0, 11);
      v = v.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    } else if (type === 'cep') {
      v = v.slice(0, 8);
      v = v.replace(/(\d{5})(\d)/, '$1-$2');
    } else if (type === 'phone') {
      v = v.slice(0, 11);
      if (v.length <= 10) {
        v = v.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
      } else {
        v = v.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
      }
    }
    input.value = v;
  };

  document.querySelectorAll('[data-mask]').forEach((el) => {
    el.addEventListener('input', () => {
      applyMask(el);
      if (el.getAttribute('data-mask') === 'cpf') {
        el.setCustomValidity('');
      }
    });
  });

  /* ------------------------------------------------------------------------
     9. Admin Workspace (RBAC: CPF + Password, Max 10 Users, Master Audit Logs)
     ------------------------------------------------------------------------ */
  const adminSetup = document.getElementById('admin-setup');
  const adminSetupForm = document.getElementById('admin-setup-form');
  const adminSetupError = document.getElementById('admin-setup-error');
  const adminGate = document.getElementById('admin-gate');
  const adminWorkspace = document.getElementById('admin-workspace');
  const adminLoginForm = document.getElementById('admin-login-form');
  const adminCpfInput = document.getElementById('admin-cpf-input');
  const adminPassInput = document.getElementById('admin-pass-input');
  const adminLoginError = document.getElementById('admin-login-error');
  const adminSessionUser = document.getElementById('admin-session-user');
  const adminSessionRole = document.getElementById('admin-session-role');
  const adminLogoutBtn = document.getElementById('admin-logout-btn');
  const tabBtnUsers = document.getElementById('tab-btn-users');
  const tabBtnLogs = document.getElementById('tab-btn-logs');
  const tabBtnBackup = document.getElementById('tab-btn-backup');
  const adminTabs = document.querySelectorAll('[data-admin-tab]');
  const adminPanels = document.querySelectorAll('[data-admin-panel]');
  const adminDocForm = document.getElementById('admin-doc-form');
  const adminDocStatus = document.getElementById('admin-doc-status');
  const adminDocsList = document.getElementById('admin-docs-list');
  const adminDocsCount = document.getElementById('admin-docs-count');
  const adminRegsList = document.getElementById('admin-regs-list');
  const adminRegsCount = document.getElementById('admin-regs-count');
  const exportRegsCsvBtn = document.getElementById('export-regs-csv');
  const clearAllRegsBtn = document.getElementById('clear-all-regs-btn');
  const adminUserForm = document.getElementById('admin-user-form');
  const adminUserStatus = document.getElementById('admin-user-status');
  const adminUsersList = document.getElementById('admin-users-list');
  const adminUsersCount = document.getElementById('admin-users-count');
  const adminLogsList = document.getElementById('admin-logs-list');
  const exportBackupBtn = document.getElementById('export-backup-btn');
  const importBackupInput = document.getElementById('import-backup-input');
  const backupStatus = document.getElementById('backup-status');

  let currentAdminUser = null;
  let adminFailedAttempts = 0;
  let adminLockUntil = 0;

  const canManageUsers = (u) => u && (u.role === 'master' || u.role === 'presidente');
  const canViewLogs = (u) => u && u.role === 'master';
  const canEditDocs = (u) => u && ['master', 'presidente', 'secretario', 'tesoureiro'].includes(u.role);
  const canEditRegs = (u) => u && ['master', 'presidente', 'secretario'].includes(u.role);
  const canDeleteRecords = (u) => u && (u.role === 'master' || u.role === 'presidente');
  const canEditPix = (u) => u && ['master', 'presidente', 'tesoureiro'].includes(u.role);

  const applyRolePermissions = () => {
    const u = currentAdminUser;
    if (!u) return;
    if (adminSessionUser) adminSessionUser.textContent = u.name;
    if (adminSessionRole) {
      adminSessionRole.textContent = ROLE_LABELS[u.role] || u.role;
      adminSessionRole.className = `role-badge role-badge--${u.role}`;
    }
    if (tabBtnUsers) tabBtnUsers.hidden = !canManageUsers(u);
    if (tabBtnLogs) tabBtnLogs.hidden = !canViewLogs(u);
    if (tabBtnBackup) tabBtnBackup.hidden = !(u.role === 'master' || u.role === 'presidente');
    if (adminDocForm) adminDocForm.hidden = !canEditDocs(u);
    if (clearAllRegsBtn) clearAllRegsBtn.hidden = !canDeleteRecords(u);
    const pixTabBtn = document.querySelector('[data-admin-tab="pix"]');
    if (pixTabBtn) pixTabBtn.hidden = !canEditPix(u);

    // Restrict Presidente from creating another Presidente or Master
    const roleSelect = document.getElementById('new-user-role');
    if (roleSelect) {
      Array.from(roleSelect.options).forEach((opt) => {
        if (opt.value === 'presidente') {
          opt.hidden = u.role !== 'master';
        }
      });
      if (u.role !== 'master' && roleSelect.value === 'presidente') {
        roleSelect.value = 'secretario';
      }
    }
  };

  const clearAdminLoginFields = () => {
    if (adminLoginForm) adminLoginForm.reset();
    if (adminCpfInput) adminCpfInput.value = '';
    if (adminPassInput) adminPassInput.value = '';
  };

  modalAdmin?.addEventListener('close', () => {
    clearAdminLoginFields();
  });

  const openAdminModal = async () => {
    if (adminLoginError) adminLoginError.textContent = '';

    if (currentAdminUser) {
      if (adminGate) adminGate.hidden = true;
      if (adminWorkspace) adminWorkspace.hidden = false;
      applyRolePermissions();
      await refreshAdminLists();
    } else {
      clearAdminLoginFields();
      if (adminGate) adminGate.hidden = false;
      if (adminWorkspace) adminWorkspace.hidden = true;
    }
    modalAdmin?.showModal();
  };

  document.getElementById('open-admin-btn')?.addEventListener('click', openAdminModal);
  document.querySelectorAll('[data-open-admin]').forEach((btn) => {
    btn.addEventListener('click', openAdminModal);
  });

  // Restricted Login (CPF + Personal Password — Centralized Server Auth)
  adminLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const now = Date.now();
    if (now < adminLockUntil) {
      const secs = Math.ceil((adminLockUntil - now) / 1000);
      if (adminLoginError) adminLoginError.textContent = `Muitas tentativas. Aguarde ${secs}s para tentar novamente.`;
      return;
    }

    const cpfDigits = (adminCpfInput?.value || '').replace(/\D/g, '');
    const pass = adminPassInput?.value || '';

    if (!isValidCPF(cpfDigits)) {
      if (adminLoginError) adminLoginError.textContent = 'CPF inválido.';
      return;
    }

    try {
      const user = await window.ADPCStorage.authLogin({ cpf: cpfDigits, password: pass });
      adminFailedAttempts = 0;
      currentAdminUser = user;
      if (adminLoginError) adminLoginError.textContent = '';
      clearAdminLoginFields();
      if (adminGate) adminGate.hidden = true;
      if (adminWorkspace) adminWorkspace.hidden = false;
      applyRolePermissions();
      await refreshAdminLists();
    } catch (err) {
      if (err.status === 401) {
        adminFailedAttempts += 1;
        if (adminFailedAttempts >= 5) {
          adminLockUntil = Date.now() + 30000;
          adminFailedAttempts = 0;
          if (adminLoginError) adminLoginError.textContent = 'Limite de tentativas excedido. Aguarde 30 segundos.';
          return;
        }
      }
      if (adminLoginError) {
        adminLoginError.textContent = err.message || 'CPF ou senha incorretos.';
      }
    }
  });

  adminLogoutBtn?.addEventListener('click', async () => {
    await window.ADPCStorage.authLogout();
    currentAdminUser = null;
    clearAdminLoginFields();
    if (adminLoginError) adminLoginError.textContent = '';
    if (adminWorkspace) adminWorkspace.hidden = true;
    if (adminGate) adminGate.hidden = false;
  });

  const editUserIdInput = document.getElementById('edit-user-id');
  const adminUserSubmitBtn = document.getElementById('admin-user-submit-btn');
  const adminUserCancelBtn = document.getElementById('admin-user-cancel-btn');

  const resetUserFormMode = () => {
    if (adminUserForm) adminUserForm.reset();
    if (editUserIdInput) editUserIdInput.value = '';
    const cpfEl = document.getElementById('new-user-cpf');
    const passEl = document.getElementById('new-user-pass');
    if (cpfEl) {
      cpfEl.disabled = false;
      cpfEl.required = true;
    }
    if (passEl) {
      passEl.required = true;
      passEl.placeholder = '';
    }
    if (adminUserSubmitBtn) adminUserSubmitBtn.textContent = 'Cadastrar Usuário Autorizado';
    if (adminUserCancelBtn) adminUserCancelBtn.hidden = true;
  };

  adminUserCancelBtn?.addEventListener('click', () => {
    resetUserFormMode();
    if (adminUserStatus) adminUserStatus.textContent = '';
  });

  // Add or Update Authorized User (Master / Presidente — Max 5 total)
  adminUserForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canManageUsers(currentAdminUser)) return;
    const editId = editUserIdInput?.value.trim() || '';
    const name = document.getElementById('new-user-name')?.value.trim();
    const cpfDigits = (document.getElementById('new-user-cpf')?.value || '').replace(/\D/g, '');
    const role = document.getElementById('new-user-role')?.value;
    const pass = document.getElementById('new-user-pass')?.value || '';

    if (currentAdminUser.role !== 'master' && (role === 'master' || role === 'presidente')) {
      if (adminUserStatus) {
        adminUserStatus.textContent = 'Apenas o Master Developer pode atribuir este perfil.';
        adminUserStatus.classList.add('wizard-status--error');
      }
      return;
    }

    try {
      if (editId) {
        const updated = await window.ADPCStorage.updateUser({ id: editId, name, role, password: pass });
        resetUserFormMode();
        if (adminUserStatus) {
          adminUserStatus.classList.remove('wizard-status--error');
          adminUserStatus.textContent = `Perfil de ${updated.name} (${ROLE_LABELS[updated.role]}) atualizado com sucesso!`;
        }
      } else {
        const created = await window.ADPCStorage.saveUser({ name, cpf: cpfDigits, role, password: pass });
        resetUserFormMode();
        if (adminUserStatus) {
          adminUserStatus.classList.remove('wizard-status--error');
          adminUserStatus.textContent = `Usuário ${created.name} (${ROLE_LABELS[created.role]}) cadastrado com sucesso!`;
        }
      }
      await refreshAdminLists();
    } catch (err) {
      if (adminUserStatus) {
        adminUserStatus.textContent = err.message || 'Não foi possível salvar o usuário.';
        adminUserStatus.classList.add('wizard-status--error');
      }
    }
  });

  adminTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-admin-tab');
      adminTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      adminPanels.forEach((p) => {
        p.hidden = p.getAttribute('data-admin-panel') !== target;
      });
    });
  });

  const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

  const editDocIdInput = document.getElementById('edit-doc-id');
  const adminDocFormTitle = document.getElementById('admin-doc-form-title');
  const adminDocSubmitBtn = document.getElementById('admin-doc-submit-btn');
  const adminDocCancelBtn = document.getElementById('admin-doc-cancel-btn');

  const resetDocFormMode = () => {
    if (adminDocForm) adminDocForm.reset();
    if (editDocIdInput) editDocIdInput.value = '';
    const yr = document.getElementById('new-doc-year');
    if (yr) yr.value = String(new Date().getFullYear());
    if (adminDocFormTitle) adminDocFormTitle.textContent = 'Publicar Novo Documento na Consulta Pública';
    if (adminDocSubmitBtn) adminDocSubmitBtn.textContent = 'Armazenar e Publicar na Transparência';
    if (adminDocCancelBtn) adminDocCancelBtn.hidden = true;
  };

  adminDocCancelBtn?.addEventListener('click', () => {
    resetDocFormMode();
    if (adminDocStatus) adminDocStatus.textContent = '';
  });

  adminDocForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canEditDocs(currentAdminUser)) return;
    const editId = editDocIdInput?.value.trim() || '';
    const title = document.getElementById('new-doc-title')?.value.trim();
    const category = document.getElementById('new-doc-cat')?.value;
    const year = document.getElementById('new-doc-year')?.value;
    const source = document.getElementById('new-doc-source')?.value.trim() || 'ADPC';
    const summary = document.getElementById('new-doc-summary')?.value.trim();
    const fileInput = document.getElementById('new-doc-file');
    const file = fileInput?.files?.[0];

    if (file && file.size > 10 * 1024 * 1024) {
      if (adminDocStatus) {
        adminDocStatus.textContent = 'Arquivo excede o limite de 10 MB.';
        adminDocStatus.classList.add('wizard-status--error');
      }
      return;
    }

    if (adminDocSubmitBtn) adminDocSubmitBtn.disabled = true;
    try {
      let fileDataUrl = '';
      let fileName = '';
      let fileType = '';
      if (file) {
        fileDataUrl = await readFileAsDataUrl(file);
        fileName = file.name;
        fileType = file.type;
      }

      await window.ADPCStorage.saveDoc({
        id: editId || undefined,
        title,
        category,
        year,
        source,
        summary,
        status: editId ? 'Atualizado' : 'Publicado',
        fileDataUrl,
        fileName,
        fileType,
      });

      resetDocFormMode();
      if (adminDocStatus) {
        adminDocStatus.classList.remove('wizard-status--error');
        adminDocStatus.textContent = editId
          ? 'Documento atualizado com sucesso na base da ADPC!'
          : 'Documento salvo e publicado no Portal da Transparência!';
      }
      await updateTransparencyKPIs();
      await refreshAdminLists();
    } catch (err) {
      if (adminDocStatus) {
        adminDocStatus.classList.add('wizard-status--error');
        adminDocStatus.textContent = err.message || 'Erro ao salvar documento. Tente novamente.';
      }
    } finally {
      if (adminDocSubmitBtn) adminDocSubmitBtn.disabled = false;
    }
  });

  let cachedAdminRegs = [];

  const refreshAdminLists = async () => {
    if (!window.ADPCStorage || !currentAdminUser) return;
    let state;
    try {
      state = await window.ADPCStorage.getAdminState();
    } catch (err) {
      if (err.status === 401) {
        currentAdminUser = null;
        window.ADPCStorage.setAuthToken('');
        if (adminWorkspace) adminWorkspace.hidden = true;
        if (adminGate) adminGate.hidden = false;
        if (adminLoginError) adminLoginError.textContent = err.message || 'Sessão expirada. Faça login novamente.';
      }
      return;
    }

    const docs = state.documents || [];
    const regs = state.registrations || [];
    const users = state.users || [];
    const logs = state.logs || [];
    cachedAdminRegs = regs;

    if (state.pixConfig) {
      cachedPixConfig = { ...cachedPixConfig, ...state.pixConfig };
      renderPixPublic();
    }

    const allowDel = canDeleteRecords(currentAdminUser);
    const allowEdit = canEditDocs(currentAdminUser);

    if (adminDocsCount) adminDocsCount.textContent = String(docs.length);
    if (adminDocsList) {
      adminDocsList.innerHTML = docs
        .map(
          (d) => `
          <div class="admin-row">
            <div>
              <strong>${escapeHtml(d.title)}</strong><br />
              <small>${escapeHtml(d.category)} · ${escapeHtml(d.year)} · ${escapeHtml(d.fileName || 'Registro textual')}</small>
            </div>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              ${allowEdit ? `<button type="button" class="btn btn--primary btn--sm" data-edit-doc="${escapeHtml(d.id)}">Editar</button>` : ''}
              ${allowDel ? `<button type="button" class="btn btn--outline-dark btn--sm" data-del-doc="${escapeHtml(d.id)}">Excluir</button>` : ''}
            </div>
          </div>`
        )
        .join('');

      adminDocsList.querySelectorAll('[data-edit-doc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const doc = docs.find((x) => x.id === btn.getAttribute('data-edit-doc'));
          if (!doc) return;
          if (editDocIdInput) editDocIdInput.value = doc.id;
          const tEl = document.getElementById('new-doc-title');
          const cEl = document.getElementById('new-doc-cat');
          const yEl = document.getElementById('new-doc-year');
          const sEl = document.getElementById('new-doc-source');
          const sumEl = document.getElementById('new-doc-summary');
          if (tEl) tEl.value = doc.title || '';
          if (cEl) cEl.value = doc.category || 'Documentos institucionais';
          if (yEl) yEl.value = String(doc.year || new Date().getFullYear());
          if (sEl) sEl.value = doc.source || '';
          if (sumEl) sumEl.value = doc.summary || '';
          if (adminDocFormTitle) adminDocFormTitle.textContent = `Editando Documento: ${doc.title}`;
          if (adminDocSubmitBtn) adminDocSubmitBtn.textContent = 'Salvar Alterações';
          if (adminDocCancelBtn) adminDocCancelBtn.hidden = false;
          if (adminDocStatus) {
            adminDocStatus.classList.remove('wizard-status--error');
            adminDocStatus.textContent = 'Altere os campos desejados ou anexe um novo arquivo para substituir o atual.';
          }
          adminDocForm?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });

      adminDocsList.querySelectorAll('[data-del-doc]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Deseja remover este documento do Portal da Transparência?')) return;
          try {
            await window.ADPCStorage.deleteDoc(btn.getAttribute('data-del-doc'));
            if (editDocIdInput?.value === btn.getAttribute('data-del-doc')) {
              resetDocFormMode();
            }
            if (adminDocStatus) {
              adminDocStatus.classList.remove('wizard-status--error');
              adminDocStatus.textContent = 'Documento excluído permanentemente da base da ADPC.';
            }
            await updateTransparencyKPIs();
            await refreshAdminLists();
          } catch (err) {
            if (adminDocStatus) {
              adminDocStatus.classList.add('wizard-status--error');
              adminDocStatus.textContent = err.message || 'Erro ao excluir documento.';
            }
          }
        });
      });
    }

    if (adminUsersCount) adminUsersCount.textContent = String(users.length);
    if (adminUsersList && canManageUsers(currentAdminUser)) {
      adminUsersList.innerHTML = users
        .map((u) => {
          const canRemove =
            u.role !== 'master' &&
            u.id !== currentAdminUser?.id &&
            (currentAdminUser?.role === 'master' || u.role !== 'presidente');
          const maskedCpf = u.cpf
            ? u.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.***.***-$4')
            : (u.cpfMasked || '***.***.***-**');
          const statusNote = u.needsPasswordSetup ? ' · Aguardando 1º acesso' : '';
          return `
          <div class="admin-row">
            <div>
              <strong>${escapeHtml(u.name)}</strong> <span class="role-badge role-badge--${escapeHtml(u.role)}">${escapeHtml(ROLE_LABELS[u.role] || u.role)}</span><br />
              <small>ID: ${escapeHtml(u.id)} · CPF: ${escapeHtml(maskedCpf)}${escapeHtml(statusNote)}</small>
            </div>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              ${canRemove ? `<button type="button" class="btn btn--primary btn--sm" data-edit-user="${escapeHtml(u.id)}">Editar</button>` : ''}
              ${canRemove ? `<button type="button" class="btn btn--outline-dark btn--sm" data-del-user="${escapeHtml(u.id)}">Revogar</button>` : ''}
            </div>
          </div>`;
        })
        .join('');

      adminUsersList.querySelectorAll('[data-edit-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = users.find((x) => x.id === btn.getAttribute('data-edit-user'));
          if (!target) return;
          if (editUserIdInput) editUserIdInput.value = target.id;
          const nEl = document.getElementById('new-user-name');
          const cEl = document.getElementById('new-user-cpf');
          const rEl = document.getElementById('new-user-role');
          const pEl = document.getElementById('new-user-pass');
          if (nEl) nEl.value = target.name || '';
          if (cEl) {
            cEl.value = target.cpfMasked || '***.***.***-**';
            cEl.disabled = true;
            cEl.required = false;
          }
          if (rEl) rEl.value = target.role || 'secretario';
          if (pEl) {
            pEl.value = '';
            pEl.required = false;
            pEl.placeholder = 'Deixe em branco para manter a senha atual';
          }
          if (adminUserSubmitBtn) adminUserSubmitBtn.textContent = 'Salvar Alterações do Usuário';
          if (adminUserCancelBtn) adminUserCancelBtn.hidden = false;
          if (adminUserStatus) {
            adminUserStatus.classList.remove('wizard-status--error');
            adminUserStatus.textContent = `Editando ${target.name}. Preencha nova senha apenas se desejar redefini-la.`;
          }
        });
      });

      adminUsersList.querySelectorAll('[data-del-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Deseja revogar o acesso deste usuário?')) return;
          try {
            const targetId = btn.getAttribute('data-del-user');
            await window.ADPCStorage.deleteUser(targetId);
            await refreshAdminLists();
          } catch (err) {
            if (adminUserStatus) {
              adminUserStatus.classList.add('wizard-status--error');
              adminUserStatus.textContent = err.message || 'Erro ao revogar usuário.';
            }
          }
        });
      });
    }

    if (adminLogsList && canViewLogs(currentAdminUser)) {
      adminLogsList.innerHTML = logs.length
        ? logs
            .slice(0, 60)
            .map(
              (l) => `
              <div class="log-item">
                <strong>[${escapeHtml(l.id)}]</strong> ${escapeHtml(l.timestamp.replace('T', ' ').slice(0, 19))} UTC · <strong>${escapeHtml(l.action)}</strong><br />
                Usuário: ${escapeHtml(l.userName)} (${escapeHtml(l.userId)} · ${escapeHtml(ROLE_LABELS[l.role] || l.role)}) · IP: <strong>${escapeHtml(l.ip)}</strong><br />
                Dispositivo: ${escapeHtml(l.userAgent)}
              </div>`
            )
            .join('')
        : `<div class="notice-box">Nenhum log registrado ainda.</div>`;
    }

    const tok = window.ADPCStorage.getAuthToken();
    if (adminRegsCount) adminRegsCount.textContent = String(regs.length);
    if (adminRegsList) {
      if (regs.length === 0) {
        adminRegsList.innerHTML = `<div class="notice-box">Nenhuma inscrição salva ainda. As fichas concluídas no botão "Inscrever Atleta" aparecerão aqui automaticamente.</div>`;
      } else {
        adminRegsList.innerHTML = regs
          .map((r) => {
            const anexosHtml = Array.isArray(r.anexos) && r.anexos.length
              ? `<div class="admin-files">${r.anexos
                  .map((a) => {
                    let href = a.fileUrl || a.dataUrl || '';
                    if (href.startsWith('./api/index.php?action=file&scope=private') && tok) {
                      href += `&token=${encodeURIComponent(tok)}`;
                    }
                    return { ...a, href };
                  })
                  .filter((a) => window.ADPCStorage?.isSafeFileUrl(a.href))
                  .map(
                    (a) =>
                      `<a class="admin-file-chip" href="${escapeHtml(a.href)}" download="${escapeHtml(a.fileName || 'documento')}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.label)} ↓</a>`
                  )
                  .join('')}</div>`
              : '';
            const modsText = Array.isArray(r.modalidades) && r.modalidades.length ? ` · Modalidades: ${r.modalidades.join(', ')}` : '';
            return `
            <div class="admin-row">
              <div>
                <strong>${escapeHtml(r.atleta || 'Sem nome')}</strong> · <span style="color: var(--adpc-blue); font-weight: 700;">${escapeHtml(r.protocol || '')}</span><br />
                <small>${escapeHtml(r.unidade || '')}${escapeHtml(modsText)} · CPF: ${escapeHtml(r.cpf || '')} · Resp.: ${escapeHtml(r.responsavel || '')} (${escapeHtml(r.tel1 || '')})</small>
                ${anexosHtml}
              </div>
              <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                <button type="button" class="btn btn--primary btn--sm" data-print-reg="${escapeHtml(r.id)}">Imprimir Ficha</button>
                ${canEditRegs(currentAdminUser) ? `<button type="button" class="btn btn--outline-dark btn--sm" data-edit-reg="${escapeHtml(r.id)}">Editar</button>` : ''}
                ${allowDel ? `<button type="button" class="btn btn--outline-dark btn--sm" data-del-reg="${escapeHtml(r.id)}">Excluir</button>` : ''}
              </div>
            </div>`;
          })
          .join('');

        adminRegsList.querySelectorAll('[data-print-reg]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const found = regs.find((x) => x.id === btn.getAttribute('data-print-reg'));
            if (found) printAthleteSheet(found);
          });
        });

        adminRegsList.querySelectorAll('[data-edit-reg]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const found = regs.find((x) => x.id === btn.getAttribute('data-edit-reg'));
            if (!found) return;
            const form = document.getElementById('admin-reg-edit-form');
            const idEl = document.getElementById('edit-reg-id');
            const titleEl = document.getElementById('edit-reg-title');
            if (idEl) idEl.value = found.id;
            if (titleEl) titleEl.textContent = `Editando Ficha · ${found.protocol || ''}`;
            const map = {
              'edit-reg-atleta': found.atleta || '',
              'edit-reg-unidade': found.unidade || 'Estádio Municipal',
              'edit-reg-escola': found.escola || '',
              'edit-reg-responsavel': found.responsavel || '',
              'edit-reg-tel1': found.tel1 || '',
              'edit-reg-camiseta': found.camiseta || '',
              'edit-reg-calcado': found.calcado || '',
            };
            Object.entries(map).forEach(([k, v]) => {
              const el = document.getElementById(k);
              if (el) el.value = v;
            });
            const st = document.getElementById('admin-reg-edit-status');
            if (st) st.textContent = '';
            if (form) {
              form.hidden = false;
              form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          });
        });

        adminRegsList.querySelectorAll('[data-del-reg]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('Deseja excluir esta inscrição armazenada?')) return;
            await window.ADPCStorage.deleteRegistration(btn.getAttribute('data-del-reg'));
            await updateTransparencyKPIs();
            await refreshAdminLists();
          });
        });
      }
    }
  };

  const adminRegEditForm = document.getElementById('admin-reg-edit-form');
  const editRegCancelBtn = document.getElementById('edit-reg-cancel-btn');
  const adminRegEditStatus = document.getElementById('admin-reg-edit-status');

  editRegCancelBtn?.addEventListener('click', () => {
    if (adminRegEditForm) {
      adminRegEditForm.reset();
      adminRegEditForm.hidden = true;
    }
    if (adminRegEditStatus) adminRegEditStatus.textContent = '';
  });

  adminRegEditForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canEditRegs(currentAdminUser)) return;
    const id = document.getElementById('edit-reg-id')?.value.trim();
    if (!id) return;
    try {
      await window.ADPCStorage.updateRegistration({
        id,
        atleta: document.getElementById('edit-reg-atleta')?.value.trim(),
        unidade: document.getElementById('edit-reg-unidade')?.value,
        escola: document.getElementById('edit-reg-escola')?.value.trim(),
        responsavel: document.getElementById('edit-reg-responsavel')?.value.trim(),
        tel1: document.getElementById('edit-reg-tel1')?.value.trim(),
        camiseta: document.getElementById('edit-reg-camiseta')?.value.trim(),
        calcado: document.getElementById('edit-reg-calcado')?.value.trim(),
      });
      if (adminRegEditStatus) {
        adminRegEditStatus.classList.remove('wizard-status--error');
        adminRegEditStatus.textContent = 'Ficha atualizada na base da ADPC!';
      }
      adminRegEditForm.hidden = true;
      await refreshAdminLists();
    } catch (err) {
      if (adminRegEditStatus) {
        adminRegEditStatus.classList.add('wizard-status--error');
        adminRegEditStatus.textContent = err.message || 'Erro ao atualizar ficha.';
      }
    }
  });

  document.getElementById('clear-all-regs-btn')?.addEventListener('click', async () => {
    if (!confirm('Deseja apagar TODAS as inscrições armazenadas na base da ADPC?')) return;
    await window.ADPCStorage.clearRegistrations();
    await updateTransparencyKPIs();
    await refreshAdminLists();
  });

  exportRegsCsvBtn?.addEventListener('click', async () => {
    const regs = cachedAdminRegs;
    if (!regs.length) {
      alert('Ainda não há inscrições armazenadas para exportar.');
      return;
    }
    const headers = ['Protocolo', 'Data', 'Unidade', 'Modalidades', 'Atleta', 'Nascimento', 'CPF', 'Escola', 'Ano', 'Camiseta', 'Calçado', 'Responsável', 'Telefone'];
    const rows = regs.map((r) => [
      r.protocol,
      r.createdAt?.slice(0, 10),
      r.unidade,
      Array.isArray(r.modalidades) ? r.modalidades.join(', ') : '',
      r.atleta,
      formatDateBR(r.nascimento),
      r.cpf,
      r.escola,
      r.ano,
      r.camiseta,
      r.calcado,
      r.responsavel,
      r.tel1,
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ADPC-Inscricoes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  exportBackupBtn?.addEventListener('click', async () => {
    const json = await window.ADPCStorage.exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ADPC-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (backupStatus) backupStatus.textContent = 'Backup JSON baixado com sucesso!';
  });

  importBackupInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await window.ADPCStorage.importBackupJSON(text);
      await updateTransparencyKPIs();
      await refreshAdminLists();
      if (backupStatus) {
        backupStatus.classList.remove('wizard-status--error');
        backupStatus.textContent = 'Backup restaurado com sucesso!';
      }
    } catch {
      if (backupStatus) {
        backupStatus.classList.add('wizard-status--error');
        backupStatus.textContent = 'Arquivo JSON inválido.';
      }
    }
    e.target.value = '';
  });

  /* ------------------------------------------------------------------------
     10. PIX & Bank Support Area (Centralized Server Config + Default Cora SCFI)
     ------------------------------------------------------------------------ */
  const DEFAULT_BANK_INFO = '403 - Cora SCFI · Ag. 0001 · Conta 1558175-7';
  const DEFAULT_PIX_QR = './assets/qrcode-pix-adpc.jpg';
  const publicPixKey = document.getElementById('public-pix-key');
  const publicBankInfo = document.getElementById('public-bank-info');
  const publicPixQr = document.getElementById('public-pix-qr');
  const copyPixKeyBtn = document.getElementById('copy-pix-key-btn');
  const pixCopyStatus = document.getElementById('pix-copy-status');
  const modalPixKey = document.getElementById('modal-pix-key');
  const modalBankInfo = document.getElementById('modal-bank-info');
  const modalPixQr = document.getElementById('modal-pix-qr');
  const modalCopyPixBtn = document.getElementById('modal-copy-pix-btn');
  const modalPixStatus = document.getElementById('modal-pix-status');
  const adminPixForm = document.getElementById('admin-pix-form');
  const adminPixStatus = document.getElementById('admin-pix-status');

  const getPixConfig = () => ({
    pixKey: cachedPixConfig.pixKey || DEFAULT_PIX_CNPJ,
    bankInfo: cachedPixConfig.bankInfo || DEFAULT_BANK_INFO,
    qrUrl: cachedPixConfig.qrUrl || cachedPixConfig.qrDataUrl || DEFAULT_PIX_QR,
  });

  const renderPixPublic = () => {
    const cfg = getPixConfig();
    const bankText = cfg.bankInfo || DEFAULT_BANK_INFO;
    if (publicPixKey) publicPixKey.textContent = cfg.pixKey;
    if (publicBankInfo) publicBankInfo.textContent = bankText;
    if (modalPixKey) modalPixKey.textContent = cfg.pixKey;
    if (modalBankInfo) modalBankInfo.textContent = bankText;

    const qrSrc = window.ADPCStorage?.isSafeFileUrl(cfg.qrUrl) ? cfg.qrUrl : DEFAULT_PIX_QR;
    if (publicPixQr) {
      publicPixQr.innerHTML = `<img src="${escapeHtml(qrSrc)}" alt="QR Code PIX oficial da ADPC — CNPJ ${escapeHtml(cfg.pixKey)}" loading="lazy" decoding="async" />`;
    }
    if (modalPixQr) {
      modalPixQr.innerHTML = `<img src="${escapeHtml(qrSrc)}" alt="QR Code PIX oficial da ADPC — CNPJ ${escapeHtml(cfg.pixKey)}" loading="lazy" decoding="async" />`;
    }
    const kEl = document.getElementById('cfg-pix-key');
    const bEl = document.getElementById('cfg-bank-info');
    if (kEl) kEl.value = cfg.pixKey;
    if (bEl) bEl.value = bankText;
  };

  const copyTextWithFeedback = async (value, label, statusEl) => {
    try {
      await navigator.clipboard.writeText(value);
      if (statusEl) statusEl.textContent = `${label} (${value}) copiada!`;
    } catch {
      if (statusEl) statusEl.textContent = `Copie manualmente: ${value}`;
    }
  };

  copyPixKeyBtn?.addEventListener('click', () => copyTextWithFeedback(getPixConfig().pixKey, 'Chave PIX', pixCopyStatus));
  modalCopyPixBtn?.addEventListener('click', () => copyTextWithFeedback(getPixConfig().pixKey, 'Chave PIX', modalPixStatus));

  adminPixForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canEditPix(currentAdminUser)) return;
    const qrFile = document.getElementById('cfg-pix-qr')?.files?.[0];
    let qrDataUrl = '';
    if (qrFile) {
      if (qrFile.size > 5 * 1024 * 1024) {
        if (adminPixStatus) {
          adminPixStatus.textContent = 'Imagem do QR Code deve ter no máximo 5 MB.';
          adminPixStatus.classList.add('wizard-status--error');
        }
        return;
      }
      qrDataUrl = await readFileAsDataUrl(qrFile);
    }
    try {
      const saved = await window.ADPCStorage.savePixConfig({
        pixKey: (document.getElementById('cfg-pix-key')?.value || '').trim() || DEFAULT_PIX_CNPJ,
        bankInfo: (document.getElementById('cfg-bank-info')?.value || '').trim() || DEFAULT_BANK_INFO,
        qrDataUrl,
      });
      cachedPixConfig = { ...cachedPixConfig, ...saved };
      renderPixPublic();
      if (adminPixStatus) {
        adminPixStatus.classList.remove('wizard-status--error');
        adminPixStatus.textContent = 'Dados de PIX e conta salvos para todos os visitantes!';
      }
    } catch (err) {
      if (adminPixStatus) {
        adminPixStatus.classList.add('wizard-status--error');
        adminPixStatus.textContent = err.message || 'Erro ao salvar dados de PIX.';
      }
    }
  });

  // Boot
  renderWizard();
  renderPixPublic();
  updateTransparencyKPIs();
})();
