(function () {
  const ORDINALES = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima'];
  const MODALIDADES = {
    individual: { tam: 1, etiqueta: 'Freestyler', titulo: 'Freestylers', plural: 'freestylers' },
    parejas: { tam: 2, etiqueta: 'Pareja', titulo: 'Parejas', plural: 'parejas' },
    trios: { tam: 3, etiqueta: 'Trío', titulo: 'Tríos', plural: 'tríos' }
  };
  const AYUDA_EQUIPOS = {
    manual: 'Tú escribes los nombres de cada equipo.',
    azar: 'Escribes a los freestylers uno a uno y los equipos se sortean al azar.',
    mancos: 'Eliges el nivel de cada freestyler (1 a 7) y los equipos se sortean al azar con la misma suma de nivel.'
  };

  const $ = (id) => document.getElementById(id);
  const pantallas = {};
  ['config', 'nombres', 'equipos', 'torneo', 'liga', 'puntos', 'basedatos', 'freestyler'].forEach(function (id) {
    pantallas[id] = $('pantalla-' + id);
  });

  const listaNombres = $('lista-nombres');
  const errorNombres = $('error-nombres');
  const modal = $('modal-replica');

  let config = null;          // { formato, modalidad, equipos, repesca, jornadas }
  let jugadores = [];         // jugadores sueltos para sortear equipos
  let equiposSorteados = [];
  let miembros = {};          // nombre del equipo -> lista de miembros
  let fase = null;            // torneo
  let numeroFase = 1;
  let liga = null;            // { nombres, jornadas, actual }
  let combateReplica = null;

  function mostrar(nombre) {
    for (const clave in pantallas) {
      if (pantallas[clave]) pantallas[clave].hidden = clave !== nombre;
    }
    window.scrollTo(0, 0);
  }

  // Expone la navegación para freestylers.js
  window.App = { mostrar: mostrar };

  function valor(nombre) {
    return document.querySelector('input[name="' + nombre + '"]:checked').value;
  }

  // ---------- Nombres de equipos ----------
  function ponerNombre(elemento, nombre) {
    elemento.textContent = nombre;
    const lista = miembros[nombre];
    if (lista && lista.length) {
      const pequeno = document.createElement('small');
      pequeno.className = 'miembros';
      pequeno.textContent = lista.join(', ');
      elemento.appendChild(pequeno);
    }
  }

  function textoNombre(nombre) {
    const lista = miembros[nombre];
    return lista && lista.length ? nombre + ' (' + lista.join(', ') + ')' : nombre;
  }

  function crearNombre(nombre, lado, ganador) {
    const span = document.createElement('span');
    span.className = 'nombre ' + lado;
    ponerNombre(span, nombre);
    if (ganador === nombre) span.classList.add('ganador');
    else if (ganador !== null) span.classList.add('perdedor');
    return span;
  }

  function crearVs() {
    const vs = document.createElement('span');
    vs.className = 'vs';
    vs.textContent = 'VS';
    return vs;
  }

  function crearCasilla(nombre, marcada, alCambiar) {
    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    casilla.checked = marcada;
    casilla.setAttribute('aria-label', 'Ganador: ' + nombre);
    casilla.addEventListener('change', function () { alCambiar(casilla.checked); });
    return casilla;
  }

  // ---------- Configuración ----------
  function actualizarConfig() {
    const formato = valor('formato');
    const modalidad = valor('modalidad');
    $('fila-equipos').hidden = modalidad === 'individual';
    $('ayuda-equipos').hidden = modalidad === 'individual';
    $('ayuda-equipos').textContent = AYUDA_EQUIPOS[valor('equipos')];
    $('fila-repesca').hidden = formato === 'liga';
    $('ayuda-repesca').hidden = formato === 'liga';
    $('ayuda-repesca').textContent = valor('repesca') === 'si'
      ? 'Si en una fase sobra uno, espera y se juega la plaza contra un eliminado de esa fase.'
      : 'Si en una fase sobra uno, pasa directo a la siguiente.';
    $('fila-jornadas').hidden = formato !== 'liga';
  }

  // ---------- Historial y Base de Datos de nombres ----------
  const CLAVE_HISTORIAL = 'freestyle.historial';
  const CLAVE_FREESTYLERS = 'freestyle.freestylers';
  const btnBorrar = $('btn-borrar-historial');
  let temporizadorBorrar = null;

  function normalizar(texto) {
    return texto.trim().replace(/\s+/g, ' ');
  }

  function leerHistorial() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL));
      return Array.isArray(guardado)
        ? guardado.filter(function (n) { return typeof n === 'string' && n.trim() !== ''; })
        : [];
    } catch (e) {
      return [];
    }
  }

  // Combina los nombres guardados en la Base de Datos con el historial rápido
  function obtenerNombresDisponibles() {
    const mapa = new Map();
    try {
      const bd = JSON.parse(localStorage.getItem(CLAVE_FREESTYLERS));
      if (Array.isArray(bd)) {
        bd.forEach(function (f) {
          if (f && typeof f.nombre === 'string' && f.nombre.trim()) {
            mapa.set(f.nombre.toLowerCase(), f.nombre);
          }
        });
      }
    } catch (e) {}
    leerHistorial().forEach(function (n) {
      if (!mapa.has(n.toLowerCase())) mapa.set(n.toLowerCase(), n);
    });
    return Array.from(mapa.values());
  }

  function guardarHistorial(nombres) {
    try {
      const mapa = new Map();
      leerHistorial().forEach(function (n) { mapa.set(n.toLowerCase(), n); });
      nombres.forEach(function (n) {
        const limpio = normalizar(n);
        if (limpio) mapa.set(limpio.toLowerCase(), limpio);
      });
      localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(Array.from(mapa.values()).slice(-300)));
    } catch (e) { /* sin almacenamiento disponible */ }
  }

  function actualizarBotonHistorial() {
    clearTimeout(temporizadorBorrar);
    delete btnBorrar.dataset.confirmar;
    btnBorrar.textContent = 'Borrar historial de nombres';
    btnBorrar.hidden = leerHistorial().length === 0;
  }

  function camposTexto() {
    return Array.from(listaNombres.querySelectorAll('input[type="text"]'));
  }

  function nombresEnOtrasCasillas(actual) {
    const usados = new Set();
    camposTexto().forEach(function (campo) {
      const valorCampo = normalizar(campo.value).toLowerCase();
      if (campo !== actual && valorCampo) usados.add(valorCampo);
    });
    return usados;
  }

  function comprobarRepetidos() {
    const cuenta = {};
    camposTexto().forEach(function (campo) {
      const clave = normalizar(campo.value).toLowerCase();
      if (clave) cuenta[clave] = (cuenta[clave] || 0) + 1;
    });
    camposTexto().forEach(function (campo) {
      const clave = normalizar(campo.value).toLowerCase();
      const repetido = clave !== '' && cuenta[clave] > 1;
      const aviso = campo.parentNode.querySelector('.aviso-campo');
      campo.classList.toggle('repetido', repetido);
      campo.setAttribute('aria-invalid', repetido ? 'true' : 'false');
      aviso.hidden = !repetido;
    });
  }

  function cerrarSugerencias() {
    listaNombres.querySelectorAll('.sugerencias').forEach(function (lista) { lista.hidden = true; });
  }

  function abrirSugerencias(input, lista) {
    const historial = obtenerNombresDisponibles().sort(function (a, b) { return a.localeCompare(b, 'es'); });
    if (historial.length === 0) return;

    const escrito = normalizar(input.value).toLowerCase();
    const esDelHistorial = historial.some(function (n) { return n.toLowerCase() === escrito; });
    const filtro = escrito !== '' && !esDelHistorial ? escrito : '';
    const usados = nombresEnOtrasCasillas(input);
    const disponibles = historial.filter(function (n) {
      const clave = n.toLowerCase();
      return !usados.has(clave) && clave.indexOf(filtro) !== -1;
    });

    if (disponibles.length === 0) { lista.hidden = true; return; }

    lista.innerHTML = '';
    function agregarOpcion(texto, clase, alElegir) {
      const li = document.createElement('li');
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.textContent = texto;
      if (clase) boton.className = clase;
      boton.addEventListener('click', alElegir);
      li.appendChild(boton);
      lista.appendChild(li);
    }

    agregarOpcion('Nuevo nombre', 'sugerencia-nuevo', function () {
      if (esDelHistorial) input.value = '';
      comprobarRepetidos();
      input.focus();
      lista.hidden = true;
    });
    disponibles.forEach(function (nombre) {
      agregarOpcion(nombre, '', function () {
        input.value = nombre;
        comprobarRepetidos();
        input.focus();
        lista.hidden = true;
      });
    });
    lista.querySelector('.sugerencia-nuevo').setAttribute('aria-current', 'true');
    lista.hidden = false;
  }

  function crearCampoNombre(placeholder, etiqueta) {
    const contenedor = document.createElement('div');
    contenedor.className = 'campo-nombre';

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 30;
    input.autocomplete = 'off';
    input.dataset.placeholder = placeholder;
    input.placeholder = obtenerNombresDisponibles().length ? 'Escribe o elige un freestyler...' : placeholder;
    input.setAttribute('aria-label', etiqueta);

    const lista = document.createElement('ul');
    lista.className = 'sugerencias';
    lista.setAttribute('aria-label', 'Freestylers guardados');
    lista.hidden = true;

    const aviso = document.createElement('p');
    aviso.className = 'aviso-campo';
    aviso.textContent = 'Este nombre ya está en otra casilla.';
    aviso.hidden = true;

    function abrir() { abrirSugerencias(input, lista); }
    input.addEventListener('focus', abrir);
    input.addEventListener('click', abrir);
    input.addEventListener('input', function () { comprobarRepetidos(); abrir(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') lista.hidden = true; });
    lista.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    contenedor.addEventListener('focusout', function (e) {
      if (!contenedor.contains(e.relatedTarget)) lista.hidden = true;
    });

    contenedor.append(input, lista, aviso);
    return { contenedor: contenedor, input: input };
  }

  // ---------- Pantalla de nombres ----------
  function modoSorteo() {
    return config.modalidad !== 'individual' && config.equipos !== 'manual';
  }

  function agregarGrupo() {
    const m = MODALIDADES[config.modalidad];
    const n = listaNombres.children.length + 1;
    const grupo = document.createElement('div');
    grupo.className = 'grupo';
    if (m.tam > 1) {
      const titulo = document.createElement('p');
      titulo.className = 'grupo-titulo';
      titulo.textContent = m.etiqueta + ' ' + n;
      grupo.appendChild(titulo);
    }
    let primero = null;
    for (let i = 1; i <= m.tam; i++) {
      const campo = crearCampoNombre(
        'Freestyler ' + (m.tam === 1 ? n : i),
        m.tam === 1 ? 'Nombre del freestyler ' + n : 'Freestyler ' + i + ' de ' + m.etiqueta + ' ' + n
      );
      grupo.appendChild(campo.contenedor);
      if (!primero) primero = campo.input;
    }
    listaNombres.appendChild(grupo);
    return primero;
  }

  function agregarJugador() {
    const n = listaNombres.children.length + 1;
    const fila = document.createElement('div');
    fila.className = 'jugador';
    const campo = crearCampoNombre('Freestyler ' + n, 'Nombre del freestyler ' + n);
    fila.appendChild(campo.contenedor);
    if (config.equipos === 'mancos') {
      const nivel = document.createElement('select');
      nivel.setAttribute('aria-label', 'Nivel del freestyler ' + n);
      for (let i = 1; i <= 7; i++) {
        const opcion = document.createElement('option');
        opcion.value = String(i);
        opcion.textContent = 'Nivel ' + i;
        if (i === 4) opcion.selected = true;
        nivel.appendChild(opcion);
      }
      fila.appendChild(nivel);
    }
    listaNombres.appendChild(fila);
    return campo.input;
  }

  function agregarEntrada() {
    return modoSorteo() ? agregarJugador() : agregarGrupo();
  }

  function prepararNombres() {
    const m = MODALIDADES[config.modalidad];
    errorNombres.textContent = '';
    listaNombres.innerHTML = '';
    actualizarBotonHistorial();
    if (modoSorteo()) {
      $('titulo-nombres').textContent = 'Freestylers';
      $('texto-nombres').textContent = config.equipos === 'mancos'
        ? 'Escribe a todos, elige su nivel de 1 a 7 y las ' + m.plural + ' se sortean con la misma suma de nivel. Pulsa + para añadir más.'
        : 'Escribe a todos los freestylers y las ' + m.plural + ' se sortean al azar. Pulsa + para añadir más.';
      $('btn-crear').textContent = 'Sortear equipos';
      for (let i = 0; i < m.tam * 2; i++) agregarJugador();
    } else {
      $('titulo-nombres').textContent = m.titulo;
      $('texto-nombres').textContent = m.tam === 1
        ? 'Escribe el nombre de cada participante. Pulsa + para añadir más.'
        : 'Escribe los ' + m.tam + ' nombres de cada ' + m.etiqueta.toLowerCase() + '. Pulsa + para añadir más.';
      $('btn-crear').textContent = config.formato === 'liga' ? 'Crear liga' : 'Crear torneo';
      for (let i = 0; i < 3; i++) agregarGrupo();
    }
  }

  // ---------- Equipos sorteados ----------
  function sortear() {
    const m = MODALIDADES[config.modalidad];
    equiposSorteados = Logica.armarEquipos(jugadores, m.tam, m.etiqueta, config.equipos === 'mancos');
    const lista = $('lista-equipos');
    lista.innerHTML = '';
    equiposSorteados.forEach(function (e) {
      const li = document.createElement('li');
      li.className = 'equipo';
      const titulo = document.createElement('p');
      titulo.className = 'grupo-titulo';
      titulo.textContent = e.nombre;
      li.appendChild(titulo);
      e.miembros.forEach(function (nombre, i) {
        const p = document.createElement('p');
        p.textContent = config.equipos === 'mancos' ? nombre + ' (nivel ' + e.niveles[i] + ')' : nombre;
        li.appendChild(p);
      });
      if (config.equipos === 'mancos') {
        const total = document.createElement('p');
        total.className = 'total';
        total.textContent = 'Nivel total: ' + e.total;
        li.appendChild(total);
      }
      lista.appendChild(li);
    });
    $('texto-equipos').textContent = config.equipos === 'mancos'
      ? 'Cada equipo suma un nivel parecido. Si no te convence, vuelve a sortear.'
      : 'Si no te convence, vuelve a sortear.';
  }

  // ---------- Empezar la competición ----------
  function empezar(equipos) {
    miembros = {};
    equipos.forEach(function (e) { miembros[e.nombre] = e.miembros; });
    const nombres = equipos.map(function (e) { return e.nombre; });
    if (config.formato === 'torneo') {
      numeroFase = 1;
      fase = Logica.crearFase(nombres, config.repesca);
      mostrar('torneo');
      renderFase();
    } else {
      liga = { nombres: nombres, jornadas: Logica.crearCalendario(nombres, config.jornadas), actual: 0 };
      mostrar('liga');
      renderLiga();
    }
  }

  // ---------- Torneo ----------
  function tituloFase(esFinal) {
    if (fase.esRepesca) return 'Repesca';
    if (esFinal) return 'Final';
    const ordinal = ORDINALES[numeroFase - 1];
    return ordinal ? ordinal + ' jornada' : 'Jornada ' + numeroFase;
  }

  function crearTarjeta(combate) {
    const li = document.createElement('li');
    li.className = 'combate';
    function alCambiar(nombre) {
      return function (marcada) {
        combate.ganador = marcada ? nombre : null;
        renderFase();
      };
    }
    li.append(
      crearCasilla(combate.a, combate.ganador === combate.a, alCambiar(combate.a)),
      crearNombre(combate.a, 'izq', combate.ganador),
      crearVs(),
      crearNombre(combate.b, 'der', combate.ganador),
      crearCasilla(combate.b, combate.ganador === combate.b, alCambiar(combate.b))
    );
    return li;
  }

  function renderFase() {
    const esFinal = Logica.esFinal(fase);
    const completa = Logica.faseCompleta(fase);
    const lista = $('lista-combates');

    $('titulo-fase').textContent = tituloFase(esFinal);
    lista.innerHTML = '';
    fase.combates.forEach(function (c) { lista.appendChild(crearTarjeta(c)); });

    if (fase.pasaDirecto !== null) {
      const li = document.createElement('li');
      li.className = 'combate directo';
      li.textContent = textoNombre(fase.pasaDirecto) + ' pasa directo a la siguiente fase';
      lista.appendChild(li);
    }
    if (fase.enRepesca !== null) {
      const li = document.createElement('li');
      li.className = 'combate directo';
      li.textContent = textoNombre(fase.enRepesca) + ' espera en la repesca y se jugará la plaza contra un eliminado de esta fase';
      lista.appendChild(li);
    }

    const decididos = fase.combates.filter(function (c) { return c.ganador !== null; }).length;
    const cuenta = decididos + ' de ' + fase.combates.length + ' combates decididos';
    $('progreso').textContent = fase.esRepesca
      ? 'El que esperaba se juega la plaza contra un eliminado al azar. ' + cuenta
      : cuenta;

    $('btn-pasar').hidden = esFinal;
    $('btn-pasar').disabled = !completa;

    $('caja-ganador').hidden = !(esFinal && completa);
    if (esFinal && completa) {
      const ganador = fase.combates[0].ganador;
      $('nombre-ganador').textContent = ganador;
      $('miembros-ganador').textContent = (miembros[ganador] || []).join(', ');
    }
  }

  // ---------- Liga ----------
  function crearTarjetaLiga(combate) {
    const r = combate.resultado;
    const ganador = r ? r.ganador : null;
    const li = document.createElement('li');
    li.className = 'combate';

    function directa(nombre) {
      return function (marcada) {
        combate.resultado = marcada ? { ganador: nombre, replica: false } : null;
        renderLiga();
      };
    }

    const centro = document.createElement('div');
    centro.className = 'centro';
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'replica' + (r && r.replica ? ' hecha' : '');
    boton.textContent = 'Réplica';
    boton.addEventListener('click', function () { abrirModal(combate); });
    centro.append(crearVs(), boton);

    li.append(
      crearCasilla(combate.a, !!r && !r.replica && ganador === combate.a, directa(combate.a)),
      crearNombre(combate.a, 'izq', ganador),
      centro,
      crearNombre(combate.b, 'der', ganador),
      crearCasilla(combate.b, !!r && !r.replica && ganador === combate.b, directa(combate.b))
    );
    return li;
  }

  function renderLiga() {
    const jornada = liga.jornadas[liga.actual];
    const lista = $('lista-liga');
    $('titulo-liga').textContent = 'Jornada ' + (liga.actual + 1) + ' de ' + liga.jornadas.length;
    lista.innerHTML = '';
    jornada.combates.forEach(function (c) { lista.appendChild(crearTarjetaLiga(c)); });

    if (jornada.descansa !== null) {
      const li = document.createElement('li');
      li.className = 'combate directo';
      li.textContent = textoNombre(jornada.descansa) + ' descansa esta jornada';
      lista.appendChild(li);
    }

    const decididos = jornada.combates.filter(function (c) { return c.resultado !== null; }).length;
    $('progreso-liga').textContent = decididos + ' de ' + jornada.combates.length + ' combates decididos';
    $('btn-puntos').disabled = decididos !== jornada.combates.length;
  }

  function abrirModal(combate) {
    combateReplica = combate;
    $('replica-a').textContent = textoNombre(combate.a);
    $('replica-b').textContent = textoNombre(combate.b);
    modal.hidden = false;
    $('replica-a').focus();
  }

  function cerrarModal() {
    modal.hidden = true;
    combateReplica = null;
  }

  function elegirReplica(nombre) {
    if (!combateReplica) return;
    combateReplica.resultado = { ganador: nombre, replica: true };
    cerrarModal();
    renderLiga();
  }

  function mostrarPuntos() {
    const indice = liga.actual;
    const ultima = indice === liga.jornadas.length - 1;
    const filas = Logica.tablaPuntos(liga.nombres, liga.jornadas, indice);
    const cuerpo = $('cuerpo-tabla');

    $('titulo-puntos').textContent = 'Puntuación de la jornada ' + (indice + 1);
    cuerpo.innerHTML = '';
    filas.forEach(function (f, i) {
      const tr = document.createElement('tr');
      if (i === 0) tr.className = 'lider';
      const pos = document.createElement('td');
      pos.className = 'num';
      pos.textContent = String(i + 1);
      const nombre = document.createElement('td');
      ponerNombre(nombre, f.nombre);
      const jornada = document.createElement('td');
      jornada.className = 'num';
      jornada.textContent = '+' + f.jornada;
      const total = document.createElement('td');
      total.className = 'num';
      total.textContent = String(f.total);
      tr.append(pos, nombre, jornada, total);
      cuerpo.appendChild(tr);
    });

    $('btn-siguiente').hidden = ultima;
    $('caja-campeon').hidden = !ultima;
    if (ultima) {
      const lideres = filas.filter(function (f) {
        return f.total === filas[0].total && f.directas === filas[0].directas;
      });
      $('titulo-campeon').textContent = lideres.length > 1 ? 'Empate en cabeza' : '¡Ganador!';
      $('nombre-campeon').textContent = lideres.map(function (l) { return l.nombre; }).join(' y ');
      $('miembros-campeon').textContent = lideres.length === 1 ? (miembros[lideres[0].nombre] || []).join(', ') : '';
    }
    mostrar('puntos');
  }

  // ---------- Botones ----------
  pantallas.config.addEventListener('change', actualizarConfig);

  $('btn-config').addEventListener('click', function () {
    const formato = valor('formato');
    const modalidad = valor('modalidad');
    let jornadas = 0;
    if (formato === 'liga') {
      jornadas = parseInt($('num-jornadas').value, 10);
      if (!(jornadas >= 1 && jornadas <= 30)) {
        $('error-config').textContent = 'Elige entre 1 y 30 jornadas.';
        return;
      }
    }
    $('error-config').textContent = '';
    config = {
      formato: formato,
      modalidad: modalidad,
      equipos: modalidad === 'individual' ? 'manual' : valor('equipos'),
      repesca: formato === 'torneo' && valor('repesca') === 'si',
      jornadas: jornadas
    };
    prepararNombres();
    mostrar('nombres');
  });

  $('btn-mas').addEventListener('click', function () { agregarEntrada().focus(); });
  $('btn-volver').addEventListener('click', function () { mostrar('config'); });

  $('btn-crear').addEventListener('click', function () {
    const m = MODALIDADES[config.modalidad];
    if (modoSorteo()) {
      const filas = Array.from(listaNombres.children).map(function (fila) {
        const select = fila.querySelector('select');
        return { nombre: fila.querySelector('input').value, nivel: select ? parseInt(select.value, 10) : 4 };
      });
      const r = Logica.limpiarJugadores(filas, m.tam, m.etiqueta);
      if (r.error) { errorNombres.textContent = r.error; return; }
      errorNombres.textContent = '';
      guardarHistorial(r.jugadores.map(function (x) { return x.nombre; }));
      jugadores = r.jugadores;
      sortear();
      mostrar('equipos');
      return;
    }
    const grupos = Array.from(listaNombres.children).map(function (g) {
      return Array.from(g.querySelectorAll('input')).map(function (i) { return i.value; });
    });
    const r = Logica.limpiarGrupos(grupos, m.tam, m.etiqueta);
    if (r.error) { errorNombres.textContent = r.error; return; }
    errorNombres.textContent = '';
    guardarHistorial(r.equipos.reduce(function (todos, e) {
      return todos.concat(e.miembros.length ? e.miembros : [e.nombre]);
    }, []));
    empezar(r.equipos);
  });

  $('btn-sortear').addEventListener('click', sortear);
  $('btn-empezar').addEventListener('click', function () { empezar(equiposSorteados); });
  $('btn-volver-equipos').addEventListener('click', function () { mostrar('nombres'); });

  $('btn-pasar').addEventListener('click', function () {
    if (!Logica.faseCompleta(fase)) return;
    if (fase.enRepesca !== null) {
      fase = Logica.crearRepesca(fase);
    } else {
      fase = Logica.crearFase(Logica.ganadoresDeFase(fase), config.repesca);
      numeroFase++;
    }
    renderFase();
    window.scrollTo(0, 0);
  });

  $('btn-puntos').addEventListener('click', mostrarPuntos);
  $('btn-revisar').addEventListener('click', function () { mostrar('liga'); renderLiga(); });
  $('btn-siguiente').addEventListener('click', function () {
    liga.actual++;
    mostrar('liga');
    renderLiga();
  });

  $('replica-a').addEventListener('click', function () { if (combateReplica) elegirReplica(combateReplica.a); });
  $('replica-b').addEventListener('click', function () { if (combateReplica) elegirReplica(combateReplica.b); });
  $('replica-cancelar').addEventListener('click', cerrarModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) cerrarModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) cerrarModal(); });

  function nuevo() { mostrar('config'); }
  $('btn-nuevo').addEventListener('click', nuevo);
  $('btn-nuevo-liga').addEventListener('click', nuevo);

  // ---------- Perfil y redes ----------
  const perfil = $('perfil');
  const menuPerfil = $('menu-perfil');
  const btnPerfil = $('btn-perfil');

  function abrirPerfil(abrir) {
    menuPerfil.hidden = !abrir;
    btnPerfil.setAttribute('aria-expanded', String(abrir));
  }

  btnPerfil.addEventListener('click', function () {
    abrirPerfil(menuPerfil.hidden);
  });
  document.addEventListener('click', function (e) { if (!perfil.contains(e.target)) abrirPerfil(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') abrirPerfil(false); });

  btnBorrar.addEventListener('click', function () {
    if (!btnBorrar.dataset.confirmar) {
      btnBorrar.dataset.confirmar = '1';
      btnBorrar.textContent = 'Pulsa otra vez para borrar el historial';
      temporizadorBorrar = setTimeout(actualizarBotonHistorial, 4000);
      return;
    }
    try { localStorage.removeItem(CLAVE_HISTORIAL); } catch (e) {}
    camposTexto().forEach(function (campo) {
      campo.placeholder = obtenerNombresDisponibles().length ? 'Escribe o elige un freestyler...' : campo.dataset.placeholder;
    });
    cerrarSugerencias();
    actualizarBotonHistorial();
  });
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('.campo-nombre')) cerrarSugerencias();
  });

  actualizarConfig();
})();