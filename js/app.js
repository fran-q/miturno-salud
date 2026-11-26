/* ==========================================================
   MiTurno Salud · app.js
   Comportamiento de cada pantalla (usa datos.js)
   ========================================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const parametros = new URLSearchParams(location.search);

/* ---------- Piezas comunes ---------- */

// Escribe cada dato en el elemento con data-campo="nombre"
function completar(datos) {
  $$("[data-campo]").forEach((elemento) => {
    const valor = datos[elemento.dataset.campo];
    if (valor !== undefined) elemento.textContent = valor;
  });
}

const sinAcentos = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const aClave = (texto) => sinAcentos(texto).replace(/ /g, "-");
const textoFranjas = (prof) => prof.franjas.map((f) => FRANJAS[f].nombre.toLowerCase()).join(" y ");
const insigniaHTML = ([texto, color]) => `<span class="insignia insignia--${color}">${texto}</span>`;

// Hoja de calendario
function hojaHTML(iso) {
  const p = partesFecha(iso);
  return `<div class="hoja"><span>${p.dia}</span><strong>${p.numero}</strong><span>${p.mes}</span></div>`;
}

// Profesional, fecha y lugar del turno
function mostrarTurno(turno) {
  const prof = PROFESIONALES[turno.profesionalId];
  completar({
    profesional: prof.nombre,
    especialidad: `${prof.especialidad} · ${prof.matricula}`,
    atiende: `Atiende por la ${textoFranjas(prof)}`,
    lugar: `${SEDE.nombre} · Consultorio ${prof.consultorio}`,
    direccion: SEDE.direccion,
  });
  if (turno.fecha) completar({ fecha: fechaLarga(turno.fecha), hora: `${turno.hora} h` });
  $$("[data-hoja]").forEach((lugar) => (lugar.innerHTML = turno.fecha ? hojaHTML(turno.fecha) : ""));
}

// Datos del paciente
function mostrarPaciente(p) {
  const afiliado = p.afiliado && p.obraSocial !== "particular" ? ` · N.º ${p.afiliado}` : "";
  completar({
    "paciente-nombre": `${p.nombre} ${p.apellido}`,
    "paciente-dni": Number(p.dni).toLocaleString("es-AR"),
    "paciente-nacimiento": p.nacimiento.split("-").reverse().join("/"),
    "paciente-email": p.email,
    "paciente-telefono": p.telefono,
    "paciente-cobertura": OBRAS_SOCIALES[p.obraSocial] + afiliado,
    "paciente-motivo": p.motivo || "Sin detalle",
  });
}

// Mensaje cuando no hay nada para mostrar
function mostrarVacio() {
  $("[data-contenido]").hidden = true;
  $("[data-vacio]").hidden = false;
}

// Sin reserva en curso, vuelve a Buscar
function exigirReserva() {
  const reserva = leerReserva();
  if (reserva.fecha) return reserva;
  location.replace("buscar.html?sin-reserva");
}

/* ---------- Cuenta del paciente ---------- */

// Página actual, para volver a ella después de ingresar
const paginaActual = () => location.pathname.split("/").pop() + location.search;

// Sin sesión, va a Ingresar y después vuelve a esta página
function exigirSesion() {
  const paciente = leerSesion();
  if (paciente) return paciente;
  location.replace(`ingresar.html?volver=${encodeURIComponent(paginaActual())}`);
}

// Adónde ir después de ingresar (solo páginas de la app)
function destino() {
  const volver = parametros.get("volver") || "";
  return /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(volver) ? volver : "mis-turnos.html";
}

// Menú: "Ingresar" cambia a "Salir" con la sesión abierta
function mostrarCuenta() {
  const enlace = $("[data-cuenta]");
  const paciente = leerSesion();
  if (!enlace || !paciente) return;
  enlace.textContent = "Salir";
  enlace.href = "index.html";
  enlace.title = `Salir de la cuenta de ${paciente.nombre} ${paciente.apellido}`;
  enlace.removeAttribute("aria-current");
  enlace.addEventListener("click", () => {
    cerrarSesion();
    borrarReserva();
  });
}

// Error propio en un campo: se ve en rojo con su mensaje y se borra al escribir
function marcarError(campo, mensaje) {
  const error = campo.parentElement.querySelector(".error");
  const original = error.textContent;
  error.textContent = mensaje;
  campo.setCustomValidity(mensaje);
  campo.focus();
  campo.addEventListener("input", () => {
    campo.setCustomValidity("");
    error.textContent = original;
  }, { once: true });
}

