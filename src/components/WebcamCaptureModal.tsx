import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { Button, Modal } from './ui';

interface WebcamCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (blob: Blob) => void;
}

export const WebcamCaptureModal: React.FC<WebcamCaptureModalProps> = ({ open, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'starting' | 'live' | 'error'>('starting');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStatus('starting');
    setError('');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        setStatus('live');
      } catch (e) {
        const name = (e as { name?: string })?.name;
        setError(
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Camera permission was denied. Allow camera access for this page (browser site settings) and try again.'
            : name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'The camera could not be started in this context (some embedded browsers block it).',
        );
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open]);

  const capture = (): void => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) {
        onCapture(blob);
        onClose();
      }
    }, 'image/jpeg', 0.92);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Capture OMR sheet via webcam"
      subtitle="Lay the sheet flat and make sure all four black corner markers are inside the frame."
      icon={<Camera className="w-4 h-4" />}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={capture} disabled={status !== 'live'} icon={<Camera className="w-4 h-4" />}>
            Capture frame
          </Button>
        </>
      }
    >
      <div className="p-4">
        {status === 'error' ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800 flex items-start gap-3">
            <CameraOff className="w-5 h-5 mt-0.5 shrink-0" />
            <div>
              <div className="font-bold">Webcam unavailable</div>
              <p className="mt-1 text-xs">{error}</p>
              <p className="mt-2 text-xs">You can still upload a scanned JPG/PNG or load a sample sheet.</p>
            </div>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden bg-black aspect-[3/4] max-h-[60vh] mx-auto">
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-contain" muted playsInline autoPlay />
            {status === 'starting' && (
              <div className="absolute inset-0 flex items-center justify-center text-white text-sm font-semibold bg-black/60">
                <span className="animate-pulse">Starting camera…</span>
              </div>
            )}
            {status === 'live' && (
              <div className="absolute inset-6 pointer-events-none border-2 border-dashed border-white/50 rounded-xl" />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
