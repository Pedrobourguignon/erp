"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { labelPageCss, type PlanTemplate } from "@/lib/label-print-plan";
import { copyStyles } from "@/lib/print-styles";
import { printWindow } from "@/lib/print-window";

export interface LabelPrintFrameProps {
  templates: PlanTemplate[];
  children: React.ReactNode;
  onDone: () => void;
}

/** Waits for every barcode image to decode: an undecoded image prints blank. */
function imagesReady(doc: Document): Promise<void> {
  const images = Array.from(doc.images);
  return Promise.all(images.map((img) => img.decode().catch(() => undefined))).then(() => undefined);
}

/**
 * Prints the label pages from a hidden iframe, each page cut to its paper by a
 * named `@page`. Same approach as the receipt: the user stays on the screen and
 * the rest of the app never goes to paper.
 */
export function LabelPrintFrame({ templates, children, onDone }: LabelPrintFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [stylesReady, setStylesReady] = useState(false);

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) {return;}
    setMountNode(doc.body);
    let active = true;
    void copyStyles(doc).then(() => {
      if (active) {setStylesReady(true);}
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const win = frameRef.current?.contentWindow;
    const doc = frameRef.current?.contentDocument;
    if (!stylesReady || !win || !doc) {return;}
    let active = true;
    const page = doc.createElement("style");
    page.textContent = labelPageCss(templates);
    doc.head.appendChild(page);
    void imagesReady(doc).then(() => {
      if (!active) {return;}
      printWindow(win);
      onDone();
    });
    return () => {
      active = false;
    };
  }, [stylesReady, templates, onDone]);

  return (
    <iframe
      ref={frameRef}
      title="Etiquetas para impressão"
      aria-hidden
      tabIndex={-1}
      className="pointer-events-none fixed left-0 top-0 h-0 w-0 border-0 opacity-0"
    >
      {mountNode ? createPortal(children, mountNode) : null}
    </iframe>
  );
}