// Casilla "Mostrar contraseña"
function verClave(form) {
  form.querySelector("[data-ver-clave]").addEventListener("change", (evento) => {
    form.querySelectorAll("[type=password], [data-clave]").forEach((campo) => {
      campo.dataset.clave = "";
      campo.type = evento.target.checked ? "text" : "password";
    });
  });
}

// Panel lateral: día y horario elegidos
function mostrarEleccion(fecha, hora) {
  const dia = $("#elegido-fecha");
  const horario = $("#elegido-hora");
  dia.textContent = fecha ? fechaLarga(fecha) : "Elegí un día";
  horario.textContent = hora ? `${hora} h` : "Elegí un horario";
  dia.classList.toggle("pendiente", !fecha);
  horario.classList.toggle("pendiente", !hora);
  $("[data-continuar]").classList.toggle("btn--apagado", !(fecha && hora));
}

// Aviso flotante, con botón "Deshacer" opcional
let temporizador;
function avisar(texto, alDeshacer) {
  const toast = $("[data-toast]");
  const deshacer = toast.querySelector("button");
  toast.querySelector("p").textContent = texto;
  deshacer.hidden = !alDeshacer;
  deshacer.onclick = () => {
    toast.hidden = true;
    alDeshacer();
  };
  toast.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (toast.hidden = true), 8000);
}

// Tira de días y grilla de horarios (Elegir horario y Reprogramar)
function selectorHorario(form, id, { dias, fecha, hora, actual }) {
  const agendaDias = agenda(id, dias);
  const tira = form.querySelector("[data-dias]");
  const grilla = form.querySelector("[data-horarios]");
  const avisarCambio = () => mostrarEleccion(form.fecha.value, form.hora?.value);

  tira.innerHTML = agendaDias.map((dia) => {
    const p = partesFecha(dia.fecha);
    return `
      <label class="dia">
        <input type="radio" name="fecha" value="${dia.fecha}" required ${dia.libres ? "" : "disabled"}>
        <span>${p.dia}</span><strong>${p.numero}</strong><span>${p.mes}</span>
        <small>${dia.libres ? `${dia.libres} libres` : "Completo"}</small>
      </label>`;
  }).join("");

  function mostrarHorarios(fechaElegida, horaElegida) {
    const dia = agendaDias.find((d) => d.fecha === fechaElegida);
    grilla.innerHTML = dia.franjas.map((franja) => `
      <h3 class="horarios__titulo"><span class="icono" aria-hidden="true">${franja.icono}</span>${franja.nombre}</h3>
      <div class="horarios">
        ${franja.horas.map((h) => {
          const esActual = actual && actual.fecha === fechaElegida && actual.hora === h.hora;
          const marcado = h.libre && h.hora === horaElegida ? "checked" : "";
          return `
            <label class="hora ${esActual ? "hora--actual" : ""}">
              <input type="radio" name="hora" value="${h.hora}" required ${h.libre ? "" : "disabled"} ${marcado}>
              <span>${h.hora}</span>
            </label>`;
        }).join("")}
      </div>`).join("");
    completar({ "dia-elegido": fechaLarga(fechaElegida) });
    avisarCambio();
  }

  tira.addEventListener("change", (evento) => mostrarHorarios(evento.target.value));
  grilla.addEventListener("change", avisarCambio);

  // Día inicial: el pedido o el primero con lugar
  const inicial = agendaDias.find((d) => d.fecha === fecha && d.libres) || agendaDias.find((d) => d.libres);
  if (!inicial) {
    grilla.innerHTML = `<p class="aviso aviso--alerta">No hay horarios libres en los próximos días.</p>`;
    return;
  }
  const radio = tira.querySelector(`[value="${inicial.fecha}"]`);
  radio.checked = true;
  tira.scrollLeft = radio.parentElement.offsetLeft - tira.offsetLeft;
  mostrarHorarios(inicial.fecha, hora);
}

