/* Datos del libro y todo lo que guarda la persona en su navegador. */
const LIBRO = (() => {
  const caps = new Map();      // id -> ficha del capítulo (título, descripción, cantidad…)
  const cargados = new Map();  // id -> grupos con entradas
  const pedidos = new Map();   // id -> promesa en curso
  const L = { total: 0, partes: [], pron: null, caps };

  L.indice = d => {
    Object.assign(L, { total: d.total, partes: d.partes, pron: d.pron });
    d.partes.forEach(p => p.bloques.forEach(b => b.caps.forEach(c => caps.set(c.id, { ...c, parte: p, bloque: b }))));
  };
  L.capitulo = d => cargados.set(d.id, d.g);

  /* Los capítulos se cargan como <script> para que la página también abra con doble clic, sin servidor. */
  L.cargar = id => {
    if (cargados.has(id)) return Promise.resolve();
    if (!pedidos.has(id)) {
      pedidos.set(id, new Promise((ok, mal) => {
        const s = document.createElement('script');
        s.src = 'datos/' + id + '.js';
        s.onload = () => { s.remove(); pedidos.delete(id); ok(); };
        s.onerror = () => { s.remove(); pedidos.delete(id); mal(new Error('No se pudo cargar ' + id)); };
        document.head.append(s);
      }));
    }
    return pedidos.get(id);
  };
  L.cargarVarios = ids => Promise.all([...new Set(ids)].filter(id => caps.has(id)).map(L.cargar));
  L.cargarTodo = () => L.cargarVarios([...caps.keys()]);

  /* ---------- Almacenamiento ---------- */
  /* Mismas claves y formatos que el archivo HTML original, para que sus copias sigan sirviendo. */
  const CLAVES = {
    repaso: 'ingles_repaso_v1', aprendidas: 'ingles_aprendidas_v1', progreso: 'ingles_progreso_v1',
    notas: 'ingles_notas_v1', ediciones: 'ingles_ediciones_v1', palabras: 'ingles_palabras_v1',
    estudio: 'ingles_estudio_v3', pron: 'ingles_pron_v1', lento: 'slow', tema: 'ingles_tema'
  };
  const leer = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch { return def; } };
  const objetoSuelto = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const lista = v => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
  const objeto = v => objetoSuelto(v) ? v : {};
  const Y = L.yo = {};
  /* Lo guardado o importado puede venir dañado: se queda solo lo que tiene la forma esperada. */
  const s = v => typeof v === 'string' ? v : '';
  const ejemplos = v => (Array.isArray(v) ? v : []).filter(objetoSuelto).map(x => ({ en: s(x.en), tr: s(x.tr) }));
  const filtrar = (o, f) => Object.fromEntries(Object.entries(objeto(o)).map(([k, v]) => [k, f(v)]).filter(([, v]) => v));
  L.sanearPalabra = w => objetoSuelto(w) && s(w.t) && Number.isInteger(w.id) && w.id > 0
    ? { id: w.id, t: w.t, p: s(w.p), e: s(w.e), x: ejemplos(w.x), n: s(w.n) } : null;
  L.sanearEdicion = d => objetoSuelto(d) && s(d.term)
    ? { term: d.term, pron: s(d.pron), es: s(d.es), ex: ejemplos(d.ex), note: s(d.note) } : null;
  L.alFallar = () => {};

  L.leerTodo = () => {
    Y.repaso = new Set(lista(leer(CLAVES.repaso)));
    Y.aprendidas = new Set(lista(leer(CLAVES.aprendidas)));
    Y.estudio = new Set(lista(leer(CLAVES.estudio)));
    const p = objeto(leer(CLAVES.progreso));
    Y.vistas = new Set(lista(p.seen));
    Y.ultima = typeof p.last === 'string' ? p.last : null;
    Y.notas = filtrar(leer(CLAVES.notas), v => s(v).trim() && v);
    Y.ediciones = filtrar(leer(CLAVES.ediciones), L.sanearEdicion);
    const w = leer(CLAVES.palabras);
    Y.palabras = (Array.isArray(w) ? w : []).map(L.sanearPalabra).filter(Boolean);
    Y.pron = leer(CLAVES.pron) !== 0;
    Y.lento = leer(CLAVES.lento) === 1;
  };
  L.leerTodo();

  L.guardar = que => {
    const v = {
      repaso: () => [...Y.repaso], aprendidas: () => [...Y.aprendidas], estudio: () => [...Y.estudio],
      progreso: () => ({ seen: [...Y.vistas], last: Y.ultima }), notas: () => Y.notas,
      ediciones: () => Y.ediciones, palabras: () => Y.palabras,
      pron: () => Y.pron ? 1 : 0, lento: () => Y.lento ? 1 : 0
    }[que]();
    try { localStorage.setItem(CLAVES[que], JSON.stringify(v)); return true; }
    catch { L.alFallar(); return false; }
  };
  L.esClave = k => k === null || Object.values(CLAVES).includes(k);

  /* ---------- Entradas ---------- */
  L.clave = (cap, n) => cap + ':' + n;
  L.partir = k => { const i = k.lastIndexOf(':'); return [k.slice(0, i), +k.slice(i + 1)]; };

  L.pronEnTexto = p => (p || []).map(([w, g]) => (w ? w + ' ' : '') + g).join(' · ');
  /* Si no se tocó el término o la pronunciación, conservan su audio y su división por palabras. */
  const deEdicion = (base, d) => ({
    n: base.n, c: base.c, t: d.term, e: d.es,
    ...(d.term === base.t ? { d: base.d, m: base.m } : {}),
    p: !d.pron ? undefined : d.pron === L.pronEnTexto(base.p) ? base.p : [['', d.pron]],
    x: d.ex.map(x => [x.en, x.tr]),
    o: d.note.replace(/^Nota:\s*/, ''), editada: 1
  });
  const dePalabra = w => ({
    n: w.id, t: w.t, e: w.e, p: w.p ? [['', w.p]] : undefined,
    x: w.x.map(x => [x.en, x.tr]), o: w.n, propia: 1
  });
  const vestir = (cap, base) => {
    const d = Y.ediciones[L.clave(cap, base.n)];
    const e = d ? deEdicion(base, d) : { ...base };
    e.k = L.clave(cap, base.n); e.cap = cap;
    if (base.propia) e.propia = 1;
    return e;
  };
  /* Grupos del capítulo con los cambios de la persona ya aplicados. */
  L.grupos = id => {
    const propias = caps.get(id)?.propio ? [{ e: Y.palabras.map(dePalabra) }] : [];
    return [...(cargados.get(id) || []), ...propias].map(g => ({ ...g, e: g.e.map(e => vestir(id, e)) }));
  };
  L.entradas = id => L.grupos(id).flatMap(g => g.e);
  L.entrada = k => { const [cap, n] = L.partir(k); return L.entradas(cap).find(e => e.n === n); };
  L.existe = k => {
    if (typeof k !== 'string') return false;
    const [cap, n] = L.partir(k), c = caps.get(cap);
    return !!c && Number.isInteger(n) && n > 0 && (c.propio ? Y.palabras.some(w => w.id === n) : n <= c.n);
  };
  /* Ordena claves según el orden del libro. */
  L.ordenar = ks => {
    const pos = new Map([...caps.keys()].map((id, i) => [id, i]));
    return ks.filter(L.existe).sort((a, b) => {
      const [ca, na] = L.partir(a), [cb, nb] = L.partir(b);
      return pos.get(ca) - pos.get(cb) || na - nb;
    });
  };
  L.cantidad = id => { const c = caps.get(id); return c.propio ? Y.palabras.length : c.n; };
  L.vistasPorCap = () => {
    const m = new Map();
    Y.vistas.forEach(k => { const c = L.partir(k)[0]; m.set(c, (m.get(c) || 0) + 1); });
    return m;
  };
  return L;
})();
