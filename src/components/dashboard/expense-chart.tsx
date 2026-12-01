"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatBRL } from "@/domains/money/money";

export function ExpenseChart({ data }: { data: { label: string; committed: number; paid: number }[] }) {
  const empty = data.every((d) => d.committed === 0);
  if (empty) return <p className="py-10 text-center text-sm text-muted-foreground">Os gastos dos últimos meses aparecerão aqui.</p>;
  return (
    <div className="h-56 w-full" role="img" aria-label="Gráfico de despesas comprometidas e pagas nos últimos 6 meses">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
          <YAxis hide />
          <Tooltip cursor={{ fill: "var(--surface-muted)" }}
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            formatter={(v, name) => [formatBRL(Number(v)), name === "committed" ? "Comprometido" : "Pago"]} />
          <Bar dataKey="committed" fill="var(--primary-soft-foreground)" opacity={0.35} radius={[4, 4, 0, 0]} />
          <Bar dataKey="paid" fill="var(--primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
