"use client";

import { Camera, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, RateLimitNotice } from "@/components/ui/feedback";
import { FileDrop } from "@/components/ui/file-drop";
import { ApiError } from "@/lib/api/client";
import { kyc } from "@/lib/api/endpoints";
import { MAX_UPLOAD_BYTES } from "@/lib/files";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { StepHeading } from "./kyc-shell";

/**
 * Step 3 — Biometric Liveness (Figma kyc-3). POST /kyc/liveness with a selfie.
 * Live camera preview: blurred full frame behind a sharp circular crop inside a
 * green ring. Falls back to a photo upload when there's no camera or access is denied.
 */
type CamState = "starting" | "live" | "unavailable" | "captured";

export function LivenessStep({
  onApproved,
  onNeedIdentity,
}: {
  onApproved: () => void;
  onNeedIdentity: () => void;
}) {
  const bgVideo = useRef<HTMLVideoElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<CamState>("starting");
  const [camMessage, setCamMessage] = useState<string | null>(null);
  const [still, setStill] = useState<string | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setCam("starting");
    setStill(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamMessage("This browser can't use a camera here.");
      setCam("unavailable");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      stream.current = s;
      for (const v of [video.current, bgVideo.current]) {
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => {});
        }
      }
      setCam("live");
    } catch (err) {
      const denied =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "SecurityError");
      setCamMessage(
        denied
          ? "Camera access was blocked. Allow camera access in your browser settings, or upload a clear photo of your face instead."
          : "We couldn't find a camera. Upload a clear photo of your face instead.",
      );
      setCam("unavailable");
    }
  }, []);

  useEffect(() => {
    // Start the camera when the step opens, release it when leaving.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    startCamera();
    return stopCamera;
  }, [startCamera, stopCamera]);

  const m = useSafeMutation((form: FormData, key) => kyc.liveness(form, key), {
    onSuccess: () => {
      stopCamera();
      onApproved();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) onNeedIdentity();
    },
  });

  const friendly = livenessMessage(m.error);

  const takeShot = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const size = Math.min(v.videoWidth, v.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(size, 960);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Square crop from the centre of the frame, where the oval guides the face.
    ctx.drawImage(
      v,
      (v.videoWidth - size) / 2,
      (v.videoHeight - size) / 2,
      size,
      size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await toJpegUnder(canvas, MAX_UPLOAD_BYTES);
    if (!blob) return;
    setStill(URL.createObjectURL(blob));
    setCam("captured");
    const form = new FormData();
    form.set("selfie", new File([blob], "selfie.jpg", { type: "image/jpeg" }));
    m.mutate(form);
  };

  const retake = () => {
    m.reset();
    if (still) URL.revokeObjectURL(still);
    setStill(null);
    setCam(stream.current ? "live" : "starting");
    if (!stream.current) startCamera();
  };

  const submitUpload = () => {
    if (!uploadFile) return;
    const form = new FormData();
    form.set("selfie", uploadFile);
    m.mutate(form);
  };

  const showCamera = cam !== "unavailable";

  return (
    <div className="flex flex-1 flex-col">
      <StepHeading
        title="Biometric Liveness Verification"
        subtitle="Ensure you are in good lighting. Look directly into the camera frame."
      />

      {showCamera ? (
        <>
          <div className="relative grid aspect-[703/327] min-h-[260px] w-full place-items-center overflow-hidden rounded-[24px] bg-gray-50">
            {/* Blurred backdrop of the same feed */}
            <video
              ref={bgVideo}
              muted
              playsInline
              aria-hidden
              className="absolute inset-0 size-full -scale-x-100 object-cover opacity-40 blur-md"
            />
            <div className="relative size-[200px] sm:size-[256px]">
              {/* While the selfie is being checked, the green ring becomes a spinner */}
              {m.isPending && (
                <span
                  aria-hidden
                  className="absolute -inset-[3px] z-10 animate-spin rounded-full [animation-duration:1s]"
                  style={{
                    background:
                      "conic-gradient(from 0deg, transparent, #1ba34a 70%, #1ba34a)",
                    mask: "radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 4px))",
                    WebkitMask:
                      "radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 4px))",
                  }}
                />
              )}
              <div
                className={`relative size-full overflow-hidden rounded-full ${m.isPending ? "" : "ring-[3px] ring-[#1ba34a]"}`}
              >
                <video
                  ref={video}
                  muted
                  playsInline
                  aria-label="Camera preview"
                  className={`size-full -scale-x-100 object-cover ${cam === "captured" ? "invisible" : ""}`}
                />
                {still && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={still}
                    alt="Captured selfie"
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
                {cam === "starting" && (
                  <span
                    className="absolute inset-0 grid place-items-center bg-gray-100 text-sm text-gray-700"
                    role="status"
                  >
                    Starting camera…
                  </span>
                )}
                {m.isPending && (
                  <span className="absolute inset-0 bg-white/25" aria-hidden />
                )}
              </div>
            </div>
          </div>
          <p
            className="mt-4 text-center text-sm font-medium text-ink"
            aria-live="polite"
          >
            {m.isPending
              ? "Checking your selfie…"
              : "Position your face inside the oval"}
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p
            className="rounded-[12px] bg-warning-bg px-3.5 py-3 text-sm text-warning"
            role="status"
          >
            {camMessage}
          </p>
          <FileDrop
            label="Selfie photo"
            file={uploadFile}
            onFile={setUploadFile}
            disabled={m.isPending}
          />
          <Button variant="link" className="self-start" onClick={startCamera}>
            <Camera className="size-4" aria-hidden /> Try the camera again
          </Button>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <RateLimitNotice secondsLeft={m.secondsLeft} />
        {friendly ? (
          <p
            role="alert"
            className="rounded-[12px] bg-danger-bg px-3.5 py-3 text-sm text-danger"
          >
            {friendly}
          </p>
        ) : (
          <FormError error={m.error} />
        )}
      </div>

      <div className="mt-8 lg:mt-auto">
        {showCamera ? (
          m.error && cam === "captured" ? (
            <Button
              size="lg"
              className="w-full"
              onClick={retake}
              disabled={m.locked}
            >
              <RefreshCw className="size-4" aria-hidden /> Retake
            </Button>
          ) : (
            <Button
              size="lg"
              className="w-full"
              onClick={takeShot}
              loading={m.isPending}
              disabled={cam !== "live" || m.locked}
            >
              Take shot
            </Button>
          )
        ) : (
          <Button
            size="lg"
            className="w-full"
            onClick={submitUpload}
            loading={m.isPending}
            disabled={!uploadFile || m.locked}
          >
            Submit selfie
          </Button>
        )}
      </div>
    </div>
  );
}

function livenessMessage(err: unknown): string | undefined {
  if (!(err instanceof ApiError) || err.status !== 422) return undefined;
  const code = err.code.toUpperCase();
  if (code.includes("NO_FACE"))
    return "We couldn't see a face. Centre your face in the oval, in good light, and try again.";
  if (code.includes("LIVE"))
    return "We couldn't confirm a live photo. Remove glasses or hats, face the camera directly and try again.";
  if (code.includes("MATCH"))
    return "This selfie doesn't match your ID record. Make sure you're the person on the ID and try again.";
  return err.message;
}

/** Encode as JPEG, lowering quality until it fits the API's 2 MB limit. */
async function toJpegUnder(
  canvas: HTMLCanvasElement,
  maxBytes: number,
): Promise<Blob | null> {
  for (const q of [0.9, 0.8, 0.7, 0.6, 0.5]) {
    const blob = await new Promise<Blob | null>((r) =>
      canvas.toBlob(r, "image/jpeg", q),
    );
    if (blob && blob.size <= maxBytes) return blob;
  }
  return null;
}
