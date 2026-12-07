import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchLeads, fetchTenants, ingestLead } from '../lib/api.ts';
import type { Lead, LeadSource, TargetCountry, Tenant } from '../shared/types.ts';

const DEFAULT_FALLBACK_TENANTS: Tenant[] = [
  {
    id: 'tenant_apex_bd',
    name: 'Apex Global Education (Dhaka HQ)',
    brandDisplayName: 'Apex Global Education',
    tagline: 'Counsel your students. We handle the rest.',
    city: 'Banani, Dhaka',
    primaryCountry: 'Bangladesh',
    slaMinutes: 15,
    googleSheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
    liveSheetSync: true,
    whatsappPhoneId: '109482716450912',
  },
  {
    id: 'ten_bridge_ctg',
    name: 'Scholars Bridge International (Chattogram)',
    brandDisplayName: 'Scholars Bridge Intl',
    tagline: 'Counsel your students. We handle the rest.',
    city: 'GEC Circle, Chattogram',
    primaryCountry: 'Bangladesh',
    slaMinutes: 15,
    googleSheetId: '19xKLo982PqR7mNBvCdXZyhmPPqstlbs99ZgvE1kLmN',
    liveSheetSync: true,
    whatsappPhoneId: '109482716499831',
  },
];

interface TenantContextValue {
  tenants: Tenant[];
  activeTenantId: string;
  activeTenant: Tenant;
  setActiveTenantId: (id: string) => void;
  leadCount: number;
  setLeadCount: (count: number) => void;
  defaultPortalToken: string;
  setDefaultPortalToken: (token: string) => void;
  lastRefreshKey: number;
  triggerWorkspaceRefresh: () => void;
  simulateWebhookIngest: () => Promise<{ lead: Lead; syncMessage: string }>;
}

const TenantContext = createContext<TenantContextValue | undefined>(undefined);

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenants, setTenants] = useState<Tenant[]>(DEFAULT_FALLBACK_TENANTS);
  const [activeTenantId, setActiveTenantIdState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('counselpilot_tenant_id') || 'tenant_apex_bd';
    }
    return 'tenant_apex_bd';
  });
  const [leadCount, setLeadCount] = useState<number>(18);
  const [defaultPortalToken, setDefaultPortalToken] = useState<string>('tk_tasnim_ca27');
  const [lastRefreshKey, setLastRefreshKey] = useState<number>(0);

  const setActiveTenantId = useCallback((id: string) => {
    setActiveTenantIdState(id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('counselpilot_tenant_id', id);
    }
  }, []);

  const triggerWorkspaceRefresh = useCallback(() => {
    setLastRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    fetchTenants()
      .then((res) => {
        if (res.tenants.length > 0) {
          setTenants(res.tenants);
        }
      })
      .catch(() => {
        // Keep fallback tenants silently
      });
  }, []);

  useEffect(() => {
    fetchLeads(activeTenantId)
      .then((res) => {
        setLeadCount(res.leads.length);
        if (res.leads.length > 0) {
          const docsPending = res.leads.find((l) => l.stage === 'Docs Pending') || res.leads[0];
          setDefaultPortalToken(docsPending.magicPortalToken);
        }
      })
      .catch(() => {
        // Ignore on transient load
      });
  }, [activeTenantId, lastRefreshKey]);

  const activeTenant = useMemo(
    () => tenants.find((t) => t.id === activeTenantId) || tenants[0],
    [tenants, activeTenantId],
  );

  const simulateWebhookIngest = useCallback(async () => {
    const samples: Array<{
      fullName: string;
      whatsappNumber: string;
      city: string;
      targetCountry: TargetCountry;
      degreeLevel: 'Bachelors' | 'Masters';
      lastGpa: string;
      englishTestStatus: string;
      annualBudgetUsd: number;
      targetIntake: string;
      source: LeadSource;
      utmSource: string;
      utmCampaign: string;
      notes: string;
    }> = [
      {
        fullName: 'Rafiul Alam Siddiqui',
        whatsappNumber: `+8801712${String(Date.now()).slice(-6)}`,
        city: activeTenantId.includes('ctg') ? 'GEC Circle, Chattogram' : 'Mirpur DOHS, Dhaka',
        targetCountry: 'UK',
        degreeLevel: 'Masters',
        lastGpa: 'CGPA 3.71 / 4.00 (DIU)',
        englishTestStatus: 'IELTS 6.5',
        annualBudgetUsd: 16800,
        targetIntake: 'May 2027',
        source: 'Meta Ad',
        utmSource: 'meta_lead_ad',
        utmCampaign: 'dhaka_uk_may_2027',
        notes: 'Ingested via Meta Lead Ads webhook simulator.',
      },
      {
        fullName: 'Maliha Tasnim Chowdhury',
        whatsappNumber: `+8801819${String(Date.now()).slice(-6)}`,
        city: activeTenantId.includes('ctg') ? 'Nasirabad, Chattogram' : 'Sylhet',
        targetCountry: 'Australia',
        degreeLevel: 'Bachelors',
        lastGpa: 'HSC GPA 4.92 / 5.00',
        englishTestStatus: 'PTE 62',
        annualBudgetUsd: 22500,
        targetIntake: 'May 2027',
        source: 'WhatsApp',
        utmSource: 'whatsapp_cloud_api',
        utmCampaign: 'aus_scholarship_2027',
        notes: 'Ingested via Meta WhatsApp Cloud API webhook simulator.',
      },
    ];
    const pick = samples[Math.floor(Math.random() * samples.length)];
    const res = await ingestLead({
      tenantId: activeTenantId,
      ...pick,
    });
    triggerWorkspaceRefresh();
    return { lead: res.lead, syncMessage: res.syncMessage };
  }, [activeTenantId, triggerWorkspaceRefresh]);

  return (
    <TenantContext.Provider
      value={{
        tenants,
        activeTenantId,
        activeTenant,
        setActiveTenantId,
        leadCount,
        setLeadCount,
        defaultPortalToken,
        setDefaultPortalToken,
        lastRefreshKey,
        triggerWorkspaceRefresh,
        simulateWebhookIngest,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant must be used inside TenantProvider');
  return ctx;
}
