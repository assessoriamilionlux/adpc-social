/* ==========================================================================
   ADPC — Associação Desportiva Porto Colegiense
   Interactive Modules, Official Print Sheet & Persistent Storage Integration
   ========================================================================== */

(() => {
  'use strict';

  const WHATSAPP_NUMBER = '5579996402779';
  const ADMIN_PIN_SHA256 = 'ce5cce55115549e8bdb7d20596d20265e06ea88fa5b11488daa1fee86e316b4a';
  const DRAFT_KEY = 'adpc_reg_draft_v2';

  const sha256Hex = async (text) => {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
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
      tag: 'FASE 01 · SUB-7',
      heading: 'Iniciação, Coordenação e Alegria de Jogar',
      text: 'Primeiro contato lúdico com a bola e com o ambiente coletivo. Desenvolvemos coordenação motora, respeito às regras simples e o prazer pela convivência saudável.',
      items: [
        'Atividades lúdicas de psicomotricidade e domínio básico',
        'Integração entre meninos e meninas em ambiente acolhedor',
        'Incentivo à rotina escolar desde os primeiros anos',
      ],
      age: '5 a 7 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    fundamentos: {
      tag: 'FASE 02 · SUB-10',
      heading: 'Fundamentos Técnicos e Trabalho em Equipe',
      text: 'Aperfeiçoamento do passe, condução, noção espacial e espírito coletivo. A criança aprende a cooperar com colegas e respeitar educadores e adversários.',
      items: [
        'Fundamentos técnicos no futebol de campo e no futsal',
        'Desenvolvimento do trabalho em equipe e fair play',
        'Acompanhamento próximo da frequência escolar',
      ],
      age: '8 a 10 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    desenvolvimento: {
      tag: 'FASE 03 · SUB-12',
      heading: 'Desenvolvimento Tático e Autonomia',
      text: 'Fase de consolidação técnica e introdução à leitura de jogo, posicionamento coletivo e responsabilidade com horários, materiais e estudos.',
      items: [
        'Leitura de jogo, tomada de decisão e posicionamento',
        'Estímulo à disciplina, liderança positiva e autocontrole',
        'Integração com atividades culturais e esportivas da ADPC',
      ],
      age: '11 a 12 anos',
      unit: 'Estádio & Ginásio Municipal',
    },
    formacao: {
      tag: 'FASE 04 · SUB-14',
      heading: 'Formação Cidadã e Protagonismo Juvenil',
      text: 'Preparação esportiva mais estruturada aliada ao protagonismo social: nossos atletas mais experientes tornam-se referência de comportamento para os mais novos.',
      items: [
        'Aprimoramento físico, técnico e tático em campo e quadra',
        'Exemplo de postura, respeito e compromisso escolar',
        'Fortalecimento de vínculos familiares e comunitários',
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

  const updateTransparencyKPIs = async () => {
    if (!window.ADPCStorage) return;
    const [docs, regs] = await Promise.all([
      window.ADPCStorage.getAllDocs(),
      window.ADPCStorage.getAllRegistrations(),
    ]);
    cachedDocs = docs;
    if (kpiDocsCount) kpiDocsCount.textContent = String(docs.length).padStart(2, '0');
    if (kpiRegsCount) kpiRegsCount.textContent = String(regs.length).padStart(2, '0');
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
        const rawHref = d.fileDataUrl || d.fileUrl || '';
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
            <span class="doc-badge">${escapeHtml(d.status || 'Publicado')}</span>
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

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Ficha de Inscrição Oficial — ADPC</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0b1c2e; margin: 0; padding: 18px; font-size: 12px; line-height: 1.45; }
  .sheet-head { display: grid; grid-template-columns: 88px 1fr 82px; gap: 14px; align-items: center; border-bottom: 2.5px solid #041526; padding-bottom: 12px; margin-bottom: 14px; }
  .sheet-crest { width: 84px; height: 84px; object-fit: contain; border-radius: 50%; border: 1.5px solid #d9e4ef; }
  .sheet-org { text-align: center; }
  .sheet-org h1 { font-size: 15px; margin: 0 0 3px; color: #041526; letter-spacing: 0.02em; }
  .sheet-org p { margin: 1px 0; font-size: 11px; color: #334155; }
  .sheet-title { display: inline-block; margin-top: 6px; padding: 3px 10px; background: #0066b3; color: #fff; font-weight: 700; font-size: 11px; border-radius: 3px; letter-spacing: 0.04em; }
  .photo-box { width: 78px; height: 96px; border: 1.5px dashed #64748b; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 10px; color: #64748b; font-weight: 700; border-radius: 4px; }
  .protocol { text-align: right; font-size: 11px; font-weight: 700; color: #0066b3; margin-bottom: 8px; }
  h2 { font-size: 11.5px; background: #041526; color: #fff; padding: 5px 10px; margin: 12px 0 7px; text-transform: uppercase; letter-spacing: 0.06em; border-left: 4px solid #ffb800; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 18px; }
  .full { grid-column: 1 / -1; }
  .field { border-bottom: 1px solid #e2e8f0; padding: 3px 0; }
  .field strong { color: #041526; }
  .docs-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px 10px; font-size: 11px; margin-top: 8px; }
  .sign { margin-top: 26px; text-align: center; }
  .sign-line { border-top: 1px solid #0b1c2e; width: 340px; margin: 30px auto 5px; }
  .print-bar { text-align: right; margin-bottom: 12px; }
  .print-btn { background: #0066b3; color: #fff; border: 0; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  @media print { .print-bar { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Imprimir / Salvar em PDF</button>
  </div>
  ${protocolHtml}
  <header class="sheet-head">
    <img class="sheet-crest" src="${escapeHtml(crestUrl)}" alt="Escudo Oficial ADPC" />
    <div class="sheet-org">
      <h1>ASSOCIAÇÃO DESPORTIVA PORTO COLEGIENSE — ADPC</h1>
      <p>PORTO REAL DO COLÉGIO – ALAGOAS · CNPJ: 07.359.564/0001-64</p>
      <p>Reconhecida como de Utilidade Pública Municipal (Lei nº 030/2005) e Estadual (Lei nº 6.740/2006) · CNEAS/SUAS Concluído</p>
      <span class="sheet-title">FORMULÁRIO OFICIAL DE INSCRIÇÃO — BOM NA ESCOLA, BOM DE BOLA</span>
    </div>
    <div class="photo-box">FOTO<br />3 × 4</div>
  </header>

  <h2>1. Informações da Turma</h2>
  <div class="grid">
    <div class="field"><strong>Unidade:</strong> ${val('unidade')}</div>
    <div class="field"><strong>Turma:</strong> ${val('turma')}</div>
    <div class="field"><strong>Horário:</strong> ${val('horario')}</div>
    <div class="field"><strong>Professor(a):</strong> ${val('professor')}</div>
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
    <strong>Documentos obrigatórios para entrega presencial na secretaria ADPC:</strong><br />
    [ &nbsp; ] 1 Foto 3×4 do aluno &nbsp;&nbsp;
    [ &nbsp; ] Cópia RG/CPF ou Certidão de Nascimento (aluno) &nbsp;&nbsp;
    [ &nbsp; ] Cópia RG/CPF do responsável legal &nbsp;&nbsp;
    [ &nbsp; ] Declaração escolar atualizada
  </div>

  <div class="sign">
    <div>${escapeHtml(dateLine)}</div>
    <div class="sign-line"></div>
    <div><strong>${val('assinatura')}</strong> — Assinatura do Responsável Legal</div>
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
      btn.closest('dialog')?.close();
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
  const wizardPrint = document.getElementById('wizard-print');
  const wizardStepLabel = document.getElementById('wizard-step-label');
  const wizardStepPct = document.getElementById('wizard-step-pct');
  const wizardBar = document.getElementById('wizard-bar');
  const wizardBarFill = document.getElementById('wizard-bar-fill');
  const wizardStatus = document.getElementById('wizard-status');
  const wizardSuccessBox = document.getElementById('wizard-success-box');
  const wizardProtocolTitle = document.getElementById('wizard-protocol-title');
  const wizardProtocolDesc = document.getElementById('wizard-protocol-desc');
  const wizardPrintFinal = document.getElementById('wizard-print-final');
  const wizardWhatsappFinal = document.getElementById('wizard-whatsapp-final');
  const wizardNewReg = document.getElementById('wizard-new-reg');

  let currentStep = 0;
  let lastSavedRegistration = null;

  const collectFormData = () => {
    if (!regForm) return {};
    const prevDisabled = wizardSteps.map((s) => s.disabled);
    wizardSteps.forEach((s) => (s.disabled = false));
    const fd = new FormData(regForm);
    wizardSteps.forEach((s, i) => (s.disabled = prevDisabled[i]));

    const obj = {};
    for (const [k, v] of fd.entries()) {
      if (v instanceof File) continue;
      if (k === 'deficiencia') {
        if (!obj.deficiencia) obj.deficiencia = [];
        obj.deficiencia.push(v);
      } else {
        obj[k] = v;
      }
    }
    return obj;
  };

  const saveDraft = () => {
    try {
      const data = collectFormData();
      data._step = currentStep;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  };

  const restoreDraft = () => {
    if (!regForm) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      Object.entries(data).forEach(([k, v]) => {
        if (k === '_step') return;
        if (k === 'deficiencia' && Array.isArray(v)) {
          regForm.querySelectorAll('input[name="deficiencia"]').forEach((cb) => {
            cb.checked = v.includes(cb.value);
          });
          return;
        }
        const el = regForm.querySelector(`[name="${CSS.escape(k)}"]`);
        if (!el || el.type === 'file') return;
        if (el.type === 'checkbox') {
          el.checked = Boolean(v);
        } else {
          el.value = v;
        }
      });
      if (typeof data._step === 'number' && data._step >= 0 && data._step < wizardSteps.length) {
        currentStep = data._step;
      }
    } catch {
      // Ignore corrupt draft
    }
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
      wizardNext.textContent = currentStep === total - 1 ? 'Concluir e Salvar Inscrição ✓' : 'Continuar →';
    }
    if (wizardPrint) {
      wizardPrint.hidden = currentStep !== total - 1;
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

  // Auto-save draft on any input/change
  regForm?.addEventListener('input', saveDraft);
  regForm?.addEventListener('change', saveDraft);

  // Close button on registration modal (explicit only)
  regCloseBtn?.addEventListener('click', () => {
    saveDraft();
    modalRegistration?.close();
  });

  document.querySelectorAll('[data-open-registration]').forEach((btn) => {
    btn.addEventListener('click', () => {
      restoreDraft();
      const unit = btn.getAttribute('data-open-registration');
      if (unit && regUnidade) {
        regUnidade.value = unit;
      }
      if (wizardSuccessBox) wizardSuccessBox.hidden = true;
      renderWizard();
      modalRegistration?.showModal();
    });
  });

  wizardPrev?.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      saveDraft();
      renderWizard();
    }
  });

  wizardClear?.addEventListener('click', () => {
    if (!confirm('Deseja limpar todos os campos preenchidos do formulário?')) return;
    regForm?.reset();
    localStorage.removeItem(DRAFT_KEY);
    lastSavedRegistration = null;
    if (wizardSuccessBox) wizardSuccessBox.hidden = true;
    currentStep = 0;
    renderWizard();
  });

  const validateCurrentStep = () => {
    const activeFieldset = wizardSteps[currentStep];
    if (!activeFieldset) return true;

    const fields = Array.from(activeFieldset.querySelectorAll('input, select, textarea'));
    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
      if (field.type === 'file' && field.files && field.files[0]) {
        if (field.files[0].size > 10 * 1024 * 1024) {
          if (wizardStatus) {
            wizardStatus.textContent = 'Cada arquivo deve ter no máximo 10 MB.';
            wizardStatus.classList.add('wizard-status--error');
          }
          return false;
        }
      }
    }
    return true;
  };

  wizardNext?.addEventListener('click', async () => {
    if (!validateCurrentStep()) return;

    if (currentStep < wizardSteps.length - 1) {
      currentStep += 1;
      saveDraft();
      renderWizard();
      return;
    }

    // Final Step: Save to IndexedDB
    const formData = collectFormData();
    try {
      const saved = await window.ADPCStorage.saveRegistration(formData);
      lastSavedRegistration = saved;
      localStorage.removeItem(DRAFT_KEY);
      await updateTransparencyKPIs();

      if (wizardProtocolTitle) {
        wizardProtocolTitle.textContent = `Inscrição concluída! Protocolo: ${saved.protocol}`;
      }
      if (wizardProtocolDesc) {
        wizardProtocolDesc.textContent = `O cadastro de ${saved.atleta || 'atleta'} (${saved.unidade || 'ADPC'}) foi salvo no ambiente da ADPC. Agora você pode imprimir a ficha oficial com o escudo do clube ou confirmar pelo WhatsApp.`;
      }
      if (wizardSuccessBox) {
        wizardSuccessBox.hidden = false;
        wizardSuccessBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      if (wizardStatus) {
        wizardStatus.textContent = 'Erro ao salvar inscrição no armazenamento local. Tente novamente.';
        wizardStatus.classList.add('wizard-status--error');
      }
    }
  });

  wizardPrint?.addEventListener('click', () => {
    const data = lastSavedRegistration || collectFormData();
    printAthleteSheet(data);
  });

  wizardPrintFinal?.addEventListener('click', () => {
    const data = lastSavedRegistration || collectFormData();
    printAthleteSheet(data);
  });

  wizardWhatsappFinal?.addEventListener('click', () => {
    const d = lastSavedRegistration || collectFormData();
    const text = `Olá, ADPC! Concluí a inscrição no Projeto Bom na Escola, Bom de Bola.\nProtocolo: ${d.protocol || 'Gerado no site'}\nUnidade: ${d.unidade || ''}\nResponsável: ${d.responsavel || ''}\nTelefone: ${d.tel1 || ''}`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  });

  wizardNewReg?.addEventListener('click', () => {
    regForm?.reset();
    lastSavedRegistration = null;
    localStorage.removeItem(DRAFT_KEY);
    if (wizardSuccessBox) wizardSuccessBox.hidden = true;
    currentStep = 0;
    renderWizard();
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
    el.addEventListener('input', () => applyMask(el));
  });

  /* ------------------------------------------------------------------------
     9. Admin Workspace (Publish Docs, View/Export Registrations, Backup JSON)
     ------------------------------------------------------------------------ */
  const adminGate = document.getElementById('admin-gate');
  const adminWorkspace = document.getElementById('admin-workspace');
  const adminLoginForm = document.getElementById('admin-login-form');
  const adminPinInput = document.getElementById('admin-pin-input');
  const adminLoginError = document.getElementById('admin-login-error');
  const adminTabs = document.querySelectorAll('[data-admin-tab]');
  const adminPanels = document.querySelectorAll('[data-admin-panel]');
  const adminDocForm = document.getElementById('admin-doc-form');
  const adminDocStatus = document.getElementById('admin-doc-status');
  const adminDocsList = document.getElementById('admin-docs-list');
  const adminDocsCount = document.getElementById('admin-docs-count');
  const adminRegsList = document.getElementById('admin-regs-list');
  const adminRegsCount = document.getElementById('admin-regs-count');
  const exportRegsCsvBtn = document.getElementById('export-regs-csv');
  const exportBackupBtn = document.getElementById('export-backup-btn');
  const importBackupInput = document.getElementById('import-backup-input');
  const backupStatus = document.getElementById('backup-status');

  let adminUnlocked = false;
  let adminFailedAttempts = 0;
  let adminLockUntil = 0;

  const openAdminModal = () => {
    if (adminLoginError) adminLoginError.textContent = '';
    if (adminUnlocked) {
      if (adminGate) adminGate.hidden = true;
      if (adminWorkspace) adminWorkspace.hidden = false;
      refreshAdminLists();
    } else {
      if (adminGate) adminGate.hidden = false;
      if (adminWorkspace) adminWorkspace.hidden = true;
      if (adminPinInput) adminPinInput.value = '';
    }
    modalAdmin?.showModal();
  };

  document.getElementById('open-admin-btn')?.addEventListener('click', openAdminModal);
  document.querySelectorAll('[data-open-admin]').forEach((btn) => {
    btn.addEventListener('click', openAdminModal);
  });

  adminLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const now = Date.now();
    if (now < adminLockUntil) {
      const secs = Math.ceil((adminLockUntil - now) / 1000);
      if (adminLoginError) adminLoginError.textContent = `Muitas tentativas. Aguarde ${secs}s para tentar novamente.`;
      return;
    }

    const pin = (adminPinInput?.value || '').trim().toUpperCase();
    const hash = window.crypto?.subtle ? await sha256Hex(pin) : '';
    const isValid = hash === ADMIN_PIN_SHA256;

    if (!isValid) {
      adminFailedAttempts += 1;
      if (adminFailedAttempts >= 5) {
        adminLockUntil = Date.now() + 30000;
        adminFailedAttempts = 0;
        if (adminLoginError) adminLoginError.textContent = 'Limite de tentativas excedido. Aguarde 30 segundos.';
      } else if (adminLoginError) {
        adminLoginError.textContent = `PIN incorreto. Tentativa ${adminFailedAttempts} de 5.`;
      }
      return;
    }

    adminFailedAttempts = 0;
    adminUnlocked = true;
    if (adminLoginError) adminLoginError.textContent = '';
    if (adminGate) adminGate.hidden = true;
    if (adminWorkspace) adminWorkspace.hidden = false;
    refreshAdminLists();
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

  adminDocForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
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

    let fileDataUrl = '';
    let fileName = '';
    let fileType = '';
    if (file) {
      fileDataUrl = await readFileAsDataUrl(file);
      fileName = file.name;
      fileType = file.type;
    }

    await window.ADPCStorage.saveDoc({
      title,
      category,
      year,
      source,
      summary,
      status: 'Publicado',
      fileDataUrl,
      fileName,
      fileType,
    });

    adminDocForm.reset();
    document.getElementById('new-doc-year').value = String(new Date().getFullYear());
    if (adminDocStatus) {
      adminDocStatus.classList.remove('wizard-status--error');
      adminDocStatus.textContent = 'Documento salvo e publicado no Portal da Transparência!';
    }
    await updateTransparencyKPIs();
    await refreshAdminLists();
  });

  const refreshAdminLists = async () => {
    if (!window.ADPCStorage) return;
    const [docs, regs] = await Promise.all([
      window.ADPCStorage.getAllDocs(),
      window.ADPCStorage.getAllRegistrations(),
    ]);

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
            <button type="button" class="btn btn--outline-dark btn--sm" data-del-doc="${escapeHtml(d.id)}">Excluir</button>
          </div>`
        )
        .join('');

      adminDocsList.querySelectorAll('[data-del-doc]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Deseja remover este documento do Portal da Transparência?')) return;
          await window.ADPCStorage.deleteDoc(btn.getAttribute('data-del-doc'));
          await updateTransparencyKPIs();
          await refreshAdminLists();
        });
      });
    }

    if (adminRegsCount) adminRegsCount.textContent = String(regs.length);
    if (adminRegsList) {
      if (regs.length === 0) {
        adminRegsList.innerHTML = `<div class="notice-box">Nenhuma inscrição salva ainda. As fichas concluídas no botão "Inscrever Atleta" aparecerão aqui automaticamente.</div>`;
      } else {
        adminRegsList.innerHTML = regs
          .map(
            (r) => `
            <div class="admin-row">
              <div>
                <strong>${escapeHtml(r.atleta || 'Sem nome')}</strong> · <span style="color: var(--adpc-blue); font-weight: 700;">${escapeHtml(r.protocol || '')}</span><br />
                <small>${escapeHtml(r.unidade || '')} · Escola: ${escapeHtml(r.escola || '')} · Resp.: ${escapeHtml(r.responsavel || '')} (${escapeHtml(r.tel1 || '')})</small>
              </div>
              <div style="display: flex; gap: 0.4rem;">
                <button type="button" class="btn btn--primary btn--sm" data-print-reg="${escapeHtml(r.id)}">Imprimir Ficha</button>
                <button type="button" class="btn btn--outline-dark btn--sm" data-del-reg="${escapeHtml(r.id)}">Excluir</button>
              </div>
            </div>`
          )
          .join('');

        adminRegsList.querySelectorAll('[data-print-reg]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const found = regs.find((x) => x.id === btn.getAttribute('data-print-reg'));
            if (found) printAthleteSheet(found);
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

  exportRegsCsvBtn?.addEventListener('click', async () => {
    const regs = await window.ADPCStorage.getAllRegistrations();
    if (!regs.length) {
      alert('Ainda não há inscrições armazenadas para exportar.');
      return;
    }
    const headers = ['Protocolo', 'Data', 'Unidade', 'Atleta', 'Nascimento', 'CPF', 'Escola', 'Ano', 'Camiseta', 'Calçado', 'Responsável', 'Telefone'];
    const rows = regs.map((r) => [
      r.protocol,
      r.createdAt?.slice(0, 10),
      r.unidade,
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

  // Boot
  renderWizard();
  updateTransparencyKPIs();
})();
