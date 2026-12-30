import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { Platform } from "react-native";
import { SHEET_STORAGE_KEYS } from "./googleSheets";

export const GOOGLE_SHEETS_SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.file",
];

// Usa el Web Client ID del mismo proyecto de Google Cloud si necesitas idToken / web flow,
// y asegúrate de tener registrado tu cliente Android (package + SHA-1) en ese mismo proyecto.
const WEB_CLIENT_ID =
  "183158879522-a3n1mst07lnm95ghp8lvmjuu9q71ph1g.apps.googleusercontent.com";
const IOS_CLIENT_ID =
  "183158879522-1b4smvlo3uu3g139lgtn9ba6sb933l00.apps.googleusercontent.com";
let googleSigninConfigurado = false;

export function configurarGoogleSignIn() {
  if (googleSigninConfigurado) return;

  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    scopes: GOOGLE_SHEETS_SCOPES,
    offlineAccess: false,
  });

  googleSigninConfigurado = true;
}

export async function iniciarSesionGoogleSheets(): Promise<string | null> {
  configurarGoogleSignIn();

  try {
    if (Platform.OS === "android") {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    }

    await GoogleSignin.signIn();

    // Asegura que los permisos de Google Sheets y Drive estén concedidos
    await GoogleSignin.addScopes({
      scopes: GOOGLE_SHEETS_SCOPES,
    });

    const tokens = await GoogleSignin.getTokens();
    if (tokens.accessToken) {
      await AsyncStorage.setItem(
        SHEET_STORAGE_KEYS.ACCESS_TOKEN,
        tokens.accessToken,
      );
      return tokens.accessToken;
    }

    return null;
  } catch (error: unknown) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return null;
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        return null;
      }
    }
    console.error("Error en Google Sign-In nativo:", error);
    return null;
  }
}

export async function obtenerTokenGuardado(): Promise<string | null> {
  configurarGoogleSignIn();

  try {
    const currentUser = GoogleSignin.getCurrentUser();
    if (currentUser) {
      const tokens = await GoogleSignin.getTokens();
      if (tokens.accessToken) {
        await AsyncStorage.setItem(
          SHEET_STORAGE_KEYS.ACCESS_TOKEN,
          tokens.accessToken,
        );
        return tokens.accessToken;
      }
    }
  } catch {
    // Si no hay sesión activa en el SDK nativo, cae al token guardado en AsyncStorage
  }

  return AsyncStorage.getItem(SHEET_STORAGE_KEYS.ACCESS_TOKEN);
}
