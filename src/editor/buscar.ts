const normal = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Si el nombre tiene todas las palabras buscadas, sin distinguir acentos ni mayúsculas. */
export function coincide(nombre: string, busqueda: string): boolean {
  const n = normal(nombre);
  return normal(busqueda).split(/\s+/).every((palabra) => n.includes(palabra));
}
