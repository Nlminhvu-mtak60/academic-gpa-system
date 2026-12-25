import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import type { Reaction } from '../components/pet/owlEngine';
import { getPetMeta, isDefaultPetName, PetSpecies } from '../components/pet/petCatalog';

export interface PetSettings {
  enabled: boolean;
  species: PetSpecies;
  name: string;
  sound: boolean;
  /** Speech bubbles on its own (greetings, score reactions, late-night reminder). */
  proactive: boolean;
}

/** Things that happen in the app that the pet companion reacts to. */
export type PetEvent =
  | { type: 'score'; courseName: string; courseScore: number | null; letterGrade: string | null; isPass: boolean | null }
  | { type: 'react'; reaction: Reaction }
  /** Open the chat panel, optionally with a question typed in. */
  | { type: 'open'; prompt?: string };

interface PetContextValue {
  settings: PetSettings;
  updateSettings: (patch: Partial<PetSettings>) => void;
  emit: (event: PetEvent) => void;
  subscribe: (listener: (event: PetEvent) => void) => () => void;
}

export const DEFAULT_PET_NAME = 'Cú Mít';
const DEFAULTS: PetSettings = { enabled: true, species: 'owl', name: DEFAULT_PET_NAME, sound: false, proactive: true };

const PetContext = createContext<PetContextValue | null>(null);

/**
 * Pet companion settings (kept per user in this browser) and an event channel pages use to make it react.
 */
export const PetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const storageKey = `pet.settings.${user?.id ?? 'guest'}`;
  const [settings, setSettings] = useState<PetSettings>(DEFAULTS);
  const listeners = useRef(new Set<(event: PetEvent) => void>());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        const species = getPetMeta(parsed.species).species;
        setSettings({ ...DEFAULTS, ...parsed, species });
      } else {
        setSettings(DEFAULTS);
      }
    } catch {
      setSettings(DEFAULTS);
    }
  }, [storageKey]);

  const updateSettings = useCallback((patch: Partial<PetSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      const meta = getPetMeta(next.species);
      next.species = meta.species;
      // When switching species without a custom name, automatically adopt the new species' default name
      if (patch.species && patch.species !== prev.species && patch.name === undefined && isDefaultPetName(prev.name)) {
        next.name = meta.defaultNameVi;
      }
      next.name = next.name.trim().slice(0, 30) || meta.defaultNameVi;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Storage unavailable (private mode): settings last for this session only
      }
      return next;
    });
  }, [storageKey]);

  const emit = useCallback((event: PetEvent) => {
    listeners.current.forEach(listener => listener(event));
  }, []);

  const subscribe = useCallback((listener: (event: PetEvent) => void) => {
    listeners.current.add(listener);
    return () => { listeners.current.delete(listener); };
  }, []);

  const value = useMemo(() => ({ settings, updateSettings, emit, subscribe }), [settings, updateSettings, emit, subscribe]);
  return <PetContext.Provider value={value}>{children}</PetContext.Provider>;
};

/** Pet context, or null outside the student layout (pages can call it unconditionally). */
export const usePet = () => useContext(PetContext);
