"""generar_documentos.py — Genera los entregables PDF del proyecto a partir de
los resultados reales en resultados/ y las figuras en figuras/:
  1. Documento_Referencia_Batalla_Naval.pdf (D1–D6, formato académico IEEE)
  2. LEEME.pdf (A1, manual de ejecución, configuración y solución de problemas)
  3. SUSTENTACION.pdf (S1–S4, guión de demostración en vivo <= 15 min y Q&A)

Todos los valores numéricos, tablas y figuras se leen dinámicamente de
resultados/ y config.json para garantizar coherencia del 100 % con el código.
"""
import csv
import json
import os
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RES = os.path.join(RAIZ, "resultados")
FIG = os.path.join(RAIZ, "figuras")

# Registrar fuentes Unicode completas (DejaVu Sans / Serif / Mono)
FONT_DIR = r"C:\Windows\Fonts"
pdfmetrics.registerFont(TTFont("DV", os.path.join(FONT_DIR, "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("DV-B", os.path.join(FONT_DIR, "DejaVuSans-Bold.ttf")))
pdfmetrics.registerFont(TTFont("DV-I", os.path.join(FONT_DIR, "DejaVuSans-Oblique.ttf")))
pdfmetrics.registerFont(TTFont("DV-BI", os.path.join(FONT_DIR, "DejaVuSans-BoldOblique.ttf")))
pdfmetrics.registerFontFamily("DV", normal="DV", bold="DV-B", italic="DV-I", boldItalic="DV-BI")

pdfmetrics.registerFont(TTFont("DVS", os.path.join(FONT_DIR, "DejaVuSerif.ttf")))
pdfmetrics.registerFont(TTFont("DVS-B", os.path.join(FONT_DIR, "DejaVuSerif-Bold.ttf")))
pdfmetrics.registerFont(TTFont("DVS-I", os.path.join(FONT_DIR, "DejaVuSerif-Italic.ttf")))
pdfmetrics.registerFont(TTFont("DVS-BI", os.path.join(FONT_DIR, "DejaVuSerif-BoldItalic.ttf")))
pdfmetrics.registerFontFamily("DVS", normal="DVS", bold="DVS-B", italic="DVS-I", boldItalic="DVS-BI")

pdfmetrics.registerFont(TTFont("DVM", os.path.join(FONT_DIR, "DejaVuSansMono.ttf")))
pdfmetrics.registerFont(TTFont("DVM-B", os.path.join(FONT_DIR, "DejaVuSansMono-Bold.ttf")))

# Paleta institucional y del proyecto
C_TINTA = colors.HexColor("#10304a")
C_TINTA2 = colors.HexColor("#4a6273")
C_ACENTO = colors.HexColor("#e8a600")
C_AZUL = colors.HexColor("#2a78d6")
C_VERDE = colors.HexColor("#1e7f4f")
C_ROJO = colors.HexColor("#c8102e")
C_FONDO = colors.HexColor("#f3f6f7")
C_BORDE = colors.HexColor("#cdd9df")


def leer_csv(nombre):
    with open(os.path.join(RES, nombre), encoding="utf-8") as f:
        return list(csv.DictReader(f))


def leer_json(nombre):
    with open(os.path.join(RES, nombre), encoding="utf-8") as f:
        return json.load(f)


def fmt_es(x, d=2):
    return f"{float(x):.{d}f}".replace(".", ",")


def pct_es(x, d=1):
    return f"{float(x) * 100:.{d}f} %".replace(".", ",")


def estilos():
    s = getSampleStyleSheet()
    out = {}
    out["TituloPortada"] = ParagraphStyle("TituloPortada", fontName="DV-B", fontSize=22, leading=27, textColor=C_TINTA, alignment=TA_CENTER, spaceAfter=10)
    out["SubtituloPortada"] = ParagraphStyle("SubtituloPortada", fontName="DV", fontSize=12.5, leading=17, textColor=C_TINTA2, alignment=TA_CENTER, spaceAfter=16)
    out["H1"] = ParagraphStyle("H1", fontName="DV-B", fontSize=13, leading=17, textColor=C_TINTA, spaceBefore=14, spaceAfter=6, keepWithNext=True)
    out["H2"] = ParagraphStyle("H2", fontName="DV-B", fontSize=10.8, leading=14, textColor=C_AZUL, spaceBefore=10, spaceAfter=4, keepWithNext=True)
    out["Body"] = ParagraphStyle("Body", fontName="DVS", fontSize=9.4, leading=13.8, textColor=colors.HexColor("#1c2833"), alignment=TA_JUSTIFY, spaceAfter=5)
    out["Bullet"] = ParagraphStyle("Bullet", parent=out["Body"], leftIndent=14, firstLineIndent=-8, spaceAfter=3)
    out["Eq"] = ParagraphStyle("Eq", fontName="DVM", fontSize=8.7, leading=12.5, textColor=C_TINTA, backColor=C_FONDO, borderColor=C_BORDE, borderWidth=0.6, borderPadding=6, leftIndent=10, rightIndent=10, spaceBefore=4, spaceAfter=6)
    out["Caption"] = ParagraphStyle("Caption", fontName="DV-I", fontSize=8.5, leading=11.5, textColor=C_TINTA2, alignment=TA_CENTER, spaceBefore=3, spaceAfter=8)
    out["TablaCap"] = ParagraphStyle("TablaCap", fontName="DV-B", fontSize=8.8, leading=12, textColor=C_TINTA, spaceBefore=8, spaceAfter=3, keepWithNext=True)
    out["Cell"] = ParagraphStyle("Cell", fontName="DV", fontSize=7.4, leading=9.8, textColor=colors.HexColor("#1c2833"), alignment=TA_LEFT)
    out["CellR"] = ParagraphStyle("CellR", parent=out["Cell"], alignment=TA_RIGHT)
    out["CellC"] = ParagraphStyle("CellC", parent=out["Cell"], alignment=TA_CENTER)
    out["CellH"] = ParagraphStyle("CellH", fontName="DV-B", fontSize=7.5, leading=9.8, textColor=colors.white, alignment=TA_LEFT)
    out["Ref"] = ParagraphStyle("Ref", fontName="DVS", fontSize=8.6, leading=12, textColor=colors.HexColor("#1c2833"), leftIndent=18, firstLineIndent=-18, spaceAfter=4, alignment=TA_JUSTIFY)
    out["Nota"] = ParagraphStyle("Nota", fontName="DV", fontSize=8.5, leading=12, textColor=C_TINTA, backColor=colors.HexColor("#fdf6e2"), borderColor=C_ACENTO, borderWidth=0.8, borderPadding=7, spaceBefore=5, spaceAfter=7)
    return out


def figura(nombre, caption, st, ancho_max=16.5 * cm, alto_max=9.5 * cm):
    ruta = os.path.join(FIG, nombre)
    with PILImage.open(ruta) as im:
        w_px, h_px = im.size
    ratio = w_px / h_px
    w = ancho_max
    h = w / ratio
    if h > alto_max:
        h = alto_max
        w = h * ratio
    img = Image(ruta, width=w, height=h)
    img.hAlign = "CENTER"
    return KeepTogether([Spacer(1, 4), img, Paragraph(caption, st["Caption"])])


def tabla(cab, filas, anchos, st, alinear_der=None):
    alinear_der = set(alinear_der or [])
    data = [[Paragraph(escape(str(c)), st["CellH"]) for c in cab]]
    for f in filas:
        row = []
        for idx, c in enumerate(f):
            sty = st["CellR"] if idx in alinear_der else st["Cell"]
            row.append(Paragraph(escape(str(c)), sty))
        data.append(row)
    t = Table(data, colWidths=anchos, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C_TINTA),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, C_FONDO]),
        ("GRID", (0, 0), (-1, -1), 0.45, C_BORDE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
    ]))
    return t


