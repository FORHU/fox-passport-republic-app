"use client";

import React, { Suspense, useState } from "react";
import RequireAuth from "@/shared/auth/RequireAuth";
import { Loader2, AlertTriangle } from "lucide-react";
import {
  VenueHeader,
  VenueResourcePalette,
  VenueDetailsForm,
  FeatureDropZone,
  RevenueProjector,
  VenuePoliciesSection,
  VenuePreviewModal,
} from "@/features/venue/components/venue-builder";
import { useHostVenueEdit } from "@/features/venue/hooks/useHostVenueEdit";
import { VenueAffiliatesSection } from "@/features/venue-affiliation/components/VenueAffiliatesSection";
import { VenueAvailabilitySection } from "@/features/venue/components/VenueAvailabilitySection";
import { TeamPanel } from "@/features/appointment/components/TeamPanel";

interface Props {
  id: string;
}

function VenueEditContent({ id }: Props) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const {
    isPrefilling,
    prefillError,
    existingStatus,
    venueName,
    description,
    venueType,
    venueTypeOther,
    capacity,
    location,
    city,
    state,
    district,
    country,
    lat,
    lng,
    boundary,
    coverageArea,
    gallery,
    cancellationPolicyId,
    cancellationType,
    flexibleRefundPercent,
    flexibleRefundHours,
    includedItems,
    addonItems,
    policyItems,
    baseRate,
    occupancyRate,
    extraGuestRate,
    activeCategory,
    searchQuery,
    showGuide,
    isSubmitting,
    isDragOver,
    newItem,
    filteredResources,
    revenue,
    currentCategoryLabel,
    setVenueName,
    setDescription,
    setVenueType,
    setVenueTypeOther,
    setCapacity,
    setLocation,
    setCity,
    setState,
    setDistrict,
    setCountry,
    setLat,
    setLng,
    setBoundary,
    setCoverageArea,
    setCancellationPolicyId,
    setCancellationType,
    setFlexibleRefundPercent,
    setFlexibleRefundHours,
    removeIncludedItem,
    updateIncludedItem,
    removeAddonItem,
    updateAddonItem,
    addPolicyItem,
    updatePolicyItem,
    removePolicyItem,
    updateCustomResource,
    setBaseRate,
    setOccupancyRate,
    setExtraGuestRate,
    setActiveCategory,
    setSearchQuery,
    setShowGuide,
    setNewItem,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleAddCustomItem,
    handleRemoveCustomResource,
    addImageToGallery,
    removeImageFromGallery,
    handleBack,
    handleSaveDraft,
    handlePublish,
  } = useHostVenueEdit(id);

  return (
    <RequireAuth>
      {!id ? (
        <div className="fixed inset-0 z-[80] bg-canvas text-white flex items-center justify-center">
          <div className="glass-panel rounded-[2rem] p-12 border border-red-500/20">
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertTriangle className="h-8 w-8 text-red-400" />
              <div className="text-sm font-bold">Invalid venue id</div>
            </div>
          </div>
        </div>
      ) : prefillError ? (
        <div className="fixed inset-0 z-[80] bg-canvas/90 text-white flex items-center justify-center">
          <div className="glass-panel rounded-[2rem] p-12 border border-red-500/20 text-center max-w-lg w-full">
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertTriangle className="h-8 w-8 text-red-400" />
              <div className="text-sm font-bold">Unable to load this venue</div>
              <div className="text-xs text-white/50">{prefillError}</div>
              <button
                onClick={handleBack}
                className="mt-4 px-4 py-2 rounded-full border border-white/10 text-xs font-bold hover:bg-white hover:text-black"
              >
                Back to Venues
              </button>
            </div>
          </div>
        </div>
      ) : isPrefilling ? (
        <div className="fixed inset-0 z-[80] bg-canvas/90 text-white flex items-center justify-center">
          <div className="glass-panel rounded-[2rem] p-12 border border-white/5">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 text-accent animate-spin" />
              <div className="text-sm text-white/50">Loading venue...</div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <VenuePreviewModal
            isOpen={isPreviewOpen}
            onClose={() => setIsPreviewOpen(false)}
            venueName={venueName}
            description={description}
            venueType={venueType}
            capacity={capacity}
            location={location}
            city={city}
            state={state}
            country={country}
            gallery={gallery}
            includedItems={includedItems}
            addonItems={addonItems}
            policyItems={policyItems}
            baseRate={baseRate}
          />
          <div className="fixed inset-0 z-60 bg-canvas text-white flex flex-col font-body">
          <VenueHeader
            venueName={venueName}
            status={existingStatus}
            isSubmitting={isSubmitting}
            onBack={handleBack}
            onSaveDraft={handleSaveDraft}
            onPublish={handlePublish}
          />
          <div className="flex-1 flex overflow-hidden">
            <VenueResourcePalette
              activeCategory={activeCategory}
              searchQuery={searchQuery}
              filteredResources={filteredResources}
              newItem={newItem}
              currentCategoryLabel={currentCategoryLabel}
              onCategoryChange={setActiveCategory}
              onSearchChange={setSearchQuery}
              onNewItemChange={setNewItem}
              onAddCustomItem={handleAddCustomItem}
              onRemoveResource={handleRemoveCustomResource}
              onUpdateResource={updateCustomResource}
              onDragStart={handleDragStart}
              onAddPolicy={(item) => addPolicyItem(item)}
            />
            <main className="flex-1 overflow-y-auto p-8 bg-canvas flex gap-8">
              <div className="flex-1 min-w-0 space-y-8">
                <VenueDetailsForm
                  venueName={venueName}
                  description={description}
                  venueType={venueType}
                  venueTypeOther={venueTypeOther}
                  capacity={capacity}
                  location={location}
                  city={city}
                  state={state}
                  district={district}
                  country={country}
                  lat={lat}
                  lng={lng}
                  boundary={boundary}
                  coverageArea={coverageArea}
                  onCoverageAreaChange={setCoverageArea}
                  excludeVenueId={id}
                  gallery={gallery}
                  showGuide={showGuide}
                  cancellationPolicyId={cancellationPolicyId}
                  cancellationType={cancellationType}
                  onCancellationTypeChange={setCancellationType}
                  flexibleRefundPercent={flexibleRefundPercent}
                  onRefundPercentChange={setFlexibleRefundPercent}
                  flexibleRefundHours={flexibleRefundHours}
                  onRefundHoursChange={setFlexibleRefundHours}
                  onNameChange={setVenueName}
                  onDescriptionChange={setDescription}
                  onTypeChange={setVenueType}
                  onTypeOtherChange={setVenueTypeOther}
                  onCapacityChange={setCapacity}
                  onLocationChange={setLocation}
                  onCityChange={setCity}
                  onStateChange={setState}
                  onDistrictChange={setDistrict}
                  onCountryChange={setCountry}
                  onLatLngChange={(lat, lng) => {
                    setLat(lat);
                    setLng(lng);
                  }}
                  onBoundaryChange={setBoundary}
                  onCancellationPolicyChange={setCancellationPolicyId}
                  onAddImage={addImageToGallery}
                  onRemoveImage={removeImageFromGallery}
                  onCloseGuide={() => setShowGuide(false)}
                />
                <FeatureDropZone
                  type="included"
                  items={includedItems}
                  isDragOver={isDragOver}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onRemoveItem={removeIncludedItem}
                  onUpdateItem={updateIncludedItem}
                />
                <FeatureDropZone
                  type="addon"
                  items={addonItems}
                  isDragOver={isDragOver}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onRemoveItem={removeAddonItem}
                  onUpdateItem={updateAddonItem}
                />
                <VenuePoliciesSection
                  policies={policyItems}
                  onAddPolicy={(name) =>
                    addPolicyItem({
                      id: `policy-${Date.now()}`,
                      name,
                      value: 0,
                      icon: "gavel",
                      desc: "Venue policy",
                      category: "rules",
                    })
                  }
                  onUpdatePolicy={updatePolicyItem}
                  onRemovePolicy={removePolicyItem}
                />
                <VenueAvailabilitySection venueId={id} />
                <VenueAffiliatesSection venueId={id} />
                <TeamPanel target={{ type: "venue", id }} />
              </div>
            </main>
            <RevenueProjector
              baseRate={baseRate}
              occupancyRate={occupancyRate}
              extraGuestRate={extraGuestRate}
              capacity={capacity}
              monthlyBase={revenue.monthlyBase}
              monthlyAddons={revenue.monthlyAddons}
              total={revenue.total}
              onBaseRateChange={setBaseRate}
              onOccupancyRateChange={setOccupancyRate}
              onExtraGuestRateChange={setExtraGuestRate}
              onPreview={() => setIsPreviewOpen(true)}
            />
          </div>
        </div>
        </>
      )}
    </RequireAuth>
  );
}

export default function VenueEditClient({ id }: Props) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-canvas" />}>
      <VenueEditContent id={id} />
    </Suspense>
  );
}
