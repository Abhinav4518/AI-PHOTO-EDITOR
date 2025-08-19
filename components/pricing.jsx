"use client";

import { useIntersectionObserver } from "@/hooks/use-landing-hooks";
import { useAuth, ClerkLoaded, SignedIn } from "@clerk/nextjs";
import {
  CheckoutProvider,
  useCheckout,
  PaymentElementProvider,
  PaymentElement,
  usePaymentElement,
} from "@clerk/nextjs/experimental";
import React, { useState } from "react";
import { Button } from "./ui/button";

// =================================================================
// Checkout Modal Component
// This new component encapsulates the entire checkout flow.
// =================================================================
const CheckoutModal = ({ planId, onOpenChange }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-3xl p-8 max-w-md w-full relative">
        {/* Close Button */}
        <button
          onClick={() => onOpenChange(false)}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        {/* Clerk Checkout Provider */}
        <CheckoutProvider for="user" planId={planId} planPeriod="month">
          <ClerkLoaded>
            <SignedIn>
              <CustomCheckoutFlow />
            </SignedIn>
          </ClerkLoaded>
        </CheckoutProvider>
      </div>
    </div>
  );
};

// =================================================================
// Custom Checkout Flow (from Clerk Docs)
// This contains the logic for initialization, payment, and confirmation.
// =================================================================
function CustomCheckoutFlow() {
  const { checkout } = useCheckout();
  const { status } = checkout;

  if (status === "needs_initialization") {
    return <CheckoutInitialization />;
  }

  return (
    <div className="space-y-6">
      <CheckoutSummary />
      <PaymentElementProvider checkout={checkout}>
        <PaymentSection />
      </PaymentElementProvider>
    </div>
  );
}

function CheckoutInitialization() {
  const { checkout } = useCheckout();
  const { start, status, fetchStatus } = checkout;

  if (status !== "needs_initialization") return null;

  return (
    <div className="text-center">
      <Button
        onClick={start}
        disabled={fetchStatus === "fetching"}
        variant="primary"
        size="lg"
      >
        {fetchStatus === "fetching" ? "Initializing..." : "Proceed to Payment"}
      </Button>
    </div>
  );
}

function PaymentSection() {
  const { checkout } = useCheckout();
  const { isConfirming, confirm, finalize, error } = checkout;
  const { isFormReady, submit } = usePaymentElement();
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormReady || isProcessing) return;

    setIsProcessing(true);
    try {
      const { data, error: submitError } = await submit();
      if (submitError) throw submitError;
      await confirm(data);
      finalize({ redirectUrl: window.location.href }); // Redirect back to the same page
    } catch (error) {
      console.error("Payment failed:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement fallback={<div className="text-center p-4">Loading payment form...</div>} />
      {error && <div className="text-red-500 text-sm">{error.message}</div>}
      <Button
        type="submit"
        disabled={!isFormReady || isProcessing || isConfirming}
        className="w-full"
        variant="primary"
        size="xl"
      >
        {isProcessing || isConfirming ? "Processing..." : "Complete Purchase"}
      </Button>
    </form>
  );
}

function CheckoutSummary() {
  const { checkout } = useCheckout();
  const { plan, totals } = checkout;

  if (!plan) return null;

  return (
    <div className="space-y-2 text-center">
      <h2 className="text-2xl font-bold text-white">Order Summary</h2>
      <div className="flex justify-between items-center bg-white/5 p-4 rounded-lg">
        <span className="text-gray-300">{plan.name} Plan</span>
        <span className="text-xl font-bold text-white">
          {totals.totalDueNow.currencySymbol}
          {totals.totalDueNow.amountFormatted}
        </span>
      </div>
    </div>
  );
}

// =================================================================
// Pricing Card Component (Updated)
// Now it only handles opening the modal.
// =================================================================
const PricingCard = ({
  id,
  plan,
  price,
  features,
  featured = false,
  planId,
  buttonText,
  onCheckout, // New prop to handle checkout click
}) => {
  const [ref, isVisible] = useIntersectionObserver();
  const [isHovered, setIsHovered] = useState(false);
  const { has } = useAuth();

  const isCurrentPlan = id ? has?.({ plan: id }) : false;

  const handleButtonClick = () => {
    if (isCurrentPlan || !planId) return;
    onCheckout(planId); // Call the handler passed from the parent
  };

  return (
    <div
      ref={ref}
      className={`relative backdrop-blur-lg border rounded-3xl p-8 transition-all duration-700 cursor-pointer ${
        featured
          ? "bg-gradient-to-b from-blue-500/20 to-purple-600/20 border-blue-400/50 scale-105"
          : "bg-white/5 border-white/10"
      } ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"} ${
        isHovered && !isCurrentPlan ? "transform scale-110 z-10" : ""
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {featured && (
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
          <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-2 rounded-full text-sm font-bold">
            Most Popular
          </div>
        </div>
      )}

      <div className="text-center">
        <h3 className="text-2xl font-bold text-white mb-2">{plan}</h3>
        <div className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent mb-6">
          ${price}
          {price > 0 && <span className="text-lg text-gray-400">/month</span>}
        </div>
        <ul className="space-y-3 mb-8">
          {features.map((feature, index) => (
            <li key={index} className="flex items-center text-gray-300">
              <span className="text-green-400 mr-3">✓</span>
              {feature}
            </li>
          ))}
        </ul>
        <Button
          variant={featured ? "primary" : "glass"}
          size="xl"
          className="w-full"
          onClick={handleButtonClick}
          disabled={isCurrentPlan || !planId}
        >
          {isCurrentPlan ? "Current Plan" : buttonText}
        </Button>
      </div>
    </div>
  );
};

// =================================================================
// Main Pricing Section Component (Updated)
// Now it manages the state for the checkout modal.
// =================================================================
const PricingSection = () => {
  const [selectedPlanId, setSelectedPlanId] = useState(null);

  const handleCheckout = (planId) => {
    setSelectedPlanId(planId);
  };

  const plans = [
    {
      id: "free_user",
      plan: "Free",
      price: 0,
      features: [
        "3 projects maximum",
        "20 exports per month",
        "Basic crop & resize",
        "Color adjustments",
        "Text Tool",
      ],
      buttonText: "Get Started Free",
    },
    {
      id: "pro",
      plan: "Pro",
      price: 12,
      features: [
        "Unlimited projects",
        "Unlimited exports",
        "All Editing Tools",
        "AI Background Remover",
        "AI Image Extender",
        "AI Retouch, Upscaler and more",
      ],
      featured: true,
      planId: "cplan_31BYL3BnhbOdjZbgK08DtBmzQGm", // Make sure this is your actual plan ID
      buttonText: "Upgrade to Pro",
    },
  ];

  return (
    <section className="py-20" id="pricing">
      <div className="max-w-4xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-5xl font-bold text-white mb-6">
            Simple{" "}
            <span className="bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
              Pricing
            </span>
          </h2>
          <p className="text-xl text-gray-300">
            Start free and upgrade when you need more power. No hidden fees,
            cancel anytime.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {plans.map((plan) => (
            <PricingCard key={plan.id} {...plan} onCheckout={handleCheckout} />
          ))}
        </div>
      </div>

      {/* Conditionally render the checkout modal */}
      {selectedPlanId && (
        <CheckoutModal
          planId={selectedPlanId}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setSelectedPlanId(null);
            }
          }}
        />
      )}
    </section>
  );
};

export default PricingSection;
