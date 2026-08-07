import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { api, UserSubscription, TrialInfo } from './api';

const DEFAULT_TRIAL: TrialInfo = { active: false, ends_at: null, days_left: 0 };

export interface SubscriptionContextValue {
  loading: boolean;
  plan: string;
  features: string[];
  trial: TrialInfo;
  limits: UserSubscription['limits'] | null;
  canUse: (feature: string) => boolean;
  refresh: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue>({
  loading: true,
  plan: 'free',
  features: [],
  trial: DEFAULT_TRIAL,
  limits: null,
  canUse: () => true,
  refresh: async () => {},
});

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<UserSubscription | null>(null);

  const refresh = useCallback(async () => {
    try {
      const sub = await api.getMySubscription();
      setData(sub);
    } catch {
      // keep previous data; defaults apply for first-time failures
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const plan = data?.plan || 'free';
  const features = data?.features || [];
  const trial = data?.trial || DEFAULT_TRIAL;

  const canUse = useCallback(
    (feature: string) => {
      if (trial.active) return true;
      return features.includes(feature);
    },
    [trial.active, features]
  );

  return (
    <SubscriptionContext.Provider
      value={{ loading, plan, features, trial, limits: data?.limits || null, canUse, refresh }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  return useContext(SubscriptionContext);
}

export default SubscriptionProvider;
