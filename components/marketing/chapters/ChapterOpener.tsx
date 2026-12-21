"use client";

// components/marketing/chapters/ChapterOpener.tsx
//
// The opener over a chapter's photo backdrop: text in columns 1-5 from
// 1024px with the photo clear on the right; on phones the photo shows clear
// at the top and the text follows below it. Used by 03, 04 and 06.

import type { ReactNode } from "react";
import ChapterIntro, { type ChapterIntroProps } from "./ChapterIntro";

export default function ChapterOpener({ children, ...intro }: Omit<ChapterIntroProps, "className" | "children"> & { children?: ReactNode }) {
  return (
    <div className="photo-open">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12">
        <div className="pb-14 pt-[46svh] lg:grid lg:min-h-[92svh] lg:grid-cols-12 lg:items-center lg:py-28">
          <ChapterIntro {...intro} className="lg:col-span-5" />
        </div>
      </div>
      {children}
    </div>
  );
}
