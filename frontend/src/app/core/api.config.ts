/**
 * En desarrollo la API corre en el mismo equipo que sirve el frontend,
 * pero en el puerto 8000. Usamos el hostname del navegador para que
 * funcione tanto en localhost como al abrir la app desde un teléfono
 * u otro equipo de la red local.
 *
 * En producción, detrás de Nginx, conviene reemplazar esto por una ruta
 * relativa (`/api`) o una variable de entorno.
 */
function resolveApiHost(): string {
  if (typeof window !== 'undefined' && window.location.hostname) {
    return window.location.hostname;
  }
  return '127.0.0.1';
}

export const API_URL = `http://${resolveApiHost()}:8000/api`;