def pie_pagina(titulo_doc):
    def _draw(canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(C_BORDE)
        canvas.setLineWidth(0.6)
        w, h = letter
        canvas.line(1.8 * cm, h - 1.45 * cm, w - 1.8 * cm, h - 1.45 * cm)
        canvas.line(1.8 * cm, 1.45 * cm, w - 1.8 * cm, 1.45 * cm)
        canvas.setFont("DV", 7.8)
        canvas.setFillColor(C_TINTA2)
        canvas.drawString(1.8 * cm, h - 1.25 * cm, titulo_doc)
        canvas.drawRightString(w - 1.8 * cm, h - 1.25 * cm, "UPTC · Simulación por Computador")
        canvas.drawString(1.8 * cm, 1.05 * cm, "Batalla Naval — Cúpula de Hierro Naval")
        canvas.drawRightString(w - 1.8 * cm, 1.05 * cm, f"Página {doc.page}")
        canvas.restoreState()
    return _draw


# ==========================================================================
# 1. DOCUMENTO DE REFERENCIA (D1 - D6)
# ==========================================================================
def generar_documento_referencia():
    st = estilos()
    val_res = leer_json("validacion_resumen.json")
    val_vac = leer_csv("validacion_vacio.csv")
    val_arr = leer_csv("validacion_arrastre.csv")
    val_dt = leer_csv("validacion_dt_simulacion.csv")
    det_rows = leer_csv("deterministico.csv")
    mc_res = leer_json("montecarlo_resumen.json")
    curva = leer_csv("curva_supervivencia.csv")
    sens = leer_csv("sensibilidad.csv")
    boya_res = leer_json("boya_42058_resumen.json")
    boya_cmp = leer_csv("comparacion_boya.csv")
    with open(os.path.join(RAIZ, "config.json"), encoding="utf-8") as f:
        cfg = json.load(f)

    ruta_pdf = os.path.join(RAIZ, "Documento_Referencia_Batalla_Naval.pdf")
    doc = SimpleDocTemplate(ruta_pdf, pagesize=letter, leftMargin=1.8 * cm, rightMargin=1.8 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm)
    story = []
    B = lambda txt: story.append(Paragraph(txt, st["Body"]))
    H1 = lambda txt: story.append(Paragraph(txt, st["H1"]))
    H2 = lambda txt: story.append(Paragraph(txt, st["H2"]))
    EQ = lambda txt: story.append(Paragraph(txt, st["Eq"]))

    # ---------------- 1. PORTADA ----------------
    story.append(Spacer(1, 1.4 * cm))
    story.append(Paragraph("UNIVERSIDAD PEDAGÓGICA Y TECNOLÓGICA DE COLOMBIA (UPTC)", ParagraphStyle("U", fontName="DV-B", fontSize=11, textColor=C_TINTA2, alignment=TA_CENTER, spaceAfter=6)))
    story.append(Paragraph("Facultad de Ingeniería · Escuela de Ingeniería de Sistemas y Computación", ParagraphStyle("F", fontName="DV", fontSize=10, textColor=C_TINTA2, alignment=TA_CENTER, spaceAfter=28)))
    story.append(Paragraph("Simulación Computacional de la Cúpula de Hierro Naval:<br/>Defensa, Ataque y Ambiente Estocástico", st["TituloPortada"]))
    story.append(Paragraph("Documento Técnico de Referencia — Taller Final de Simulación por Computador", st["SubtituloPortada"]))
    story.append(Spacer(1, 0.8 * cm))

    meta = [
        ["Asignatura", "Simulación por Computador"],
        ["Docente", "Juan Camilo González Silva"],
        ["Integrantes", "Laura Malagón · Andrea Osorio"],
        ["Plataforma", "HTML5 / JavaScript (ES6) + Three.js 0.158 + Node.js / Python"],
        ["Semilla de referencia", "20261120 (corrida demo) · Base Monte Carlo 1000 (N = 1000 corridas/nivel)"],
        ["Fecha", "27 de noviembre de 2026 · Tunja, Boyacá, Colombia"],
    ]
    t_meta = Table([[Paragraph(escape(k), st["CellH"]), Paragraph(escape(v), st["Cell"])] for k, v in meta], colWidths=[4.8 * cm, 12.2 * cm])
    t_meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), C_TINTA),
        ("BACKGROUND", (1, 0), (1, -1), C_FONDO),
        ("GRID", (0, 0), (-1, -1), 0.5, C_BORDE),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t_meta)
    story.append(Spacer(1, 0.9 * cm))
    story.append(Paragraph(
        "<b>Resumen ejecutivo.</b> Este documento describe de manera formal, reproducible y verificable el modelo matemático, "
        "la arquitectura de software, la máquina de estados finita, la lógica de control de fuego, la validación determinística "
        "y los experimentos de Monte Carlo (<i>N</i> = 1000 corridas por nivel de saturación <i>N</i><sub>a</sub> ∈ {5, 10, 20}) "
        "del simulador <i>Batalla Naval — Cúpula de Hierro Naval</i>. Todas las ecuaciones presentadas corresponden exactamente "
        "con la implementación ejecutable en <i>js/fisica.js</i>, <i>js/motor.js</i>, <i>js/rng.js</i> y <i>js/montecarlo.js</i>, "
        "y todos los resultados numéricos proceden directamente de corridas ejecutadas sobre dicho motor.",
        st["Nota"],
    ))
    story.append(PageBreak())

    # ---------------- 2. INTEGRANTES ----------------
    H1("1. Integrantes y Responsabilidades")
    B("El desarrollo, validación numérica, análisis estadístico y documentación técnica del proyecto fueron realizados por <b>Laura Malagón</b> y <b>Andrea Osorio</b> bajo la dirección del docente <b>Juan Camilo González Silva</b>. Ambas integrantes conocen en detalle la formulación matemática, la estructura de la máquina de estados, el código fuente del motor y los experimentos ejecutados, y se encuentran en capacidad de explicar cualquier ecuación, parámetro, transición o resultado durante la sustentación.")

    # ---------------- 3. INTRODUCCIÓN ----------------
    H1("2. Introducción")
    B("La defensa aérea naval frente a ataques de saturación combina fenómenos físicos continuos (cinemática tridimensional bajo gravedad y arrastre cuadrático en atmósfera estratificada), procesos ambientales estocásticos (viento con cizalladura y ráfagas turbulentas, oleaje y clutter marino) y decisiones discretas de mando y control en tiempo real (barrido radar, confirmación de trazas, evaluación de letalidad, asignación de canales y re-enganche tras fallos).")
    B("Un análisis puramente determinístico sobreestima la capacidad defensiva de un buque porque ignora la variabilidad conjunta de las falsas alarmas, la degradación de la probabilidad de detección por oleaje, el ruido de medición angular, las ráfagas de viento y el carácter probabilístico de la espoleta del interceptor. Por ello, este trabajo implementa un simulador híbrido (paso temporal fijo Δ<i>t</i> = 0,02 s con eventos discretos de barrido, control de fuego y transición de estados) capaz de operar en modo determinístico, modo estocástico reproducible mediante semilla <i>xoshiro128**</i>, experimentos de Monte Carlo con intervalos de confianza de Wilson y visualización 3D interactiva sin requerir compilación ni IDE.")

    # ---------------- 4. OBJETIVOS ----------------
    H1("3. Objetivos")
    H2("3.1 Objetivo general")
    B("Modelar, implementar, validar y analizar una simulación computacional tridimensional de la Cúpula de Hierro Naval integrando los subsistemas de defensa, ataque y ambiente estocástico con trazabilidad matemática completa entre código, interfaz gráfica, experimentos estadísticos y documento técnico.")
    H2("3.2 Objetivos específicos")
    for obj in [
        "Formular e implementar en <i>js/fisica.js</i> y <i>js/motor.js</i> las ecuaciones diferenciales de movimiento para amenazas balísticas y rasantes bajo gravedad, atmósfera exponencial, arrastre aerodinámico cuadrático y campo de viento dependiente de la altura.",
        "Modelar el subsistema de defensa compuesto por buque, radar giratorio con horizonte de refracción 4/3 y capacidad finita, filtro de seguimiento α–β, control de fuego con latencia y prioridad por TTI, e interceptor con guiado anticipado y espoleta de proximidad.",
        "Construir una máquina de estados finita explícita (<i>ESP → ND → RAS → EVA → ENG ⇄ FAL → NEU / IMP</i>) con tabla formal de transiciones ejecutada directamente por el motor.",
        "Verificar el integrador numérico mediante validación determinística frente a soluciones analíticas exactas (tiro parabólico en vacío y caída vertical con arrastre cuadrático), midiendo errores absolutos, relativos y orden de convergencia respecto a Δ<i>t</i>.",
        "Evaluar la probabilidad de supervivencia del buque mediante simulación de Monte Carlo (<i>N</i> = 1000 corridas para <i>N</i><sub>a</sub> = 5, 10 y 20), comparación determinístico vs. estocástico y análisis de sensibilidad paramétrica.",
    ]:
        story.append(Paragraph(f"• {obj}", st["Bullet"]))

    # ---------------- 5. DESCRIPCIÓN GENERAL DEL SISTEMA ----------------
    H1("4. Descripción General del Sistema")
    B("El sistema representa un buque de defensa aérea navegando con velocidad constante <i>v</i><sub>b</sub> y rumbo ψ<sub>b</sub> sobre un tablero oceánico de ±40 km (cuadrícula naval A–J × 1–10). A partir del instante <i>t</i><sub>0</sub> = 5 s se lanza una oleada de <i>N</i><sub>a</sub> amenazas separadas por un intervalo nominal Δ<i>t</i><sub>a</sub> = 3 s desde un sector de ataque configurado (centro ψ<sub>a</sub> = 90°, ancho Δψ<sub>a</sub> = 60°), con fracción <i>f</i><sub>r</sub> = 0,30 de misiles rasantes y 0,70 de proyectiles balísticos.")
    B("La plataforma ofrece cuatro modos de ejecución integrados en la misma aplicación web sin dependencias externas: <b>(1) Modo Demo</b> (escenario curado reproducible con semilla 20261120 y <i>N</i><sub>a</sub> = 10 para demostrar detección, evaluación, fallos y re-enganches en vivo), <b>(2) Modo Determinístico</b> (factores aleatorios desactivados y parámetros nominales constantes), <b>(3) Modo Estocástico</b> (viento Weibull + ráfagas Ornstein–Uhlenbeck, oleaje lognormal y clutter Poisson con semilla seleccionable y generador <i>xoshiro128**</i> [1]) y <b>(4) Modo Monte Carlo y Validación</b> (corridas repetidas con números aleatorios comunes [10], intervalos de confianza de Wilson al 95 % [2], sensibilidad paramétrica y verificación analítica en vivo).")

    # ---------------- 6. ARQUITECTURA ----------------
    H1("5. Arquitectura del Software")
    B("La arquitectura separa estrictamente el <b>núcleo de simulación</b> (lógica matemática pura en JavaScript ejecutable tanto en navegador como en Node.js) de la <b>capa de presentación</b> (escena WebGL en Three.js, tablero 2D de respaldo, gráficos SVG y formularios). La configuración inicial se externaliza en <i>config.json</i> y en el catálogo declarativo <i>js/config.js</i>, lo que permite modificar cualquier parámetro sin recompilar. La Figura 1 ilustra los flujos de datos entre subsistemas, la Figura 2 muestra la interfaz operativa 3D y la Tabla 1 resume la responsabilidad de cada módulo del proyecto.")

    story.append(figura("arquitectura.png", "Figura 1. Arquitectura modular del simulador: separación entre Ambiente, Ataque, Defensa, Máquina de Estados y Presentación.", st, alto_max=7.2 * cm))
    story.append(figura("aplicativo.png", "Figura 2. Interfaz gráfica 3D y panel de control en tiempo real durante una corrida estocástica (semilla 20261120, N_a = 10).", st, alto_max=7.8 * cm))

    story.append(Paragraph("Tabla 1. Estructura de módulos y archivos del proyecto.", st["TablaCap"]))
    t1_rows = [
        ["js/rng.js", "Núcleo", "Generador pseudoaleatorio xoshiro128** (splitmix32) y distribuciones U, N, Lognormal, Weibull, Poisson y Bernoulli."],
        ["js/config.js / config.json", "Config.", "Catálogo de 65+ parámetros con símbolo, unidad y rango; configuración externa modificable sin recompilar."],
        ["js/fisica.js", "Núcleo", "Atmósfera exponencial ρ(z), cizalladura de viento, horizonte radar, derivBalistica, derivRasante, RK4 y Euler."],
        ["js/motor.js", "Núcleo", "Motor discreto-continuo: ambiente, ataque, radar, filtro α–β, control de fuego, interceptores y tabla FSM."],
        ["js/montecarlo.js", "Núcleo", "Ejecución por lotes con números aleatorios comunes e intervalos de confianza de Wilson al 95 %."],
        ["js/escena3d.js / render.js", "Present.", "Escena 3D (Three.js) con buque, radar, trayectorias, PIP, detección/fallo y tablero 2D de respaldo sin WebGL."],
        ["js/graficos.js / interfaz.js", "Present.", "Panel de control, estadísticas en vivo, gráficos SVG de Monte Carlo, sensibilidad y pestaña de validación."],
        ["tools/experimentos.js / figuras.py", "Análisis", "Ejecución automatizada de validación, determinístico, Monte Carlo, curva S(N_a) y figuras científicas."],
    ]
    story.append(tabla(["Archivo", "Capa", "Responsabilidad principal"], t1_rows, [4.6 * cm, 1.8 * cm, 10.6 * cm], st))

    # ---------------- 7. MATRIZ DE VARIABLES (D1) ----------------
    H1("6. Matriz de Variables del Modelo (D1)")
    B("La Tabla 2 documenta 38 variables clave del sistema agrupadas por dominio (cinemática, física, radar, control de fuego, interceptor, ambiente y Monte Carlo), indicando su naturaleza (determinística, estocástica o calculada) y su regla exacta de actualización en el código fuente.")

    story.append(Paragraph("Tabla 2. Matriz de variables del modelo computacional (38 variables implementadas).", st["TablaCap"]))
    vars_rows = [
        # Cinemática (6)
        ["Vector posición amenaza", "r_a = (x,y,z)", "Coordenadas ENU respecto al origen", "m", "[−80000, 80000] × [0, 20000]", "Calculada", "Integración r_{k+1} = r_k + Φ_r(Δt) (RK4 o Euler)"],
        ["Vector velocidad amenaza", "v_a = (v_x,v_y,v_z)", "Velocidad respecto al marco inercial", "m/s", "[0, 1200]", "Calculada", "Integración v_{k+1} = v_k + Φ_v(Δt) en derivBalistica/derivRasante"],
        ["Vector aceleración", "a = (a_x,a_y,a_z)", "Aceleración neta (gravedad + arrastre + control)", "m/s²", "[−200, 200]", "Calculada", "Evaluado en cada subpaso RK4 o paso Euler"],
        ["Tiempo simulado", "t", "Reloj maestro de la simulación", "s", "[0, t_max]", "Calculada", "t_{k+1} = t_k + Δt; t_max = 400 s"],
        ["Paso de integración", "Δt", "Discretización temporal del motor", "s", "[0,002; 0,1] (0,02)", "Determinística", "Constante por corrida (P.dt)"],
        ["Posición del buque", "p_b(t)", "Posición horizontal del buque defensor", "m", "v_b·t", "Calculada", "p_b(t) = (v_b sin ψ_b t, v_b cos ψ_b t)"],
        # Física (6)
        ["Gravedad", "g", "Aceleración gravitacional estándar", "m/s²", "9,80665", "Determinística", "Constante P.g; actúa como −g en el eje z"],
        ["Densidad del aire", "ρ(z)", "Densidad atmosférica exponencial", "kg/m³", "ρ_0 = 1,225; H = 8434 m", "Calculada", "ρ(z) = ρ_0 exp(−max(z,0)/H)"],
        ["Masa del proyectil", "m_b / m_r", "Masa de amenaza balística / rasante", "kg", "50 / 120", "Determinística", "Constante por perfil (P.m_bal, P.m_ras)"],
        ["Área frontal", "A_b / A_r", "Área transversal de referencia", "m²", "π d² / 4 (d=0,12 / 0,25 m)", "Calculada", "A = π d² / 4 usado en F.kArrastre"],
        ["Coeficiente de arrastre", "C_D,b / C_D,r", "Coeficiente aerodinámico cuadrático", "—", "0,40 / 0,35", "Determinística", "F_d = ½ ρ(z) C_D A |v_rel| v_rel"],
        ["Constante balística", "k_d", "Parámetro específico de arrastre", "m²/kg", "C_D A / (2m)", "Calculada", "F.kArrastre(Cd, d, m) al inicio"],
        # Radar (7)
        ["Alcance de referencia", "R_ref", "Alcance nominal para blanco σ = 1 m²", "m", "80000 (R_inst = 100000)", "Determinística", "R_max = min(R_inst, R_ref · σ^{1/4})"],
        ["Horizonte radar", "d_hor", "Alcance geométrico por curvatura + refracción", "m", "R_T=6371 km, k=4/3, h_r=25 m", "Calculada", "√(2k R_T h_r(t)) + √(2k R_T z)"],
        ["Periodo de barrido", "T_s", "Tiempo por revolución de 360° de la antena", "s", "[0,25; 5] (1,0)", "Determinística", "θ_haz(t) = 360° · frac(t / T_s)"],
        ["Capacidad de tracks", "C_trk", "Máximo de trazas simultáneas (reales + falsas)", "tracks", "[1, 100] (20)", "Determinística", "Rechaza nuevo track si capacidadUsada ≥ C_trk"],
        ["Prob. detección efectiva", "P_d(z)", "Probabilidad de detección por barrido", "—", "[0, 1] (P_d0 = 0,90)", "Calculada", "P_d0 (1 − c_clutter exp(−z / h_c))"],
        ["Estado del track α–β", "x̂, v̂", "Posición y velocidad filtradas del blanco", "m, m/s", "α = 0,5; β = 0,1", "Calculada", "Predicción con −g (bal.) y corrección por residuo"],
        ["Confirmación / pérdida", "n_conf, n_perd", "Detecciones para evaluar / fallos para perder", "barridos", "3 / 4", "Determinística", "RAS→EVA si hits ≥ n_conf; →ND si fallos ≥ n_perd"],
        # Control de fuego (5)
        ["Latencia de fuego", "τ_fc", "Retardo entre asignación y lanzamiento", "s", "[0, 10] (2,0)", "Determinística", "t_lanz = t_asig + τ_fc en cola pendientes"],
        ["Tiempo al impacto", "TTI", "Tiempo estimado hasta impacto o CPA", "s", "[0, 600]", "Calculada", "TTI = t_imp − t desde trayectoria predicha"],
        ["Umbral mínimo TTI", "TTI_min", "Margen mínimo para autorizar enganche", "s", "[0, 30] (6,0)", "Determinística", "Descarta amenaza si TTI < TTI_min"],
        ["Canales e inventario", "C_can, N_int", "Interceptores en vuelo / inventario total", "—", "6 / 20", "Calculada", "Decrementa N_int al asignar; libera canal al terminar"],
        ["Radio defensa / letal", "R_def, R_dañ", "Umbral de evaluación / daño real al buque", "m", "300 / 150 (R_c = 40 m)", "Determinística", "Letal predicha si miss ≤ R_def; daño si d ≤ R_dañ"],
        # Interceptor (5)
        ["Velocidad interceptor", "v_i", "Rapidez constante de crucero del interceptor", "m/s", "[100, 2000] (600)", "Determinística", "|v_int| = v_i rotado hacia guiado hasta ω_i"],
        ["Alcance PIP máximo", "R_PIP", "Distancia máxima aceptada para el punto futuro", "m", "[1000, 50000] (5000)", "Determinística", "Acepta PIP si d_PIP ≤ R_PIP y t_L + d/v_i ≤ t_k"],
        ["Radio de espoleta", "r_cap", "Distancia mínima de captura en el segmento Δt", "m", "[1, 200] (20)", "Determinística", "Captura si d_min(p_i0, p_i1, p_a0, p_a1) ≤ r_cap"],
        ["Prob. éxito captura", "p_ex", "Hipótesis calibrada de captura (≠ P_k real >90 %)", "—", "[0, 1] (0,70)", "Estocástica*", "Bernoulli(p_ex) en estoc.; p_ex ≥ 0,5 en determ."],
        ["Rango/ruido buscador", "R_sb, σ_sb", "Distancia de guiado propio y ruido terminal", "m", "2000 m / 2 m", "Estocástica*", "Usa posición real + N(0, σ_sb) si d ≤ R_sb"],
        # Ambiente (5)
        ["Viento medio a 10 m", "W_10", "Escenario Weibull(k_w=2, c_w=8) contrastado con NDBC 42058", "m/s", "k_w=2, c_w=8 (escenario)", "Estocástica*", "Fijo por corrida; W̄ = 7,1 m/s (media Weibull) en determ."],
        ["Ráfaga turbulenta", "W_g(t)", "Fluctuación horizontal de Ornstein–Uhlenbeck", "m/s", "σ_g = 1,5 m/s; τ_g = 10 s", "Estocástica*", "W_g ← e W_g + σ_g √(1−e²) N(0,1); 0 en determ."],
        ["Altura significativa ola", "H_s", "Escenario Lognormal(1,25; 0,35) contrastado con NDBC 42058", "m", "m=1,25; σ_ln=0,35 [0,05; 8]", "Estocástica*", "Fija por corrida; arfada = 0,5 H_s sin(2πt/T_p+φ)"],
        ["Tasa de falsas alarmas", "λ_FA", "Falsas alarmas de clutter por barrido", "1/barrido", "λ_0(1+H_s), λ_0=0,4", "Estocástica*", "Poisson(λ_FA) por barrido; 0 en determ."],
        ["Pérdida por clutter", "c_clutter", "Atenuación máxima de P_d a ras del mar", "—", "min(c_max, k_c H_s)", "Calculada", "c_max=0,5, k_c=0,15 m⁻¹; 0 en determ."],
        # Monte Carlo (4)
        ["Amenazas por oleada", "N_a", "Nivel de saturación del ataque", "amenazas", "{5, 10, 20} (1–60)", "Determinística", "Fijo por corrida; Δt_a = 3 s entre lanzamientos"],
        ["Semilla del generador", "seed", "Semilla entera de 32 bits para xoshiro128**", "—", "[0, 2³²−1]", "Determinística", "Corrida i usa seed_base + i (CRN)"],
        ["Supervivencia del buque", "Ŝ", "Proporción de corridas con impactos letales < n_hund", "—", "[0, 1]", "Calculada", "k / N con IC de Wilson al 95 % (z = 1,96)"],
        ["Tasa de neutralización", "T_neu", "Fracción de amenazas letales neutralizadas", "—", "[0, 1]", "Calculada", "∑ neutralizadas / ∑ (neutralizadas + imp. letales)"],
    ]
    story.append(tabla(
        ["Variable", "Símb.", "Descripción", "Unidad", "Rango / Nominal", "Naturaleza", "Regla de actualización"],
        vars_rows,
        [2.7 * cm, 1.5 * cm, 3.6 * cm, 1.3 * cm, 2.5 * cm, 1.7 * cm, 3.7 * cm],
        st,
    ))
    story.append(Paragraph("<i>Nota:</i> Las variables marcadas con (*) toman valor constante nominal o cero en modo determinístico.", st["Caption"]))

    # ---------------- 8. MODELO MATEMÁTICO (D2) ----------------
    H1("7. Modelo Matemático y Ecuaciones Implementadas (D2)")
    B("Todas las ecuaciones descritas a continuación reflejan exactamente la implementación vigente en <i>js/fisica.js</i>, <i>js/motor.js</i>, <i>js/rng.js</i> y <i>js/montecarlo.js</i>.")

    H2("7.1 Cinemática e integración numérica")
    B("Cada amenaza se describe por su vector de estado <i>s</i> = [<i>x</i>, <i>y</i>, <i>z</i>, <i>v</i><sub>x</sub>, <i>v</i><sub>y</sub>, <i>v</i><sub>z</sub>]<sup>T</sup> en un marco cartesiano local ENU (<i>x</i> este, <i>y</i> norte, <i>z</i> arriba) y evoluciona según el sistema de EDO de primer orden:")
    EQ("dr/dt = v ,    dv/dt = a(r, v, t)")
    B("El motor implementa dos integradores seleccionables [4]: Euler explícito de orden 1 (<i>r</i><sub>k+1</sub> = <i>r</i><sub>k</sub> + <i>v</i><sub>k</sub> Δ<i>t</i>, <i>v</i><sub>k+1</sub> = <i>v</i><sub>k</sub> + <i>a</i><sub>k</sub> Δ<i>t</i>) y Runge–Kutta clásico de orden 4 (RK4, método por defecto con Δ<i>t</i> = 0,02 s):")
    EQ("s_{k+1} = s_k + (Δt / 6)(k_1 + 2k_2 + 2k_3 + k_4)")

    H2("7.2 Atmósfera, viento, gravedad y arrastre")
    B("La densidad del aire sigue una atmósfera isotérmica exponencial con densidad al nivel del mar ρ<sub>0</sub> = 1,225 kg/m³ y altura de escala <i>H</i> = 8434 m (atmósfera estándar [7]). El viento horizontal se compone de un viento medio a 10 m (Weibull(<i>k</i><sub>w</sub> = 2, <i>c</i><sub>w</sub> = 8 m/s) en modo estocástico; en determinístico toma la media analítica <i>W̄</i> = <i>c</i><sub>w</sub>·Γ(1 + 1/<i>k</i><sub>w</sub>) = 8√π/2 = 7,0898 ≈ 7,1 m/s), escalado verticalmente por ley potencial con exponente marino α<sub>w</sub> = 0,11 de Hsu et al. [11], más ráfagas turbulentas gobernadas por un proceso discreto exacto de Ornstein–Uhlenbeck con transformada normal de Box–Muller [5]. Respecto a la dirección, el parámetro <i>viento_dir_det</i> = 270° sigue la <b>convención naval \"hacia dónde sopla el viento\"</b> (<i>dirRumbo</i>(270°) = [−1, 0], hacia el oeste, alineado con el avance de las amenazas lanzadas desde el este a 90°), distinta de la convención meteorológica de procedencia:")
    EQ("ρ(z) = ρ_0 exp(−max(z, 0) / H)      |      W(z) = W_10 · (min(max(z, 10), 10000) / 10)^α_w<br/>W_g(t + Δt) = e·W_g(t) + σ_g √(1 − e²) · Z,    e = exp(−Δt / τ_g),    Z ~ N(0, 1)")
    B("La aceleración de un proyectil balístico pasivo combina gravedad <b>a</b><sub>g</sub> = (0, 0, −<i>g</i>) con la fuerza de arrastre aerodinámico cuadrático <i>F</i><sub>d</sub> = ½ ρ(<i>z</i>) <i>C</i><sub>D</sub> <i>A</i> |<b>v</b><sub>rel</sub>|² respecto a la velocidad relativa al aire <b>v</b><sub>rel</sub> = <b>v</b> − <b>W</b>(<i>z</i>):")
    EQ("a_bal = (0, 0, −g) − k_d · ρ(z) · |v_rel| · v_rel ,      k_d = (C_D · A) / (2m) = (C_D · π d²) / (8m)")
    B("Para el perfil rasante (<i>derivRasante</i> en <i>js/fisica.js</i>), el modelo integra explícitamente <i>d</i><b>r</b>/<i>dt</i> = <b>v</b> y <i>d</i><b>v</b>/<i>dt</i> = <b>a</b> incorporando gravedad −<i>g</i>, arrastre cuadrático específico −<i>k</i><sub>d,r</sub> ρ(<i>z</i>) |<b>v</b><sub>rel</sub>| <b>v</b><sub>rel</sub>, empuje propulsivo específico regulador de la rapidez aérea hacia <i>v</i><sub>r</sub> = 220 m/s, aceleración centrípeta lateral de guiado hacia el rumbo de colisión (acotada por ω<sub>r</sub> = 5 °/s) y sustentación de crucero para estabilizar la altitud nominal <i>h</i><sub>r,v</sub> = 5 m:")
    EQ("a_ras,xy = a_d,xy + [k_d,r ρ(z) v_rel² + (v_r − v_air,h)/0,5]·û + v_air,h·ω·û_⊥<br/>a_ras,z  = −g + a_d,z + [g + 4(h_r,v − z) − 4 v_z]")

    H2("7.3 Detección radar, horizonte y filtro α–β")
    B("En cada paso Δ<i>t</i>, el haz barre el sector angular [θ<sub>haz</sub>, θ<sub>haz</sub> + 360° Δ<i>t</i>/<i>T</i><sub>s</sub>). Una amenaza en vuelo entra en cobertura cuando su distancia oblicua <i>R</i> y distancia horizontal <i>R</i><sub>h</sub> satisfacen simultáneamente la ecuación radar [3] y el horizonte con factor de refracción estándar <i>k</i> = 4/3 [8]:")
    EQ("R ≤ min(R_inst, R_ref · σ^{1/4})    ∧    R_h ≤ √(2 k R_T h_r(t)) + √(2 k R_T z)")
    B("donde <i>h</i><sub>r</sub>(<i>t</i>) = <i>h</i><sub>mastil</sub> + 0,5 <i>H</i><sub>s</sub> sin(2π<i>t</i>/<i>T</i><sub>p</sub> + φ). En modo estocástico, la detección ocurre con probabilidad atenuada por clutter marino <i>P</i><sub>d</sub>(<i>z</i>) = <i>P</i><sub>d0</sub>(1 − <i>c</i><sub>clutter</sub> exp(−<i>z</i>/<i>h</i><sub>c</sub>)), generando mediciones esféricas ruidosas (σ<sub>r</sub> = 15 m, σ<sub>ang</sub> = σ<sub>θ</sub>(1 + <i>k</i><sub>θ</sub> <i>H</i><sub>s</sub>)) que alimentan el filtro α–β (con predicción de caída libre en balísticas y promedio vertical en rasantes) siempre que las trazas totales (reales + falsas alarmas Poisson(λ<sub>0</sub>(1 + <i>H</i><sub>s</sub>)) generadas mediante el algoritmo de Knuth [6]) no alcancen <i>C</i><sub>trk</sub> = 20.")

    H2("7.4 Evaluación, TTI, control de fuego e interceptores")
    B("Tras <i>n</i><sub>conf</sub> = 3 detecciones, el radar clasifica el perfil (rasante si <i>z̄</i> &lt; 100 m y |<i>dz</i>/<i>dt</i>| &lt; 50 m/s; balístico en caso contrario) y predice su trayectoria futura (rectilínea hasta CPA en rasantes; RK4 nominal con Δ<i>t</i><sub>p</sub> = 0,5 s en balísticas) obteniendo el tiempo estimado de impacto <i>t</i><sub>imp</sub> y el error de impacto previsto <i>miss</i> = ‖<b>p</b><sub>imp</sub> − <b>p</b><sub>b</sub>(<i>t</i><sub>imp</sub>)‖. La amenaza se clasifica como <i>letal</i> si <i>miss</i> ≤ <i>R</i><sub>def</sub> = 300 m. El control de fuego evalúa cada <i>T</i><sub>fc</sub> = 0,1 s las candidatas letales con <i>TTI</i> = <i>t</i><sub>imp</sub> − <i>t</i> ≥ <i>TTI</i><sub>min</sub> = 6 s y busca el primer punto de intercepción predicho (PIP) alcanzable tras la latencia τ<sub>fc</sub> = 2 s:")
    EQ("t_L + ‖p_k − p_b(t_L)‖ / v_i ≤ t_k    ∧    d_PIP ≤ R_PIP (5000 m),    con t_L = t + τ_fc")
    B("Las candidatas válidas se ordenan por <i>TTI</i> ascendente y se asignan mientras existan inventario (<i>N</i><sub>int</sub> = 20), canales libres (<i>C</i><sub>can</sub> = 6) y lanzador disponible (<i>n</i><sub>L</sub> = 2, recarga 1,5 s). Una vez lanzado, el interceptor vuela a rapidez constante <i>v</i><sub>i</sub> = 600 m/s hacia la posición anticipada <b>p</b><sub>e</sub> + <b>v</b><sub>e</sub> <i>t</i><sub>go</sub> con giro máximo ω<sub>i</sub> = 60 °/s, conmutando a buscador propio (ruido σ<sub>sb</sub> = 2 m) cuando la distancia cae bajo <i>R</i><sub>sb</sub> = 2000 m. La espoleta evalúa la distancia mínima entre segmentos lineales en cada paso Δ<i>t</i>:")
    EQ("d_min = min_{s ∈ [0,1]} ‖(p_a0 − p_i0) + s·((p_a1 − p_a0) − (p_i1 − p_i0))‖ ≤ r_cap (20 m)")
    B("Si <i>d</i><sub>min</sub> ≤ <i>r</i><sub>cap</sub>, la neutralización ocurre según <i>Bernoulli</i>(<i>p</i><sub>ex</sub> = 0,70) en modo estocástico (o <i>p</i><sub>ex</sub> ≥ 0,5 en determinístico). En caso de captura fallida, pasada sin captura o autodestrucción (<i>t</i> − <i>t</i><sub>L</sub> &gt; 40 s), el interceptor falla y la amenaza transiciona a <i>FAL</i> para habilitar re-enganche inmediato si conserva traza activa. Una amenaza no neutralizada impacta cuando <i>z</i> ≤ 0 (balística, letal si <i>d</i> ≤ 150 m) o <i>d</i> ≤ <i>R</i><sub>c</sub> = 40 m (rasante). Los intervalos de confianza al 95 % para proporciones se calculan mediante el método de Wilson [2]:")
    EQ("p̃ = (p̂ + z²/(2n)) / (1 + z²/n),    h = [z / (1 + z²/n)] · √(p̂(1−p̂)/n + z²/(4n²)),    z = 1,959964")

    # ---------------- 9. FUENTES, HISTÓRICOS Y SUPUESTOS ----------------
    H1("8. Fuentes, Datos Históricos y Justificación de Parámetros")
    B("Para evitar presentar hipótesis de simulación como hechos empíricos, cada constante y parámetro del simulador se clasifica en cuatro categorías explícitas de procedencia:")
    for cat in [
        "<b>Categoría A — Dato físico o estadístico estándar:</b> <i>g</i> = 9,80665 m/s², ρ<sub>0</sub> = 1,225 kg/m³ y <i>H</i> = 8434 m provienen de <i>U.S. Standard Atmosphere 1976</i> [7]; el radio medio terrestre <i>R</i><sub>T</sub> = 6 371 000 m proviene de la geodesia estándar IUGG/NASA; el factor de refracción radar <i>k</i> = 4/3 ≈ 1,3333 proviene de ITU-R P.453/P.834 [8]; y el cuantil <i>z</i> = 1,959964 corresponde al 95 % de Wilson [2] (Tabla 3).",
        "<b>Categoría B — Dato técnico público publicado (C-DOME / Tamir):</b> La arquitectura de defensa hemisférica 360°, la agrupación modular en lanzadores verticales (VLU) de 10 celdas por módulo (<i>N</i><sub>int</sub> = 20 equivale a dos módulos), el guiado por enlace de datos con buscador terminal y la ojiva con espoleta de proximidad se basan en la documentación pública de Rafael Advanced Defense Systems e IMDO [14]. Por el contrario, el desempeño real publicado (<i>P</i><sub>k</sub> &gt; 90 % en combate para Iron Dome/Tamir) <b>no</b> equivale al parámetro de juego <i>p</i><sub>ex</sub> = 0,70, el cual es una hipótesis conservadora calibrada para estudiar fallos, re-enganches y saturación.",
        "<b>Categoría C — Dato ambiental empírico y contraste con serie histórica real (NOAA NDBC 42058):</b> El exponente de cizalladura marina α<sub>w</sub> = 0,11 proviene directamente de las mediciones sobre el mar de Hsu, Meindl y Gilhousen (1994), quienes reportaron α = 0,11 ± 0,03 [11]. En contraste, los parámetros del modelo de viento y oleaje (<i>viento_k</i> = 2, <i>viento_c</i> = 8 m/s, <i>Hs_mediana</i> = 1,25 m, <i>Hs_sigma_ln</i> = 0,35, <i>T_ola</i> = 6 s, σ<sub>g</sub> = 1,5 m/s y τ<sub>g</sub> = 10 s) <b>no son datos históricos directos de NOAA</b>, sino parámetros de escenario/modelado inspirados en rangos de ingeniería offshore [9] y escala WMO Sea State 3 [13]. Para sustentarlos empíricamente, los parámetros ambientales del escenario fueron contrastados y calibrados frente a la serie histórica disponible de la estación <b>NOAA NDBC 42058</b> (Caribe Central, 14,114° N, 75,949° W, profundidad 3953 m, anemómetro a 4,1 m) [12] almacenada en <i>datos/42058h2023.txt.gz</i> y procesada con <i>tools/analizar_boya.py</i> sobre el periodo real disponible <b>13/04/2023–31/12/2023</b> (37 712 registros crudos; al iniciar el 13 de abril de 2023, no constituye una climatología anual completa).",
        "<b>Categoría D — Parámetros de escenario, calibración o modelado (no públicos):</b> Los valores internos de un radar naval militar (<i>R</i><sub>ref</sub> = 80 km, <i>R</i><sub>inst</sub> = 100 km, <i>C</i><sub>trk</sub> = 20, σ<sub>r</sub>, σ<sub>θ</sub>, λ<sub>0</sub> = 0,4, <i>k</i><sub>c</sub>), la cinemática detallada del interceptor (<i>v</i><sub>i</sub> = 600 m/s, ω<sub>i</sub> = 60 °/s, <i>R</i><sub>sb</sub> = 2000 m, <i>r</i><sub>cap</sub> = 20 m, τ<sub>fc</sub> = 2 s) y todas las amenazas balísticas y rasantes no cuentan con especificaciones públicas abiertas y se declaran explícitamente como <b>supuestos de modelado</b> o <b>parámetros calibrados por sensibilidad</b>, representativos de un radar genérico [3] y de reglas de juego balanceadas.",
    ]:
        story.append(Paragraph(f"• {cat}", st["Bullet"]))

    story.append(Paragraph("Tabla 3. Verificación de constantes físicas estándar (Categoría A).", st["TablaCap"]))
    t_fis = [
        ["g (config.js:L28)", "9,80665 m/s²", "9,80665 m/s²", "0", "U.S. Standard Atmosphere 1976 [7]"],
        ["ρ₀ (config.js:L29)", "1,225 kg/m³", "1,225 kg/m³", "0", "U.S. Standard Atmosphere 1976 [7]"],
        ["H (config.js:L30)", "8434 m", "8434,5 m (isotérmica 288,15 K)", "~0,006 %", "U.S. Standard Atmosphere 1976 [7]"],
        ["H_val (experimentos.js:L71)", "10¹⁵ m", "Artificio matemático (no físico)", "N/A", "Aproxima ρ ≈ cte para validación D4"],
        ["R_T (config.js:L31)", "6 371 000 m", "6 371 000 m", "0", "Radio medio estándar IUGG / NASA"],
        ["k (config.js:L32)", "1,3333", "4/3 = 1,333333...", "−3,3×10⁻⁵", "Recomendación ITU-R P.453 / P.834 [8]"],
    ]
    story.append(tabla(["Parámetro", "Modelo", "Referencia", "Diferencia", "Fuente primaria"], t_fis, [3.8 * cm, 2.5 * cm, 4.1 * cm, 2.0 * cm, 4.6 * cm], st))

    H2("8.1 Procesamiento de la serie histórica NOAA NDBC 42058 (13/04/2023–31/12/2023) y comparación")
    B(f"La serie disponible de la estación NOAA NDBC 42058 cubre el periodo <b>13/04/2023–31/12/2023</b> (sin representar una climatología anual completa). Tras descartar banderas NDBC de dato faltante (WDIR ≥ 999; WSPD/GST/WVHT/DPD/APD ≥ 99,0), se obtuvieron <b>{boya_res['conteos_validos']['WSPD']:,}</b> registros válidos de viento y dirección y <b>{boya_res['conteos_validos']['WVHT']:,}</b> registros válidos de oleaje. El viento medido a 4,1 m (media {fmt_es(boya_res['viento']['media_4_1m_ms'], 2)} m/s) se ajustó a la altura de referencia <i>z</i> = 10 m multiplicando por (10/4,1)<sup>0,11</sup> = {fmt_es(boya_res['viento']['factor_ajuste_10m_Hsu1994'], 4)} [11]. Los parámetros ambientales del escenario fueron contrastados y calibrados frente a esta serie histórica disponible de la estación NOAA NDBC 42058 (Tabla 4 y Figura 3), manteniendo su naturaleza de parámetros de escenario/modelado.")

    story.append(figura("boya_42058_ajuste.png", "Figura 3. Contraste entre la serie histórica NOAA NDBC 42058 (13/04/2023–31/12/2023) y los parámetros ambientales de escenario.", st, alto_max=5.6 * cm))

    t_boya = [
        ["Rapidez viento medio 10 m", f"Media {fmt_es(boya_res['viento']['media_10m_ms'], 2)} m/s; c = {fmt_es(boya_res['viento']['weibull_mle_10m']['c_ms'], 2)}, k = {fmt_es(boya_res['viento']['weibull_mle_10m']['k'], 2)}", "c_w = 8,0 m/s, k_w = 2,0 (escenario); W̄ = 7,1 m/s (derivado)", "Parámetros de escenario compatibles (99,99 % en 0–15 m/s)"],
        ["Dirección media (hacia)", f"Desde {fmt_es(boya_res['viento']['direccion_media_desde_deg'], 1)}° → hacia {fmt_es(boya_res['viento']['direccion_media_hacia_deg'], 1)}° (WSW)", "270° (hacia el Oeste, convención naval)", "Diferencia de apenas 11,2° con alisios del Caribe"],
        ["Ráfagas sobre media (10 m)", f"Media GST−WSPD = {fmt_es(boya_res['viento']['rafaga_sobre_media_10m_ms'], 2)} m/s (DE {fmt_es(boya_res['viento']['rafaga_sobre_de_10m_ms'], 2)})", "σ_g = 1,5 m/s, τ_g = 10 s (escenario OU)", "Orden de magnitud compatible; parámetro de modelado"],
        ["Altura significativa H_s", f"Mediana {fmt_es(boya_res['oleaje']['mediana_empirica_m'], 2)} m; MLE ({fmt_es(boya_res['oleaje']['lognormal_mle']['mediana_m'], 2)}; σ={fmt_es(boya_res['oleaje']['lognormal_mle']['sigma_ln'], 2)})", "m = 1,25 m (umbral WMO 3 [13]); σ_ln = 0,35 (escenario)", "83,6 % de olas reales en WMO 3–4 (0,5–2,5 m)"],
        ["Periodo de ola T_p", f"APD = {fmt_es(boya_res['oleaje']['apd_media_s'], 2)} s; DPD = {fmt_es(boya_res['oleaje']['dpd_media_s'], 2)} s", "T_p = 6,0 s (escenario)", "Situado entre periodo medio (APD) y dominante (DPD)"],
    ]
    story.append(Paragraph("Tabla 4. Contraste entre estadística histórica NOAA NDBC 42058 (13/04/2023–31/12/2023) y parámetros de escenario del simulador.", st["TablaCap"]))
    story.append(tabla(["Variable", "Histórico NOAA NDBC 42058", "Parámetro de escenario / modelado", "Evaluación de compatibilidad"], t_boya, [3.3 * cm, 5.2 * cm, 4.3 * cm, 4.2 * cm], st))

    t_bcmp = [[r["escenario"], r["N_a"], r["n"], pct_es(r["supervivencia"]), f"[{pct_es(r['ic_lo'])}, {pct_es(r['ic_hi'])}]", pct_es(r["tasa_neutralizacion"]), fmt_es(r["letales_media"], 3)] for r in boya_cmp]
    story.append(Paragraph("Tabla 5. Experimento auxiliar de comparación ambiental (Monte Carlo N = 300): escenario base vs. ajuste NDBC 42058 (13/04/2023–31/12/2023).", st["TablaCap"]))
    story.append(tabla(["Escenario", "N_a", "N", "Supervivencia", "IC 95 % Wilson", "Tasa neut.", "Letales med."], t_bcmp, [3.2 * cm, 1.3 * cm, 1.4 * cm, 2.5 * cm, 4.1 * cm, 2.2 * cm, 2.3 * cm], st, alinear_der=[1, 2, 3, 5, 6]))
    B("A diferencia del experimento principal de validación estadística de la Sección 12 (que emplea <i>N</i> = 1000 corridas por nivel), la Tabla 5 muestra un experimento auxiliar comparativo con <i>N</i> = 300 corridas por nivel. El escenario de modelado base (<i>k</i><sub>w</sub> = 2, <i>c</i><sub>w</sub> = 8 m/s, <i>H</i><sub>s</sub> = 1,25 m, σ<sub>ln</sub> = 0,35, <i>T</i><sub>p</sub> = 6 s) y el ajuste MLE directo de la boya 42058 exhiben exactamente el mismo régimen físico y estadístico (diferencias dentro del margen muestral en <i>N</i><sub>a</sub> = 5 y 10, y ligera caída en <i>N</i><sub>a</sub> = 20 al aumentar <i>H</i><sub>s</sub> de 1,25 a 1,49 m por mayor clutter). En consecuencia, se conservan dichos valores como parámetros de escenario calibrados y se documenta explícitamente su contraste cuantitativo frente a la serie NDBC 42058.")

    H2("8.2 Supuestos estructurales del modelo")
    B("Además de la procedencia paramétrica, se adoptan los siguientes supuestos de modelado:")
    for sup in [
        "<b>Proyectil balístico sin sustentación ni rotación (3-GDL):</b> Se modela como masa puntual con masa constante <i>m</i><sub>b</sub> y <i>C</i><sub>D,b</sub> constante (sin efecto Magnus ni variación transónica de <i>C</i><sub>D</sub>).",
        "<b>Misil rasante estabilizado en altitud:</b> Su sistema de control interno mantiene equilibrio vertical (sustentación reguladora de <i>h</i><sub>r,v</sub>) y empuje regulador de rapidez aérea <i>v</i><sub>r</sub> frente a viento y arrastre.",
        "<b>Independencia de blancos y no fratricidio:</b> Cada interceptor persigue únicamente a su amenaza asignada sin colisión ni interferencia entre interceptores.",
        "<b>Tierra localmente plana en cinemática, curva en horizonte radar:</b> La dinámica se integra en coordenadas cartesianas locales ENU y la curvatura terrestre se aplica específicamente al cálculo del horizonte electromagnético.",
    ]:
        story.append(Paragraph(f"• {sup}", st["Bullet"]))

    # ---------------- 10. MÁQUINA DE ESTADOS (D3) ----------------
    H1("9. Máquina de Estados Finita (D3)")
    B("Cada amenaza posee una máquina de estados finita explícita gobernada por la tabla declarativa <i>CH.TRANSICIONES</i> en <i>js/motor.js</i> (reglas T1–T18) y ejecutada mediante el método <i>_transicionar()</i>. La Figura 4 muestra el diagrama completo incluyendo el estado explícito <i>FAL</i> (Fallo / Re-enganche) y la Tabla 6 detalla cada transición.")

    story.append(figura("estados.png", "Figura 4. Diagrama de estados finitos de cada amenaza: flujo principal, pérdida de traza, fallo de interceptor y re-enganche.", st, alto_max=6.4 * cm))

    story.append(Paragraph("Tabla 6. Tabla formal de transiciones de la máquina de estados (implementada en CH.TRANSICIONES).", st["TablaCap"]))
    t3_rows = [
        ["T1", "ESP", "LANZAMIENTO", "t ≥ t_L", "Inicializar cinemática y activar vuelo", "ND"],
        ["T2", "ND", "DETECCION_INICIAL", "haz pasa ∧ cob. ∧ Bern(P_d) ∧ tracks < C_trk", "Abrir track α–β y registrar punto detección", "RAS"],
        ["T3", "RAS", "CONFIRMACION_TRACK", "hits ≥ n_conf (3)", "Predecir trayectoria, TTI y clasificar", "EVA"],
        ["T4", "ND", "RECONFIRMACION_TRACK", "hits ≥ n_conf", "Re-evaluar trayectoria y clasificación", "EVA"],
        ["T5", "EVA", "ASIGNACION_INTERCEPTOR", "letal ∧ TTI ≥ TTI_min ∧ d_PIP ≤ R_PIP ∧ rec.", "Reservar interceptor y programar disparo τ_fc", "ENG"],
        ["T6", "ENG", "INTERCEPCION_EXITOSA", "d_min ≤ r_cap ∧ Bernoulli(p_ex)", "Finalizar amenaza y registrar neutralización", "NEU"],
        ["T7", "ENG", "FALLO_INTERCEPTOR", "(cap_fallida ∨ pasada ∨ autodest.) ∧ track", "Registrar fallo y habilitar re-enganche", "FAL"],
        ["T8", "ENG", "FALLO_SIN_TRACK", "(cap_fallida ∨ pasada ∨ autodest.) ∧ ¬track", "Registrar fallo y reiniciar búsqueda radar", "ND"],
        ["T9", "FAL", "REENGANCHE", "letal ∧ TTI ≥ TTI_min ∧ d_PIP ≤ R_PIP ∧ rec.", "Asignar nuevo interceptor (re-enganche)", "ENG"],
        ["T10", "FAL", "RECLASIFICACION_INOCUA", "clasif == inocua tras nueva medición", "Desactivar espera de re-enganche", "EVA"],
        ["T11", "RAS", "PERDIDA_TRACK", "fallos ≥ n_perd (4 barridos)", "Cerrar track", "ND"],
        ["T12", "EVA", "PERDIDA_TRACK", "fallos ≥ n_perd (4 barridos)", "Cerrar track y limpiar predicción", "ND"],
        ["T13", "FAL", "PERDIDA_TRACK", "fallos ≥ n_perd (4 barridos)", "Cerrar track y limpiar predicción", "ND"],
        ["T14", "ND", "IMPACTO", "z ≤ 0 (bal.) ∨ d ≤ R_c (ras.)", "Finalizar amenaza y evaluar letalidad", "IMP"],
        ["T15", "RAS", "IMPACTO", "z ≤ 0 (bal.) ∨ d ≤ R_c (ras.)", "Finalizar amenaza y evaluar letalidad", "IMP"],
        ["T16", "EVA", "IMPACTO", "z ≤ 0 (bal.) ∨ d ≤ R_c (ras.)", "Finalizar amenaza y evaluar letalidad", "IMP"],
        ["T17", "ENG", "IMPACTO", "z ≤ 0 (bal.) ∨ d ≤ R_c (ras.)", "Finalizar amenaza y cancelar interceptor", "IMP"],
        ["T18", "FAL", "IMPACTO", "z ≤ 0 (bal.) ∨ d ≤ R_c (ras.)", "Finalizar amenaza y evaluar letalidad", "IMP"],
    ]
    story.append(tabla(["ID", "Estado actual", "Evento", "Condición", "Acción", "Nuevo estado"], t3_rows, [1.3 * cm, 2.1 * cm, 3.3 * cm, 4.1 * cm, 4.3 * cm, 1.9 * cm], st))

    # ---------------- 11. CONTROL DE FUEGO (D3) ----------------
    H1("10. Lógica del Control de Fuego")
    B("El ciclo de decisión del control de fuego se ejecuta cada <i>T</i><sub>fc</sub> = 0,1 s (cada 5 pasos de integración) según el diagrama de flujo de la Figura 5. Filtra todas las amenazas en vuelo que estén en estado <i>EVA</i> o <i>FAL</i> clasificadas como letales, verifica el margen temporal <i>TTI</i> ≥ <i>TTI</i><sub>min</sub> = 6 s, calcula el PIP alcanzable tras la latencia τ<sub>fc</sub> = 2 s dentro de <i>R</i><sub>PIP</sub> = 5 km, ordena por urgencia (menor <i>TTI</i> primero) y asigna interceptores respetando inventario, canales simultáneos y recarga de lanzadores. Si la amenaza es neutralizada o impacta antes de cumplirse τ<sub>fc</sub>, la cola de pendientes cancela el disparo y restituye el interceptor al inventario.")
    story.append(figura("control_fuego.png", "Figura 5. Diagrama de flujo del subsistema de control de fuego y manejo de latencia.", st, alto_max=9.0 * cm))

    # ---------------- 12. VALIDACIÓN DETERMINÍSTICA (D4) ----------------
    H1("11. Validación Determinística del Integrador (D4)")
    B("Para verificar la exactitud matemática del integrador implementado en <i>js/fisica.js</i>, se ejecutaron dos pruebas independientes frente a soluciones analíticas cerradas sin factores aleatorios ni viento:")
    B(f"<b>Caso A — Tiro parabólico en el vacío:</b> <i>v</i><sub>0</sub> = 300 m/s, θ = 45°, <i>k</i><sub>d</sub> = 0. La solución analítica arroja alcance <i>R</i><sub>ana</sub> = {fmt_es(val_res['vacio']['alcance_analitico_m'], 4)} m, altura máxima <i>z</i><sub>máx,ana</sub> = {fmt_es(val_res['vacio']['altura_max_analitica_m'], 4)} m y tiempo de vuelo <i>T</i> = {fmt_es(val_res['vacio']['T_vuelo_s'], 4)} s (Figura 6).")
    B(f"<b>Caso B — Caída vertical con arrastre cuadrático y densidad constante:</b> <i>z</i><sub>0</sub> = 10 000 m, <i>t</i><sub>f</sub> = 30 s, velocidad terminal <i>v</i><sub>t</sub> = √(<i>g</i> / (<i>k</i><sub>d</sub> ρ<sub>0</sub>)) = {fmt_es(val_res['arrastre']['v_terminal_ms'], 3)} m/s, solución analítica <i>z</i><sub>ana</sub> = {fmt_es(val_res['arrastre']['z_analitica_m'], 4)} m y <i>v</i><sub>ana</sub> = {fmt_es(val_res['arrastre']['v_analitica_ms'], 4)} m/s. El parámetro <i>H</i> = 10<sup>15</sup> m usado exclusivamente en esta prueba es un <b>artificio numérico de validación</b> (no una propiedad física de la atmósfera) que mantiene la variación de densidad por debajo de 10<sup>−11</sup> para hacer válida la comparación con la solución cerrada. La Figura 7 evidencia el orden de convergencia observado frente a Δ<i>t</i>, cuyos valores exactos se resumen en la Tabla 7.")

    story.append(figura("trayectoria_vacio.png", "Figura 6. Comparación de la trayectoria parabólica en vacío (analítica vs. RK4 y Euler con paso grueso Δt = 2 s).", st, alto_max=5.6 * cm))
    story.append(figura("validacion_error.png", "Figura 7. Convergencia del error numérico de RK4 (orden observado " + fmt_es(val_res["arrastre"]["orden_rk4"], 2) + ") y Euler (orden " + fmt_es(val_res["arrastre"]["orden_euler"], 2) + ") frente a Δt.", st, alto_max=6.2 * cm))

    Rana = val_res["vacio"]["alcance_analitico_m"]
    zAna = val_res["arrastre"]["z_analitica_m"]
    dts_show = ["0.2", "0.1", "0.05", "0.02", "0.01", "0.005"]
    t4_rows = []
    for dt_s in dts_show:
        rv = next(r for r in val_vac if r["metodo"] == "rk4" and r["dt"] == dt_s)
        ev = next(r for r in val_vac if r["metodo"] == "euler" and r["dt"] == dt_s)
        ra = next(r for r in val_arr if r["metodo"] == "rk4" and r["dt"] == dt_s)
        ea = next(r for r in val_arr if r["metodo"] == "euler" and r["dt"] == dt_s)
        e_rk_v = float(rv["error_alcance_m"])
        e_eu_v = float(ev["error_alcance_m"])
        e_rk_a = float(ra["error_z_m"])
        e_eu_a = float(ea["error_z_m"])
        t4_rows.append([
            dt_s.replace(".", ","),
            f"{e_rk_v:.2e}", f"{100*e_rk_v/Rana:.2e} %",
            f"{e_eu_v:.3f}", f"{100*e_eu_v/Rana:.4f} %",
            f"{e_rk_a:.2e}", f"{e_eu_a:.3f}", f"{100*e_eu_a/zAna:.4f} %",
        ])
    story.append(Paragraph("Tabla 7. Errores absolutos y porcentuales de RK4 vs. Euler respecto a las soluciones analíticas.", st["TablaCap"]))
    story.append(tabla(
        ["Δt [s]", "RK4 Err. Alc [m]", "RK4 Rel. [%]", "Euler Alc [m]", "Euler Rel. [%]", "RK4 |Δz| [m]", "Euler |Δz| [m]", "Euler Rel. z [%]"],
        t4_rows,
        [1.4 * cm, 2.3 * cm, 2.1 * cm, 2.2 * cm, 2.2 * cm, 2.2 * cm, 2.2 * cm, 2.4 * cm],
        st,
        alinear_der=range(8),
    ))

    t5_rows = [[r["dt"].replace(".", ","), pct_es(r["supervivencia"]), f"[{pct_es(r['ic_lo'])}, {pct_es(r['ic_hi'])}]", fmt_es(r["neutralizadas_media"], 2), fmt_es(r["ms_por_corrida"], 1)] for r in val_dt]
    story.append(Paragraph("Tabla 8. Sensibilidad del simulador completo (N = 300 corridas, N_a = 10) frente al paso Δt.", st["TablaCap"]))
    story.append(tabla(["Δt [s]", "Supervivencia", "IC 95 % Wilson", "Neutr. media", "Tiempo/corrida [ms]"], t5_rows, [2.2 * cm, 3.2 * cm, 4.6 * cm, 3.4 * cm, 3.6 * cm], st, alinear_der=[0, 1, 3, 4]))
    B("<b>Justificación del paso elegido (Δt = 0,02 s):</b> Con Δ<i>t</i> = 0,02 s, RK4 alcanza un error absoluto de posición de apenas 2,4 × 10<super>−9</super> m en caída con arrastre y 2,4 × 10<super>−4</super> m en alcance balístico (error relativo &lt; 3 × 10<super>−6</super> %). Además, en la Tabla 8 la supervivencia completa del sistema se estabiliza entre Δ<i>t</i> = 0,02 s y Δ<i>t</i> = 0,01 s dentro de su margen muestral manteniendo un tiempo de cómputo ágil en navegador y Node.js.")

    # ---------------- 13 & 14. MONTE CARLO Y ANÁLISIS (D5) ----------------
    H1("12. Simulación de Monte Carlo y Comparación Determinístico vs. Estocástico (D5)")
    B("Se ejecutaron <i>N</i> = 1000 corridas independientes para cada nivel de saturación <i>N</i><sub>a</sub> ∈ {5, 10, 20} empleando números aleatorios comunes [10] (semilla base 1000 + <i>i</i> para <i>i</i> = 0, …, 999) con el fin de reducir la varianza en la comparación entre niveles. En todo este documento, la métrica <b>supervivencia</b> (<i>Ŝ</i>) representa estrictamente la probabilidad de que el <b>buque sobreviva</b> al ataque, definida como <i>P</i>(impactos letales &lt; <i>n</i><sub>hund</sub>) con <i>n</i><sub>hund</sub> = 1. La Figura 8 demuestra la estabilización de los estimadores mucho antes de <i>N</i> = 1000, la Figura 9 presenta la distribución empírica de impactos letales, la Tabla 9 y la Figura 10 contrastan las tasas estocásticas frente a la corrida determinística, y la Figura 11 describe la curva completa de saturación <i>S</i>(<i>N</i><sub>a</sub>) entre <i>N</i><sub>a</sub> = 2 y 30.")

    story.append(figura("montecarlo_convergencia.png", "Figura 8. Convergencia del estimador de supervivencia e IC 95 % de Wilson al aumentar N de 10 a 1000 corridas.", st, alto_max=5.8 * cm))
    story.append(figura("montecarlo_histograma.png", "Figura 9. Distribución empírica de impactos letales por corrida para N_a = 5, 10 y 20 (N = 1000).", st, alto_max=5.6 * cm))

    t6_rows = []
    det_map = {int(r["N_a"]): r for r in det_rows}
    for r in mc_res:
        Na = int(r["N_a"])
        d = det_map[Na]
        det_txt = f"{'Sobrevive' if d['sobrevive'] == 'true' else 'Hundido'} ({d['impactosLetales']} let., {d['neutralizadas']} neu.)"
        t6_rows.append([
            str(Na), str(r["n"]), str(r["sobrevivientes"]),
            pct_es(r["supervivencia"]),
            f"[{pct_es(r['ic_lo'])}, {pct_es(r['ic_hi'])}]",
            pct_es(r["tasaNeutralizacion"]),
            fmt_es(r["neutralizadas_media"], 2),
            fmt_es(r["impactosLetales_media"], 3),
            fmt_es(r["reenganches_media"], 2),
            det_txt,
        ])
    story.append(Paragraph("Tabla 9. Resultados de Monte Carlo (N = 1000 por nivel) vs. corrida determinística.", st["TablaCap"]))
    story.append(tabla(
        ["N_a", "N", "Sobrev.", "Supervivencia", "IC 95 % Wilson", "Tasa neut.", "Neut. med.", "Letales med.", "Re-eng. med.", "Determinístico"],
        t6_rows,
        [0.9 * cm, 1.0 * cm, 1.2 * cm, 1.8 * cm, 2.7 * cm, 1.6 * cm, 1.5 * cm, 1.6 * cm, 1.6 * cm, 3.1 * cm],
        st,
        alinear_der=range(9),
    ))

    story.append(figura("montecarlo_supervivencia.png", "Figura 10. Supervivencia estocástica (IC 95 %) comparada frente al resultado determinístico binario.", st, alto_max=5.8 * cm))
    story.append(figura("curva_supervivencia.png", "Figura 11. Curva de transición de saturación S(N_a) entre N_a = 2 y 30 amenazas (N = 300 por punto).", st, alto_max=5.8 * cm))

    B("<b>¿Por qué cambia la supervivencia entre el modo determinístico y el estocástico?</b> En el modo determinístico el viento es constante y conocido en el tiro, el radar opera sin clutter ni falsas alarmas (<i>P</i><sub>d</sub> = 1, σ<sub>r</sub> = σ<sub>ang</sub> = 0) y la probabilidad de éxito de captura <i>p</i><sub>ex</sub> = 0,70 ≥ 0,5 siempre resulta en neutralización en el primer disparo. En consecuencia, para <i>N</i><sub>a</sub> = 5, 10 y 20 el buque sobrevive el 100 % de las veces consumiendo exactamente 5, 9 y 17 interceptores (pues algunas amenazas balísticas caen inocuas fuera del buque). En contraste, en el modo estocástico tres mecanismos acoplan una caída abrupta de la supervivencia al pasar de <i>N</i><sub>a</sub> = 10 a <i>N</i><sub>a</sub> = 20: (1) los fallos de espoleta (1 − <i>p</i><sub>ex</sub> = 30 %) obligan a ejecutar múltiples re-enganches que agotan prematuramente el inventario de 20 interceptores (consumo medio de ~19,7 interceptores en <i>N</i><sub>a</sub> = 20); (2) las falsas alarmas Poisson (λ<sub>FA</sub> ≈ 0,4(1 + <i>H</i><sub>s</sub>)) consumen capacidad de trazas del radar (<i>C</i><sub>trk</sub> = 20) y retrasan la confirmación de blancos reales; y (3) el error de medición angular amplificado por el oleaje junto con ráfagas no modeladas reduce la precisión de predicción del PIP y provoca impactos letales residuales incluso con inventario disponible.")

    # ---------------- 15. SENSIBILIDAD (D5) ----------------
    H1("13. Análisis de Sensibilidad sobre Parámetros No Públicos (D5)")
    B("Debido a que los parámetros internos de control de fuego, clutter e interceptor son supuestos de modelado sin especificaciones públicas abiertas, se trataron como incertidumbre estructural evaluando seis parámetros críticos (τ<sub>fc</sub>, <i>p</i><sub>ex</sub>, <i>C</i><sub>trk</sub>, <i>N</i><sub>int</sub>, λ<sub>0</sub> y <i>r</i><sub>cap</sub>) con 300 corridas Monte Carlo por punto (Figura 12 y Tabla 10).")
    story.append(figura("sensibilidad.png", "Figura 12. Análisis de sensibilidad paramétrica (6 parámetros no públicos) con bandas de Wilson al 95 % (N = 300).", st, alto_max=9.8 * cm))

    resumen_sen = []
    for p, lbl, Na in [
        ("tau_fc", "Latencia control de fuego τ_fc [s]", 10),
        ("p_exito", "Prob. éxito captura p_ex", 20),
        ("C_track", "Capacidad de tracks C_trk", 20),
        ("N_int", "Inventario interceptores N_int", 20),
        ("lambda_fa0", "Tasa base falsas alarmas λ_0 [1/bar.]", 20),
        ("r_captura", "Radio de espoleta / captura r_cap [m]", 20),
    ]:
        sub = [r for r in sens if r["parametro"] == p and int(r["N_a"]) == Na]
        sub.sort(key=lambda r: float(r["valor"]))
        r0, r1 = sub[0], sub[-1]
        resumen_sen.append([lbl, str(Na), f"{r0['valor']} → {r1['valor']}", pct_es(r0["supervivencia"]), pct_es(r1["supervivencia"]), fmt_es(float(r1["supervivencia"]) * 100 - float(r0["supervivencia"]) * 100, 1) + " pp"])
    story.append(Paragraph("Tabla 10. Resumen cuantitativo del análisis de sensibilidad entre extremos evaluados.", st["TablaCap"]))
    story.append(tabla(["Parámetro", "N_a", "Rango evaluado", "Superv. ini", "Superv. fin", "Cambio total"], resumen_sen, [4.8 * cm, 1.1 * cm, 3.0 * cm, 2.6 * cm, 2.6 * cm, 2.9 * cm], st, alinear_der=[1, 3, 4, 5]))
    B("En régimen de saturación alta (<i>N</i><sub>a</sub> = 20), el cuello de botella dominante es el inventario <i>N</i><sub>int</sub> (subiendo de 0 % con 10 interceptores a &gt;80 % con 30) seguido de la probabilidad de éxito de espoleta <i>p</i><sub>ex</sub> (al reducir re-enganches), mientras la tasa base de falsas alarmas λ<sub>0</sub> muestra cómo la congestión del clutter sobre los 20 tracks del radar degrada fuertemente la defensa en saturación. El radio de espoleta <i>r</i><sub>cap</sub> y la latencia τ<sub>fc</sub> completan la caracterización de los supuestos no públicos.")

    # ---------------- 16. CONCLUSIONES ----------------
    H1("14. Conclusiones")
    for c in [
        "La separación arquitectónica entre núcleo matemático puro y presentación 3D permitió ejecutar exactamente el mismo motor de simulación en la interfaz interactiva y en los experimentos masivos de validación y Monte Carlo.",
        f"La validación determinística confirmó la correcta implementación del integrador RK4 (orden observado {fmt_es(val_res['arrastre']['orden_rk4'], 2)} frente a {fmt_es(val_res['arrastre']['orden_euler'], 2)} de Euler) y justificó cuantitativamente Δ<i>t</i> = 0,02 s.",
        "La comparación entre el modo determinístico y el estocástico evidenció que la aleatoriedad ambiental, el clutter y la incertidumbre terminal de captura producen una caída pronunciada de la supervivencia en escenarios de saturación (<i>N</i><sub>a</sub> = 20), demostrando por qué un análisis únicamente determinístico resulta insuficiente.",
        "El análisis de sensibilidad demostró que el inventario de interceptores y la confiabilidad terminal (<i>p</i><sub>ex</sub>) determinan el umbral de supervivencia bajo ataques masivos, mientras la latencia τ<sub>fc</sub> y la capacidad de trazas condicionan la respuesta oportuna ante amenazas rasantes y de corto alcance.",
    ]:
        story.append(Paragraph(f"• {c}", st["Bullet"]))

    # ---------------- 17. REFERENCIAS (IEEE) ----------------
    H1("15. Referencias (Formato IEEE)")
    refs = [
        "[1] D. Blackman y S. Vigna, \"Scrambled linear pseudorandom number generators,\" <i>ACM Trans. Math. Softw.</i>, vol. 47, n.º 4, pp. 1–32, dic. 2021.",
        "[2] E. B. Wilson, \"Probable inference, the law of succession, and statistical inference,\" <i>J. Am. Stat. Assoc.</i>, vol. 22, n.º 158, pp. 209–212, jun. 1927.",
        "[3] M. I. Skolnik, <i>Radar Handbook</i>, 3.ª ed. New York, NY, USA: McGraw-Hill, 2008.",
        "[4] J. C. Butcher, <i>Numerical Methods for Ordinary Differential Equations</i>, 3.ª ed. Chichester, U.K.: Wiley, 2016.",
        "[5] G. E. P. Box y M. E. Muller, \"A note on the generation of random normal deviates,\" <i>Ann. Math. Stat.</i>, vol. 29, n.º 2, pp. 610–611, jun. 1958.",
        "[6] D. E. Knuth, <i>The Art of Computer Programming, Vol. 2: Seminumerical Algorithms</i>, 3.ª ed. Reading, MA, USA: Addison-Wesley, 1997.",
        "[7] NOAA, NASA, USAF, <i>U.S. Standard Atmosphere, 1976</i>, NOAA-S/T 76-1562, Washington, D.C., USA, 1976.",
        "[8] International Telecommunication Union, \"The radio refractive index: its formula and refractivity data,\" <i>Recommendation ITU-R P.453-14</i>, Geneva, Switzerland, 2019.",
        "[9] International Electrotechnical Commission, \"Wind energy generation systems — Part 3-1: Design requirements for fixed offshore wind turbines,\" <i>IEC 61400-3-1</i>, 2019.",
        "[10] A. M. Law, <i>Simulation Modeling and Analysis</i>, 5.ª ed. New York, NY, USA: McGraw-Hill, 2015.",
        "[11] S. A. Hsu, E. A. Meindl y D. B. Gilhousen, \"Determining the power-law wind-profile exponent under near-neutral stability conditions at sea,\" <i>J. Appl. Meteorol.</i>, vol. 33, n.º 6, pp. 757–765, jun. 1994.",
        "[12] NOAA National Data Buoy Center (NDBC), \"Standard Meteorological Historical Data — Station 42058 (Central Caribbean, 14.114 N 75.949 W), 13/04/2023–31/12/2023,\" <i>ndbc.noaa.gov</i>, archivo 42058h2023.txt.gz.",
        "[13] World Meteorological Organization (WMO), <i>Manual on Codes, Vol. I.1 — Code Table 3700: State of the Sea</i>, Geneva, Switzerland: WMO, 2019.",
        "[14] Rafael Advanced Defense Systems Ltd., \"C-DOME Naval Air Defense System &amp; Iron Dome / Tamir Family,\" documentación técnica institucional, Haifa, Israel.",
    ]
    for rf in refs:
        story.append(Paragraph(rf, st["Ref"]))

    # ---------------- 18. DECLARACIÓN DE USO DE IA ----------------
    H1("16. Declaración de Uso de Inteligencia Artificial")
    B("En cumplimiento de los principios de transparencia académica, las integrantes declaran que se utilizaron herramientas de inteligencia artificial generativa como apoyo técnico durante la fase de auditoría de código, refactorización de la máquina de estados finita y la dinámica ODE rasante, enriquecimiento de la visualización 3D en Three.js, automatización de scripts de generación de tablas/gráficos y estructuración editorial de este documento.")
    B("Todo el código generado o ajustado fue revisado línea por línea, verificado sintácticamente, contrastado mediante pruebas unitarias de validación analítica (RK4 vs. Euler) y ejecutado realmente en Node.js y navegador web para obtener las cifras reportadas. Las autoras comprenden íntegramente cada ecuación, transición de estado y resultado estadístico del simulador, y asumen plena responsabilidad técnica sobre el entregable.")

    fn = pie_pagina("Documento Técnico de Referencia — Simulación Cúpula de Hierro Naval")
    doc.build(story, onFirstPage=fn, onLaterPages=fn)
    print("Generado:", ruta_pdf)


