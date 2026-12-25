"""Convierte el libro original (un solo HTML) en los archivos de la carpeta datos/.

Uso:  python herramientas/convertir.py "ruta/Ingles_desde_0.html"

Genera datos/indice.js (partes, bloques, capítulos y guía de pronunciación)
y un archivo datos/<capitulo>.js por cada capítulo. No necesita instalar nada.
"""
import hashlib
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SIN_CIERRE = {"br", "img", "meta", "input", "link", "hr"}
SALIDA = Path(__file__).resolve().parent.parent / "datos"


class Nodo:
    def __init__(self, etiqueta, attrs=None):
        self.etiqueta, self.attrs, self.hijos = etiqueta, dict(attrs or {}), []

    @property
    def clases(self):
        return (self.attrs.get("class") or "").split()

    def texto(self):
        partes = [h if isinstance(h, str) else h.texto() for h in self.hijos]
        return "".join(partes)

    def todos(self, etiqueta=None, clase=None):
        for h in self.hijos:
            if isinstance(h, str):
                continue
            if (etiqueta is None or h.etiqueta == etiqueta) and (clase is None or clase in h.clases):
                yield h
            yield from h.todos(etiqueta, clase)

    def uno(self, etiqueta=None, clase=None):
        return next(self.todos(etiqueta, clase), None)


