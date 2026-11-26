import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import type { Client } from '../types/gym';
import {
  buildClientQrPayload,
  buildQrPassFilename,
  buildQrShareMessage,
  buildWhatsAppUrl,
  formatDisplayDate,
} from '../utils/gymLogic';

export interface QRCodeGeneratorProps {
  client: Client;
  gymName: string;
  countryCode?: string;
  size?: number;
  compact?: boolean;
  onStatusMessage?: (message: string, tone?: 'success' | 'info' | 'error') => void;
  onCheckIn?: () => void;
  alreadyCheckedIn?: boolean;
}

async function renderBrandedPassCard(
  qrDataUrl: string,
  client: Client,
  gymName: string
): Promise<string> {
  const qrImage = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const width = 640;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // Obsidian background surface
  ctx.fillStyle = '#080a07';
  ctx.fillRect(0, 0, width, height);

  // Subtle hairline frame
  ctx.strokeStyle = '#222a1f';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Brand header
  ctx.fillStyle = '#a3e635';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IRONPULSE', width / 2, 76);

  ctx.fillStyle = '#aeb9aa';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText(gymName, width / 2, 104);

  // White high-contrast quiet-zone card for effortless camera scanning
  const qrBoxSize = 420;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 140;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
  ctx.drawImage(qrImage, qrBoxX + 22, qrBoxY + 22, qrBoxSize - 44, qrBoxSize - 44);

  // Client Identity & Check-In Metadata
  ctx.fillStyle = '#f2f5f0';
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(client.name, width / 2, 622);

  ctx.fillStyle = '#a3e635';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(client.memberCode, width / 2, 662);

  ctx.fillStyle = '#aeb9aa';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(client.plan, width / 2, 698);

  ctx.fillStyle = '#7e8a7a';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(`Valid through ${formatDisplayDate(client.nextDueDate)}`, width / 2, 740);

  return canvas.toDataURL('image/png');
}

export function QRCodeGenerator({
  client,
  gymName,
  countryCode = '91',
  size = 220,
  compact = false,
  onStatusMessage,
  onCheckIn,
  alreadyCheckedIn = false,
}: QRCodeGeneratorProps) {
  const [rawQrUrl, setRawQrUrl] = useState<string>('');
  const [passCardUrl, setPassCardUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [sharing, setSharing] = useState(false);

  const payload = useMemo(() => buildClientQrPayload(client), [client]);
  const filename = useMemo(() => buildQrPassFilename(client), [client]);
  const shareMessage = useMemo(() => buildQrShareMessage(client, gymName), [client, gymName]);
  const whatsappShareUrl = useMemo(
    () => buildWhatsAppUrl(client.phone, shareMessage, countryCode),
    [client.phone, shareMessage, countryCode]
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload, {
      width: Math.max(size * 2, 360),
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#080a07',
        light: '#ffffff',
      },
    })
      .then(async (url) => {
        if (!active) return;
        setRawQrUrl(url);
        try {
          const branded = await renderBrandedPassCard(url, client, gymName);
          if (active) setPassCardUrl(branded);
        } catch {
          if (active) setPassCardUrl(url);
        }
      })
      .catch(() => {
        if (active) {
          setRawQrUrl('');
          setPassCardUrl('');
        }
      });

    return () => {
      active = false;
    };
  }, [payload, size, client, gymName]);

  const downloadHref = passCardUrl || rawQrUrl;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(client.memberCode);
      setCopiedCode(true);
      onStatusMessage?.(`Copied ${client.memberCode} check-in ID.`, 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onStatusMessage?.(`Member ID: ${client.memberCode}`, 'info');
    }
  };

  const handleNativeShare = async () => {
    if (!downloadHref || sharing) return;
    setSharing(true);
    try {
      const response = await fetch(downloadHref);
      const blob = await response.blob();
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
      ) {
        const shareData: ShareData = {
          title: `${client.name} — ${gymName} QR Pass`,
          text: shareMessage,
        };
        if (
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] })
        ) {
          shareData.files = [file];
        }
        await navigator.share(shareData);
        onStatusMessage?.(`Shared ${client.name}'s QR check-in pass.`, 'success');
        return;
      }

      // Fallback when Web Share API is unavailable: copy share message to clipboard
      await navigator.clipboard.writeText(`${shareMessage}\nQR Payload: ${payload}`);
      onStatusMessage?.('Share details copied to clipboard. Use Save Pass PNG to attach image.', 'info');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      onStatusMessage?.('Use Save Pass PNG or Share via WhatsApp below.', 'info');
    } finally {
      setSharing(false);
    }
  };

  const imgDimension = compact ? Math.min(size, 176) : size;

  return (
    <div
      data-testid="qr-code-generator"
      className={`flex flex-col items-center text-center ${compact ? 'w-full' : ''}`}
    >
      {/* Crisp high-contrast QR code box */}
      <div className="p-3 bg-white rounded-lg border border-[var(--border-hairline)] inline-flex items-center justify-center">
        {rawQrUrl ? (
          <img
            src={rawQrUrl}
            alt={`QR check-in code for ${client.name}`}
            width={imgDimension}
            height={imgDimension}
            style={{ width: imgDimension, height: imgDimension }}
            className="block"
          />
        ) : (
          <div
            style={{ width: imgDimension, height: imgDimension }}
            className="flex items-center justify-center text-xs text-neutral-500"
          >
            Generating QR…
          </div>
        )}
      </div>

      {/* Member Identity & Unique ID */}
      <div className="mt-4">
        <div className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
          {client.name}
        </div>
        <div className="text-xs text-[var(--text-secondary)] mt-1 flex items-center justify-center gap-2 flex-wrap">
          <span className="font-mono font-semibold text-[var(--accent)]">
            {client.memberCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>{client.plan}</span>
        </div>
        <div className="text-xs text-[var(--text-muted)] mt-1 font-mono">
          Valid through {formatDisplayDate(client.nextDueDate)}
        </div>
      </div>

      {/* Save & Share Utility Actions */}
      <div className="mt-5 w-full grid grid-cols-2 gap-2">
        {downloadHref ? (
          <a
            href={downloadHref}
            download={filename}
            aria-label={`Save QR pass PNG for ${client.name}`}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Pass PNG</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Pass PNG</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleNativeShare}
          disabled={!downloadHref || sharing}
          aria-label={`Share QR pass for ${client.name}`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{sharing ? 'Sharing…' : 'Share Pass'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyCode}
          aria-label={`Copy check-in code for ${client.name}`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer whitespace-nowrap"
        >
          {copiedCode ? (
            <Check className="w-3.5 h-3.5 text-[var(--status-paid)]" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{copiedCode ? 'ID Copied' : `Copy ${client.memberCode}`}</span>
        </button>

        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share check-in pass with ${client.name} on WhatsApp`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap"
        >
          <span>WhatsApp</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>

      {/* Optional Immediate Check-In Action */}
      {onCheckIn && (
        <button
          type="button"
          onClick={onCheckIn}
          disabled={alreadyCheckedIn}
          className={`mt-2.5 w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors ${
            alreadyCheckedIn
              ? 'bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-default'
              : 'border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer'
          }`}
        >
          {alreadyCheckedIn ? 'Checked In Today' : 'Log QR Check-In Now'}
        </button>
      )}
    </div>
  );
}
