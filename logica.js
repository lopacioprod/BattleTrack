// Lógica del torneo (no toca la pantalla, solo datos)
const Logica = {
  // Baraja una lista al azar sin modificar la original
  mezclar(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  },

  // Limpia los nombres escritos: quita vacíos, espacios sobrantes y comprueba repetidos
  limpiarNombres(valores) {
    const nombres = [];
    const vistos = new Set();
    for (const valor of valores) {
      const nombre = valor.trim().replace(/\s+/g, ' ');
      if (!nombre) continue;
      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) {
        return { nombres: null, error: 'El nombre «' + nombre + '» está repetido. Cambia uno de los dos.' };
      }
      vistos.add(clave);
      nombres.push(nombre);
    }
    if (nombres.length < 2) {
      return { nombres: null, error: 'Escribe al menos 2 freestylers para empezar.' };
    }
    return { nombres, error: null };
  },

  // Crea una fase con enfrentamientos al azar. Si el número es impar:
  // - sin repesca, el sobrante pasa directo;
  // - con repesca, el sobrante espera y se juega la plaza contra un eliminado.
  crearFase(nombres, repesca) {
    const mezclados = this.mezclar(nombres);
    let pasaDirecto = null;
    let enRepesca = null;
    if (mezclados.length % 2 === 1) {
      const sobrante = mezclados.pop();
      if (repesca) enRepesca = sobrante;
      else pasaDirecto = sobrante;
    }
    const combates = [];
    for (let i = 0; i < mezclados.length; i += 2) {
      combates.push({ a: mezclados[i], b: mezclados[i + 1], ganador: null });
    }
    return { combates, pasaDirecto, enRepesca, esRepesca: false, clasificados: [] };
  },

  // Repesca: el sobrante se enfrenta a un eliminado al azar de la fase que acaba de terminar
  crearRepesca(fase) {
    const eliminados = fase.combates.map((c) => (c.ganador === c.a ? c.b : c.a));
    const elegido = eliminados[Math.floor(Math.random() * eliminados.length)];
    return {
      combates: [{ a: fase.enRepesca, b: elegido, ganador: null }],
      pasaDirecto: null,
      enRepesca: null,
      esRepesca: true,
      clasificados: this.ganadoresDeFase(fase)
    };
  },

  // ¿Todos los combates tienen ganador?
  faseCompleta(fase) {
    return fase.combates.every((c) => c.ganador !== null);
  },

  // ¿Es la final? (un solo combate y nadie pasa directo)
  esFinal(fase) {
    return !fase.esRepesca && fase.combates.length === 1 && fase.pasaDirecto === null && fase.enRepesca === null;
  },

  // Limpia los grupos escritos (1 = individual, 2 = parejas, 3 = tríos).
  // Devuelve equipos [{ nombre, miembros }] o un error.
  limpiarGrupos(grupos, tam, etiqueta) {
    const equipos = [];
    const vistos = new Set();
    for (let i = 0; i < grupos.length; i++) {
      const nombres = grupos[i].map((v) => v.trim().replace(/\s+/g, ' '));
      const rellenos = nombres.filter((n) => n !== '');
      if (rellenos.length === 0) continue;
      if (rellenos.length < tam) {
        return { equipos: null, error: 'Completa los ' + tam + ' nombres de ' + etiqueta + ' ' + (i + 1) + '.' };
      }
      for (const n of rellenos) {
        const clave = n.toLowerCase();
        if (vistos.has(clave)) {
          return { equipos: null, error: 'El nombre «' + n + '» está repetido. Cambia uno de los dos.' };
        }
        vistos.add(clave);
      }
      equipos.push(tam === 1
        ? { nombre: rellenos[0], miembros: [] }
        : { nombre: etiqueta + ' ' + (i + 1), miembros: rellenos });
    }
    if (equipos.length < 2) {
      const que = tam === 1 ? 'freestylers' : (tam === 2 ? 'parejas' : 'tríos');
      return { equipos: null, error: 'Escribe al menos 2 ' + que + ' para empezar.' };
    }
    return { equipos, error: null };
  },

  // Calendario de liga (todos contra todos, método del círculo).
  // Si hay más jornadas que rondas completas, el ciclo se repite.
  crearCalendario(nombres, numJornadas) {
    let lista = this.mezclar(nombres);
    if (lista.length % 2 === 1) lista.push(null);
    const n = lista.length;
    const rondas = [];
    for (let r = 0; r < n - 1; r++) {
      const combates = [];
      let descansa = null;
      for (let i = 0; i < n / 2; i++) {
        const a = lista[i];
        const b = lista[n - 1 - i];
        if (a === null) descansa = b;
        else if (b === null) descansa = a;
        else combates.push({ a, b, resultado: null });
      }
      rondas.push({ combates, descansa });
      lista = [lista[0], lista[n - 1], ...lista.slice(1, n - 1)];
    }
    const jornadas = [];
    for (let j = 0; j < numJornadas; j++) {
      const base = rondas[j % rondas.length];
      jornadas.push({
        combates: base.combates.map((c) => ({ a: c.a, b: c.b, resultado: null })),
        descansa: base.descansa
      });
    }
    return jornadas;
  },

  // Tabla de puntos hasta la jornada "indice" (incluida).
  // Victoria directa 3, réplica ganada 2, derrota 0.
  tablaPuntos(nombres, jornadas, indice) {
    const filas = {};
    nombres.forEach((n) => { filas[n] = { nombre: n, jornada: 0, total: 0, directas: 0 }; });
    for (let j = 0; j <= indice; j++) {
      for (const c of jornadas[j].combates) {
        const r = c.resultado;
        if (!r) continue;
        const puntos = r.replica ? 2 : 3;
        filas[r.ganador].total += puntos;
        if (j === indice) filas[r.ganador].jornada += puntos;
        if (!r.replica) filas[r.ganador].directas++;
      }
    }
    return Object.values(filas).sort((x, y) =>
      y.total - x.total || y.directas - x.directas || x.nombre.localeCompare(y.nombre, 'es'));
  },

  // Quién pasa a la siguiente fase
  ganadoresDeFase(fase) {
    const ganadores = fase.esRepesca ? [...fase.clasificados] : [];
    fase.combates.forEach((c) => ganadores.push(c.ganador));
    if (fase.pasaDirecto !== null) ganadores.push(fase.pasaDirecto);
    return ganadores;
  },

  // Valida la lista de jugadores sueltos [{ nombre, nivel }] para sortear equipos
  limpiarJugadores(filas, tam, etiqueta) {
    const jugadores = [];
    const vistos = new Set();
    for (const f of filas) {
      const nombre = f.nombre.trim().replace(/\s+/g, ' ');
      if (!nombre) continue;
      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) {
        return { jugadores: null, error: 'El nombre «' + nombre + '» está repetido. Cambia uno de los dos.' };
      }
      vistos.add(clave);
      jugadores.push({ nombre, nivel: f.nivel });
    }
    const plural = tam === 2 ? 'parejas' : 'tríos';
    if (jugadores.length < tam * 2) {
      return { jugadores: null, error: 'Escribe al menos ' + tam * 2 + ' freestylers para formar ' + plural + '.' };
    }
    if (jugadores.length % tam !== 0) {
      return { jugadores: null, error: 'Con ' + jugadores.length + ' freestylers no salen ' + plural + ' completos: necesitas un múltiplo de ' + tam + '.' };
    }
    return { jugadores, error: null };
  },

  // Sortea equipos. Con "equilibrar" reparte por nivel (1 a 7) para que sumen lo mismo.
  armarEquipos(jugadores, tam, etiqueta, equilibrar) {
    let grupos;
    if (equilibrar) {
      grupos = this.repartirEquilibrado(jugadores, tam);
    } else {
      const lista = this.mezclar(jugadores);
      grupos = [];
      for (let i = 0; i < lista.length; i += tam) grupos.push(lista.slice(i, i + tam));
    }
    return grupos.map((g, i) => ({
      nombre: etiqueta + ' ' + (i + 1),
      miembros: g.map((j) => j.nombre),
      niveles: g.map((j) => j.nivel),
      total: g.reduce((s, j) => s + j.nivel, 0)
    }));
  },

  // Reparto al azar con la suma de niveles lo más igualada posible:
  // empieza en un sorteo y va intercambiando jugadores entre equipos mientras mejore.
  repartirEquilibrado(jugadores, tam) {
    const nEq = jugadores.length / tam;
    const total = jugadores.reduce((s, j) => s + j.nivel, 0);
    const resto = total % nEq;
    const minimo = resto * (nEq - resto) * nEq; // coste mínimo posible (en enteros)
    const aleatorio = (n) => Math.floor(Math.random() * n);
    let mejor = null;
    let mejorCoste = Infinity;
    for (let intento = 0; intento < 80 && mejorCoste > minimo; intento++) {
      const lista = this.mezclar(jugadores);
      const eq = [];
      for (let i = 0; i < nEq; i++) eq.push(lista.slice(i * tam, (i + 1) * tam));
      const sumas = eq.map((e) => e.reduce((s, j) => s + j.nivel, 0));
      const coste = (t) => (t * nEq - total) ** 2;
      let c = sumas.reduce((s, t) => s + coste(t), 0);
      for (let it = 0; it < 4000 && c > minimo; it++) {
        const e1 = aleatorio(nEq);
        const e2 = aleatorio(nEq);
        if (e1 === e2) continue;
        const i1 = aleatorio(tam);
        const i2 = aleatorio(tam);
        const d = eq[e2][i2].nivel - eq[e1][i1].nivel;
        const nuevo = c - coste(sumas[e1]) - coste(sumas[e2]) + coste(sumas[e1] + d) + coste(sumas[e2] - d);
        if (nuevo <= c) {
          [eq[e1][i1], eq[e2][i2]] = [eq[e2][i2], eq[e1][i1]];
          sumas[e1] += d;
          sumas[e2] -= d;
          c = nuevo;
        }
      }
      if (c < mejorCoste) {
        mejorCoste = c;
        mejor = eq;
      }
    }
    return this.mezclar(mejor);
  }
};

// Permite probar este archivo con Node sin afectar al navegador
if (typeof module !== 'undefined') module.exports = Logica;