/* ---------- Buscar ---------- */
function paginaBuscar() {
  const form = $("#filtros");
  if (parametros.get("especialidad")) form.especialidad.value = parametros.get("especialidad");
  if (parametros.has("sin-reserva")) $("[data-aviso]").hidden = false;

  // Tarjetas de profesionales
  $("[data-resultados]").innerHTML = Object.entries(PROFESIONALES).map(([id, prof]) => {
    const dias = agenda(id, 10);
    const libres = contarLibres(dias);
    return `
      <article class="resultado tarjeta" data-id="${id}">
        <div class="resultado__cabecera">
          <span class="avatar icono" aria-hidden="true">person</span>
          <div>
            <h3>${prof.nombre}</h3>
            <p>${prof.especialidad} · ${prof.matricula}</p>
          </div>
        </div>
        ${insigniaHTML(libres ? DISPONIBILIDAD.conTurnos : DISPONIBILIDAD.sinTurnos)}
        <p class="resultado__franja"><span class="icono" aria-hidden="true">schedule</span>Atiende por la ${textoFranjas(prof)}</p>
        <a class="btn btn--primario" href="turno-horario.html?profesional=${id}">Ver horarios</a>
      </article>`;
  }).join("");

  // Filtros
  function filtrar() {
    const texto = sinAcentos(form.texto.value.trim());
    let visibles = 0;
    $$(".resultado").forEach((tarjeta) => {
      const prof = PROFESIONALES[tarjeta.dataset.id];
      const coincide =
        sinAcentos(`${prof.nombre} ${prof.especialidad}`).includes(texto) &&
        (!form.especialidad.value || aClave(prof.especialidad) === form.especialidad.value) &&
        (!form.franja.value || prof.franjas.includes(form.franja.value));
      tarjeta.hidden = !coincide;
      if (coincide) visibles++;
    });
    completar({ contador: `${visibles} ${visibles === 1 ? "profesional" : "profesionales"}` });
    $("[data-vacio]").hidden = visibles > 0;
  }

  form.addEventListener("input", filtrar);
  form.addEventListener("reset", () => setTimeout(filtrar));
  form.addEventListener("submit", (evento) => evento.preventDefault());
  filtrar();
}

/* ---------- Paso 1: Elegir horario ---------- */
function paginaHorario() {
  const reserva = leerReserva();
  const id = parametros.get("profesional") || reserva.profesionalId;
  if (!PROFESIONALES[id]) return mostrarVacio();

  const mismo = id === reserva.profesionalId;
  const form = $("main form");
  mostrarTurno({ profesionalId: id });
  selectorHorario(form, id, {
    dias: 10,
    fecha: mismo && reserva.fecha,
    hora: mismo && reserva.hora,
  });

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    guardarReserva({ profesionalId: id, fecha: form.fecha.value, hora: form.hora.value });
    location.href = leerSesion() ? "turno-datos.html" : "ingresar.html?volver=turno-datos.html";
  });
}

/* ---------- Paso 2: Tus datos ---------- */
function paginaDatos() {
  const reserva = exigirReserva();
  const paciente = reserva && exigirSesion();
  if (!paciente) return;
  mostrarTurno(reserva);

  const form = $("main form");
  form.nacimiento.max = aISO(new Date());

  // Datos de la cuenta, o los ya cargados al volver a editar
  Object.entries(reserva.paciente || sinClave(paciente)).forEach(([campo, valor]) => {
    if (form[campo] && campo !== "acepto") form[campo].value = valor;
  });
  form.acepto.checked = Boolean(reserva.paciente);
  form.dni.value = paciente.dni;
  form.dni.readOnly = true;

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    guardarReserva({ paciente: Object.fromEntries(new FormData(form)) });
    location.href = "turno-resumen.html";
  });
}

/* ---------- Paso 3: Revisar y confirmar ---------- */
function paginaResumen() {
  const reserva = exigirReserva();
  const paciente = reserva && exigirSesion();
  if (!paciente) return;
  if (!reserva.paciente) return location.replace("turno-datos.html");
  mostrarTurno(reserva);
  mostrarPaciente(reserva.paciente);

  $("main form").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const turno = {
      codigo: `TUR-${Math.floor(1000 + Math.random() * 9000)}`,
      dni: paciente.dni,
      profesionalId: reserva.profesionalId,
      fecha: reserva.fecha,
      hora: reserva.hora,
      paciente: reserva.paciente,
      estado: "confirmado",
      creado: emitido(new Date()),
    };
    guardarTurnos([...leerTurnos(), turno]);
    borrarReserva();
    location.href = `turno-confirmado.html?codigo=${turno.codigo}&nuevo`;
  });
}

