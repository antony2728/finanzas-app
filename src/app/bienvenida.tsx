import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  ListRenderItemInfo,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { iniciarSesionGoogleSheets } from "../services/googleAuth";
import {
  obtenerOCrearLibroFinanzas,
  sincronizarPendientesEnSheet,
} from "../services/googleSheets";

export const BIENVENIDA_STORAGE_KEY = "@finanzas_bienvenida_completada";

const BEAGLE_LOGO = require("../../assets/IconUI.webp");

const TEMA_CLARO = {
  fondo: "#f4f6f9",
  superficie: "#ffffff",
  borde: "#e5e7eb",
  texto: "#0f172a",
  textoSecundario: "#64748b",
  cardOscura: "#0f2238",
  acentoCrema: "#fbf0df",
  acentoCremaBorde: "#ead4b7",
  error: "#dc2626",
};

type SlideBienvenida = {
  id: string;
  badge: string;
  titulo: string;
  descripcion: string;
  icono: keyof typeof Ionicons.glyphMap;
  colorIcono: string;
  fondoIcono: string;
  bullets: string[];
};

const SLIDES: SlideBienvenida[] = [
  {
    id: "beagle",
    badge: "Bienvenido",
    titulo: "Hola, soy Beagle",
    descripcion:
      "Tu asistente personal para llevar el control de tus finanzas diarias sin hojas complicadas.",
    icono: "paw",
    colorIcono: "#0f2238",
    fondoIcono: "#eef2f6",
    bullets: [
      "Interfaz clara y rápida",
      "Sincronización en la nube para Android e iOS",
    ],
  },
  {
    id: "funcionamiento",
    badge: "Cómo funciona",
    titulo: "Simple y al instante",
    descripcion:
      "Anota tus movimientos en 4 pasos y mantén tu saldo al día en el teléfono y en tu widget.",
    icono: "flash-outline",
    colorIcono: "#2563eb",
    fondoIcono: "#eff6ff",
    bullets: [
      "Guarda primero en local para cero esperas",
      "Respaldo JSON en Drive como fuente principal",
      "No guardamos tus datos",
    ],
  },
  {
    id: "secciones",
    badge: "Secciones",
    titulo: "Todo en su lugar",
    descripcion:
      "Muévete entre las vistas clave desde la barra inferior según lo que necesites revisar.",
    icono: "grid-outline",
    colorIcono: "#0f766e",
    fondoIcono: "#f0fdfa",
    bullets: [
      "Inicio y Tarjetas: saldo, métodos y categorías",
      "Egresos e Ingresos",
    ],
  },
  {
    id: "rachas",
    badge: "Rachas",
    titulo: "Constancia con premio",
    descripcion:
      "Activa tu caja de ahorros para sumar días consecutivos y recibir tu aviso al mediodía.",
    icono: "flame",
    colorIcono: "#d97706",
    fondoIcono: "#fef3c7",
    bullets: [
      "La insignia 🔥 muestra tu racha actual",
      "Cumple tu meta diaria para mantenerla viva",
    ],
  },
  {
    id: "excel",
    badge: "Excel / Sheets",
    titulo: "Respaldo tipo Excel",
    descripcion:
      "Google Sheets funciona como bitácora secundaria por mes para revisar o exportar cuando quieras.",
    icono: "document-text-outline",
    colorIcono: "#16a34a",
    fondoIcono: "#dcfce7",
    bullets: [
      "Columnas separadas para egresos e ingresos",
      "Si Sheets falla, tu app sigue operando normal",
    ],
  },
];

