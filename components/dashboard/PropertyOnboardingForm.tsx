"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { ApiError, createProperty, updateConditionSurvey } from "../../lib/api/client";
import ConditionWizard from "../ConditionWizard";
import type { ConditionSurveyAnswers } from "../../lib/types";

type Props = {
  onCreated: () => void;
};

type Step = "address" | "condition";

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA",
  "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK",
  "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
]);

export default function PropertyOnboardingForm({ onCreated }: Props) {
  const { getToken } = useAuth();
  const [step, setStep] = useState<Step>("address");
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid =
    addressLine1.trim().length > 0 &&
    city.trim().length > 0 &&
    US_STATE_CODES.has(state.trim().toUpperCase()) &&
    /^\d{5}$/.test(zipCode.trim());

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const property = await createProperty(getToken, {
        address_line1: addressLine1.trim(),
        city: city.trim(),
        state: state.trim().toUpperCase(),
        zip_code: zipCode.trim(),
      });
      // The condition survey (kitchen/bathroom/age/occupancy/goal) feeds
      // core/condition_adjustment.py's real condition-adjusted valuation
      // on the backend -- without it, every property gets the
      // condition-blind AVM value instead. All fields are optional server
      // side, so skipping this step is a valid choice, not a dead end.
      setPropertyId(property.id);
      setStep("condition");
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Could not add this property. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConditionComplete = async (answers: ConditionSurveyAnswers) => {
    if (propertyId) {
      try {
        await updateConditionSurvey(getToken, propertyId, answers);
      } catch {
        // Non-fatal: the property already exists with sensible defaults --
        // the user can revisit this later rather than being blocked here.
      }
    }
    onCreated();
  };

  if (step === "condition") {
    return (
      <div className="w-full max-w-md mx-auto px-6 py-16 flex flex-col items-center gap-4">
        <ConditionWizard onComplete={handleConditionComplete} />
        <button
          onClick={() => onCreated()}
          className="text-[13px] underline"
          style={{ color: COLORS.inkMuted, fontFamily: FONT_FAMILY.body }}
        >
          Skip for now
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl mb-2" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
        Add your property
      </h1>
      <p className="text-sm mb-8" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        We'll pull real valuation and market data for this address once you save it.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Street address</span>
          <input
            value={addressLine1}
            onChange={(e) => setAddressLine1(e.target.value)}
            className="border rounded-sm px-3 py-2 text-sm"
            style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}
            placeholder="123 Main St"
            required
          />
        </label>

        <div className="flex gap-4">
          <label className="flex flex-col gap-1 flex-1">
            <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>City</span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="border rounded-sm px-3 py-2 text-sm"
              style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}
              placeholder="Oakland"
              required
            />
          </label>
          <label className="flex flex-col gap-1 w-20">
            <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>State</span>
            <input
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="border rounded-sm px-3 py-2 text-sm uppercase"
              style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}
              placeholder="CA"
              maxLength={2}
              required
            />
          </label>
          <label className="flex flex-col gap-1 w-28">
            <span className="text-xs uppercase tracking-wide" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>ZIP</span>
            <input
              value={zipCode}
              onChange={(e) => setZipCode(e.target.value)}
              className="border rounded-sm px-3 py-2 text-sm"
              style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body }}
              placeholder="94601"
              maxLength={5}
              required
            />
          </label>
        </div>

        {error && (
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={!isValid || isSubmitting}
          className="rounded-sm px-4 py-3 text-sm mt-2"
          style={{
            fontFamily: FONT_FAMILY.body,
            backgroundColor: isValid && !isSubmitting ? COLORS.ink : COLORS.hairline,
            color: isValid && !isSubmitting ? "#fff" : COLORS.inkMuted,
          }}
        >
          {isSubmitting ? "Adding..." : "Add property"}
        </button>
      </form>
    </div>
  );
}
