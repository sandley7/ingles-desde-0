/* Lee en voz alta con las voces de inglés americano del dispositivo. */
const AUDIO = (() => {
  const sintesis = window.speechSynthesis;
  let voces = [], boton = null;
  const cargarVoces = () => { voces = sintesis ? sintesis.getVoices() : []; };
  if (sintesis) { cargarVoces(); sintesis.addEventListener?.('voiceschanged', cargarVoces); }

  function elegirVoz() {
    const us = voces.filter(v => /^en[-_]US$/i.test(v.lang));
    const gusto = [/google us english/i, /samantha/i, /aaron|nicky|evan|ava|allison|zoe|tom\b|alex/i, /aria|jenny|guy|michelle|ana\b|christopher|eric|roger/i, /natural|neural|premium|enhanced/i];
    for (const g of gusto) { const v = us.find(x => g.test(x.name)); if (v) return v; }
    return us[0] || null;
  }

  /* Quita del texto lo que no es inglés hablado: aclaraciones en español, símbolos, abreviaturas. */
  function limpiar(t){
    t=t.replace(/\p{Extended_Pictographic}|\uFE0F/gu,'').replace(/[★•]/g,' ');
    if(t.includes('✗')&&t.includes('✓'))t=t.slice(t.indexOf('✓')+1);
    t=t.replace(/[✓✗]/g,' ').replace(/→/g,', ');
    if(t.includes('≠'))t=t.split('≠')[0];
    const SPAN=/(^|[^a-z])(compuestos|abreviaturas|animal|forma|antigua|f[ií]sico|personalidad|lugares|seg[uú]n|contexto|dolor|perfume|estructura|persona|contraste|m[aá]quina|vidrio|hueso|frutas|huevos|verduras|ba[ñn]o|m[eé]dico|m[aá]s|agarre|peri[oó]dico|ver|viento|balas|luz|menos|com[uú]n|sin|detalles|interpretaci[oó]n|resumen|destino|origen|diferencia|aproximado|prop[oó]sito|destinatario|usos|compa[ñn][ií]a|instrumento|caracter[ií]stica|medio|autor|agente|cercan[ií]a|posesi[oó]n|parte|material|contenido|tema|posici[oó]n|comparaci[oó]n|preguntar|retroceso|gerundio|participio|causativa|valores|universales|mejor|si|es|r[ií]o|de|y|con|para|el|la|consuegro|consuegra|neutral|pendejos|ninguna|gota|cay[oó]|encima)([^a-z]|$)/i;
    const keep=p=>/[a-z]/i.test(p)&&!/\d|=|[áéíóúñü]/i.test(p)&&!SPAN.test(p)
      &&!/^\s*(n|v|adj|adv)\.?(\s*\/\s*(n|v|adj|adv)\.?)*\s*$/i.test(p)&&!/^\s*(uk|us|informal|formal|vulgar)\s*$/i.test(p);
    t=t.replace(/([.?!])\s*\([^)]*\)/g,'$1');
    t=t.replace(/\(([^)]*)\)/g,(m,p,off,str)=>keep(p)?(str.slice(off+m.length).trim()===''?', '+p.trim():' '+p.trim()+' '):' ');
    t=t.replace(/\bsb\b/gi,'somebody').replace(/\bsth\b/gi,'something')
     .replace(/[“”"]/g,'').replace(/&/g,' and ').replace(/%/g,' percent')
     .replace(/\$(\d+(?:[.,]\d+)*)/g,'$1 dollars')
     .replace(/\s+vs\.?\s+/gi,', ').replace(/\s*[—–]\s*/g,', ').replace(/\s-\s/g,', ')
     .replace(/…\s*([?!.])/g,'$1').replace(/…/g,',').replace(/:\s/g,', ').replace(/;/g,',').replace(/\s*\/\s*/g,', ')
     .replace(/[*#_@=+<>~^|{}\[\]]/g,' ')
     .replace(/\s+,/g,',').replace(/,(\s*,)+/g,',').replace(/([?!.]),/g,'$1')
     .replace(/^[\s,.]+/,'').replace(/[\s,]+$/,'').replace(/\s+/g,' ').trim();
    return t;
  }
  const suena = t => /[a-z0-9]/i.test(limpiar(t));

  function parar() {
    if (sintesis) sintesis.cancel();
    if (boton) { boton.classList.remove('sonando'); boton = null; }
  }
  function decir(texto, b, avisar) {
    if (!sintesis) { avisar('Este navegador no puede leer en voz alta. Prueba con Safari, Chrome o Edge.'); return; }
    const mismo = b === boton && sintesis.speaking, ocupado = sintesis.speaking;
    parar();
    if (mismo) return;
    if (!voces.length) cargarVoces();
    const u = new SpeechSynthesisUtterance(limpiar(texto)), v = elegirVoz();
    u.lang = 'en-US';
    if (v) u.voice = v;
    else if (voces.length) avisar('No hay una voz de inglés de EE. UU. en este dispositivo. Puedes instalarla en los ajustes de voz del sistema.');
    u.rate = LIBRO.yo.lento ? 0.6 : 0.9;
    boton = b;
    b.classList.add('sonando');
    const fin = () => { b.classList.remove('sonando'); if (boton === b) boton = null; };
    u.onend = fin; u.onerror = fin;
    /* iOS solo permite hablar dentro del toque; la espera se usa únicamente si había algo sonando. */
    if (ocupado) setTimeout(() => sintesis.speak(u), 40); else sintesis.speak(u);
  }
  addEventListener('pagehide', parar);
  return { decir, parar, suena, limpiar };
})();