export default function Bienvenida() {
  const router = useRouter();
  const sliderRef = useRef<FlatList<SlideBienvenida>>(null);
  const [indiceSlide, setIndiceSlide] = useState(0);
  const [anchoSlide, setAnchoSlide] = useState(
    Dimensions.get("window").width - 40,
  );
  const [cargando, setCargando] = useState(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const marcarCompletadaYEntrar = async () => {
    await AsyncStorage.setItem(BIENVENIDA_STORAGE_KEY, "true");
    router.replace("/");
  };

  const handleLoginGoogle = async () => {
    setMensajeError(null);
    setCargando(true);

    try {
      const token = await iniciarSesionGoogleSheets();
      if (!token) {
        setMensajeError(
          "No se completó el inicio de sesión o faltó el permiso de Google.",
        );
        setCargando(false);
        return;
      }

      await obtenerOCrearLibroFinanzas(token).catch(() => {});
      await sincronizarPendientesEnSheet(token).catch(() => {});
      await marcarCompletadaYEntrar();
    } catch (e) {
      console.error("Error configurando Google en bienvenida:", e);
      setMensajeError(
        "Hubo un problema al conectar con Google. Puedes reintentar o continuar en modo local.",
      );
      setCargando(false);
    }
  };

  const irASlide = (nuevoIndice: number) => {
    const limitado = Math.max(0, Math.min(SLIDES.length - 1, nuevoIndice));
    sliderRef.current?.scrollToIndex({ index: limitado, animated: true });
    setIndiceSlide(limitado);
  };

  const renderSlide = ({ item }: ListRenderItemInfo<SlideBienvenida>) => (
    <View style={[styles.slideCard, { width: anchoSlide }]}>
      <View style={styles.slideHeader}>
        <View style={[styles.badgeIcono, { backgroundColor: item.fondoIcono }]}>
          <Ionicons name={item.icono} size={24} color={item.colorIcono} />
        </View>
        <Text style={styles.slideBadge}>{item.badge}</Text>
      </View>

      <Text style={styles.slideTitulo}>{item.titulo}</Text>
      <Text style={styles.slideDescripcion}>{item.descripcion}</Text>

      <View style={styles.bulletsWrap}>
        {item.bullets.map((b) => (
          <View key={b} style={styles.bulletRow}>
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={TEMA_CLARO.cardOscura}
            />
            <Text style={styles.bulletTexto}>{b}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Encabezado Beagle */}
      <View style={styles.topHeader}>
        <Image source={BEAGLE_LOGO} style={styles.avatar} />
        <View>
          <Text style={styles.appLabel}>Beagle Finanzas</Text>
          <Text style={styles.subLabel}>Guía rápida antes de empezar</Text>
        </View>
      </View>

      {/* Slider superior de 5 elementos */}
      <View
        style={styles.sliderWrapper}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - anchoSlide) > 1) {
            setAnchoSlide(w);
          }
        }}
      >
        <FlatList
          ref={sliderRef}
          data={SLIDES}
          keyExtractor={(item) => item.id}
          renderItem={renderSlide}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, index) => ({
            length: anchoSlide,
            offset: anchoSlide * index,
            index,
          })}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / anchoSlide);
            setIndiceSlide(Math.max(0, Math.min(SLIDES.length - 1, idx)));
          }}
        />

        <View style={styles.controlesSlider}>
          <TouchableOpacity
            style={[
              styles.btnNav,
              indiceSlide === 0 && styles.btnNavDeshabilitado,
            ]}
            disabled={indiceSlide === 0}
            onPress={() => irASlide(indiceSlide - 1)}
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={
                indiceSlide === 0
                  ? TEMA_CLARO.textoSecundario
                  : TEMA_CLARO.texto
              }
            />
          </TouchableOpacity>

          <View style={styles.dotsRow}>
            {SLIDES.map((s, idx) => (
              <TouchableOpacity
                key={s.id}
                onPress={() => irASlide(idx)}
                style={[styles.dot, idx === indiceSlide && styles.dotActiva]}
              />
            ))}
          </View>

          <TouchableOpacity
            style={[
              styles.btnNav,
              indiceSlide === SLIDES.length - 1 && styles.btnNavDeshabilitado,
            ]}
            disabled={indiceSlide === SLIDES.length - 1}
            onPress={() => irASlide(indiceSlide + 1)}
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={
                indiceSlide === SLIDES.length - 1
                  ? TEMA_CLARO.textoSecundario
                  : TEMA_CLARO.texto
              }
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Acciones de cuenta */}
      <View style={styles.accionesCard}>
        <Text style={styles.accionesTitulo}>Conecta tu cuenta</Text>
        <Text style={styles.accionesSub}>
          Sincroniza tus datos entre dispositivos o empieza en modo local.
        </Text>

        {mensajeError && <Text style={styles.errorTexto}>{mensajeError}</Text>}

        <TouchableOpacity
          style={[styles.btnPrimario, cargando && styles.btnDeshabilitado]}
          onPress={handleLoginGoogle}
          disabled={cargando}
        >
          {cargando ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.textoBtnPrimario}>
              Iniciar sesión con Google
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.btnSecundario}
          onPress={marcarCompletadaYEntrar}
          disabled={cargando}
        >
          <Text style={styles.textoBtnSecundario}>
            Continuar sin Google por ahora
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TEMA_CLARO.fondo,
  },
  content: {
    padding: 20,
    paddingTop: 56,
    paddingBottom: 36,
    gap: 16,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  appLabel: {
    fontSize: 20,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
  },
  subLabel: {
    fontSize: 13,
    color: TEMA_CLARO.textoSecundario,
  },
  sliderWrapper: {
    gap: 10,
  },
  slideCard: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  slideHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  badgeIcono: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  slideBadge: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    color: TEMA_CLARO.textoSecundario,
    letterSpacing: 0.5,
  },
  slideTitulo: {
    fontSize: 22,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
    marginBottom: 8,
  },
  slideDescripcion: {
    fontSize: 14,
    lineHeight: 21,
    color: TEMA_CLARO.textoSecundario,
    marginBottom: 14,
  },
  bulletsWrap: {
    gap: 8,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulletTexto: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: TEMA_CLARO.texto,
  },
  controlesSlider: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  btnNav: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: TEMA_CLARO.superficie,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
    justifyContent: "center",
    alignItems: "center",
  },
  btnNavDeshabilitado: {
    opacity: 0.45,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#cbd5e1",
  },
  dotActiva: {
    width: 22,
    backgroundColor: TEMA_CLARO.cardOscura,
  },
  accionesCard: {
    backgroundColor: TEMA_CLARO.superficie,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: TEMA_CLARO.borde,
  },
  accionesTitulo: {
    fontSize: 17,
    fontWeight: "800",
    color: TEMA_CLARO.texto,
    marginBottom: 4,
  },
  accionesSub: {
    fontSize: 13,
    color: TEMA_CLARO.textoSecundario,
    marginBottom: 16,
  },
  errorTexto: {
    color: TEMA_CLARO.error,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 12,
  },
  btnPrimario: {
    backgroundColor: TEMA_CLARO.cardOscura,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  btnDeshabilitado: {
    opacity: 0.6,
  },
  textoBtnPrimario: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
  },
  btnSecundario: {
    backgroundColor: TEMA_CLARO.acentoCrema,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: TEMA_CLARO.acentoCremaBorde,
  },
  textoBtnSecundario: {
    color: TEMA_CLARO.texto,
    fontSize: 14,
    fontWeight: "700",
  },
});
