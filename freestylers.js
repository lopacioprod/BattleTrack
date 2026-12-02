// Ajustes, modo claro/oscuro y base de datos de freestylers
(function () {
  const ESTILOS = ['Metriquero', 'Agresivo', 'Libre', 'Flow', 'Humor'];
  const CLAVE_FREESTYLERS = 'freestyle.freestylers';
  const CLAVE_PLAZAS = 'freestyle.plazas';
  const CLAVE_TEMA = 'freestyle.tema';
  const NUEVA_PLAZA = '__nueva';

  const $ = (id) => document.getElementById(id);

  let freestylers = leerLista(CLAVE_FREESTYLERS);
  let plazas = leerLista(CLAVE_PLAZAS);
  let editando = null;      // id del freestyler que se edita (null = nuevo)
  let fotoActual = '';
  let estiloActual = '';
  let temporizadorEliminar = null;

  // ---------- Almacenamiento ----------
  function leerLista(clave) {
    try {
      const datos = JSON.parse(localStorage.getItem(clave));
      return Array.isArray(datos) ? datos : [];
    } catch (e) {
      return [];
    }
  }

  function guardarLista(clave, lista) {
    try {
      localStorage.setItem(clave, JSON.stringify(lista));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizar(texto) {
    return texto.trim().replace(/\s+/g, ' ');
  }

  function ordenarTexto(a, b) {
    return a.localeCompare(b, 'es', { sensitivity: 'base' });
  }

  // ---------- Modo claro / oscuro ----------
  const btnTema = $('btn-tema');

  function aplicarTema(tema) {
    document.documentElement.setAttribute('data-tema', tema);
    btnTema.setAttribute('aria-checked', String(tema === 'oscuro'));
    try { localStorage.setItem(CLAVE_TEMA, tema); } catch (e) { /* sin almacenamiento */ }
  }

  btnTema.setAttribute('aria-checked', String(document.documentElement.getAttribute('data-tema') === 'oscuro'));
  btnTema.addEventListener('click', function () {
    aplicarTema(document.documentElement.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro');
  });

  // ---------- Menú de ajustes ----------
  const ajustes = $('ajustes');
  const menuAjustes = $('menu-ajustes');
  const btnAjustes = $('btn-ajustes');

  function abrirAjustes(abrir) {
    menuAjustes.hidden = !abrir;
    btnAjustes.setAttribute('aria-expanded', String(abrir));
  }

  btnAjustes.addEventListener('click', function () { abrirAjustes(menuAjustes.hidden); });
  document.addEventListener('click', function (e) { if (!ajustes.contains(e.target)) abrirAjustes(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menuAjustes.hidden) {
      abrirAjustes(false);
      btnAjustes.focus();
    }
  });
  $('ajuste-basedatos').addEventListener('click', function () {
    abrirAjustes(false);
    abrirBaseDatos();
  });

  // ---------- Base de datos: lista y filtros ----------
  const filtroNombre = $('filtro-nombre');
  const filtroEstilo = $('filtro-estilo');
  const filtroPlaza = $('filtro-plaza');
  const filtroOrden = $('filtro-orden');

  function rellenarFiltros() {
    const estiloElegido = filtroEstilo.value;
    const plazaElegida = filtroPlaza.value;

    filtroEstilo.innerHTML = '';
    filtroEstilo.appendChild(new Option('Todos los estilos', ''));
    ESTILOS.forEach(function (e) { filtroEstilo.appendChild(new Option(e, e)); });
    filtroEstilo.value = estiloElegido;

    filtroPlaza.innerHTML = '';
    filtroPlaza.appendChild(new Option('Todos los parques', ''));
    plazas.slice().sort(ordenarTexto).forEach(function (p) { filtroPlaza.appendChild(new Option(p, p)); });
    filtroPlaza.value = plazaElegida;
    if (filtroPlaza.value !== plazaElegida) filtroPlaza.value = '';
  }

  const ICONO_EDITAR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>';
  const ICONO_BORRAR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';

  function crearBoton(clase, etiqueta, contenido, esHtml) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    if (etiqueta) boton.setAttribute('aria-label', etiqueta);
    if (esHtml) boton.innerHTML = contenido;
    else boton.textContent = contenido;
    return boton;
  }

  // Elimina un freestyler directamente desde la lista
  function eliminarDesdeLista(id) {
    const nuevaLista = freestylers.filter(function (x) { return x.id !== id; });
    if (!guardarLista(CLAVE_FREESTYLERS, nuevaLista)) {
      $('resumen-bd').textContent = 'No se ha podido eliminar: el navegador bloquea el almacenamiento.';
      return;
    }
    freestylers = nuevaLista;
    renderBaseDatos();
  }

  // Botones de cada fila: editar, eliminar y, al eliminar, confirmación
  function dibujarAcciones(f, fila, acciones, confirmando) {
    acciones.innerHTML = '';
    fila.classList.toggle('confirmando', confirmando);
    if (confirmando) {
      const cancelar = crearBoton('fs-mini', '', 'Cancelar', false);
      const borrar = crearBoton('fs-mini peligro', 'Confirmar: eliminar a ' + f.nombre, 'Eliminar', false);
      cancelar.addEventListener('click', function () { dibujarAcciones(f, fila, acciones, false); });
      borrar.addEventListener('click', function () { eliminarDesdeLista(f.id); });
      acciones.append(cancelar, borrar);
      return;
    }
    const editar = crearBoton('fs-icono', 'Editar a ' + f.nombre, ICONO_EDITAR, true);
    const borrar = crearBoton('fs-icono peligro', 'Eliminar a ' + f.nombre, ICONO_BORRAR, true);
    editar.title = 'Editar';
    borrar.title = 'Eliminar';
    editar.addEventListener('click', function () { abrirFormulario(f.id); });
    borrar.addEventListener('click', function () { dibujarAcciones(f, fila, acciones, true); });
    acciones.append(editar, borrar);
  }

  function crearFila(f) {
    const li = document.createElement('li');
    li.className = 'fs-fila';

    // Zona principal: al tocarla se abre la ficha para editarla
    const principal = crearBoton('fs-principal', 'Abrir la ficha de ' + f.nombre, '', false);

    if (f.foto) {
      const img = document.createElement('img');
      img.className = 'fs-avatar';
      img.src = f.foto;
      img.alt = '';
      principal.appendChild(img);
    } else {
      const inicial = document.createElement('span');
      inicial.className = 'fs-avatar';
      inicial.textContent = f.nombre.charAt(0).toUpperCase();
      principal.appendChild(inicial);
    }

    const info = document.createElement('span');
    info.className = 'fs-info';
    const nombre = document.createElement('span');
    nombre.className = 'fs-nombre';
    nombre.textContent = f.nombre;
    info.appendChild(nombre);

    if (f.estilo || f.plaza) {
      const etiquetas = document.createElement('span');
      etiquetas.className = 'fs-etiquetas';
      if (f.estilo) {
        const chip = document.createElement('span');
        chip.className = 'etiqueta-chip';
        chip.textContent = f.estilo;
        etiquetas.appendChild(chip);
      }
      if (f.plaza) {
        const chip = document.createElement('span');
        chip.className = 'etiqueta-chip plaza';
        chip.textContent = f.plaza;
        etiquetas.appendChild(chip);
      }
      info.appendChild(etiquetas);
    }
    principal.appendChild(info);
    principal.addEventListener('click', function () { abrirFormulario(f.id); });
    li.appendChild(principal);

    const acciones = document.createElement('div');
    acciones.className = 'fs-acciones';
    li.appendChild(acciones);
    dibujarAcciones(f, li, acciones, false);
    return li;
  }

  function renderBaseDatos() {
    const texto = normalizar(filtroNombre.value).toLowerCase();
    const estilo = filtroEstilo.value;
    const plaza = filtroPlaza.value;
    const orden = filtroOrden.value;

    const lista = freestylers.filter(function (f) {
      return (!texto || f.nombre.toLowerCase().indexOf(texto) !== -1) &&
        (!estilo || f.estilo === estilo) &&
        (!plaza || f.plaza === plaza);
    });

    if (orden === 'recientes') lista.sort(function (a, b) { return b.creado - a.creado; });
    else lista.sort(function (a, b) { return ordenarTexto(a.nombre, b.nombre); });
    if (orden === 'za') lista.reverse();

    const contenedor = $('lista-freestylers');
    contenedor.innerHTML = '';
    lista.forEach(function (f) { contenedor.appendChild(crearFila(f)); });

    if (lista.length === 0) {
      const vacio = document.createElement('li');
      vacio.className = 'vacio';
      vacio.textContent = freestylers.length === 0
        ? 'Todavía no hay freestylers. Pulsa + para añadir el primero.'
        : 'Ningún freestyler coincide con los filtros.';
      contenedor.appendChild(vacio);
    }

    $('resumen-bd').textContent = freestylers.length === 1
      ? '1 freestyler guardado'
      : freestylers.length + ' freestylers guardados';
  }

  function abrirBaseDatos() {
    rellenarFiltros();
    renderBaseDatos();
    App.mostrar('basedatos');
  }

  [filtroNombre].forEach(function (c) { c.addEventListener('input', renderBaseDatos); });
  [filtroEstilo, filtroPlaza, filtroOrden].forEach(function (c) { c.addEventListener('change', renderBaseDatos); });
  $('btn-volver-bd').addEventListener('click', function () { App.mostrar('config'); });
  $('btn-nuevo-freestyler').addEventListener('click', function () { abrirFormulario(null); });

  // ---------- Formulario de freestyler ----------
  const campoNombre = $('campo-nombre-fs');
  const campoPlaza = $('campo-plaza');
  const campoPlazaNueva = $('campo-plaza-nueva');
  const errorFs = $('error-freestyler');
  const btnEliminar = $('btn-eliminar-fs');

  function actualizarFoto() {
    $('foto-vista').hidden = !fotoActual;
    $('foto-vista').src = fotoActual || '';
    $('foto-vacia').style.display = fotoActual ? 'none' : '';
    $('texto-foto').textContent = fotoActual ? 'Cambiar foto' : 'Añadir foto';
    $('btn-quitar-foto').hidden = !fotoActual;
  }

  function dibujarChips() {
    const cont = $('chips-estilo');
    cont.innerHTML = '';
    ESTILOS.forEach(function (estilo) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = estilo;
      chip.setAttribute('aria-pressed', String(estiloActual === estilo));
      chip.addEventListener('click', function () {
        estiloActual = estiloActual === estilo ? '' : estilo;
        dibujarChips();
      });
      cont.appendChild(chip);
    });
  }

  function rellenarPlazas(seleccion) {
    campoPlaza.innerHTML = '';
    campoPlaza.appendChild(new Option('Sin parque', ''));
    plazas.slice().sort(ordenarTexto).forEach(function (p) { campoPlaza.appendChild(new Option(p, p)); });
    campoPlaza.appendChild(new Option('+ Añadir parque nuevo', NUEVA_PLAZA));
    campoPlaza.value = seleccion;
    if (campoPlaza.value !== seleccion) campoPlaza.value = '';
    campoPlazaNueva.hidden = campoPlaza.value !== NUEVA_PLAZA;
  }

  function abrirFormulario(id) {
    const f = id ? freestylers.find(function (x) { return x.id === id; }) : null;
    editando = f ? f.id : null;
    fotoActual = f ? f.foto : '';
    estiloActual = f ? f.estilo : '';
    campoNombre.value = f ? f.nombre : '';
    campoPlazaNueva.value = '';
    errorFs.textContent = '';
    $('titulo-freestyler').textContent = f ? 'Editar freestyler' : 'Nuevo freestyler';
    clearTimeout(temporizadorEliminar);
    btnEliminar.textContent = 'Eliminar freestyler';
    btnEliminar.hidden = !f;
    rellenarPlazas(f ? f.plaza : '');
    dibujarChips();
    actualizarFoto();
    App.mostrar('freestyler');
  }

  // Recorta la foto al centro, la reduce a 192x192 y la guarda como texto
  function procesarFoto(archivo) {
    return new Promise(function (resolver, rechazar) {
      const lector = new FileReader();
      lector.onerror = rechazar;
      lector.onload = function () {
        const img = new Image();
        img.onerror = rechazar;
        img.onload = function () {
          const lado = Math.min(img.width, img.height);
          const lienzo = document.createElement('canvas');
          lienzo.width = 192;
          lienzo.height = 192;
          lienzo.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 192, 192);
          resolver(lienzo.toDataURL('image/jpeg', 0.82));
        };
        img.src = lector.result;
      };
      lector.readAsDataURL(archivo);
    });
  }

  $('archivo-foto').addEventListener('change', function (e) {
    const archivo = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    procesarFoto(archivo).then(function (url) {
      fotoActual = url;
      errorFs.textContent = '';
      actualizarFoto();
    }).catch(function () {
      errorFs.textContent = 'No se ha podido leer esa imagen. Prueba con otra.';
    });
  });

  $('btn-quitar-foto').addEventListener('click', function () {
    fotoActual = '';
    actualizarFoto();
  });

  campoPlaza.addEventListener('change', function () {
    campoPlazaNueva.hidden = campoPlaza.value !== NUEVA_PLAZA;
    if (!campoPlazaNueva.hidden) campoPlazaNueva.focus();
  });

  $('btn-guardar-fs').addEventListener('click', function () {
    const nombre = normalizar(campoNombre.value);
    if (!nombre) {
      errorFs.textContent = 'El nombre es obligatorio.';
      campoNombre.focus();
      return;
    }
    const repetido = freestylers.some(function (f) {
      return f.id !== editando && f.nombre.toLowerCase() === nombre.toLowerCase();
    });
    if (repetido) {
      errorFs.textContent = 'Ya hay un freestyler con el nombre «' + nombre + '».';
      campoNombre.focus();
      return;
    }

    let plaza = campoPlaza.value;
    let nuevasPlazas = plazas;
    if (plaza === NUEVA_PLAZA) {
      const escrita = normalizar(campoPlazaNueva.value);
      if (!escrita) {
        errorFs.textContent = 'Escribe el nombre del parque nuevo o elige otro de la lista.';
        campoPlazaNueva.focus();
        return;
      }
      const existente = plazas.find(function (p) { return p.toLowerCase() === escrita.toLowerCase(); });
      plaza = existente || escrita;
      if (!existente) nuevasPlazas = plazas.concat(escrita);
    }

    let nuevaLista;
    if (editando) {
      nuevaLista = freestylers.map(function (f) {
        return f.id === editando ? { id: f.id, nombre: nombre, estilo: estiloActual, plaza: plaza, foto: fotoActual, creado: f.creado } : f;
      });
    } else {
      nuevaLista = freestylers.concat({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        nombre: nombre,
        estilo: estiloActual,
        plaza: plaza,
        foto: fotoActual,
        creado: Date.now()
      });
    }

    if (!guardarLista(CLAVE_FREESTYLERS, nuevaLista) || !guardarLista(CLAVE_PLAZAS, nuevasPlazas)) {
      errorFs.textContent = 'No se ha podido guardar: no hay espacio o el navegador bloquea el almacenamiento.';
      return;
    }
    freestylers = nuevaLista;
    plazas = nuevasPlazas;
    abrirBaseDatos();
  });

  $('btn-cancelar-fs').addEventListener('click', abrirBaseDatos);

  btnEliminar.addEventListener('click', function () {
    if (!btnEliminar.dataset.confirmar) {
      btnEliminar.dataset.confirmar = '1';
      btnEliminar.textContent = 'Pulsa otra vez para eliminarlo';
      temporizadorEliminar = setTimeout(function () {
        delete btnEliminar.dataset.confirmar;
        btnEliminar.textContent = 'Eliminar freestyler';
      }, 4000);
      return;
    }
    clearTimeout(temporizadorEliminar);
    delete btnEliminar.dataset.confirmar;
    const nuevaLista = freestylers.filter(function (f) { return f.id !== editando; });
    if (!guardarLista(CLAVE_FREESTYLERS, nuevaLista)) {
      errorFs.textContent = 'No se ha podido eliminar: el navegador bloquea el almacenamiento.';
      return;
    }
    freestylers = nuevaLista;
    abrirBaseDatos();
  });
})();
