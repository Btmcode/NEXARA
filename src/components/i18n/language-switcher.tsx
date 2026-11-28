"use client";

import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LOCALES } from "@/lib/i18n";
import { useI18n } from "./language-provider";

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const active = LOCALES.find((l) => l.code === locale);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 border-border px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground"
          aria-label={t.common.language}
        >
          <Globe className="size-3.5" aria-hidden="true" />
          {active?.short}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="border-border bg-card">
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => setLocale(l.code)}
            className={`gap-2.5 font-mono text-xs ${
              l.code === locale ? "text-[#a8e34c]" : "text-muted-foreground"
            }`}
          >
            <span className="inline-flex min-w-[2rem] justify-center rounded-sm border border-border px-1 text-[10px] tracking-wider">
              {l.short}
            </span>
            {l.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
