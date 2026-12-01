"use client";
import Link from "next/link";
import { useState } from "react";
import { Banknote, Camera, ClipboardList, MessageCircle, Plus, Receipt, ShoppingCart, PiggyBank, Users } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

const AVAILABLE = [
  { href: "/financeiro/novo?tipo=expense", label: "Nova despesa", desc: "Material, mão de obra, frete…", icon: Receipt },
  { href: "/financeiro?status=open", label: "Novo pagamento", desc: "Pagar uma conta em aberto", icon: Banknote },
  { href: "/financeiro/novo?tipo=contribution", label: "Novo aporte", desc: "Dinheiro que entrou para a obra", icon: PiggyBank },
  { href: "/escolher-obra?destino=compras", label: "Nova compra", desc: "Lista de compras, cotação e pedido", icon: ShoppingCart },
  { href: "/escolher-obra?destino=equipe", label: "Presença da equipe", desc: "Marcar dias trabalhados e pagar diárias", icon: Users },
  { href: "/escolher-obra?destino=diario", label: "Registro de obra e fotos", desc: "O que aconteceu hoje, com fotos e vídeos", icon: Camera },
  { href: "/escolher-obra?destino=cronograma", label: "Nova tarefa", desc: "Cronograma, prazos e responsáveis", icon: ClipboardList },
  { href: "/assistente", label: "Conversar com o assistente", desc: "Registre falando do jeito que você fala", icon: MessageCircle },
];



export function RegisterMenu({ variant }: { variant: "fab" | "sidebar" }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {variant === "fab" ? (
          <button className="-mt-6 flex size-14 flex-col items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background" aria-label="Registrar">
            <Plus className="size-6" aria-hidden />
          </button>
        ) : (
          <button className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
            <Plus className="size-4" aria-hidden /> <span className="sidebar-label">Registrar</span>
          </button>
        )}
      </DialogTrigger>
      <DialogContent title="O que você quer registrar?">
        <ul className="grid gap-2">
          {AVAILABLE.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg border bg-surface p-3 hover:bg-surface-muted">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary"><i.icon className="size-5" aria-hidden /></span>
                <span><span className="block font-medium">{i.label}</span><span className="text-sm text-muted-foreground">{i.desc}</span></span>
              </Link>
            </li>
          ))}
        </ul>

      </DialogContent>
    </Dialog>
  );
}
