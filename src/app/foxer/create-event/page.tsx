"use client";

import { useRouter } from "next/navigation";
import RequireAuth from "@/shared/auth/RequireAuth";
import { useEventBuilder } from "@/features/event/hooks/useEventBuilder";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { useState } from "react";
import { useMemo } from "react";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useMyPlaces } from "@/shared/hooks/usePlaces";
import { EventInclusions } from "@/features/event/components/EventInclusions";
import { builderPackageContents } from "@/features/event/utils/builderPackageContents";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { PlaceChooser } from "@/shared/components/places/PlaceChooser";
import {
  ResourcePalette,
  EventHeader,
  EventDetailsForm,
  EventGallery,
  CorePackageDropZone,
  EventBlueprint,
} from "@/features/event/components/event-builder";

export default function EventCreationBuilder() {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);

  const {
    // State
    eventTitle,
    description,
    category,
    categoryOther,
    date,
    location,
    targetCity,
    targetState,
    targetCountry,
    maxAttendees,
    gallery,
    cancellationPolicyId,
    baseItems,
    targetMargin,
    activeCategory,
    searchQuery,
    showGuide,
    isSubmitting,
    saveStatus,
    isDragOver,
    filteredResources,
    financials,
    blueprintHealth,

    // Actions
    setEventTitle,
    setDescription,
    setCategory,
    setCategoryOther,
    setDate,
    setLocation,
    setTargetCity,
    setTargetState,
    setTargetCountry,
    setLat,
    setLng,
    setMaxAttendees,
    setCancellationPolicyId,
    setActiveCategory,
    setSearchQuery,
    setShowGuide,
    setTargetMargin,
    removeBaseItem,
    updateBaseItem,
    removeGalleryItem,

    // Handlers
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    addResourceToCore,
    addImageToGallery,
    handleBack,
    handleSaveDraft,
    handlePublish,
    placeId,
    selectPlace,
  } = useEventBuilder();

  // What the package contains, exactly as the Citizen will see it (app#469).
  const ownerName = useAuthStore((s) => s.user?.name ?? null);
  const { data: myPlaces } = useMyPlaces(Boolean(placeId));
  const packagePreview = useMemo(() => {
    const place = placeId
      ? (myPlaces ?? []).find((p) => p.id === placeId)
      : undefined;
    return builderPackageContents({
      ownerName,
      baseItems,
      place: place
        ? { id: place.id, name: place.name, city: place.city ?? null }
        : null,
    });
  }, [ownerName, baseItems, placeId, myPlaces]);

  const handlePreview = async () => {
    // Save with inclusions sync so the preview reflects the full Core Package
    await handleSaveDraft({ syncInclusions: true });
    const id = useEventBuilderStore.getState().draftId;
    if (id) {
      router.push(`/event/${id}?preview=1`);
    }
  };

  return (
    <RequireAuth>
      <div className="fixed inset-0 z-60 bg-canvas text-white flex flex-col font-body">
        <EventHeader
          eventTitle={eventTitle}
          isSubmitting={isSubmitting}
          saveStatus={saveStatus}
          onBack={handleBack}
          onSaveDraft={handleSaveDraft}
          onPublish={handlePublish}
          onTogglePalette={() => setPaletteOpen(true)}
          onToggleBlueprint={() => setBlueprintOpen(true)}
        />

        <div className="flex-1 flex overflow-hidden relative">
          {/* Desktop docked palette */}
          <ResourcePalette
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            filteredResources={filteredResources}
            onCategoryChange={setActiveCategory}
            onSearchChange={setSearchQuery}
            onDragStart={handleDragStart}
            onSelectItem={addResourceToCore}
          />

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 bg-canvas flex gap-8">
            <div className="flex-1 min-w-0 space-y-6 sm:space-y-8 pb-12 sm:pb-0">
              <EventDetailsForm
                eventTitle={eventTitle}
                description={description}
                category={category}
                categoryOther={categoryOther}
                date={date}
                location={location}
                targetCity={targetCity}
                targetState={targetState}
                targetCountry={targetCountry}
                maxAttendees={maxAttendees}
                showGuide={showGuide}
                cancellationPolicyId={cancellationPolicyId}
                onTitleChange={setEventTitle}
                onDescriptionChange={setDescription}
                onCategoryChange={setCategory}
                onCategoryOtherChange={setCategoryOther}
                onDateChange={setDate}
                onLocationChange={setLocation}
                onTargetCityChange={setTargetCity}
                onTargetStateChange={setTargetState}
                onTargetCountryChange={setTargetCountry}
                onLatLngChange={(lat, lng) => {
                  setLat(lat);
                  setLng(lng);
                }}
                onMaxAttendeesChange={setMaxAttendees}
                onCancellationPolicyChange={setCancellationPolicyId}
                onCloseGuide={() => setShowGuide(false)}
              />

              <EventGallery
                gallery={gallery}
                onAddImage={addImageToGallery}
                onRemoveImage={removeGalleryItem}
              />

              <CorePackageDropZone
                baseItems={baseItems}
                isDragOver={isDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onRemoveItem={removeBaseItem}
                onUpdateItem={updateBaseItem}
              />

              {/* Or at one of the host's own Places, instead of a venue
                  (api#520, app#444). Choosing one takes the venue out. */}
              <section
                aria-labelledby="package-place-heading"
                className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="package-place-heading"
                    className="font-display text-lg font-bold text-white"
                  >
                    Or at one of your places
                  </h2>
                  {placeId && (
                    <button
                      type="button"
                      onClick={() => selectPlace(null)}
                      className="text-sm text-text-muted underline hover:text-white"
                    >
                      Use a venue instead
                    </button>
                  )}
                </div>
                <p className="text-sm text-text-muted">
                  Hold this event at your own place, like your home or a garden,
                  instead of a venue. Guests see its name and city; the address
                  stays private.
                </p>
                <PlaceChooser
                  value={placeId}
                  onChange={(id) => selectPlace(id)}
                  label="Your place for this event"
                />
              </section>

              <section
                aria-label="What's in this package"
                className="rounded-2xl border border-white/10 bg-surface/30 p-5"
              >
                <EventInclusions inclusions={packagePreview} isPreview />
              </section>
            </div>
          </main>

          {/* Desktop docked blueprint */}
          <EventBlueprint
            targetMargin={targetMargin}
            baseCost={financials.baseCost}
            listingCost={financials.listingCost}
            suggestedPrice={financials.suggestedPrice}
            venueCost={financials.venueCost}
            talentCost={financials.talentCost}
            serviceCost={financials.serviceCost}
            baseItems={baseItems}
            blueprintHealth={blueprintHealth}
            onMarginChange={setTargetMargin}
            onPreview={handlePreview}
          />

          {/* Mobile Palette Drawer */}
          <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
            <SheetContent
              side="left"
              className="bg-surface border-white/10 w-[88vw] sm:max-w-md p-0 flex flex-col h-full"
            >
              <SheetTitle className="sr-only">Resource Palette</SheetTitle>
              <div className="flex-1 overflow-y-auto flex flex-col pt-8">
                <ResourcePalette
                  activeCategory={activeCategory}
                  searchQuery={searchQuery}
                  filteredResources={filteredResources}
                  onCategoryChange={setActiveCategory}
                  onSearchChange={setSearchQuery}
                  onDragStart={handleDragStart}
                  onSelectItem={(item) => {
                    const ok = addResourceToCore(item);
                    if (ok) setPaletteOpen(false);
                  }}
                  inDrawer
                />
              </div>
            </SheetContent>
          </Sheet>

          {/* Mobile Blueprint Drawer */}
          <Sheet open={blueprintOpen} onOpenChange={setBlueprintOpen}>
            <SheetContent
              side="right"
              className="bg-surface border-white/10 w-[88vw] sm:max-w-md p-0 flex flex-col h-full"
            >
              <SheetTitle className="sr-only">Financial Blueprint</SheetTitle>
              <div className="flex-1 overflow-y-auto flex flex-col pt-8">
                <EventBlueprint
                  targetMargin={targetMargin}
                  baseCost={financials.baseCost}
                  listingCost={financials.listingCost}
                  suggestedPrice={financials.suggestedPrice}
                  venueCost={financials.venueCost}
                  talentCost={financials.talentCost}
                  serviceCost={financials.serviceCost}
                  baseItems={baseItems}
                  blueprintHealth={blueprintHealth}
                  onMarginChange={setTargetMargin}
                  onPreview={handlePreview}
                  inDrawer
                />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </RequireAuth>
  );
}
