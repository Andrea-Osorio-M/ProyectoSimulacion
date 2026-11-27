"""figuras.py — Genera las figuras del documento a partir de resultados/.
Uso: python3 tools/figuras.py
Colores de serie fijos: N_a=5 azul, 10 naranja, 20 aqua (paleta validada);
RK4 azul, Euler naranja; corrida determinística en tinta (rombo hueco).
"""
import csv, json, os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

RAIZ = os.path.join(os.path.dirname(__file__), "..")
RES = os.path.join(RAIZ, "resultados")
FIG = os.path.join(RAIZ, "figuras")
os.makedirs(FIG, exist_ok=True)

_fdir = os.path.expanduser("~/.fonts")
if os.path.isdir(_fdir):
    for _f in os.listdir(_fdir):
        if _f.endswith(".ttf"):
            font_manager.fontManager.addfont(os.path.join(_fdir, _f))
if any("IBM Plex Sans" in f.name for f in font_manager.fontManager.ttflist):
    plt.rcParams["font.family"] = ["IBM Plex Sans", "DejaVu Sans"]
TINTA, TINTA2, RET = "#10304a", "#4a6273", "#d5e0e5"
SERIE = {5: "#2a78d6", 10: "#eb6834", 20: "#1baf7a"}
C1, C2 = "#2a78d6", "#eb6834"
plt.rcParams.update({
    "font.size": 10, "axes.edgecolor": RET, "axes.labelcolor": TINTA2, "xtick.color": TINTA2, "ytick.color": TINTA2,
    "axes.grid": True, "grid.color": RET, "grid.linewidth": 0.8, "axes.spines.top": False, "axes.spines.right": False,
    "axes.titlesize": 11, "axes.titleweight": "semibold", "axes.titlecolor": TINTA, "legend.frameon": False,
    "figure.dpi": 200, "savefig.bbox": "tight", "lines.linewidth": 2, "lines.solid_capstyle": "round",
    "axes.formatter.use_locale": False,
})


def leer_csv(nombre):
    with open(os.path.join(RES, nombre)) as f:
        return list(csv.DictReader(f))


def coma(x, d=1):
    return f"{x:.{d}f}".replace(".", ",")


def pct_fmt(ax):
    ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, _: f"{v*100:.0f} %"))


# ---------------------------------------------------------------- validación
def fig_validacion():
    vac = leer_csv("validacion_vacio.csv")
    arr = leer_csv("validacion_arrastre.csv")
    fig, axs = plt.subplots(1, 2, figsize=(9.2, 3.6))
    ax = axs[0]
    for met, c, lbl in (("rk4", C1, "RK4"), ("euler", C2, "Euler")):
        f = [r for r in vac if r["metodo"] == met]
        dt = [float(r["dt"]) for r in f]
        ax.loglog(dt, [max(float(r["error_pos_max_m"]), 1e-12) for r in f], "-o", color=c, ms=4, label=f"{lbl}: error de posición")
        ax.loglog(dt, [float(r["error_alcance_m"]) for r in f], "--", color=c, lw=1.4, label=f"{lbl}: error de alcance")
    ax.set_title("(a) Tiro parabólico en el vacío")
    ax.set_xlabel("Paso Δt [s]"); ax.set_ylabel("Error máximo [m]")
    ax.axvline(0.02, color=TINTA2, lw=1); ax.text(0.021, 2e-11, "Δt = 0,02 s", color=TINTA2, fontsize=8.5)
    ax.legend(fontsize=7.5, loc="upper center", bbox_to_anchor=(0.5, -0.2), ncol=2)
    ax = axs[1]
    for met, c, lbl in (("rk4", C1, "RK4"), ("euler", C2, "Euler")):
        f = [r for r in arr if r["metodo"] == met]
        ax.loglog([float(r["dt"]) for r in f], [float(r["error_z_m"]) for r in f], "-o", color=c, ms=4, label=lbl)
    dts = np.array([0.2, 2]); ax.loglog(dts, 1.3e-8 * (dts / 0.2) ** 4, ":", color=TINTA2, lw=1.2)
    ax.text(0.09, 3e-6, "pendiente 4", color=TINTA2, fontsize=8.5)
    dts = np.array([0.001, 2]); ax.loglog(dts, 0.11 * (dts / 0.001), ":", color=TINTA2, lw=1.2)
    ax.text(0.004, 0.03, "pendiente 1", color=TINTA2, fontsize=8.5)
    ax.axvline(0.02, color=TINTA2, lw=1)
    ax.set_title("(b) Caída con arrastre cuadrático, t = 30 s")
    ax.set_xlabel("Paso Δt [s]"); ax.set_ylabel("|z − z analítica| [m]")
    ax.legend(fontsize=7.5, loc="upper center", bbox_to_anchor=(0.5, -0.2), ncol=2)
    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "validacion_error.png"))
    plt.close(fig)


