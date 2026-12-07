"use client";

import { useEffect, useMemo, useState } from "react";
import { getDataProvider } from "@/lib/data";
import { useSession } from "@/lib/session/session-provider";
import {
  hasAtMostDecimals,
  roundUnitPrice,
  type Configuracion,
  type Profile,
  type Role,
  type TasaCambio,
} from "@/types";

export interface NewUserFormState {
  nombre: string;
  telefono: string;
  email: string;
  password: string;
  role: Role;
}

export const EMPTY_USER_FORM: NewUserFormState = {
  nombre: "",
  telefono: "",
  email: "",
  password: "",
  role: "promotor",
};

export interface UseSettingsPageReturn {
  user: Profile | null;
  loading: boolean;
  canManageUsers: boolean;
  canManageConfig: boolean;

  // Profile Form & State
  name: string;
  setName: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  savingProfile: boolean;
  profileMessage: string | null;
  setProfileMessage: (msg: string | null) => void;
  profileError: string | null;
  setProfileError: (err: string | null) => void;
  handleSaveProfile: () => Promise<Profile | null>;

  // ADR-38 Manual Closure Threshold
  closeThreshold: string;
  setCloseThreshold: (value: string) => void;
  savingThreshold: boolean;
  thresholdMessage: string | null;
  setThresholdMessage: (msg: string | null) => void;
  thresholdError: string | null;
  setThresholdError: (err: string | null) => void;
  handleSaveThreshold: (e?: React.FormEvent) => Promise<boolean>;

  // ADR-44 Prize Rules
  prizeMinUnits: string;
  setPrizeMinUnits: (value: string) => void;
  prizeFullPrice: string;
  setPrizeFullPrice: (value: string) => void;
  savingPrizeRules: boolean;
  prizeRulesMessage: string | null;
  prizeRulesError: string | null;
  handleSavePrizeRules: (e?: React.FormEvent) => Promise<boolean>;

  // Business Configurations (Configuracion[])
  config: Configuracion[];
  savingConfig: boolean;
  configMessage: string | null;
  setConfigMessage: (msg: string | null) => void;
  configError: string | null;
  setConfigError: (err: string | null) => void;
  getConfigValue: <T extends number | string | boolean>(clave: string, defaultValue?: T) => T | undefined;
  handleUpdateConfig: (clave: string, valor: number | string | boolean) => Promise<Configuracion | null>;

  // Exchange Rates (TasaCambio)
  currentExchangeRate: TasaCambio | null;
  exchangeRates: TasaCambio[];
  rateValue: string;
  setRateValue: (value: string) => void;
  savingRate: boolean;
  rateMessage: string | null;
  setRateMessage: (msg: string | null) => void;
  rateError: string | null;
  setRateError: (err: string | null) => void;
  handleSaveRate: (tasa?: number, fuente?: "BCV" | "manual") => Promise<TasaCambio | null>;

  // User / Team Management
  profiles: Profile[] | null;
  sortedUsers: Profile[];
  userModalOpen: boolean;
  setUserModalOpen: (open: boolean) => void;
  userForm: NewUserFormState;
  setUserForm: React.Dispatch<React.SetStateAction<NewUserFormState>>;
  creatingUser: boolean;
  userError: string | null;
  setUserError: (err: string | null) => void;
  openCreateUserModal: () => void;
  closeCreateUserModal: () => void;
  handleCreateUser: () => Promise<Profile | null>;

