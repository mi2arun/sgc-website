"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type NavGrandchild = {
  label: string;
  link: string;
  openInNewTab?: boolean;
};

type NavChild = {
  label: string;
  link: string;
  openInNewTab?: boolean;
  children?: NavGrandchild[];
};

type NavItem = {
  label: string;
  link: string;
  openInNewTab?: boolean;
  children?: NavChild[];
};

type Props = {
  items: NavItem[];
};

export default function HeaderClient({ items }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);

  return (
    <header className="bg-primary sticky top-0 z-50">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-12">
          {/* Brand: logo + name */}
          <Link href="/" className="flex items-center gap-2 shrink-0 mr-3" aria-label="Saradha Gangadharan College — Home">
            <span className="flex items-center justify-center bg-white rounded-full h-9 w-9 shrink-0 shadow-sm ring-1 ring-white/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Saradha Gangadharan College logo" className="h-8 w-8 object-contain" />
            </span>
            <span className="text-white font-extrabold text-lg leading-none tracking-tight">SGC</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0 flex-1">
            {items.map((item) => (
              <div
                key={item.label}
                className="relative group"
                onMouseEnter={() => setActiveDropdown(item.label)}
                onMouseLeave={() => setActiveDropdown(null)}
              >
                <Link
                  href={item.link}
                  target={item.openInNewTab ? "_blank" : undefined}
                  className={cn(
                    "px-2.5 py-2 text-[13px] font-medium text-white/85 hover:text-accent transition-colors flex items-center gap-0.5 rounded-md hover:bg-white/10 whitespace-nowrap",
                    activeDropdown === item.label && "text-accent bg-white/10"
                  )}
                >
                  {item.label}
                  {item.children && item.children.length > 0 && <ChevronDown className="w-3 h-3" />}
                </Link>

                {/* Dropdown */}
                {item.children && item.children.length > 0 && activeDropdown === item.label && (
                  <div className="absolute top-full left-0 pt-1 z-50">
                    <div className="bg-white rounded-lg shadow-xl border border-border/50 py-2 min-w-[220px]">
                      {item.children.map((child) => {
                        const hasGrandchildren = !!(child.children && child.children.length > 0);
                        const submenuKey = `${item.label}::${child.label}`;
                        return (
                          <div
                            key={child.label}
                            className="relative"
                            onMouseEnter={() => setActiveSubmenu(hasGrandchildren ? submenuKey : null)}
                            onMouseLeave={() => setActiveSubmenu(null)}
                          >
                            <Link
                              href={child.link}
                              target={child.openInNewTab ? "_blank" : undefined}
                              className={cn(
                                "flex items-center justify-between px-4 py-2.5 text-sm text-foreground/70 hover:text-primary hover:bg-primary/5 transition-colors",
                                hasGrandchildren && activeSubmenu === submenuKey && "text-primary bg-primary/5"
                              )}
                            >
                              <span>{child.label}</span>
                              {hasGrandchildren && <ChevronRight className="w-3.5 h-3.5 shrink-0 ml-2" />}
                            </Link>

                            {/* Flyout (3rd level) */}
                            {hasGrandchildren && activeSubmenu === submenuKey && (
                              <div className="absolute top-0 left-full pl-1 z-50">
                                <div className="bg-white rounded-lg shadow-xl border border-border/50 py-2 min-w-[220px]">
                                  {child.children!.map((grandchild) => (
                                    <Link
                                      key={grandchild.label}
                                      href={grandchild.link}
                                      target={grandchild.openInNewTab ? "_blank" : undefined}
                                      className="block px-4 py-2.5 text-sm text-foreground/70 hover:text-primary hover:bg-primary/5 transition-colors"
                                    >
                                      {grandchild.label}
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>

          {/* CTA Button */}
          <div className="hidden xl:block shrink-0 ml-4">
            <Link
              href="/admissions/apply"
              className="bg-accent hover:bg-accent-light text-primary-dark font-semibold px-5 py-2 rounded-lg text-xs transition-colors whitespace-nowrap"
            >
              Apply Now
            </Link>
          </div>

          {/* Mobile Toggle */}
          <button
            className="xl:hidden p-2 text-white"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div className="xl:hidden bg-white border-t border-border max-h-[70vh] overflow-y-auto">
          <nav className="max-w-7xl mx-auto px-4 py-4 space-y-1">
            {items.map((item) => (
              <div key={item.label}>
                <Link
                  href={item.link}
                  className="block px-3 py-2.5 text-sm font-medium text-foreground/80 hover:text-primary hover:bg-primary/5 rounded-md transition-colors"
                  onClick={() => {
                    if (!item.children || item.children.length === 0) setMobileOpen(false);
                  }}
                >
                  {item.label}
                </Link>
                {item.children && item.children.length > 0 && (
                  <div className="ml-4 space-y-0.5">
                    {item.children.map((child) => (
                      <div key={child.label}>
                        <Link
                          href={child.link}
                          className="block px-3 py-2 text-sm text-foreground/60 hover:text-primary transition-colors"
                          onClick={() => {
                            if (!child.children || child.children.length === 0) setMobileOpen(false);
                          }}
                        >
                          {child.label}
                        </Link>
                        {child.children && child.children.length > 0 && (
                          <div className="ml-4 space-y-0.5">
                            {child.children.map((grandchild) => (
                              <Link
                                key={grandchild.label}
                                href={grandchild.link}
                                className="block px-3 py-1.5 text-[13px] text-foreground/50 hover:text-primary transition-colors"
                                onClick={() => setMobileOpen(false)}
                              >
                                {grandchild.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="pt-3">
              <Link
                href="/admissions/apply"
                className="block text-center bg-accent hover:bg-accent/90 text-primary-dark font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
                onClick={() => setMobileOpen(false)}
              >
                Apply Now
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
