import { DialogPanel } from "@/shared/components/ui/DialogPanel";
import React, { useEffect, useState, useId } from "react";
import { submitBid } from "@/shared/api/bidding";
import { toast } from "sonner";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";

interface BidApplicationModalProps {
  eventId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  services: any[]; // The Provider's own services
}

export const BidApplicationModal: React.FC<BidApplicationModalProps> = ({
  eventId,
  isOpen,
  onClose,
  onSuccess,
  services,
}) => {
  const fieldId = useId();
  const [selectedServiceId, setSelectedServiceId] = useState(
    services[0]?.id || "",
  );
  const [proposedPrice, setProposedPrice] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!selectedServiceId || !proposedPrice) {
      toast.error("Please select a service and enter a price");
      return;
    }

    try {
      setIsSubmitting(true);
      await submitBid({
        eventId,
        proposedServiceId: selectedServiceId,
        proposedPrice: Number(proposedPrice),
        message,
      });
      toast.success("Your application has been submitted!");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit bid");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      ></div>
      <DialogPanel
        label="Apply for event slot"
        onEscape={isSubmitting ? undefined : onClose}
        className="glass-card relative rounded-2xl border border-white/10 p-6 w-full max-w-md z-10 animate-in fade-in zoom-in-95"
      >
        <h2 className="text-xl font-bold mb-4">Apply for Event Slot</h2>
        <div className="space-y-4">
          <div className="space-y-2">
            <label
              id={`${fieldId}-which-of-your-label`}
              htmlFor={`${fieldId}-which-of-your`}
              className="text-sm text-white/70"
            >
              Which of your services are you offering?
            </label>
            <StyledSelect
              id={`${fieldId}-which-of-your`}
              labelledBy={`${fieldId}-which-of-your-label`}
              value={selectedServiceId}
              onChange={setSelectedServiceId}
              placeholder="Select a service"
              options={services.map((s) => ({ value: s.id, label: s.title }))}
            />
          </div>
          <div className="space-y-2">
            <label
              htmlFor={`${fieldId}-proposed-price`}
              className="text-sm text-white/70"
            >
              Proposed Price (PHP)
            </label>
            <input
              id={`${fieldId}-proposed-price`}
              type="number"
              placeholder="e.g. 5000"
              className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white focus:border-accent focus:outline-none transition-colors"
              value={proposedPrice}
              onChange={(e) => setProposedPrice(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label
              htmlFor={`${fieldId}-message`}
              className="text-sm text-white/70"
            >
              Message (Optional)
            </label>
            <textarea
              id={`${fieldId}-message`}
              placeholder="Why are you a good fit?"
              className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white min-h-[100px] focus:border-accent focus:outline-none transition-colors"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-full border border-white/10 hover:bg-white/5 transition-colors text-white/70"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-full bg-accent text-black font-semibold hover:bg-accent/90 transition-colors"
          >
            Submit Application
          </button>
        </div>
      </DialogPanel>
    </div>
  );
};