  // Data Reload
  loadData: () => Promise<void>;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Encapsulates user profile updating, business parameters (ADR-38 manual close threshold,
 * product base rates, company policies), exchange rate management, and team user creation
 * for the settings page (`/mas/ajustes`).
 */
export function useSettingsPage(initialUser?: Profile | null): UseSettingsPageReturn {
  const session = useSession();
  const user = initialUser !== undefined ? initialUser : session.user;
  const updateUser = session.updateUser;

  const [loading, setLoading] = useState(Boolean(user));

  // Profile fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Users management
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState<NewUserFormState>(EMPTY_USER_FORM);
  const [creatingUser, setCreatingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  // Manual close threshold (ADR-38)
  const [closeThreshold, setCloseThreshold] = useState("1.00");
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [thresholdMessage, setThresholdMessage] = useState<string | null>(null);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  // Prize rules (ADR-44)
  const [prizeMinUnits, setPrizeMinUnits] = useState("42");
  const [prizeFullPrice, setPrizeFullPrice] = useState("2.00");
  const [savingPrizeRules, setSavingPrizeRules] = useState(false);
  const [prizeRulesMessage, setPrizeRulesMessage] = useState<string | null>(null);
  const [prizeRulesError, setPrizeRulesError] = useState<string | null>(null);

  // General configuration
  const [config, setConfig] = useState<Configuracion[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  // Exchange rates
  const [currentExchangeRate, setCurrentExchangeRate] = useState<TasaCambio | null>(null);
  const [exchangeRates, setExchangeRates] = useState<TasaCambio[]>([]);
  const [rateValue, setRateValue] = useState("");
  const [savingRate, setSavingRate] = useState(false);
  const [rateMessage, setRateMessage] = useState<string | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);

  const canManageUsers = user?.role === "admin" || user?.role === "owner";
  const canManageConfig = canManageUsers;

  async function loadData() {
    if (!user) {
      setLoading(false);
      return;
    }
    const provider = getDataProvider();
    try {
      const profilePromise = provider.getPerfil(user.id);
      const ratesPromise = provider.listTasas();
      const currentRatePromise = provider.getTasaActual();

      let usersPromise: Promise<Profile[]> = Promise.resolve([]);
      let configPromise: Promise<Configuracion[]> = Promise.resolve([]);

      if (canManageUsers) {
        usersPromise = provider.listProfiles();
        configPromise = provider.getConfig();
      }

      const [profile, rates, currRate, profs, cfg] = await Promise.all([
        profilePromise,
        ratesPromise,
        currentRatePromise,
        usersPromise,
        configPromise,
      ]);

      if (profile) {
        setName(profile.name);
        setPhone(profile.phone);
        setEmail(profile.email);
      }
      setExchangeRates(rates);
      setCurrentExchangeRate(currRate);
      if (currRate) {
        setRateValue(String(currRate.tasa));
      }

      if (canManageUsers) {
        setProfiles(profs);
        setConfig(cfg);
        const thresholdRow = cfg.find((c) => c.clave === "umbral_cierre_manual_usd");
        if (thresholdRow && typeof thresholdRow.valor === "number") {
          setCloseThreshold(String(thresholdRow.valor));
        } else {
          setCloseThreshold("1.00");
        }
      }
    } catch (err) {
      console.error("Error loading settings data:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (!user) return;

    const provider = getDataProvider();
    const profilePromise = provider.getPerfil(user.id);
    const ratesPromise = provider.listTasas();
    const currentRatePromise = provider.getTasaActual();

    let usersPromise: Promise<Profile[]> = Promise.resolve([]);
    let configPromise: Promise<Configuracion[]> = Promise.resolve([]);

    if (canManageUsers) {
      usersPromise = provider.listProfiles();
      configPromise = provider.getConfig();
    }

    Promise.all([
      profilePromise,
      ratesPromise,
      currentRatePromise,
      usersPromise,
      configPromise,
    ])
      .then(([profile, rates, currRate, profs, cfg]) => {
        if (!active) return;
        if (profile) {
          setName(profile.name);
          setPhone(profile.phone);
          setEmail(profile.email);
        }
        setExchangeRates(rates);
        setCurrentExchangeRate(currRate);
        if (currRate) {
          setRateValue(String(currRate.tasa));
        }

        if (canManageUsers) {
          setProfiles(profs);
          setConfig(cfg);
          const thresholdRow = cfg.find((c) => c.clave === "umbral_cierre_manual_usd");
          if (thresholdRow && typeof thresholdRow.valor === "number") {
            setCloseThreshold(String(thresholdRow.valor));
          } else {
            setCloseThreshold("1.00");
          }
          const minUnitsRow = cfg.find((c) => c.clave === "unidades_minimas_premio");
          if (minUnitsRow && typeof minUnitsRow.valor === "number") {
            setPrizeMinUnits(String(minUnitsRow.valor));
          }
          const fullPriceRow = cfg.find((c) => c.clave === "precio_unitario_premio");
          if (fullPriceRow && typeof fullPriceRow.valor === "number") {
            setPrizeFullPrice(fullPriceRow.valor.toFixed(2));
          }
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("Error loading settings data:", err);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, canManageUsers]);

  async function handleSaveProfile(): Promise<Profile | null> {
    setProfileMessage(null);
    setProfileError(null);
    if (!name.trim()) {
      setProfileError("Escribe tu nombre.");
      return null;
    }
    if (!email.trim()) {
      setProfileError("Escribe tu correo.");
      return null;
    }
    setSavingProfile(true);
    try {
      const updated = await getDataProvider().updatePerfil(user!.id, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
      });
      updateUser(updated);
      setProfileMessage("Tus datos se guardaron correctamente.");
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al guardar el perfil.";
      setProfileError(msg);
      return null;
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveThreshold(e?: React.FormEvent): Promise<boolean> {
    if (e) e.preventDefault();
    setThresholdMessage(null);
    setThresholdError(null);
    const n = Number(closeThreshold.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      setThresholdError("Ingresa un monto válido para el umbral.");
      return false;
    }
    setSavingThreshold(true);
    try {
      const provider = getDataProvider();
      await provider.updateConfigClave("umbral_cierre_manual_usd", n);
      setThresholdMessage("Umbral de cierre manual actualizado exitosamente.");
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo guardar el umbral. Intenta de nuevo.";
      setThresholdError(msg);
      return false;
    } finally {
      setSavingThreshold(false);
    }
  }

  async function handleSavePrizeRules(e?: React.FormEvent): Promise<boolean> {
    if (e) e.preventDefault();
    setPrizeRulesMessage(null);
    setPrizeRulesError(null);
    const units = Math.floor(Number(prizeMinUnits));
    const price = Number(prizeFullPrice.replace(",", "."));
    if (!Number.isFinite(units) || units < 1) {
      setPrizeRulesError("Las unidades mínimas deben ser un entero mayor o igual a 1.");
      return false;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setPrizeRulesError("El precio full para premio debe ser mayor a 0.");
      return false;
    }
    if (!hasAtMostDecimals(prizeFullPrice, 4)) {
      setPrizeRulesError("El precio full para premio puede tener hasta 4 decimales.");
      return false;
    }
    setSavingPrizeRules(true);
    try {
      const provider = getDataProvider();
      await Promise.all([
        provider.updateConfigClave("unidades_minimas_premio", units),
        provider.updateConfigClave("precio_unitario_premio", roundUnitPrice(price)),
      ]);
      setPrizeRulesMessage("Reglas de premios actualizadas correctamente.");
      return true;
    } catch (err) {
      setPrizeRulesError(
        err instanceof Error ? err.message : "No se pudieron guardar las reglas de premios.",
      );
      return false;
    } finally {
      setSavingPrizeRules(false);
    }
  }

  function getConfigValue<T extends number | string | boolean>(
    clave: string,
    defaultValue?: T,
  ): T | undefined {
    const row = config.find((c) => c.clave === clave);
    if (!row) return defaultValue;
    return row.valor as T;
  }

  async function handleUpdateConfig(
    clave: string,
    valor: number | string | boolean,
  ): Promise<Configuracion | null> {
    setConfigMessage(null);
    setConfigError(null);
    setSavingConfig(true);
    try {
      const provider = getDataProvider();
      const updated = await provider.updateConfigClave(clave, valor);
      setConfig((prev) => prev.map((c) => (c.clave === clave ? updated : c)));
      setConfigMessage(`Parámetro "${clave}" actualizado correctamente.`);
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Error al actualizar parámetro ${clave}.`;
      setConfigError(msg);
      return null;
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSaveRate(
    tasaOverride?: number,
    fuente: "BCV" | "manual" = "manual",
  ): Promise<TasaCambio | null> {
    setRateMessage(null);
    setRateError(null);
    const num = tasaOverride !== undefined ? tasaOverride : Number(rateValue.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) {
      setRateError("Ingresa un valor de tasa de cambio mayor a 0.");
      return null;
    }
    setSavingRate(true);
    try {
      const provider = getDataProvider();
      const created = await provider.createTasa({
        tasa: num,
        moneda_origen: "USD",
        fuente,
      });
      setCurrentExchangeRate(created);
      setExchangeRates((prev) => [created, ...prev]);
      setRateValue(String(created.tasa));
      setRateMessage("Tasa de cambio actualizada exitosamente.");
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al actualizar la tasa de cambio.";
      setRateError(msg);
      return null;
    } finally {
      setSavingRate(false);
    }
  }

  function openCreateUserModal() {
    setUserForm(EMPTY_USER_FORM);
    setUserError(null);
    setUserModalOpen(true);
  }

  function closeCreateUserModal() {
    setUserModalOpen(false);
    setUserError(null);
  }

  async function handleCreateUser(): Promise<Profile | null> {
    setUserError(null);
    if (!userForm.nombre.trim()) {
      setUserError("Escribe el nombre.");
      return null;
    }
    if (!userForm.telefono.trim()) {
      setUserError("Escribe el teléfono.");
      return null;
    }
    if (!userForm.email.trim()) {
      setUserError("Escribe el correo.");
      return null;
    }
    if (userForm.password.length < 6) {
      setUserError("La contraseña debe tener al menos 6 caracteres.");
      return null;
    }
    setCreatingUser(true);
    try {
      const provider = getDataProvider();
      const created = await provider.createUsuario({
        nombre: userForm.nombre.trim(),
        telefono: userForm.telefono.trim(),
        email: userForm.email.trim(),
        password: userForm.password,
        role: userForm.role,
      });
      const p = await provider.listProfiles();
      setProfiles(p);
      setUserForm(EMPTY_USER_FORM);
      setUserModalOpen(false);
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al crear el usuario.";
      setUserError(msg);
      return null;
    } finally {
      setCreatingUser(false);
    }
  }

  const sortedUsers = useMemo(
    () => (profiles ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "es")),
    [profiles],
  );

  return {
    user,
    loading,
    canManageUsers,
    canManageConfig,
    name,
    setName,
    phone,
    setPhone,
    email,
    setEmail,
    savingProfile,
    profileMessage,
    setProfileMessage,
    profileError,
    setProfileError,
    handleSaveProfile,
    closeThreshold,
    setCloseThreshold,
    savingThreshold,
    thresholdMessage,
    setThresholdMessage,
    thresholdError,
    setThresholdError,
    handleSaveThreshold,
    prizeMinUnits,
    setPrizeMinUnits,
    prizeFullPrice,
    setPrizeFullPrice,
    savingPrizeRules,
    prizeRulesMessage,
    prizeRulesError,
    handleSavePrizeRules,
    config,
    savingConfig,
    configMessage,
    setConfigMessage,
    configError,
    setConfigError,
    getConfigValue,
    handleUpdateConfig,
    currentExchangeRate,
    exchangeRates,
    rateValue,
    setRateValue,
    savingRate,
    rateMessage,
    setRateMessage,
    rateError,
    setRateError,
    handleSaveRate,
    profiles,
    sortedUsers,
    userModalOpen,
    setUserModalOpen,
    userForm,
    setUserForm,
    creatingUser,
    userError,
    setUserError,
    openCreateUserModal,
    closeCreateUserModal,
    handleCreateUser,
    loadData,
    reload: loadData,
    refresh: loadData,
  };
}
