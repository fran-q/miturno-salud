/* ==========================================================
   MiTurno Salud · datos.js
   Carga de los archivos JSON (simulan el servidor) y funciones de apoyo
   ========================================================== */

/* ---------- Datos que llegan de la carpeta datos/ ---------- */
let SEDE, FRANJAS, OBRAS_SOCIALES; // hospital.json
let PROFESIONALES;                 // profesionales.json
let PACIENTES_EJEMPLO;             // pacientes.json (cuentas de ejemplo)
let TURNOS_EJEMPLO;                // turnos.json

const leerJSON = (archivo) =>
  fetch(`datos/${archivo}.json`).then((respuesta) => {
    if (!respuesta.ok) throw new Error(`No se pudo leer ${archivo}.json`);
    return respuesta.json();
  });

// Lee los 4 archivos a la vez y arma los turnos de ejemplo
async function cargarDatos() {
  const [hospital, profesionales, pacientes, turnos] = await Promise.all(
    ["hospital", "profesionales", "pacientes", "turnos"].map(leerJSON)
  );
  ({ sede: SEDE, franjas: FRANJAS, coberturas: OBRAS_SOCIALES } = hospital);
  PROFESIONALES = profesionales;
  PACIENTES_EJEMPLO = pacientes;

  // En el JSON, "dia" es el día hábil contando desde hoy (negativo: ya pasó)
  TURNOS_EJEMPLO = turnos.map(({ dia, ...turno }) => ({
    ...turno,
    fecha: diaHabil(dia),
    paciente: sinClave(pacientes.find((p) => p.dni === turno.dni)),
    creado: emitido(desdeISO(diaHabil(Math.min(dia, 0) - 5), "10:00")),
  }));
}

/* ---------- Etiquetas: [texto, color] ---------- */
const ESTADOS = {
  confirmado: ["Confirmado", "verde"],
  reprogramado: ["Reprogramado", "marca"],
  asistido: ["Asistido", "gris"],
  cancelado: ["Cancelado", "roja"],
};

const DISPONIBILIDAD = {
  conTurnos: ["Turnos disponibles", "verde"],
  sinTurnos: ["Sin turnos disponibles", "gris"],
};

