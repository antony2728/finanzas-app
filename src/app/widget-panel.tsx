import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { obtenerTokenGuardado } from "../services/googleAuth";
import { intentarSincronizarMovimiento } from "../services/googleSheets";
import { actualizarSaldoEnWidgets } from "../services/widgetSaldo";

type Movimiento = {
  id: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  concepto: string;
  metodo: string;
  fecha: string;
  fechaISO: string;
};

type Tarjeta = {
  id: string;
  nombre: string;
  tipo: "debito" | "credito";
  tieneCorte: boolean;
  diaCorte: number | null;
};

const STORAGE_KEYS = {
  MOVIMIENTOS: "@finanzas_movimientos",
  TARJETAS: "@finanzas_tarjetas",
  CAT_EGRESOS: "@finanzas_cat_egresos",
  CAT_INGRESOS: "@finanzas_cat_ingresos",
};

export default function WidgetPanel() {
  const router = useRouter();
  const [estadoGuardado, setEstadoGuardado] = useState<
    "idle" | "guardando" | "anadido"
  >("idle");
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const [paso, setPaso] = useState<1 | 2 | 3 | 4>(1);
  const [tipoMovimiento, setTipoMovimiento] = useState<"ingreso" | "egreso">(
    "egreso",
  );
  const [metodoSeleccionado, setMetodoSeleccionado] = useState("Efectivo");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Comida");
  const [conceptoOtro, setConceptoOtro] = useState("");
  const [montoTexto, setMontoTexto] = useState("");

  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [catEgresos, setCatEgresos] = useState<string[]>([
    "Comida",
    "Gasolina",
    "Transporte",
    "Electricidad",
    "Agua",
    "Salud",
  ]);
  const [catIngresos, setCatIngresos] = useState<string[]>([
    "Sueldo",
    "Freelance",
    "Ventas",
    "Inversiones",
    "Reembolso",
  ]);

  const reiniciarEstado = useCallback(
    (egresosLista: string[], ingresosLista: string[]) => {
      const tipoForzado = tipo === "ingreso" || tipo === "egreso" ? tipo : null;

      setTipoMovimiento(tipoForzado || "egreso");
      setMetodoSeleccionado("Efectivo");
      setCategoriaSeleccionada(
        tipoForzado === "ingreso"
          ? ingresosLista[0] || "Otro"
          : egresosLista[0] || "Otro",
      );
      setConceptoOtro("");
      setMontoTexto("");
      setPaso(tipoForzado ? 2 : 1);
      setEstadoGuardado("idle");
    },
    [tipo],
  );

  const inicializadoRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      let activo = true;

      const inicializar = async () => {
        if (inicializadoRef.current) return;
        inicializadoRef.current = true;

        try {
          const [tGuardadas, eGuardadas, iGuardadas] = await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.TARJETAS),
            AsyncStorage.getItem(STORAGE_KEYS.CAT_EGRESOS),
            AsyncStorage.getItem(STORAGE_KEYS.CAT_INGRESOS),
          ]);
          if (!activo) return;

          const parseNombres = (raw: string | null, fallback: string[]) => {
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return fallback;
            return parsed
              .map((item) => (typeof item === "string" ? item : item?.nombre))
              .filter(Boolean);
          };

          const egresosActuales = parseNombres(eGuardadas, [
            "Comida",
            "Gasolina",
            "Transporte",
            "Electricidad",
            "Agua",
            "Salud",
          ]);
          const ingresosActuales = parseNombres(iGuardadas, [
            "Sueldo",
            "Freelance",
            "Ventas",
            "Inversiones",
            "Reembolso",
          ]);

          if (tGuardadas) setTarjetas(JSON.parse(tGuardadas));
          setCatEgresos(egresosActuales);
          setCatIngresos(ingresosActuales);
          reiniciarEstado(egresosActuales, ingresosActuales);
        } catch (e) {
          console.error("Error cargando datos en panel widget:", e);
        }
      };

      inicializar();
      return () => {
        activo = false;
      };
    }, [reiniciarEstado]),
  );

  const cerrarYRegresarAInicio = () => {
    inicializadoRef.current = false;
    reiniciarEstado(catEgresos, catIngresos);
    router.replace("/");
    if (Platform.OS === "android") {
      setTimeout(() => {
        //BackHandler.exitApp();
      }, 250);
    }
  };

  const metodosDisponibles = ["Efectivo", ...tarjetas.map((t) => t.nombre)];
  const categoriasDisponibles =
    tipoMovimiento === "ingreso"
      ? [...catIngresos, "Otro"]
      : [...catEgresos, "Otro"];

  const elegirTipo = (tipo: "ingreso" | "egreso") => {
    setTipoMovimiento(tipo);
    const primeraCat =
      tipo === "ingreso" ? catIngresos[0] || "Otro" : catEgresos[0] || "Otro";
    setCategoriaSeleccionada(primeraCat);
    setConceptoOtro("");
    setPaso(2);
  };

  const elegirMetodo = (metodo: string) => {
    setMetodoSeleccionado(metodo);
    setPaso(3);
  };

  const confirmarCategoria = (cat: string) => {
    setCategoriaSeleccionada(cat);
    if (cat !== "Otro") {
      setConceptoOtro("");
      setPaso(4);
    }
  };

  const guardarDesdeWidget = async () => {
    if (estadoGuardado !== "idle") return;
    setEstadoGuardado("guardando");

    const valor = parseFloat(montoTexto.replace(",", "."));
    if (isNaN(valor) || valor <= 0) return;

    const conceptoFinal =
      categoriaSeleccionada === "Otro"
        ? conceptoOtro.trim() ||
          (tipoMovimiento === "ingreso" ? "Otro ingreso" : "Otro gasto")
        : categoriaSeleccionada;

    const nuevoMovimiento: Movimiento = {
      id: Date.now().toString(),
      tipo: tipoMovimiento,
      monto: valor,
      concepto: conceptoFinal,
      metodo: metodoSeleccionado,
      fecha: new Date().toLocaleString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      fechaISO: new Date().toISOString(),
    };

    try {
      const previosRaw = await AsyncStorage.getItem(STORAGE_KEYS.MOVIMIENTOS);
      const previos: Movimiento[] = previosRaw ? JSON.parse(previosRaw) : [];
      const actualizados = [nuevoMovimiento, ...previos];

      await AsyncStorage.setItem(
        STORAGE_KEYS.MOVIMIENTOS,
        JSON.stringify(actualizados),
      );

      const ingresos = actualizados
        .filter((m) => m.tipo === "ingreso")
        .reduce((acc, m) => acc + m.monto, 0);
      const egresos = actualizados
        .filter((m) => m.tipo === "egreso")
        .reduce((acc, m) => acc + m.monto, 0);
      const nuevoSaldo = ingresos - egresos;

      actualizarSaldoEnWidgets(`$${nuevoSaldo.toFixed(2)}`);
      const token = await obtenerTokenGuardado();
      await intentarSincronizarMovimiento(
        {
          ...nuevoMovimiento,
          totalEnEseMomento: nuevoSaldo,
        },
        token,
      );

      if (Platform.OS === "ios") {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    } catch (e) {
      console.error("Error guardando movimiento desde widget:", e);
    }

    setEstadoGuardado("anadido");
    await new Promise((resolve) =>
      setTimeout(resolve, Platform.OS === "ios" ? 700 : 550),
    );
    cerrarYRegresarAInicio();
  };

  useEffect(() => {
    const onBackPress = () => {
      if (paso > 1) {
        setPaso((prev) => (prev - 1) as 1 | 2 | 3 | 4);
        return true;
      }
      cerrarYRegresarAInicio();
      return true;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [paso]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background") {
        inicializadoRef.current = false;
        reiniciarEstado(catEgresos, catIngresos);
      }
    });
    return () => sub.remove();
  }, [catEgresos, catIngresos, reiniciarEstado]);

  return (
    <View style={styles.fondoPanel}>
      <View style={styles.tarjetaPanel}>
        <View style={styles.headerPanel}>
          <Text style={styles.indicadorPaso}>Paso {paso} de 4</Text>
          <TouchableOpacity onPress={cerrarYRegresarAInicio}>
            <Text style={styles.btnCerrar}>✕</Text>
          </TouchableOpacity>
        </View>

        {paso === 1 && (
          <View>
            <Text style={styles.pregunta}>¿Qué deseas registrar?</Text>
            <View style={styles.filaOpciones}>
              <TouchableOpacity
                style={[styles.btnTipo, styles.btnIngreso]}
                onPress={() => elegirTipo("ingreso")}
              >
                <Text style={styles.textoBtnGrande}>+ Ingreso</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnTipo, styles.btnEgreso]}
                onPress={() => elegirTipo("egreso")}
              >
                <Text style={styles.textoBtnGrande}>- Egreso</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {paso === 2 && (
          <View>
            <Text style={styles.pregunta}>Selecciona método de pago</Text>
            <View style={styles.listaVertical}>
              {metodosDisponibles.map((metodo) => (
                <TouchableOpacity
                  key={metodo}
                  style={styles.opcionLista}
                  onPress={() => elegirMetodo(metodo)}
                >
                  <Text style={styles.textoOpcion}>{metodo}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.btnAtras}
              onPress={() => setPaso(1)}
            >
              <Text style={styles.textoAtras}>← Atrás</Text>
            </TouchableOpacity>
          </View>
        )}

        {paso === 3 && (
          <View>
            <Text style={styles.pregunta}>
              Categoría ({tipoMovimiento === "ingreso" ? "Ingreso" : "Egreso"})
            </Text>
            <View style={styles.listaVertical}>
              {categoriasDisponibles.map((cat) => {
                const seleccionada = categoriaSeleccionada === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.opcionLista,
                      seleccionada && styles.opcionActiva,
                    ]}
                    onPress={() => confirmarCategoria(cat)}
                  >
                    <Text style={styles.textoOpcion}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {categoriaSeleccionada === "Otro" && (
              <View style={styles.bloqueOtro}>
                <TextInput
                  style={styles.input}
                  placeholder="Escribe el concepto..."
                  placeholderTextColor="#888"
                  value={conceptoOtro}
                  onChangeText={setConceptoOtro}
                  autoFocus
                />
                <TouchableOpacity
                  style={styles.btnSiguiente}
                  onPress={() => setPaso(4)}
                >
                  <Text style={styles.textoBtn}>Continuar →</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={styles.btnAtras}
              onPress={() => setPaso(2)}
            >
              <Text style={styles.textoAtras}>← Atrás</Text>
            </TouchableOpacity>
          </View>
        )}

        {paso === 4 && (
          <View>
            <Text style={styles.pregunta}>Cantidad ($)</Text>
            <Text style={styles.resumenMini}>
              {tipoMovimiento === "ingreso" ? "Ingreso" : "Egreso"} •{" "}
              {metodoSeleccionado} •{" "}
              {categoriaSeleccionada === "Otro"
                ? conceptoOtro.trim() || "Otro"
                : categoriaSeleccionada}
            </Text>

            {estadoGuardado === "idle" ? (
              <>
                <TextInput
                  style={styles.inputMonto}
                  placeholder="0.00"
                  placeholderTextColor="#71717a"
                  keyboardType="numeric"
                  value={montoTexto}
                  onChangeText={setMontoTexto}
                  autoFocus
                />

                <TouchableOpacity
                  style={[
                    styles.btnAnadir,
                    tipoMovimiento === "ingreso"
                      ? styles.btnIngreso
                      : styles.btnEgreso,
                  ]}
                  onPress={guardarDesdeWidget}
                >
                  <Text style={styles.textoBtnGrande}>Añadir</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.btnAtras}
                  onPress={() => setPaso(3)}
                >
                  <Text style={styles.textoAtras}>← Atrás</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.estadoConfirmacion}>
                <Text style={styles.textoConfirmacion}>
                  {estadoGuardado === "guardando"
                    ? "Guardando..."
                    : tipoMovimiento === "ingreso"
                      ? "✓ Ingreso añadido"
                      : "✓ Egreso añadido"}
                </Text>
                <Text style={styles.subConfirmacion}>
                  {tipoMovimiento === "ingreso" ? "+" : "-"}${montoTexto} •{" "}
                  {metodoSeleccionado}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondoPanel: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    padding: 20,
  },
  tarjetaPanel: {
    backgroundColor: "#18181b",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: "#3f3f46",
  },
  headerPanel: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  indicadorPaso: {
    color: "#a1a1aa",
    fontSize: 13,
    fontWeight: "600",
  },
  btnCerrar: {
    color: "#a1a1aa",
    fontSize: 18,
    paddingHorizontal: 6,
  },
  pregunta: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 14,
  },
  filaOpciones: {
    flexDirection: "row",
    gap: 12,
  },
  btnTipo: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
  },
  btnIngreso: {
    backgroundColor: "#16a34a",
  },
  btnEgreso: {
    backgroundColor: "#dc2626",
  },
  textoBtnGrande: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  },
  listaVertical: {
    gap: 8,
  },
  opcionLista: {
    backgroundColor: "#27272a",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#3f3f46",
  },
  opcionActiva: {
    borderColor: "#2563eb",
    backgroundColor: "#1e3a8a",
  },
  textoOpcion: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "500",
  },
  bloqueOtro: {
    marginTop: 12,
    gap: 8,
  },
  input: {
    backgroundColor: "#27272a",
    color: "#ffffff",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#3f3f46",
  },
  btnSiguiente: {
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  textoBtn: {
    color: "#ffffff",
    fontWeight: "bold",
  },
  resumenMini: {
    color: "#a1a1aa",
    fontSize: 13,
    marginBottom: 12,
  },
  inputMonto: {
    backgroundColor: "#27272a",
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#3f3f46",
  },
  btnAnadir: {
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  btnAtras: {
    marginTop: 14,
    alignSelf: "flex-start",
  },
  textoAtras: {
    color: "#a1a1aa",
    fontSize: 14,
  },
  estadoConfirmacion: {
    marginTop: 8,
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#27272a",
    borderWidth: 1,
    borderColor: "#3f3f46",
    alignItems: "center",
    gap: 6,
  },
  textoConfirmacion: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "bold",
  },
  subConfirmacion: {
    color: "#a1a1aa",
    fontSize: 14,
  },
});
