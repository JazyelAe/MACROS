// ¿Alguna barra, cable o mango atraviesa el tronco, la cabeza o las piernas? Lo mide en los 254 y en seis momentos.   node tools/figuras/atraviesa.mjs [ids…]
import { abrir } from './navegador.mjs'; const { p, cerrar } = await abrir(64), t0 = Date.now();
await p.evaluate(async () => {
  const E = await import('./estudio.mjs'), { POSES } = await import('./ejercicios.mjs'), { arreglos } = await import('./arreglos.mjs'), { armar, postura, V } = await import('./pose.mjs'), N = 384; E.preparar(64, 64); const gl = E.contexto();
  const ps = E.programa('dist', `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 col; uniform vec4 uTorso[2]; uniform sampler2D tP;
${E.CUERPO_ESTUDIO}
void main(){ col=vec4(cuerpo(texelFetch(tP,ivec2(gl_FragCoord.xy),0).xyz)); }`);
  const T = (f) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, 1, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return x; }, tp = T(), ts = T(), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ts, 0);
  const pr = E.elPrograma('dist'), u = (n) => gl.getUniformLocation(pr, n); window.ids = Object.keys(POSES);
  window.mide = (id) => {
    const m = { ...POSES[id], ...(arreglos[id] || {}) }; let peor = null;
    for (const k of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const o = postura(m, k), r = armar(o), piezas = m.e(r, k).filter((q) => q.t === 'capsula' && q.r < 0.03), pts = new Float32Array(N * 4), de = []; let n = 0;
      for (const q of piezas) { const c = Math.max(3, Math.min(24, Math.round(V.largo(V.resta(q.b, q.a)) / 0.04))); for (let i = 0; i <= c && n < N; i++) { const v = V.mezcla(q.a, q.b, i / c); pts.set([...v, 0], n * 4); de.push([q, v]); n++; } }
      if (!n) continue; gl.useProgram(pr); gl.uniformMatrix4fv(u('uH[0]'), false, new Float32Array(r.matrices)); gl.uniform4fv(u('uTorso[0]'), r.torso.flatMap((x) => [...x, 0])); gl.uniform4fv(u('uMa[0]'), r.ma); gl.uniform4fv(u('uMb[0]'), r.mb); gl.uniform4fv(u('uMn[0]'), r.mn); gl.uniform1fv(u('uAbre[0]'), [0, 0]); gl.uniform1f(u('uRopa'), 0); gl.uniform1i(u('uParte'), 1);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tp); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 1, gl.RGBA, gl.FLOAT, pts); gl.uniform1i(u('tP'), 5); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, 1); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); const s = new Float32Array(N * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, N, 1, gl.RGBA, gl.FLOAT, s);
      for (let i = 0; i < n; i++) { const d = s[i * 4] - de[i][0].r; if (d < -0.012 && (!peor || d < peor.d)) { const v = de[i][1], cerca = [['pecho/espalda', r.torax.o], ['cadera', r.pelvis.o], ['cabeza', r.cabeza.o], ['muslo', V.mezcla(r.caderas[0], r.rodillas[0], 0.5)], ['muslo izq', V.mezcla(r.caderas[1], r.rodillas[1], 0.5)], ['pierna', V.mezcla(r.rodillas[0], r.tobillos[0], 0.5)], ['pierna izq', V.mezcla(r.rodillas[1], r.tobillos[1], 0.5)], ['pie', r.tobillos[0]]].sort((a, b) => V.largo(V.resta(a[1], v)) - V.largo(V.resta(b[1], v)))[0][0]; peor = { d, k, v: v.map((x) => +x.toFixed(2)), r: de[i][0].r, cerca }; } }
    }
    return peor && { id, ...peor, d: Math.round(peor.d * 1000) };
  };
});
const pide = process.argv.slice(2), ids = pide.length ? pide : await p.evaluate(() => window.ids), mal = []; for (let i = 0; i < ids.length; i += 20) mal.push(...(await p.evaluate((l) => l.map(window.mide), ids.slice(i, i + 20))).filter(Boolean));
console.log(ids.length, 'revisados;', mal.length, 'con algo que atraviesa más de 12 mm ·', Math.round((Date.now() - t0) / 1000), 's'); for (const m of mal.sort((a, b) => a.d - b.d)) console.log(m.id.padEnd(28), m.d + ' mm', 'k=' + m.k, m.cerca, 'radio', m.r, m.v.join(',')); await cerrar();
