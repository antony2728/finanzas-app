import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import CajaAhorrosModal from "../components/CajaAhorrosModal";
import GraficasMovimientoModal from "../components/GraficasMovimientoModal";
import TarjetasCategoriasModal, {
  TarjetaItem,
} from "../components/TarjetasCategoriasModal";
import {
  cargarEstadoCajaAhorros,
  ESTADO_INICIAL_CAJA,
  EstadoCajaAhorros,
  guardarEstadoCajaAhorros,
  obtenerClaveDiaLocal,
} from "../services/cajaAhorros";
import {
  cargarCajaAhorrosDesdeDrive,
  guardarCajaAhorrosEnDrive,
  mezclarEstadosCajaAhorros,
} from "../services/cajaAhorrosDrive";
import {
  CategoriaItem,
  CATEGORIAS_EGRESO_DEFAULT,
  CATEGORIAS_INGRESO_DEFAULT,
  mezclarCategorias,
  normalizarCategorias,
} from "../services/categorias";
import {
  cargarConfiguracionDesdeDrive,
  guardarConfiguracionEnDrive,
} from "../services/configDrive";
import { obtenerTokenGuardado } from "../services/googleAuth";
import {
  intentarSincronizarMovimiento,
  sincronizarPendientesEnSheet,
} from "../services/googleSheets";
import {
  cargarMovimientosDesdeDrive,
  guardarMovimientosEnDrive,
  mezclarMovimientos,
} from "../services/movimientosDrive";
import {
  sincronizarNotificacionesDeCorte,
  sincronizarNotificacionMediodiaAhorro,
} from "../services/notificacionesCorte";
import {
  actualizarSaldoEnWidgets,
  obtenerDiagnosticoWidgetIos,
} from "../services/widgetSaldo";
import { BIENVENIDA_STORAGE_KEY } from "./bienvenida";

type Movimiento = {
  id: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  concepto: string;
  metodo: string;
  fecha: string;
  fechaISO: string;
};

const STORAGE_KEYS = {
  MOVIMIENTOS: "@finanzas_movimientos",
  TARJETAS: "@finanzas_tarjetas",
  CAT_EGRESOS: "@finanzas_cat_egresos",
  CAT_INGRESOS: "@finanzas_cat_ingresos",
};

const BEAGLE_LOGO = require("../../assets/IconUI.webp");
const LOGO_CARGA = require("../../assets/Icono.webp");
const STORAGE_KEY_NOMBRE = "@finanzas_nombre_usuario";
const STORAGE_KEY_NOMBRE_SET = "@finanzas_nombre_configurado";

const TEMA_CLARO = {
  fondo: "#f4f6f9",
  superficie: "#ffffff",
  borde: "#e5e7eb",
  texto: "#0f172a",
  textoSecundario: "#64748b",
  cardOscura: "#0f2238",
  cardOscuraBorde: "#1e3a5f",
  acentoCrema: "#fbf0df",
  acentoCremaBorde: "#ead4b7",
  ingreso: "#16a34a",
  egreso: "#dc2626",
};

function resolverEstiloCategoria(
  concepto: string,
  tipo: "ingreso" | "egreso",
  categoriasEgreso: CategoriaItem[],
  categoriasIngreso: CategoriaItem[],
) {
  const lista = tipo === "ingreso" ? categoriasIngreso : categoriasEgreso;
  const match = lista.find(
    (c) => c.nombre.trim().toLowerCase() === concepto.trim().toLowerCase(),
  );
  if (match) {
    return { icono: match.icono, color: match.color };
  }
  return tipo === "ingreso"
    ? { icono: "cash", color: "#16a34a" }
    : { icono: "pricetag", color: "#2563eb" };
}

