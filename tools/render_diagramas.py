"""render_diagramas.py — Renderiza diagramas vectoriales (arquitectura, estados, control_fuego)
en figuras/*.png sin depender de Graphviz externo, coherentes con el código actual.
"""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Polygon, Circle

FIG = os.path.join(os.path.dirname(__file__), "..", "figuras")
os.makedirs(FIG, exist_ok=True)

TINTA = "#10304a"
TINTA2 = "#4a6273"
AZUL = "#2a78d6"
NARANJA = "#eb6834"
VERDE = "#1baf7a"
AMARILLO = "#b07d00"
AM_BG = "#fdf0cc"
FAL_C = "#e65100"
FAL_BG = "#fde6d8"
ROJO = "#c8102e"
ROJO_BG = "#f8dde1"
NEU_C = "#1e7f4f"
NEU_BG = "#dcefe5"
GRIS_BG = "#eef3f5"

plt.rcParams.update({"font.family": ["IBM Plex Sans", "DejaVu Sans"], "font.size": 9.5})


def caja(ax, x, y, w, h, texto, fc="#ffffff", ec=TINTA, tc=TINTA, lw=1.4, ls="-", r=0.14, fs=9.5, fw="normal", doble=False):
    p = FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}", fc=fc, ec=ec, lw=lw, ls=ls, zorder=3)
    ax.add_patch(p)
    if doble:
        p2 = FancyBboxPatch((x + 0.06, y + 0.06), w - 0.12, h - 0.12, boxstyle=f"round,pad=0,rounding_size={max(0.05, r-0.04)}", fc="none", ec=ec, lw=1.0, zorder=3)
        ax.add_patch(p2)
    ax.text(x + w / 2, y + h / 2, texto, ha="center", va="center", color=tc, fontsize=fs, fontweight=fw, zorder=4)


def rombo(ax, cx, cy, w, h, texto, fc="#ffffff", ec=TINTA, fs=9):
    pts = [(cx, cy + h / 2), (cx + w / 2, cy), (cx, cy - h / 2), (cx - w / 2, cy)]
    p = Polygon(pts, closed=True, fc=fc, ec=ec, lw=1.4, zorder=3)
    ax.add_patch(p)
    ax.text(cx, cy, texto, ha="center", va="center", color=TINTA, fontsize=fs, zorder=4)


def flecha(ax, p1, p2, label="", ec=TINTA2, tc=TINTA, ls="-", rad=0.0, lx=None, ly=None, fs=8.2, ha="center"):
    a = FancyArrowPatch(p1, p2, connectionstyle=f"arc3,rad={rad}", arrowstyle="-|>,head_length=5.5,head_width=3.2",
                        color=ec, lw=1.25, linestyle=ls, zorder=2, shrinkA=2, shrinkB=2)
    ax.add_patch(a)
    if label:
        mx = lx if lx is not None else (p1[0] + p2[0]) / 2
        my = ly if ly is not None else (p1[1] + p2[1]) / 2
        ax.text(mx, my, label, ha=ha, va="center", color=tc, fontsize=fs,
                bbox=dict(boxstyle="round,pad=0.14", fc="white", ec="none", alpha=0.88), zorder=5)


