const express = require('express');
const router = express.Router();
const db = require('../db');
const requireAuth = require('../middleware/requireAuth');

router.use(requireAuth);

// ───────────────────────── helpers ─────────────────────────
function slugify(s) {
  return (s || '').toString().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'funil';
}

function slugUnico(base, ignorarId) {
  let slug = base, n = 1;
  while (true) {
    const ex = db.prepare('SELECT id FROM funis WHERE slug = ?').get(slug);
    if (!ex || (ignorarId && ex.id == ignorarId)) return slug;
    slug = base + '-' + (++n);
  }
}

function ofertaPadrao() {
  return {
    strip: 'Vagas limitadas — Acesso imediato',
    eyebrow: 'Selecione um plano',
    titulo: 'Acesso ao Grupinho',
    vip: {
      tag: 'VIP', rec: 'Recomendado — O mais vendido',
      preco_de: '', preco: '49', centavos: '90', badge: 'Melhor oferta',
      features: [
        'Acesso completo ao Grupinho VIP',
        '+10.000 mulheres ativas',
        'Mulheres perto de voce',
        'Videos e fotos exclusivas',
        'Prioridade em novos conteudos',
        'Encontros garantidos'
      ],
      btn_texto: 'Quero ser VIP', btn_link: 'https://pay.kirvano.com/e2282b4c-878c-4bcd-becb-1977dfd6d2b8'
    },
    basico: {
      tag: 'Basico', preco_de: '', preco: '29', centavos: '90',
      features: [
        'Acesso ao Grupinho VIP',
        '+10.000 mulheres ativas',
        'Mulheres perto de voce'
      ],
      btn_texto: 'Entrar no Grupo', btn_link: 'https://pay.kirvano.com/0f393085-4960-4c71-9efe-faee8ba51d3f'
    },
    downsell: {
      ativo: true, badge: 'Ultima vaga disponivel', titulo: 'Voce estava quase la...',
      sub: 'Acesso completo por apenas', preco: '19', centavos: '90',
      preco_de: 'De R$29,90 — pagamento unico', timer: 240,
      copy: 'Mulheres <strong>perto de voce</strong> estao no grupo agora mesmo. Elas nao vao esperar.',
      btn_texto: 'Garantir minha vaga agora', btn_link: 'https://pay.kirvano.com/5c1f6390-8999-4740-b16f-51380e1097e4',
      free_ativo: true, free_lbl: 'Entre no grupo gratis!',
      free_desc: 'Grupinho de previas no Telegram', free_link: 'https://t.me/+H9ai2nspgCwwMzcx'
    }
  };
}

function linhas(s) {
  return (s || '').split('\n').map(x => x.trim()).filter(Boolean);
}

function montarOferta(body) {
  const o = body.oferta || {};
  const vip = o.vip || {}, bas = o.basico || {}, dn = o.downsell || {};
  return {
    strip: o.strip || '', eyebrow: o.eyebrow || '', titulo: o.titulo || '',
    vip: {
      tag: vip.tag || '', rec: vip.rec || '', preco_de: vip.preco_de || '',
      preco: vip.preco || '', centavos: vip.centavos || '', badge: vip.badge || '',
      features: linhas(vip.features_raw), btn_texto: vip.btn_texto || '', btn_link: vip.btn_link || ''
    },
    basico: {
      tag: bas.tag || '', preco_de: bas.preco_de || '', preco: bas.preco || '',
      centavos: bas.centavos || '', features: linhas(bas.features_raw),
      btn_texto: bas.btn_texto || '', btn_link: bas.btn_link || ''
    },
    downsell: {
      ativo: dn.ativo === 'on' || dn.ativo === 'true' || dn.ativo === true,
      badge: dn.badge || '', titulo: dn.titulo || '', sub: dn.sub || '',
      preco: dn.preco || '', centavos: dn.centavos || '', preco_de: dn.preco_de || '',
      timer: parseInt(dn.timer) || 240, copy: dn.copy || '',
      btn_texto: dn.btn_texto || '', btn_link: dn.btn_link || '',
      free_ativo: dn.free_ativo === 'on' || dn.free_ativo === 'true' || dn.free_ativo === true,
      free_lbl: dn.free_lbl || '', free_desc: dn.free_desc || '', free_link: dn.free_link || ''
    }
  };
}

