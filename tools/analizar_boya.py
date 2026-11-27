"""analizar_boya.py — Procesamiento reproducible de la serie histórica real
NOAA NDBC Estación 42058 (Caribe Central, 14.114 N, 75.949 W, prof. 3953 m,
anemómetro a 4.1 m) desde datos/42058h2023.txt.gz.

Genera:
  - resultados/boya_42058_resumen.json
  - figuras/boya_42058_ajuste.png
"""
import gzip
import json
import math
import os
import numpy as np
from scipy import stats
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATOS = os.path.join(RAIZ, "datos", "42058h2023.txt.gz")
RES = os.path.join(RAIZ, "resultados")
FIG = os.path.join(RAIZ, "figuras")
os.makedirs(RES, exist_ok=True)
os.makedirs(FIG, exist_ok=True)

TINTA, TINTA2, RET = "#10304a", "#4a6273", "#d5e0e5"
C_HIST, C_FIT, C_MOD = "#2a78d6", "#1e7f4f", "#eb6834"
plt.rcParams.update({
    "font.size": 9.5, "axes.edgecolor": RET, "axes.labelcolor": TINTA2,
    "xtick.color": TINTA2, "ytick.color": TINTA2, "axes.grid": True,
    "grid.color": RET, "grid.linewidth": 0.8, "axes.spines.top": False,
    "axes.spines.right": False, "axes.titlesize": 10.5, "axes.titleweight": "semibold",
    "axes.titlecolor": TINTA, "legend.frameon": False, "figure.dpi": 200,
    "savefig.bbox": "tight",
})


