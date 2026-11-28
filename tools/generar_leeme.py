"""generar_leeme.py — Regenera SOLO LEEME.pdf a partir de LEEME.md.

Reutiliza los estilos, tablas y pie de página de tools/generar_documentos.py
(sin modificarlo) para que el manual conserve la misma identidad gráfica.
No toca Documento_Referencia_Batalla_Naval.pdf ni SUSTENTACION.pdf.
Añade al final las capturas vigentes del aplicativo en docs/evidencias_laboratorio/.

Uso:  python tools/generar_leeme.py
"""
import os
import re
import sys
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(__file__))
import generar_documentos as gd  # noqa: E402  (solo se importan sus utilidades)
from PIL import Image as PILImage  # noqa: E402
from reportlab.lib.pagesizes import letter  # noqa: E402
from reportlab.lib.units import cm  # noqa: E402
from reportlab.platypus import Image, KeepTogether, Paragraph, Preformatted, SimpleDocTemplate, Spacer  # noqa: E402
from reportlab.lib.styles import ParagraphStyle  # noqa: E402

RAIZ = gd.RAIZ
ANCHO = letter[0] - 3.6 * cm
CAPTURAS = [
    ("observatorio.png", "Observatorio: escena 3D, cámaras, reproducción y cuaderno de simulación."),
    ("puente.png", "Observatorio, cámara Puente: instrumentos del puente de mando alimentados por el motor."),
    ("modelo.png", "Modelo matemático: biblioteca de ecuaciones con símbolos, supuestos, referencias y código."),
    ("experimentos.png", "Experimentos: Monte Carlo oficial N = 1000 con su registro, IC de Wilson y convergencia."),
    ("validacion.png", "Validación: convergencia log-log de RK4 y Euler con los puntos oficiales."),
    ("ambiente.png", "Ambiente: distribuciones de la serie NOAA NDBC 42058 frente a los modelos."),
    ("bitacora.png", "Bitácora: eventos reales del motor clasificados por categoría y regla de transición."),
]


def en_linea(texto):
    """Markdown en línea → marcado de ReportLab (negrita, código, enlaces)."""
    t = escape(texto)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"`([^`]+)`", r'<font name="DVM" size="8">\1</font>', t)
    return t


def bloques(md, st):
    story = []
    lineas = md.splitlines()
    i = 0
    codigo = ParagraphStyle("Codigo", fontName="DVM", fontSize=7.2, leading=9.4, textColor=gd.C_TINTA, backColor=gd.C_FONDO, borderPadding=5, leftIndent=6, spaceBefore=4, spaceAfter=6)
    while i < len(lineas):
        l = lineas[i]
        if l.startswith("```"):
            j = i + 1
            buf = []
            while j < len(lineas) and not lineas[j].startswith("```"):
                buf.append(lineas[j])
                j += 1
            story.append(Preformatted("\n".join(buf), codigo))
            i = j + 1
            continue
        if l.startswith("|"):
            filas = []
            while i < len(lineas) and lineas[i].startswith("|"):
                celdas = [c.strip() for c in lineas[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in celdas):
                    filas.append(celdas)
                i += 1
            cab, cuerpo = filas[0], filas[1:]
            n = len(cab)
            datos = [[Paragraph(en_linea(c), st["CellH"]) for c in cab]] + [[Paragraph(en_linea(c), st["Cell"]) for c in f] for f in cuerpo]
            t = gd.tabla(["x"] * n, [["x"] * n] * len(cuerpo), [ANCHO / n] * n, st)
            t._cellvalues = datos
            story.append(t)
            story.append(Spacer(1, 6))
            continue
        if l.startswith("# "):
            story.append(Paragraph(en_linea(l[2:]), st["TituloPortada"]))
        elif l.startswith("## "):
            story.append(Paragraph(en_linea(l[3:]), st["H1"]))
        elif l.startswith("### "):
            story.append(Paragraph(en_linea(l[4:]), st["H2"]))
        elif l.startswith("> "):
            story.append(Paragraph(en_linea(l[2:]), st["Nota"]))
        elif re.match(r"^\s*([-*]|\d+\.)\s+", l):
            m = re.match(r"^\s*([-*]|\d+\.)\s+(.*)$", l)
            marca = "•" if m.group(1) in "-*" else m.group(1)
            story.append(Paragraph(f"{marca} {en_linea(m.group(2))}", st["Bullet"]))
        elif l.strip() in ("", "---"):
            pass
        else:
            parrafo = [l]
            while i + 1 < len(lineas) and lineas[i + 1].strip() and not re.match(r"^(#|\||```|>|\s*([-*]|\d+\.)\s)", lineas[i + 1]) and lineas[i + 1].strip() != "---":
                i += 1
                parrafo.append(lineas[i])
            story.append(Paragraph(en_linea(" ".join(x.rstrip() for x in parrafo).replace("  ", " ")), st["Body"]))
        i += 1
    return story


def capturas(st):
    carpeta = os.path.join(RAIZ, "docs", "evidencias_laboratorio")
    story = []
    disponibles = [(f, c) for f, c in CAPTURAS if os.path.exists(os.path.join(carpeta, f))]
    if not disponibles:
        return story
    story.append(Paragraph("Anexo. Capturas del aplicativo vigente", st["H1"]))
    for k, (f, c) in enumerate(disponibles, 1):
        ruta = os.path.join(carpeta, f)
        with PILImage.open(ruta) as im:
            w, h = im.size
        ancho = ANCHO
        alto = ancho * h / w
        story.append(KeepTogether([Spacer(1, 4), Image(ruta, width=ancho, height=alto), Paragraph(f"Captura {k}. {escape(c)}", st["Caption"])]))
    return story


def main():
    st = gd.estilos()
    with open(os.path.join(RAIZ, "LEEME.md"), encoding="utf-8") as f:
        md = f.read()
    ruta = os.path.join(RAIZ, "LEEME.pdf")
    doc = SimpleDocTemplate(ruta, pagesize=letter, leftMargin=1.8 * cm, rightMargin=1.8 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm,
                            title="LEEME — Batalla Naval", author="Laura Malagón y Andrea Osorio")
    story = bloques(md, st) + capturas(st)
    fn = gd.pie_pagina("LEEME — Manual de Ejecución y Solución de Problemas")
    doc.build(story, onFirstPage=fn, onLaterPages=fn)
    print("Generado:", ruta)


if __name__ == "__main__":
    main()
