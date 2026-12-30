export type CategoriaTipo = "egreso" | "ingreso";

export type CategoriaItem = {
  id: string;
  nombre: string;
  icono: string;
  color: string;
};

export const PALETA_CATEGORIAS = [
  "#2563eb",
  "#16a34a",
  "#7c3aed",
  "#ea580c",
  "#db2777",
  "#0891b2",
  "#ca8a04",
  "#475569",
];

export const ICONOS_CATEGORIAS = [
  "cart",
  "cash",
  "car",
  "flash",
  "water",
  "medkit",
  "restaurant",
  "home",
  "briefcase",
  "trending-up",
  "gift",
  "bag-handle",
];

export const CATEGORIAS_EGRESO_DEFAULT: CategoriaItem[] = [
  {
    id: "cat-egr-comida",
    nombre: "Comida",
    icono: "restaurant",
    color: "#ea580c",
  },
  {
    id: "cat-egr-gasolina",
    nombre: "Gasolina",
    icono: "car",
    color: "#7c3aed",
  },
  {
    id: "cat-egr-transporte",
    nombre: "Transporte",
    icono: "bus",
    color: "#2563eb",
  },
  {
    id: "cat-egr-electricidad",
    nombre: "Electricidad",
    icono: "flash",
    color: "#ca8a04",
  },
  { id: "cat-egr-agua", nombre: "Agua", icono: "water", color: "#0891b2" },
  { id: "cat-egr-salud", nombre: "Salud", icono: "medkit", color: "#db2777" },
];

export const CATEGORIAS_INGRESO_DEFAULT: CategoriaItem[] = [
  { id: "cat-ing-sueldo", nombre: "Sueldo", icono: "cash", color: "#16a34a" },
  {
    id: "cat-ing-freelance",
    nombre: "Freelance",
    icono: "briefcase",
    color: "#2563eb",
  },
  {
    id: "cat-ing-ventas",
    nombre: "Ventas",
    icono: "bag-handle",
    color: "#0891b2",
  },
  {
    id: "cat-ing-inversiones",
    nombre: "Inversiones",
    icono: "trending-up",
    color: "#7c3aed",
  },
  {
    id: "cat-ing-reembolso",
    nombre: "Reembolso",
    icono: "gift",
    color: "#ea580c",
  },
];

function slugify(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function inferirEstiloPorNombre(
  nombre: string,
  tipo: CategoriaTipo,
): {
  icono: string;
  color: string;
} {
  const n = nombre.toLowerCase();
  if (n.includes("super") || n.includes("comida") || n.includes("mandado")) {
    return { icono: "cart", color: "#2563eb" };
  }
  if (n.includes("gas") || n.includes("auto") || n.includes("transporte")) {
    return { icono: "car", color: "#7c3aed" };
  }
  if (n.includes("luz") || n.includes("elect")) {
    return { icono: "flash", color: "#ca8a04" };
  }
  if (n.includes("agua")) {
    return { icono: "water", color: "#0891b2" };
  }
  if (n.includes("salud") || n.includes("farmacia")) {
    return { icono: "medkit", color: "#db2777" };
  }
  if (n.includes("sueldo") || n.includes("nomina") || tipo === "ingreso") {
    return { icono: "cash", color: "#16a34a" };
  }
  return { icono: "pricetag", color: "#475569" };
}

export function normalizarCategorias(
  entrada: unknown,
  tipo: CategoriaTipo,
  fallback: CategoriaItem[] = tipo === "egreso"
    ? CATEGORIAS_EGRESO_DEFAULT
    : CATEGORIAS_INGRESO_DEFAULT,
): CategoriaItem[] {
  if (!Array.isArray(entrada) || entrada.length === 0) {
    return fallback;
  }

  const resultado: CategoriaItem[] = [];
  const vistos = new Set<string>();

  for (const item of entrada) {
    if (typeof item === "string") {
      const nombre = item.trim();
      if (!nombre) continue;
      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) continue;
      vistos.add(clave);

      const defaultMatch = fallback.find(
        (c) => c.nombre.toLowerCase() === clave,
      );
      if (defaultMatch) {
        resultado.push(defaultMatch);
      } else {
        const estilo = inferirEstiloPorNombre(nombre, tipo);
        resultado.push({
          id: `cat-${tipo}-${slugify(nombre) || resultado.length + 1}`,
          nombre,
          icono: estilo.icono,
          color: estilo.color,
        });
      }
      continue;
    }

    if (item && typeof item === "object") {
      const obj = item as Partial<CategoriaItem>;
      const nombre = typeof obj.nombre === "string" ? obj.nombre.trim() : "";
      if (!nombre) continue;
      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) continue;
      vistos.add(clave);

      const estilo = inferirEstiloPorNombre(nombre, tipo);
      resultado.push({
        id:
          typeof obj.id === "string" && obj.id.trim()
            ? obj.id
            : `cat-${tipo}-${slugify(nombre) || resultado.length + 1}`,
        nombre,
        icono:
          typeof obj.icono === "string" && obj.icono.trim()
            ? obj.icono
            : estilo.icono,
        color:
          typeof obj.color === "string" && obj.color.trim()
            ? obj.color
            : estilo.color,
      });
    }
  }

  return resultado.length > 0 ? resultado : fallback;
}

export function mezclarCategorias(
  locales: CategoriaItem[],
  remotas: CategoriaItem[],
  tipo: CategoriaTipo,
): CategoriaItem[] {
  const base = normalizarCategorias(locales, tipo);
  const extras = normalizarCategorias(remotas, tipo, []);

  const mapa = new Map<string, CategoriaItem>();
  for (const cat of base) {
    mapa.set(cat.nombre.trim().toLowerCase(), cat);
  }
  for (const cat of extras) {
    const clave = cat.nombre.trim().toLowerCase();
    if (!mapa.has(clave)) {
      mapa.set(clave, cat);
    }
  }
  return Array.from(mapa.values());
}