def render_arquitectura():
    fig, ax = plt.subplots(figsize=(12.2, 5.4), dpi=220)
    ax.set_xlim(0, 14.5); ax.set_ylim(0, 6.4); ax.axis("off")

    # Clusters
    ax.add_patch(FancyBboxPatch((0.2, 2.55), 2.8, 3.65, boxstyle="round,pad=0,rounding_size=0.18", fc="#e6f3ee", ec=VERDE, lw=1.5, zorder=1))
    ax.text(1.6, 5.95, "Ambiente", ha="center", va="center", color=TINTA, fontsize=11, fontweight="bold")

    ax.add_patch(FancyBboxPatch((0.2, 0.2), 4.9, 2.1, boxstyle="round,pad=0,rounding_size=0.18", fc="#fdeee6", ec=NARANJA, lw=1.5, zorder=1))
    ax.text(2.65, 2.05, "Ataque", ha="center", va="center", color=TINTA, fontsize=11, fontweight="bold")

    ax.add_patch(FancyBboxPatch((3.3, 2.55), 8.5, 3.1, boxstyle="round,pad=0,rounding_size=0.18", fc="#e6effa", ec=AZUL, lw=1.5, zorder=1))
    ax.text(7.55, 5.4, "Defensa", ha="center", va="center", color=TINTA, fontsize=11, fontweight="bold")

    # Ambiente nodes
    caja(ax, 0.45, 4.95, 2.3, 0.72, "Oleaje H_s\n(Lognormal)", fs=8.8)
    caja(ax, 0.45, 4.10, 2.3, 0.72, "Clutter: falsas\nalarmas Poisson", fs=8.8)
    caja(ax, 0.45, 3.25, 2.3, 0.72, "g, ρ(z), horizonte\n(determinísticos)", fs=8.8)
    caja(ax, 0.45, 2.68, 2.3, 0.46, "Viento Weibull + OU", fs=8.6)

    # Ataque nodes
    caja(ax, 0.45, 0.75, 1.65, 0.85, "Saturación\nN_a, Δt_a", fs=8.8)
    caja(ax, 2.45, 1.15, 2.4, 0.65, "Rasantes: ODE arrastre,\nempuje y sustentación", fs=8.4)
    caja(ax, 2.45, 0.35, 2.4, 0.65, "Balísticas: gravedad\ny arrastre (RK4/Euler)", fs=8.4)

    # Defensa nodes
    caja(ax, 3.55, 3.6, 1.9, 0.95, "Radar: alcance,\nhorizonte, barrido,\ncapacidad C_trk", fs=8.5)
    caja(ax, 5.75, 3.6, 1.75, 0.95, "Seguimiento α–β\ny predicción\nde impacto", fs=8.5)
    caja(ax, 7.80, 3.6, 1.85, 0.95, "Control de fuego:\nlatencia τ_fc,\nTTI, prioridad", fs=8.5)
    caja(ax, 9.95, 3.6, 1.65, 0.95, "Interceptor:\nguiado, espoleta,\nre-enganche", fs=8.5)

    # FSM & Presentación
    caja(ax, 12.15, 3.55, 2.1, 1.05, "Máquina de estados\npor amenaza\n(ESP→ND→RAS→EVA\n→ENG⇄FAL→NEU/IMP)", fc=TINTA, ec=TINTA, tc="white", fs=8.2, fw="semibold")
    caja(ax, 6.2, 0.35, 7.9, 1.6, "Presentación e Interfaz (desacopladas del motor)\nEscena 3D (Three.js) · Tablero 2D · Panel de parámetros (config.json)\nMonte Carlo (IC Wilson) · Sensibilidad · Validación analítica", fc="#f3f6f7", ec=TINTA2, fs=8.8)

    # Flechas
    flecha(ax, (2.75, 5.3), (3.55, 4.3))
    flecha(ax, (2.75, 4.45), (3.55, 4.15))
    flecha(ax, (2.75, 3.6), (3.55, 3.9))
    flecha(ax, (2.75, 2.9), (3.1, 1.8))
    flecha(ax, (2.1, 1.25), (2.45, 1.45))
    flecha(ax, (2.1, 1.05), (2.45, 0.7))
    flecha(ax, (3.65, 1.8), (4.2, 3.6))
    flecha(ax, (4.5, 1.0), (4.5, 3.6), rad=0.12)
    flecha(ax, (5.45, 4.07), (5.75, 4.07))
    flecha(ax, (7.50, 4.07), (7.80, 4.07))
    flecha(ax, (9.65, 4.07), (9.95, 4.07))
    flecha(ax, (11.6, 4.07), (12.15, 4.07))
    flecha(ax, (10.75, 3.6), (4.85, 1.5), label="captura / fallo", ls="--", rad=-0.12, lx=7.2, ly=2.22)
    flecha(ax, (6.6, 3.6), (13.2, 3.55), ls=":", rad=-0.22)
    flecha(ax, (8.7, 3.6), (13.2, 3.55), ls=":", rad=-0.14)
    flecha(ax, (10.15, 2.55), (10.15, 1.95), label="estado de simulación (solo lectura)", ls="-.", lx=10.15, ly=2.25)

    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "arquitectura.png"))
    plt.close(fig)