/* ---------- Paso 4: Comprobante ---------- */
function paginaConfirmado() {
  const paciente = exigirSesion();
  if (!paciente) return;
  const turno = buscarTurno(parametros.get("codigo"));
  if (!turno || turno.dni !== paciente.dni || turno.estado === "cancelado") return mostrarVacio();

  // Comprobante abierto desde Mis turnos
  if (!parametros.has("nuevo")) {
    $(".pasos-reserva").hidden = true;
    $(".exito .icono-caja").hidden = true;
    completar({ titulo: "Comprobante de tu turno", bajada: "Mostralo en recepción, impreso o desde el celular." });
  }

  mostrarTurno(turno);
  mostrarPaciente(turno.paciente);
  completar({ codigo: turno.codigo, emitido: turno.creado });
  $("[data-imprimir]").addEventListener("click", () => print());
}

/* ---------- Mis turnos ---------- */
function paginaMisTurnos() {
  const paciente = exigirSesion();
  if (!paciente) return;
  completar({ "paciente-nombre": paciente.nombre });
  let aCancelar;

  // Tarjeta de un turno
  function tarjeta(turno) {
    const prof = PROFESIONALES[turno.profesionalId];
    const activo = estaActivo(turno);
    let estado = turno.estado === "cancelado" ? "cancelado" : "asistido";
    if (activo) estado = turno.reprogramado ? "reprogramado" : "confirmado";

    let acciones = `<a class="btn btn--secundario btn--chico" href="turno-horario.html?profesional=${turno.profesionalId}">Volver a reservar</a>`;
    if (activo) {
      acciones = `<a class="btn btn--texto" href="turno-confirmado.html?codigo=${turno.codigo}">Ver comprobante</a>`;
      acciones += sePuedeCambiar(turno)
        ? `<a class="btn btn--secundario btn--chico" href="reprogramar.html?codigo=${turno.codigo}">Reprogramar</a>
           <button class="btn btn--peligro" type="button" popovertarget="modal-cancelar" data-codigo="${turno.codigo}">Cancelar</button>`
        : `<p class="aviso aviso--alerta">Faltan menos de 24 h: para cambiarlo llamá al ${SEDE.telefono}.</p>`;
    }

    return `
      <article class="turno tarjeta ${activo ? "" : "turno--pasado"}">
        ${hojaHTML(turno.fecha)}
        <div>
          ${insigniaHTML(ESTADOS[estado])}
          <h3>${prof.especialidad}</h3>
          <p>${prof.nombre}</p>
          <p>${fechaLarga(turno.fecha)} · ${turno.hora} h · Consultorio ${prof.consultorio} · ${turno.codigo}</p>
        </div>
        <div class="turno__acciones">${acciones}</div>
      </article>`;
  }

  // Listas de Próximos e Historial
  function mostrar() {
    const turnos = turnosDe(paciente.dni);
    const proximos = turnos.filter(estaActivo).sort(porFecha);
    const historial = turnos.filter((t) => !estaActivo(t)).sort(porFecha).reverse();
    $("#lista-proximos").innerHTML = proximos.map(tarjeta).join("") ||
      `<div class="vacio tarjeta"><p>No tenés turnos próximos.</p><a class="btn btn--primario" href="buscar.html">Sacar un turno</a></div>`;
    $("#lista-historial").innerHTML = historial.map(tarjeta).join("") ||
      `<div class="vacio tarjeta"><p>Todavía no hay turnos en el historial.</p></div>`;
    completar({ "cantidad-proximos": proximos.length, "cantidad-historial": historial.length });
  }

  // Modal de cancelación con los datos del turno
  $("#lista-proximos").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-codigo]");
    if (!boton) return;
    aCancelar = buscarTurno(boton.dataset.codigo);
    $("[data-modal-turno]").innerHTML = `${hojaHTML(aCancelar.fecha)}
      <p><strong>${PROFESIONALES[aCancelar.profesionalId].especialidad}</strong><br>${fechaLarga(aCancelar.fecha)} · ${aCancelar.hora} h</p>`;
  });

  $("[data-confirmar]").addEventListener("click", () => {
    const codigo = aCancelar.codigo;
    cambiarTurno(codigo, { estado: "cancelado" });
    $("#modal-cancelar").hidePopover();
    mostrar();
    avisar("Cancelaste tu turno.", () => {
      cambiarTurno(codigo, { estado: "confirmado" });
      mostrar();
    });
  });

  mostrar();

  // Aviso al volver de Reprogramar
  const movido = buscarTurno(parametros.get("reprogramado"));
  if (movido) {
    avisar(`Tu turno pasó al ${fechaLarga(movido.fecha).toLowerCase()} a las ${movido.hora} h.`);
    history.replaceState(null, "", "mis-turnos.html");
  }
}

