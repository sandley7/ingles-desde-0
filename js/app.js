/* Páginas, navegación y acciones del libro. */
(() => {
  const Y = LIBRO.yo;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('#contenido'), dialogo = $('#dialogo');
  const ancho = matchMedia('(min-width: 1060px)'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => n.toLocaleString('es-PE').replace(/,/g, '.');
  const plano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const icono = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const texto = t => esc(t).replace(/✗/g, '<span class="mal">✗</span>').replace(/✓/g, '<span class="ok">✓</span>');
  const cuantas = (n, una, varias) => `${num(n)} ${n === 1 ? una : varias}`;

  /* ---------- Avisos y diálogos ---------- */
  let relojAviso;
  function avisar(t) {
    const a = $('#aviso');
    a.textContent = t; a.classList.add('sale');
    clearTimeout(relojAviso); relojAviso = setTimeout(() => a.classList.remove('sale'), 3800);
  }
  LIBRO.alFallar = () => avisar('No se pudo guardar: el navegador bloquea el almacenamiento o está lleno. Descarga una copia desde Ajustes.');

  let sucio = () => false, origen = null;
  function abrir(html, cambios = () => false) {
    dialogo.innerHTML = html;
    dialogo.setAttribute('aria-labelledby', 'dt');
    sucio = cambios;
    dialogo.showModal();
  }
  const cerrar = () => { sucio = () => false; dialogo.close(); };
  const puedeCerrar = () => !sucio() || confirm('Hay cambios sin guardar. ¿Quieres descartarlos?');
  /* Al cerrar, el foco vuelve a la entrada desde la que se abrió. */
  dialogo.addEventListener('close', () => {
    if (origen && (document.activeElement === document.body || !document.activeElement)) { const d = `[data-k="${CSS.escape(origen)}"] `; ($(d + 'summary') || $(d + 'button'))?.focus({ preventScroll: true }); }
  });
  addEventListener('beforeunload', e => { if (dialogo.open && sucio()) e.preventDefault(); });
  dialogo.addEventListener('cancel', e => { if (!puedeCerrar()) e.preventDefault(); });
  dialogo.addEventListener('click', e => { if (e.target === dialogo && puedeCerrar()) cerrar(); });
  function confirmar(titulo, detalle, boton, hacer) {
    abrir(`<h2 id="dt">${esc(titulo)}</h2><p>${esc(detalle)}</p><div class="fila"><button class="bt" data-a="cerrar" autofocus>Cancelar</button><button class="bt peligro" id="si">${esc(boton)}</button></div>`);
    $('#si').onclick = () => { cerrar(); hacer(); };
  }

  /* ---------- Numeración de páginas ---------- */
  /* Cada capítulo empieza en página par (la izquierda) y ocupa un número par de páginas. */
  const paginas = [], inicio = new Map();
  /* Unas 5 entradas por página, repartidas para que la última no quede casi vacía. */
  const cuantasPaginas = c => c.propio ? 1 : Math.max(1, Math.round(c.n / 5));
  const desde = (c, i) => Math.floor(i * c.n / cuantasPaginas(c));   // primera entrada de la página i
  const enCual = (c, n) => Math.ceil(n * cuantasPaginas(c) / c.n) - 1; // página donde cae la entrada n
  (function numerar() {
    let n = 2;
    const poner = (id, cuantasPag) => {
      inicio.set(id, n);
      const total = cuantasPag + cuantasPag % 2;
      for (let i = 0; i < total; i++) paginas[n++] = { cap: id, i, blanca: i >= cuantasPag };
    };
    [...LIBRO.caps.values()].forEach(c => {
      poner(c.id, cuantasPaginas(c));
      if (c.id === 'empieza') poner('pronunciacion', 2);
    });
  })();
  const PRIMERA = 2, ULTIMA = paginas.length - 1;
  const paginaDe = k => {
    const [cap, n] = LIBRO.partir(k), c = LIBRO.caps.get(cap);
    return inicio.get(cap) + (c.propio ? 0 : enCual(c, n));
  };

  /* ---------- Pronunciación escrita ---------- */
  /* Las sílabas en MAYÚSCULAS son las fuertes: se muestran más anchas y pesadas. */
  function silabas(g) {
    return g.split(' ').map(w => w.split('-').map(s =>
      s.length && s === s.toUpperCase() && /[A-ZÑ]/.test(s) ? `<b>${esc(s.toLowerCase())}</b>` : esc(s)).join('<i>-</i>')).join(' ');
  }
  const guiaHtml = p => p && p.length ? `<span class="guia">${p.map(([w, g]) => `<span>${w ? `<em lang="en">${esc(w)}</em> ` : ''}${silabas(g)}</span>`).join('')}</span>` : '';
  const botonOir = (t, nombre) => `<button type="button" class="oir" data-a="oir" data-t="${esc(t)}" aria-label="Escuchar ${esc(nombre || t)}">${icono('audio')}${icono('parar')}</button>`;
  const seLee = e => !e.m && !/(^|\s)\+(\s|$)/.test(e.t) && AUDIO.suena(e.d || e.t);

  /* ---------- Entrada ---------- */
  function notaHtml(t) {
    return esc(t).replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '<b>$1</b>').replace(/\*(\S(?:[^*\n]*?\S)?)\*/g, '<i>$1</i>');
  }
  const ingles = e => e.m || e.d ? '' : ' lang="en" translate="no"';   // los demás títulos mezclan español
  function entradaHtml(e) {
    const on = Y.repaso.has(e.k), nota = Y.notas[e.k];
    return `<article class="entrada${on ? ' marcada' : ''}" data-k="${esc(e.k)}">
      <div class="voz">${seLee(e) ? botonOir(e.d || e.t) : '<span class="oir" style="visibility:hidden"></span>'}
        <div class="titulo"><h3${ingles(e)}>${texto(e.t)}</h3>${guiaHtml(e.p)}</div>
        <button type="button" class="repasar" data-a="marcar" aria-pressed="${on}" aria-label="${on ? 'Quitar del repaso' : 'Añadir al repaso'}: ${esc(e.t)}">${icono('repaso')}<span>${on ? 'En repaso' : 'Repasar'}</span></button>
        <details class="mas"><summary aria-label="Más opciones: ${esc(e.t)}">${icono('mas')}</summary><div>
          <button type="button" data-a="nota">${nota ? 'Editar mi nota' : 'Añadir una nota'}</button>
          <button type="button" data-a="editar">Editar la entrada</button>
          ${e.editada && !e.propia ? '<button type="button" data-a="restablecer">Volver al texto original</button>' : ''}
          ${e.propia ? '<button type="button" class="peligro" data-a="borrar-palabra">Eliminar la palabra</button>' : ''}
        </div></details>
      </div>
      <div class="cuerpo">
        ${e.c ? `<p class="origen">${esc(e.c)}</p>` : ''}
        ${e.e ? `<p class="es"><span>${texto(e.e)}</span></p>` : ''}
        ${(e.x || []).map(([en, tr]) => `<div class="ej">${AUDIO.suena(en) ? botonOir(en) : '<span></span>'}<p class="en" lang="en">${texto(en)}</p>${tr ? `<p class="tr"><span>${texto(tr)}</span></p>` : ''}</div>`).join('')}
        ${e.o ? `<p class="uso"><b>Nota:</b> ${texto(e.o)}</p>` : ''}
        ${nota ? `<div class="mia"><b>Mi nota:</b> ${notaHtml(nota)}</div>` : ''}
      </div></article>`;
  }
  function tapar(raiz) {
    $$('.es, .tr', raiz).forEach(p => {
      if (!p.closest('.estudio')) { ['tabindex', 'role', 'aria-label', 'aria-expanded'].forEach(a => p.removeAttribute(a)); return; }
      const vista = p.classList.contains('vista');
      p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-expanded', vista);
      if (vista) p.removeAttribute('aria-label');
      else p.setAttribute('aria-label', 'Mostrar la traducción de: ' + (p.matches('.tr') ? $('.en', p.parentNode) : $('h3', p.closest('.entrada'))).textContent);
    });
  }
  function repintar(k) {
    const el = $(`.entrada[data-k="${CSS.escape(k)}"]`), e = LIBRO.entrada(k);
    if (!el || !e) return;
    el.outerHTML = entradaHtml(e);
    const nuevo = $(`.entrada[data-k="${CSS.escape(k)}"]`);
    tapar(nuevo); vigilar(nuevo);
    return nuevo;
  }

  /* ---------- Páginas ---------- */
  const filaToc = (href, nombre, pag, avance) => `<li><a href="${href}"><span class="nombre">${esc(nombre)}</span><span class="guiones"><i style="width:${avance || 0}%"></i></span><span class="pag"><span class="oculto">página </span>${pag}</span></a></li>`;
  const nombreNivel = g => g.nivel ? `Nivel ${g.nivel}: ${g.t.charAt(0).toLowerCase() + g.t.slice(1)}` : g.t;

  /* El título corrido hace de encabezado principal cuando la página no abre capítulo. */
  const cabeza = (titulo, n, primera, guias = '') => `<header class="cabeza">${primera ? `<h1 tabindex="-1">${esc(titulo)}<span class="oculto">, página ${n}</span></h1>` : `<span>${esc(titulo)}</span>`}${guias}</header>`;
  function paginaHtml(n, lugar) {
    const p = paginas[n], folio = `<p class="folio">${n}</p>`, lado = `pagina ${n % 2 ? 'der' : 'izq'}`;
    if (p.cap === 'pronunciacion') return `<section class="${lado}">${guiaPagina(p.i, n, lugar === 0)}${folio}</section>`;
    const c = LIBRO.caps.get(p.cap);
    if (p.blanca) {
      const sig = paginas[n + 1];
      return `<section class="${lado}"><div class="fin"><h2>Fin de “${esc(c.t)}”</h2><p>${c.propio ? 'Aquí solo aparecen las palabras que tú añadas.' : 'Practica lo que acabas de leer antes de seguir.'}</p>
        <div class="fila" style="justify-content:center">${LIBRO.cantidad(c.id) ? `<a class="bt" href="#/repaso/${c.id}">Practicar con tarjetas</a>` : ''}${sig ? `<a class="bt lleno" href="#/pagina/${n + 1}">Siguiente capítulo</a>` : ''}</div></div>${folio}</section>`;
    }
    const grupos = LIBRO.grupos(c.id), todas = grupos.flatMap((g, gi) => g.e.map((e, ei) => ({ e, g, gi, abre: ei === 0 })));
    const trozo = c.propio ? todas : todas.slice(desde(c, p.i), desde(c, p.i + 1));
    let h = '';
    if (p.i === 0) {
      const secciones = grupos.filter(g => g.t);
      h += `<div class="apertura"><h1 tabindex="-1">${esc(c.t)}</h1><p>${esc(c.d)}</p>`;
      if (secciones.length > 1 && todas.length > 12) {
        h += `<ul class="toc">${secciones.map(g => filaToc(`#/${c.id}/${g.e[0].n}`, nombreNivel(g), paginaDe(g.e[0].k))).join('')}</ul>`;
      }
      h += '</div>';
      if (c.propio) h += `<div><button type="button" class="bt lleno" data-a="nueva-palabra">Añadir una palabra</button></div>${todas.length ? '' : '<p class="vacio">Todavía no has añadido palabras. Las que crees se guardan en este navegador.</p>'}`;
    } else if (trozo.length) {
      const a = trozo[0], z = trozo[trozo.length - 1];
      h += cabeza(c.t, n, lugar === 0, `<p class="palabras" aria-hidden="true"><span>${esc(a.e.t)}</span><span class="raya">–</span><span>${esc(z.e.t)}</span></p>`);
      if (!a.abre && a.g.t) h += `<h2 class="oculto">${esc(nombreNivel(a.g))}, continuación</h2>`;
    }
    for (const { e, g, abre } of trozo) {
      if (abre && g.t) h += g.nivel
        ? `<h2 class="seccion nivel n${g.nivel}">Nivel ${g.nivel} <small>${esc(g.t.toLowerCase())}</small></h2>`
        : `<h2 class="seccion">${esc(g.t)}</h2>`;
      h += entradaHtml(e);
    }
    return `<section class="${lado}">${h}${folio}</section>`;
  }

  function guiaPagina(lado, n, primera) {
    const P = LIBRO.pron, corte = 1;
    const ficha = ([w, g]) => `<button type="button" class="ficha" data-a="oir" data-t="${esc(w)}"><span class="oir">${icono('audio')}${icono('parar')}</span><span><span class="guia">${silabas(g)}</span><em lang="en">${esc(w)}</em></span></button>`;
    const grupo = g => `<h2 class="seccion">${esc(g.t)}</h2>${g.d ? `<p class="apunte">${esc(g.d)}</p>` : ''}${g.f.map(f =>
      f.par ? `<div class="sonido"><div class="fichas solo">${f.par.map(ficha).join('')}</div></div>`
        : f.s ? `<div class="sonido"><strong>${esc(f.s)}</strong><div>${esc(f.d.replace(/"([^"]*)"/g, '“$1”'))}<div class="fichas">${f.w.map(ficha).join('')}</div></div></div>`
          : `<div class="fichas">${f.w.map(ficha).join('')}</div>`).join('')}`;
    if (lado === 1) return `${cabeza('Cómo leer la pronunciación', n, primera)}${P.grupos.slice(corte).map(grupo).join('')}`;
    return `<div class="apertura"><h1 tabindex="-1">Cómo leer la pronunciación</h1>
      <p>Junto a las palabras difíciles verás cómo suenan, escritas con letras del español. <em lang="en">Wednesday</em> se lee <span class="guia">${silabas('UENZ-dei')}</span>.</p>
      <ul class="reglas"><li>La sílaba que se dice más fuerte aparece más ancha y más negra.</li><li>Un guion separa las sílabas: <span class="guia">${silabas('KAMF-ter-bel')}</span> es <em lang="en">comfortable</em>.</li><li>Lee las letras como en español, salvo los sonidos de estas páginas.</li><li>Es una ayuda aproximada. Toca cada ejemplo para escucharlo en inglés americano.</li></ul></div>${P.grupos.slice(0, corte).map(grupo).join('')}`;
  }

  /* Páginas que se ven a la vez: dos en pantalla ancha, una en el celular. */
  const visibles = n => ancho.matches ? [n - n % 2, n - n % 2 + 1] : [n];
  function vecina(n, d) {
    let v = visibles(n)[d > 0 ? visibles(n).length - 1 : 0] + d;
    if (!ancho.matches) while (paginas[v]?.blanca) v += d;
    return v >= PRIMERA && v <= ULTIMA ? v : null;
  }

  let actual = null;
  async function verPagina(n, k) {
    n = Math.min(ULTIMA, Math.max(PRIMERA, n));
    if (!ancho.matches && paginas[n].blanca) n--;
    const cap = paginas[n].cap, esPron = cap === 'pronunciacion';
    const turno = ++vez;
    if (!esPron) {
      if (!main.childElementCount) main.innerHTML = '<p class="vacio">Abriendo la página…</p>';
      try { await LIBRO.cargar(cap); } catch { return turno === vez && fallo(); }
      if (turno !== vez) return;
    }
    const antes = $('.pliego') && actual !== null && !k ? { nodos: $$('.pliego > .pagina').map(x => x.cloneNode(true)), n: actual, y: Math.max(0, scrollY - $('.libro').offsetTop) } : null;
    const nums = visibles(n), ant = vecina(n, -1), sig = vecina(n, 1);
    const titulo = esPron ? 'Cómo leer la pronunciación' : LIBRO.caps.get(cap).t, est = Y.estudio.has(cap);
    main.innerHTML = `<div class="util"><a class="bt" href="#/">${icono('atras')}Índice</a><span class="hueco"></span>
        ${esPron ? '' : `<button type="button" class="bt" data-a="estudio" aria-pressed="${est}">${icono('ojo')}Modo estudio</button><a class="bt" href="#/repaso/${cap}">Practicar</a>`}</div>
      <div class="libro${est ? ' estudio' : ''}" data-cap="${cap}"><div class="pliego">${nums.map(paginaHtml).join('')}</div></div>
      <nav class="pasar" aria-label="Pasar de página">
        ${ant ? `<a class="bt" rel="prev" href="#/pagina/${ant}">${icono('atras')}Anterior</a>` : '<span></span>'}
        <form class="ira" data-f="ira"><label for="ira">Página</label><input id="ira" name="pagina" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" enterkeyhint="go" value="${n}" autocomplete="off"></form>
        ${sig ? `<a class="bt" rel="next" href="#/pagina/${sig}">Siguiente${icono('sigue')}</a>` : '<span></span>'}</nav>`;
    actual = n;
    poner(titulo, 'inicio');
    tapar(main);
    $$('.entrada').forEach(vigilar);
    if (antes && antes.n !== n && !vuelve) girar(antes, n);
    if (k && !(vuelve && alturas.has(location.hash))) llegar(k);
    /* deja lista la página siguiente si cambia de capítulo */
    if (sig && paginas[sig].cap !== cap && LIBRO.caps.has(paginas[sig].cap)) LIBRO.cargar(paginas[sig].cap).catch(() => {});
  }
  function llegar(k) {
    const el = $(`.entrada[data-k="${CSS.escape(k)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('llega');
    el.tabIndex = -1; el.focus({ preventScroll: true });
    el.addEventListener('animationend', () => el.classList.remove('llega'), { once: true });
    alEntrar = null;
  }

  /* La hoja que gira: delante lleva la página que se va y detrás la que llega. */
  function girar(antes, n) {
    if (quieto.matches || document.hidden) return;
    const libro = $('.libro'), adelante = n > antes.n, nuevas = $$('.pliego > .pagina', libro);
    const cara = (pag, clase, y = 0) => { const d = document.createElement('div'); d.className = 'cara ' + clase; pag.style.marginTop = -y + 'px'; d.append(pag); return d; };
    const hoja = document.createElement('div'); hoja.className = 'hoja' + (adelante ? '' : ' atras'); hoja.setAttribute('aria-hidden', 'true'); hoja.inert = true;
    const extras = [hoja];
    let pasos, dura;
    if (ancho.matches && antes.nodos.length === 2) {
      const [iz, de] = antes.nodos;
      hoja.append(cara(adelante ? de : iz, 'anverso', antes.y), cara(nuevas[adelante ? 0 : 1].cloneNode(true), 'reverso'));
      const tapa = document.createElement('div'); tapa.className = 'tapa' + (adelante ? '' : ' derecha'); tapa.setAttribute('aria-hidden', 'true'); tapa.inert = true;
      tapa.append(cara(adelante ? iz : de, '', antes.y)); extras.push(tapa);
      pasos = [{ transform: 'rotateY(0)' }, { transform: `rotateY(${adelante ? -180 : 180}deg)` }]; dura = 620;
    } else {
      hoja.append(cara(antes.nodos[0], '', antes.y));
      pasos = [{ transform: 'none' }, { transform: `translateX(${adelante ? -102 : 102}%)` }]; dura = 300;
      libro.style.overflow = 'hidden';
    }
    libro.classList.add('gira'); libro.append(...extras);
    const fin = () => { extras.forEach(x => x.remove()); libro.classList.remove('gira'); libro.style.overflow = ''; };
    hoja.animate(pasos, { duration: dura, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' }).finished.then(fin, fin);
    setTimeout(fin, dura + 400);
  }

  /* ---------- Progreso: una entrada cuenta como vista tras 1,2 s en pantalla ---------- */
  const relojes = new Map();
  let relojGuardar;
  const ojo = new IntersectionObserver(es => es.forEach(x => {
    const k = x.target.dataset.k, dentro = x.isIntersecting && (x.intersectionRatio >= .4 || x.intersectionRect.height >= innerHeight * .4);
    if (dentro && !relojes.has(k)) relojes.set(k, setTimeout(() => {
      relojes.delete(k);
      if (document.hidden || !x.target.isConnected) return;
      Y.vistas.add(k); Y.ultima = k;
      clearTimeout(relojGuardar); relojGuardar = setTimeout(() => LIBRO.guardar('progreso'), 500);
    }, 1200));
    else if (!dentro && relojes.has(k)) { clearTimeout(relojes.get(k)); relojes.delete(k); }
  }), { threshold: [0, .4, .8] });
  const vigilar = el => ojo.observe(el);
  addEventListener('pagehide', () => { if (relojGuardar) LIBRO.guardar('progreso'); });

  /* ---------- Portada e índice ---------- */
  const MUESTRAS = [['Wednesday', 'UENZ-dei', 'miércoles'], ['Comfortable', 'KAMF-ter-bel', 'cómodo'], ['Library', 'LAI-bre-ri', 'biblioteca'], ['Receipt', 'ri-SIIT', 'recibo'], ['Vegetable', 'VEDY-te-bel', 'verdura'], ['Enough', 'i-NAF', 'suficiente']];
  function verInicio() {
    const [w, g, es] = MUESTRAS[Math.floor(Date.now() / 864e5) % MUESTRAS.length];
    const m = LIBRO.vistasPorCap(), valida = LIBRO.existe(Y.ultima);
    const avance = c => { const t = LIBRO.cantidad(c.id); return t ? Math.min(100, Math.round((m.get(c.id) || 0) / t * 100)) : 0; };
    const vistas = [...LIBRO.caps.values()].reduce((s, c) => s + Math.min(m.get(c.id) || 0, LIBRO.cantidad(c.id)), 0);
    const seguir = valida ? `<a class="bt lleno" href="#/${Y.ultima.replace(':', '/')}">Seguir en la página ${paginaDe(Y.ultima)}</a><small>${esc(LIBRO.caps.get(LIBRO.partir(Y.ultima)[0]).t)}</small>`
      : `<a class="bt lleno" href="#/empieza">Empezar a leer</a><small>Por las 144 entradas más útiles del día a día</small>`;
    main.innerHTML = `<div class="portada">
      <section class="cubierta"><h1 tabindex="-1" aria-label="Inglés desde 0"><span aria-hidden="true">in<b>glés</b></span><span aria-hidden="true"><b>des</b>de</span><span aria-hidden="true"><b>0</b></span></h1>
        <p class="lema">Vocabulario, frases y gramática organizados por uso diario.</p>
        <div class="muestra">${botonOir(w)}<span class="guia">${silabas(g)}</span><p><span lang="en">${w}</span>, ${es}. La sílaba fuerte es la que pesa más.</p></div>
        <div class="empezar">${seguir}</div></section>
      <section class="indice"><header><h2>Índice</h2><p>${vistas ? `Has visto ${num(vistas)} de ${num(LIBRO.total)} entradas.` : `${num(LIBRO.total)} entradas con ejemplos traducidos y audio.`}</p></header>
      ${LIBRO.partes.map((p, i) => `<section class="parte"><h3>${i ? `Parte ${i}: ${esc(p.t.charAt(0).toLowerCase() + p.t.slice(1))}` : esc(p.t)}</h3>${p.d ? `<p>${esc(p.d)}</p>` : ''}
        ${p.bloques.map(b => `<div class="bloque">${b.t ? `<h4>${esc(b.t)}</h4>` : ''}<ul class="toc">${b.caps.map(c => filaToc('#/' + c.id, c.t, inicio.get(c.id), avance(c)) + (c.id === 'empieza' ? filaToc('#/pronunciacion', 'Cómo leer la pronunciación', inicio.get('pronunciacion')) : '')).join('')}</ul></div>`).join('')}</section>`).join('')}
      </section></div>`;
    poner('', 'inicio');
  }

  /* ---------- Buscar ---------- */
  let fichero = null, relojBuscar, mostrados = 40;
  function armarFichero() {
    return fichero ||= [...LIBRO.caps.values()].flatMap(c => LIBRO.entradas(c.id).map(e => {
      const t = plano(e.t), es = plano(e.e || '');
      return { e, c, t, es, todo: [t, es, ...(e.x || []).flat().map(plano), plano(e.o || ''), plano(Y.notas[e.k] || '')].join(' \n ') };
    }));
  }
  function buscar(q) {
    const v = plano(q.trim()), inicioPalabra = new RegExp('(^|[^a-z0-9])' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const hallados = [];
    for (const it of armarFichero()) {
      const r = it.t === v ? 0 : it.t.startsWith(v) ? 1 : inicioPalabra.test(it.t) ? 2 : it.t.includes(v) ? 3 : inicioPalabra.test(it.es) ? 4 : it.es.includes(v) ? 5 : it.todo.includes(v) ? 6 : -1;
      if (r >= 0) hallados.push({ ...it, r });
    }
    hallados.sort((a, b) => a.r - b.r);
    /* “Empieza aquí” repite entradas de otros capítulos: se muestra una sola vez. */
    const otras = new Set(hallados.filter(h => h.c.id !== 'empieza').map(h => h.t));
    return hallados.filter(h => h.c.id !== 'empieza' || !otras.has(h.t));
  }
  function resaltar(t, q) {
    const v = plano(q.trim()), p = plano(t);
    if (!v || p.length !== t.length) return esc(t);
    let h = '', i = 0, j;
    while ((j = p.indexOf(v, i)) >= 0) { h += esc(t.slice(i, j)) + '<mark>' + esc(t.slice(j, j + v.length)) + '</mark>'; i = j + v.length; }
    return h + esc(t.slice(i));
  }
  async function verBuscar(q) {
    const turno = ++vez;
    main.innerHTML = `<div class="hoja-suelta"><h1 tabindex="-1">Buscar</h1><form class="buscador" role="search" data-f="buscar"><label class="oculto" for="q">Palabra o frase</label><input id="q" name="q" type="search" value="${esc(q)}" placeholder="Palabra o frase, en inglés o español…" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></form><p class="apunte" id="cuantos" role="status">Preparando el buscador…</p><div class="resultados" id="res"></div></div>`;
    poner('Buscar', 'buscar');
    const campo = $('#q');
    if (ancho.matches) { campo.focus(); campo.setSelectionRange(q.length, q.length); }
    try { await LIBRO.cargarTodo(); } catch { return turno === vez && fallo(); }
    if (turno !== vez) return;
    fichero = null;
    const pintar = () => {
      const v = campo.value;
      if (!v.trim()) { $('#cuantos').textContent = `Busca entre ${num(LIBRO.total)} entradas, sus traducciones y sus ejemplos.`; $('#res').innerHTML = ''; return; }
      const r = buscar(v);
      $('#cuantos').textContent = r.length ? cuantas(r.length, 'resultado', 'resultados') : `No hay nada con “${v.trim()}”. Prueba con menos letras o en el otro idioma.`;
      $('#res').innerHTML = r.slice(0, mostrados).map(h => {
        const ej = h.r === 6 ? (h.e.x || []).find(x => plano(x.join(' ')).includes(plano(v.trim()))) : null;
        return `<a href="#/${h.c.id}/${h.e.n}"><b${ingles(h.e)}>${resaltar(h.e.t, v)}</b><span>${resaltar(h.e.e || '', v)}</span>${ej ? `<span class="en">${resaltar(ej[0], v)}</span>` : ''}<small>${esc(h.c.t)}, página ${paginaDe(h.e.k)}</small></a>`;
      }).join('') + (r.length > mostrados ? '<p class="fila" style="margin-top:1rem"><button type="button" class="bt" data-a="mas-resultados">Mostrar más</button></p>' : '');
    };
    campo.addEventListener('input', () => {
      clearTimeout(relojBuscar);
      relojBuscar = setTimeout(() => {
        if (!campo.isConnected) return;
        mostrados = 40; pintar();
        history.replaceState(null, '', '#/buscar' + (campo.value.trim() ? '/' + encodeURIComponent(campo.value.trim()) : ''));
        dir = location.hash;
      }, 130);
    });
    verBuscar.pintar = pintar;
    pintar();
    restaurar();
  }

  /* ---------- Repaso con tarjetas ---------- */
  const R = { cap: null, sec: 'todas', lado: 'en', mezclar: false, cola: [], total: 0, sabidas: 0, vuelta: false };
  const marcadas = () => LIBRO.ordenar([...Y.repaso]).filter(k => LIBRO.entrada(k));
  const barajar = ks => { for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; } return ks; };
  function repartir() {
    if (!R.cap && R.sec !== 'todas' && !marcadas().some(k => LIBRO.partir(k)[0] === R.sec)) R.sec = 'todas';
    let ks = R.cap ? LIBRO.entradas(R.cap).map(e => e.k) : marcadas().filter(k => R.sec === 'todas' || LIBRO.partir(k)[0] === R.sec);
    if (R.mezclar) barajar(ks);
    Object.assign(R, { cola: ks, total: ks.length, sabidas: 0, vuelta: false });
  }
  async function verRepaso(sub) {
    const turno = ++vez, lista = sub === 'lista', cap = LIBRO.caps.has(sub) ? sub : null;
    /* Al volver atrás desde el libro, la ronda sigue donde estaba. */
    const sigue = vuelve && !lista && R.cap === cap && R.sabidas < R.total && R.cola.length > 0;
    R.cap = cap;
    try { await LIBRO.cargarVarios(R.cap ? [R.cap] : [...Y.repaso].map(k => LIBRO.partir(k)[0])); } catch { return turno === vez && fallo(); }
    if (turno !== vez) return;
    const nombre = R.cap ? LIBRO.caps.get(R.cap).t : 'Repaso';
    main.innerHTML = `<div class="hoja-suelta"><h1 tabindex="-1">${R.cap ? 'Practicar: ' + esc(nombre) : 'Repaso'}</h1>
      ${R.cap ? `<p class="apunte">Las que aún te falten pasarán a tu lista de repaso. <a href="#/${R.cap}">Volver al capítulo</a></p>` : `<nav class="pestanas" aria-label="Repaso"><a href="#/repaso"${lista ? '' : ' aria-current="page"'}>Tarjetas</a><a href="#/repaso/lista"${lista ? ' aria-current="page"' : ''}>Mi lista</a></nav>`}
      <div id="zona"></div></div>`;
    poner(nombre, 'repaso');
    if (lista) { R.cola = []; pintarLista(); return; }
    if (sigue) R.cola = R.cola.filter(k => LIBRO.entrada(k) && (R.cap || Y.repaso.has(k)));
    if (!sigue || !R.cola.length) repartir();
    pintarTarjetas();
  }
  function pintarTarjetas() {
    const z = $('#zona'), ks = R.cap ? [] : marcadas();
    if (!R.cap && !ks.length) { z.innerHTML = '<div class="vacio"><p>Tu lista está vacía. Toca “Repasar” junto a cualquier palabra del libro y la encontrarás aquí en forma de tarjeta.</p><a class="bt lleno" href="#/">Ir al índice</a></div>'; return; }
    if (R.cap && !R.total) { z.innerHTML = '<p class="vacio">Este capítulo todavía no tiene palabras para practicar.</p>'; return; }
    const secs = new Map(); ks.forEach(k => { const c = LIBRO.partir(k)[0]; secs.set(c, (secs.get(c) || 0) + 1); });
    z.innerHTML = `<div class="opciones"><label class="campo">Mostrar primero<select id="r-lado" name="lado"><option value="en">Inglés</option><option value="es">Español</option></select></label>
      ${R.cap ? '' : `<label class="campo">Capítulo<select id="r-sec" name="capitulo"><option value="todas">Todos (${ks.length})</option>${[...secs].map(([c, n]) => `<option value="${c}">${esc(LIBRO.caps.get(c).t)} (${n})</option>`).join('')}</select></label>`}
      <label class="marcador"><input type="checkbox" id="r-mez" name="mezclar"${R.mezclar ? ' checked' : ''}> Mezclar</label></div><div id="mesa"></div>`;
    $('#r-lado').value = R.lado;
    $('#r-lado').onchange = e => { R.lado = e.target.value; R.vuelta = false; pintarTarjeta(); };
    $('#r-mez').onchange = e => { R.mezclar = e.target.checked; R.cola = R.mezclar ? barajar(R.cola) : LIBRO.ordenar(R.cola); R.vuelta = false; pintarTarjeta(); };
    if ($('#r-sec')) { $('#r-sec').value = R.sec; $('#r-sec').onchange = e => { R.sec = e.target.value; repartir(); pintarTarjeta(); }; }
    pintarTarjeta();
  }
  function pintarTarjeta() {
    const z = $('#mesa'); if (!z) return;
    const e = R.cola.length && LIBRO.entrada(R.cola[0]);
    if (!e) {
      z.innerHTML = `<div class="vacio" tabindex="-1"><p>${R.sabidas ? `Terminaste. ${cuantas(R.sabidas, 'tarjeta quedó aprendida', 'tarjetas quedaron aprendidas')}.` : 'No quedan tarjetas en esta selección.'}</p><button type="button" class="bt lleno" data-a="otra-vez">Empezar otra vez</button></div>`;
      return;
    }
    const en = `<span${ingles(e)}>${texto(e.t)}</span>`, es = texto(e.e || e.t), oir = seLee(e) ? botonOir(e.d || e.t) : '';
    z.innerHTML = `<div class="avance"><i style="width:${Math.round(R.sabidas / R.total * 100)}%"></i></div><p class="apunte">${R.cola.length === 1 ? 'Queda 1 tarjeta' : `Quedan ${num(R.cola.length)} tarjetas`}</p>
      <div class="tarjeta"><p class="frente" tabindex="-1">${R.lado === 'en' ? en : es}</p>${R.lado === 'en' || R.vuelta ? oir : ''}
      ${R.vuelta ? `<p class="dorso" tabindex="-1">${R.lado === 'en' ? es : en}</p>${guiaHtml(e.p)}
        ${(e.x || []).length ? `<div class="ejs">${e.x.slice(0, 2).map(([a, b]) => `<p class="en"><i lang="en">${texto(a)}</i><span>${texto(b)}</span></p>`).join('')}</div>` : ''}
        ${e.o ? `<p class="uso">${texto(e.o)}</p>` : ''}${Y.notas[e.k] ? `<div class="mia">${notaHtml(Y.notas[e.k])}</div>` : ''}` : ''}</div>
      ${R.vuelta ? '<div class="decidir"><button type="button" class="bt" data-a="falta">Aún me falta</button><button type="button" class="bt lleno" data-a="sabida">Ya la sé</button></div>'
        : '<div class="decidir" style="grid-template-columns:1fr"><button type="button" class="bt lleno" data-a="voltear">Mostrar la respuesta</button></div>'}
      <p class="fila" style="justify-content:center;margin-top:.8rem"><a href="#/${e.cap}/${e.n}">Ver en el libro</a></p>`;
  }
  const enfocarTarjeta = () => $('#mesa .dorso, #mesa .frente, #mesa .vacio') && ($('#mesa .dorso') || $('#mesa .frente') || $('#mesa .vacio')).focus({ preventScroll: true });
  function responder(sabe) {
    const k = R.cola.shift(); if (!k) return;
    AUDIO.parar();
    if (sabe) { Y.repaso.delete(k); Y.aprendidas.add(k); R.sabidas++; }
    else { R.cola.push(k); Y.repaso.add(k); Y.aprendidas.delete(k); }
    LIBRO.guardar('repaso'); LIBRO.guardar('aprendidas'); contar();
    R.vuelta = false; pintarTarjeta(); enfocarTarjeta();
  }
  function porCapitulo(ks, item) {
    let h = '', ult = '';
    ks.forEach(k => { const c = LIBRO.partir(k)[0]; if (c !== ult) { h += `<h2>${esc(LIBRO.caps.get(c).t)}</h2>`; ult = c; } h += item(LIBRO.entrada(k)); });
    return h;
  }
  function pintarLista() {
    const ks = marcadas();
    $('#zona').innerHTML = !ks.length ? '<p class="vacio">Tu lista está vacía. Toca “Repasar” junto a cualquier palabra del libro para añadirla.</p>'
      : porCapitulo(ks, e => `<div class="lista-item" data-k="${esc(e.k)}"><a href="#/${e.cap}/${e.n}">${texto(e.t)}</a><p>${texto(e.e)}</p><div class="fila"><button type="button" class="bt" data-a="quitar-repaso">Quitar de la lista</button></div></div>`)
      + '<p class="fila" style="margin-top:1.5rem"><button type="button" class="bt peligro" data-a="vaciar">Vaciar la lista</button></p>';
  }

  /* ---------- Notas ---------- */
  async function verNotas() {
    const turno = ++vez;
    const claves = () => LIBRO.ordenar(Object.keys(Y.notas)).filter(k => Y.notas[k] && LIBRO.entrada(k));
    try { await LIBRO.cargarVarios(Object.keys(Y.notas).map(k => LIBRO.partir(k)[0])); } catch { return turno === vez && fallo(); }
    if (turno !== vez) return;
    const ks = claves();
    main.innerHTML = `<div class="hoja-suelta"><h1 tabindex="-1">Mis notas</h1>${ks.length > 3 ? '<div class="buscador"><label class="oculto" for="qn">Buscar en mis notas</label><input id="qn" name="qn" type="search" placeholder="Buscar en mis notas…" autocomplete="off"></div>' : ''}<div id="zona"></div></div>`;
    poner('Mis notas', 'notas');
    const pintar = v => {
      const r = claves().filter(k => !v || plano(Y.notas[k] + ' ' + LIBRO.entrada(k).t).includes(v));
      $('#zona').innerHTML = r.length ? porCapitulo(r, e => `<div class="lista-item" data-k="${esc(e.k)}"><a href="#/${e.cap}/${e.n}">${texto(e.t)}</a><div class="mia">${notaHtml(Y.notas[e.k])}</div><div class="fila"><button type="button" class="bt" data-a="nota">Editar</button><button type="button" class="bt peligro" data-a="borrar-nota">Eliminar</button></div></div>`)
        : `<p class="vacio">${v ? 'Ninguna nota coincide con tu búsqueda.' : 'Todavía no tienes notas. En cualquier entrada del libro, abre el menú de los tres puntos y elige “Añadir una nota”.'}</p>`;
    };
    if ($('#qn')) $('#qn').oninput = e => pintar(plano(e.target.value.trim()));
    pintar('');
  }

  /* ---------- Ajustes ---------- */
  function verAjustes() {
    const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const tema = document.documentElement.dataset.tema || 'auto';
    main.innerHTML = `<div class="hoja-suelta"><h1 tabindex="-1">Ajustes</h1>
      <h2>Lectura y audio</h2>
      <label class="marcador"><input type="checkbox" name="lento" data-c="lento"${Y.lento ? ' checked' : ''}> Audio lento</label>
      <label class="marcador"><input type="checkbox" name="pron" data-c="pron"${Y.pron ? ' checked' : ''}> Mostrar la pronunciación escrita</label>
      <label class="campo" style="max-width:16rem">Aspecto<select name="tema" data-c="tema">${[['auto', 'Igual que el dispositivo'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) => `<option value="${v}"${v === tema ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      ${instalada ? '' : `<h2>En tu iPhone</h2><p class="apunte">Abre esta página en Safari, toca Compartir y elige “Añadir a pantalla de inicio”. Se abrirá como una app y podrás leerla sin conexión. Añádela antes de empezar a estudiar: la app guarda tu progreso aparte del de Safari, que puede borrarlo si pasas varios días sin entrar. Si ya tienes notas en Safari, descarga una copia y cárgala en la app.</p>`}
      <h2>Tu copia</h2><p class="apunte">Tu repaso, tus notas y tus cambios se guardan solo en este navegador. Descarga una copia para no perderlos o para pasarlos a otro dispositivo. También sirven las copias que descarga el libro original.</p>
      <p class="fila" style="margin-top:.9rem"><button type="button" class="bt" data-a="exportar">Descargar copia</button><button type="button" class="bt" data-a="importar">Cargar copia</button><input type="file" id="archivo" accept=".json,application/json" hidden></p>
      <h2>Progreso</h2><p class="apunte">Has visto ${cuantas(Y.vistas.size, 'entrada', 'entradas')} y aprendido ${num(Y.aprendidas.size)} con las tarjetas.</p>
      <p class="fila" style="margin-top:.9rem"><button type="button" class="bt peligro" data-a="reiniciar">Reiniciar el progreso</button></p></div>`;
    poner('Ajustes', 'ajustes');
    $('#archivo').onchange = e => e.target.files[0] && importar(e.target.files[0]);
  }
  function exportar() {
    const datos = { v: 4, keys: [...Y.repaso], notes: Y.notas, edits: Y.ediciones, learned: [...Y.aprendidas], progress: { seen: [...Y.vistas], last: Y.ultima }, words: Y.palabras };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    a.download = 'ingles-desde-0-copia.json';
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  }
  /* Suma la copia a lo que ya hay; nunca borra ni reemplaza notas o cambios existentes. */
  async function importar(f) {
    let d;
    try { d = JSON.parse(await f.text()); if (Array.isArray(d)) d = { keys: d }; if (!d || typeof d !== 'object') throw 0; }
    catch { avisar('Ese archivo no es una copia del libro. Elige el .json que descargaste.'); return; }
    const valida = LIBRO.existe;
    let n = 0, huerfanos = 0;
    const suma = (conj, v) => v.filter(valida).forEach(k => { if (!conj.has(k)) { conj.add(k); n++; } });
    /* Las palabras propias pueden repetir número en otro dispositivo: se renumeran junto con sus notas. */
    const cambio = new Map(), propio = [...LIBRO.caps.values()].find(c => c.propio)?.id;
    (Array.isArray(d.words) ? d.words : []).map(LIBRO.sanearPalabra).filter(Boolean).forEach(w => {
      const igual = Y.palabras.find(p => p.t === w.t && p.e === w.e);
      if (igual) { cambio.set(w.id, igual.id); return; }
      const id = Y.palabras.some(p => p.id === w.id) ? idNuevo() : w.id;
      cambio.set(w.id, id);
      Y.palabras.push({ ...w, id }); n++;
    });
    /* Las copias del libro original no traen las palabras propias: lo que dependa de ellas se omite. */
    const pasar = k => {
      if (typeof k !== 'string') return null;
      const [c, i] = LIBRO.partir(k);
      if (c !== propio) return k;
      return cambio.has(i) ? LIBRO.clave(c, cambio.get(i)) : null;
    };
    const lista = v => Array.isArray(v) ? v.map(pasar) : [];
    suma(Y.repaso, lista(d.keys)); suma(Y.aprendidas, lista(d.learned)); suma(Y.vistas, lista(d.progress?.seen));
    if (!Y.ultima && valida(d.progress?.last)) Y.ultima = d.progress.last;
    for (const [k0, v] of Object.entries(d.notes || {})) { const k = pasar(k0); if (!k) huerfanos++; else if (valida(k) && !Y.notas[k] && typeof v === 'string' && v.trim()) { Y.notas[k] = v.slice(0, 50000); n++; } }
    for (const [k0, v] of Object.entries(d.edits || {})) {
      const k = pasar(k0), e = LIBRO.sanearEdicion(v);
      if (!k) huerfanos++; else if (valida(k) && !Y.ediciones[k] && e) { Y.ediciones[k] = e; n++; }
    }
    const ok = ['palabras', 'notas', 'ediciones', 'repaso', 'aprendidas', 'progreso'].map(LIBRO.guardar).every(Boolean);
    contar(); verAjustes();
    if (ok) avisar((n ? `Copia cargada: ${cuantas(n, 'dato nuevo', 'datos nuevos')}.` : 'La copia no traía nada nuevo.') + (huerfanos ? ` Se omitieron ${num(huerfanos)} de palabras propias que no vienen en el archivo.` : ''));
  }

  /* ---------- Escribir notas, editar y crear entradas ---------- */
  function abrirNota(k) {
    const e = LIBRO.entrada(k), antes = Y.notas[k] || '';
    abrir(`<form data-f="nota" data-k="${esc(k)}"><h2 id="dt">Mi nota</h2><p>${texto(e.t)}</p><label class="campo">Escribe un truco, una frase tuya o un ejemplo<textarea name="nota" maxlength="50000" rows="6">${esc(antes)}</textarea></label><p class="apunte" style="margin-top:.5rem;font-size:.95rem">Con **dos asteriscos** queda en negrita y con *uno*, en cursiva.</p><div class="fila"><button class="bt lleno">Guardar nota</button><button type="button" class="bt" data-a="cerrar">Cancelar</button>${antes ? '<button type="button" class="bt peligro" data-a="borrar-nota">Eliminar</button>' : ''}</div></form>`,
      () => $('textarea', dialogo).value !== antes);
    const t = $('textarea', dialogo); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
  }
  const parHtml = ([en, tr] = ['', '']) => `<div class="par"><label class="campo">Ejemplo en inglés<textarea name="en" maxlength="1000" rows="2">${esc(en)}</textarea></label><label class="campo">Su traducción<textarea name="tr" maxlength="1000" rows="2">${esc(tr)}</textarea></label><button type="button" class="bt" data-a="quitar-par">Quitar ejemplo</button></div>`;
  function abrirEditor(k) {
    const e = k ? LIBRO.entrada(k) : { t: '', e: '', x: [['', '']] };
    const pron = LIBRO.pronEnTexto(e.p);
    abrir(`<form data-f="editar" data-k="${esc(k || '')}"><h2 id="dt">${k ? 'Editar la entrada' : 'Añadir una palabra'}</h2>
      <label class="campo">Inglés<input name="term" type="text" maxlength="400" required autocomplete="off" value="${esc(e.t)}"></label>
      <label class="campo">Pronunciación, con la sílaba fuerte en mayúsculas (opcional)<input name="pron" type="text" maxlength="200" autocomplete="off" placeholder="UENZ-dei…" value="${esc(pron)}"></label>
      <label class="campo">Español<textarea name="es" maxlength="3000" rows="2">${esc(e.e)}</textarea></label>
      <div id="pares" style="margin-top:.8rem">${(e.x || []).map(parHtml).join('')}</div><p class="fila" style="margin-top:.6rem"><button type="button" class="bt" data-a="otro-par">Añadir ejemplo</button></p>
      <label class="campo">Nota de uso (opcional)<textarea name="note" maxlength="5000" rows="2">${esc(e.o || '')}</textarea></label>
      <div class="fila"><button class="bt lleno">${k ? 'Guardar cambios' : 'Guardar palabra'}</button><button type="button" class="bt" data-a="cerrar">Cancelar</button></div></form>`,
      () => JSON.stringify(leerEditor()) !== foto);
    const foto = JSON.stringify(leerEditor());
    $('[name=term]', dialogo).focus();
  }
  function leerEditor() {
    const v = n => $(`[name=${n}]`, dialogo).value.trim();
    return { term: v('term'), pron: v('pron'), es: v('es'), note: v('note'), ex: $$('.par', dialogo).map(p => ({ en: $('[name=en]', p).value.trim(), tr: $('[name=tr]', p).value.trim() })).filter(x => x.en || x.tr) };
  }
  function idNuevo() {
    let n = 0;
    try { n = +localStorage.getItem('ingles_palabras_id') || 0; } catch { /* sin almacenamiento */ }
    n = Math.max(n, 0, ...Y.palabras.map(w => w.id)) + 1;
    try { localStorage.setItem('ingles_palabras_id', String(n)); } catch { /* sin almacenamiento */ }
    return n;
  }
  function guardarEditor(k) {
    const d = leerEditor(), cap = k && LIBRO.partir(k)[0], propia = !k || LIBRO.caps.get(cap).propio;
    if (!d.term) return;
    if (k && !sucio()) { cerrar(); avisar('No había cambios.'); return; }
    let ok;
    if (propia) {
      const id = k ? LIBRO.partir(k)[1] : idNuevo(), w = { id, t: d.term, p: d.pron, e: d.es, x: d.ex, n: d.note };
      if (k) { Y.palabras = Y.palabras.map(p => p.id === id ? w : p); delete Y.ediciones[k]; LIBRO.guardar('ediciones'); }
      else {
        const nueva = LIBRO.clave([...LIBRO.caps.values()].find(c => c.propio).id, id);
        delete Y.notas[nueva]; delete Y.ediciones[nueva];
        Y.palabras.push(w);
      }
      ok = LIBRO.guardar('palabras');
    } else { Y.ediciones[k] = d; ok = LIBRO.guardar('ediciones'); }
    fichero = null; cerrar();
    if (k) repintar(k); else verPagina(actual);
    if (ok) avisar(k ? 'Cambios guardados.' : 'Palabra guardada.');
  }

  /* ---------- Acciones ---------- */
  function marcar(k) {
    const on = !Y.repaso.has(k);
    if (on) { Y.repaso.add(k); Y.aprendidas.delete(k); LIBRO.guardar('aprendidas'); } else Y.repaso.delete(k);
    const ok = LIBRO.guardar('repaso'); contar();
    if (ok) avisar(on ? 'Añadida al repaso.' : 'Quitada del repaso.');
  }
  function quitarNota(k) { delete Y.notas[k]; LIBRO.guardar('notas'); fichero = null; contar(); if (!repintar(k)) ruta(); }
  const borrarNota = k => confirmar('¿Eliminar esta nota?', 'No podrás recuperarla.', 'Eliminar nota', () => quitarNota(k));
  const ACCIONES = {
    oir: b => AUDIO.decir(b.dataset.t, b, avisar),
    marcar: (b, k) => { marcar(k); $('.repasar', repintar(k))?.focus(); },
    'quitar-repaso': (b, k) => { const i = $$('#zona [data-a=quitar-repaso]').indexOf(b); marcar(k); pintarLista(); const r = $$('#zona [data-a=quitar-repaso]'); (r[Math.min(i, r.length - 1)] || $('h1', main)).focus(); },
    vaciar: () => confirmar('¿Vaciar tu lista de repaso?', 'Las palabras seguirán en el libro, pero dejarán de estar marcadas.', 'Vaciar lista', () => { Y.repaso.clear(); LIBRO.guardar('repaso'); contar(); pintarLista(); }),
    nota: (b, k) => abrirNota(k),
    'borrar-nota': (b, k) => {
      if (!dialogo.open) borrarNota(k);
      else if (confirm('¿Eliminar esta nota? No podrás recuperarla.')) { cerrar(); quitarNota(k); }
    },
    editar: (b, k) => abrirEditor(k),
    restablecer: (b, k) => confirmar('¿Volver al texto original?', 'Se perderán los cambios que hiciste en esta entrada.', 'Volver al original', () => { delete Y.ediciones[k]; LIBRO.guardar('ediciones'); fichero = null; repintar(k); }),
    'nueva-palabra': () => abrirEditor(null),
    'borrar-palabra': (b, k) => confirmar('¿Eliminar esta palabra?', 'También se eliminará su nota. No podrás recuperarla.', 'Eliminar palabra', () => {
      Y.palabras = Y.palabras.filter(w => w.id !== LIBRO.partir(k)[1]);
      delete Y.notas[k]; delete Y.ediciones[k]; Y.repaso.delete(k); Y.aprendidas.delete(k); Y.vistas.delete(k); if (Y.ultima === k) Y.ultima = null;
      ['palabras', 'notas', 'ediciones', 'repaso', 'aprendidas', 'progreso'].forEach(LIBRO.guardar); fichero = null; contar(); verPagina(actual);
    }),
    'otro-par': () => { $('#pares').insertAdjacentHTML('beforeend', parHtml()); $('#pares .par:last-child textarea').focus(); },
    'quitar-par': b => b.closest('.par').remove(),
    cerrar: () => { if (puedeCerrar()) cerrar(); },
    estudio: b => {
      const l = $('.libro'), c = l.dataset.cap, on = !Y.estudio.has(c);
      Y.estudio[on ? 'add' : 'delete'](c); LIBRO.guardar('estudio');
      l.classList.toggle('estudio', on); b.setAttribute('aria-pressed', on);
      $$('.vista', l).forEach(x => x.classList.remove('vista')); tapar(l);
      avisar(on ? 'Traducciones tapadas en este capítulo. Toca una para verla.' : 'Traducciones a la vista.');
    },
    'mas-resultados': () => { const i = mostrados; mostrados += 60; verBuscar.pintar(); $$('#res a')[i]?.focus({ preventScroll: true }); },
    voltear: () => { R.vuelta = true; pintarTarjeta(); enfocarTarjeta(); },
    falta: () => responder(false), sabida: () => responder(true),
    'otra-vez': () => { repartir(); pintarTarjetas(); },
    exportar, importar: () => $('#archivo').click(),
    reiniciar: () => confirmar('¿Reiniciar tu progreso?', 'Se borrará el registro de entradas vistas y la página donde te quedaste. Tu repaso, tus notas y tus palabras no cambian.', 'Reiniciar progreso', () => { Y.vistas.clear(); Y.ultima = null; LIBRO.guardar('progreso'); verAjustes(); avisar('Progreso reiniciado.'); })
  };
  document.addEventListener('click', e => {
    $$('.mas[open]').forEach(d => { if (!d.contains(e.target) || e.target.closest('.mas button')) d.open = false; });
    const b = e.target.closest('[data-a]');
    if (b) { const k = b.closest('[data-k]')?.dataset.k; if (!dialogo.open) origen = k; ACCIONES[b.dataset.a](b, k); return; }
    const t = e.target.closest('.estudio :is(.es, .tr)');
    if (t) { t.classList.toggle('vista'); tapar(t.closest('.entrada')); }
    if (e.target.closest('.saltar')) { e.preventDefault(); main.focus(); return; }
    const enlace = e.target.closest('a[href^="#/"]');
    if (enlace && enlace.hash !== location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey) vuelve = false;
  });
  document.addEventListener('submit', e => {
    const f = e.target.dataset.f; if (!f) return;
    e.preventDefault();
    if (f === 'ira') $('#ira').blur();
    if (f === 'buscar') $('#q').blur();
    if (f === 'editar') guardarEditor(e.target.dataset.k);
    if (f === 'nota') {
      const k = e.target.dataset.k, v = $('textarea', e.target).value.trim();
      if (v) Y.notas[k] = v; else delete Y.notas[k];
      const ok = LIBRO.guardar('notas'); fichero = null; contar(); cerrar();
      if (!repintar(k)) ruta();
      if (ok) avisar(v ? 'Nota guardada.' : 'Nota eliminada.');
    }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'ira') {   // también al tocar “Listo” en el iPhone, cuyo teclado numérico no tiene Intro
      const n = +e.target.value;
      if (n >= PRIMERA && n <= ULTIMA) ir('#/pagina/' + n); else { avisar(`El libro va de la página ${PRIMERA} a la ${ULTIMA}.`); e.target.value = actual; }
      return;
    }
    const c = e.target.dataset.c; if (!c) return;
    if (c === 'tema') {
      const v = e.target.value, r = document.documentElement;
      if (v === 'auto') delete r.dataset.tema; else r.dataset.tema = v;
      try { v === 'auto' ? localStorage.removeItem('ingles_tema') : localStorage.setItem('ingles_tema', v); } catch { LIBRO.alFallar(); }
    } else { Y[c] = e.target.checked; LIBRO.guardar(c); document.body.classList.toggle('sinpron', !Y.pron); }
  });
  document.addEventListener('keydown', e => {
    if (dialogo.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('.estudio [role=button]')) { e.preventDefault(); t.click(); return; }
    if (e.key === 'Escape') { const d = $('.mas[open]'); if (d) { d.open = false; $('summary', d).focus(); } return; }
    if (t.matches?.('input, textarea, select')) return;
    if (e.key === '/') { e.preventDefault(); ir('#/buscar'); }
    if ($('.pasar') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const a = $(`.pasar [rel=${e.key === 'ArrowRight' ? 'next' : 'prev'}]`); if (a) { e.preventDefault(); a.click(); } }
    if ($('#mesa') && R.vuelta && (e.key === '1' || e.key === '2')) responder(e.key === '2');
    else if ($('#mesa .frente') && !R.vuelta && (e.key === ' ' || e.key === 'Enter') && !t.closest('a, button')) { e.preventDefault(); ACCIONES.voltear(); }
  });
  /* Pasar de página deslizando el dedo. Se dejan libres los bordes, que iOS usa para volver atrás. */
  let toque = null;
  main.addEventListener('touchstart', e => { const t = e.touches[0]; toque = e.touches.length === 1 && (window.visualViewport?.scale || 1) < 1.01 && e.target.closest('.libro') && t.clientX > 28 && t.clientX < innerWidth - 28 ? { x: t.clientX, y: t.clientY, h: Date.now() } : null; }, { passive: true });
  main.addEventListener('touchend', e => {
    if (!toque) return;
    const t = e.changedTouches[0], dx = t.clientX - toque.x, dy = t.clientY - toque.y, rapido = Date.now() - toque.h < 600;
    toque = null;
    if (rapido && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2.2 && !String(getSelection())) $(`.pasar [rel=${dx < 0 ? 'next' : 'prev'}]`)?.click();
  }, { passive: true });

  /* ---------- Navegación ---------- */
  let vez = 0, vuelve = true, alEntrar = null, dir = location.hash, destino = 0;
  const alturas = new Map();
  history.scrollRestoration = 'manual';
  const ir = h => { if (location.hash === h) ruta(); else { vuelve = false; location.hash = h; } };
  /* Título, menú, altura y foco al terminar de pintar una página. */
  function poner(titulo, seccion) {
    document.title = titulo ? titulo + ' | Inglés desde 0' : 'Inglés desde 0';
    $$('.menu a[data-ruta]').forEach(a => a.dataset.ruta === seccion ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    restaurar();
    if (alEntrar) { ($('h1', main) || main).focus({ preventScroll: true }); }
  }
  function restaurar() { if (alEntrar) scrollTo({ top: destino, behavior: 'instant' }); }
  function contar() {
    [['#n-repaso', [...Y.repaso].filter(LIBRO.existe).length], ['#n-notas', Object.keys(Y.notas).filter(LIBRO.existe).length]].forEach(([s, n]) => { const g = $(s); g.hidden = !n; g.textContent = n > 99 ? '99+' : n; });
  }
  function fallo() {
    main.innerHTML = '<div class="hoja-suelta"><h1 tabindex="-1">No se pudo abrir esta parte del libro</h1><p class="apunte" style="margin:1rem 0">Comprueba tu conexión y vuelve a intentarlo.</p><button type="button" class="bt lleno" id="reintentar">Reintentar</button></div>';
    $('#reintentar').onclick = ruta;
  }
  function ruta() {
    AUDIO.parar();
    if (dialogo.open) cerrar();
    vez++;
    let partes;
    try { partes = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); } catch { partes = ['']; }
    const [a, ...r] = partes, b = r.join('/');
    if (a === 'pagina') return verPagina(Math.round(+b) || PRIMERA);
    if (inicio.has(a)) {
      const c = LIBRO.caps.get(a), n = +b;
      return c && n > 0 && (c.propio || n <= c.n) ? verPagina(paginaDe(LIBRO.clave(a, n)), LIBRO.clave(a, n)) : verPagina(inicio.get(a));
    }
    actual = null;
    if (a === 'buscar') return verBuscar(b);
    if (a === 'repaso') return verRepaso(b);
    if (a === 'notas') return verNotas();
    if (a === 'ajustes') return verAjustes();
    verInicio();
  }
  addEventListener('hashchange', () => {
    if (dialogo.open && !puedeCerrar()) { history.pushState(null, '', dir || '#/'); return; }
    alturas.set(dir, scrollY);   // lo anterior sigue en pantalla: su altura todavía es la buena
    dir = location.hash; alEntrar = true;
    destino = vuelve ? alturas.get(dir) || 0 : 0;
    const pintado = ruta(), mia = vez;
    Promise.resolve(pintado).finally(() => { if (mia === vez) { vuelve = true; alEntrar = null; } });
  });
  ancho.addEventListener('change', () => { if (actual !== null && !dialogo.open) verPagina(actual); });
  /* Otra ventana guardó algo: se relee todo y solo se repinta si cambia lo que se está viendo. */
  addEventListener('storage', e => {
    if (!LIBRO.esClave(e.key)) return;
    LIBRO.leerTodo(); fichero = null; contar();
    if (e.key === 'ingles_progreso_v1' || dialogo.open || $('#mesa') || $('#q')) return;
    if (actual !== null) verPagina(actual); else ruta();
  });

  document.body.classList.toggle('sinpron', !Y.pron);
  contar();
  ruta();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}));
})();
