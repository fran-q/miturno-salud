# MiTurno Salud

Turnos médicos online del **Hospital Regional Río Grande**. Buscás un profesional, elegís día y horario, y gestionás tus turnos desde el celular o la computadora.

**Ver la app:** https://fran-q.github.io/miturno-salud/

## Qué se puede hacer

- **Buscar profesionales** por nombre, especialidad o franja horaria (mañana o tarde), y ver quién tiene turnos disponibles.
- **Elegir día y horario** en una agenda donde los días llenos y los horarios ocupados no se pueden tocar.
- **Crear una cuenta e ingresar** con DNI y contraseña. Los turnos quedan a nombre de cada paciente.
- **Reservar en 4 pasos:** horario, datos (se completan con los de tu cuenta), revisión y comprobante para imprimir o guardar en PDF.
- **Gestionar tus turnos** en Mis turnos: próximos e historial, reprogramar y cancelar con confirmación, y deshacer una cancelación.
- **Consultar la ayuda** con preguntas frecuentes sobre reservas, cambios, coberturas y el día de la consulta.

## Cuenta de demostración

Para recorrer la app sin registrarte:

| DNI | Contraseña |
|---|---|
| 30111222 | salud2026 |

## Cómo verla en tu computadora

Los datos se cargan desde archivos JSON, así que la app necesita un servidor local; abriendo `index.html` con doble clic no carga. Dos opciones:

- En VS Code, con la extensión **Live Server**: clic derecho en `index.html` → *Open with Live Server*.
- Con Python, desde esta carpeta:

  ```bash
  python -m http.server 5500
  ```

  y después abrir `http://localhost:5500`.

## Estructura

```
├── index.html            Inicio
├── buscar.html           Buscar profesionales
├── turno-horario.html    Paso 1: día y horario
├── turno-datos.html      Paso 2: datos del paciente
├── turno-resumen.html    Paso 3: revisar
├── turno-confirmado.html Paso 4: comprobante
├── mis-turnos.html       Próximos e historial
├── reprogramar.html      Cambiar día u horario
├── ingresar.html         Ingreso con DNI y contraseña
├── registro.html         Crear cuenta
├── ayuda.html            Preguntas frecuentes
├── css/                  base, componentes y páginas
├── js/                   datos.js (carga y reglas) y app.js (cada pantalla)
├── datos/                hospital, profesionales, pacientes y turnos (JSON)
└── img/                  logo y fotos
```

## Tecnologías

- **HTML y CSS** sin frameworks: Grid y Flexbox para el diseño responsive, `:has()` para estados sin JavaScript y la Popover API para las ventanas de confirmación.
- **JavaScript** sin librerías: carga los JSON con `fetch`, arma las tarjetas y la agenda, filtra, valida los formularios y maneja la sesión.
- **Guardado en el navegador:** las cuentas nuevas, la sesión y los turnos se guardan con `localStorage`, y la reserva en curso con `sessionStorage`. No hay servidor propio.
- Tipografía **Plus Jakarta Sans** e íconos **Material Symbols**, de Google Fonts.