/* ---------- Reprogramar ---------- */
function paginaReprogramar() {
  const paciente = exigirSesion();
  if (!paciente) return;
  const turno = buscarTurno(parametros.get("codigo"));
  if (!turno || turno.dni !== paciente.dni || !sePuedeCambiar(turno)) return mostrarVacio();

  const actual = `${fechaLarga(turno.fecha)} · ${turno.hora} h`;
  const form = $("main form");
  const modal = $("#modal-reprogramar");
  mostrarTurno({ profesionalId: turno.profesionalId });
  completar({ codigo: turno.codigo, actual });
  selectorHorario(form, turno.profesionalId, { dias: 15, fecha: turno.fecha, actual: turno });

  // Antes de guardar: comparación "antes y ahora"
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    completar({ antes: actual, ahora: `${fechaLarga(form.fecha.value)} · ${form.hora.value} h` });
    modal.showPopover();
  });

  $("[data-confirmar]").addEventListener("click", () => {
    cambiarTurno(turno.codigo, { fecha: form.fecha.value, hora: form.hora.value, reprogramado: true });
    location.href = `mis-turnos.html?reprogramado=${turno.codigo}`;
  });
}

/* ---------- Ingresar ---------- */
function paginaIngresar() {
  const form = $("main form");
  const volver = destino();
  const prueba = PACIENTES_EJEMPLO[0];

  if (leerSesion()) return location.replace(volver);
  // Por qué te pidió ingresar
  if (parametros.has("volver")) {
    completar({ motivo: volver.startsWith("turno-")
      ? "Ingresá para confirmar tu turno. El horario que elegiste queda guardado."
      : "Ingresá para ver y gestionar tus turnos." });
    $("[data-motivo]").hidden = false;
  }
  $("[data-registro]").href = `registro.html?volver=${encodeURIComponent(volver)}`;
  completar({ "prueba-dni": prueba.dni, "prueba-clave": prueba.clave });
  verClave(form);

  // Cuenta de prueba para quien evalúa la app
  $("[data-prueba]").addEventListener("click", () => {
    form.dni.value = prueba.dni;
    form.clave.value = prueba.clave;
    form.requestSubmit();
  });

  form.addEventListener("input", () => ($("[data-error]").hidden = true));
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const paciente = buscarPaciente(form.dni.value.trim());
    if (!paciente || paciente.clave !== form.clave.value) {
      $("[data-error]").hidden = false;
      form.clave.value = "";
      form.clave.focus();
      return;
    }
    iniciarSesion(paciente.dni);
    location.href = volver;
  });
}

/* ---------- Crear cuenta ---------- */
function paginaRegistro() {
  const form = $("main form");
  const volver = destino();

  if (leerSesion()) return location.replace(volver);
  $("[data-ingresar]").href = `ingresar.html?volver=${encodeURIComponent(volver)}`;
  form.nacimiento.max = aISO(new Date());
  verClave(form);

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (buscarPaciente(form.dni.value)) {
      return marcarError(form.dni, "Ya hay una cuenta con este DNI. Ingresá con tu contraseña.");
    }
    if (form.clave.value !== form.repetir.value) {
      return marcarError(form.repetir, "Las contraseñas no coinciden.");
    }
    const { repetir, acepto, ...paciente } = Object.fromEntries(new FormData(form));
    registrarPaciente(paciente);
    iniciarSesion(paciente.dni);
    location.href = volver;
  });
}

/* ---------- Arranque ---------- */
// "Sí, cancelar" en el modal de la reserva
$$("[data-borrar-reserva]").forEach((boton) => boton.addEventListener("click", borrarReserva));

const PAGINAS = {
  buscar: paginaBuscar,
  horario: paginaHorario,
  datos: paginaDatos,
  resumen: paginaResumen,
  confirmado: paginaConfirmado,
  "mis-turnos": paginaMisTurnos,
  reprogramar: paginaReprogramar,
  ingresar: paginaIngresar,
  registro: paginaRegistro,
};

// Primero los JSON; después la cuenta del menú y la página actual
cargarDatos().then(
  () => {
    mostrarCuenta();
    PAGINAS[document.body.dataset.pagina]?.();
  },
  () => {
    $("main").insertAdjacentHTML("afterbegin",
      `<p class="aviso aviso--alerta" role="alert">No pudimos cargar los datos del hospital. Revisá tu conexión y recargá la página.</p>`);
  }
);
