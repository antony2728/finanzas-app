import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  EstadoCajaAhorros,
  iniciarNuevaCajaAhorro,
  registrarAporteAhorro,
  registrarRetiroAhorro,
} from "../services/cajaAhorros";

type Props = {
  visible: boolean;
  onCerrar: () => void;
  estadoCaja: EstadoCajaAhorros;
  onActualizarCaja: (nuevoEstado: EstadoCajaAhorros) => void;
};

const BEAGLE_LOGO = require("../../assets/IconUI.webp");

const TEMA_CLARO = {
  fondo: "#f4f6f9",
  superficie: "#ffffff",
  borde: "#e5e7eb",
  texto: "#0f172a",
  textoSecundario: "#64748b",
  cardOscura: "#0f2238",
  ingreso: "#16a34a",
  egreso: "#ef4444",
};

export default function CajaAhorrosModal({
  visible,
  onCerrar,
  estadoCaja,
  onActualizarCaja,
}: Props) {
  const [nombreCaja, setNombreCaja] = useState("Reto de ahorro");
  const [metaTexto, setMetaTexto] = useState("");
  const [montoTexto, setMontoTexto] = useState("");
  const [avisoError, setAvisoError] = useState<string | null>(null);

  const handleCrearCaja = () => {
    setAvisoError(null);
    const nueva = iniciarNuevaCajaAhorro(nombreCaja, metaTexto);
    onActualizarCaja(nueva);
    setMontoTexto("");
  };

  const leerMontoValido = (): number | null => {
    const valor = parseFloat(montoTexto.replace(",", "."));
    if (isNaN(valor) || valor <= 0) {
      setAvisoError("Ingresa una cantidad mayor a 0.");
      return null;
    }
    return valor;
  };

  const handleAgregar = () => {
    setAvisoError(null);
    const valor = leerMontoValido();
    if (valor === null) return;

    const actualizado = registrarAporteAhorro(estadoCaja, valor, "Aporte");
    onActualizarCaja(actualizado);
    setMontoTexto("");
  };

  const handleQuitar = () => {
    setAvisoError(null);
    const valor = leerMontoValido();
    if (valor === null) return;

    if (valor > estadoCaja.saldoAhorro) {
      setAvisoError(
        `No puedes quitar más de lo ahorrado ($${estadoCaja.saldoAhorro.toFixed(2)}).`,
      );
      return;
    }

    const actualizado = registrarRetiroAhorro(estadoCaja, valor, "Retiro");
    onActualizarCaja(actualizado);
    setMontoTexto("");
  };

  useEffect(() => {
    if (visible && estadoCaja.nombre) {
      setNombreCaja(estadoCaja.nombre);
    }
  }, [visible, estadoCaja.nombre]);

  const progresoPorcentaje =
    estadoCaja.metaOpcional && estadoCaja.metaOpcional > 0
      ? Math.min(100, (estadoCaja.saldoAhorro / estadoCaja.metaOpcional) * 100)
      : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.barraSuperior}>
          <TouchableOpacity style={styles.botonVolver} onPress={onCerrar}>
            <Ionicons name="arrow-back" size={20} color={TEMA_CLARO.texto} />
          </TouchableOpacity>
          <View style={styles.tituloWrap}>
            <Image source={BEAGLE_LOGO} style={styles.avatarBeagle} />
            <Text style={styles.titulo}>Caja de Ahorros</Text>
          </View>
        </View>

        <Text style={styles.notaIndependiente}>
          Esta caja es independiente de tu saldo de ingresos y egresos diarios.
        </Text>

        {!estadoCaja.activa ? (
          <View style={styles.card}>
            <Text style={styles.subtitulo}>Inicia tu reto de ahorro</Text>
            <Text style={styles.descripcion}>
              Define el nombre de tu caja y una meta opcional. Recibirás un
              recordatorio diario a mitad del día para sumar a tu racha.
            </Text>

            <Text style={styles.label}>Nombre de la caja</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Fondo de emergencia"
              placeholderTextColor="#94a3b8"
              value={nombreCaja}
              onChangeText={setNombreCaja}
            />

            <Text style={styles.label}>Meta opcional ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. 5000 (opcional)"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={metaTexto}
              onChangeText={setMetaTexto}
            />

            <TouchableOpacity
              style={styles.btnPrimario}
              onPress={handleCrearCaja}
            >
              <Text style={styles.textoBtn}>Empezar caja de ahorro</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.nombreReto}>{estadoCaja.nombre}</Text>
              <Text style={styles.saldoAhorro}>
                ${estadoCaja.saldoAhorro.toFixed(2)}
              </Text>

              {estadoCaja.metaOpcional && estadoCaja.metaOpcional > 0 && (
                <View style={styles.bloqueMeta}>
                  <Text style={styles.textoMeta}>
                    Meta: ${estadoCaja.metaOpcional.toFixed(2)} (
                    {progresoPorcentaje?.toFixed(0)}%)
                  </Text>
                  <View style={styles.barraFondo}>
                    <View
                      style={[
                        styles.barraProgreso,
                        { width: `${progresoPorcentaje ?? 0}%` },
                      ]}
                    />
                  </View>
                </View>
              )}

              <View style={styles.filaRacha}>
                <View style={styles.cajaRacha}>
                  <View style={styles.rachaTop}>
                    <Ionicons name="flame" size={19} color="#f97316" />
                    <Text style={styles.rachaNumero}>
                      {estadoCaja.rachaActual}
                    </Text>
                  </View>
                  <Text style={styles.rachaLabel}>Racha actual (días)</Text>
                </View>

                <View style={styles.cajaRacha}>
                  <View style={styles.rachaTop}>
                    <Ionicons name="trophy" size={18} color="#eab308" />
                    <Text style={styles.rachaNumero}>
                      {estadoCaja.mejorRacha}
                    </Text>
                  </View>
                  <Text style={styles.rachaLabel}>Mejor racha</Text>
                </View>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.subtitulo}>Cantidad ($)</Text>

              {avisoError && (
                <Text style={styles.errorTexto}>{avisoError}</Text>
              )}

              <TextInput
                style={styles.input}
                placeholder="Ej. 100"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={montoTexto}
                onChangeText={setMontoTexto}
              />

              <View style={styles.filaAcciones}>
                <TouchableOpacity
                  style={[styles.btnAccion, styles.btnAgregar]}
                  onPress={handleAgregar}
                >
                  <Text style={styles.textoBtn}>+ Agregar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnAccion, styles.btnQuitar]}
                  onPress={handleQuitar}
                >
                  <Text style={styles.textoBtn}>- Quitar</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.seccionHistorial}>
              <Text style={styles.tituloHistorial}>
                Historial de la caja ({estadoCaja.historial.length})
              </Text>

              {estadoCaja.historial.length === 0 ? (
                <Text style={styles.vacio}>
                  Aún no hay aportes o retiros en esta caja.
                </Text>
              ) : (
                estadoCaja.historial.map((mov) => {
                  const esAporte = mov.tipo === "aporte";
                  return (
                    <View
                      key={mov.id}
                      style={[
                        styles.itemHistorial,
                        esAporte ? styles.bordeAporte : styles.bordeRetiro,
                      ]}
                    >
                      <View style={styles.infoItem}>
                        <Text style={styles.notaItem}>{mov.nota}</Text>
                        <Text style={styles.fechaItem}>{mov.fechaTexto}</Text>
                      </View>
                      <Text
                        style={
                          esAporte ? styles.montoAporte : styles.montoRetiro
                        }
                      >
                        {esAporte ? "+" : "-"}${mov.monto.toFixed(2)}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TEMA_CLARO.fondo,
  },
  content: {
    padding: 20,
    paddingTop: 54,
    paddingBottom: 40,
  },
  barraSuperior: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  botonVolver: {
    width: 42,
    height: 42,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  tituloWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatarBeagle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  notaIndependiente: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  card: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    marginBottom: 16,
  },
  subtitulo: {
    color: TEMA_CLARO.texto,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  descripcion: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  label: {
    color: TEMA_CLARO.texto,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  input: {
    backgroundColor: TEMA_CLARO.superficie,
    color: TEMA_CLARO.texto,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 14,
  },
  nombreReto: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 14,
    fontWeight: "600",
  },
  saldoAhorro: {
    color: TEMA_CLARO.ingreso,
    fontSize: 34,
    fontWeight: "800",
    marginTop: 4,
    marginBottom: 6,
  },
  bloqueMeta: {
    marginTop: 4,
    marginBottom: 14,
  },
  textoMeta: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
  },
  barraFondo: {
    height: 8,
    backgroundColor: "#e2e8f0",
    borderRadius: 999,
    overflow: "hidden",
  },
  barraProgreso: {
    height: "100%",
    backgroundColor: TEMA_CLARO.ingreso,
    borderRadius: 999,
  },
  filaRacha: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  cajaRacha: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  rachaTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rachaNumero: {
    color: TEMA_CLARO.texto,
    fontSize: 20,
    fontWeight: "800",
  },
  rachaLabel: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 12,
    marginTop: 4,
  },
  filaAcciones: {
    flexDirection: "row",
    gap: 12,
  },
  btnAccion: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  btnAgregar: {
    backgroundColor: "#259b66",
  },
  btnQuitar: {
    backgroundColor: "#ef4444",
  },
  btnPrimario: {
    backgroundColor: TEMA_CLARO.cardOscura,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  textoBtn: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  errorTexto: {
    color: TEMA_CLARO.egreso,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
  },
  seccionHistorial: {
    marginTop: 4,
  },
  tituloHistorial: {
    color: TEMA_CLARO.texto,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },
  vacio: {
    color: TEMA_CLARO.textoSecundario,
    fontStyle: "italic",
  },
  itemHistorial: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bordeAporte: {
    borderLeftWidth: 4,
    borderLeftColor: TEMA_CLARO.ingreso,
  },
  bordeRetiro: {
    borderLeftWidth: 4,
    borderLeftColor: TEMA_CLARO.egreso,
  },
  infoItem: {
    flex: 1,
    paddingRight: 10,
  },
  notaItem: {
    color: TEMA_CLARO.texto,
    fontSize: 15,
    fontWeight: "700",
  },
  fechaItem: {
    color: TEMA_CLARO.textoSecundario,
    fontSize: 12,
    marginTop: 2,
  },
  montoAporte: {
    color: TEMA_CLARO.ingreso,
    fontSize: 15,
    fontWeight: "800",
  },
  montoRetiro: {
    color: TEMA_CLARO.egreso,
    fontSize: 15,
    fontWeight: "800",
  },
});
