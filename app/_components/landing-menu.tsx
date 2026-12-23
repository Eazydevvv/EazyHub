"use client";
import { useRef, useState, useEffect } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const links = [["how-it-works","How it works"], ["designs","Design examples"], ["pricing","Pricing"], ["faqs","FAQs"]];
export function LandingMenu() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return <div className="landing-menu" ref={root}>
    <button type="button" ref={button} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
      {open ? <X size={20}/> : <Menu size={20}/>}
    </button>
    <nav id="site-menu" data-open={open} aria-label="Main navigation">
      {links.map(([id,label]) => <a key={id} href={"#" + id} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={16} aria-hidden="true"/></a>)}
    </nav>
  </div>;
}