def main():
    with gzip.open(DATOS, "rt", encoding="utf-8", errors="ignore") as f:
        lineas = [l.strip() for l in f if l.strip()]

    datos = lineas[2:]
    wspd_raw, wdir, gst_raw, wvht, dpd, apd = [], [], [], [], [], []
    fechas = []
    for l in datos:
        p = l.split()
        if len(p) < 12:
            continue
        fechas.append(f"{p[0]}-{p[1]}-{p[2]} {p[3]}:{p[4]} UTC")
        wd = float(p[5])
        ws = float(p[6])
        gs = float(p[7])
        wh = float(p[8])
        dp = float(p[9])
        ap = float(p[10])
        if ws < 99.0 and ws >= 0:
            wspd_raw.append(ws)
            if wd < 999.0:
                wdir.append(wd)
            if gs < 99.0 and gs >= ws:
                gst_raw.append((gs - ws))
        if wh < 99.0 and wh > 0:
            wvht.append(wh)
        if dp < 99.0 and dp > 0:
            dpd.append(dp)
        if ap < 99.0 and ap > 0:
            apd.append(ap)

    wspd_raw = np.array(wspd_raw)
    # Ajuste a altura de referencia z = 10 m mediante ley potencial de Hsu et al. (1994), alpha = 0.11
    factor_10m = (10.0 / 4.1) ** 0.11
    wspd_10m = wspd_raw * factor_10m
    gst_diff_10m = np.array(gst_raw) * factor_10m
    wvht = np.array(wvht)
    dpd = np.array(dpd)
    apd = np.array(apd)
    wdir = np.array(wdir)

    pos_w = wspd_10m[wspd_10m > 0]
    k_fit, _, c_fit = stats.weibull_min.fit(pos_w, floc=0)
    ln_h = np.log(wvht)
    hs_med_mle = float(np.exp(np.mean(ln_h)))
    hs_sig_mle = float(np.std(ln_h, ddof=1))

    s_dir = float(np.mean(np.sin(np.radians(wdir))))
    c_dir = float(np.mean(np.cos(np.radians(wdir))))
    dir_from = (math.degrees(math.atan2(s_dir, c_dir)) + 360.0) % 360.0
    dir_toward = (dir_from + 180.0) % 360.0

    resumen = {
        "fuente": "NOAA National Data Buoy Center (NDBC), archivo stdmet 42058h2023.txt.gz",
        "estacion": "42058 (Central Caribbean — 210 NM SSE de Kingston)",
        "ubicacion": {"lat_N": 14.114, "lon_W": 75.949, "profundidad_m": 3953, "altura_anemometro_m": 4.1},
        "periodo": {"inicio": fechas[0], "fin": fechas[-1], "registros_totales": len(datos)},
        "limpieza": "Descarte de banderas NDBC de dato faltante (WDIR >= 999; WSPD/GST/WVHT/DPD/APD >= 99.0 o <= 0 en ola)",
        "conteos_validos": {
            "WSPD": int(len(wspd_raw)),
            "WDIR": int(len(wdir)),
            "GST_pares": int(len(gst_diff_10m)),
            "WVHT": int(len(wvht)),
            "DPD": int(len(dpd)),
            "APD": int(len(apd)),
        },
        "viento": {
            "factor_ajuste_10m_Hsu1994": float(factor_10m),
            "media_4_1m_ms": float(np.mean(wspd_raw)),
            "mediana_4_1m_ms": float(np.median(wspd_raw)),
            "media_10m_ms": float(np.mean(wspd_10m)),
            "mediana_10m_ms": float(np.median(wspd_10m)),
            "de_10m_ms": float(np.std(wspd_10m, ddof=1)),
            "weibull_mle_10m": {"k": float(k_fit), "c_ms": float(c_fit)},
            "direccion_media_desde_deg": float(dir_from),
            "direccion_media_hacia_deg": float(dir_toward),
            "rafaga_sobre_media_10m_ms": float(np.mean(gst_diff_10m)),
            "rafaga_sobre_de_10m_ms": float(np.std(gst_diff_10m, ddof=1)),
            "pct_en_0_15_ms": float(np.mean((wspd_10m >= 0) & (wspd_10m <= 15)) * 100.0),
        },
        "oleaje": {
            "media_m": float(np.mean(wvht)),
            "mediana_empirica_m": float(np.median(wvht)),
            "de_m": float(np.std(wvht, ddof=1)),
            "min_m": float(np.min(wvht)),
            "max_m": float(np.max(wvht)),
            "p05_m": float(np.percentile(wvht, 5)),
            "p95_m": float(np.percentile(wvht, 95)),
            "lognormal_mle": {"mediana_m": hs_med_mle, "sigma_ln": hs_sig_mle},
            "dpd_media_s": float(np.mean(dpd)),
            "dpd_mediana_s": float(np.median(dpd)),
            "apd_media_s": float(np.mean(apd)),
            "pct_en_WMO_3_4_0_5_a_2_5m": float(np.mean((wvht >= 0.5) & (wvht <= 2.5)) * 100.0),
        },
    }

    with open(os.path.join(RES, "boya_42058_resumen.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, indent=2, ensure_ascii=False)
    print("Guardado:", os.path.join(RES, "boya_42058_resumen.json"))

    # Figura comparativa: histograma real vs ajuste histórico vs modelo calibrado
    fig, axs = plt.subplots(1, 2, figsize=(9.4, 3.6))

    ax = axs[0]
    xs_w = np.linspace(0.05, 16, 300)
    ax.hist(wspd_10m, bins=28, density=True, color=C_HIST, alpha=0.28, edgecolor=C_HIST, lw=0.7, label="Histórico NDBC 42058 (10 m)")
    ax.plot(xs_w, stats.weibull_min.pdf(xs_w, k_fit, scale=c_fit), color=C_FIT, lw=2, label=f"Ajuste Weibull MLE (k={k_fit:.2f}, c={c_fit:.2f})")
    ax.plot(xs_w, stats.weibull_min.pdf(xs_w, 2.0, scale=8.0), "--", color=C_MOD, lw=2, label="Modelo escenario (k=2,00, c=8,00)")
    ax.set_title("(a) Rapidez del viento a 10 m")
    ax.set_xlabel("W_10 [m/s]"); ax.set_ylabel("Densidad de probabilidad")
    ax.legend(fontsize=7.8, loc="upper right")

    ax = axs[1]
    xs_h = np.linspace(0.1, 4.5, 300)
    ax.hist(wvht, bins=28, density=True, color=C_HIST, alpha=0.28, edgecolor=C_HIST, lw=0.7, label="Histórico NDBC 42058 (WVHT)")
    ax.plot(xs_h, stats.lognorm.pdf(xs_h, s=hs_sig_mle, scale=hs_med_mle), color=C_FIT, lw=2, label=f"Ajuste Lognormal MLE (m={hs_med_mle:.2f}, σ={hs_sig_mle:.2f})")
    ax.plot(xs_h, stats.lognorm.pdf(xs_h, s=0.35, scale=1.25), "--", color=C_MOD, lw=2, label="Modelo escenario (m=1,25, σ=0,35)")
    ax.set_title("(b) Altura significativa de ola H_s")
    ax.set_xlabel("H_s [m]"); ax.set_ylabel("Densidad de probabilidad")
    ax.legend(fontsize=7.8, loc="upper right")

    fig.tight_layout()
    out_fig = os.path.join(FIG, "boya_42058_ajuste.png")
    fig.savefig(out_fig)
    plt.close(fig)
    print("Guardado:", out_fig)


if __name__ == "__main__":
    main()