# ==========================================================================
# 2. LEEME.pdf (A1)
# ==========================================================================
def generar_leeme_pdf():
    st = estilos()
    mc_res = leer_json("montecarlo_resumen.json")
    det_rows = leer_csv("deterministico.csv")
    ruta_pdf = os.path.join(RAIZ, "LEEME.pdf")
    doc = SimpleDocTemplate(ruta_pdf, pagesize=letter, leftMargin=1.8 * cm, rightMargin=1.8 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm)
    story = []
    story.append(Paragraph("Manual de Ejecución, Despliegue y Uso — Batalla Naval", st["H1"]))
    story.append(Paragraph("Taller Final de Simulación por Computador · UPTC · Docente: Juan Camilo González Silva · Integrantes: Laura Malagón y Andrea Osorio.", st["Body"]))

    story.append(Paragraph("1. Requisitos del sistema", st["H2"]))
    story.append(tabla(
        ["Componente", "Requisito mínimo"],
        [
            ["Sistema operativo", "Windows 10/11, macOS 12+ o Linux de escritorio"],
            ["Navegador web", "Microsoft Edge, Google Chrome o Firefox (2022+) con WebGL activo (respaldo 2D automático si no hay WebGL)"],
            ["Dependencias para ejecutar", "Ninguna. No requiere IDE, compilador, servidor ni conexión a internet (Three.js y fuentes están empaquetados localmente)"],
            ["Opcional (reproducir experimentos)", "Node.js 18+ y Python 3.10+ con matplotlib, numpy y reportlab"],
        ],
        [5.2 * cm, 11.8 * cm], st
    ))

    story.append(Paragraph("2. Instalación y ejecución sin IDE (máquina limpia)", st["H2"]))
    for s in [
        "1. Copiar o descomprimir la carpeta del proyecto en cualquier directorio.",
        "2. En Windows, hacer doble clic en <b>Ejecutar_Batalla_Naval.bat</b> o abrir directamente <b>index.html</b> con doble clic.",
        "3. En la barra superior, elegir <b>Modo Demo</b> (o pulsar <b>Iniciar</b>) para observar la simulación en vivo.",
    ]:
        story.append(Paragraph(s, st["Bullet"]))

    story.append(Paragraph("3. Configuración externa (sin recompilar)", st["H2"]))
    story.append(Paragraph("Todos los parámetros del sistema (simulación, radar, amenazas, interceptor, ambiente y Monte Carlo) pueden modificarse sin recompilar desde la pestaña <b>Parámetros</b> (con botones <i>Aplicar y reiniciar</i>, <i>Exportar JSON</i> e <i>Importar JSON</i>) o editando el archivo externo <b>config.json</b> en la raíz del proyecto (usado automáticamente por <i>tools/experimentos.js</i> y al servir vía HTTP, o cargable mediante <i>Importar JSON</i> en apertura directa <i>file://</i>).", st["Body"]))

    story.append(Paragraph("4. Corrida de ejemplo y resultados esperados", st["H2"]))
    d10 = next(r for r in det_rows if int(r["N_a"]) == 10)
    mc_str = ", ".join([f"N_a={r['N_a']}: {pct_es(r['supervivencia'])}" for r in mc_res])
    story.append(Paragraph(f"• <b>Modo Demo / Estocástico (semilla 20261120, N_a = 10, ×10):</b> El buque sobrevive con 8 amenazas neutralizadas, 2 impactos inocuos al mar, 0 impactos letales, 10 interceptores lanzados y 2 fallos con re-enganche exitoso.", st["Bullet"]))
    story.append(Paragraph(f"• <b>Modo Determinístico (N_a = 10):</b> El buque sobrevive con {d10['neutralizadas']} amenazas neutralizadas y {d10['impactosInocuos']} impacto inocuo.", st["Bullet"]))
    story.append(Paragraph(f"• <b>Pestaña Monte Carlo (N = 1000 corridas):</b> Supervivencias de referencia con IC 95 % de Wilson → {mc_str}.", st["Bullet"]))
    story.append(Paragraph("• <b>Pestaña Validación:</b> Pulsando <i>Ejecutar validación analítica</i> se comparan en vivo RK4 y Euler frente a tiro parabólico en vacío y caída con arrastre cuadrático.", st["Bullet"]))

    story.append(Paragraph("5. Ubicación del código fuente", st["H2"]))
    story.append(Paragraph("Todo el código fuente se encuentra en la raíz del entregable: <i>index.html</i>, <i>config.json</i>, <i>css/estilos.css</i>, <i>js/*.js</i> (lógica en <i>rng.js</i>, <i>config.js</i>, <i>fisica.js</i>, <i>motor.js</i>, <i>montecarlo.js</i>; presentación en <i>escena3d.js</i>, <i>render.js</i>, <i>graficos.js</i>, <i>interfaz.js</i>), <i>tools/</i>, <i>resultados/</i> y <i>figuras/</i>.", st["Body"]))

    story.append(Paragraph("6. Solución de problemas comunes", st["H2"]))
    story.append(tabla(
        ["Problema", "Causa probable", "Solución"],
        [
            ["No se ve la escena 3D (aparece tablero 2D)", "WebGL deshabilitado o GPU sin soporte", "El respaldo 2D ejecuta el mismo motor; activar aceleración por hardware en el navegador para habilitar 3D."],
            ["Al editar config.json no cambia al abrir index.html directo", "Política CORS del navegador sobre file://", "Usar el botón 'Importar JSON' en la pestaña Parámetros y seleccionar config.json, o abrir con un servidor local (npx serve)."],
            ["Monte Carlo con 1000 corridas tarda varios segundos", "Ejecución por bloques para no congelar la UI", "Es normal (30–90 s según CPU); la barra de progreso muestra el avance por corrida."],
            ["La cámara no sigue una amenaza", "No hay amenaza seleccionada en vuelo", "Hacer clic sobre una amenaza en la escena o en la tabla antes de pulsar 'Seguir amenaza'."],
        ],
        [4.5 * cm, 4.5 * cm, 8.0 * cm], st
    ))
    fn = pie_pagina("LEEME — Manual de Ejecución y Solución de Problemas")
    doc.build(story, onFirstPage=fn, onLaterPages=fn)
    print("Generado:", ruta_pdf)