def render_estados():
    fig, ax = plt.subplots(figsize=(13.6, 5.6), dpi=220)
    ax.set_xlim(0, 15.2); ax.set_ylim(0, 6.2); ax.axis("off")

    ax.add_patch(Circle((0.35, 3.5), 0.1, color=TINTA, zorder=3))
    caja(ax, 0.75, 3.1, 1.45, 0.8, "ESP\nEn espera\n(no lanzada)", fc="#ffffff", ls="--", fs=8.6)
    caja(ax, 2.85, 3.1, 1.5, 0.8, "ND\nNo detectada", fc=GRIS_BG, fs=8.8)
    caja(ax, 5.15, 3.1, 1.45, 0.8, "RAS\nRastreada", fc=GRIS_BG, fs=8.8)
    caja(ax, 7.55, 3.05, 1.65, 0.9, "EVA\nEvaluada\n{inocua | letal}", fc=GRIS_BG, fs=8.8)
    caja(ax, 10.3, 3.1, 1.65, 0.8, "ENG\nEnganchada", fc=AM_BG, ec=AMARILLO, fs=8.8, fw="semibold")
    caja(ax, 10.3, 1.15, 1.65, 0.85, "FAL\nFallo /\nRe-enganche", fc=FAL_BG, ec=FAL_C, fs=8.6, fw="semibold")
    caja(ax, 13.0, 3.1, 1.85, 0.8, "NEU\nNeutralizada", fc=NEU_BG, ec=NEU_C, fs=8.8, fw="semibold", doble=True)
    caja(ax, 13.0, 4.95, 1.85, 0.9, "IMP\nImpacto\n{letal | inocuo}", fc=ROJO_BG, ec=ROJO, fs=8.8, fw="semibold", doble=True)

    flecha(ax, (0.45, 3.5), (0.75, 3.5))
    flecha(ax, (2.2, 3.5), (2.85, 3.5), "T1: t ≥ t_L", lx=2.52, ly=3.78)
    flecha(ax, (4.35, 3.5), (5.15, 3.5), "T2: haz ∧ cob.\n∧ P_d ∧ C_trk", lx=4.75, ly=3.92)
    flecha(ax, (6.6, 3.5), (7.55, 3.5), "T3: hits ≥ n_conf\n→ TTI", lx=7.08, ly=3.88)
    flecha(ax, (9.2, 3.5), (10.3, 3.5), "T5: letal ∧ TTI\n∧ PIP ∧ rec.", lx=9.75, ly=3.92)
    flecha(ax, (11.95, 3.5), (13.0, 3.5), "T6: d_min ≤ r_cap\n∧ Bernoulli(p_ex)", lx=12.48, ly=3.92)

    # Re-evaluación loop
    flecha(ax, (8.15, 3.95), (8.6, 3.95), "nueva det.:\nre-evaluar", rad=-1.8, lx=8.37, ly=4.42)

    # ENG <-> FAL
    flecha(ax, (10.75, 3.1), (10.75, 2.0), "T7: fallo\n∧ track", ec=FAL_C, tc="#a83b00", lx=10.1, ly=2.55)
    flecha(ax, (11.5, 2.0), (11.5, 3.1), "T9: re-enganche\n(nuevo int.)", ec=AMARILLO, tc="#7a5600", lx=12.35, ly=2.55)

    # FAL -> EVA
    flecha(ax, (10.3, 1.7), (8.65, 3.05), "T10: inocua", ls="--", rad=-0.18, lx=9.15, ly=2.2)

    # Perdida de track -> ND
    flecha(ax, (5.88, 3.1), (3.6, 3.1), "T11: n_perd fallos", ls="--", rad=-0.35, lx=4.75, ly=2.42)
    flecha(ax, (8.1, 3.05), (3.6, 3.1), "T12: pérdida track", ls="--", rad=-0.42, lx=6.1, ly=1.85)
    flecha(ax, (10.3, 1.35), (3.4, 3.1), "T13: pérdida track en fallo", ls="--", rad=-0.45, lx=6.5, ly=0.72)
    flecha(ax, (10.6, 3.1), (3.8, 3.1), "T8: fallo sin track", ls="--", rad=-0.48, lx=7.3, ly=1.28)

    # Impacto
    flecha(ax, (3.6, 3.9), (13.0, 5.55), "T14: z ≤ 0 ∨ d ≤ R_c", ls=":", rad=-0.12, lx=7.6, ly=5.38)
    flecha(ax, (5.88, 3.9), (13.0, 5.4), "T15", ls=":", rad=-0.08, lx=9.0, ly=5.12)
    flecha(ax, (8.37, 3.95), (13.0, 5.25), "T16", ls=":", rad=-0.05, lx=10.6, ly=4.88)
    flecha(ax, (11.12, 3.9), (13.0, 5.1), "T17", ls=":", lx=12.0, ly=4.68)
    flecha(ax, (11.95, 1.55), (14.85, 5.35), "T18: impacto en FAL", ls=":", rad=0.58, lx=14.1, ly=2.2)

    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "estados.png"))
    plt.close(fig)


