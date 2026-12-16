// Unidades de peso y redondeo. Módulo puro.
export const LB_A_KG = 0.45359237;
const UNIDADES = ['kg', 'lb'];

/** Redondea a 3 decimales para evitar ruido de coma flotante. */
const limpio = (x) => Math.round(x * 1000) / 1000;

export function aKg(valor, unidad) {
  if (!UNIDADES.includes(unidad)) throw new Error('Unidad inválida: ' + unidad);
  return limpio(unidad === 'lb' ? valor * LB_A_KG : valor);
}

export function deKg(kg, unidad) {
  if (!UNIDADES.includes(unidad)) throw new Error('Unidad inválida: ' + unidad);
  return limpio(unidad === 'lb' ? kg / LB_A_KG : kg);
}

/** Múltiplo de `incremento` más cercano a `valor`. */
export function redondear(valor, incremento) {
  if (!(incremento > 0)) return limpio(valor);
  return limpio(Math.round(limpio(valor / incremento)) * incremento);
}

/** Peso como se guarda: valor y unidad originales + kg equivalente. */
export function registroPeso(valor, unidad) {
  const v = Number(valor);
  if (!Number.isFinite(v) || v < 0 || v > 2000) throw new Error('Peso fuera de rango');
  return { valor: limpio(v), unidad, kg: aKg(v, unidad) };
}

/**
 * Discos por lado para llegar a `objetivo` con una barra de peso `barra`.
 * `discos`: pesos disponibles (se asume cantidad suficiente de cada uno).
 * `faltante` > 0: no se alcanza exacto; < 0: el objetivo es menor que la barra.
 */
export function discosPorLado(objetivo, barra, discos) {
  if (objetivo <= barra) return { porLado: [], logrado: barra, faltante: limpio(objetivo - barra) };
  let resto = limpio((objetivo - barra) / 2);
  const porLado = [];
  for (const d of [...discos].sort((a, b) => b - a)) {
    while (limpio(resto - d) >= 0) { porLado.push(d); resto = limpio(resto - d); }
  }
  const logrado = limpio(barra + 2 * porLado.reduce((s, d) => s + d, 0));
  return { porLado, logrado, faltante: limpio(objetivo - logrado) };
}
