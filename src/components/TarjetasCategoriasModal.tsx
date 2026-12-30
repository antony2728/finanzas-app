import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Dimensions,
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
  CategoriaItem,
  ICONOS_CATEGORIAS,
  PALETA_CATEGORIAS,
} from "../services/categorias";

export type TarjetaItem = {
  id: string;
  nombre: string;
  tipo: "debito" | "credito";
  tieneCorte: boolean;
  diaCorte: number | null;
};

type Props = {
  visible: boolean;
  onCerrar: () => void;
  tarjetas: TarjetaItem[];
  onChangeTarjetas: (nuevas: TarjetaItem[]) => void;
  onRenombrarMetodoEnMovimientos: (
    nombreAnterior: string,
    nombreNuevo: string,
  ) => void;
  metodoSeleccionado: string;
  onChangeMetodoSeleccionado: (metodo: string) => void;
  categoriasEgreso: CategoriaItem[];
  onChangeCategoriasEgreso: (nuevas: CategoriaItem[]) => void;
  categoriasIngreso: CategoriaItem[];
  onChangeCategoriasIngreso: (nuevas: CategoriaItem[]) => void;
};

const BEAGLE_LOGO = require("../../assets/IconUI.webp");
const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function TarjetasCategoriasModal({
  visible,
  onCerrar,
  tarjetas,
  onChangeTarjetas,
  onRenombrarMetodoEnMovimientos,
  metodoSeleccionado,
  onChangeMetodoSeleccionado,
  categoriasEgreso,
  onChangeCategoriasEgreso,
  categoriasIngreso,
  onChangeCategoriasIngreso,
}: Props) {
  const [nuevaTarjeta, setNuevaTarjeta] = useState("");
  const [tipoNuevaTarjeta, setTipoNuevaTarjeta] = useState<
    "debito" | "credito"
  >("debito");
  const [asignarCorte, setAsignarCorte] = useState(false);
  const [diaCorteTexto, setDiaCorteTexto] = useState("");

  const [tarjetaEditando, setTarjetaEditando] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState("");
  const [edicionTipo, setEdicionTipo] = useState<"debito" | "credito">(
    "debito",
  );
  const [edicionTieneCorte, setEdicionTieneCorte] = useState(false);
  const [edicionDiaCorteTexto, setEdicionDiaCorteTexto] = useState("");

  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [iconoNuevaCategoria, setIconoNuevaCategoria] = useState(
    ICONOS_CATEGORIAS[0] || "cart",
  );
  const [colorNuevaCategoria, setColorNuevaCategoria] = useState(
    PALETA_CATEGORIAS[0] || "#2563eb",
  );

  const [nuevaCategoriaIngreso, setNuevaCategoriaIngreso] = useState("");
  const [iconoNuevaIngreso, setIconoNuevaIngreso] = useState("cash");
  const [colorNuevaIngreso, setColorNuevaIngreso] = useState(
    PALETA_CATEGORIAS[1] || "#16a34a",
  );

  // Controladores de expansión para los formularios de agregar
  const [mostrarFormTarjeta, setMostrarFormTarjeta] = useState(false);
  const [mostrarFormEgreso, setMostrarFormEgreso] = useState(false);
  const [mostrarFormIngreso, setMostrarFormIngreso] = useState(false);

  const metodosRegistrados = ["Efectivo", ...tarjetas.map((t) => t.nombre)];

  const handleCerrar = () => {
    setTarjetaEditando(null);
    setMostrarFormTarjeta(false);
    setMostrarFormEgreso(false);
    setMostrarFormIngreso(false);
    onCerrar();
  };

  const agregarTarjeta = () => {
    const nombre = nuevaTarjeta.trim();
    if (!nombre) return;

    const existe = metodosRegistrados.some(
      (m) => m.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return;

    const esCredito = tipoNuevaTarjeta === "credito";
    const corteActivo = esCredito && asignarCorte;

    let diaValidado: number | null = null;
    if (corteActivo) {
      const dia = parseInt(diaCorteTexto, 10);
      if (isNaN(dia) || dia < 1 || dia > 31) return;
      diaValidado = dia;
    }

    const nueva: TarjetaItem = {
      id: Date.now().toString(),
      nombre,
      tipo: tipoNuevaTarjeta,
      tieneCorte: corteActivo,
      diaCorte: diaValidado,
    };

    onChangeTarjetas([...tarjetas, nueva]);
    onChangeMetodoSeleccionado(nombre);
    setNuevaTarjeta("");
    setDiaCorteTexto("");
    setAsignarCorte(false);
    setMostrarFormTarjeta(false);
  };

  const eliminarTarjeta = (tarjetaEliminada: TarjetaItem) => {
    const restantes = tarjetas.filter((t) => t.id !== tarjetaEliminada.id);
    onChangeTarjetas(restantes);
  };

  const iniciarEdicionTarjeta = (tarjeta: TarjetaItem) => {
    setTarjetaEditando(tarjeta.id);
    setTextoEdicion(tarjeta.nombre);
    setEdicionTipo(tarjeta.tipo);
    setEdicionTieneCorte(
      tarjeta.tipo === "credito" ? tarjeta.tieneCorte : false,
    );
    setEdicionDiaCorteTexto(
      tarjeta.tipo === "credito" && tarjeta.tieneCorte && tarjeta.diaCorte
        ? String(tarjeta.diaCorte)
        : "",
    );
  };

  const guardarEdicionTarjeta = () => {
    if (!tarjetaEditando) return;
    const nuevoNombre = textoEdicion.trim();
    if (!nuevoNombre) return;

    const original = tarjetas.find((t) => t.id === tarjetaEditando);
    if (!original) return;

    const duplicada = metodosRegistrados.some(
      (m) =>
        m.toLowerCase() === nuevoNombre.toLowerCase() &&
        m.toLowerCase() !== original.nombre.toLowerCase(),
    );
    if (duplicada) return;

    const corteActivo = edicionTipo === "credito" && edicionTieneCorte;
    let diaValidado: number | null = null;
    if (corteActivo) {
      const dia = parseInt(edicionDiaCorteTexto, 10);
      if (isNaN(dia) || dia < 1 || dia > 31) return;
      diaValidado = dia;
    }

    onChangeTarjetas(
      tarjetas.map((t) =>
        t.id === tarjetaEditando
          ? {
              ...t,
              nombre: nuevoNombre,
              tipo: edicionTipo,
              tieneCorte: corteActivo,
              diaCorte: diaValidado,
            }
          : t,
      ),
    );

    if (metodoSeleccionado === original.nombre) {
      onChangeMetodoSeleccionado(nuevoNombre);
    }

    onRenombrarMetodoEnMovimientos(original.nombre, nuevoNombre);

    setTarjetaEditando(null);
    setTextoEdicion("");
    setEdicionTieneCorte(false);
    setEdicionDiaCorteTexto("");
  };

  const agregarCategoria = () => {
    const nombre = nuevaCategoria.trim();
    if (!nombre || nombre.toLowerCase() === "otro") return;
    const existe = categoriasEgreso.some(
      (c) => c.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return;
    const nueva: CategoriaItem = {
      id: `cat-egr-${Date.now()}`,
      nombre,
      icono: iconoNuevaCategoria,
      color: colorNuevaCategoria,
    };
    onChangeCategoriasEgreso([...categoriasEgreso, nueva]);
    setNuevaCategoria("");
    setMostrarFormEgreso(false);
  };

  const eliminarCategoria = (idEliminado: string) => {
    onChangeCategoriasEgreso(
      categoriasEgreso.filter((c) => c.id !== idEliminado),
    );
  };

  const agregarCategoriaIngreso = () => {
    const nombre = nuevaCategoriaIngreso.trim();
    if (!nombre || nombre.toLowerCase() === "otro") return;
    const existe = categoriasIngreso.some(
      (c) => c.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return;
    const nueva: CategoriaItem = {
      id: `cat-ing-${Date.now()}`,
      nombre,
      icono: iconoNuevaIngreso,
      color: colorNuevaIngreso,
    };
    onChangeCategoriasIngreso([...categoriasIngreso, nueva]);
    setNuevaCategoriaIngreso("");
    setMostrarFormIngreso(false);
  };

  const eliminarCategoriaIngreso = (idEliminado: string) => {
    onChangeCategoriasIngreso(
      categoriasIngreso.filter((c) => c.id !== idEliminado),
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleCerrar}
    >
      <View style={styles.pantalla}>
        {/* Barra superior */}
        <View style={styles.barraSuperior}>
          <TouchableOpacity style={styles.botonVolver} onPress={handleCerrar}>
            <Ionicons name="arrow-back" size={20} color="#0f172a" />
          </TouchableOpacity>
          <View style={styles.tituloContenedor}>
            <Image source={BEAGLE_LOGO} style={styles.miniBeagle} />
            <View>
              <Text style={styles.titulo}>Mis tarjetas y</Text>
              <Text style={styles.tituloSub}>categorías</Text>
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* SECCIÓN 1: TARJETAS (Carrusel horizontal) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carruselTarjetas}
            snapToInterval={SCREEN_WIDTH * 0.72 + 12}
            decelerationRate="fast"
          >
            {tarjetas.length === 0 ? (
              <View style={[styles.tarjetaFisica, styles.tarjetaVacia]}>
                <Ionicons name="card-outline" size={32} color="#94a3b8" />
                <Text style={styles.textoTarjetaVacia}>
                  No hay tarjetas registradas
                </Text>
                <Text style={styles.subTarjetaVacia}>
                  Agrega una de débito o crédito
                </Text>
              </View>
            ) : (
              tarjetas.map((tarjeta, index) => {
                const colores = [
                  ["#0f2238", "#1e3a5f", "#0a1524"],
                  ["#311b57", "#4c2c85", "#20103b"],
                  ["#064e3b", "#065f46", "#022c22"],
                ];
                const paleta = colores[index % colores.length];

                return (
                  <View
                    key={tarjeta.id}
                    style={[
                      styles.tarjetaFisica,
                      { backgroundColor: paleta[0] },
                    ]}
                  >
                    <View style={styles.tarjetaHeader}>
                      <Text style={styles.tarjetaNombre}>{tarjeta.nombre}</Text>
                      <View style={styles.chipFisico}>
                        <View style={styles.chipInterno} />
                      </View>
                    </View>

                    <View style={styles.tarjetaBody}>
                      <Text style={styles.tarjetaTipoLabel}>
                        {tarjeta.tipo === "credito" ? "CRÉDITO" : "DÉBITO"}
                      </Text>
                    </View>

                    <View style={styles.tarjetaFooter}>
                      <Text style={styles.tarjetaCorte}>
                        {tarjeta.tieneCorte && tarjeta.diaCorte
                          ? `Fech. Corte: ${tarjeta.diaCorte} Dic`
                          : "Sin fecha de corte"}
                      </Text>
                      <View style={styles.tarjetaAcciones}>
                        <TouchableOpacity
                          style={styles.btnMiniAccion}
                          onPress={() => iniciarEdicionTarjeta(tarjeta)}
                        >
                          <Ionicons
                            name="create-outline"
                            size={14}
                            color="#ffffff"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.btnMiniAccion}
                          onPress={() => eliminarTarjeta(tarjeta)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={14}
                            color="#f87171"
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Botón "+ Agregar Tarjeta" */}
          {!mostrarFormTarjeta ? (
            <TouchableOpacity
              style={styles.btnDashedAgregar}
              onPress={() => setMostrarFormTarjeta(true)}
            >
              <Text style={styles.textoBtnDashed}>+ Agregar Tarjeta</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.cardFormulario}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitulo}>Nueva Tarjeta</Text>
                <TouchableOpacity onPress={() => setMostrarFormTarjeta(false)}>
                  <Ionicons name="close" size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.inputClaro}
                placeholder="Nombre (ej. Visa Platinum, Nu)"
                placeholderTextColor="#94a3b8"
                value={nuevaTarjeta}
                onChangeText={setNuevaTarjeta}
              />

              <View style={styles.segmentoWrap}>
                <TouchableOpacity
                  style={[
                    styles.segmentoBtn,
                    tipoNuevaTarjeta === "debito" && styles.segmentoBtnActivo,
                  ]}
                  onPress={() => {
                    setTipoNuevaTarjeta("debito");
                    setAsignarCorte(false);
                    setDiaCorteTexto("");
                  }}
                >
                  <Text
                    style={[
                      styles.segmentoTexto,
                      tipoNuevaTarjeta === "debito" &&
                        styles.segmentoTextoActivo,
                    ]}
                  >
                    Débito
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.segmentoBtn,
                    tipoNuevaTarjeta === "credito" && styles.segmentoBtnActivo,
                  ]}
                  onPress={() => setTipoNuevaTarjeta("credito")}
                >
                  <Text
                    style={[
                      styles.segmentoTexto,
                      tipoNuevaTarjeta === "credito" &&
                        styles.segmentoTextoActivo,
                    ]}
                  >
                    Crédito
                  </Text>
                </TouchableOpacity>
              </View>

              {tipoNuevaTarjeta === "credito" && (
                <View style={styles.corteSeccion}>
                  <TouchableOpacity
                    style={styles.switchFila}
                    onPress={() => {
                      setAsignarCorte(!asignarCorte);
                      if (asignarCorte) setDiaCorteTexto("");
                    }}
                  >
                    <Text style={styles.switchTexto}>
                      Asignar fecha de corte
                    </Text>
                    <Ionicons
                      name={asignarCorte ? "checkbox" : "square-outline"}
                      size={20}
                      color={asignarCorte ? "#0f2238" : "#64748b"}
                    />
                  </TouchableOpacity>

                  {asignarCorte && (
                    <TextInput
                      style={styles.inputClaro}
                      placeholder="Día del mes (1 - 31)"
                      placeholderTextColor="#94a3b8"
                      keyboardType="numeric"
                      value={diaCorteTexto}
                      onChangeText={setDiaCorteTexto}
                    />
                  )}
                </View>
              )}

              <TouchableOpacity
                style={styles.btnGuardarForm}
                onPress={agregarTarjeta}
              >
                <Text style={styles.btnGuardarTexto}>Guardar tarjeta</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* SECCIÓN 2: CATEGORÍAS EGRESOS */}
          <View style={styles.cardSeccion}>
            <View style={styles.seccionHeader}>
              <Text style={styles.seccionTitulo}>Categorías Egresos</Text>
            </View>

            <View style={styles.gridCategorias}>
              {categoriasEgreso.map((cat) => (
                <View
                  key={cat.id}
                  style={[
                    styles.itemCategoria,
                    { backgroundColor: `${cat.color}15` },
                  ]}
                >
                  <View
                    style={[
                      styles.iconoBadge,
                      { backgroundColor: `${cat.color}25` },
                    ]}
                  >
                    <Ionicons
                      name={cat.icono as any}
                      size={16}
                      color={cat.color}
                    />
                  </View>
                  <View style={styles.catTextos}>
                    <Text style={styles.catNombre}>{cat.nombre}</Text>
                  </View>
                  {cat.nombre !== "Otro" && (
                    <TouchableOpacity
                      onPress={() => eliminarCategoria(cat.id)}
                      style={styles.btnQuitarCat}
                    >
                      <Ionicons name="close-circle" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {!mostrarFormEgreso ? (
              <TouchableOpacity
                style={styles.btnDashedAgregarInterno}
                onPress={() => setMostrarFormEgreso(true)}
              >
                <Text style={styles.textoBtnDashedInterno}>
                  + Agregar categoría
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.formInterno}>
                <TextInput
                  style={styles.inputClaroInterno}
                  placeholder="Nombre de categoría"
                  placeholderTextColor="#94a3b8"
                  value={nuevaCategoria}
                  onChangeText={setNuevaCategoria}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.pickerColores}
                >
                  {PALETA_CATEGORIAS.map((hex) => (
                    <TouchableOpacity
                      key={hex}
                      style={[
                        styles.swatch,
                        { backgroundColor: hex },
                        colorNuevaCategoria === hex && styles.swatchActivo,
                      ]}
                      onPress={() => setColorNuevaCategoria(hex)}
                    />
                  ))}
                </ScrollView>
                <View style={styles.formInternoAcciones}>
                  <TouchableOpacity
                    style={styles.btnAccionMiniGuardar}
                    onPress={agregarCategoria}
                  >
                    <Text style={styles.btnAccionMiniTexto}>Guardar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setMostrarFormEgreso(false)}>
                    <Text style={styles.btnAccionMiniCancelar}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* SECCIÓN 3: CATEGORÍAS INGRESOS */}
          <View style={styles.cardSeccion}>
            <View style={styles.seccionHeader}>
              <Text style={styles.seccionTitulo}>Categorías Ingresos</Text>
            </View>

            <View style={styles.gridCategorias}>
              {categoriasIngreso.map((cat) => (
                <View
                  key={cat.id}
                  style={[
                    styles.itemCategoria,
                    { backgroundColor: `${cat.color}15` },
                  ]}
                >
                  <View
                    style={[
                      styles.iconoBadge,
                      { backgroundColor: `${cat.color}25` },
                    ]}
                  >
                    <Ionicons
                      name={cat.icono as any}
                      size={16}
                      color={cat.color}
                    />
                  </View>
                  <View style={styles.catTextos}>
                    <Text style={styles.catNombre}>{cat.nombre}</Text>
                  </View>
                  {cat.nombre !== "Otro" && (
                    <TouchableOpacity
                      onPress={() => eliminarCategoriaIngreso(cat.id)}
                      style={styles.btnQuitarCat}
                    >
                      <Ionicons name="close-circle" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {!mostrarFormIngreso ? (
              <TouchableOpacity
                style={styles.btnDashedAgregarInterno}
                onPress={() => setMostrarFormIngreso(true)}
              >
                <Text style={styles.textoBtnDashedInterno}>
                  + Agregar categoría
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.formInterno}>
                <TextInput
                  style={styles.inputClaroInterno}
                  placeholder="Nombre de categoría de ingreso"
                  placeholderTextColor="#94a3b8"
                  value={nuevaCategoriaIngreso}
                  onChangeText={setNuevaCategoriaIngreso}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.pickerColores}
                >
                  {PALETA_CATEGORIAS.map((hex) => (
                    <TouchableOpacity
                      key={hex}
                      style={[
                        styles.swatch,
                        { backgroundColor: hex },
                        colorNuevaIngreso === hex && styles.swatchActivo,
                      ]}
                      onPress={() => setColorNuevaIngreso(hex)}
                    />
                  ))}
                </ScrollView>
                <View style={styles.formInternoAcciones}>
                  <TouchableOpacity
                    style={styles.btnAccionMiniGuardar}
                    onPress={agregarCategoriaIngreso}
                  >
                    <Text style={styles.btnAccionMiniTexto}>Guardar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setMostrarFormIngreso(false)}
                  >
                    <Text style={styles.btnAccionMiniCancelar}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: "#f4f6f9" },
  barraSuperior: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    gap: 12,
  },
  botonVolver: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
  },
  tituloContenedor: { flexDirection: "row", alignItems: "center", gap: 10 },
  miniBeagle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffffff",
  },
  titulo: { fontSize: 18, fontWeight: "800", color: "#0f172a" },
  tituloSub: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: -2,
  },
  content: { padding: 18, paddingBottom: 40 },

  // Tarjetas
  carruselTarjetas: { paddingRight: 20, marginBottom: 14 },
  tarjetaFisica: {
    width: SCREEN_WIDTH * 0.72,
    height: 160,
    borderRadius: 20,
    padding: 18,
    marginRight: 12,
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  tarjetaVacia: {
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  textoTarjetaVacia: { fontSize: 15, fontWeight: "700", color: "#64748b" },
  subTarjetaVacia: { fontSize: 12, color: "#94a3b8" },
  tarjetaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tarjetaNombre: { fontSize: 17, fontWeight: "800", color: "#ffffff" },
  chipFisico: {
    width: 28,
    height: 20,
    borderRadius: 4,
    backgroundColor: "#f59e0b",
    opacity: 0.85,
    justifyContent: "center",
    alignItems: "center",
  },
  chipInterno: {
    width: 14,
    height: 10,
    borderWidth: 1,
    borderColor: "#ffffff",
    borderRadius: 1,
  },
  tarjetaBody: { flex: 1, justifyContent: "center" },
  tarjetaTipoLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#94a3b8",
    letterSpacing: 1,
  },
  tarjetaFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tarjetaCorte: { fontSize: 12, color: "#cbd5e1", fontWeight: "600" },
  tarjetaAcciones: { flexDirection: "row", gap: 8 },
  btnMiniAccion: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
  },

  // Botón dashed
  btnDashedAgregar: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#ead4b7",
    backgroundColor: "#fbf0df",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 16,
  },
  textoBtnDashed: { fontSize: 14, fontWeight: "700", color: "#0f2238" },

  // Formularios
  cardFormulario: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 16,
    gap: 10,
  },
  formHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  formTitulo: { fontSize: 15, fontWeight: "800", color: "#0f172a" },
  inputClaro: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#0f172a",
  },
  segmentoWrap: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  segmentoBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  segmentoBtnActivo: { backgroundColor: "#ffffff" },
  segmentoTexto: { fontSize: 13, fontWeight: "600", color: "#64748b" },
  segmentoTextoActivo: { color: "#0f172a", fontWeight: "700" },
  corteSeccion: { gap: 8 },
  switchFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  switchTexto: { fontSize: 13, color: "#64748b" },
  btnGuardarForm: {
    backgroundColor: "#0f2238",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  btnGuardarTexto: { color: "#ffffff", fontWeight: "700", fontSize: 14 },

  // Secciones Categorías
  cardSeccion: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 16,
  },
  seccionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  seccionTitulo: { fontSize: 15, fontWeight: "800", color: "#0f172a" },
  verTodasRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  verTodasTexto: { fontSize: 12, color: "#64748b", fontWeight: "600" },
  gridCategorias: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  itemCategoria: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    minWidth: "47%",
    maxWidth: "48%",
    gap: 8,
  },
  iconoBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  catTextos: { flex: 1 },
  catNombre: { fontSize: 12, fontWeight: "700", color: "#0f172a" },
  btnQuitarCat: { padding: 2 },

  btnDashedAgregarInterno: {
    borderWidth: 1.2,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  textoBtnDashedInterno: { fontSize: 12, fontWeight: "600", color: "#64748b" },

  formInterno: {
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  inputClaroInterno: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: "#0f172a",
  },
  pickerColores: { paddingVertical: 4 },
  swatch: { width: 22, height: 22, borderRadius: 11, marginRight: 8 },
  swatchActivo: { borderWidth: 2, borderColor: "#0f172a" },
  formInternoAcciones: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginTop: 4,
  },
  btnAccionMiniGuardar: {
    backgroundColor: "#0f2238",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  btnAccionMiniTexto: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  btnAccionMiniCancelar: { fontSize: 12, color: "#64748b", fontWeight: "600" },
});
