import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { settingsApi } from '../api/settingsApi';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';

interface OnboardingContextValue {
  /** Replay the product tour (e.g. from Settings). */
  openTour: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/**
 * Shows the product tour automatically on a new account's first visit, and lets pages replay it.
 */
export const OnboardingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (user?.needsOnboarding) setOpen(true);
  }, [user?.id, user?.needsOnboarding]);

  const finish = useCallback(() => {
    setOpen(false);
    if (user?.needsOnboarding) {
      // Finishing or skipping both count: the tour is not forced again (it can be replayed from Settings)
      updateUser({ needsOnboarding: false });
      settingsApi.completeOnboarding().catch(err => console.error('Could not save onboarding state', err));
    }
  }, [user?.needsOnboarding, updateUser]);

  const value = useMemo(() => ({ openTour: () => setOpen(true) }), []);

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {open && <OnboardingTour onFinish={finish} />}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => useContext(OnboardingContext);
