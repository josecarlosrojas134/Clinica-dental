export function apiErrorMessage(error: unknown): string {
  const body = (error as { error?: unknown })?.error;
  if (typeof body === 'string' && body.trim()) return body;

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record['detail'] === 'string') return record['detail'];
    for (const key of Object.keys(record)) {
      const value = record[key];
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
      if (typeof value === 'string') return value;
    }
  }

  return 'No se pudo completar la operación. Verifica la conexión con el servidor.';
}
