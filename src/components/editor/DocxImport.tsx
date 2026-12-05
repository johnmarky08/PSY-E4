"use client";

import React from "react";
import { FileUp } from "lucide-react";

export function DocxImport({
  isPreviewMode: _isPreviewMode = false,
}: {
  isPreviewMode?: boolean;
}) {
  void _isPreviewMode;
  return (
    <div className="rounded-2xl border border-dashed border-[#c7ddb5] bg-[#F8FAF6] p-5 text-center">
      <FileUp
        className="mx-auto h-6 w-6 text-[#606F49]"
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <p className="mt-2 text-sm font-semibold text-[#0F2E12]">
        Document upload is temporarily disabled
      </p>
      <p className="mt-1 text-xs text-[#606F49]">
        Create and structure module sections directly in the editor.
      </p>
    </div>
  );
}