def fig_trayectoria_vacio():
    g, v0, th = 9.80665, 300.0, np.radians(45)
    T = 2 * v0 * np.sin(th) / g
    t = np.linspace(0, T, 400)
    fig, ax = plt.subplots(figsize=(7.5, 3.0))
    ax.plot(v0 * np.cos(th) * t / 1000, (v0 * np.sin(th) * t - 0.5 * g * t * t) / 1000, color=TINTA, lw=2.5, label="Solución analítica")
    for met, h, c in (("rk4", 2.0, C1), ("euler", 2.0, C2)):
        x, z, vx, vz, xs, zs = 0.0, 0.0, v0 * np.cos(th), v0 * np.sin(th), [0.0], [0.0]
        while True:
            if met == "euler":
                x, z, vx, vz = x + h * vx, z + h * vz, vx, vz - h * g
            else:  # RK4 con aceleración constante (exacto)
                x, z, vz = x + h * vx, z + h * vz - 0.5 * g * h * h, vz - g * h
            xs.append(x); zs.append(z)
            if z <= 0: break
        ax.plot(np.array(xs) / 1000, np.array(zs) / 1000, "o" if met == "rk4" else "s-", color=c, ms=3.5, lw=1.2,
                label=f"{'RK4' if met == 'rk4' else 'Euler'}, Δt = 2 s")
    ax.set_xlabel("Distancia [km]"); ax.set_ylabel("Altura [km]"); ax.set_ylim(bottom=0)
    ax.legend(fontsize=8.5)
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "trayectoria_vacio.png")); plt.close(fig)


# ---------------------------------------------------------------- Monte Carlo
def fig_montecarlo():
    with open(os.path.join(RES, "montecarlo_resumen.json")) as f:
        R = json.load(f)
    det = {int(r["N_a"]): r["sobrevive"] == "true" for r in leer_csv("deterministico.csv")}
    fig, ax = plt.subplots(figsize=(6.4, 3.6))
    for i, r in enumerate(R):
        Na, c = r["N_a"], SERIE[r["N_a"]]
        ax.errorbar(i, r["supervivencia"], yerr=[[r["supervivencia"] - r["ic_lo"]], [r["ic_hi"] - r["supervivencia"]]],
                    fmt="o", color=c, ms=8, mec="white", mew=2, capsize=6, elinewidth=2, capthick=2)
        ax.text(i - 0.1, r["supervivencia"], f"{coma(100*r['supervivencia'])} %", ha="right", va="center", color=TINTA, fontsize=9.5, weight="semibold")
        ax.plot(i + 0.18, 1.0 if det[Na] else 0.0, marker="D", ms=8, mfc="white", mec=TINTA, mew=2, ls="none")
    ax.set_xticks(range(len(R)), [f"N_a = {r['N_a']}" for r in R])
    ax.set_xlim(-0.6, len(R) - 0.4); ax.set_ylim(-0.03, 1.06); pct_fmt(ax)
    ax.set_ylabel("Supervivencia del buque")
    from matplotlib.lines import Line2D
    ax.legend([Line2D([], [], marker="o", color=TINTA2, ls="none", ms=7), Line2D([], [], marker="D", mfc="white", mec=TINTA, mew=2, ls="none", ms=7)],
              [f"Monte Carlo, N = {R[0]['n']} (IC 95 % de Wilson)", "Corrida determinística"], loc="lower left", fontsize=8.5)
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "montecarlo_supervivencia.png")); plt.close(fig)

    # Convergencia del estimador
    fig, ax = plt.subplots(figsize=(7.2, 3.4))
    for r in R:
        c = np.array(r["convergencia"])
        ax.fill_between(c[:, 0], c[:, 2], c[:, 3], color=SERIE[r["N_a"]], alpha=0.1, lw=0)
        ax.plot(c[:, 0], c[:, 1], color=SERIE[r["N_a"]], label=f"N_a = {r['N_a']}")
        ax.text(c[-1, 0] + 15, c[-1, 1], f"N_a = {r['N_a']}", va="center", color=TINTA, fontsize=9)
    ax.axvline(100, color=TINTA2, lw=1); ax.text(108, 0.55, "N = 100", color=TINTA2, fontsize=8.5)
    ax.set_xlabel("Número de corridas N"); ax.set_ylabel("Supervivencia estimada"); pct_fmt(ax)
    ax.set_xlim(0, 1130); ax.set_ylim(0, 1.03)
    ax.legend(fontsize=8.5, loc="center right", bbox_to_anchor=(0.88, 0.45))
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "montecarlo_convergencia.png")); plt.close(fig)

    # Distribución de impactos letales
    fig, ax = plt.subplots(figsize=(7.2, 3.3))
    maxk = max(max(int(k) for k in r["histogramaLetales"]) for r in R)
    ks = np.arange(0, maxk + 1)
    w = 0.26
    for j, r in enumerate(R):
        n = r["n"]
        vals = [r["histogramaLetales"].get(str(k), 0) / n for k in ks]
        ax.bar(ks + (j - 1) * (w + 0.02), vals, width=w, color=SERIE[r["N_a"]], label=f"N_a = {r['N_a']}")
    ax.set_xticks(ks); ax.set_xlabel("Impactos letales por corrida"); ax.set_ylabel("Fracción de corridas"); pct_fmt(ax)
    ax.legend(fontsize=8.5)
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "montecarlo_histograma.png")); plt.close(fig)