def render_control_fuego():
    fig, ax = plt.subplots(figsize=(8.6, 10.2), dpi=220)
    ax.set_xlim(0, 10); ax.set_ylim(0, 12.2); ax.axis("off")

    caja(ax, 3.2, 11.3, 3.6, 0.65, "Cada T_fc = 0,1 s", fc=TINTA, ec=TINTA, tc="white", fw="semibold")
    caja(ax, 2.2, 10.1, 5.6, 0.78, "Candidatas: amenazas en Evaluada o Fallo,\nclasificadas letales y con predicción", fc=GRIS_BG)
    rombo(ax, 5.0, 9.0, 3.4, 0.9, "¿TTI ≥ TTI_min?")
    caja(ax, 0.3, 8.6, 2.5, 0.8, "Descartar: sin tiempo\n(descartesTTI++)", fc=ROJO_BG)
    caja(ax, 4.1, 7.45, 5.2, 0.85, "Buscar PIP: primer punto predicho con\nt_L + d / v_i ≤ t_k", fc=GRIS_BG)
    rombo(ax, 6.7, 6.2, 3.2, 0.88, "¿d_PIP ≤ R_PIP?")
    caja(ax, 0.7, 5.8, 3.2, 0.8, "Esperar siguiente ciclo\n(fuera de alcance PIP)", fc="#ffffff")
    caja(ax, 4.8, 4.85, 3.8, 0.75, "Ordenar por TTI ascendente\n(más urgente primero)", fc=GRIS_BG)
    rombo(ax, 6.7, 3.6, 5.0, 0.95, "¿Inventario > 0 ∧ canales < C_can\n∧ lanzador libre?")
    caja(ax, 0.7, 3.2, 2.3, 0.75, "Fin del ciclo", fc="#ffffff")
    caja(ax, 4.5, 1.95, 4.4, 0.85, "Asignar interceptor → Enganchada\n(o Re-enganche desde Fallo)\nlanzador ocupado t + τ_fc + t_rec", fc=AM_BG, ec=AMARILLO)
    caja(ax, 5.0, 0.95, 3.4, 0.62, "Esperar latencia τ_fc", fc=AM_BG, ec=AMARILLO)
    rombo(ax, 2.7, 1.26, 2.8, 0.82, "¿Sigue en vuelo?")
    caja(ax, 0.2, 0.15, 2.5, 0.72, "Cancelar disparo:\ndevuelve inventario", fc="#ffffff")
    caja(ax, 3.4, 0.15, 3.4, 0.72, "Lanzar interceptor hacia PIP\n(guiado + espoleta r_cap)", fc=NEU_BG, ec=NEU_C)

    flecha(ax, (5.0, 11.3), (5.0, 10.88))
    flecha(ax, (5.0, 10.1), (5.0, 9.45))
    flecha(ax, (3.3, 9.0), (2.8, 9.0), "no", lx=3.05, ly=9.2)
    flecha(ax, (5.0, 8.55), (6.4, 8.3), "sí", lx=5.85, ly=8.55)
    flecha(ax, (6.7, 7.45), (6.7, 6.64))
    flecha(ax, (5.1, 6.2), (3.9, 6.2), "no", lx=4.5, ly=6.4)
    flecha(ax, (6.7, 5.76), (6.7, 5.6), "sí", lx=6.95, ly=5.68)
    flecha(ax, (6.7, 4.85), (6.7, 4.08))
    flecha(ax, (4.2, 3.6), (3.0, 3.6), "no", lx=3.6, ly=3.8)
    flecha(ax, (6.7, 3.12), (6.7, 2.8), "sí", lx=6.95, ly=2.96)
    flecha(ax, (8.9, 2.4), (9.2, 3.6), "siguiente", ls="--", rad=-0.35, lx=9.55, ly=3.0)
    flecha(ax, (6.7, 1.95), (6.7, 1.57))
    flecha(ax, (5.0, 1.26), (4.1, 1.26))
    flecha(ax, (1.8, 0.95), (1.4, 0.87), "no", lx=1.4, ly=1.02)
    flecha(ax, (3.6, 0.95), (4.7, 0.87), "sí", lx=4.3, ly=1.05)

    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "control_fuego.png"))
    plt.close(fig)


if __name__ == "__main__":
    render_arquitectura()
    render_estados()
    render_control_fuego()
    print("Diagramas actualizados en", os.path.abspath(FIG))