function camposFunil(body) {
  return {
    nome: (body.nome || 'Funil sem nome').trim(),
    ativo: body.ativo ? 1 : 0,
    tipo: body.tipo === 'pagina' ? 'pagina' : 'completo',
    model_name: (body.model_name || '').trim(),
    model_photo: (body.model_photo || '').trim(),
    model_background: (body.model_background || '').trim(),
    video_url: (body.video_url || '').trim(),
    intro_titulo: (body.intro_titulo || '').trim(),
    intro_texto: (body.intro_texto || '').trim(),
    intro_duracao: Math.max(1, Math.min(20, parseInt(body.intro_duracao) || 4)),
    tempo_ate_chamada: Math.max(0, Math.min(60, parseInt(body.tempo_ate_chamada) || 4)),
    fim_titulo: (body.fim_titulo || '').trim(),
    fim_texto: (body.fim_texto || '').trim(),
    fim_btn: (body.fim_btn || '').trim(),
    oferta: JSON.stringify(montarOferta(body)),
    back_modo: body.back_modo === 'url' ? 'url' : 'popup',
    back_url: (body.back_url || '').trim(),
    call_ordem: ['chamada_primeiro','pagina_primeiro'].includes(body.call_ordem) ? body.call_ordem : 'chamada_primeiro',
    fim_redirect_seg: Math.max(0, Math.min(30, parseInt(body.fim_redirect_seg) || 5))
  };
}

// ───────────────────────── rotas ─────────────────────────
router.get('/', (req, res) => res.redirect('/admin/funis'));

router.get('/admin/funis', (req, res) => {
  const funis = db.prepare('SELECT * FROM funis ORDER BY created_at DESC').all();
  res.render('admin/funis', { funis });
});

router.get('/admin/funis/novo', (req, res) => {
  const tipoNovo = req.query.tipo === 'pagina' ? 'pagina' : 'completo';
  res.render('admin/editor', { funil: null, oferta: ofertaPadrao(), tipoNovo });
});

