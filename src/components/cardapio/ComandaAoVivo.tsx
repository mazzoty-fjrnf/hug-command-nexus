import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { useComandaRealtime } from "@/modules/mesas/hooks/useComandaRealtime";

const STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  novo: { bg: "#FFF1EA", fg: "#9A2E00", label: "Recebido" },
  preparo: { bg: "#FFF7E0", fg: "#7A5A00", label: "Em preparo" },
  pronto: { bg: "#E8F8E0", fg: "#1F5C0A", label: "Pronto" },
  conta: { bg: "#EEFBC4", fg: "#5A6E10", label: "Conta pedida" },
};

export function ComandaAoVivo({
  tenantId,
  mesaNumero,
}: {
  tenantId: string;
  mesaNumero: string;
}) {
  const { comanda, pedidos, loading, novosPedidos, novosItens, statusAlterado, destaqueAt } =
    useComandaRealtime(tenantId, mesaNumero);

  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!destaqueAt) return;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 1800);
    return () => clearTimeout(t);
  }, [destaqueAt]);

  if (loading && !comanda) {
    return (
      <div className="rounded-2xl bg-white p-5 text-center text-xs text-stone-500">
        Carregando sua comanda…
      </div>
    );
  }

  if (!comanda || pedidos.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-5 border border-dashed border-stone-200">
        <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1">
          Sua comanda
        </div>
        <p className="text-sm text-stone-600 leading-snug">
          Sua comanda começa aqui. Faça o primeiro pedido pelo cardápio ao lado e
          acompanhe tudo em tempo real.
        </p>
      </div>
    );
  }

  const totalGeral =
    comanda?.total ?? pedidos.reduce((s, p) => s + Number(p.total ?? 0), 0);

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_-12px_rgba(120,60,20,0.18)]">
      <header className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-stone-400">
            Sua comanda · Mesa {mesaNumero}
            <span
              className={`inline-flex items-center gap-1 ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                pulse ? "bg-[#C7F23B] text-[#0B0B0F]" : "bg-stone-100 text-stone-500"
              } transition-colors`}
            >
              <Radio
                size={10}
                className={pulse ? "animate-pulse" : ""}
                strokeWidth={2.5}
              />
              ao vivo
            </span>
          </div>
          <div
            className="font-extrabold tabular-nums mt-1 text-[#0B0B0F]"
            style={{ fontFamily: "var(--font-mono)", fontSize: 28, letterSpacing: -0.5 }}
          >
            {formatBRL(totalGeral)}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {pedidos.length} pedido{pedidos.length !== 1 ? "s" : ""} ·{" "}
            {pedidos.reduce((s, p) => s + p.itens.length, 0)} itens
          </div>
        </div>
      </header>

      <ul className="space-y-3">
        {pedidos.map((p) => {
          const st = STATUS_STYLE[p.status] ?? STATUS_STYLE.novo;
          const novoPedido = novosPedidos.has(p.id);
          const statusMudou = statusAlterado.has(p.id);
          return (
            <li
              key={p.id}
              className={`rounded-xl p-3 transition-all ${
                novoPedido
                  ? "bg-[#FFFBEA] ring-2 ring-[#C7F23B] animate-fade-in"
                  : statusMudou
                  ? "bg-[#F4FFE8] ring-1 ring-[#C7F23B]"
                  : "bg-stone-50"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="text-[11px] font-bold tabular-nums text-stone-500"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    #{p.numero}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                    style={{ background: st.bg, color: st.fg }}
                  >
                    {st.label}
                  </span>
                </div>
                <span
                  className="text-xs font-bold tabular-nums text-[#0B0B0F]"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {formatBRL(Number(p.total ?? 0))}
                </span>
              </div>
              <ul className="space-y-1">
                {p.itens.map((i) => {
                  const novoItem = novosItens.has(i.id);
                  return (
                    <li
                      key={i.id}
                      className={`flex items-baseline justify-between gap-2 text-xs leading-snug ${
                        novoItem ? "animate-fade-in" : ""
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <span
                          className={`tabular-nums font-semibold ${
                            novoItem ? "text-[#FF5A1F]" : "text-stone-700"
                          }`}
                        >
                          {i.quantidade}×
                        </span>{" "}
                        <span className="text-stone-700">{i.nome}</span>
                        {i.observacao && (
                          <span className="block text-[11px] text-stone-400 italic pl-5">
                            {i.observacao}
                          </span>
                        )}
                      </div>
                      <span
                        className="tabular-nums text-stone-500 text-[11px]"
                        style={{ fontFamily: "var(--font-mono)" }}
                      >
                        {formatBRL(Number(i.subtotal ?? 0))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-[10.5px] text-stone-400 text-center leading-snug">
        Atualiza automaticamente conforme a cozinha trabalha. Você só paga ao pedir a conta.
      </p>
    </section>
  );
}