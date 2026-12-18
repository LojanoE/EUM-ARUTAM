// Reporte de asistencia de UN estudiante en un rango de fechas.
// Usa las mismas consultas que reporte.js (así lo que precarga offline.js
// también sirve aquí).
import { exigirSesion } from "./auth.js";
import {
  obtenerEstudiantes, obtenerTutor, obtenerTodasLasAsistencias,
  firmaDelUsuario, indicePorEstudiante, resumenEstudiante,
  diaDeFecha, CODIGOS_DESC, esc
} from "./data.js";
import { fechaLarga } from "./hoja-asistencia.js";
import { notaModoOffline } from "./offline.js";

const sesion = exigirSesion();
if (!sesion) throw new Error("Sin sesión");

const params = new URLSearchParams(location.search);
const grado = params.get("grado");
const id = params.get("id");
const desde = params.get("desde");
const hasta = params.get("hasta");
const estado = document.getElementById("estado");

async function iniciar() {
  if (!grado || !id || !desde || !hasta) {
    estado.textContent = "Faltan parámetros: grado, id, desde y hasta.";
    return;
  }
  if (desde > hasta) {
    estado.textContent = "La fecha 'desde' es posterior a 'hasta'.";
    return;
  }

  const [estudiantesGrado, tutor, asistencias, firma] = await Promise.all([
    obtenerEstudiantes(grado, true), // incluye retirados
    obtenerTutor(grado),
    obtenerTodasLasAsistencias(),
    firmaDelUsuario(sesion.usuario),
  ]);

  const est = estudiantesGrado.find(e => e.id === id);
  if (!est) {
    estado.textContent = "No se encontró el estudiante en ese grado.";
    return;
  }

  const enRango = asistencias.filter(a => a.fecha >= desde && a.fecha <= hasta);
  const entrada = indicePorEstudiante(enRango)[est.id];
  const r = resumenEstudiante(entrada);
  const faltas = (entrada ? entrada.faltas : [])
    .slice()
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora - b.hora);

  const nombre = est.nombre + (est.activo === false ? " (retirado)" : "");

  // Encabezado
  document.getElementById("d-estudiante").textContent = nombre;
  document.getElementById("d-desde").textContent = fechaLarga(desde);
  document.getElementById("d-hasta").textContent = fechaLarga(hasta);
  document.getElementById("d-documento").textContent =
    `${desde.replaceAll("-", "")}_${hasta.replaceAll("-", "")}_${est.nombre}`;
  document.getElementById("i-grado").textContent = grado;
  document.getElementById("i-seccion").textContent = tutor?.seccion || "VESPERTINA";
  document.getElementById("i-tutor").textContent = tutor?.tutor || "";
  document.getElementById("f-nombre").textContent = firma.nombre;
  document.getElementById("f-cargo").textContent = firma.cargo;

  // Totales
  const celdas = [
    r.diasRegistrados, r.diasAsistidos,
    r.porcentaje === null ? "—" : r.porcentaje + "%",
    r.P, r.J, r.I, r.A
  ];
  document.getElementById("fila-totales").innerHTML =
    celdas.map(c => `<td class="centro">${c}</td>`).join("");

  // Detalle de faltas y atrasos
  document.getElementById("tbody-faltas").innerHTML = faltas.length === 0
    ? `<tr><td colspan="6" class="centro">Sin faltas ni atrasos en el período.</td></tr>`
    : faltas.map(f => `<tr>
        <td class="centro">${esc(f.fecha)}</td>
        <td class="centro">${diaDeFecha(f.fecha) || ""}</td>
        <td class="centro">${f.hora}ª</td>
        <td class="centro">${esc(f.codigo)} — ${CODIGOS_DESC[f.codigo]}</td>
        <td>${esc(f.grado)}</td>
        <td>${f.obs ? esc(f.obs) : ""}</td>
      </tr>`).join("");

  document.getElementById("reporte").hidden = false;
  estado.textContent = notaModoOffline() +
    `Reporte de ${est.nombre} del ${desde} al ${hasta}.`;
}

document.getElementById("btn-imprimir").addEventListener("click", () => window.print());

iniciar().catch(err => {
  console.error(err);
  estado.textContent = "Error al cargar el reporte: " + err.message;
});