export default function Index() {
  const [montoTexto, setMontoTexto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [sincronizandoNube, setSincronizandoNube] = useState(false);

  // Categorías de egreso
  const [categoriasEgresoPersonalizadas, setCategoriasEgresoPersonalizadas] =
    useState<CategoriaItem[]>(CATEGORIAS_EGRESO_DEFAULT);
  const categoriasEgreso = [...categoriasEgresoPersonalizadas];
  const [categoriaEgresoSeleccionada, setCategoriaEgresoSeleccionada] =
    useState(CATEGORIAS_EGRESO_DEFAULT[0]?.nombre || "Comida");
  const [dropdownCategoriaAbierto, setDropdownCategoriaAbierto] =
    useState(false);

  // Categorías de ingreso
  const [categoriasIngresoPersonalizadas, setCategoriasIngresoPersonalizadas] =
    useState<CategoriaItem[]>(CATEGORIAS_INGRESO_DEFAULT);
  const categoriasIngreso = [...categoriasIngresoPersonalizadas];
  const [categoriaIngresoSeleccionada, setCategoriaIngresoSeleccionada] =
    useState(CATEGORIAS_INGRESO_DEFAULT[0]?.nombre || "Sueldo");
  const [dropdownCategoriaIngresoAbierto, setDropdownCategoriaIngresoAbierto] =
    useState(false);

  // Movimientos y totales
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const totalIngresos = movimientos
    .filter((item) => item.tipo === "ingreso")
    .reduce((acumulado, item) => acumulado + item.monto, 0);

  const totalEgresos = movimientos
    .filter((item) => item.tipo === "egreso")
    .reduce((acumulado, item) => acumulado + item.monto, 0);

  const saldoTotal = totalIngresos - totalEgresos;

  // Tarjetas y método de pago
  const [tarjetas, setTarjetas] = useState<TarjetaItem[]>([
    {
      id: "tarjeta-inicial",
      nombre: "Debito principal",
      tipo: "debito",
      tieneCorte: false,
      diaCorte: null,
    },
  ]);
  const [metodoSeleccionado, setMetodoSeleccionado] = useState("Efectivo");
  const [dropdownMetodoAbierto, setDropdownMetodoAbierto] = useState(false);

  // Navegación y modales
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [vistaActual, setVistaActual] = useState<
    "Inicio" | "Tarjetas" | "GraficasEgresos" | "GraficasIngresos"
  >("Inicio");
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false);
  const [tipoMovimiento, setTipoMovimiento] = useState<"ingreso" | "egreso">(
    "egreso",
  );

  // Caja de ahorros
  const [estadoCajaAhorro, setEstadoCajaAhorro] =
    useState<EstadoCajaAhorros>(ESTADO_INICIAL_CAJA);
  const [modalCajaAbierto, setModalCajaAbierto] = useState(false);

  const [datosCargados, setDatosCargados] = useState(false);
  const router = useRouter();

  const metodosPago = ["Efectivo", ...tarjetas.map((t) => t.nombre)];

  const irSeccion = (
    seccion: "Inicio" | "Tarjetas" | "GraficasEgresos" | "GraficasIngresos",
  ) => {
    setVistaActual(seccion);
    setMenuAbierto(false);
  };

  const [mesSeleccionado, setMesSeleccionado] = useState<string>("ACTUAL");
  const [modalMesAbierto, setModalMesAbierto] = useState(false);
  const [mostrarTodoHistorial, setMostrarTodoHistorial] = useState(false);
  const [modalMiBeagleAbierto, setModalMiBeagleAbierto] = useState(false);

  const opcionesMes = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const m of movimientos) {
      const fecha = m.fechaISO ? new Date(m.fechaISO) : new Date();
      if (Number.isNaN(fecha.getTime())) continue;
      const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
      if (!mapa.has(clave)) {
        const etiqueta = fecha.toLocaleDateString("es-MX", {
          month: "long",
          year: "numeric",
        });
        mapa.set(clave, etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1));
      }
    }
    return Array.from(mapa.entries());
  }, [movimientos]);

  const movimientosFiltrados = useMemo(() => {
    if (mesSeleccionado === "TODOS") return movimientos;
    const claveObjetivo =
      mesSeleccionado === "ACTUAL"
        ? `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
        : mesSeleccionado;

    const filtrados = movimientos.filter((m) => {
      if (!m.fechaISO) return true;
      const fecha = new Date(m.fechaISO);
      if (Number.isNaN(fecha.getTime())) return true;
      const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
      return clave === claveObjetivo;
    });

    return filtrados.length > 0 || mesSeleccionado !== "ACTUAL"
      ? filtrados
      : movimientos;
  }, [movimientos, mesSeleccionado]);

  const ingresosMes = movimientosFiltrados
    .filter((i) => i.tipo === "ingreso")
    .reduce((acc, i) => acc + i.monto, 0);
  const egresosMes = movimientosFiltrados
    .filter((i) => i.tipo === "egreso")
    .reduce((acc, i) => acc + i.monto, 0);
  const saldoMes = ingresosMes - egresosMes;

  const historialMostrado = mostrarTodoHistorial
    ? movimientosFiltrados
    : movimientosFiltrados.slice(0, 4);

  const obtenerFechaActual = () => {
    return new Date().toLocaleString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const registrarMovimiento = () => {
    const valor = parseFloat(montoTexto.replace(",", "."));
    if (isNaN(valor) || valor <= 0) return;

    const conceptoFinal =
      tipoMovimiento === "ingreso"
        ? categoriaIngresoSeleccionada === "Otro"
          ? concepto.trim() || "Otro ingreso"
          : categoriaIngresoSeleccionada
        : categoriaEgresoSeleccionada === "Otro"
          ? concepto.trim() || "Otro gasto"
          : categoriaEgresoSeleccionada;

    const nuevoMovimiento: Movimiento = {
      id: Date.now().toString(),
      tipo: tipoMovimiento,
      monto: valor,
      concepto: conceptoFinal,
      metodo: metodoSeleccionado,
      fecha: obtenerFechaActual(),
      fechaISO: new Date().toISOString(),
    };

    const movimientosActualizados = [nuevoMovimiento, ...movimientos];
    const nuevoTotalIngresos = movimientosActualizados
      .filter((item) => item.tipo === "ingreso")
      .reduce((acumulado, item) => acumulado + item.monto, 0);
    const nuevoTotalEgresos = movimientosActualizados
      .filter((item) => item.tipo === "egreso")
      .reduce((acumulado, item) => acumulado + item.monto, 0);
    const totalEnEseMomento = nuevoTotalIngresos - nuevoTotalEgresos;

    setMovimientos(movimientosActualizados);

    obtenerTokenGuardado()
      .then(async (token) => {
        if (!token) {
          await intentarSincronizarMovimiento(
            { ...nuevoMovimiento, totalEnEseMomento },
            null,
          );
          return;
        }

        await guardarMovimientosEnDrive(movimientosActualizados, token).catch(
          (e) => console.warn("No se pudo respaldar movimientos en Drive:", e),
        );

        await intentarSincronizarMovimiento(
          { ...nuevoMovimiento, totalEnEseMomento },
          token,
        );
      })
      .catch((err) => console.error("Error en sync desde app:", err));

    setMontoTexto("");
    setConcepto("");
    setCategoriaEgresoSeleccionada(
      categoriasEgresoPersonalizadas[0]?.nombre || "Otro",
    );
    setCategoriaIngresoSeleccionada(
      categoriasIngresoPersonalizadas[0]?.nombre || "Otro",
    );
    setDropdownCategoriaAbierto(false);
    setDropdownCategoriaIngresoAbierto(false);
    setDropdownMetodoAbierto(false);
    setModalRegistroAbierto(false);
  };

  const sincronizarConNubeYMezclar = async (
    token: string,
    movimientosBase: Movimiento[],
    tarjetasBase: TarjetaItem[],
    catEgresosBase: CategoriaItem[],
    catIngresosBase: CategoriaItem[],
  ) => {
    sincronizarPendientesEnSheet(token).catch((e) =>
      console.warn("Respaldo Sheets pendiente omitido:", e),
    );

    const [movsDrive, configNube] = await Promise.all([
      cargarMovimientosDesdeDrive(token).catch((e) => {
        console.warn("No se pudo leer movimientos JSON en Drive:", e);
        return null;
      }),
      cargarConfiguracionDesdeDrive(token),
    ]);

    const movsCombinados = mezclarMovimientos(movimientosBase, movsDrive || []);

    await AsyncStorage.setItem(
      STORAGE_KEYS.MOVIMIENTOS,
      JSON.stringify(movsCombinados),
    );
    setMovimientos(movsCombinados);

    if (movsCombinados.length > 0) {
      await guardarMovimientosEnDrive(movsCombinados, token).catch((e) =>
        console.warn("No se pudo actualizar JSON de movimientos en Drive:", e),
      );
    }

    const mapaTarjetas = new Map<string, TarjetaItem>();
    for (const t of tarjetasBase) {
      mapaTarjetas.set(t.nombre.trim().toLowerCase(), t);
    }
    if (configNube?.tarjetas) {
      for (const t of configNube.tarjetas) {
        const clave = t.nombre.trim().toLowerCase();
        if (!mapaTarjetas.has(clave)) {
          mapaTarjetas.set(clave, t);
        }
      }
    }
    const tarjetasCombinadas = Array.from(mapaTarjetas.values());
    setTarjetas(tarjetasCombinadas);

    const egresosCombinados = mezclarCategorias(
      catEgresosBase,
      configNube?.categoriasEgreso || [],
      "egreso",
    );
    const ingresosCombinados = mezclarCategorias(
      catIngresosBase,
      configNube?.categoriasIngreso || [],
      "ingreso",
    );

    setCategoriasEgresoPersonalizadas(egresosCombinados);
    setCategoriasIngresoPersonalizadas(ingresosCombinados);

    await guardarConfiguracionEnDrive(
      {
        tarjetas: tarjetasCombinadas,
        categoriasEgreso: egresosCombinados,
        categoriasIngreso: ingresosCombinados,
        actualizadoEn: new Date().toISOString(),
      },
      token,
    );
  };

  const handleActualizarCajaAhorro = async (nuevoEstado: EstadoCajaAhorros) => {
    setEstadoCajaAhorro(nuevoEstado);
    await guardarEstadoCajaAhorros(nuevoEstado);
    await sincronizarNotificacionMediodiaAhorro(nuevoEstado.activa);

    const token = await obtenerTokenGuardado();
    if (token) {
      guardarCajaAhorrosEnDrive(nuevoEstado, token).catch((e) =>
        console.warn("No se pudo respaldar caja en Drive:", e),
      );
    }
  };
  const hoyClaveRacha = obtenerClaveDiaLocal();
  const rachaActiva = estadoCajaAhorro.activa
    ? estadoCajaAhorro.rachaActual
    : 0;
  const cumplioRachaHoy =
    estadoCajaAhorro.activa &&
    estadoCajaAhorro.ultimoDiaCumplido === hoyClaveRacha;

  const [nombreUsuario, setNombreUsuario] = useState("");
  const [modalNombreVisible, setModalNombreVisible] = useState(false);
  const [nombreBorrador, setNombreBorrador] = useState("");

  const guardarNombreUsuario = async (valor: string) => {
    const limpio = valor.trim() || "Usuario";
    setNombreUsuario(limpio);
    setModalNombreVisible(false);
    await AsyncStorage.multiSet([
      [STORAGE_KEY_NOMBRE, limpio],
      [STORAGE_KEY_NOMBRE_SET, "true"],
    ]);

    const token = await obtenerTokenGuardado();
    if (token) {
      guardarConfiguracionEnDrive(
        {
          tarjetas,
          categoriasEgreso: categoriasEgresoPersonalizadas,
          categoriasIngreso: categoriasIngresoPersonalizadas,
          nombreUsuario: limpio,
          actualizadoEn: new Date().toISOString(),
        },
        token,
      ).catch(() => {});
    }
  };

  useEffect(() => {
    if (!datosCargados) return;

    const verificarBienvenidaYSync = async () => {
      const vista = await AsyncStorage.getItem(BIENVENIDA_STORAGE_KEY);
      if (vista !== "true") {
        router.replace("/bienvenida");
        return;
      }

      const token = await obtenerTokenGuardado();
      if (!token) return;

      setSincronizandoNube(true);

      try {
        await Promise.race([
          (async () => {
            try {
              const [movsRaw, tarjRaw, catEgrRaw, catIngRaw] =
                await Promise.all([
                  AsyncStorage.getItem(STORAGE_KEYS.MOVIMIENTOS),
                  AsyncStorage.getItem(STORAGE_KEYS.TARJETAS),
                  AsyncStorage.getItem(STORAGE_KEYS.CAT_EGRESOS),
                  AsyncStorage.getItem(STORAGE_KEYS.CAT_INGRESOS),
                ]);

              await sincronizarConNubeYMezclar(
                token,
                movsRaw ? JSON.parse(movsRaw) : [],
                tarjRaw ? JSON.parse(tarjRaw) : [],
                catEgrRaw
                  ? JSON.parse(catEgrRaw)
                  : categoriasEgresoPersonalizadas,
                catIngRaw
                  ? JSON.parse(catIngRaw)
                  : categoriasIngresoPersonalizadas,
              );
            } catch (e) {
              console.warn("Error sync Sheets/Drive al iniciar:", e);
            }

            const cajaCargada = await cargarEstadoCajaAhorros();
            setEstadoCajaAhorro(cajaCargada);
            await sincronizarNotificacionMediodiaAhorro(cajaCargada.activa);

            try {
              const cajaNube = await cargarCajaAhorrosDesdeDrive(token);
              if (cajaNube) {
                const cajaMezclada = mezclarEstadosCajaAhorros(
                  cajaCargada,
                  cajaNube,
                );
                setEstadoCajaAhorro(cajaMezclada);
                await guardarEstadoCajaAhorros(cajaMezclada);
                await sincronizarNotificacionMediodiaAhorro(
                  cajaMezclada.activa,
                );
                await guardarCajaAhorrosEnDrive(cajaMezclada, token);
              } else if (cajaCargada.activa) {
                await guardarCajaAhorrosEnDrive(cajaCargada, token);
              }
            } catch (e) {
              console.error(
                "No se pudo sincronizar caja de ahorros desde Drive:",
                e,
              );
            }
          })(),
          new Promise((resolve) => setTimeout(resolve, 15000)),
        ]);
      } finally {
        setSincronizandoNube(false);
      }
    };

    verificarBienvenidaYSync();
  }, [datosCargados, router]);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [
          movimientosGuardados,
          tarjetasGuardadas,
          catEgresosGuardadas,
          catIngresosGuardadas,
        ] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.MOVIMIENTOS),
          AsyncStorage.getItem(STORAGE_KEYS.TARJETAS),
          AsyncStorage.getItem(STORAGE_KEYS.CAT_EGRESOS),
          AsyncStorage.getItem(STORAGE_KEYS.CAT_INGRESOS),
        ]);

        if (movimientosGuardados !== null) {
          setMovimientos(JSON.parse(movimientosGuardados));
        }
        if (tarjetasGuardadas !== null) {
          setTarjetas(JSON.parse(tarjetasGuardadas));
        }
        if (catEgresosGuardadas !== null) {
          const parsedEgresos = normalizarCategorias(
            JSON.parse(catEgresosGuardadas),
            "egreso",
          );
          setCategoriasEgresoPersonalizadas(parsedEgresos);
          setCategoriaEgresoSeleccionada(parsedEgresos[0]?.nombre || "Otro");
        }
        if (catIngresosGuardadas !== null) {
          const parsedIngresos = normalizarCategorias(
            JSON.parse(catIngresosGuardadas),
            "ingreso",
          );
          setCategoriasIngresoPersonalizadas(parsedIngresos);
          setCategoriaIngresoSeleccionada(parsedIngresos[0]?.nombre || "Otro");
        }
      } catch (error) {
        console.error("Error al cargar datos locales:", error);
      } finally {
        setDatosCargados(true);
      }
    };

    cargarDatos();
  }, []);

  useEffect(() => {
    if (!datosCargados) return;
    AsyncStorage.setItem(
      STORAGE_KEYS.MOVIMIENTOS,
      JSON.stringify(movimientos),
    ).catch((e) => console.error("Error guardando movimientos:", e));

    const saldoSeguro = Number.isFinite(saldoTotal) ? saldoTotal : 0;
    actualizarSaldoEnWidgets(`$${saldoSeguro.toFixed(2)}`);
  }, [movimientos, datosCargados, saldoTotal]);

  useEffect(() => {
    if (!datosCargados) return;
    AsyncStorage.setItem(STORAGE_KEYS.TARJETAS, JSON.stringify(tarjetas)).catch(
      (e) => console.error("Error guardando tarjetas:", e),
    );

    sincronizarNotificacionesDeCorte(tarjetas).catch((e) =>
      console.warn("No se pudieron programar notificaciones de corte:", e),
    );

    obtenerTokenGuardado().then((token) => {
      if (token) {
        guardarConfiguracionEnDrive(
          {
            tarjetas,
            categoriasEgreso: categoriasEgresoPersonalizadas,
            categoriasIngreso: categoriasIngresoPersonalizadas,
            actualizadoEn: new Date().toISOString(),
          },
          token,
        ).catch(() => {});
      }
    });
  }, [tarjetas, datosCargados]);

  useEffect(() => {
    if (!datosCargados) return;
    AsyncStorage.setItem(
      STORAGE_KEYS.CAT_EGRESOS,
      JSON.stringify(categoriasEgresoPersonalizadas),
    ).catch((e) => console.error("Error guardando categorías de egreso:", e));
    obtenerTokenGuardado().then((token) => {
      if (token) {
        guardarConfiguracionEnDrive(
          {
            tarjetas,
            categoriasEgreso: categoriasEgresoPersonalizadas,
            categoriasIngreso: categoriasIngresoPersonalizadas,
            actualizadoEn: new Date().toISOString(),
          },
          token,
        ).catch(() => {});
      }
    });
  }, [categoriasEgresoPersonalizadas, datosCargados]);

  useEffect(() => {
    if (!datosCargados) return;
    AsyncStorage.setItem(
      STORAGE_KEYS.CAT_INGRESOS,
      JSON.stringify(categoriasIngresoPersonalizadas),
    ).catch((e) => console.error("Error guardando categorías de ingreso:", e));
    obtenerTokenGuardado().then((token) => {
      if (token) {
        guardarConfiguracionEnDrive(
          {
            tarjetas,
            categoriasEgreso: categoriasEgresoPersonalizadas,
            categoriasIngreso: categoriasIngresoPersonalizadas,
            actualizadoEn: new Date().toISOString(),
          },
          token,
        ).catch(() => {});
      }
    });
  }, [categoriasIngresoPersonalizadas, datosCargados]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (estado) => {
      if (estado === "active") {
        setVistaActual("Inicio");
        setMenuAbierto(false);
        setModalRegistroAbierto(false);
        setModalCajaAbierto(false);
        setModalMiBeagleAbierto(false);
        setModalMesAbierto(false);
        const cajaActual = await cargarEstadoCajaAhorros();
        setEstadoCajaAhorro(cajaActual);
        await sincronizarNotificacionMediodiaAhorro(cajaActual.activa);

        const movs = await AsyncStorage.getItem(STORAGE_KEYS.MOVIMIENTOS);
        if (movs !== null) setMovimientos(JSON.parse(movs));
        if (datosCargados) {
          sincronizarNotificacionesDeCorte(tarjetas).catch(() => {});
        }
      }
    });
    return () => sub.remove();
  }, [datosCargados, tarjetas]);

  const [debugWidget, setDebugWidget] = useState("pendiente");

  useEffect(() => {
    if (!datosCargados) return;
    const saldoSeguro = Number.isFinite(saldoTotal) ? saldoTotal : 0;
    actualizarSaldoEnWidgets(`$${saldoSeguro.toFixed(2)}`);
    if (Platform.OS === "ios") {
      setDebugWidget(obtenerDiagnosticoWidgetIos());
    }
  }, [datosCargados, saldoTotal]);

  const etiquetaMesActual =
    mesSeleccionado === "TODOS"
      ? "Todos los meses"
      : opcionesMes.find(([clave]) => clave === mesSeleccionado)?.[1] ||
        "Hoy, Diciembre 2026";

  return (
    <View style={estilosClaro.pantalla}>
      <ScrollView
        style={estilosClaro.pantalla}
        contentContainerStyle={estilosClaro.scrollContenido}
      >
        {/* 1. HEADER: Beagle + Bienvenido + Racha + Perfil */}
        <View style={estilosClaro.headerRow}>
          <View style={estilosClaro.headerIzq}>
            <Image source={BEAGLE_LOGO} style={estilosClaro.avatarBeagle} />
            <View>
              <Text style={estilosClaro.bienvenidoTexto}>Bienvenido</Text>
              <TouchableOpacity
                onPress={() => {
                  setNombreBorrador(nombreUsuario);
                  setModalNombreVisible(true);
                }}
              >
                <Text style={estilosClaro.nombreUsuario}>
                  {nombreUsuario || "Tu nombre"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={estilosClaro.headerDer}>
            <TouchableOpacity
              style={[
                styles.botonRachaHeader,
                cumplioRachaHoy
                  ? styles.botonRachaCumplida
                  : rachaActiva > 0
                    ? styles.botonRachaPendiente
                    : styles.botonRachaInactiva,
              ]}
              onPress={() => setModalCajaAbierto(true)}
              accessibilityLabel="Abrir caja de ahorros y racha"
            >
              <Text
                style={[
                  styles.textoRachaHeader,
                  cumplioRachaHoy
                    ? styles.textoRachaCumplida
                    : rachaActiva > 0
                      ? styles.textoRachaPendiente
                      : styles.textoRachaInactiva,
                ]}
              >
                🔥 {rachaActiva}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Selector de mes */}
        <TouchableOpacity
          style={estilosClaro.selectorMes}
          onPress={() => setModalMesAbierto(true)}
        >
          <Text style={estilosClaro.textoMes}>{etiquetaMesActual}</Text>
          <Ionicons name="chevron-down" size={16} color="#64748b" />
        </TouchableOpacity>

        {/* 2. CARD OSCURA: Saldo Total + MXN + Ingresos / Egresos */}
        <View style={estilosClaro.cardSaldo}>
          <Image
            source={BEAGLE_LOGO}
            style={estilosClaro.marcaAguaBeagle}
            resizeMode="contain"
          />
          <Text style={estilosClaro.etiquetaSaldoClaro}>Saldo Total</Text>
          <View style={estilosClaro.filaSaldo}>
            <Text style={estilosClaro.montoGrande}>
              ${saldoMes.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </Text>
            <Text style={estilosClaro.monedaEtiqueta}>MXN</Text>
          </View>

          <View style={estilosClaro.divisorOscuro} />

          <View style={estilosClaro.filaMetricas}>
            <View style={estilosClaro.metricaCol}>
              <View style={estilosClaro.badgeFlecha}>
                <Ionicons name="arrow-up" size={16} color="#4ade80" />
              </View>
              <View>
                <Text style={estilosClaro.metricaTitulo}>Ingresos</Text>
                <Text style={estilosClaro.metricaIngreso}>
                  +$
                  {ingresosMes.toLocaleString("es-MX", {
                    minimumFractionDigits: 2,
                  })}
                </Text>
              </View>
            </View>

            <View style={estilosClaro.separadorVertical} />

            <View style={estilosClaro.metricaCol}>
              <View style={estilosClaro.badgeFlecha}>
                <Ionicons name="arrow-down" size={16} color="#f87171" />
              </View>
              <View>
                <Text style={estilosClaro.metricaTitulo}>Egresos</Text>
                <Text style={estilosClaro.metricaEgreso}>
                  -$
                  {egresosMes.toLocaleString("es-MX", {
                    minimumFractionDigits: 2,
                  })}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 3. BOTÓN CREMA: + Agregar Movimiento */}
        <TouchableOpacity
          style={estilosClaro.btnAgregarMov}
          onPress={() => setModalRegistroAbierto(true)}
        >
          <Text style={estilosClaro.textoAgregarMov}>+ Agregar Movimiento</Text>
        </TouchableOpacity>

        {/* 4. HISTORIAL RECIENTE con badge de color/icono */}
        <View style={estilosClaro.cardHistorial}>
          <View style={estilosClaro.historialHeader}>
            <Text style={estilosClaro.tituloHistorialClaro}>
              Historial Reciente
            </Text>
            <TouchableOpacity
              onPress={() => setMostrarTodoHistorial((prev) => !prev)}
            >
              <Text style={estilosClaro.verTodoTexto}>
                {mostrarTodoHistorial ? "Ver menos" : "Ver todo"}
              </Text>
            </TouchableOpacity>
          </View>

          {historialMostrado.length === 0 ? (
            <Text style={estilosClaro.vacioClaro}>
              Aún no hay movimientos registrados.
            </Text>
          ) : (
            historialMostrado.map((item, idx) => {
              const esIngreso = item.tipo === "ingreso";
              const estiloCat = resolverEstiloCategoria(
                item.concepto,
                item.tipo,
                categoriasEgresoPersonalizadas,
                categoriasIngresoPersonalizadas,
              );
              const esUltimo = idx === historialMostrado.length - 1;

              return (
                <View
                  key={item.id}
                  style={[
                    estilosClaro.filaMov,
                    esUltimo && { borderBottomWidth: 0 },
                  ]}
                >
                  <View
                    style={[
                      estilosClaro.badgeCatClaro,
                      { backgroundColor: `${estiloCat.color}20` },
                    ]}
                  >
                    <Ionicons
                      name={estiloCat.icono as any}
                      size={20}
                      color={estiloCat.color}
                    />
                  </View>

                  <View style={styles.infoMovimiento}>
                    <Text style={estilosClaro.conceptoClaro}>
                      {item.concepto}
                    </Text>
                    <Text style={estilosClaro.fechaClaro}>{item.fecha}</Text>
                  </View>

                  <Text
                    style={
                      esIngreso
                        ? estilosClaro.montoIngresoClaro
                        : estilosClaro.montoEgresoClaro
                    }
                  >
                    {esIngreso ? "+" : "-"}${item.monto.toFixed(2)}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* 5. BOTTOM TAB BAR con círculo central elevado */}
      <View style={estilosClaro.tabBar}>
        <TouchableOpacity
          style={estilosClaro.tabItem}
          onPress={() => irSeccion("Tarjetas")}
        >
          <Ionicons
            name="card-outline"
            size={22}
            color={vistaActual === "Tarjetas" ? "#0f2238" : "#64748b"}
          />
          <Text
            style={[
              estilosClaro.tabTexto,
              vistaActual === "Tarjetas" && estilosClaro.tabTextoActivo,
            ]}
          >
            Tarjetas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={estilosClaro.tabItem}
          onPress={() => irSeccion("GraficasEgresos")}
        >
          <Ionicons
            name="arrow-down"
            size={22}
            color={vistaActual === "GraficasEgresos" ? "#0f2238" : "#64748b"}
          />
          <Text
            style={[
              estilosClaro.tabTexto,
              vistaActual === "GraficasEgresos" && estilosClaro.tabTextoActivo,
            ]}
          >
            Egresos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={estilosClaro.tabCentroWrap}
          onPress={() => irSeccion("Inicio")}
        >
          <View style={estilosClaro.tabCentroCirculo}>
            <Ionicons name="home" size={24} color="#f59e0b" />
          </View>
          <Text style={estilosClaro.tabCentroTexto}>Inicio</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={estilosClaro.tabItem}
          onPress={() => irSeccion("GraficasIngresos")}
        >
          <Ionicons
            name="arrow-up"
            size={22}
            color={vistaActual === "GraficasIngresos" ? "#0f2238" : "#64748b"}
          />
          <Text
            style={[
              estilosClaro.tabTexto,
              vistaActual === "GraficasIngresos" && estilosClaro.tabTextoActivo,
            ]}
          >
            Ingresos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={estilosClaro.tabItem}
          onPress={() => setModalCajaAbierto(true)}
        >
          <Ionicons
            name={modalCajaAbierto ? "wallet" : "wallet-outline"}
            size={22}
            color={modalCajaAbierto ? "#0f2238" : "#64748b"}
          />
          <Text
            style={[
              estilosClaro.tabTexto,
              modalCajaAbierto && estilosClaro.tabTextoActivo,
            ]}
          >
            Ahorros
          </Text>
        </TouchableOpacity>
      </View>

      {/* Selector de mes */}
      <Modal
        visible={modalMesAbierto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalMesAbierto(false)}
      >
        <View style={styles.overlayMenu}>
          <View style={estilosClaro.modalMesCard}>
            <Text style={estilosClaro.tituloHistorialClaro}>
              Filtrar por mes
            </Text>

            <TouchableOpacity
              style={estilosClaro.opcionMes}
              onPress={() => {
                setMesSeleccionado("ACTUAL");
                setModalMesAbierto(false);
              }}
            >
              <Text style={estilosClaro.conceptoClaro}>Mes actual</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={estilosClaro.opcionMes}
              onPress={() => {
                setMesSeleccionado("TODOS");
                setModalMesAbierto(false);
              }}
            >
              <Text style={estilosClaro.conceptoClaro}>Todos los meses</Text>
            </TouchableOpacity>

            {opcionesMes.map(([clave, etiqueta]) => (
              <TouchableOpacity
                key={clave}
                style={estilosClaro.opcionMes}
                onPress={() => {
                  setMesSeleccionado(clave);
                  setModalMesAbierto(false);
                }}
              >
                <Text style={estilosClaro.conceptoClaro}>{etiqueta}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={styles.fondoOscuro}
            activeOpacity={1}
            onPress={() => setModalMesAbierto(false)}
          />
        </View>
      </Modal>

      {/* Modal rápido de Mi Beagle */}
      <Modal
        visible={modalMiBeagleAbierto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalMiBeagleAbierto(false)}
      >
        <View style={styles.overlayMenu}>
          <View style={styles.barraLateral}>
            <View style={styles.encabezadoLateral}>
              <Text style={styles.tituloLateral}>Mi Beagle</Text>
              <TouchableOpacity onPress={() => setModalMiBeagleAbierto(false)}>
                <Text style={styles.botonCerrar}>✕</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.opcionMenu}
              onPress={() => {
                setModalMiBeagleAbierto(false);
                setModalCajaAbierto(true);
              }}
            >
              <Text style={styles.textoOpcionMenu}>Caja de ahorros</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionMenu}
              onPress={() => {
                setModalMiBeagleAbierto(false);
                setMenuAbierto(true);
              }}
            >
              <Text style={styles.textoOpcionMenu}>Menú completo</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.fondoOscuro}
            activeOpacity={1}
            onPress={() => setModalMiBeagleAbierto(false)}
          />
        </View>
      </Modal>

      {/* Barra lateral con secciones */}
      <Modal
        visible={menuAbierto}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuAbierto(false)}
      >
        <View style={styles.overlayMenu}>
          <View style={styles.barraLateral}>
            <View style={styles.encabezadoLateral}>
              <Text style={styles.tituloLateral}>Menú</Text>
              <TouchableOpacity onPress={() => setMenuAbierto(false)}>
                <Text style={styles.botonCerrar}>✕</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.opcionMenu,
                vistaActual === "Inicio" && styles.opcionMenuActiva,
              ]}
              onPress={() => irSeccion("Inicio")}
            >
              <Text style={styles.textoOpcionMenu}>Inicio</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.opcionMenu,
                vistaActual === "Tarjetas" && styles.opcionMenuActiva,
              ]}
              onPress={() => irSeccion("Tarjetas")}
            >
              <Text style={styles.textoOpcionMenu}>Tarjetas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.opcionMenu,
                vistaActual === "GraficasEgresos" && styles.opcionMenuActiva,
              ]}
              onPress={() => irSeccion("GraficasEgresos")}
            >
              <Text style={styles.textoOpcionMenu}>Egresos</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.opcionMenu,
                vistaActual === "GraficasIngresos" && styles.opcionMenuActiva,
              ]}
              onPress={() => irSeccion("GraficasIngresos")}
            >
              <Text style={styles.textoOpcionMenu}>Ingresos</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionMenu}
              onPress={() => {
                setMenuAbierto(false);
                setModalCajaAbierto(true);
              }}
            >
              <Text style={styles.textoOpcionMenu}>Caja de ahorros</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.fondoOscuro}
            activeOpacity={1}
            onPress={() => setMenuAbierto(false)}
          />
        </View>
      </Modal>

      {/* Ventana de registro: 1. Tipo -> 2. Método -> 3. Cantidad -> 4. Nombre */}
      <Modal
        visible={modalRegistroAbierto}
        animationType="slide"
        onRequestClose={() => setModalRegistroAbierto(false)}
      >
        <ScrollView
          style={estilosModalClaro.container}
          contentContainerStyle={estilosModalClaro.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={estilosModalClaro.header}>
            <TouchableOpacity
              style={estilosModalClaro.btnVolver}
              onPress={() => setModalRegistroAbierto(false)}
            >
              <Ionicons name="arrow-back" size={20} color="#0f172a" />
            </TouchableOpacity>
            <View style={estilosModalClaro.headerCentro}>
              <Image source={BEAGLE_LOGO} style={estilosModalClaro.miniLogo} />
              <Text style={estilosModalClaro.titulo}>Nuevo movimiento</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          {/* 1. Ingreso o Egreso */}
          <View style={estilosModalClaro.card}>
            <Text style={estilosModalClaro.pasoLabel}>
              1. ¿Es ingreso o egreso?
            </Text>
            <View style={estilosModalClaro.segmentoWrap}>
              <TouchableOpacity
                style={[
                  estilosModalClaro.segmentoBtn,
                  tipoMovimiento === "ingreso" &&
                    estilosModalClaro.segmentoIngresoActivo,
                ]}
                onPress={() => setTipoMovimiento("ingreso")}
              >
                <Ionicons
                  name="arrow-up"
                  size={16}
                  color={tipoMovimiento === "ingreso" ? "#ffffff" : "#64748b"}
                />
                <Text
                  style={[
                    estilosModalClaro.segmentoTexto,
                    tipoMovimiento === "ingreso" &&
                      estilosModalClaro.segmentoTextoActivo,
                  ]}
                >
                  Ingreso
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  estilosModalClaro.segmentoBtn,
                  tipoMovimiento === "egreso" &&
                    estilosModalClaro.segmentoEgresoActivo,
                ]}
                onPress={() => setTipoMovimiento("egreso")}
              >
                <Ionicons
                  name="arrow-down"
                  size={16}
                  color={tipoMovimiento === "egreso" ? "#ffffff" : "#64748b"}
                />
                <Text
                  style={[
                    estilosModalClaro.segmentoTexto,
                    tipoMovimiento === "egreso" &&
                      estilosModalClaro.segmentoTextoActivo,
                  ]}
                >
                  Egreso
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Método de pago */}
          <View style={estilosModalClaro.card}>
            <Text style={estilosModalClaro.pasoLabel}>2. Método de pago</Text>
            <TouchableOpacity
              style={estilosModalClaro.dropdownBtn}
              onPress={() => {
                setDropdownMetodoAbierto((prev) => !prev);
                setDropdownCategoriaAbierto(false);
                setDropdownCategoriaIngresoAbierto(false);
              }}
            >
              <View style={estilosModalClaro.dropdownIzq}>
                <View style={estilosModalClaro.badgeNeutro}>
                  <Ionicons
                    name={
                      metodoSeleccionado === "Efectivo"
                        ? "cash-outline"
                        : "card-outline"
                    }
                    size={18}
                    color="#0f2238"
                  />
                </View>
                <Text style={estilosModalClaro.dropdownTexto}>
                  {metodoSeleccionado}
                </Text>
              </View>
              <Ionicons
                name={dropdownMetodoAbierto ? "chevron-up" : "chevron-down"}
                size={18}
                color="#64748b"
              />
            </TouchableOpacity>

            {dropdownMetodoAbierto && (
              <View style={estilosModalClaro.listaDropdown}>
                {metodosPago.map((metodo, index) => {
                  const activo = metodoSeleccionado === metodo;
                  const esUltimo = index === metodosPago.length - 1;
                  return (
                    <TouchableOpacity
                      key={metodo}
                      style={[
                        estilosModalClaro.opcionDropdown,
                        activo && estilosModalClaro.opcionDropdownActiva,
                        esUltimo && { borderBottomWidth: 0 },
                      ]}
                      onPress={() => {
                        setMetodoSeleccionado(metodo);
                        setDropdownMetodoAbierto(false);
                      }}
                    >
                      <Text
                        style={[
                          estilosModalClaro.opcionTexto,
                          activo && estilosModalClaro.opcionTextoActiva,
                        ]}
                      >
                        {metodo}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* 3. Cantidad */}
          <View style={estilosModalClaro.card}>
            <Text style={estilosModalClaro.pasoLabel}>3. Cantidad</Text>
            <View style={estilosModalClaro.inputMontoWrap}>
              <Text style={estilosModalClaro.prefijoMonto}>$</Text>
              <TextInput
                style={estilosModalClaro.inputMonto}
                placeholder="0.00"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={montoTexto}
                onChangeText={setMontoTexto}
              />
              <Text style={estilosModalClaro.sufijoMoneda}>MXN</Text>
            </View>
          </View>

          {/* 4. Categoría / concepto */}
          <View style={estilosModalClaro.card}>
            {tipoMovimiento === "egreso" ? (
              <>
                <Text style={estilosModalClaro.pasoLabel}>
                  4. Categoría del egreso
                </Text>
                <TouchableOpacity
                  style={estilosModalClaro.dropdownBtn}
                  onPress={() =>
                    setDropdownCategoriaAbierto(!dropdownCategoriaAbierto)
                  }
                >
                  {(() => {
                    const estiloActual = resolverEstiloCategoria(
                      categoriaEgresoSeleccionada,
                      "egreso",
                      categoriasEgresoPersonalizadas,
                      categoriasIngresoPersonalizadas,
                    );
                    return (
                      <View style={estilosModalClaro.dropdownIzq}>
                        <View
                          style={[
                            estilosModalClaro.badgeCat,
                            { backgroundColor: `${estiloActual.color}20` },
                          ]}
                        >
                          <Ionicons
                            name={estiloActual.icono as any}
                            size={18}
                            color={estiloActual.color}
                          />
                        </View>
                        <Text style={estilosModalClaro.dropdownTexto}>
                          {categoriaEgresoSeleccionada}
                        </Text>
                      </View>
                    );
                  })()}
                  <Ionicons
                    name={
                      dropdownCategoriaAbierto ? "chevron-up" : "chevron-down"
                    }
                    size={18}
                    color="#64748b"
                  />
                </TouchableOpacity>

                {dropdownCategoriaAbierto && (
                  <View style={estilosModalClaro.listaDropdown}>
                    {categoriasEgreso.map((cat, index) => {
                      const activo = categoriaEgresoSeleccionada === cat.nombre;
                      const esUltimo = index === categoriasEgreso.length - 1;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            estilosModalClaro.opcionDropdown,
                            activo && estilosModalClaro.opcionDropdownActiva,
                            esUltimo && { borderBottomWidth: 0 },
                          ]}
                          onPress={() => {
                            setCategoriaEgresoSeleccionada(cat.nombre);
                            setDropdownCategoriaAbierto(false);
                            if (cat.nombre !== "Otro") setConcepto("");
                          }}
                        >
                          <View style={estilosModalClaro.dropdownIzq}>
                            <View
                              style={[
                                estilosModalClaro.badgeCatSm,
                                { backgroundColor: `${cat.color}20` },
                              ]}
                            >
                              <Ionicons
                                name={cat.icono as any}
                                size={15}
                                color={cat.color}
                              />
                            </View>
                            <Text
                              style={[
                                estilosModalClaro.opcionTexto,
                                activo && estilosModalClaro.opcionTextoActiva,
                              ]}
                            >
                              {cat.nombre}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {categoriaEgresoSeleccionada === "Otro" && (
                  <TextInput
                    style={estilosModalClaro.inputConcepto}
                    placeholder="Escribe un nombre de gasto"
                    placeholderTextColor="#94a3b8"
                    value={concepto}
                    onChangeText={setConcepto}
                    autoFocus
                  />
                )}
              </>
            ) : (
              <>
                <Text style={estilosModalClaro.pasoLabel}>
                  4. Categoría del ingreso
                </Text>
                <TouchableOpacity
                  style={estilosModalClaro.dropdownBtn}
                  onPress={() =>
                    setDropdownCategoriaIngresoAbierto(
                      !dropdownCategoriaIngresoAbierto,
                    )
                  }
                >
                  {(() => {
                    const estiloActual = resolverEstiloCategoria(
                      categoriaIngresoSeleccionada,
                      "ingreso",
                      categoriasEgresoPersonalizadas,
                      categoriasIngresoPersonalizadas,
                    );
                    return (
                      <View style={estilosModalClaro.dropdownIzq}>
                        <View
                          style={[
                            estilosModalClaro.badgeCat,
                            { backgroundColor: `${estiloActual.color}20` },
                          ]}
                        >
                          <Ionicons
                            name={estiloActual.icono as any}
                            size={18}
                            color={estiloActual.color}
                          />
                        </View>
                        <Text style={estilosModalClaro.dropdownTexto}>
                          {categoriaIngresoSeleccionada}
                        </Text>
                      </View>
                    );
                  })()}
                  <Ionicons
                    name={
                      dropdownCategoriaIngresoAbierto
                        ? "chevron-up"
                        : "chevron-down"
                    }
                    size={18}
                    color="#64748b"
                  />
                </TouchableOpacity>

                {dropdownCategoriaIngresoAbierto && (
                  <View style={estilosModalClaro.listaDropdown}>
                    {categoriasIngreso.map((cat, index) => {
                      const activo =
                        categoriaIngresoSeleccionada === cat.nombre;
                      const esUltimo = index === categoriasIngreso.length - 1;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            estilosModalClaro.opcionDropdown,
                            activo && estilosModalClaro.opcionDropdownActiva,
                            esUltimo && { borderBottomWidth: 0 },
                          ]}
                          onPress={() => {
                            setCategoriaIngresoSeleccionada(cat.nombre);
                            setDropdownCategoriaIngresoAbierto(false);
                            if (cat.nombre !== "Otro") setConcepto("");
                          }}
                        >
                          <View style={estilosModalClaro.dropdownIzq}>
                            <View
                              style={[
                                estilosModalClaro.badgeCatSm,
                                { backgroundColor: `${cat.color}20` },
                              ]}
                            >
                              <Ionicons
                                name={cat.icono as any}
                                size={15}
                                color={cat.color}
                              />
                            </View>
                            <Text
                              style={[
                                estilosModalClaro.opcionTexto,
                                activo && estilosModalClaro.opcionTextoActiva,
                              ]}
                            >
                              {cat.nombre}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {categoriaIngresoSeleccionada === "Otro" && (
                  <TextInput
                    style={estilosModalClaro.inputConcepto}
                    placeholder="Escribe el nombre del ingreso"
                    placeholderTextColor="#94a3b8"
                    value={concepto}
                    onChangeText={setConcepto}
                    autoFocus
                  />
                )}
              </>
            )}
          </View>

          <TouchableOpacity
            style={[
              estilosModalClaro.btnGuardar,
              tipoMovimiento === "ingreso"
                ? estilosModalClaro.btnGuardarIngreso
                : estilosModalClaro.btnGuardarEgreso,
            ]}
            onPress={registrarMovimiento}
          >
            <Text style={estilosModalClaro.btnGuardarTexto}>
              Guardar {tipoMovimiento === "ingreso" ? "ingreso" : "egreso"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </Modal>

      {/* Modales modulares */}
      <TarjetasCategoriasModal
        visible={vistaActual === "Tarjetas"}
        onCerrar={() => setVistaActual("Inicio")}
        tarjetas={tarjetas}
        onChangeTarjetas={setTarjetas}
        onRenombrarMetodoEnMovimientos={(nombreAnterior, nombreNuevo) => {
          setMovimientos((prev) =>
            prev.map((item) =>
              item.metodo === nombreAnterior
                ? { ...item, metodo: nombreNuevo }
                : item,
            ),
          );
        }}
        metodoSeleccionado={metodoSeleccionado}
        onChangeMetodoSeleccionado={setMetodoSeleccionado}
        categoriasEgreso={categoriasEgresoPersonalizadas}
        onChangeCategoriasEgreso={(nuevas) => {
          setCategoriasEgresoPersonalizadas(nuevas);
          if (!nuevas.some((c) => c.nombre === categoriaEgresoSeleccionada)) {
            setCategoriaEgresoSeleccionada(nuevas[0]?.nombre || "Otro");
          }
        }}
        categoriasIngreso={categoriasIngresoPersonalizadas}
        onChangeCategoriasIngreso={(nuevas) => {
          setCategoriasIngresoPersonalizadas(nuevas);
          if (!nuevas.some((c) => c.nombre === categoriaIngresoSeleccionada)) {
            setCategoriaIngresoSeleccionada(nuevas[0]?.nombre || "Otro");
          }
        }}
      />

      <GraficasMovimientoModal
        visible={vistaActual === "GraficasEgresos"}
        tipo="egreso"
        onCerrar={() => setVistaActual("Inicio")}
        movimientos={movimientos}
        nombresTarjetas={tarjetas.map((t) => t.nombre)}
        categoriasEgreso={categoriasEgresoPersonalizadas}
        categoriasIngreso={categoriasIngresoPersonalizadas}
      />

      <GraficasMovimientoModal
        visible={vistaActual === "GraficasIngresos"}
        tipo="ingreso"
        onCerrar={() => setVistaActual("Inicio")}
        movimientos={movimientos}
        nombresTarjetas={tarjetas.map((t) => t.nombre)}
        categoriasEgreso={categoriasEgresoPersonalizadas}
        categoriasIngreso={categoriasIngresoPersonalizadas}
      />

      <CajaAhorrosModal
        visible={modalCajaAbierto}
        onCerrar={() => setModalCajaAbierto(false)}
        estadoCaja={estadoCajaAhorro}
        onActualizarCaja={handleActualizarCajaAhorro}
      />

      {(!datosCargados || sincronizandoNube) && (
        <View style={estilosCarga.overlay}>
          <View style={estilosCarga.card}>
            <Image
              source={LOGO_CARGA}
              style={estilosCarga.logo}
              resizeMode="contain"
            />
            <ActivityIndicator size="large" color={TEMA_CLARO.cardOscura} />
            <Text style={estilosCarga.titulo}>
              {!datosCargados
                ? "Cargando finanzas..."
                : "Sincronizando con la nube..."}
            </Text>
            <Text style={estilosCarga.subtitulo}>
              Actualizando saldo, categorías y cajas de ahorro
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const estilosClaro = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: TEMA_CLARO.fondo },
  scrollContenido: { padding: 20, paddingTop: 54, paddingBottom: 116 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  headerIzq: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarBeagle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  bienvenidoTexto: { fontSize: 12, color: TEMA_CLARO.textoSecundario },
  nombreUsuario: {
    fontSize: 20,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  headerDer: { flexDirection: "row", alignItems: "center", gap: 8 },
  btnPerfil: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
  },
  selectorMes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    marginBottom: 14,
    paddingVertical: 4,
  },
  textoMes: {
    fontSize: 14,
    fontWeight: "600",
    color: TEMA_CLARO.textoSecundario,
  },
  cardSaldo: {
    backgroundColor: TEMA_CLARO.cardOscura,
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: TEMA_CLARO.cardOscuraBorde,
  },
  marcaAguaBeagle: {
    position: "absolute",
    right: 14,
    top: 14,
    width: 56,
    height: 56,
    opacity: 0.22,
    tintColor: "#93c5fd",
  },
  etiquetaSaldoClaro: { color: "#cbd5e1", fontSize: 13, fontWeight: "600" },
  filaSaldo: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 4,
  },
  montoGrande: { color: "#ffffff", fontSize: 34, fontWeight: "800" },
  monedaEtiqueta: { color: "#94a3b8", fontSize: 13, fontWeight: "700" },
  divisorOscuro: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    marginVertical: 16,
  },
  filaMetricas: { flexDirection: "row", alignItems: "center" },
  metricaCol: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  separadorVertical: {
    width: 1,
    height: 36,
    backgroundColor: "rgba(255,255,255,0.14)",
    marginHorizontal: 10,
  },
  badgeFlecha: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  metricaTitulo: { color: "#cbd5e1", fontSize: 12 },
  metricaIngreso: { color: "#4ade80", fontSize: 13, fontWeight: "700" },
  metricaEgreso: { color: "#f87171", fontSize: 13, fontWeight: "700" },
  btnAgregarMov: {
    backgroundColor: TEMA_CLARO.acentoCrema,
    borderColor: TEMA_CLARO.acentoCremaBorde,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  textoAgregarMov: {
    color: TEMA_CLARO.texto,
    fontSize: 15,
    fontWeight: "700",
  },
  cardHistorial: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  historialHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  tituloHistorialClaro: {
    fontSize: 16,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  verTodoTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: TEMA_CLARO.textoSecundario,
  },
  vacioClaro: {
    color: TEMA_CLARO.textoSecundario,
    fontStyle: "italic",
  },
  filaMov: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    gap: 12,
  },
  badgeCatClaro: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  conceptoClaro: { fontSize: 15, fontWeight: "700", color: TEMA_CLARO.texto },
  fechaClaro: {
    fontSize: 12,
    color: TEMA_CLARO.textoSecundario,
    marginTop: 2,
  },
  montoIngresoClaro: {
    fontSize: 15,
    fontWeight: "800",
    color: TEMA_CLARO.ingreso,
  },
  montoEgresoClaro: {
    fontSize: 15,
    fontWeight: "800",
    color: TEMA_CLARO.egreso,
  },
  tabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: TEMA_CLARO.borde,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 24 : 12,
  },
  tabItem: { alignItems: "center", justifyContent: "center", minWidth: 58 },
  tabTexto: { fontSize: 11, color: TEMA_CLARO.textoSecundario, marginTop: 3 },
  tabTextoActivo: { color: TEMA_CLARO.cardOscura, fontWeight: "700" },
  tabCentroWrap: { alignItems: "center", marginTop: -24 },
  tabCentroCirculo: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: TEMA_CLARO.cardOscura,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  tabCentroTexto: {
    fontSize: 11,
    fontWeight: "700",
    color: TEMA_CLARO.cardOscura,
    marginTop: 4,
  },
  modalMesCard: {
    width: "80%",
    maxWidth: 320,
    backgroundColor: "#ffffff",
    padding: 20,
    paddingTop: 56,
    gap: 10,
  },
  opcionMes: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#f4f6f9",
  },
});

const styles = StyleSheet.create({
  barraSuperior: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 20,
  },
  izquierdaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  botonRachaHeader: {
    minHeight: 38,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  botonRachaCumplida: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderColor: "#f59e0b",
  },
  botonRachaPendiente: {
    backgroundColor: "#1e1b18",
    borderColor: "rgba(251, 146, 60, 0.55)",
  },
  botonRachaInactiva: {
    backgroundColor: "#1a1a1d",
    borderColor: "#333338",
  },
  textoRachaHeader: {
    fontSize: 14,
    fontWeight: "700",
  },
  textoRachaCumplida: {
    color: "#fbbf24",
  },
  textoRachaPendiente: {
    color: "#fb923c",
  },
  textoRachaInactiva: {
    color: "#a1a1aa",
  },
  botonHamburguesa: {
    backgroundColor: "#1e1e1e",
    borderWidth: 1,
    borderColor: "#333",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  iconoHamburguesa: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "bold",
  },
  overlayMenu: {
    flex: 1,
    flexDirection: "row",
  },
  barraLateral: {
    width: "80%",
    maxWidth: 320,
    backgroundColor: "#161616",
    padding: 20,
    paddingTop: 56,
    borderRightWidth: 1,
    borderRightColor: "#2c2c2c",
  },
  fondoOscuro: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  encabezadoLateral: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  tituloLateral: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "bold",
  },
  botonCerrar: {
    color: "#a1a1aa",
    fontSize: 20,
    padding: 4,
  },
  opcionMenu: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: "#202020",
  },
  opcionMenuActiva: {
    backgroundColor: "#2563eb",
  },
  textoOpcionMenu: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  content: {
    padding: 24,
    paddingTop: 56,
    paddingBottom: 40,
  },
  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#ffffff",
  },
  input: {
    backgroundColor: "#1e1e1e",
    color: "#ffffff",
    borderWidth: 1,
    borderColor: "#333",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  filaBotones: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
    marginBottom: 24,
  },
  boton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  botonIngreso: {
    backgroundColor: "#16a34a",
  },
  botonEgreso: {
    backgroundColor: "#dc2626",
  },
  textoBoton: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 16,
  },
  seccion: {
    marginBottom: 24,
  },
  vacio: {
    color: "#888888",
    fontStyle: "italic",
  },
  infoMovimiento: {
    flex: 1,
    paddingRight: 12,
  },
  tarjeta: {
    backgroundColor: "#1c1c1c",
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  concepto: {
    color: "#f3f4f6",
    fontSize: 16,
  },
  montoIngreso: {
    color: "#4ade80",
    fontWeight: "bold",
    fontSize: 16,
  },
  fechaItem: {
    color: "#71717a",
    fontSize: 12,
    marginTop: 2,
  },
  montoEgreso: {
    color: "#f87171",
    fontWeight: "bold",
    fontSize: 16,
  },
  resumen: {
    backgroundColor: "#1e1e1e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#333",
  },
  etiquetaSaldo: {
    color: "#a1a1aa",
    fontSize: 14,
  },
  valorSaldo: {
    fontSize: 32,
    fontWeight: "bold",
    marginVertical: 4,
  },
  filaTotales: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#2e2e2e",
  },
  tituloHistorial: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 10,
  },
  bordeIngreso: {
    borderLeftWidth: 4,
    borderLeftColor: "#4ade80",
  },
  bordeEgreso: {
    borderLeftWidth: 4,
    borderLeftColor: "#f87171",
  },
  textoTotalIngreso: {
    color: "#4ade80",
    fontWeight: "600",
  },
  textoTotalEgreso: {
    color: "#f87171",
    fontWeight: "600",
  },
  bloqueMetodos: {
    backgroundColor: "#1a1a1a",
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#2c2c2c",
  },
  metodoItem: {
    color: "#9ca3af",
    fontSize: 12,
    marginTop: 2,
  },
  botonAbrirRegistro: {
    backgroundColor: "#2563eb",
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 24,
  },
  pasoLabel: {
    color: "#e4e4e7",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 8,
  },
  botonTipoInactivo: {
    backgroundColor: "#222222",
    borderWidth: 1,
    borderColor: "#333",
  },
  botonGuardarMovimiento: {
    marginTop: 12,
  },
  botonDropdown: {
    backgroundColor: "#262626",
    borderWidth: 1,
    borderColor: "#3f3f46",
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoDropdown: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  flechaDropdown: {
    color: "#a1a1aa",
    fontSize: 14,
  },
  listaDropdown: {
    marginTop: 6,
    backgroundColor: "#222222",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#3f3f46",
    overflow: "hidden",
  },
  opcionDropdown: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#2e2e2e",
  },
  opcionDropdownActiva: {
    backgroundColor: "#2563eb",
  },
  textoOpcionDropdown: {
    color: "#e4e4e7",
    fontSize: 15,
  },
  textoOpcionDropdownActiva: {
    color: "#ffffff",
    fontWeight: "bold",
  },
  debugBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#3f3f46",
    gap: 8,
  },
  debugTexto: {
    color: "#e4e4e7",
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  debugBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#2563eb",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  debugBtnTexto: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },
});

const estilosModalClaro = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TEMA_CLARO.fondo,
  },
  content: {
    padding: 20,
    paddingTop: 54,
    paddingBottom: 40,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  btnVolver: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    justifyContent: "center",
    alignItems: "center",
  },
  headerCentro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  miniLogo: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  titulo: {
    fontSize: 19,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  card: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  pasoLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: TEMA_CLARO.textoSecundario,
    marginBottom: 10,
  },
  segmentoWrap: {
    flexDirection: "row",
    backgroundColor: TEMA_CLARO.fondo,
    borderRadius: 14,
    padding: 4,
    gap: 6,
  },
  segmentoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 11,
  },
  segmentoIngresoActivo: {
    backgroundColor: TEMA_CLARO.ingreso,
  },
  segmentoEgresoActivo: {
    backgroundColor: TEMA_CLARO.egreso,
  },
  segmentoTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: TEMA_CLARO.textoSecundario,
  },
  segmentoTextoActivo: {
    color: "#ffffff",
  },
  dropdownBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: TEMA_CLARO.fondo,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dropdownIzq: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badgeNeutro: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
  },
  badgeCat: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeCatSm: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  dropdownTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: TEMA_CLARO.texto,
  },
  listaDropdown: {
    marginTop: 8,
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    overflow: "hidden",
  },
  opcionDropdown: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  opcionDropdownActiva: {
    backgroundColor: TEMA_CLARO.acentoCrema,
  },
  opcionTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: TEMA_CLARO.texto,
  },
  opcionTextoActiva: {
    color: TEMA_CLARO.cardOscura,
    fontWeight: "800",
  },
  inputMontoWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: TEMA_CLARO.fondo,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  prefijoMonto: {
    fontSize: 22,
    fontWeight: "800",
    color: TEMA_CLARO.cardOscura,
    marginRight: 6,
  },
  inputMonto: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 22,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  sufijoMoneda: {
    fontSize: 12,
    fontWeight: "700",
    color: TEMA_CLARO.textoSecundario,
  },
  inputConcepto: {
    marginTop: 12,
    backgroundColor: TEMA_CLARO.fondo,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: TEMA_CLARO.texto,
  },
  btnGuardar: {
    marginTop: 4,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  btnGuardarIngreso: {
    backgroundColor: TEMA_CLARO.ingreso,
  },
  btnGuardarEgreso: {
    backgroundColor: TEMA_CLARO.cardOscura,
  },
  btnGuardarTexto: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
  },
});

const estilosCarga = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(244, 246, 249, 0.94)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    zIndex: 50,
  },
  card: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 22,
    padding: 26,
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 18,
  },
  titulo: {
    fontSize: 17,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  subtitulo: {
    fontSize: 13,
    color: TEMA_CLARO.textoSecundario,
    textAlign: "center",
  },
});
