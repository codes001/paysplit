"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BrandLoader } from "@/components/brand/brand-loader";
import { ErrorState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { CelebrationBadge } from "@/components/brand/celebration-badge";
import { kyc } from "@/lib/api/endpoints";
import type { KycCountry } from "@/lib/api/types";
import { qk, useKycStatus, useMe } from "@/lib/queries";
import { IdentityStep } from "./identity-step";
import { KycShell } from "./kyc-shell";
import { attemptsLeft, regionFor, resumeView, type KycView } from "./kyc-state";
import { LivenessStep } from "./liveness-step";
import { ProfileStep } from "./profile-step";

/**
 * KYC flow (Figma kyc-1 → kyc-2/kyc-4 → kyc-3 → "Identity Approved").
 * Resumes at the step the API reports; Previous lets the user go back a step.
 */
export function KycFlow() {
  const status = useKycStatus();
  const countries = useQuery({
    queryKey: qk.kycCountries,
    queryFn: kyc.countries,
    staleTime: Infinity,
  });
  const me = useMe();

  if (status.isPending || countries.isPending) {
    return (
      <BrandLoader
        label="Loading your verification"
        className="rounded-[30px] border border-gray-100 bg-white"
      />
    );
  }
  if (status.isError || countries.isError) {
    return (
      <div className="rounded-[30px] border border-gray-100 bg-white">
        <ErrorState
          error={status.error ?? countries.error}
          onRetry={() => {
            status.refetch();
            countries.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <KycSteps
      initialView={resumeView(status.data)}
      countries={countries.data}
      initialCountry={me.data?.user?.countryCode ?? null}
      initialPhone={me.data?.user?.phoneNumber ?? null}
      attempts={{ identity: attemptsLeft(status.data, "identity") }}
    />
  );
}

function KycSteps({
  initialView,
  countries,
  initialCountry,
  initialPhone,
  attempts,
}: {
  initialView: KycView;
  countries: KycCountry[];
  initialCountry: KycCountry["code"] | null;
  initialPhone: string | null;
  attempts: { identity?: number };
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [view, setView] = useState<KycView>(initialView);
  const [country, setCountry] = useState<KycCountry | undefined>(() =>
    countries.find((c) => c.code === initialCountry),
  );
  const [idSummary, setIdSummary] = useState("ID");
  const [leaving, setLeaving] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.kycStatus });
    qc.invalidateQueries({ queryKey: qk.me });
  };

  const previous =
    view === "identity"
      ? () => setView("profile")
      : view === "liveness"
        ? () => setView("identity")
        : undefined;

  return (
    <>
      <KycShell
        view={view === "approved" ? "liveness" : view}
        onPrevious={previous}
      >
        {view === "profile" && (
          <ProfileStep
            countries={countries}
            initialCountry={country?.code ?? initialCountry}
            initialPhone={initialPhone}
            onDone={(c) => {
              setCountry(c);
              refresh();
              setView("identity");
            }}
          />
        )}
        {view === "identity" && (
          <IdentityStep
            region={country ? regionFor(country) : null}
            attemptsLeft={attempts.identity}
            onDone={(summary) => {
              setIdSummary(summary);
              refresh();
              setView("liveness");
            }}
          />
        )}
        {(view === "liveness" || view === "approved") && (
          <LivenessStep
            onApproved={() => {
              refresh();
              qc.invalidateQueries({ queryKey: qk.setupProgress });
              setView("approved");
            }}
            onNeedIdentity={() => setView("identity")}
          />
        )}
      </KycShell>

      {leaving && (
        <BrandLoader variant="overlay" label="Opening your setup checklist" />
      )}
      {/* Figma "modal-on_kyc-3": Identity Approved */}
      <Modal
        open={view === "approved" && !leaving}
        onOpenChange={() => {}}
        icon={<CelebrationBadge />}
        title={
          <span className="text-[28px] font-normal leading-9 text-[#1f1f1f]">
            Identity Approved
          </span>
        }
        description={
          <span className="text-base text-gray-600">
            Your {idSummary} and liveness check have been authenticated by the
            provider.
          </span>
        }
        className="max-w-[415px]"
        dismissible={false}
        footer={
          <Button
            size="lg"
            className="w-full"
            data-autofocus
            onClick={() => {
              setLeaving(true);
              router.push("/dashboard?setup=1");
            }}
          >
            Continue to Setup Checklist
          </Button>
        }
      >
        <span className="sr-only">Identity verification is complete.</span>
      </Modal>
    </>
  );
}