/* ---------- Fechas ---------- */
const dosCifras = (n) => String(n).padStart(2, "0");
const aISO = (fecha) => `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
const desdeISO = (iso, hora = "00:00") => new Date(`${iso}T${hora}`);
const mayuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

// "2026-11-09" → "Lunes 9 de noviembre"
const fechaLarga = (iso) =>
  mayuscula(desdeISO(iso).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).replace(",", ""));

// "2026-11-09" → { dia: "Lun", numero: 9, mes: "Nov" }
function partesFecha(iso) {
  const fecha = desdeISO(iso);
  const corto = (opcion) => mayuscula(fecha.toLocaleDateString("es-AR", opcion).replace(".", ""));
  return { dia: corto({ weekday: "short" }), numero: fecha.getDate(), mes: corto({ month: "short" }) };
}

// Fecha y hora de emisión del comprobante: "8/11/26, 14:30"
const emitido = (fecha) => fecha.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short", hour12: false });

// Días hábiles (lunes a viernes) desde hoy: hacia adelante (paso 1) o hacia atrás (paso -1)
function diasHabiles(cantidad, paso = 1) {
  const dias = [];
  const fecha = desdeISO(aISO(new Date()));
  while (dias.length < cantidad) {
    const finde = fecha.getDay() === 0 || fecha.getDay() === 6;
    if (!finde) dias.push(aISO(fecha));
    fecha.setDate(fecha.getDate() + paso);
  }
  return dias;
}

// Un día hábil puntual: 0 es hoy (o el próximo hábil), 6 dentro de 6, -18 hace 18
const diaHabil = (n) => diasHabiles(Math.abs(n) + 1, n < 0 ? -1 : 1)[Math.abs(n)];

/* ---------- Guardado en el navegador ---------- */
// sessionStorage: reserva en curso · localStorage: turnos, cuentas nuevas y sesión
function leer(almacen, clave, porDefecto) {
  try {
    return JSON.parse(window[almacen].getItem(clave)) ?? porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardar(almacen, clave, valor) {
  try {
    window[almacen].setItem(clave, JSON.stringify(valor));
  } catch {}
}

const leerReserva = () => leer("sessionStorage", "miturno.reserva", {});
const guardarReserva = (cambios) => guardar("sessionStorage", "miturno.reserva", { ...leerReserva(), ...cambios });
const borrarReserva = () => guardar("sessionStorage", "miturno.reserva", {});

const leerTurnos = () => leer("localStorage", "miturno.turnos", null) ?? TURNOS_EJEMPLO;
const guardarTurnos = (turnos) => guardar("localStorage", "miturno.turnos", turnos);
const buscarTurno = (codigo) => leerTurnos().find((turno) => turno.codigo === codigo);
const turnosDe = (dni) => leerTurnos().filter((turno) => turno.dni === dni);
const cambiarTurno = (codigo, cambios) =>
  guardarTurnos(leerTurnos().map((turno) => (turno.codigo === codigo ? { ...turno, ...cambios } : turno)));

/* ---------- Cuentas y sesión ---------- */
// Cuentas = las de ejemplo (JSON) + las creadas en este navegador
const cuentasNuevas = () => leer("localStorage", "miturno.pacientes", []);
const buscarPaciente = (dni) => [...PACIENTES_EJEMPLO, ...cuentasNuevas()].find((p) => p.dni === dni);
const registrarPaciente = (paciente) => guardar("localStorage", "miturno.pacientes", [...cuentasNuevas(), paciente]);
const sinClave = ({ clave, ...datos }) => datos;

const leerSesion = () => buscarPaciente(leer("localStorage", "miturno.sesion", null));
const iniciarSesion = (dni) => guardar("localStorage", "miturno.sesion", dni);
const cerrarSesion = () => guardar("localStorage", "miturno.sesion", null);

/* ---------- Reglas de los turnos ---------- */
const horasHasta = (turno) => (desdeISO(turno.fecha, turno.hora) - new Date()) / 3600000;
const estaActivo = (turno) => turno.estado === "confirmado" && horasHasta(turno) > 0;
const sePuedeCambiar = (turno) => estaActivo(turno) && horasHasta(turno) >= 24;
const porFecha = (a, b) => desdeISO(a.fecha, a.hora) - desdeISO(b.fecha, b.hora);

/* ---------- Disponibilidad simulada ---------- */
// Número fijo entre 0 y 99 (agenda simulada)
function numeroFijo(texto) {
  let numero = 0;
  for (const letra of texto) numero = (numero * 31 + letra.charCodeAt(0)) % 1000003;
  const seno = Math.sin(numero) * 10000;
  return Math.floor((seno - Math.floor(seno)) * 100);
}

// Horario libre u ocupado (también cuenta los turnos de otros pacientes)
function estaLibre(id, fecha, hora) {
  const prof = PROFESIONALES[id];
  const reservado = leerTurnos().some(
    (t) => t.profesionalId === id && t.fecha === fecha && t.hora === hora && t.estado === "confirmado"
  );
  const muyPronto = desdeISO(fecha, hora) < Date.now() + 3600000;
  const diaLleno = diasHabiles(prof.diasLlenos || 0).includes(fecha);
  const ocupado = numeroFijo(id + fecha + hora) < prof.ocupacion;
  return !(reservado || muyPronto || diaLleno || ocupado);
}

// Agenda: [{ fecha, libres, franjas: [{ nombre, icono, horas: [{ hora, libre }] }] }]
function agenda(id, cantidadDias) {
  return diasHabiles(cantidadDias).map((fecha) => {
    const franjas = PROFESIONALES[id].franjas.map((clave) => ({
      ...FRANJAS[clave],
      horas: FRANJAS[clave].horas.map((hora) => ({ hora, libre: estaLibre(id, fecha, hora) })),
    }));
    const libres = franjas.flatMap((franja) => franja.horas).filter((h) => h.libre).length;
    return { fecha, franjas, libres };
  });
}

const contarLibres = (dias) => dias.reduce((total, dia) => total + dia.libres, 0);
