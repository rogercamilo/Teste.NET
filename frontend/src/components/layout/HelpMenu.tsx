"use client";

import Link from "next/link";
import { BookOpen, FileText, HelpCircle, Mail, Search, Shield, Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Menu de Ajuda do topbar (botão "?"). O item principal é o MANUAL DE USO de toda
 * a aplicação (/ajuda); abaixo, caminhos concretos para um público de letramento
 * digital intermediário: falar com o suporte, reabrir a busca e os documentos
 * legais. Cada item leva ícone + palavra (nunca só cor/ícone).
 */
export function HelpMenu({ onBuscar }: { onBuscar?: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Ajuda"
        title="Ajuda"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring data-[popup-open]:bg-accent data-[popup-open]:text-accent-foreground"
      >
        <HelpCircle className="h-5 w-5" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Ajuda</DropdownMenuLabel>

          <DropdownMenuItem onClick={() => window.dispatchEvent(new CustomEvent("abrir-assistente"))}>
            <Sparkles />
            Perguntar ao assistente
          </DropdownMenuItem>

          <DropdownMenuItem render={<Link href="/ajuda" />}>
            <BookOpen />
            Manual de uso
          </DropdownMenuItem>

          {onBuscar && (
            <DropdownMenuItem onClick={onBuscar}>
              <Search />
              Buscar na plataforma
              <DropdownMenuShortcut>Ctrl K</DropdownMenuShortcut>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem
            render={
              <a href="mailto:contato@formattio.com.br?subject=Ajuda%20Formattio" />
            }
          >
            <Mail />
            Falar com o suporte
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem
            render={<a href="/termos" target="_blank" rel="noreferrer" />}
          >
            <FileText />
            Termos de uso
          </DropdownMenuItem>
          <DropdownMenuItem
            render={<a href="/privacidade" target="_blank" rel="noreferrer" />}
          >
            <Shield />
            Política de privacidade
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
