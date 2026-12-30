import { Ionicons } from "@expo/vector-icons";
import { useCallback, useMemo, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Circle, G, Svg } from "react-native-svg";
import { CategoriaItem } from "../services/categorias";

export type MovimientoGrafica = {
  id: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  concepto: string;
  metodo: string;
  fecha: string;
  fechaISO: string;
};

type Props = {
  visible: boolean;
  tipo: "egreso" | "ingreso";
  onCerrar: () => void;
  movimientos: MovimientoGrafica[];
  nombresTarjetas: string[];
  categoriasEgreso?: CategoriaItem[];
  categoriasIngreso?: CategoriaItem[];
};

const BEAGLE_LOGO = require("../../assets/IconUI.webp");
const ALTURA_BARRA = 148;

const TEMA_CLARO = {
  fondo: "#f4f6f9",
  superficie: "#ffffff",
  borde: "#e5e7eb",
  texto: "#0f172a",
  textoSecundario: "#64748b",
  cardOscura: "#0f2238",
  chipFondo: "#eef2f6",
  acentoCrema: "#fbf0df",
  ingreso: "#16a34a",
  egreso: "#ef4444",
};

const MESES_ES: Record<string, number> = {
  ene: 0,
  feb: 1,
  mar: 2,
  abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dic: 11,
};

const NOMBRES_MESES_CORTOS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const NOMBRES_MESES_LARGOS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function parsearFechaTextoEs(texto: string): Date | null {
  if (!texto) return null;
  const match = texto
    .toLowerCase()
    .match(/(\d{1,2})\s*(?:de\s*)?([a-záéíóú]{3,})[a-z.]*\s*(?:de\s*)?(\d{4})/);
  if (!match) return null;

  const dia = parseInt(match[1], 10);
  const mes = MESES_ES[match[2].slice(0, 3)];
  const anio = parseInt(match[3], 10);
  if (mes === undefined || Number.isNaN(dia) || Number.isNaN(anio)) {
    return null;
  }
  return new Date(anio, mes, dia, 12, 0, 0);
}

function obtenerLunesDeSemana(fecha: Date): Date {
  const copia = new Date(
    fecha.getFullYear(),
    fecha.getMonth(),
    fecha.getDate(),
    0,
    0,
    0,
    0,
  );
  const diaSemana = copia.getDay(); // 0=Dom, 1=Lun...
  const diff = diaSemana === 0 ? -6 : 1 - diaSemana;
  copia.setDate(copia.getDate() + diff);
  return copia;
}

function claveDiaLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function resolverEstilo(
  concepto: string,
  tipo: "ingreso" | "egreso",
  categoriasEgreso: CategoriaItem[],
  categoriasIngreso: CategoriaItem[],
) {
  const lista = tipo === "ingreso" ? categoriasIngreso : categoriasEgreso;
  const match = lista.find(
    (c) => c.nombre.trim().toLowerCase() === concepto.trim().toLowerCase(),
  );
  if (match) return { icono: match.icono, color: match.color };
  return tipo === "ingreso"
    ? { icono: "cash", color: "#16a34a" }
    : { icono: "pricetag", color: "#2563eb" };
}

