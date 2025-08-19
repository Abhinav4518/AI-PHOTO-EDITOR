"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Crop,
  CheckCheck,
  X,
  Square,
  RectangleHorizontal,
  RectangleVertical,
  Smartphone,
  Maximize,
  FlipHorizontal2,
  FlipVertical2,
} from "lucide-react";
import { useCanvas } from "@/context/context";
import { FabricImage, Rect } from "fabric";

// Configuration for aspect ratios
const ASPECT_RATIOS = [
  { label: "Freeform", value: null, icon: Maximize },
  { label: "Square", value: 1, icon: Square, ratio: "1:1" },
  {
    label: "Widescreen",
    value: 16 / 9,
    icon: RectangleHorizontal,
    ratio: "16:9",
  },
  { label: "Portrait", value: 4 / 5, icon: RectangleVertical, ratio: "4:5" },
  { label: "Story", value: 9 / 16, icon: Smartphone, ratio: "9:16" },
];

export function CropContent() {
  const { canvasEditor, activeTool } = useCanvas();

  const [selectedImage, setSelectedImage] = useState(null);
  const [isCropMode, setIsCropMode] = useState(false);
  const [selectedRatio, setSelectedRatio] = useState(null);
  const [cropRect, setCropRect] = useState(null);
  const [originalProps, setOriginalProps] = useState(null);

  // Finds the active image on the canvas
  const getActiveImage = () => {
    if (!canvasEditor) return null;
    const activeObject = canvasEditor.getActiveObject();
    if (activeObject && activeObject.type === "image") {
      return activeObject;
    }
    const objects = canvasEditor.getObjects();
    return objects.find((obj) => obj.type === "image") || null;
  };

  // Removes crop rectangles from the canvas
  const removeAllCropRectangles = () => {
    if (!canvasEditor) return;
    const objects = canvasEditor.getObjects();
    const rectsToRemove = objects.filter((obj) => obj.type === "rect");
    rectsToRemove.forEach((rect) => canvasEditor.remove(rect));
    canvasEditor.requestRenderAll();
  };

  // Effect to manage entering/exiting crop mode based on the active tool
  useEffect(() => {
    if (activeTool === "crop" && canvasEditor && !isCropMode) {
        const image = getActiveImage();
        if (image) {
            // Automatically enter crop mode if an image is selected
            // You can also keep the "Start Cropping" button if you prefer manual initiation
        }
    } else if (activeTool !== "crop" && isCropMode) {
      exitCropMode(true); // Force revert on tool change
    }
  }, [activeTool, canvasEditor]);

  // Cleanup effect for when the component unmounts
  useEffect(() => {
    return () => {
      if (isCropMode) {
        exitCropMode(true); // Force revert on unmount
      }
    };
  }, [isCropMode]);

  // Initializes crop mode
  const initializeCropMode = (image) => {
    if (!image || isCropMode) return;

    removeAllCropRectangles();

    // Store a complete snapshot of the image's state
    setOriginalProps({
      left: image.left,
      top: image.top,
      scaleX: image.scaleX,
      scaleY: image.scaleY,
      angle: image.angle || 0,
      selectable: image.selectable,
      evented: image.evented,
      flipX: image.flipX || false,
      flipY: image.flipY || false,
      cropX: image.cropX || 0,
      cropY: image.cropY || 0,
      width: image.width,
      height: image.height,
    });

    setSelectedImage(image);
    setIsCropMode(true);

    image.set({ selectable: false, evented: false });
    createCropRectangle(image);
    canvasEditor.requestRenderAll();
  };

  // Creates the draggable crop rectangle
  const createCropRectangle = (image) => {
    const bounds = image.getBoundingRect();
    const cropRectangle = new Rect({
      left: bounds.left + bounds.width * 0.1,
      top: bounds.top + bounds.height * 0.1,
      width: bounds.width * 0.8,
      height: bounds.height * 0.8,
      fill: "transparent",
      stroke: "#00bcd4",
      strokeWidth: 2,
      strokeDashArray: [5, 5],
      selectable: true,
      evented: true,
      cornerColor: "#00bcd4",
      cornerSize: 12,
      transparentCorners: false,
      cornerStyle: "circle",
      borderColor: "#00bcd4",
    });

    cropRectangle.on("scaling", (e) => {
      if (selectedRatio) {
        const rect = e.target;
        const newHeight = (rect.width * rect.scaleX) / selectedRatio / rect.scaleY;
        rect.set("height", newHeight);
      }
    });

    canvasEditor.add(cropRectangle);
    canvasEditor.setActiveObject(cropRectangle);
    setCropRect(cropRectangle);
  };

  // Exits crop mode and optionally reverts changes
  const exitCropMode = (revert = false) => {
    if (!isCropMode) return;

    removeAllCropRectangles();
    setCropRect(null);

    if (revert && selectedImage && originalProps) {
      selectedImage.set(originalProps); // Restore all original properties
      canvasEditor.setActiveObject(selectedImage);
    } else if (selectedImage) {
      selectedImage.set({ selectable: true, evented: true });
    }

    setIsCropMode(false);
    setSelectedImage(null);
    setOriginalProps(null);
    setSelectedRatio(null);
    canvasEditor.requestRenderAll();
  };

  // Applies aspect ratio to the crop rectangle
  const applyAspectRatio = (ratio) => {
    setSelectedRatio(ratio);
    if (!cropRect || !ratio) return;
    const newHeight = (cropRect.width * cropRect.scaleX) / ratio / cropRect.scaleY;
    cropRect.set({ height: newHeight });
    canvasEditor.requestRenderAll();
  };

  // Applies the crop by modifying the existing image
  const applyCrop = async () => {
    if (!selectedImage || !cropRect) return;

    try {
      const cropBounds = cropRect.getBoundingRect();
      const imageBounds = selectedImage.getBoundingRect();
      const imageScaleX = selectedImage.scaleX || 1;
      const imageScaleY = selectedImage.scaleY || 1;

      // Calculate new cropX and cropY relative to the image's current state
      const newCropX = (cropBounds.left - imageBounds.left) / imageScaleX + (selectedImage.cropX || 0);
      const newCropY = (cropBounds.top - imageBounds.top) / imageScaleY + (selectedImage.cropY || 0);
      
      // New width and height are the dimensions of the crop rectangle
      const newWidth = cropBounds.width / imageScaleX;
      const newHeight = cropBounds.height / imageScaleY;

      // Modify the existing image object with new crop values
      selectedImage.set({
        cropX: newCropX,
        cropY: newCropY,
        width: newWidth,
        height: newHeight,
        left: cropBounds.left + cropBounds.width / 2,
        top: cropBounds.top + cropBounds.height / 2,
        originX: "center",
        originY: "center",
      });

      // Finalize and exit crop mode without reverting
      exitCropMode(false);
      
      await new Promise((resolve) => {
        canvasEditor.requestRenderAll();
        setTimeout(resolve, 50);
      });

    } catch (error) {
      console.error("Error applying crop:", error);
      exitCropMode(true); // Revert on failure
    }
  };

  // Handles image flipping
  const handleFlip = (axis) => {
    const image = getActiveImage();
    if (image) {
      image.set(axis, !image.get(axis));
      canvasEditor.requestRenderAll();
    }
  };

  const activeImage = getActiveImage();
  if (!activeImage && !isCropMode) {
    return (
      <div className="p-4">
        <p className="text-white/70 text-sm">Select an image to transform or crop</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isCropMode && (
        <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-lg p-3">
          <p className="text-cyan-400 text-sm font-medium">✂️ Crop Mode Active</p>
          <p className="text-cyan-300/80 text-xs mt-1">Adjust the rectangle to set the crop area</p>
        </div>
      )}

      {!isCropMode && activeImage && (
        <>
          <Button onClick={() => initializeCropMode(activeImage)} className="w-full" variant="primary">
            <Crop className="h-4 w-4 mr-2" />
            Start Cropping
          </Button>
          <div className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-sm font-medium text-white mb-2">Transform</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => handleFlip("flipX")} variant="outline" className="w-full">
                <FlipHorizontal2 className="h-4 w-4 mr-2" />
                Flip Horizontal
              </Button>
              <Button onClick={() => handleFlip("flipY")} variant="outline" className="w-full">
                <FlipVertical2 className="h-4 w-4 mr-2" />
                Flip Vertical
              </Button>
            </div>
          </div>
        </>
      )}

      {isCropMode && (
        <>
          <div>
            <h3 className="text-sm font-medium text-white mb-3">Aspect Ratios</h3>
            <div className="grid grid-cols-3 gap-2">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio.label}
                  onClick={() => applyAspectRatio(ratio.value)}
                  className={`text-center p-3 border rounded-lg transition-colors ${
                    selectedRatio === ratio.value
                      ? "border-cyan-400 bg-cyan-400/10"
                      : "border-white/20 hover:bg-white/5"
                  }`}
                >
                  <ratio.icon className="h-6 w-6 mx-auto mb-2 text-white" />
                  <div className="text-xs text-white">{ratio.label}</div>
                  {ratio.ratio && <div className="text-xs text-white/70">{ratio.ratio}</div>}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3 pt-4 border-t border-white/10">
            <Button onClick={applyCrop} className="w-full" variant="primary">
              <CheckCheck className="h-4 w-4 mr-2" />
              Apply Crop
            </Button>
            <Button onClick={() => exitCropMode(true)} variant="outline" className="w-full">
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