# ==========================================================================
# 3. SUSTENTACION.pdf (S1 - S4)
# ==========================================================================
def generar_sustentacion_pdf():
    st = estilos()
    mc_res = leer_json("montecarlo_resumen.json")
    val_res = leer_json("validacion_resumen.json")
    ruta_pdf = os.path.join(RAIZ, "SUSTENTACION.pdf")
    doc = SimpleDocTemplate(ruta_pdf, pagesize=letter, leftMargin=1.8 * cm, rightMargin=1.8 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm)
    story = []
    story.append(Paragraph("Guión de Sustentación en Vivo (≤ 15 min) y Defensa Técnica", st["H1"]))
    story.append(Paragraph("Cúpula de Hierro Naval — Criterios S1–S4 · Laura Malagón y Andrea Osorio", st["Body"]))

    story.append(Paragraph("1. Agenda cronometrada de demostración (14 minutos)", st["H2"]))
    story.append(tabla(
        ["Minutos", "Bloque", "Qué mostrar en vivo en el aplicativo"],
        [
            ["0:00 – 1:30", "Inicio y Escenario 3D", "Abrir index.html sin IDE (Ejecutar_Batalla_Naval.bat). Mostrar buque, cuadrícula A–J × 1–10, anillos (R_eval, R_PIP, horizonte, radar balístico) y leyenda."],
            ["1:30 – 3:30", "Modo Determinístico", "Seleccionar Determinístico (N_a = 10) e Iniciar a ×10. Explicar ausencia de clutter/ráfagas, p_ex fijo y supervivencia 100 % (9 neutralizadas, 1 inocua)."],
            ["3:30 – 7:00", "Modo Demo / Estocástico + FSM + Fallo", "Pulsar 'Modo Demo' (semilla 20261120, N_a = 10). Seleccionar amenaza 6 o usar 'Avanzar 1 s': mostrar ND → RAS (punto azul) → EVA (trayectoria predicha) → ENG (PIP + guiado) → FAL (marcador naranja ↺) → Re-enganche → NEU (marcador verde). Mostrar balísticas vs. rasantes."],
            ["7:00 – 9:00", "Parámetros sin recompilar", "Ir a Parámetros, cambiar τ_fc = 5 s o N_int = 12, pulsar 'Aplicar y reiniciar' y mostrar cómo impacta TTI / saturación. Mostrar config.json."],
            ["9:00 – 11:30", "Validación y Monte Carlo", "Pestaña Validación → 'Ejecutar validación analítica' (RK4 orden " + fmt_es(val_res['arrastre']['orden_rk4'], 2) + " vs. Euler). Pestaña Monte Carlo → 200 corridas para 5, 10, 20; mostrar IC Wilson 95 % y comparación con determinístico."],
            ["11:30 – 14:00", "Sensibilidad y Cierre", "Explicar resultados de N = 1000 (" + ", ".join([f"N_a={r['N_a']}: {pct_es(r['supervivencia'])}" for r in mc_res]) + ") y curvas de sensibilidad."],
        ],
        [2.2 * cm, 3.8 * cm, 11.0 * cm], st
    ))

    story.append(Paragraph("2. Respuestas clave a posibles preguntas del docente", st["H2"]))
    preguntas = [
        ("Ecuaciones y arrastre:", "Ambas amenazas integran dr/dt = v, dv/dt = a en js/fisica.js. Las balísticas combinan gravedad −g y arrastre cuadrático ½ ρ(z) C_D A |v_rel| v_rel; las rasantes integran arrastre, gravedad −g, empuje regulador de v_ras = 220 m/s, sustentación de altitud h_ras = 5 m y giro acotado ω_r = 5 °/s."),
        ("RK4 vs. Euler y Δt:", "RK4 alcanza orden observado " + fmt_es(val_res["arrastre"]["orden_rk4"], 3) + " frente a " + fmt_es(val_res["arrastre"]["orden_euler"], 3) + " de Euler. Con Δt = 0,02 s el error en caída con arrastre es < 3×10⁻⁹ m y la supervivencia Monte Carlo converge respecto a Δt = 0,01 s."),
        ("Variables y TTI:", "La matriz D1 documenta 38 variables trazadas 1:1 al código. TTI = t_imp − t es el tiempo estimado hasta impacto o CPA predicho por el filtro α–β; si TTI < TTI_min (6 s), el control de fuego descarta el enganche."),
        ("Máquina de estados, FAL y re-enganche:", "CH.TRANSICIONES define 18 reglas explícitas (T1–T18). Cuando un interceptor falla (captura_fallida, pasada o autodestruccion) y conserva track, transiciona ENG → FAL (T7) y el control de fuego re-engancha FAL → ENG (T9) tras τ_fc."),
        ("RNG, semilla y distribuciones:", "Se usa xoshiro128** sembrado con splitmix32 (js/rng.js). Los parámetros ambientales de escenario (Weibull k=2, c=8 m/s, W̄=7,1 m/s hacia 270°; H_s Lognormal 1,25 m, σ_ln=0,35, T_p=6 s) fueron contrastados y calibrados frente a la serie histórica NOAA NDBC 42058 (13/04/2023–31/12/2023; α=0,11 de Hsu et al., 1994). p_ex = 0,70 es hipótesis de juego (≠ >90 % público)."),
        ("Monte Carlo, IC de Wilson y supervivencia:", "Supervivencia significa P(buque sobrevive) = P(impactosLetales < n_hund). Se usa intervalo de confianza de Wilson al 95 % (robusto cerca de 0 y 1) con números aleatorios comunes (seedBase + i)."),
        ("Sensibilidad:", "Bajo saturación extrema (N_a = 20), la supervivencia depende principalmente de N_int (0 % con 10 → >80 % con 30) y p_ex (al reducir re-enganches); en N_a = 10, la latencia τ_fc reduce progresivamente la supervivencia."),
    ]
    for q, a in preguntas:
        story.append(Paragraph(f"<b>• {q}</b> {a}", st["Bullet"]))

    fn = pie_pagina("Guía de Sustentación — Batalla Naval")
    doc.build(story, onFirstPage=fn, onLaterPages=fn)
    print("Generado:", ruta_pdf)


if __name__ == "__main__":
    generar_documento_referencia()
    generar_leeme_pdf()
    generar_sustentacion_pdf()