router.post('/admin/funis', (req, res) => {
  const c = camposFunil(req.body);
  const slug = slugUnico(slugify(req.body.slug || c.nome));
  const info = db.prepare(`INSERT INTO funis
    (slug,nome,ativo,tipo,model_name,model_photo,model_background,video_url,
     intro_titulo,intro_texto,intro_duracao,tempo_ate_chamada,
     fim_titulo,fim_texto,fim_btn,oferta,back_modo,back_url,call_ordem,fim_redirect_seg)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(slug, c.nome, c.ativo, c.tipo, c.model_name, c.model_photo, c.model_background,
         c.video_url, c.intro_titulo, c.intro_texto, c.intro_duracao, c.tempo_ate_chamada,
         c.fim_titulo, c.fim_texto, c.fim_btn, c.oferta, c.back_modo, c.back_url, c.call_ordem, c.fim_redirect_seg);
  res.redirect('/admin/funis/' + info.lastInsertRowid);
});

router.get('/admin/funis/:id', (req, res) => {
  const funil = db.prepare('SELECT * FROM funis WHERE id = ?').get(req.params.id);
  if (!funil) return res.redirect('/admin/funis');
  let oferta = ofertaPadrao();
  try { oferta = Object.assign(ofertaPadrao(), JSON.parse(funil.oferta || '{}')); } catch (e) {}
  res.render('admin/editor', { funil, oferta, tipoNovo: 'completo' });
});

router.post('/admin/funis/:id', (req, res) => {
  const atual = db.prepare('SELECT * FROM funis WHERE id = ?').get(req.params.id);
  if (!atual) return res.redirect('/admin/funis');
  const c = camposFunil(req.body);
  const slug = slugUnico(slugify(req.body.slug || c.nome), atual.id);
  db.prepare(`UPDATE funis SET
    slug=?,nome=?,ativo=?,tipo=?,model_name=?,model_photo=?,model_background=?,video_url=?,
    intro_titulo=?,intro_texto=?,intro_duracao=?,tempo_ate_chamada=?,
    fim_titulo=?,fim_texto=?,fim_btn=?,oferta=?,back_modo=?,back_url=?,call_ordem=?,fim_redirect_seg=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(slug, c.nome, c.ativo, c.tipo, c.model_name, c.model_photo, c.model_background,
         c.video_url, c.intro_titulo, c.intro_texto, c.intro_duracao, c.tempo_ate_chamada,
         c.fim_titulo, c.fim_texto, c.fim_btn, c.oferta, c.back_modo, c.back_url, c.call_ordem, c.fim_redirect_seg, atual.id);
  res.redirect('/admin/funis/' + atual.id);
});

router.post('/admin/funis/:id/duplicar', (req, res) => {
  const f = db.prepare('SELECT * FROM funis WHERE id = ?').get(req.params.id);
  if (!f) return res.redirect('/admin/funis');
  const slug = slugUnico(slugify(f.slug + '-copia'));
  db.prepare(`INSERT INTO funis
    (slug,nome,ativo,tipo,model_name,model_photo,model_background,video_url,
     intro_titulo,intro_texto,intro_duracao,tempo_ate_chamada,
     fim_titulo,fim_texto,fim_btn,oferta,back_modo,back_url,call_ordem,fim_redirect_seg)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(slug, f.nome + ' (copia)', 0, f.tipo || 'completo', f.model_name, f.model_photo,
         f.model_background, f.video_url, f.intro_titulo, f.intro_texto, f.intro_duracao,
         f.tempo_ate_chamada, f.fim_titulo, f.fim_texto, f.fim_btn, f.oferta,
         f.back_modo, f.back_url, f.call_ordem || 'chamada_primeiro', f.fim_redirect_seg || 5);
  res.redirect('/admin/funis');
});

router.post('/admin/funis/:id/toggle', (req, res) => {
  const f = db.prepare('SELECT ativo FROM funis WHERE id = ?').get(req.params.id);
  if (f) db.prepare('UPDATE funis SET ativo = ? WHERE id = ?').run(f.ativo ? 0 : 1, req.params.id);
  res.redirect('/admin/funis');
});

router.post('/admin/funis/:id/excluir', (req, res) => {
  db.prepare('DELETE FROM funis WHERE id = ?').run(req.params.id);
  db.prepare('DELETE FROM eventos WHERE funil_id = ?').run(req.params.id);
  res.redirect('/admin/funis');
});

// ───────────────────────── importacao CSV Kirvano ─────────────────────────
// Mapeamento padrao de valor -> plano. O usuario pode ajustar na tela.
const MAPA_PADRAO = [
  { valor: 4990, plano: 'vip' },
  { valor: 2990, plano: 'basico' },
  { valor: 1990, plano: 'downsell' },
  { valor: 5979, plano: 'vip' }   // VIP + OrderBump vitalicio
];

function classificarPorValor(cents, mapa) {
  for (const r of mapa) if (r.valor === cents) return r.plano;
  return 'outro';
}

function parseDataBR(s) {
  // "27/05/2026 15:18" -> Date em BRT (-03:00) -> ISO UTC para SQLite
  if (!s) return null;
  const m = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi] = m;
  return new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:00-03:00`).toISOString().replace('T',' ').slice(0,23);
}

function valorBRparaCents(s) {
  if (!s) return 0;
  // "R$ 49,90" ou "R$\u00a049,90" -> 4990
  const num = String(s).replace(/[^\d,.\-]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');
  const v = parseFloat(num);
  return isNaN(v) ? 0 : Math.round(v * 100);
}

function normalizarStatusBR(s) {
  const t = String(s||'').toLowerCase().trim();
  if (t.startsWith('aprov') || t === 'paid' || t === 'approved') return 'approved';
  if (t.startsWith('pend') || t === 'aguardando') return 'pending';
  if (t.startsWith('estorn') || t.startsWith('reembol') || t === 'refunded') return 'refunded';
  if (t.startsWith('charge')) return 'chargeback';
  if (t.startsWith('cancel')) return 'canceled';
  return t || 'pending';
}

function normalizarMetodo(s){
  const t = String(s||'').toLowerCase().trim();
  if (t === 'pix') return 'pix';
  if (t.includes('cart') || t === 'credit_card') return 'credit_card';
  if (t === 'boleto') return 'boleto';
  return t || '';
}

router.get('/admin/import', (req, res) => {
  const funis = db.prepare('SELECT id,nome FROM funis ORDER BY nome').all();
  res.render('admin/import', { funis });
});

// Recebe { funilId, mapa, vendas[] } e insere (ignora duplicadas por transacao_id)
router.post('/admin/import/confirmar', (req, res) => {
  try {
    const { funilId, mapa, vendas } = req.body || {};
    if (!funilId || !Array.isArray(vendas)) return res.status(400).json({ ok:false, erro:'dados invalidos' });

    const mapaOK = Array.isArray(mapa) && mapa.length ? mapa : MAPA_PADRAO;
    const stmt = db.prepare(`INSERT INTO vendas
      (funil_id, session_id, plano, status, valor_cents, moeda, metodo, transacao_id, plataforma, email, raw, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const existe = db.prepare('SELECT id FROM vendas WHERE transacao_id = ?');

    let inseridas = 0, duplicadas = 0, erros = 0;
    for (const v of vendas) {
      try {
        const tx = String(v.transacao_id || '');
        if (tx && existe.get(tx)) { duplicadas++; continue; }
        const valor_cents = parseInt(v.valor_cents) || 0;
        const plano = v.plano_override || classificarPorValor(valor_cents, mapaOK);
        const status = normalizarStatusBR(v.status);
        const metodo = normalizarMetodo(v.metodo);
        const created = v.created_at || new Date().toISOString().replace('T',' ').slice(0,23);
        stmt.run(funilId, '', plano, status, valor_cents, 'BRL', metodo, tx, 'kirvano_csv',
                 String(v.email||''), JSON.stringify(v.raw||{}), created, created);
        inseridas++;
      } catch(e) { erros++; }
    }
    res.json({ ok:true, inseridas, duplicadas, erros });
  } catch (e) {
    console.error('import erro', e);
    res.status(500).json({ ok:false, erro: e.message });
  }
});

// ───────────────────────── dashboard ─────────────────────────
// Timezone Brasilia (UTC-3) fixo em todas as queries — independe do TZ do host.
const TZ = '-03:00';

// Retorna { fromISO, toISO } em UTC para comparar com created_at do SQLite.
// 'fromISO' inclusivo, 'toISO' exclusivo. fromBR/toBR sao os limites em BRT (so pra label).
function rangeDoPeriodo(periodo, customFrom, customTo) {
  // "agora" em BRT
  const agoraUTC = new Date();
  const agoraBRT = new Date(agoraUTC.getTime() - 3 * 3600 * 1000);
  function ymd(d){ return d.toISOString().slice(0,10); }
  function diaBRT(offsetDias){
    const d = new Date(agoraBRT.getTime() + offsetDias * 86400000);
    return ymd(d);
  }
  // converte 'YYYY-MM-DD' BRT pra timestamp UTC (00:00 BRT = 03:00 UTC)
  function brtParaUtc(ymdStr, fimDoDia){
    const base = ymdStr + (fimDoDia ? 'T23:59:59.999' : 'T00:00:00.000') + '-03:00';
    return new Date(base).toISOString().replace('T',' ').slice(0,23);
  }

  let fromBR, toBR;
  if (periodo === 'hoje') {
    fromBR = diaBRT(0); toBR = diaBRT(0);
  } else if (periodo === 'ontem') {
    fromBR = diaBRT(-1); toBR = diaBRT(-1);
  } else if (periodo === '7d') {
    fromBR = diaBRT(-6); toBR = diaBRT(0);
  } else if (periodo === '30d') {
    fromBR = diaBRT(-29); toBR = diaBRT(0);
  } else if (periodo === 'mes') {
    // mes corrente em BRT
    const m = agoraBRT.toISOString().slice(0,7);
    fromBR = m + '-01'; toBR = diaBRT(0);
  } else if (periodo === 'custom') {
    fromBR = (customFrom || diaBRT(-6)).slice(0,10);
    toBR = (customTo || diaBRT(0)).slice(0,10);
    if (fromBR > toBR) { const tmp = fromBR; fromBR = toBR; toBR = tmp; }
  } else {
    // 'tudo'
    return { fromUTC: '1970-01-01 00:00:00.000', toUTC: '2999-12-31 23:59:59.999', fromBR: null, toBR: null, diasNoPeriodo: 99999 };
  }

  const fromUTC = brtParaUtc(fromBR, false);
  const toUTC = brtParaUtc(toBR, true);
  const diasNoPeriodo = Math.round((new Date(toBR) - new Date(fromBR)) / 86400000) + 1;

  return { fromUTC, toUTC, fromBR, toBR, diasNoPeriodo };
}

// Aplica filtro UTM extra (utm_source/medium/campaign/content)
function condicoesUtm(utm) {
  const conds = [];
  const params = [];
  ['utm_source','utm_medium','utm_campaign','utm_content'].forEach(k => {
    if (utm && utm[k]) { conds.push(`${k} = ?`); params.push(utm[k]); }
  });
  return { sql: conds.length ? ' AND ' + conds.join(' AND ') : '', params };
}

// Calcula todas as metricas pra um intervalo dado
function calcularMetricasEventos(funilId, fromUTC, toUTC, utm) {
  const filtroBase = `funil_id = ? AND created_at >= ? AND created_at <= ?`;
  const utmExtra = condicoesUtm(utm);
  const filtro = filtroBase + utmExtra.sql;
  const baseParams = [funilId, fromUTC, toUTC, ...utmExtra.params];

  const sessoes = tipo => db.prepare(
    `SELECT COUNT(DISTINCT session_id) c FROM eventos WHERE ${filtro} AND tipo = ?`
  ).get(...baseParams, tipo).c;

  // cliques: agora trazemos UNICOS por sessao (sessoes que clicaram naquele plano)
  const cliquesUnicos = alvo => db.prepare(
    `SELECT COUNT(DISTINCT session_id) c FROM eventos
     WHERE ${filtro} AND tipo='click' AND json_extract(dados,'$.alvo') = ?`
  ).get(...baseParams, alvo).c;

  // total de cliques (pra medir hesitacao = sessao que clica varias vezes)
  const cliquesTotal = alvo => db.prepare(
    `SELECT COUNT(*) c FROM eventos
     WHERE ${filtro} AND tipo='click' AND json_extract(dados,'$.alvo') = ?`
  ).get(...baseParams, alvo).c;

  const tempoMedioHangup = db.prepare(
    `SELECT AVG(CAST(json_extract(dados,'$.segundos') AS REAL)) m
     FROM eventos WHERE ${filtro} AND tipo='call_hangup'`
  ).get(...baseParams).m;

  return {
    view: sessoes('view'),
    ring: sessoes('call_ring'),
    accept: sessoes('call_accept'),
    decline: sessoes('call_decline'),
    complete: sessoes('call_complete'),
    hangup: sessoes('call_hangup'),
    offer: sessoes('offer_view'),
    downsell: sessoes('downsell_view'),
    offer_back: sessoes('offer_view') ? db.prepare(`SELECT COUNT(DISTINCT session_id) c FROM eventos WHERE ${filtro} AND tipo='offer_back'`).get(...baseParams).c : 0,
    click_vip_uniq: cliquesUnicos('vip'),
    click_basico_uniq: cliquesUnicos('basico'),
    click_downsell_uniq: cliquesUnicos('downsell'),
    click_vip_total: cliquesTotal('vip'),
    click_basico_total: cliquesTotal('basico'),
    click_downsell_total: cliquesTotal('downsell'),
    tempo_medio_hangup: tempoMedioHangup ? Math.round(tempoMedioHangup) : 0
  };
}

// Vendas: agrupado por plano e status
function calcularMetricasVendas(funilId, fromUTC, toUTC) {
  const rows = db.prepare(
    `SELECT plano, status, COUNT(*) qtd, COALESCE(SUM(valor_cents),0) valor
     FROM vendas WHERE funil_id = ? AND created_at >= ? AND created_at <= ?
     GROUP BY plano, status`
  ).all(funilId, fromUTC, toUTC);

  const total = { qtd: 0, valor: 0, aprovadas: 0, aprovadas_valor: 0, pendentes: 0, reembolsadas: 0 };
  const porPlano = {};
  ['vip','basico','downsell','outro'].forEach(p => {
    porPlano[p] = { qtd_total: 0, qtd_aprov: 0, valor_aprov: 0, qtd_pend: 0 };
  });

  rows.forEach(r => {
    const p = porPlano[r.plano] || (porPlano[r.plano] = { qtd_total: 0, qtd_aprov: 0, valor_aprov: 0, qtd_pend: 0 });
    p.qtd_total += r.qtd;
    total.qtd += r.qtd;
    if (r.status === 'approved') {
      p.qtd_aprov += r.qtd; p.valor_aprov += r.valor;
      total.aprovadas += r.qtd; total.aprovadas_valor += r.valor; total.valor += r.valor;
    } else if (r.status === 'pending') {
      p.qtd_pend += r.qtd; total.pendentes += r.qtd;
    } else if (r.status === 'refunded' || r.status === 'chargeback') {
      total.reembolsadas += r.qtd;
    }
  });

  return { total, porPlano };
}

// Sessoes que clicaram em cada plano (pra calcular CVR clique->venda)
function sessoesQueClicaram(funilId, fromUTC, toUTC, alvo) {
  return db.prepare(
    `SELECT DISTINCT session_id FROM eventos
     WHERE funil_id = ? AND created_at >= ? AND created_at <= ?
     AND tipo='click' AND json_extract(dados,'$.alvo') = ?`
  ).all(funilId, fromUTC, toUTC, alvo).map(r => r.session_id);
}

// Distribuicao por hora do dia (24 buckets) — views, cliques, vendas aprovadas
function distribuicaoPorHora(funilId, fromUTC, toUTC, utm) {
  const utmExtra = condicoesUtm(utm);
  const horas = Array.from({length: 24}, (_,h) => ({ h, views: 0, cliques: 0, vendas: 0 }));

  const evs = db.prepare(
    `SELECT CAST(strftime('%H', created_at, '${TZ}') AS INTEGER) h, tipo, COUNT(DISTINCT session_id) c
     FROM eventos WHERE funil_id = ? AND created_at >= ? AND created_at <= ?${utmExtra.sql}
     AND tipo IN ('view','click') GROUP BY h, tipo`
  ).all(funilId, fromUTC, toUTC, ...utmExtra.params);
  evs.forEach(r => {
    if (r.tipo === 'view') horas[r.h].views = r.c;
    else if (r.tipo === 'click') horas[r.h].cliques = r.c;
  });

  const vs = db.prepare(
    `SELECT CAST(strftime('%H', created_at, '${TZ}') AS INTEGER) h, COUNT(*) c
     FROM vendas WHERE funil_id = ? AND status='approved' AND created_at >= ? AND created_at <= ?
     GROUP BY h`
  ).all(funilId, fromUTC, toUTC);
  vs.forEach(r => { horas[r.h].vendas = r.c; });

  return horas;
}

// Top UTMs por sessoes
function topUtms(funilId, fromUTC, toUTC) {
  return db.prepare(
    `SELECT
       COALESCE(NULLIF(utm_source,''), '(direto)') src,
       COALESCE(NULLIF(utm_campaign,''),'(sem)') camp,
       COUNT(DISTINCT session_id) sessoes
     FROM eventos WHERE funil_id = ? AND created_at >= ? AND created_at <= ?
     AND tipo='view' GROUP BY src, camp ORDER BY sessoes DESC LIMIT 10`
  ).all(funilId, fromUTC, toUTC);
}

// Ultimas vendas
function ultimasVendas(funilId, limit) {
  return db.prepare(
    `SELECT plano, status, valor_cents, metodo, email, created_at, session_id, source
     FROM vendas WHERE funil_id = ? ORDER BY id DESC LIMIT ?`
  ).all(funilId, limit);
}

// Metricas da pagina /ultima-vaga (recovery)
function metricasUltimaVaga(funilId, fromUTC, toUTC) {
  // visitas: contagem distinta de session_id em eventos tipo 'ultima_vaga_view'
  const views = db.prepare(
    `SELECT COUNT(DISTINCT session_id) c FROM eventos
     WHERE funil_id = ? AND created_at >= ? AND created_at <= ? AND tipo = 'ultima_vaga_view'`
  ).get(funilId, fromUTC, toUTC).c;

  // cliques unicos: sessoes que dispararam 'click' com source=ultima-vaga
  const cliques = db.prepare(
    `SELECT COUNT(DISTINCT session_id) c FROM eventos
     WHERE funil_id = ? AND created_at >= ? AND created_at <= ?
     AND tipo='click' AND json_extract(dados,'$.source') = 'ultima-vaga'`
  ).get(funilId, fromUTC, toUTC).c;

  // vendas aprovadas dessa pagina
  const v = db.prepare(
    `SELECT COUNT(*) qtd, COALESCE(SUM(valor_cents),0) valor FROM vendas
     WHERE funil_id = ? AND created_at >= ? AND created_at <= ?
     AND status='approved' AND source='ultima-vaga'`
  ).get(funilId, fromUTC, toUTC);

  return { views, cliques, vendas: v.qtd, receita: v.valor };
}

router.get('/admin/dashboard', (req, res) => {
  const funis = db.prepare('SELECT id,nome,slug FROM funis ORDER BY nome').all();
  const funilId = req.query.funil || (funis[0] && String(funis[0].id)) || null;
  const periodosValidos = ['hoje','ontem','7d','30d','mes','tudo','custom'];
  const periodo = periodosValidos.includes(req.query.periodo) ? req.query.periodo : '7d';
  const compararAtivo = req.query.comparar !== '0'; // ativo por padrao

  const utm = {
    utm_source: (req.query.utm_source || '').trim(),
    utm_medium: (req.query.utm_medium || '').trim(),
    utm_campaign: (req.query.utm_campaign || '').trim(),
    utm_content: (req.query.utm_content || '').trim()
  };

  let dash = null, funilSel = null;

  if (funilId) {
    funilSel = db.prepare('SELECT * FROM funis WHERE id = ?').get(funilId);
    if (funilSel) {
      const range = rangeDoPeriodo(periodo, req.query.from, req.query.to);

      const m = calcularMetricasEventos(funilId, range.fromUTC, range.toUTC, utm);
      const vendas = calcularMetricasVendas(funilId, range.fromUTC, range.toUTC);

      // CVR clique -> venda (por sessao)
      const cvr = {};
      ['vip','basico','downsell'].forEach(plano => {
        const sess = sessoesQueClicaram(funilId, range.fromUTC, range.toUTC, plano);
        cvr[plano] = {
          cliques_uniq: sess.length,
          vendas_aprov: vendas.porPlano[plano] ? vendas.porPlano[plano].qtd_aprov : 0,
          vendas_total: vendas.porPlano[plano] ? vendas.porPlano[plano].qtd_total : 0,
          valor_aprov: vendas.porPlano[plano] ? vendas.porPlano[plano].valor_aprov : 0
        };
      });

      const horas = distribuicaoPorHora(funilId, range.fromUTC, range.toUTC, utm);
      const utms = topUtms(funilId, range.fromUTC, range.toUTC);
      const recentes = ultimasVendas(funilId, 15);
      const recovery = metricasUltimaVaga(funilId, range.fromUTC, range.toUTC);

      // Comparativo: periodo anterior de mesmo tamanho
      let comparativo = null;
      if (compararAtivo && periodo !== 'tudo' && range.fromBR) {
        const dias = range.diasNoPeriodo;
        const dAnt = new Date(range.fromBR);
        dAnt.setDate(dAnt.getDate() - dias);
        const fromAntBR = dAnt.toISOString().slice(0,10);
        const dAnt2 = new Date(range.fromBR);
        dAnt2.setDate(dAnt2.getDate() - 1);
        const toAntBR = dAnt2.toISOString().slice(0,10);
        const fromAntUTC = new Date(fromAntBR + 'T00:00:00.000-03:00').toISOString().replace('T',' ').slice(0,23);
        const toAntUTC = new Date(toAntBR + 'T23:59:59.999-03:00').toISOString().replace('T',' ').slice(0,23);

        const mAnt = calcularMetricasEventos(funilId, fromAntUTC, toAntUTC, utm);
        const vendasAnt = calcularMetricasVendas(funilId, fromAntUTC, toAntUTC);
        comparativo = {
          fromBR: fromAntBR, toBR: toAntBR,
          m: mAnt, vendas: vendasAnt
        };
      }

      dash = { m, vendas, cvr, horas, utms, recentes, recovery, range, comparativo };
    }
  }

  res.render('admin/dashboard', { funis, funilId, funilSel, periodo, dash, utm, compararAtivo, fromCustom: req.query.from || '', toCustom: req.query.to || '' });
});

module.exports = router;
