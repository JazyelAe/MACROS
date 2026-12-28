// El levantamiento: no es una animación grabada, se calcula en cada cuadro. k va de 0 (barra en el pecho) a 1 (brazos extendidos).
const suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2;
/** Ondas de distinta frecuencia que nunca se repiten igual: temblor y vaivén de verdad. */
const onda = (t, l) => l.reduce((s, [f, a, p]) => s + a * Math.sin(TAU * f * t + p), 0);
/** Qué tan rápido sube un cuerpo sano en cada punto: arranca fuerte, se atora un poco a la mitad y frena arriba. Por segundo. */
const libre = (k) => 2.05 * Math.pow(k + 0.004, 0.42) * Math.pow(1.0006 - Math.min(1, k), 0.5) * (1 - 0.30 * Math.exp(-(((k - 0.48) / 0.13) ** 2)));
const peso = (k) => Math.exp(-(((k - 0.46) / 0.34) ** 2));
export const DESDE = 0.66;   // de aquí en adelante, si la app no termina de cargar, cada centímetro cuesta

export class Levantamiento {
  constructor({ repite = false, temblor = true } = {}) { this.repite = repite; this.temblor = temblor; this.reinicia(); }
  reinicia() { Object.assign(this, { k: 0, v: 0, t: 0, pena: 0, fin: 0, baja: false, pausa: 0, flecha: 0.030, vf: 0, resp: 0.35, emp: 0, acel: 0, listo: false }); }
  /** listo: la app ya cargó. prisa: 1 normal; más de 1, remate más rápido. Devuelve lo que pide el visor. */
  paso(dt, listo = false, prisa = 1) {
    dt = Math.min(dt, 0.05); const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (let i = 0; i < n; i++) this.#avanza(h, listo, prisa); return this.#estado();
  }
  #avanza(h, listo, prisa) {
    this.t += h; const { k } = this; let meta;
    if (this.pausa > 0) { this.pausa -= h; meta = 0; }
    else if (this.baja) { meta = -1.18 * Math.pow(Math.max(0, k) + 0.002, 0.45) * Math.pow(1.02 - k, 0.42); if (k < 0.004) { this.baja = false; this.pausa = 0.16; this.v = 0; this.k = 0.0005; this.pena = 0; } }
    else {
      meta = libre(k) * prisa;
      if (!listo && !this.repite && k > DESDE - 0.10) {   // el último esfuerzo: avanza cada vez menos, pero nunca se queda quieto
        if (k > DESDE) this.pena += h; const lento = (0.074 * Math.exp(-this.pena / 3.1) + 0.0085) * (1 + 0.42 * Math.sin(TAU * 0.83 * this.t) + 0.22 * Math.sin(TAU * 1.37 * this.t + 1)) * suave((0.955 - k) / 0.06), w = suave((k - (DESDE - 0.10)) / 0.12); meta = meta * (1 - w) + lento * w;
      } else if (this.pena > 0) this.pena = Math.max(0, this.pena - h * 2.2);
    }
    const a = (meta - this.v) * (listo && this.pena > 0 ? 13 : this.t < 0.12 ? 16 : 10); this.v += a * h; this.acel += (a - this.acel) * Math.min(1, h * 30); this.k = Math.max(0, Math.min(1, k + this.v * h));
    if (this.k > 0.9985 && !this.baja) { this.k = 1; this.v = 0; this.fin += h; if (this.repite && this.fin > 0.42) { this.baja = true; this.fin = 0; } } else if (!this.baja) this.fin = 0;
    // La barra es un resorte con discos en las puntas: se queda atrás al empujar y rebota al frenar
    const fm = 0.019 + 0.021 * peso(this.k) + 0.0036 * Math.max(-4, Math.min(5, this.acel)) + 0.007 * this.pena / (this.pena + 1.5), w = TAU * 4.3; this.vf += (w * w * (fm - this.flecha) - 2 * 0.10 * w * this.vf) * h; this.flecha += this.vf * h;
    const rm = this.fin > 0.05 ? 0.05 : this.baja ? 0.75 : 1; this.resp += (rm - this.resp) * h * (this.fin ? 5 : 6); this.emp += ((this.fin || this.baja ? 0.1 : 0.55 + 0.45 * peso(this.k)) - this.emp) * h * 7;
  }
  #estado() {
    const { t, k } = this, g = Math.min(1, this.pena / 1.6), cansa = Math.min(1, this.pena / 6), sube = !this.baja && !this.fin, f = sube ? Math.max(peso(k) * 0.85, g * (0.85 + 0.35 * cansa)) : this.fin ? 0.25 : 0.30;
    const te = !this.temblor ? 0 : (0.0006 * peso(k) * (sube ? 1 : 0) + 0.0021 * g * (0.6 + 0.7 * cansa)) * (0.65 + 0.35 * Math.sin(TAU * 1.9 * t)), td = te * onda(t, [[8.7, 0.7, 0], [11.9, 0.45, 1.3], [6.1, 0.3, 2.2]]), ti = te * onda(t, [[8.3, 0.7, 2.1], [12.6, 0.45, 0.4], [6.7, 0.3, 4.0]]);
    const lado = 0.0022 * suave(k * 6) * onda(t, [[0.31, 1, 0.6]]) + g * (0.0048 + 0.0040 * cansa) * onda(t, [[0.27, 0.8, 0.4], [0.61, 0.5, 2.0], [1.21, 0.2, 1.0]]), c = (x) => Math.max(0, Math.min(1, x));
    return {
      kd: c(k + (lado + td) * (this.fin ? Math.exp(-this.fin * 9) : 1)), ki: c(k + (-lado + ti) * (this.fin ? Math.exp(-this.fin * 9) : 1)), t, fz: Math.min(1.25, f * (1 + g * 0.10 * onda(t, [[5.3, 1, 0], [8.9, 0.6, 1]]))), luz: this.repite ? c(k * 1.35) * (this.baja ? c(k * 1.2) : 1) : c(k * 1.55),
      resp: this.resp + g * 0.10 * onda(t, [[1.7, 1, 0]]), emp: this.emp + g * 0.18 * onda(t, [[2.3, 1, 0], [5.1, 0.4, 1]]), tiembla: sube ? 0.35 * peso(k) + 1.5 * g : 0, nod: -0.020 * f + g * 0.010 * onda(t, [[3.1, 1, 0], [7.3, 0.4, 2]]), nodx: g * 0.0012 * onda(t, [[2.7, 1, 1]]), gira: [0.085 * (1 - suave(k * 0.92)) - 0.030 * suave(this.pena / 7) + 0.006 * onda(t, [[0.19, 1, 0.5]]), 0.012 * (1 - k)], caida: Math.max(0.004, this.flecha), giro: 0.05 * k + 0.004 * Math.sin(TAU * 0.7 * t),
      cam: [0.012 * onda(t, [[0.17, 0.6, 1], [0.43, 0.3, 2]]) + g * 0.0016 * onda(t, [[7.7, 1, 0]]), 0.006 * onda(t, [[0.23, 1, 0]]) + g * 0.0012 * onda(t, [[9.1, 1, 2]]), 0.10 * g * suave(this.pena / 3)], k, pena: g, fin: this.fin
    };
  }
}
