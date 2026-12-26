import React from 'react';
import { AppearanceSettingsCard } from './AppearanceSettingsCard';
import { CalibrationSettingsCard } from './CalibrationSettingsCard';
import { DataPrivacySettingsCard } from './DataPrivacySettingsCard';
import { DetectionAudioSettingsCard } from './DetectionAudioSettingsCard';
import { PersonalGoalsSettingsCard } from './PersonalGoalsSettingsCard';

export const SettingsView: React.FC = () => (
  <div className="space-y-6 pb-24 lg:pb-12 max-w-3xl">
    <header>
      <h1 className="font-display text-3xl font-bold text-[var(--text)]">Ajustes</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        Preferências de tema, câmeras, metrônomo, metas, voz e backup offline.
      </p>
    </header>

    <AppearanceSettingsCard />
    <PersonalGoalsSettingsCard />
    <DetectionAudioSettingsCard />
    <CalibrationSettingsCard />
    <DataPrivacySettingsCard />
  </div>
);
