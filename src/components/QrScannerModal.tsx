import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImageUp,
  RefreshCw,
  SwitchCamera,
  X,
} from 'lucide-react';
import { useGym } from '../context/GymContext';
import type { Client, FeeStatus } from '../types/gym';
import {
  evaluateQrScanResult,
  formatDisplayDate,
  getFeeStatusLabel,
  type LastScanRecord,
} from '../utils/gymLogic';

type CameraState = 'requesting' | 'scanning' | 'denied' | 'unavailable';

interface ScanEventFeedback {
  id: number;
  kind: 'checked_in' | 'already_present' | 'unrecognized';
  message: string;
  client?: Client;
  feeStatus?: FeeStatus;
}

interface QrScannerModalProps {
  selectedDate: string;
  onClose: () => void;
}

export function QrScannerModal({ selectedDate, onClose }: QrScannerModalProps) {
  const { state, todayISO, markPresent, showToast } = useGym();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<LastScanRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<CameraState>('requesting');
  const [cameraErrorDetail, setCameraErrorDetail] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [sessionCount, setSessionCount] = useState(0);
  const [feedback, setFeedback] = useState<ScanEventFeedback | null>(null);

  // Keep fresh references for the requestAnimationFrame decode loop
  const clientsRef = useRef(state.clients);
  clientsRef.current = state.clients;

  const attendanceRef = useRef(state.attendance);
  attendanceRef.current = state.attendance;

  const continuousRef = useRef(continuousMode);
  continuousRef.current = continuousMode;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedPayload = useCallback(
    (rawPayload: string) => {
      const nowMs = Date.now();
      const presentIds = new Set(
        attendanceRef.current
          .filter((a) => a.date === selectedDate)
          .map((a) => a.clientId)
      );

      const evaluation = evaluateQrScanResult(
        rawPayload,
        clientsRef.current,
        presentIds,
        todayISO,
        lastScanRef.current,
        nowMs
      );

      if (evaluation.kind === 'ignored_cooldown') return;

      lastScanRef.current = { payload: rawPayload.trim(), timestampMs: nowMs };

      if (evaluation.kind === 'checked_in') {
        markPresent(evaluation.client.id, selectedDate, 'qr');
        setSessionCount((prev) => prev + 1);
        setFeedback({
          id: nowMs,
          kind: 'checked_in',
          message: evaluation.message,
          client: evaluation.client,
          feeStatus: evaluation.feeStatus,
        });
        showToast(`${evaluation.client.name} checked in via QR camera.`);
        if (!continuousRef.current) {
          stopCamera();
          window.setTimeout(() => onClose(), 750);
        }
        return;
      }

      if (evaluation.kind === 'already_present') {
        setFeedback({
          id: nowMs,
          kind: 'already_present',
          message: evaluation.message,
          client: evaluation.client,
          feeStatus: evaluation.feeStatus,
        });
        return;
      }

      setFeedback({
        id: nowMs,
        kind: 'unrecognized',
        message: evaluation.message,
      });
    },
    [markPresent, onClose, selectedDate, showToast, stopCamera, todayISO]
  );

  const startCamera = useCallback(
    async (preferredFacing: 'environment' | 'user') => {
      stopCamera();
      setCameraState('requesting');
      setCameraErrorDetail('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('unavailable');
        setCameraErrorDetail('Camera API is unavailable in this browser context.');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: preferredFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;

        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setHasMultipleCameras(videoInputs.length > 1);
        }

        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }

        video.srcObject = stream;
        await video.play();
        setCameraState('scanning');

        const scanFrame = () => {
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || !streamRef.current) return;

          if (vid.readyState === vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0 && vid.videoHeight > 0) {
            const targetWidth = Math.min(vid.videoWidth, 640);
            const scale = targetWidth / vid.videoWidth;
            const targetHeight = Math.round(vid.videoHeight * scale);

            if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
              canvas.width = targetWidth;
              canvas.height = targetHeight;
            }

            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(vid, 0, 0, targetWidth, targetHeight);
              const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                handleDecodedPayload(decoded.data);
              }
            }
          }

          rafRef.current = window.requestAnimationFrame(scanFrame);
        };

        rafRef.current = window.requestAnimationFrame(scanFrame);
      } catch (err) {
        stopCamera();
        const errorName = err instanceof DOMException ? err.name : '';
        if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
          setCameraState('denied');
          setCameraErrorDetail(
            'Camera permission was denied. Allow camera access in your browser settings or scan a QR pass image below.'
          );
        } else {
          setCameraState('unavailable');
          setCameraErrorDetail(
            'No live camera was detected on this device. You can still scan a downloaded QR pass image below.'
          );
        }
      }
    },
    [handleDecodedPayload, stopCamera]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopCamera();
    };
  }, [facingMode, startCamera, stopCamera]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopCamera]);

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleImageFileScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          handleDecodedPayload(decoded.data);
        } else {
          setFeedback({
            id: Date.now(),
            kind: 'unrecognized',
            message: 'No valid QR code found in the selected image.',
          });
        }
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="qr-scanner-title" className="font-display font-bold text-base text-[var(--text-primary)]">
              Camera QR Check-In Scanner
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono">
              {formatDisplayDate(selectedDate)} · {sessionCount} scanned this session
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasMultipleCameras && cameraState === 'scanning' && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Switch front or rear camera"
                className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close QR camera scanner"
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewport / Camera Feed */}
        <div className="p-5 space-y-4">
          <div
            data-testid="qr-scanner-viewport"
            className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-black border border-[var(--border-hairline)] flex items-center justify-center"
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                cameraState === 'scanning' ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`}
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {/* Crisp Corner Reticle Overlay when Scanning */}
            {cameraState === 'scanning' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-52 h-52 sm:w-60 sm:h-60 relative">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-[var(--accent)] rounded-tl-sm" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-[var(--accent)] rounded-tr-sm" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-[var(--accent)] rounded-bl-sm" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-[var(--accent)] rounded-br-sm" />
                </div>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-black/75 text-xs text-white whitespace-nowrap">
                  Align client QR pass inside the frame
                </div>
              </div>
            )}

            {/* Requesting Permission State */}
            {cameraState === 'requesting' && (
              <div className="text-center px-6 py-8 text-neutral-200 space-y-2">
                <Camera className="w-8 h-8 mx-auto text-[var(--accent)]" aria-hidden="true" />
                <p className="text-sm font-medium">Requesting camera permission…</p>
                <p className="text-xs text-neutral-400">
                  Approve the browser prompt to start scanning client QR passes.
                </p>
              </div>
            )}

            {/* Permission Denied / Unavailable Fallback */}
            {(cameraState === 'denied' || cameraState === 'unavailable') && (
              <div className="text-center px-6 py-8 max-w-sm space-y-3">
                <AlertCircle
                  className="w-8 h-8 mx-auto text-[var(--status-warning)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-white">
                    {cameraState === 'denied' ? 'Camera Permission Blocked' : 'Camera Not Available'}
                  </p>
                  <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                    {cameraErrorDetail}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void startCamera(facingMode)}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-neutral-800 text-white hover:bg-neutral-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ImageUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Scan QR Image</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Scan Result Feedback Banner */}
          {feedback && (
            <div
              role="status"
              aria-live="polite"
              data-testid="qr-scan-feedback"
              className={`rounded-lg border px-4 py-3 flex items-start gap-3 ${
                feedback.kind === 'checked_in'
                  ? 'border-[var(--status-paid)]/40 bg-[var(--bg-canvas)]'
                  : feedback.kind === 'already_present'
                    ? 'border-[var(--status-warning)]/40 bg-[var(--bg-canvas)]'
                    : 'border-[var(--status-overdue)]/40 bg-[var(--bg-canvas)]'
              }`}
            >
              {feedback.kind === 'checked_in' ? (
                <CheckCircle2
                  className="w-4 h-4 text-[var(--status-paid)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    feedback.kind === 'already_present'
                      ? 'text-[var(--status-warning)]'
                      : 'text-[var(--status-overdue)]'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <div className="font-semibold text-[var(--text-primary)]">{feedback.message}</div>
                {feedback.client && feedback.feeStatus && (
                  <div className="mt-1 text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5">
                    <span>{feedback.client.plan}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        feedback.feeStatus === 'overdue'
                          ? 'text-[var(--status-overdue)] font-semibold'
                          : feedback.feeStatus === 'due_soon'
                            ? 'text-[var(--status-warning)] font-semibold'
                            : 'text-[var(--status-paid)] font-medium'
                      }
                    >
                      Fee {getFeeStatusLabel(feedback.feeStatus)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      Due {formatDisplayDate(feedback.client.nextDueDate)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={continuousMode}
                onChange={(e) => setContinuousMode(e.target.checked)}
                className="rounded accent-[var(--accent)]"
              />
              <span>Keep scanner open for next client</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ImageUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload QR Image</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            aria-label="Upload client QR pass image"
            onChange={handleImageFileScan}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