export default function GraficasMovimientoModal({
  visible,
  tipo,
  onCerrar,
  movimientos,
  nombresTarjetas,
  categoriasEgreso = [],
  categoriasIngreso = [],
}: Props) {
  const hoy = useMemo(() => new Date(), []);
  const [periodo, setPeriodo] = useState<"semanal" | "mensual" | "anual">(
    "mensual",
  );
  const [metodoFiltro, setMetodoFiltro] = useState<string>("Total");
  const [dropdownMetodoAbierto, setDropdownMetodoAbierto] = useState(false);

  const [lunesSeleccionado, setLunesSeleccionado] = useState<Date>(() =>
    obtenerLunesDeSemana(hoy),
  );
  const [anioSeleccionado, setAnioSeleccionado] = useState<number>(() =>
    hoy.getFullYear(),
  );
  const [modalSelectorFechaAbierto, setModalSelectorFechaAbierto] =
    useState(false);
  const [mesCalendario, setMesCalendario] = useState<Date>(
    () => new Date(hoy.getFullYear(), hoy.getMonth(), 1),
  );

  const obtenerFechaSegura = useCallback((item: MovimientoGrafica) => {
    const desdeTexto = parsearFechaTextoEs(item.fecha);
    if (desdeTexto && !Number.isNaN(desdeTexto.getTime())) return desdeTexto;

    if (item.fechaISO) {
      const iso = new Date(item.fechaISO);
      if (!Number.isNaN(iso.getTime())) return iso;
    }

    const fallback = new Date(item.fecha);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }, []);

  const filtrados = useMemo(() => {
    return movimientos
      .filter((item) => {
        if (item.tipo !== tipo) return false;
        if (metodoFiltro === "Total") return true;
        return item.metodo === metodoFiltro;
      })
      .sort((a, b) => {
        const fa = obtenerFechaSegura(a)?.getTime() ?? 0;
        const fb = obtenerFechaSegura(b)?.getTime() ?? 0;
        return fb - fa;
      });
  }, [movimientos, tipo, metodoFiltro, obtenerFechaSegura]);

  const aniosDisponibles = useMemo(() => {
    const base = Array.from(
      { length: 5 },
      (_, i) => hoy.getFullYear() - (4 - i),
    );
    const enMovs = filtrados
      .map((m) => obtenerFechaSegura(m)?.getFullYear())
      .filter((y): y is number => typeof y === "number");
    return Array.from(new Set([...base, ...enMovs])).sort((a, b) => b - a);
  }, [filtrados, hoy, obtenerFechaSegura]);

  const datos = useMemo(() => {
    if (periodo === "semanal") {
      const diasSemana = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
      const mapaPorDia = new Map<string, number>();

      for (const item of filtrados) {
        const f = obtenerFechaSegura(item);
        if (!f) continue;
        const clave = claveDiaLocal(f);
        mapaPorDia.set(clave, (mapaPorDia.get(clave) ?? 0) + item.monto);
      }

      return Array.from({ length: 7 }, (_, offset) => {
        const dia = new Date(
          lunesSeleccionado.getFullYear(),
          lunesSeleccionado.getMonth(),
          lunesSeleccionado.getDate() + offset,
        );
        return {
          etiqueta: `${diasSemana[dia.getDay()]} ${dia.getDate()}`,
          total: mapaPorDia.get(claveDiaLocal(dia)) ?? 0,
        };
      });
    }

    if (periodo === "anual") {
      const aniosOrdenados = [...aniosDisponibles].sort((a, b) => a - b);
      return aniosOrdenados.map((anio) => ({
        etiqueta: String(anio),
        total: filtrados
          .filter((item) => obtenerFechaSegura(item)?.getFullYear() === anio)
          .reduce((acc, item) => acc + item.monto, 0),
      }));
    }

    return NOMBRES_MESES_CORTOS.map((mes, indiceMes) => ({
      etiqueta: mes,
      total: filtrados
        .filter((item) => {
          const f = obtenerFechaSegura(item);
          return (
            f !== null &&
            f.getFullYear() === anioSeleccionado &&
            f.getMonth() === indiceMes
          );
        })
        .reduce((acc, item) => acc + item.monto, 0),
    }));
  }, [
    filtrados,
    periodo,
    lunesSeleccionado,
    anioSeleccionado,
    aniosDisponibles,
    obtenerFechaSegura,
  ]);

  const filtradosPeriodo = useMemo(() => {
    if (periodo === "anual") {
      return filtrados;
    }

    if (periodo === "semanal") {
      const inicio = new Date(
        lunesSeleccionado.getFullYear(),
        lunesSeleccionado.getMonth(),
        lunesSeleccionado.getDate(),
        0,
        0,
        0,
        0,
      );
      const fin = new Date(
        lunesSeleccionado.getFullYear(),
        lunesSeleccionado.getMonth(),
        lunesSeleccionado.getDate() + 6,
        23,
        59,
        59,
        999,
      );
      return filtrados.filter((item) => {
        const f = obtenerFechaSegura(item);
        return f !== null && f >= inicio && f <= fin;
      });
    }

    return filtrados.filter((item) => {
      const f = obtenerFechaSegura(item);
      return f !== null && f.getFullYear() === anioSeleccionado;
    });
  }, [
    filtrados,
    periodo,
    lunesSeleccionado,
    anioSeleccionado,
    obtenerFechaSegura,
  ]);

  const datosCategorias = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const item of filtradosPeriodo) {
      const clave = item.concepto.trim() || "Sin categoría";
      mapa.set(clave, (mapa.get(clave) ?? 0) + item.monto);
    }

    const total = Array.from(mapa.values()).reduce((acc, v) => acc + v, 0);
    if (total <= 0) {
      return {
        total: 0,
        items: [] as Array<{
          nombre: string;
          monto: number;
          porcentaje: number;
          icono: string;
          color: string;
        }>,
      };
    }

    const items = Array.from(mapa.entries())
      .map(([nombre, monto]) => {
        const estilo = resolverEstilo(
          nombre,
          tipo,
          categoriasEgreso,
          categoriasIngreso,
        );
        return {
          nombre,
          monto,
          porcentaje: (monto / total) * 100,
          icono: estilo.icono,
          color: estilo.color,
        };
      })
      .sort((a, b) => b.monto - a.monto);

    return { total, items };
  }, [filtradosPeriodo, tipo, categoriasEgreso, categoriasIngreso]);

  const diasCalendario = useMemo(() => {
    const anio = mesCalendario.getFullYear();
    const mes = mesCalendario.getMonth();
    const primerDia = new Date(anio, mes, 1);
    const totalDias = new Date(anio, mes + 1, 0).getDate();
    const offsetInicio = primerDia.getDay() === 0 ? 6 : primerDia.getDay() - 1;

    const celdas: Array<{ fecha: Date | null; esLunes: boolean }> = [];
    for (let i = 0; i < offsetInicio; i++) {
      celdas.push({ fecha: null, esLunes: false });
    }
    for (let d = 1; d <= totalDias; d++) {
      const fecha = new Date(anio, mes, d);
      celdas.push({ fecha, esLunes: fecha.getDay() === 1 });
    }
    return celdas;
  }, [mesCalendario]);

  const etiquetaSelectorFecha = useMemo(() => {
    if (periodo === "semanal") {
      const finSemana = new Date(
        lunesSeleccionado.getFullYear(),
        lunesSeleccionado.getMonth(),
        lunesSeleccionado.getDate() + 6,
      );
      return `Semana del ${lunesSeleccionado.getDate()} ${
        NOMBRES_MESES_CORTOS[lunesSeleccionado.getMonth()]
      } al ${finSemana.getDate()} ${NOMBRES_MESES_CORTOS[finSemana.getMonth()]}`;
    }
    if (periodo === "mensual") {
      return `Año ${anioSeleccionado}`;
    }
    return "Todos los años";
  }, [periodo, lunesSeleccionado, anioSeleccionado]);

  const maxPeriodo = Math.max(...datos.map((d) => d.total), 0);
  const escalaMaxima = maxPeriodo > 0 ? maxPeriodo : 1;
  const esIngreso = tipo === "ingreso";
  const metodosDisponibles = ["Total", "Efectivo", ...nombresTarjetas];
  const claveLunesActual = claveDiaLocal(lunesSeleccionado);
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>("Todas");
  const [dropdownCategoriaAbierto, setDropdownCategoriaAbierto] =
    useState(false);

  const opcionesCategorias = useMemo(() => {
    const base = (esIngreso ? categoriasIngreso : categoriasEgreso).map(
      (c) => c.nombre,
    );
    const enDatos = datosCategorias.items.map((c) => c.nombre);
    return ["Todas", ...Array.from(new Set([...base, ...enDatos]))];
  }, [esIngreso, categoriasIngreso, categoriasEgreso, datosCategorias.items]);

  const categoriaActiva =
    categoriaFiltro === "Todas"
      ? null
      : (datosCategorias.items.find(
          (c) => c.nombre.toLowerCase() === categoriaFiltro.toLowerCase(),
        ) ?? null);

  const estiloCategoriaFallback = useMemo(() => {
    if (categoriaFiltro === "Todas") return null;
    return resolverEstilo(
      categoriaFiltro,
      tipo,
      categoriasEgreso,
      categoriasIngreso,
    );
  }, [categoriaFiltro, tipo, categoriasEgreso, categoriasIngreso]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.barraSuperior}>
          <TouchableOpacity style={styles.botonVolver} onPress={onCerrar}>
            <Ionicons name="arrow-back" size={20} color={TEMA_CLARO.texto} />
          </TouchableOpacity>
          <View style={styles.tituloWrap}>
            <Image source={BEAGLE_LOGO} style={styles.avatarBeagle} />
            <Text style={styles.titulo}>
              {esIngreso ? "Historial de Ingresos" : "Historial de Egresos"}
            </Text>
          </View>
        </View>

        {/* Selector de periodo */}
        <View style={styles.segmentoWrap}>
          {(["semanal", "mensual", "anual"] as const).map((op) => {
            const activo = periodo === op;
            return (
              <TouchableOpacity
                key={op}
                style={[styles.segmentoBtn, activo && styles.segmentoActivo]}
                onPress={() => {
                  setPeriodo(op);
                  if (op === "semanal") {
                    setMesCalendario(
                      new Date(
                        lunesSeleccionado.getFullYear(),
                        lunesSeleccionado.getMonth(),
                        1,
                      ),
                    );
                  }
                }}
              >
                <Text
                  style={[
                    styles.segmentoTexto,
                    activo && styles.segmentoTextoActivo,
                  ]}
                >
                  {op === "semanal"
                    ? "Semanal"
                    : op === "mensual"
                      ? "Mensual"
                      : "Anual"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Dropdown de método a graficar */}
        <View style={styles.cardFiltro}>
          <Text style={styles.pasoLabel}>Método a graficar</Text>
          <TouchableOpacity
            style={styles.dropdownBtn}
            onPress={() => setDropdownMetodoAbierto((prev) => !prev)}
          >
            <View style={styles.dropdownIzq}>
              <Ionicons
                name={
                  metodoFiltro === "Efectivo"
                    ? "cash-outline"
                    : metodoFiltro === "Total"
                      ? "layers-outline"
                      : "card-outline"
                }
                size={18}
                color={TEMA_CLARO.cardOscura}
              />
              <Text style={styles.dropdownTexto}>{metodoFiltro}</Text>
            </View>
            <Ionicons
              name={dropdownMetodoAbierto ? "chevron-up" : "chevron-down"}
              size={18}
              color={TEMA_CLARO.textoSecundario}
            />
          </TouchableOpacity>

          {dropdownMetodoAbierto && (
            <View style={styles.listaDropdown}>
              {metodosDisponibles.map((opcion, index) => {
                const activo = metodoFiltro === opcion;
                const esUltimo = index === metodosDisponibles.length - 1;
                return (
                  <TouchableOpacity
                    key={opcion}
                    style={[
                      styles.opcionDropdown,
                      activo && styles.opcionDropdownActiva,
                      esUltimo && { borderBottomWidth: 0 },
                    ]}
                    onPress={() => {
                      setMetodoFiltro(opcion);
                      setDropdownMetodoAbierto(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.opcionTexto,
                        activo && styles.opcionTextoActiva,
                      ]}
                    >
                      {opcion}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Botón selector de fecha arriba de la gráfica */}
        <View style={styles.filaFechaGrafica}>
          <TouchableOpacity
            style={[
              styles.btnSelectorFecha,
              periodo === "anual" && styles.btnSelectorFechaDisabled,
            ]}
            disabled={periodo === "anual"}
            onPress={() => {
              setMesCalendario(
                new Date(
                  lunesSeleccionado.getFullYear(),
                  lunesSeleccionado.getMonth(),
                  1,
                ),
              );
              setModalSelectorFechaAbierto(true);
            }}
          >
            <Ionicons
              name="calendar-outline"
              size={17}
              color={
                periodo === "anual"
                  ? TEMA_CLARO.textoSecundario
                  : TEMA_CLARO.cardOscura
              }
            />
            <Text
              style={[
                styles.textoSelectorFecha,
                periodo === "anual" && { color: TEMA_CLARO.textoSecundario },
              ]}
            >
              {etiquetaSelectorFecha}
            </Text>
            {periodo !== "anual" && (
              <Ionicons
                name="chevron-down"
                size={16}
                color={TEMA_CLARO.textoSecundario}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* Resumen de escala */}
        <View style={styles.tarjetaEscala}>
          <Text style={styles.textoEscala}>
            {metodoFiltro} ({periodo}) • Mínimo: $0.00 • Máximo: $
            {maxPeriodo.toFixed(2)}
          </Text>
        </View>

        {/* Gráfica de barras */}
        <View style={styles.contenedorGrafica}>
          <View style={styles.ejeY}>
            <Text style={styles.etiquetaEje}>${maxPeriodo.toFixed(0)}</Text>
            <Text style={styles.etiquetaEje}>
              ${(maxPeriodo / 2).toFixed(0)}
            </Text>
            <Text style={styles.etiquetaEje}>$0</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.scrollBarras}
          >
            {datos.map((item) => {
              const esElMayor = item.total > 0 && item.total === maxPeriodo;
              const alturaBarra =
                item.total > 0
                  ? Math.max(
                      6,
                      Math.round((item.total / escalaMaxima) * ALTURA_BARRA),
                    )
                  : 0;

              return (
                <View key={item.etiqueta} style={styles.columnaMes}>
                  <View
                    style={[
                      styles.pillValor,
                      esElMayor && styles.pillValorDestacado,
                    ]}
                  >
                    <Text
                      style={[
                        styles.valorBarra,
                        esElMayor && styles.valorBarraDestacado,
                      ]}
                      numberOfLines={1}
                    >
                      {item.total > 0 ? `$${item.total.toFixed(0)}` : "$0"}
                    </Text>
                  </View>

                  <View style={[styles.trackBarra, { height: ALTURA_BARRA }]}>
                    <View
                      style={[
                        esIngreso ? styles.barraIngreso : styles.barraGasto,
                        { height: alturaBarra },
                        esElMayor &&
                          (esIngreso
                            ? styles.barraMayorIngreso
                            : styles.barraMayorGasto),
                      ]}
                    />
                  </View>

                  <Text style={styles.etiquetaMes} numberOfLines={1}>
                    {item.etiqueta}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>

        {/* Historial reciente filtrado por método */}
        <View style={styles.seccionHistorial}>
          <Text style={styles.tituloHistorial}>
            Historial reciente ({metodoFiltro})
          </Text>

          {filtrados.length === 0 ? (
            <View style={styles.cardVacio}>
              <Text style={styles.vacio}>
                No hay {esIngreso ? "ingresos" : "egresos"} registrados para{" "}
                {metodoFiltro}.
              </Text>
            </View>
          ) : (
            filtrados.map((item, idx) => {
              const estilo = resolverEstilo(
                item.concepto,
                item.tipo,
                categoriasEgreso,
                categoriasIngreso,
              );
              const esUltimo = idx === filtrados.length - 1;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.filaHistorial,
                    esUltimo && { borderBottomWidth: 0 },
                  ]}
                >
                  <View
                    style={[
                      styles.badgeCat,
                      { backgroundColor: `${estilo.color}20` },
                    ]}
                  >
                    <Ionicons
                      name={estilo.icono as any}
                      size={18}
                      color={estilo.color}
                    />
                  </View>

                  <View style={styles.infoMov}>
                    <Text style={styles.conceptoMov}>{item.concepto}</Text>
                    <Text style={styles.fechaMov}>
                      {item.fecha}
                      {metodoFiltro === "Total" ? ` • ${item.metodo}` : ""}
                    </Text>
                  </View>

                  <Text
                    style={esIngreso ? styles.montoIngreso : styles.montoEgreso}
                  >
                    {esIngreso ? "+" : "-"}${item.monto.toFixed(2)}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        {/* Gráfica circular por categorías */}
        <View style={styles.seccionDona}>
          <Text style={styles.tituloHistorial}>
            {esIngreso ? "Ingresos" : "Egresos"} por categoría ({metodoFiltro} •{" "}
            {periodo === "mensual" ? anioSeleccionado : periodo})
          </Text>

          <View style={styles.filtroDonaWrap}>
            <TouchableOpacity
              style={styles.dropdownBtn}
              onPress={() => setDropdownCategoriaAbierto((prev) => !prev)}
            >
              <View style={styles.dropdownIzq}>
                <Ionicons
                  name={
                    categoriaFiltro === "Todas"
                      ? "pie-chart-outline"
                      : ((categoriaActiva?.icono ??
                          estiloCategoriaFallback?.icono ??
                          "pricetag-outline") as any)
                  }
                  size={18}
                  color={
                    categoriaActiva?.color ??
                    estiloCategoriaFallback?.color ??
                    TEMA_CLARO.cardOscura
                  }
                />
                <Text style={styles.dropdownTexto}>{categoriaFiltro}</Text>
              </View>
              <Ionicons
                name={dropdownCategoriaAbierto ? "chevron-up" : "chevron-down"}
                size={18}
                color={TEMA_CLARO.textoSecundario}
              />
            </TouchableOpacity>

            {dropdownCategoriaAbierto && (
              <View style={styles.listaDropdown}>
                {opcionesCategorias.map((op, index) => {
                  const activa = categoriaFiltro === op;
                  const esUltimo = index === opcionesCategorias.length - 1;
                  return (
                    <TouchableOpacity
                      key={op}
                      style={[
                        styles.opcionDropdown,
                        activa && styles.opcionDropdownActiva,
                        esUltimo && { borderBottomWidth: 0 },
                      ]}
                      onPress={() => {
                        setCategoriaFiltro(op);
                        setDropdownCategoriaAbierto(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.opcionTexto,
                          activa && styles.opcionTextoActiva,
                        ]}
                      >
                        {op}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {datosCategorias.total <= 0 ? (
            <View style={styles.cardVacio}>
              <Text style={styles.vacio}>
                Sin movimientos en este periodo para {metodoFiltro}.
              </Text>
            </View>
          ) : (
            <View style={styles.donaLayout}>
              {(() => {
                const size = 168;
                const strokeWidth = 26;
                const radio = (size - strokeWidth) / 2;
                const circunferencia = 2 * Math.PI * radio;
                let acumulado = 0;

                const montoEnfocada = categoriaActiva?.monto ?? 0;
                const pctEnfocada =
                  datosCategorias.total > 0
                    ? (montoEnfocada / datosCategorias.total) * 100
                    : 0;
                const colorEnfocada =
                  categoriaActiva?.color ??
                  estiloCategoriaFallback?.color ??
                  (esIngreso ? TEMA_CLARO.ingreso : TEMA_CLARO.egreso);

                return (
                  <View style={styles.donaWrap}>
                    <Svg width={size} height={size}>
                      <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
                        <Circle
                          cx={size / 2}
                          cy={size / 2}
                          r={radio}
                          stroke="#eef2f6"
                          strokeWidth={strokeWidth}
                          fill="none"
                        />
                        {categoriaFiltro === "Todas" ? (
                          datosCategorias.items.map((cat) => {
                            const longitud =
                              (cat.monto / datosCategorias.total) *
                              circunferencia;
                            const dashArray = `${longitud} ${circunferencia}`;
                            const dashOffset = -acumulado;
                            acumulado += longitud;

                            return (
                              <Circle
                                key={cat.nombre}
                                cx={size / 2}
                                cy={size / 2}
                                r={radio}
                                stroke={cat.color}
                                strokeWidth={strokeWidth}
                                strokeDasharray={dashArray}
                                strokeDashoffset={dashOffset}
                                fill="none"
                              />
                            );
                          })
                        ) : (
                          <Circle
                            cx={size / 2}
                            cy={size / 2}
                            r={radio}
                            stroke={colorEnfocada}
                            strokeWidth={strokeWidth}
                            strokeDasharray={`${(pctEnfocada / 100) * circunferencia} ${circunferencia}`}
                            strokeDashoffset={0}
                            fill="none"
                          />
                        )}
                      </G>
                    </Svg>
                    <View style={styles.donaCentro} pointerEvents="none">
                      <Text style={styles.donaCentroLabel}>
                        {categoriaFiltro === "Todas"
                          ? "Total"
                          : `${pctEnfocada.toFixed(0)}%`}
                      </Text>
                      <Text style={styles.donaCentroMonto}>
                        $
                        {(categoriaFiltro === "Todas"
                          ? datosCategorias.total
                          : montoEnfocada
                        ).toFixed(0)}
                      </Text>
                    </View>
                  </View>
                );
              })()}

              {categoriaFiltro === "Todas" ? (
                <View style={styles.leyendaDona}>
                  {datosCategorias.items.map((cat) => (
                    <View key={cat.nombre} style={styles.filaLeyenda}>
                      <View
                        style={[
                          styles.dotColor,
                          { backgroundColor: cat.color },
                        ]}
                      />
                      <Ionicons
                        name={cat.icono as any}
                        size={15}
                        color={cat.color}
                      />
                      <Text style={styles.nombreLeyenda} numberOfLines={1}>
                        {cat.nombre}
                      </Text>
                      <Text style={styles.pctLeyenda}>
                        {cat.porcentaje.toFixed(0)}%
                      </Text>
                      <Text style={styles.montoLeyenda}>
                        ${cat.monto.toFixed(0)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.leyendaDona}>
                  <View style={styles.filaLeyenda}>
                    <View
                      style={[
                        styles.dotColor,
                        {
                          backgroundColor:
                            categoriaActiva?.color ??
                            estiloCategoriaFallback?.color ??
                            TEMA_CLARO.cardOscura,
                        },
                      ]}
                    />
                    <Text style={styles.nombreLeyenda} numberOfLines={1}>
                      {categoriaFiltro} (del total del periodo)
                    </Text>
                    <Text style={styles.pctLeyenda}>
                      {(
                        ((categoriaActiva?.monto ?? 0) /
                          datosCategorias.total) *
                        100
                      ).toFixed(0)}
                      %
                    </Text>
                    <Text style={styles.montoLeyenda}>
                      ${(categoriaActiva?.monto ?? 0).toFixed(0)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Mini calendario / selector de periodo */}
      <Modal
        visible={modalSelectorFechaAbierto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalSelectorFechaAbierto(false)}
      >
        <View style={styles.overlayCalendario}>
          <View style={styles.cardCalendario}>
            <View style={styles.headerCalendario}>
              <Text style={styles.tituloCalendario}>
                {periodo === "semanal"
                  ? "Selecciona un lunes"
                  : "Selecciona el año"}
              </Text>
              <TouchableOpacity
                onPress={() => setModalSelectorFechaAbierto(false)}
              >
                <Ionicons name="close" size={22} color={TEMA_CLARO.texto} />
              </TouchableOpacity>
            </View>

            {periodo === "semanal" ? (
              <>
                <View style={styles.navMes}>
                  <TouchableOpacity
                    style={styles.btnNavMes}
                    onPress={() =>
                      setMesCalendario(
                        new Date(
                          mesCalendario.getFullYear(),
                          mesCalendario.getMonth() - 1,
                          1,
                        ),
                      )
                    }
                  >
                    <Ionicons
                      name="chevron-back"
                      size={18}
                      color={TEMA_CLARO.texto}
                    />
                  </TouchableOpacity>
                  <Text style={styles.textoMesCalendario}>
                    {NOMBRES_MESES_LARGOS[mesCalendario.getMonth()]}{" "}
                    {mesCalendario.getFullYear()}
                  </Text>
                  <TouchableOpacity
                    style={styles.btnNavMes}
                    onPress={() =>
                      setMesCalendario(
                        new Date(
                          mesCalendario.getFullYear(),
                          mesCalendario.getMonth() + 1,
                          1,
                        ),
                      )
                    }
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={TEMA_CLARO.texto}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.filaDiasSemana}>
                  {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
                    <Text key={`${d}-${i}`} style={styles.diaSemanaLabel}>
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={styles.gridCalendario}>
                  {diasCalendario.map((celda, idx) => {
                    if (!celda.fecha) {
                      return (
                        <View key={`empty-${idx}`} style={styles.celdaDia} />
                      );
                    }
                    const clave = claveDiaLocal(celda.fecha);
                    const seleccionada = clave === claveLunesActual;
                    const habilitada = celda.esLunes;

                    return (
                      <TouchableOpacity
                        key={clave}
                        disabled={!habilitada}
                        style={[
                          styles.celdaDia,
                          habilitada && styles.celdaLunes,
                          seleccionada && styles.celdaSeleccionada,
                        ]}
                        onPress={() => {
                          setLunesSeleccionado(celda.fecha!);
                          setModalSelectorFechaAbierto(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.textoDia,
                            !habilitada && styles.textoDiaDisabled,
                            seleccionada && styles.textoDiaSeleccionado,
                          ]}
                        >
                          {celda.fecha.getDate()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.gridAnios}>
                {aniosDisponibles.map((anio) => {
                  const activo = anio === anioSeleccionado;
                  return (
                    <TouchableOpacity
                      key={anio}
                      style={[styles.chipAnio, activo && styles.chipAnioActivo]}
                      onPress={() => {
                        setAnioSeleccionado(anio);
                        setModalSelectorFechaAbierto(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.textoAnio,
                          activo && styles.textoAnioActivo,
                        ]}
                      >
                        {anio}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: TEMA_CLARO.fondo },
  content: { padding: 20, paddingTop: 54, paddingBottom: 44 },
  barraSuperior: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  botonVolver: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    justifyContent: "center",
    alignItems: "center",
  },
  tituloWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarBeagle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  titulo: { fontSize: 21, fontWeight: "800", color: TEMA_CLARO.texto },

  segmentoWrap: {
    flexDirection: "row",
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 16,
    padding: 5,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    marginBottom: 14,
    gap: 6,
  },
  segmentoBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
  },
  segmentoActivo: { backgroundColor: TEMA_CLARO.cardOscura },
  segmentoTexto: {
    color: TEMA_CLARO.textoSecundario,
    fontWeight: "700",
    fontSize: 14,
  },
  segmentoTextoActivo: { color: "#ffffff" },

  cardFiltro: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    marginBottom: 12,
  },
  pasoLabel: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },
  dropdownBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: TEMA_CLARO.fondo,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  dropdownIzq: { flexDirection: "row", alignItems: "center", gap: 10 },
  dropdownTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  listaDropdown: {
    marginTop: 8,
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    overflow: "hidden",
  },
  opcionDropdown: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  opcionDropdownActiva: { backgroundColor: TEMA_CLARO.acentoCrema },
  opcionTexto: { fontSize: 14, fontWeight: "600", color: TEMA_CLARO.texto },
  opcionTextoActiva: { color: TEMA_CLARO.cardOscura, fontWeight: "800" },

  filaFechaGrafica: { marginBottom: 12 },
  btnSelectorFecha: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  btnSelectorFechaDisabled: {
    backgroundColor: TEMA_CLARO.chipFondo,
    opacity: 0.85,
  },
  textoSelectorFecha: {
    fontSize: 13,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },

  tarjetaEscala: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    marginBottom: 14,
  },
  textoEscala: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 13,
    fontWeight: "600",
  },

  contenedorGrafica: {
    flexDirection: "row",
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    height: 255,
    marginBottom: 20,
  },
  ejeY: {
    justifyContent: "space-between",
    paddingRight: 10,
    paddingBottom: 28,
    paddingTop: 28,
    alignItems: "flex-end",
  },
  etiquetaEje: { color: TEMA_CLARO.textoSecundario, fontSize: 11 },
  scrollBarras: {
    alignItems: "flex-end",
    height: ALTURA_BARRA + 56,
    gap: 12,
    paddingRight: 8,
    paddingBottom: 4,
  },
  columnaMes: {
    width: 52,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  pillValor: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 6,
  },
  pillValorDestacado: {
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  valorBarra: { color: TEMA_CLARO.texto, fontSize: 11, fontWeight: "700" },
  valorBarraDestacado: { fontWeight: "800" },
  trackBarra: {
    width: 40,
    backgroundColor: "#eef2f6",
    borderRadius: 12,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barraGasto: {
    width: "100%",
    backgroundColor: "#f87171",
    borderRadius: 12,
  },
  barraMayorGasto: { backgroundColor: TEMA_CLARO.egreso },
  barraIngreso: {
    width: "100%",
    backgroundColor: "#4ade80",
    borderRadius: 12,
  },
  barraMayorIngreso: { backgroundColor: TEMA_CLARO.ingreso },
  etiquetaMes: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 8,
  },

  seccionHistorial: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  tituloHistorial: {
    fontSize: 16,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
    marginBottom: 10,
  },
  cardVacio: { paddingVertical: 14 },
  vacio: { color: TEMA_CLARO.textoSecundario, fontStyle: "italic" },
  filaHistorial: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    gap: 12,
  },
  badgeCat: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  infoMov: { flex: 1 },
  conceptoMov: { fontSize: 15, fontWeight: "700", color: TEMA_CLARO.texto },
  fechaMov: {
    fontSize: 12,
    color: TEMA_CLARO.textoSecundario,
    marginTop: 2,
  },
  montoIngreso: {
    fontSize: 15,
    fontWeight: "800",
    color: TEMA_CLARO.ingreso,
  },
  montoEgreso: { fontSize: 15, fontWeight: "800", color: TEMA_CLARO.egreso },

  seccionDona: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    marginTop: 16,
  },
  donaLayout: { alignItems: "center", gap: 16, marginTop: 6 },
  donaWrap: {
    width: 168,
    height: 168,
    justifyContent: "center",
    alignItems: "center",
  },
  donaCentro: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  donaCentroLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: TEMA_CLARO.textoSecundario,
  },
  donaCentroMonto: {
    fontSize: 18,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  leyendaDona: { width: "100%", gap: 10 },
  filaLeyenda: { flexDirection: "row", alignItems: "center", gap: 8 },
  dotColor: { width: 10, height: 10, borderRadius: 5 },
  nombreLeyenda: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  pctLeyenda: {
    fontSize: 12,
    fontWeight: "700",
    color: TEMA_CLARO.textoSecundario,
    minWidth: 34,
    textAlign: "right",
  },
  montoLeyenda: {
    fontSize: 13,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
    minWidth: 56,
    textAlign: "right",
  },

  overlayCalendario: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  cardCalendario: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  headerCalendario: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  tituloCalendario: {
    fontSize: 17,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  navMes: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  btnNavMes: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: TEMA_CLARO.fondo,
    justifyContent: "center",
    alignItems: "center",
  },
  textoMesCalendario: {
    fontSize: 15,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  filaDiasSemana: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  diaSemanaLabel: {
    width: "14.28%",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: TEMA_CLARO.textoSecundario,
  },
  gridCalendario: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  celdaDia: {
    width: "14.28%",
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 10,
    marginBottom: 4,
  },
  celdaLunes: {
    backgroundColor: TEMA_CLARO.chipFondo,
  },
  celdaSeleccionada: {
    backgroundColor: TEMA_CLARO.cardOscura,
  },
  textoDia: {
    fontSize: 14,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  textoDiaDisabled: {
    color: "#cbd5e1",
    fontWeight: "500",
  },
  textoDiaSeleccionado: {
    color: "#ffffff",
  },
  gridAnios: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  chipAnio: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: TEMA_CLARO.fondo,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  chipAnioActivo: {
    backgroundColor: TEMA_CLARO.cardOscura,
    borderColor: TEMA_CLARO.cardOscura,
  },
  textoAnio: {
    fontSize: 14,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  textoAnioActivo: {
    color: "#ffffff",
  },
  filtroDonaWrap: { marginBottom: 12 },
});