class Arbol(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.raiz = Nodo("raiz")
        self.pila = [self.raiz]

    def handle_starttag(self, tag, attrs):
        n = Nodo(tag, attrs)
        self.pila[-1].hijos.append(n)
        if tag not in SIN_CIERRE:
            self.pila.append(n)

    def handle_startendtag(self, tag, attrs):
        self.pila[-1].hijos.append(Nodo(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.pila) - 1, 0, -1):
            if self.pila[i].etiqueta == tag:
                del self.pila[i:]
                return

    def handle_data(self, data):
        self.pila[-1].hijos.append(data)


def limpio(t):
    return re.sub(r"\s+", " ", t or "").strip()


def entrada(nodo):
    term = nodo.uno("p", "term")
    e = {"n": int(term.uno("span", "num").texto())}
    e["t"] = limpio("".join(h if isinstance(h, str) else h.texto() for h in term.hijos
                            if isinstance(h, str) or not {"num", "nw"} & set(h.clases)))
    if term.attrs.get("data-say"):
        e["d"] = term.attrs["data-say"]          # lo que debe leer la voz
    if "nospk" in term.clases:
        e["m"] = 1                               # sin audio en el título
    pron = nodo.uno("p", "pron")
    if pron:
        e["p"] = pronunciacion(pron)
    for clase, campo in (("sub", "c"), ("es", "e"), ("note", "o")):
        p = nodo.uno("p", clase)
        if p:
            e[campo] = limpio(p.texto())
    if "o" in e:
        e["o"] = re.sub(r"^Nota:\s*", "", e["o"])
    ejemplos = []
    for x in nodo.todos("p", "ex"):
        ejemplos.append([limpio(x.uno("span", "en").texto()), limpio(x.uno("span", "tr").texto())])
    if ejemplos:
        e["x"] = ejemplos
    return e


def pronunciacion(p):
    """Lista de [palabra, guía]; palabra vacía cuando la guía es del término completo."""
    pares, palabra, guia = [], "", ""
    for h in p.hijos:
        if isinstance(h, str):
            guia += h
        elif h.etiqueta == "b":
            if limpio(guia).strip("· "):
                pares.append([palabra, limpio(guia).strip("· ")])
            palabra, guia = limpio(h.texto()), ""
    pares.append([palabra, limpio(guia).strip("· ")])
    return pares


def descripciones(nav):
    """id de capítulo -> texto de ayuda del índice."""
    fuera = {}
    for li in nav.todos("li", "tc"):
        d = li.uno("div", "tdc")
        copia = "".join(h if isinstance(h, str) else h.texto() for h in d.hijos
                        if isinstance(h, str) or "tl" not in h.clases)
        fuera[li.uno("a").attrs["href"][1:]] = limpio(copia)
    hermanos = nav.hijos
    for i, h in enumerate(hermanos):
        if not isinstance(h, str) and "hasx" in h.clases:
            sig = next((s for s in hermanos[i + 1:] if not isinstance(s, str)), None)
            if sig is not None and "td" in sig.clases:
                fuera[h.uno("a").attrs["href"][1:]] = limpio(sig.texto())
    return fuera


def guia(sec):
    """Página de pronunciación como lista de grupos."""
    def fichas(n):
        return [[c.uno("i").texto(), c.uno("b").texto()] for c in n.todos("span", "pr-chip")]

    intro = sec.uno("div", "pr-intro")
    grupos, actual = [], None
    for h in sec.hijos:
        if isinstance(h, str):
            continue
        if h.etiqueta == "h2":
            actual = {"t": limpio(h.texto()), "f": []}
            grupos.append(actual)
        elif actual is None:
            continue
        elif h.etiqueta == "p":
            actual["d"] = limpio(h.texto())
        elif "pr-row" in h.clases:
            d = h.uno("div", "pr-d")
            texto = limpio("".join(x if isinstance(x, str) else ("" if "pr-chips" in x.clases else x.texto())
                                   for x in d.hijos))
            actual["f"].append({"s": limpio(h.uno("b", "pr-s").texto()), "d": texto, "w": fichas(d)})
        elif "pr-pair" in h.clases:
            actual["f"].append({"par": fichas(h)})
        elif "pr-chips" in h.clases:
            actual["f"].append({"w": fichas(h)})
    return {"reglas": [limpio(li.texto()) for li in intro.todos("li")], "grupos": grupos}


def escribir(nombre, llamada, datos):
    js = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    js = js.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    (SALIDA / f"{nombre}.js").write_text(f"LIBRO.{llamada}({js});\n", encoding="utf-8", newline="\n")


def sellar():
    """Cambia la versión en sw.js para que los navegadores descarguen los datos nuevos de una vez."""
    huella = hashlib.sha256()
    for f in sorted(SALIDA.glob("*.js")):
        huella.update(f.read_bytes())
    sw = SALIDA.parent / "sw.js"
    texto = re.sub(r"const DATOS = '[^']*'", f"const DATOS = '{huella.hexdigest()[:10]}'", sw.read_text(encoding="utf-8"))
    sw.write_text(texto, encoding="utf-8", newline="\n")


def main(ruta):
    a = Arbol()
    html = Path(ruta).read_text(encoding="utf-8")
    a.feed(re.sub(r"data:image/png;base64,[^\"]+", "", html))
    nav = next(n for n in a.raiz.todos("nav") if n.attrs.get("id") == "side")
    ayuda = descripciones(nav)
    SALIDA.mkdir(exist_ok=True)
    for viejo in SALIDA.glob("*.js"):
        viejo.unlink()

    partes, pron, total = [], None, 0
    parte = {"id": "inicio", "t": "Antes de empezar", "bloques": [{"t": "", "caps": []}]}
    partes.append(parte)
    for sec in a.raiz.todos("section", "chap"):
        cid, titulo = sec.attrs["id"], limpio(sec.uno("h1").texto())
        if cid.startswith("parte"):
            parte = {"id": cid, "t": titulo, "d": ayuda.get(cid, ""), "bloques": [{"t": "", "caps": []}]}
            partes.append(parte)
            continue
        if cid == "pronunciacion":
            pron = guia(sec)
            continue
        bloque = sec.uno("p", "block")
        if bloque:
            t = re.sub(r"^BLOQUE \d+ · ", "", limpio(bloque.texto()))
            parte["bloques"].append({"t": t, "caps": []})
        grupos = [{"e": []}]
        for h in sec.hijos:
            if isinstance(h, str):
                continue
            if h.etiqueta == "h3":
                if "tier" in h.clases:
                    nivel = next(c for c in h.clases if c in ("tA", "tB", "tC"))[1]
                    nombre = limpio("".join(x for x in h.hijos if isinstance(x, str))).split(" · ")[-1]
                    grupos.append({"t": nombre, "nivel": nivel, "e": []})
                else:
                    grupos.append({"t": limpio(h.texto()), "e": []})
            elif "entry" in h.clases:
                grupos[-1]["e"].append(entrada(h))
        grupos = [g for g in grupos if g["e"]]
        n = sum(len(g["e"]) for g in grupos)
        total += n
        cap = {"id": cid, "t": titulo, "d": ayuda.get(cid, ""), "n": n}
        niveles = {g["nivel"]: len(g["e"]) for g in grupos if "nivel" in g}
        if niveles:
            cap["niveles"] = niveles
        if cid == "c076":
            cap["propio"] = 1
        parte["bloques"][-1]["caps"].append(cap)
        escribir(cid, "capitulo", {"id": cid, "g": grupos})
    for p in partes:
        p["bloques"] = [b for b in p["bloques"] if b["caps"]]
    escribir("indice", "indice", {"total": total, "partes": partes, "pron": pron})
    sellar()
    print(f"{total} entradas en {sum(len(b['caps']) for p in partes for b in p['bloques'])} capítulos")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
