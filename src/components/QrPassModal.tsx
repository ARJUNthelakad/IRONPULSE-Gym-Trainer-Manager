import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client } from '../types/gym';
import { QRCodeGenerator } from './QRCodeGenerator';

interface QrPassModalProps {
  client: Client;
  onClose: () => void;
}

export function QrPassModal({ client, onClose }: QrPassModalProps) {
  const { state, markPresent, todayISO, showToast } = useGym();

  const alreadyCheckedIn = state.attendance.some(
    (a) => a.clientId === client.id && a.date === todayISO
  );

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleQuickCheckIn = () => {
    const added = markPresent(client.id, todayISO, 'qr');
    if (added) {
      showToast(`${client.name} checked in via QR pass.`);
    } else {
      showToast(`${client.name} is already checked in today.`, 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-pass-title"
    >
      <div className="w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 id="qr-pass-title" className="font-display font-bold text-base">
              Member QR Check-In Pass
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {state.settings.gymName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR pass modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <QRCodeGenerator
            client={client}
            gymName={state.settings.gymName}
            countryCode={state.settings.countryCode}
            size={208}
            onStatusMessage={showToast}
            onCheckIn={handleQuickCheckIn}
            alreadyCheckedIn={alreadyCheckedIn}
          />
        </div>
      </div>
    </div>
  );
}
