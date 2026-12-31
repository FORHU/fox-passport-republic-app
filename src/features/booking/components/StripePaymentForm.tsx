"use client";

import React, {
  useState,
  useCallback,
  useEffect,
  forwardRef,
  useImperativeHandle,
  useRef,
} from "react";
import {
  useStripe,
  useElements,
  PaymentElement,
} from "@stripe/react-stripe-js";
import PaymentConfirmationModal from "./PaymentConfirmationModal";
import { PaymentProcessingNotice } from "./PaymentNotComplete";
import { formatCurrency } from "@/shared/lib/currency";

/** How long the card form may take before the customer is told it's stuck. */
const LOAD_WAIT_MS = 15_000;

interface StripePaymentFormProps {
  totalAmount: number;
  /** The currency `totalAmount` is charged in; PHP when not given. */
  currency?: string;
  /** Only for a payment that succeeded; one still processing isn't paid. */
  onSuccess?: (paymentIntentId: string) => void;
  onLoadError?: (message: string) => void;
  returnUrl?: string;
  hideButton?: boolean;
  /** Shown between the card form and the pay button. */
  beforePay?: React.ReactNode;
  /** Holds the pay button, for example until the terms are agreed to. */
  payDisabled?: boolean;
}

const StripePaymentForm = forwardRef<
  { submit: () => Promise<void> },
  StripePaymentFormProps
>(function StripePaymentForm(
  {
    totalAmount,
    currency,
    onSuccess,
    onLoadError,
    returnUrl,
    hideButton,
    beforePay,
    payDisabled = false,
  },
  ref,
) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [stillProcessing, setStillProcessing] = useState(false);
  const confirmationApproved = useRef(false);
  const [formReady, setFormReady] = useState(false);
  const [loadIsSlow, setLoadIsSlow] = useState(false);

  // Stripe's script can be blocked or never answer, and then nothing reports an
  // error: the customer would see an empty form and a button that does nothing.
  useEffect(() => {
    if (formReady) return;
    const timer = setTimeout(() => setLoadIsSlow(true), LOAD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [formReady]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!stripe || !elements || payDisabled) return;

      if (!confirmationApproved.current) {
        setShowConfirmation(true);
        return;
      }
      confirmationApproved.current = false;

      setIsProcessing(true);
      setErrorMessage(null);

      const { error: submitError } = await elements.submit();
      if (submitError) {
        setErrorMessage(
          submitError.message || "Payment failed. Please try again.",
        );
        setIsProcessing(false);
        setShowConfirmation(false);
        return;
      }

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
        confirmParams: {
          return_url: returnUrl ?? `${window.location.origin}/checkout/success`,
        },
      });

      if (error) {
        setErrorMessage(error.message || "Payment failed. Please try again.");
        setIsProcessing(false);
        setShowConfirmation(false);
        return;
      }

      if (paymentIntent?.status === "succeeded") {
        onSuccess?.(paymentIntent.id);
      } else if (paymentIntent?.status === "processing") {
        // The webhook confirms the booking if it goes through (app#644).
        setStillProcessing(true);
      } else {
        setErrorMessage("Payment not completed. Please try again.");
      }
      setIsProcessing(false);
      setShowConfirmation(false);
    },
    [stripe, elements, returnUrl, onSuccess, payDisabled],
  );

  useImperativeHandle(ref, () => ({ submit: handleSubmit }), [handleSubmit]);

  // Nothing left to press: paying again would charge twice.
  if (stillProcessing) return <PaymentProcessingNotice />;

  return (
    <div className="space-y-6">
      <div className="stripe-elements-container">
        <PaymentElement
          options={{ layout: "tabs" }}
          onReady={() => setFormReady(true)}
          onLoadError={(event) => {
            const message =
              event.error?.message ||
              "Could not load the payment form. Please refresh and try again.";
            setErrorMessage(message);
            onLoadError?.(message);
          }}
        />
      </div>

      {loadIsSlow && !formReady && !errorMessage && (
        <p
          role="alert"
          className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm"
        >
          The payment form isn&apos;t loading, so nothing has been paid on this
          page. Check your connection and refresh.
        </p>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4">
          <span className="material-symbols-outlined text-red-400 text-[18px] mt-0.5 shrink-0">
            error
          </span>
          <p className="text-red-400 text-sm">{errorMessage}</p>
        </div>
      )}

      {beforePay}

      {!hideButton && (
        <>
          <button
            type="button"
            disabled={!stripe || !elements || isProcessing || payDisabled}
            onClick={handleSubmit}
            className="w-full rounded-2xl bg-accent py-4 px-6 text-black font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:shadow-none"
          >
            {isProcessing ? (
              <>
                <span className="h-5 w-5 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                Processing…
              </>
            ) : (
              <>
                Confirm & Pay {formatCurrency(totalAmount, currency)}
                <span className="material-symbols-outlined">arrow_forward</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-white/40">
            <span className="material-symbols-outlined text-[14px] text-green-500">
              lock
            </span>
            Encrypted & Secure · Powered by Stripe
          </div>
        </>
      )}

      {showConfirmation && (
        <PaymentConfirmationModal
          amount={totalAmount}
          currency={currency}
          isSubmitting={isProcessing}
          onCancel={() => setShowConfirmation(false)}
          onConfirm={() => {
            confirmationApproved.current = true;
            void handleSubmit();
          }}
        />
      )}
    </div>
  );
});

export default StripePaymentForm;
