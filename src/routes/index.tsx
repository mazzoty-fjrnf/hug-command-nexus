import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  ArrowRight, Play, LayoutDashboard, Utensils, Users, Package,
  UtensilsCrossed, Smartphone, ChefHat, CreditCard, Bike, BarChart3,
  Zap, Receipt, TrendingUp, WifiOff, Check, MessageCircle,
  AtSign, PlayCircle, Link as LinkIcon,
} from "lucide-react";

// TODO: trocar pelo número real de WhatsApp no formato 55DDDNNNNNNNNN
const WHATSAPP_URL =
  "https://wa.me/55XXXXXXXXXXX?text=Quero%20conhecer%20o%20ComandaNa%C3%A3o";

// URL absoluta do app (subdomínio operacional). A LP vive em
// comandanamao.com.br; o sistema vive em app.comandanamao.com.br.
const APP_LOGIN_URL = "https://app.comandanamao.com.br/login";

/** Em ambientes que NÃO são o domínio de marketing (app.*, preview,
 *  custom domain interno) o "Entrar" pode ser relativo pra evitar
 *  cross-origin desnecessário. Em produção (comandanamao.com.br) usa
 *  a URL absoluta acima. */
function getEntrarHref() {
  if (typeof window === "undefined") return APP_LOGIN_URL;
  const host = window.location.host;
  // Se já estamos no app/preview, link relativo basta.
  if (host.startsWith("app.") || host.endsWith(".lovable.app")) return "/login";
  return APP_LOGIN_URL;
}

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "ComandaNaMão · Sistema completo pro seu restaurante" },
      {
        name: "description",
        content:
          "Cardápio digital, comanda no garçom, KDS na cozinha, PDV no caixa e painel pro dono — tudo na mesma assinatura. Implantação em 24h.",
      },
      { property: "og:title", content: "ComandaNaMão · Sistema completo pro seu restaurante" },
      {
        property: "og:description",
        content:
          "Do balcão ao delivery: cardápio QR, app do garçom, KDS, PDV, NFC-e e gestão. Comece grátis em 14 dias.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Landing() {
  // Em app.comandanamao.com.br a home não deve mostrar a LP — manda
  // direto pro login do sistema. A LP fica em comandanamao.com.br.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.host.startsWith("app.")) {
      window.location.replace("/login");
    }
  }, []);

  // Scroll-reveal one-shot via IntersectionObserver — respeita prefers-reduced-motion
  // e desliga animação em dispositivos low-end pra evitar jank de scroll.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const els = document.querySelectorAll<HTMLElement>(".cnm-landing .reveal");
    if (els.length === 0) return;

    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowEnd =
      (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
      (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 2) ||
      nav.connection?.saveData === true ||
      nav.connection?.effectiveType === "2g" ||
      nav.connection?.effectiveType === "slow-2g";

    // Reduced motion, low-end ou sem IntersectionObserver: revela tudo direto.
    if (reduceMotion || lowEnd || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    // Promove camada GPU só durante a transição, depois limpa.
    const onTransitionEnd = (e: TransitionEvent) => {
      const t = e.currentTarget as HTMLElement;
      t.classList.remove("is-animating");
      t.removeEventListener("transitionend", onTransitionEnd as EventListener);
    };

    const reveal = (el: HTMLElement) => {
      el.classList.add("is-animating");
      // rAF garante que o browser pinta o estado inicial antes da transição,
      // evitando reflow síncrono em lote ao revelar várias entradas juntas.
      requestAnimationFrame(() => {
        el.classList.add("is-visible");
        el.addEventListener("transitionend", onTransitionEnd as EventListener, { once: true });
      });
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting || e.intersectionRatio > 0) {
            reveal(e.target as HTMLElement);
            io.unobserve(e.target);
          }
        }
      },
      { threshold: [0, 0.01, 0.15], rootMargin: "0px 0px -5% 0px" },
    );
    els.forEach((el) => io.observe(el));

    // Fallback de segurança: em WebViews antigos, garante reveal após 1.8s.
    const safety = window.setTimeout(() => {
      document
        .querySelectorAll<HTMLElement>(".cnm-landing .reveal:not(.is-visible)")
        .forEach((el) => el.classList.add("is-visible"));
    }, 1800);

    return () => {
      io.disconnect();
      window.clearTimeout(safety);
    };
  }, []);

  const entrarHref = getEntrarHref();

  return (
    <div className="cnm-landing">
      <Styles />

      {/* NAV */}
      <nav className="top">
        <div className="row">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img src="/brand/mark-color.svg" alt="" style={{ width: 32, height: 32 }} />
            <span className="wm" style={{ fontSize: 20 }}>
              Comanda<span className="ac">NaMão</span>
              <span className="brand-dot" />
            </span>
          </div>
          <div className="links">
            <a href="#surfaces">Produto</a>
            <a href="#features">Recursos</a>
            <a href="#pricing">Preços</a>
            <a href="#testimonial">Clientes</a>
          </div>
          <div className="ctas">
            <a href={entrarHref} className="btn ghost">Entrar</a>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn primary">
              Começar grátis <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero">
        <div className="grid">
          <div className="reveal">
            <div className="badge"><span className="pulse" />Novo · cardápio digital incluído</div>
            <h1 className="hero-h">
              O sistema que <span className="ac">acelera</span> seu restaurante{" "}
              <span className="uline">do balcão ao delivery</span>.
            </h1>
            <p className="lead">
              Cardápio digital, comanda no garçom, KDS na cozinha, PDV no caixa, painel pro dono — tudo
              na mesma assinatura. Implantação em 24h.
            </p>
            <div className="cta-row">
              <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn primary lg">
                Testar 14 dias grátis <ArrowRight size={16} />
              </a>
              <a href="#features" className="btn ghost lg">
                <Play size={14} fill="currentColor" /> Ver demo (2 min)
              </a>
            </div>
            <div className="trust">
              <div className="trust-item"><div className="n">+1.200</div><div className="l">restaurantes</div></div>
              <div className="trust-item"><div className="n">R$ 48M</div><div className="l">processados / mês</div></div>
              <div className="trust-item"><div className="n">4,9 ★</div><div className="l">na Play Store</div></div>
            </div>
          </div>

          <div className="mockup-stack reveal">
            {/* Laptop (admin) */}
            <div className="device d-laptop">
              <div className="titlebar">
                <span className="dot r" /><span className="dot y" /><span className="dot g" />
              </div>
              <div className="admin-mock">
                <div className="sb">
                  <div className="logo">comanda<span style={{ color: "#FF5A1F" }}>NaMão</span></div>
                  <div className="item active"><LayoutDashboard size={11} /> Dashboard</div>
                  <div className="item"><Utensils size={11} /> Cardápio</div>
                  <div className="item"><Users size={11} /> Clientes</div>
                  <div className="item"><Package size={11} /> Estoque</div>
                </div>
                <div className="main">
                  <h3>Hoje · sex 09/mai</h3>
                  <div className="kpis">
                    <div className="kpi"><div className="lbl">Faturamento</div><div className="val">R$ 8.420</div><div className="delta">+18%</div></div>
                    <div className="kpi"><div className="lbl">Mesas</div><div className="val">42</div><div className="delta">+12%</div></div>
                    <div className="kpi"><div className="lbl">Ticket</div><div className="val">R$ 89</div><div className="delta">+4%</div></div>
                  </div>
                  <div className="chart">
                    {[30, 55, 40, 75, 90, 60, 85, 70, 95, 50].map((h, i) => (
                      <div key={i} className="bar" style={{ height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {/* Phone (delivery) */}
            <div className="device d-phone">
              <div className="screen" style={{ position: "relative" }}>
                <div className="phone-mock">
                  <div className="h">CARDÁPIO · CASA BRASA</div>
                  <div className="title">Boa noite!<br />O que vai querer?</div>
                  <div className="pill-row">
                    <div className="pill active">Destaques</div>
                    <div className="pill">Pratos</div>
                    <div className="pill">Bebidas</div>
                  </div>
                  <div className="item-card">
                    <div className="thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="t1">Picanha na brasa</div>
                      <div className="t2">400g · farofa de bacon</div>
                      <div className="price">R$&nbsp;89,90</div>
                    </div>
                  </div>
                  <div className="item-card">
                    <div className="thumb" style={{ background: "linear-gradient(135deg,#897D67,#3F382E)" }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="t1">Risoto de cogumelos</div>
                      <div className="t2">parmesão 24 meses</div>
                      <div className="price">R$&nbsp;68,00</div>
                    </div>
                  </div>
                </div>
                <div className="phone-cart">
                  <span>3 itens · sacola</span>
                  <span>R$&nbsp;179,80</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LOGO CLOUD */}
      <section className="cloud reveal">
        <div className="row">
          <div className="label">Casas que confiam</div>
          {["Casa Brasa", "Bar do Zé", "Forno&Co.", "Pizzaria Carlone", "Burger Lab", "Sushi Hai"].map((n) => (
            <div key={n} className="logo">{n}</div>
          ))}
        </div>
      </section>

      {/* SURFACES */}
      <section id="surfaces" className="surfaces">
        <div className="row">
           <div className="eyebrow reveal">Seis superfícies, uma assinatura</div>
           <h2 className="s-h reveal">
             Cada pessoa do seu restaurante tem a <span style={{ color: "#FF8C53" }}>tela certa</span> na mão.
           </h2>
           <p className="s-lead reveal">
            Garçom no celular, cozinha no monitor, caixa no totem, dono no laptop. Cliente pede direto pelo
            QR ou pelo cardápio online. Tudo conversa em tempo real.
          </p>

          <div className="surf-grid">
            {[
              { Icon: UtensilsCrossed, h: "Cardápio na mesa", p: "Cliente escaneia o QR e pede sozinho. Modificadores, observações, mesa identificada — entra direto na cozinha.", m: "QR · webapp · zero login" },
              { Icon: Smartphone, h: "App do garçom", p: "Abre comanda, manda pra cozinha, troca mesa, divide conta. PWA no celular — funciona offline.", m: "iOS · Android · PWA" },
              { Icon: ChefHat, h: "KDS na cozinha", p: "Painel preto e laranja, leitura de longe. Pedidos por colunas, temporizador, ordem por prioridade.", m: 'monitor 21" · touch · offline' },
              { Icon: CreditCard, h: "PDV de caixa", p: "Pix, cartão integrado, dinheiro com troco. Abre comanda, fecha mesa, emite NFC-e em um clique.", m: "SAT · TEF · NFC-e" },
              { Icon: Bike, h: "Cardápio delivery", p: "Site público sem cadastro. Cliente monta o pedido, paga no Pix com 5% off, acompanha o status.", m: "webapp · Pix · WhatsApp" },
              { Icon: BarChart3, h: "Painel do dono", p: "Faturamento, ticket médio, prato campeão, CMV. Compare turnos, dias, garçons. Tudo no celular ou no laptop.", m: "web · mobile · exporta CSV" },
            ].map(({ Icon, h, p, m }) => (
              <div key={h} className="surf reveal">
                <div className="icn"><Icon size={22} /></div>
                <h3>{h}</h3>
                <p>{p}</p>
                <div className="meta">{m}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="s">
        <div className="row">
           <div className="eyebrow reveal">Por que ComandaNaMão</div>
           <h2 className="s-h reveal">
             Menos espera. Mais giro. <span className="ac">Mais lucro.</span>
           </h2>
           <p className="s-lead reveal">Os detalhes que aceleram a operação do seu restaurante todo dia.</p>

          <div className="feat-grid">
            <div className="card big reveal">
              <div className="ico"><Zap size={20} /></div>
              <h3>Pedido sai do garçom e chega na cozinha em 2 segundos.</h3>
              <p>Sem rasura, sem caligrafia ruim, sem "esqueci de avisar". O ticket aparece no KDS na hora — e a cozinha já começa a montar.</p>
              <div className="preview">
                <div className="receipt-stack">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="receipt">
                      <div className="ln short" />
                      <div className="ln mid" />
                      <div className="ln" />
                      {i !== 1 && <div className="ln short" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="card reveal">
              <div className="ico"><Receipt size={20} /></div>
              <h3>NFC-e em 1 clique.</h3>
              <p>Emite, transmite e imprime. Contingência automática se a SEFAZ cair.</p>
            </div>
            <div className="card brand reveal">
              <div className="ico"><TrendingUp size={20} /></div>
              <h3>+22% de giro de mesa.</h3>
              <p>Média dos clientes nos primeiros 90 dias.</p>
            </div>
            <div className="card dark reveal">
              <div className="ico"><Package size={20} /></div>
              <h3>Estoque que fecha sozinho.</h3>
              <p>Saiu prato, baixou ingrediente. Alerta antes de zerar.</p>
            </div>
            <div className="card reveal">
              <div className="ico"><WifiOff size={20} /></div>
              <h3>Funciona sem internet.</h3>
              <p>Caiu a Vivo? Continua vendendo. Sincroniza quando voltar.</p>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIAL */}
      <section id="testimonial" className="testimonial reveal">
        <div className="row">
          <span className="quote-mark">"</span>
          <blockquote>
            Reduzi 40% do tempo de espera entre pedir e receber. Os clientes voltam mais, e a equipe respira.
          </blockquote>
          <div className="author">
            <div className="avatar">M</div>
            <div style={{ textAlign: "left" }}>
              <div className="a-name">Mariana Ferraz</div>
              <div className="a-role">Sócia · Casa Brasa · Vila Madalena, SP</div>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="pricing">
        <div className="row">
           <div className="eyebrow reveal">Preços diretos</div>
           <h2 className="s-h reveal">Comece com 1 mesa. Cresça quando quiser.</h2>
           <p className="s-lead reveal">Sem taxa de implantação. Sem fidelidade. Cancele com 1 clique no painel.</p>

          <div className="price-grid reveal">
            <PriceCard
              tier="Balcão" name="Pra começar" price="99" lbl="até 4 mesas · 1 usuário"
              features={["PDV + Comanda", "KDS básico", "Cardápio QR (1 unidade)", "NFC-e (até 200/mês)"]}
              cta={<a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn ghost">Começar grátis 14 dias</a>}
            />
            <PriceCard
              featured tier="Salão" name="Operação completa" price="249" lbl="mesas ilimitadas · 5 usuários"
              ribbon="Mais escolhido"
              features={[
                "Tudo do Balcão", "App do garçom (5 dispositivos)", "Delivery + Pix integrado",
                "Estoque + CMV", "Painel completo", "NFC-e ilimitado",
              ]}
              cta={<a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn primary">Começar grátis 14 dias</a>}
            />
            <PriceCard
              tier="Rede" name="Multi-loja" price="599" lbl="unidades ilimitadas · API"
              features={[
                "Tudo do Salão", "Multi-loja com consolidado", "API e webhooks",
                "Gestor de conta dedicado", "Onboarding presencial",
              ]}
              cta={<a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn dark">Falar com vendas</a>}
            />
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="final reveal">
        <h2>
          Coloca a <span className="ac">comanda</span><br />
          na mão e <span className="ac">vai.</span>
        </h2>
        <p>Você instala hoje, vende amanhã. Sem cartão de crédito pra testar.</p>
        <div className="cta-row">
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn primary lg">
            Começar 14 dias grátis <ArrowRight size={16} />
          </a>
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn ghost lg" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)" }}>
            <MessageCircle size={14} /> Falar com a gente
          </a>
        </div>
        <div className="reassure">
          <span><Check size={14} /> Sem cartão de crédito</span>
          <span><Check size={14} /> Implantação em 24h</span>
          <span><Check size={14} /> Cancele quando quiser</span>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="row">
          <div className="brand-col">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <img src="/brand/mark-color.svg" alt="" style={{ width: 30, height: 30 }} />
              <span className="wm" style={{ color: "#fff", fontSize: 18 }}>
                Comanda<span style={{ color: "#FF8C53" }}>NaMão</span>
                <span className="brand-dot" />
              </span>
            </div>
            <p>Sistema completo pra restaurantes — cardápio digital, comanda, KDS, PDV, delivery e gestão.</p>
            <div className="socials">
              <a href="#" aria-label="Instagram"><AtSign size={16} /></a>
              <a href="#" aria-label="YouTube"><PlayCircle size={16} /></a>
              <a href="#" aria-label="LinkedIn"><LinkIcon size={16} /></a>
            </div>
          </div>
          <FooterCol title="Produto" items={["Cardápio QR", "App garçom", "KDS", "PDV", "Delivery", "Painel"]} />
          <FooterCol title="Casa" items={["Sobre", "Clientes", "Blog", "Vagas", "Imprensa"]} />
          <FooterCol title="Suporte" items={["Central de ajuda", "Status", "WhatsApp", "API docs", "Contato"]} />
        </div>
        <div className="copy">
          <span>© 2026 ComandaNaMão · CNPJ 00.000.000/0001-00 · São Paulo · Brasil</span>
          <span style={{ display: "flex", gap: 18 }}><a>Termos</a><a>Privacidade</a><a>LGPD</a></span>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4>{title}</h4>
      <ul>{items.map((i) => <li key={i}><a>{i}</a></li>)}</ul>
    </div>
  );
}

function PriceCard({
  tier, name, price, lbl, features, cta, featured, ribbon,
}: {
  tier: string; name: string; price: string; lbl: string;
  features: string[]; cta: React.ReactNode; featured?: boolean; ribbon?: string;
}) {
  return (
    <div className={`price-card${featured ? " featured" : ""}`}>
      {ribbon && <div className="ribbon">{ribbon}</div>}
      <div>
        <div className="tier">{tier}</div>
        <div className="name">{name}</div>
      </div>
      <div>
        <div className="price-row">
          <span className="price-cur">R$</span>
          <span className="price-big">{price}</span>
          <span className="per">/mês</span>
        </div>
        <div className="lbl">{lbl}</div>
      </div>
      <ul>
        {features.map((f) => (
          <li key={f}><Check size={16} /> {f}</li>
        ))}
      </ul>
      {cta}
    </div>
  );
}

function Styles() {
  return (
    <style>{`
      .cnm-landing {
        --brasa-400:#FF8C53; --brasa-500:#FF5A1F; --brasa-600:#E04510; --brasa-50:#FFEDE3;
        --limao-300:#C7F23B;
        --tinta-25:#FBF8F4; --tinta-50:#F3EFE8; --tinta-200:#D9D2C5; --tinta-900:#0B0B0F;
        --bg-canvas:#FBF8F4;
        --fg-1:#0B0B0F; --fg-2:#4A4438; --fg-3:#897D67;
        --border-subtle:rgba(11,11,15,0.06); --border-default:rgba(11,11,15,0.12);
        --success-500:#00A656; --success-600:#008A48;
        --shadow-xs: 0 1px 2px rgba(11,11,15,0.04);
        --ease-out: cubic-bezier(0.2,0.8,0.2,1);
        --font-display: "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif;
        --font-body: "DM Sans", ui-sans-serif, system-ui, sans-serif;
        --font-mono: "JetBrains Mono", ui-monospace, monospace;
        background: var(--bg-canvas); color: var(--fg-1);
        font-family: var(--font-body);
        -webkit-font-smoothing: antialiased;
        --nav-h: 72px;
      }
      .cnm-landing section[id] { scroll-margin-top: var(--nav-h); }
      .cnm-landing a { color: inherit; text-decoration: none; }

      .cnm-landing .wm { font-family: var(--font-display); font-weight: 800; letter-spacing: -0.03em; line-height: 1; white-space: nowrap; }
      .cnm-landing .wm .ac { color: var(--brasa-500); }
      .cnm-landing .brand-dot { display:inline-block; width:10px; height:10px; border-radius:50%; margin-left: 3px; vertical-align: 4px; background: var(--limao-300); }

      .cnm-landing nav.top { position: sticky; top: 0; z-index: 40; background: rgba(251,248,244,0.85); backdrop-filter: blur(14px); border-bottom: 1px solid var(--border-subtle); }
      .cnm-landing nav.top .row { max-width: 1240px; margin: 0 auto; padding: 14px 32px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
      .cnm-landing nav.top .links { display: flex; gap: 28px; font-size: 14px; font-weight: 500; color: var(--fg-2); }
      .cnm-landing nav.top .links a:hover { color: var(--brasa-500); }
      .cnm-landing nav.top .ctas { display: flex; gap: 10px; align-items: center; }

      .cnm-landing .btn { display: inline-flex; align-items: center; gap: 7px; padding: 10px 18px; border-radius: 11px; font-family: var(--font-body); font-weight: 700; font-size: 13.5px; cursor: pointer; border: none; transition: transform 120ms var(--ease-out), box-shadow 160ms var(--ease-out); white-space: nowrap; }
      .cnm-landing .btn:hover { transform: translateY(-1px); }
      .cnm-landing .btn.primary { background: var(--brasa-500); color: #fff; box-shadow: 0 8px 20px -8px rgba(255,90,31,0.55); }
      .cnm-landing .btn.primary:hover { box-shadow: 0 14px 28px -8px rgba(255,90,31,0.65); }
      .cnm-landing .btn.ghost { background: transparent; color: var(--fg-1); border: 1.5px solid var(--border-default); }
      .cnm-landing .btn.dark { background: var(--tinta-900); color: #fff; }
      .cnm-landing .btn.lg { padding: 16px 26px; font-size: 15px; border-radius: 13px; }

      .cnm-landing .hero { position: relative; overflow: hidden; padding: 64px 32px 80px; }
      .cnm-landing .hero::before { content:''; position:absolute; top: -200px; right: -200px; width: 600px; height: 600px; border-radius: 50%; background: radial-gradient(circle, rgba(255,90,31,0.18), transparent 60%); pointer-events:none; }
      .cnm-landing .hero::after { content:''; position:absolute; bottom: -160px; left: -120px; width: 460px; height: 460px; border-radius: 50%; background: radial-gradient(circle, rgba(199,242,59,0.18), transparent 60%); pointer-events:none; }
      .cnm-landing .hero .grid { position: relative; max-width: 1240px; margin: 0 auto; display: grid; grid-template-columns: 1.05fr 1fr; gap: 56px; align-items: center; }
      .cnm-landing .badge { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; font-size: 11.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; background: var(--limao-300); color: var(--tinta-900); }
      .cnm-landing .badge .pulse { width: 7px; height: 7px; border-radius: 50%; background: var(--tinta-900); animation: cnm-pulse 1.6s infinite; }
      @keyframes cnm-pulse { 0%,100%{opacity:0.4} 50%{opacity:1} }

      .cnm-landing h1.hero-h { font-family: var(--font-display); font-weight: 800; font-size: 76px; letter-spacing: -0.035em; line-height: 0.96; margin: 18px 0 18px; max-width: 660px; }
      .cnm-landing h1.hero-h .ac { color: var(--brasa-500); }
      .cnm-landing h1.hero-h .uline { background: linear-gradient(transparent 70%, var(--limao-300) 70%); padding: 0 4px; }
      .cnm-landing .hero p.lead { font-size: 19px; line-height: 1.55; color: var(--fg-2); max-width: 540px; margin: 0 0 28px; }
      .cnm-landing .hero .cta-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
      .cnm-landing .hero .trust { display: flex; gap: 22px; margin-top: 36px; padding-top: 28px; border-top: 1px solid var(--border-subtle); flex-wrap: wrap; }
      .cnm-landing .hero .trust-item .n { font-family: var(--font-display); font-weight: 800; font-size: 28px; letter-spacing: -0.02em; color: var(--fg-1); }
      .cnm-landing .hero .trust-item .l { font-size: 12px; color: var(--fg-3); margin-top: 2px; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }

      .cnm-landing .mockup-stack { position: relative; height: 540px; }
      .cnm-landing .mockup-stack .device { position: absolute; background: #fff; border: 1px solid var(--border-subtle); border-radius: 22px; box-shadow: 0 30px 60px -20px rgba(11,11,15,0.25), 0 12px 24px -10px rgba(11,11,15,0.1); overflow: hidden; }
      .cnm-landing .mockup-stack .d-laptop { top: 20px; right: 0; width: 580px; height: 360px; transform: rotate(-2deg); }
      .cnm-landing .mockup-stack .d-laptop .titlebar { height: 26px; background: var(--tinta-50); display: flex; align-items: center; gap: 5px; padding: 0 12px; border-bottom: 1px solid var(--border-subtle); }
      .cnm-landing .mockup-stack .d-laptop .titlebar .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--tinta-200); }
      .cnm-landing .mockup-stack .d-laptop .titlebar .dot.r { background: #FF5F57; }
      .cnm-landing .mockup-stack .d-laptop .titlebar .dot.y { background: #FEBC2E; }
      .cnm-landing .mockup-stack .d-laptop .titlebar .dot.g { background: #28C840; }
      .cnm-landing .mockup-stack .d-phone { bottom: 0; left: 40px; width: 220px; height: 460px; border-radius: 34px; background: var(--tinta-900); padding: 8px; transform: rotate(-6deg); border: none; }
      .cnm-landing .mockup-stack .d-phone .screen { width: 100%; height: 100%; background: var(--bg-canvas); border-radius: 26px; overflow: hidden; }

      .cnm-landing .admin-mock { display: flex; height: calc(100% - 26px); }
      .cnm-landing .admin-mock .sb { width: 110px; background: var(--tinta-900); padding: 14px 10px; display: flex; flex-direction: column; gap: 4px; }
      .cnm-landing .admin-mock .sb .logo { color: #fff; font-family: var(--font-display); font-weight: 800; font-size: 13px; letter-spacing: -0.02em; padding: 0 6px 12px; }
      .cnm-landing .admin-mock .sb .item { padding: 7px 10px; border-radius: 6px; color: rgba(255,255,255,0.7); font-size: 10.5px; display: flex; align-items: center; gap: 6px; font-weight: 600; }
      .cnm-landing .admin-mock .sb .item.active { background: var(--brasa-500); color: #fff; }
      .cnm-landing .admin-mock .main { flex: 1; padding: 16px 18px; overflow: hidden; }
      .cnm-landing .admin-mock .main h3 { font-family: var(--font-display); font-weight: 800; font-size: 16px; margin: 0 0 14px; letter-spacing: -0.02em; }
      .cnm-landing .kpis { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; margin-bottom: 14px; }
      .cnm-landing .kpi { background: var(--tinta-25); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 10px; }
      .cnm-landing .kpi .lbl { font-size: 9px; color: var(--fg-3); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
      .cnm-landing .kpi .val { font-family: var(--font-display); font-weight: 800; font-size: 18px; letter-spacing: -0.02em; margin-top: 3px; }
      .cnm-landing .kpi .delta { font-size: 9px; color: var(--success-600); font-weight: 700; }
      .cnm-landing .chart { background: var(--tinta-25); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 12px; height: 130px; display: flex; align-items: flex-end; gap: 5px; }
      .cnm-landing .bar { flex: 1; background: linear-gradient(180deg, var(--brasa-400), var(--brasa-600)); border-radius: 3px 3px 0 0; min-width: 0; }

      .cnm-landing .phone-mock { padding: 18px 14px; font-size: 11px; }
      .cnm-landing .phone-mock .h { font-size: 9px; color: var(--fg-3); font-weight: 600; }
      .cnm-landing .phone-mock .title { font-family: var(--font-display); font-weight: 800; font-size: 18px; letter-spacing: -0.02em; margin: 4px 0 14px; line-height: 1.1; }
      .cnm-landing .phone-mock .pill-row { display: flex; gap: 5px; margin-bottom: 12px; overflow: hidden; }
      .cnm-landing .phone-mock .pill { padding: 5px 9px; border-radius: 99px; background: var(--tinta-50); font-size: 9.5px; font-weight: 600; white-space: nowrap; }
      .cnm-landing .phone-mock .pill.active { background: var(--tinta-900); color: #fff; }
      .cnm-landing .item-card { display: flex; gap: 8px; padding: 8px; background: #fff; border: 1px solid var(--border-subtle); border-radius: 10px; margin-bottom: 8px; }
      .cnm-landing .item-card .thumb { width: 44px; height: 44px; border-radius: 8px; background: linear-gradient(135deg, #FF6F2C, #B5320A); flex-shrink: 0; }
      .cnm-landing .item-card .t1 { font-family: var(--font-display); font-weight: 700; font-size: 10.5px; letter-spacing: -0.01em; }
      .cnm-landing .item-card .t2 { font-size: 8.5px; color: var(--fg-3); margin: 1px 0 4px; }
      .cnm-landing .item-card .price { font-family: var(--font-display); font-weight: 800; font-size: 10.5px; color: var(--brasa-600); }
      .cnm-landing .phone-cart { position: absolute; left: 0; right: 0; bottom: 8px; margin: 0 8px; padding: 8px 10px; background: var(--brasa-500); color: #fff; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; font-weight: 700; }

      .cnm-landing .cloud { padding: 36px 32px; background: var(--tinta-50); border-top: 1px solid var(--border-subtle); border-bottom: 1px solid var(--border-subtle); }
      .cnm-landing .cloud .row { max-width: 1240px; margin: 0 auto; display: flex; align-items: center; gap: 36px; flex-wrap: wrap; justify-content: center; opacity: 0.7; }
      .cnm-landing .cloud .label { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--fg-3); }
      .cnm-landing .cloud .logo { font-family: var(--font-display); font-weight: 700; font-size: 18px; letter-spacing: -0.02em; color: var(--fg-2); }

      .cnm-landing section.s { padding: 100px 32px; }
      .cnm-landing section.s .row { max-width: 1240px; margin: 0 auto; }
      .cnm-landing .eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--brasa-500); margin-bottom: 14px; }
      .cnm-landing .eyebrow::before { content: ''; width: 24px; height: 2px; background: var(--brasa-500); }
      .cnm-landing h2.s-h { font-family: var(--font-display); font-weight: 800; font-size: 56px; letter-spacing: -0.03em; line-height: 1.04; margin: 0 0 18px; max-width: 800px; }
      .cnm-landing h2.s-h .ac { color: var(--brasa-500); }
      .cnm-landing p.s-lead { font-size: 18px; color: var(--fg-2); line-height: 1.6; max-width: 720px; margin: 0; }

      .cnm-landing .surfaces { padding: 80px 32px 100px; background: var(--tinta-900); color: #fff; position: relative; overflow: hidden; }
      .cnm-landing .surfaces::before { content:''; position:absolute; top: 0; left: 50%; transform: translateX(-50%); width: 1200px; height: 800px; background: radial-gradient(ellipse, rgba(255,90,31,0.15), transparent 60%); pointer-events:none; }
      .cnm-landing .surfaces .row { position: relative; max-width: 1240px; margin: 0 auto; }
      .cnm-landing .surfaces h2.s-h { color: #fff; }
      .cnm-landing .surfaces .eyebrow { color: var(--brasa-400); }
      .cnm-landing .surfaces .eyebrow::before { background: var(--brasa-400); }
      .cnm-landing .surfaces p.s-lead { color: rgba(255,255,255,0.65); }
      .cnm-landing .surf-grid { margin-top: 56px; display: grid; grid-template-columns: repeat(3,1fr); gap: 16px; }
      .cnm-landing .surf { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 28px 26px; transition: all 200ms var(--ease-out); position: relative; overflow: hidden; }
      .cnm-landing .surf:hover { background: rgba(255,255,255,0.07); border-color: var(--brasa-500); transform: translateY(-3px); }
      .cnm-landing .surf .icn { width: 44px; height: 44px; border-radius: 11px; background: var(--brasa-500); color: #fff; display: flex; align-items: center; justify-content: center; margin-bottom: 18px; }
      .cnm-landing .surf h3 { font-family: var(--font-display); font-weight: 700; font-size: 22px; letter-spacing: -0.02em; margin: 0 0 10px; color: #fff; }
      .cnm-landing .surf p { font-size: 14px; line-height: 1.55; color: rgba(255,255,255,0.7); margin: 0 0 14px; }
      .cnm-landing .surf .meta { font-family: var(--font-mono); font-size: 11px; color: var(--limao-300); letter-spacing: 0.04em; text-transform: uppercase; font-weight: 600; }

      .cnm-landing .feat-grid { margin-top: 56px; display: grid; grid-template-columns: 1.4fr 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 18px; }
      .cnm-landing .card { background: #fff; border: 1px solid var(--border-subtle); border-radius: 22px; padding: 32px; display: flex; flex-direction: column; box-shadow: var(--shadow-xs); position: relative; overflow: hidden; }
      .cnm-landing .card.big { grid-row: span 2; background: linear-gradient(155deg, #FBF8F4, #fff); }
      .cnm-landing .card.brand { background: var(--brasa-500); color: #fff; border: none; }
      .cnm-landing .card.dark { background: var(--tinta-900); color: #fff; border: none; }
      .cnm-landing .card .ico { width: 40px; height: 40px; border-radius: 10px; background: var(--brasa-50); color: var(--brasa-500); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px; }
      .cnm-landing .card.brand .ico { background: rgba(0,0,0,0.2); color: var(--limao-300); }
      .cnm-landing .card.dark .ico { background: rgba(255,255,255,0.1); color: var(--limao-300); }
      .cnm-landing .card h3 { font-family: var(--font-display); font-weight: 700; font-size: 22px; letter-spacing: -0.02em; margin: 0 0 8px; line-height: 1.15; }
      .cnm-landing .card.big h3 { font-size: 30px; }
      .cnm-landing .card p { font-size: 14px; line-height: 1.55; color: var(--fg-2); margin: 0; }
      .cnm-landing .card.brand p, .cnm-landing .card.dark p { color: rgba(255,255,255,0.75); }
      .cnm-landing .card .preview { margin-top: auto; padding-top: 24px; }

      .cnm-landing .receipt-stack { position: relative; height: 200px; margin-top: 24px; }
      .cnm-landing .receipt { position: absolute; width: 200px; background: #fff; border-radius: 12px; padding: 14px; box-shadow: 0 8px 20px -10px rgba(0,0,0,0.2); border: 1px solid var(--border-subtle); }
      .cnm-landing .receipt .ln { height: 6px; background: var(--tinta-50); border-radius: 3px; margin-bottom: 5px; }
      .cnm-landing .receipt .ln.short { width: 60%; }
      .cnm-landing .receipt .ln.mid { width: 80%; }
      .cnm-landing .receipt:nth-child(1) { top: 0; left: 0; transform: rotate(-4deg); }
      .cnm-landing .receipt:nth-child(2) { top: 30px; left: 80px; transform: rotate(2deg); }
      .cnm-landing .receipt:nth-child(3) { top: 60px; left: 160px; transform: rotate(-1deg); }

      .cnm-landing .pricing { padding: 100px 32px; background: var(--tinta-25); }
      .cnm-landing .pricing .row { max-width: 1240px; margin: 0 auto; }
      .cnm-landing .price-grid { margin-top: 56px; display: grid; grid-template-columns: repeat(3,1fr); gap: 18px; }
      .cnm-landing .price-card { background: #fff; border: 1.5px solid var(--border-subtle); border-radius: 22px; padding: 36px 32px; display: flex; flex-direction: column; gap: 24px; position: relative; }
      .cnm-landing .price-card.featured { background: var(--tinta-900); color: #fff; border-color: var(--tinta-900); transform: scale(1.04); box-shadow: 0 24px 50px -16px rgba(11,11,15,0.3); }
      .cnm-landing .price-card.featured .lbl { color: rgba(255,255,255,0.65); }
      .cnm-landing .price-card .ribbon { position: absolute; top: -12px; right: 24px; padding: 6px 12px; background: var(--limao-300); color: var(--tinta-900); border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
      .cnm-landing .price-card .tier { font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--brasa-500); }
      .cnm-landing .price-card.featured .tier { color: var(--brasa-400); }
      .cnm-landing .price-card .name { font-family: var(--font-display); font-weight: 800; font-size: 30px; letter-spacing: -0.025em; line-height: 1.1; margin-top: 4px; }
      .cnm-landing .price-card .price-row { display: flex; align-items: baseline; gap: 4px; }
      .cnm-landing .price-card .price-big { font-family: var(--font-display); font-weight: 800; font-size: 54px; letter-spacing: -0.035em; line-height: 1; }
      .cnm-landing .price-card .price-cur { font-family: var(--font-display); font-weight: 700; font-size: 18px; color: var(--fg-3); }
      .cnm-landing .price-card.featured .price-cur { color: rgba(255,255,255,0.5); }
      .cnm-landing .price-card .per { font-size: 13px; color: var(--fg-3); }
      .cnm-landing .price-card.featured .per { color: rgba(255,255,255,0.6); }
      .cnm-landing .price-card .lbl { font-size: 12px; color: var(--fg-3); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
      .cnm-landing .price-card ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
      .cnm-landing .price-card ul li { display: flex; gap: 9px; font-size: 14px; line-height: 1.5; align-items: flex-start; color: inherit; }
      .cnm-landing .price-card ul li svg { color: var(--success-500); flex-shrink: 0; margin-top: 1px; }
      .cnm-landing .price-card.featured ul li svg { color: var(--limao-300); }
      .cnm-landing .price-card .btn { width: 100%; justify-content: center; }

      .cnm-landing .testimonial { padding: 100px 32px; background: var(--brasa-500); color: #fff; position: relative; overflow: hidden; }
      .cnm-landing .testimonial::before { content:''; position:absolute; top: -100px; right: -100px; width: 500px; height: 500px; border-radius: 50%; background: rgba(199,242,59,0.18); pointer-events:none; }
      .cnm-landing .testimonial .row { position: relative; max-width: 980px; margin: 0 auto; text-align: center; }
      .cnm-landing .testimonial .quote-mark { font-family: var(--font-display); font-weight: 800; font-size: 120px; line-height: 0.7; color: var(--limao-300); display: inline-block; }
      .cnm-landing .testimonial blockquote { font-family: var(--font-display); font-weight: 700; font-size: 38px; letter-spacing: -0.025em; line-height: 1.2; margin: 14px 0 28px; }
      .cnm-landing .testimonial .author { display: inline-flex; gap: 14px; align-items: center; padding: 14px 22px; background: rgba(11,11,15,0.25); border-radius: 999px; }
      .cnm-landing .testimonial .avatar { width: 44px; height: 44px; border-radius: 50%; background: var(--limao-300); color: var(--tinta-900); display: flex; align-items: center; justify-content: center; font-family: var(--font-display); font-weight: 800; font-size: 18px; }
      .cnm-landing .testimonial .a-name { font-weight: 700; font-size: 14px; }
      .cnm-landing .testimonial .a-role { font-size: 12.5px; opacity: 0.75; }

      .cnm-landing .final { padding: 120px 32px; background: var(--tinta-900); color: #fff; text-align: center; position: relative; overflow: hidden; }
      .cnm-landing .final::before { content:''; position:absolute; inset:0; background: radial-gradient(ellipse at 50% 0%, rgba(255,90,31,0.3), transparent 60%); pointer-events:none; }
      .cnm-landing .final h2 { font-family: var(--font-display); font-weight: 800; font-size: 64px; letter-spacing: -0.035em; line-height: 1.02; margin: 0 0 18px; position: relative; }
      .cnm-landing .final h2 .ac { color: var(--brasa-400); }
      .cnm-landing .final p { font-size: 18px; color: rgba(255,255,255,0.75); max-width: 580px; margin: 0 auto 32px; line-height: 1.55; position: relative; }
      .cnm-landing .final .cta-row { position: relative; display: inline-flex; gap: 12px; align-items: center; flex-wrap: wrap; justify-content: center; }
      .cnm-landing .final .reassure { margin-top: 22px; font-size: 12.5px; color: rgba(255,255,255,0.55); position: relative; display: flex; gap: 18px; justify-content: center; flex-wrap: wrap; }
      .cnm-landing .final .reassure span { display: inline-flex; align-items: center; gap: 5px; }
      .cnm-landing .final .reassure svg { color: var(--limao-300); }

      .cnm-landing footer { padding: 56px 32px 32px; background: #0A0A0E; color: rgba(255,255,255,0.65); }
      .cnm-landing footer .row { max-width: 1240px; margin: 0 auto; display: grid; grid-template-columns: 1.6fr 1fr 1fr 1fr; gap: 48px; }
      .cnm-landing footer h4 { color: #fff; font-family: var(--font-display); font-weight: 700; font-size: 13px; letter-spacing: -0.005em; margin: 0 0 14px; }
      .cnm-landing footer ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; }
      .cnm-landing footer .brand-col p { font-size: 13.5px; line-height: 1.55; max-width: 320px; margin: 12px 0 0; }
      .cnm-landing footer .socials { display: flex; gap: 10px; margin-top: 18px; }
      .cnm-landing footer .socials a { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.08); display: inline-flex; align-items: center; justify-content: center; color: #fff; }
      .cnm-landing footer .socials a:hover { background: var(--brasa-500); }
      .cnm-landing footer .copy { max-width: 1240px; margin: 40px auto 0; padding-top: 22px; border-top: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; font-size: 12px; flex-wrap: wrap; gap: 14px; }

      @media (max-width: 900px) {
        .cnm-landing .hero .grid, .cnm-landing footer .row { grid-template-columns: 1fr; }
        .cnm-landing h1.hero-h { font-size: 48px; }
        .cnm-landing h2.s-h, .cnm-landing .final h2 { font-size: 38px; }
        .cnm-landing .testimonial blockquote { font-size: 24px; }
        .cnm-landing .mockup-stack { height: 420px; }
        .cnm-landing .mockup-stack .d-laptop { width: 100%; max-width: 540px; }
        .cnm-landing .mockup-stack .d-phone { left: auto; right: 0; }
        .cnm-landing .surf-grid, .cnm-landing .feat-grid, .cnm-landing .price-grid { grid-template-columns: 1fr; }
        .cnm-landing .feat-grid .card.big { grid-row: auto; }
        .cnm-landing .price-card.featured { transform: none; }
        .cnm-landing nav.top .links { display: none; }
        .cnm-landing { --nav-h: 64px; }
      }
      @media (max-width: 380px) {
        .cnm-landing { --nav-h: 60px; }
      }
    `}</style>
  );
}