def fig_curva():
    f = leer_csv("curva_supervivencia.csv")
    Na = np.array([int(r["N_a"]) for r in f])
    s = np.array([float(r["supervivencia"]) for r in f])
    lo = np.array([float(r["ic_lo"]) for r in f]); hi = np.array([float(r["ic_hi"]) for r in f])
    det = np.array([int(r["det_sobrevive"]) for r in f])
    fig, ax = plt.subplots(figsize=(7.2, 3.4))
    ax.fill_between(Na, lo, hi, color=C1, alpha=0.12, lw=0)
    ax.plot(Na, s, "-o", color=C1, ms=5, mec="white", mew=1.5, label="Estocástico (N = 300 por punto, IC 95 %)")
    ax.step(Na, det, where="mid", color=TINTA, lw=1.4, ls="--", label="Determinístico (sobrevive = 100 %)")
    ax.set_xlabel("Amenazas por oleada N_a"); ax.set_ylabel("Supervivencia"); pct_fmt(ax); ax.set_ylim(-0.03, 1.05)
    ax.legend(fontsize=8.5, loc="lower left")
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "curva_supervivencia.png")); plt.close(fig)


def fig_sensibilidad():
    f = leer_csv("sensibilidad.csv")
    titulos = {"tau_fc": ("(a) Latencia del control de fuego", "τ_fc [s]"),
               "p_exito": ("(b) Probabilidad de éxito al capturar", "p_ex"),
               "C_track": ("(c) Capacidad de tracks del radar", "C_trk"),
               "N_int": ("(d) Inventario de interceptores", "N_int"),
               "lambda_fa0": ("(e) Tasa base de falsas alarmas", "λ_0 [1/barrido]"),
               "r_captura": ("(f) Radio de espoleta / captura", "r_cap [m]")}
    fig, axs = plt.subplots(3, 2, figsize=(9.4, 9.2))
    for ax, (p, (tit, xl)) in zip(axs.flat, titulos.items()):
        sub = [r for r in f if r["parametro"] == p]
        for Na in sorted({int(r["N_a"]) for r in sub}):
            q = sorted([r for r in sub if int(r["N_a"]) == Na], key=lambda r: float(r["valor"]))
            x = [float(r["valor"]) for r in q]
            ax.fill_between(x, [float(r["ic_lo"]) for r in q], [float(r["ic_hi"]) for r in q], color=SERIE[Na], alpha=0.12, lw=0)
            ax.plot(x, [float(r["supervivencia"]) for r in q], "-o", color=SERIE[Na], ms=5, mec="white", mew=1.5, label=f"N_a = {Na}")
        vals = sorted({float(r["valor"]) for r in sub})
        ax.set_xticks(vals, [coma(v, 1 if p in ("p_exito", "lambda_fa0") else 0) for v in vals])
        ax.set_title(tit, loc="left"); ax.set_xlabel(xl); pct_fmt(ax); ax.set_ylim(-0.03, 1.05)
        ax.legend(fontsize=8)
    for ax in axs[:, 0]: ax.set_ylabel("Supervivencia")
    fig.tight_layout(); fig.savefig(os.path.join(FIG, "sensibilidad.png")); plt.close(fig)


if __name__ == "__main__":
    fig_validacion(); fig_trayectoria_vacio()
    fig_montecarlo(); fig_curva()
    if os.path.exists(os.path.join(RES, "sensibilidad.csv")):
        fig_sensibilidad()
    print("Figuras en", os.path.abspath(FIG))
