import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  getSavedEmail,
  saveEmail,
  saveToken,
  type Account,
  type Lead,
  type PendingPayment,
  type Product,
  type PublicData,
} from "./api";
import { MODULES, ALL_LESSONS, PROMPT_LIBRARY, COMPARATOR, type Lesson } from "./curriculum";
import { heroImg } from "./hero-data";
type View = "inicio" | "temario" | "herramientas" | "precios" | "micurso" | "panel";

/** El curso completo en sus dos formas de pago; lo demás se vende aparte. */
const COURSE_IDS = ["unico", "mensual"];

const CREATOR_PIN_KEY = "curso-ia-creator-pin";

const money = (n: number) => `$${n.toLocaleString("es-MX")} MXN`;
const waNumber = (raw: string) => {
  const d = raw.replace(/\D/g, "");
  return d.length === 10 ? `52${d}` : d;
};
const waLink = (number: string, text: string) =>
  `https://wa.me/${waNumber(number)}?text=${encodeURIComponent(text)}`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const inputCls =
  "w-full rounded-lg border border-[var(--field)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--blue)]";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 font-semibold text-[var(--on-accent)] transition-colors hover:brightness-110 disabled:opacity-50";
const btnGold =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--gold)] px-5 py-3 font-semibold text-[#0b2340] transition hover:brightness-105 disabled:opacity-50";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--field)] bg-[var(--surface)] px-4 py-3 font-medium text-[var(--text)] transition-colors hover:border-[var(--text)] disabled:opacity-50";

function Icon({ name, size = 18 }: { name: "lock" | "play" | "menu" | "close"; size?: number }) {
  const d = {
    lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    play: "M8 5.5v13l10.5-6.5z",
    menu: "M4 7h16M4 12h16M4 17h16",
    close: "M6 6l12 12M18 6L6 18",
  }[name];
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline-block">
      <path d={d} />
    </svg>
  );
}

const NAV: [View, string][] = [
  ["inicio", "Inicio"],
  ["temario", "Temario"],
  ["herramientas", "Herramientas"],
  ["precios", "Precios"],
  ["micurso", "Mi curso"],
];

export function App() {
  const queryClient = useQueryClient();
  const pub = useQuery({ queryKey: ["public"], queryFn: () => api.getPublic() });
  const [view, setView] = useState<View>("inicio");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("unico");
  const [openLessonId, setOpenLessonId] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState(() => localStorage.getItem("curso-ia-code") ?? "");
  const [account, setAccount] = useState<Account | null>(null);
  const [doneLessons, setDoneLessons] = useState<string[]>([]);
  const student = account
    ? {
        name: account.name || account.email.split("@")[0] || "Alumno",
        productName: account.freeForever
          ? "Fundador — acceso total gratis de por vida"
          : account.hasAccess
            ? "Curso completo — acceso activo"
            : "Cuenta sin pago activo",
        doneLessons,
      }
    : null;

  const data = pub.data;
  const products = useMemo(() => (data?.products ?? []).filter((p) => p.active), [data]);
  const selectedProduct = products.find((p) => p.id === selectedProductId) ?? products[0];
  const coursePrices = products.filter((p) => p.id === "unico" || p.id === "mensual").map((p) => p.price);
  const cheapest = coursePrices.length ? Math.min(...coursePrices) : 0;

  const applySession = (acc: Account, done: string[], token?: string) => {
    if (token) saveToken(token);
    saveEmail(acc.email);
    setAccount(acc);
    setDoneLessons(done);
    if (acc.accessCode) {
      setAccessCode(acc.accessCode);
      localStorage.setItem("curso-ia-code", acc.accessCode);
    }
  };
  const verify = useMutation({
    mutationFn: (code: string) => api.verifyAccessCode(code),
    onSuccess: (res, code) => {
      if (res.valid && res.account) {
        applySession(res.account, res.doneLessons, res.token);
        setAccessCode(code.toUpperCase());
        localStorage.setItem("curso-ia-code", code.toUpperCase());
        setNotice(`Bienvenido, ${res.name || "alumno"}. Tu acceso está activo y tu sesión quedó guardada.`);
      } else {
        setNotice("Ese código no está activo. Revisa que tu pago esté confirmado o escríbenos por WhatsApp.");
      }
    },
    onError: () => setNotice("No se pudo verificar el código. Inténtalo de nuevo."),
  });

  useEffect(() => {
    if (openLessonId) window.scrollTo({ top: 0 });
  }, [openLessonId]);

  // Al abrir, la sesión guardada (cookie del servidor) entra directo:
  // no se pide correo ni código cada vez. Solo si no hay sesión se
  // intenta el código de acceso guardado de antes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 6 && !cancelled; attempt++) {
        try {
          const res = await api.me();
          if (!cancelled) applySession(res.account, res.doneLessons);
          return;
        } catch (e) {
          const msg = e instanceof Error ? e.message : "";
          if (/sesión|Inicia/.test(msg)) break; // sin sesión: no reintentar
          await new Promise((r) => setTimeout(r, 4000)); // servidor despertando
        }
      }
      if (!cancelled && accessCode) verify.mutate(accessCode);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goEnroll = (productId: string) => {
    setSelectedProductId(productId);
    setOpenLessonId(null);
    setMenuOpen(false);
    setView("precios");
    window.scrollTo({ top: 0 });
  };
  const go = (v: View) => {
    setView(v);
    setOpenLessonId(null);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  const openLesson = ALL_LESSONS.find((l) => l.id === openLessonId) ?? null;
  const hasAccess = Boolean(account?.hasAccess);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)] pt-safe">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5">
          <button type="button" onClick={() => go("inicio")} className="text-left font-display text-lg font-bold leading-tight">
            Curso de Inteligencia Artificial
          </button>
          <nav aria-label="Secciones" className="ml-auto hidden items-center gap-1 lg:flex">
            {NAV.map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => go(v)}
                aria-current={view === v ? "page" : undefined}
                className={`rounded-lg px-3 py-2 font-medium transition-colors hover:text-[var(--text)] ${
                  view === v ? "text-[var(--text)] underline decoration-[var(--gold)] decoration-2 underline-offset-8" : "text-[var(--dim)]"
                }`}
              >
                {label}
              </button>
            ))}
            <button type="button" className={`${btnGold} ml-3 py-2`} onClick={() => goEnroll("unico")}>
              Inscribirme
            </button>
          </nav>
          <button
            type="button"
            className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-semibold lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="menu-movil"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Icon name={menuOpen ? "close" : "menu"} size={22} />
            Menú
          </button>
        </div>
        {menuOpen && (
          <nav id="menu-movil" aria-label="Secciones" className="border-t border-[var(--border)] px-4 pb-3 lg:hidden">
            {NAV.map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => go(v)}
                aria-current={view === v ? "page" : undefined}
                className={`block min-h-12 w-full border-b border-[var(--border)] text-left text-lg last:border-0 ${view === v ? "font-bold" : ""}`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {notice && (
        <div role="status" className="mx-auto mt-3 flex max-w-6xl items-center gap-3 px-4">
          <p className="flex-1 rounded-xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-3 text-sm">{notice}</p>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice("")} className={btnGhost}>
            Cerrar
          </button>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-16">
        {pub.isPending && <p className="py-16 text-center text-[var(--dim)]">Cargando el curso…</p>}
        {pub.error && (
          <div className="py-16 text-center">
            <p className="mb-4">No se pudo cargar la información del curso.</p>
            <button type="button" className={btnPrimary} onClick={() => pub.refetch()}>
              Reintentar
            </button>
          </div>
        )}

        {data && openLesson && (
          <LessonReader
            lesson={openLesson}
            hasAccess={hasAccess}
            done={student?.doneLessons.includes(openLesson.id) ?? false}
            onBack={() => setOpenLessonId(null)}
            onEnroll={() => goEnroll("unico")}
            onToggleDone={(done) => {
              if (!account) return;
              api
                .saveProgress(openLesson.id, done)
                .then((res) => setDoneLessons(res.doneLessons))
                .catch(() => setNotice("No se pudo guardar tu avance."));
            }}
            setNotice={setNotice}
          />
        )}

        {data && !openLesson && view === "inicio" && (
          <Home
            data={data}
            products={products}
            cheapest={cheapest}
            onEnroll={goEnroll}
            onFreeLesson={(id) => setOpenLessonId(id)}
            onTemario={() => go("temario")}
            setNotice={setNotice}
          />
        )}
        {data && !openLesson && view === "temario" && (
          <Temario hasAccess={hasAccess} doneLessons={student?.doneLessons ?? []} onOpen={setOpenLessonId} onEnroll={() => goEnroll("unico")} />
        )}
        {data && !openLesson && view === "herramientas" && (
          <Herramientas hasAccess={hasAccess} onEnroll={() => goEnroll("prompts")} setNotice={setNotice} />
        )}
        {data && !openLesson && view === "precios" && selectedProduct && (
          <Precios
            data={data}
            products={products}
            selected={selectedProduct}
            onSelect={setSelectedProductId}
            setNotice={setNotice}
            onDone={() => queryClient.invalidateQueries({ queryKey: ["public"] })}
            onSession={applySession}
            onGoMiCurso={() => go("micurso")}
          />
        )}
        {data && !openLesson && view === "micurso" && (
          <MiCurso
            student={student}
            account={account}
            accessCode={accessCode}
            verifying={verify.isPending}
            onVerify={(code) => verify.mutate(code)}
            onSession={applySession}
            onLogout={() => {
              saveToken("");
              setAccount(null);
              setDoneLessons([]);
            }}
            onOpen={setOpenLessonId}
            onEnroll={() => goEnroll("unico")}
            setNotice={setNotice}
          />
        )}
        {data && !openLesson && view === "panel" && <Panel data={data} setNotice={setNotice} />}
      </main>

      <footer className={`border-t border-[var(--border)] py-8 ${view !== "precios" && view !== "panel" && !openLesson ? "pb-28 lg:pb-8" : ""}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 text-sm text-[var(--dim)]">
          <p className="max-w-prose">
            Curso independiente. Claude, ChatGPT, Grok, Gemini, Copilot y Perplexity pertenecen a sus respectivas empresas.
          </p>
          <button type="button" className="underline underline-offset-4" onClick={() => go("panel")}>
            Panel del creador
          </button>
        </div>
      </footer>

      {data && view !== "precios" && view !== "panel" && !openLesson && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-safe lg:hidden">
          <div className="mx-auto flex max-w-6xl gap-3 px-4 py-2.5">
            <a
              className={`${btnGhost} flex-1`}
              href={waLink(data.whatsapp, "Hola, quiero información del Curso de Inteligencia Artificial (Claude, ChatGPT, Grok y más).")}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
            <button type="button" className={`${btnGold} flex-1`} onClick={() => goEnroll("unico")}>
              Inscribirme
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TransferDetails({ data, product }: { data: PublicData; product: Product }) {
  // La CLABE viene del servidor (entorno PAYMENT_CLABE o panel): se ve
  // aquí mismo, en grande, con botón para copiarla.
  const clabe = data.clabe.length >= 10 ? data.clabe : "";
  const loading = false;
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  return (
    <div className="rounded-2xl border border-[var(--gold)] bg-[var(--bg)] p-4 text-left">
      <p className="text-sm font-semibold">Paga por transferencia (SPEI)</p>
      {loading ? (
        <p role="status" className="mt-2 text-[var(--dim)]">
          Cargando CLABE…
        </p>
      ) : clabe ? (
        <>
          <p className="mt-3 text-sm text-[var(--dim)]">CLABE</p>
          <p className="break-all font-mono text-2xl font-bold leading-snug tracking-wide">{clabe}</p>
          <button
            type="button"
            aria-label={`Copiar CLABE para pagar ${product.name}`}
            className={`${btnPrimary} mt-3 w-full`}
            onClick={async () => {
              const ok = await copyText(clabe);
              setCopied(ok);
              setCopyFailed(!ok);
            }}
          >
            {copied ? "CLABE copiada ✓" : "Copiar CLABE"}
          </button>
          {copyFailed && (
            <p role="alert" className="mt-2 text-sm font-medium text-[var(--error)]">
              No se pudo copiar; escribe la CLABE de arriba en tu banco.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-[var(--dim)]">
            No se pudo cargar la CLABE en este momento. Pídela por WhatsApp y te la pasamos enseguida.
          </p>
          <a
            href={waLink(
              data.whatsapp,
              `Hola, quiero pagar por transferencia el ${product.name} (${money(product.price)}) del Curso de IA, concepto «${data.concepto}». ¿Me pasan la CLABE?`,
            )}
            target="_blank"
            rel="noreferrer"
            aria-label={`Pedir la CLABE por WhatsApp para pagar ${product.name}`}
            className={`${btnGold} mt-3 w-full`}
          >
            Pedir la CLABE por WhatsApp
          </a>
        </>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-sm text-[var(--dim)]">Monto exacto</p>
          <p className="font-mono text-lg font-bold">{money(product.price)}</p>
        </div>
        <div>
          <p className="text-sm text-[var(--dim)]">Concepto</p>
          <p className="font-mono text-lg font-bold">{data.concepto}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">
        Al transferir con el concepto «{data.concepto}», tu acceso se activa solo en minutos y tu código aparece
        en esta misma pantalla. También te llega por correo.
      </p>
    </div>
  );
}

/** Muestra la misma petición mal y bien escrita: es lo que enseña la lección 2. */
function PromptDemo({ onFreeLesson }: { onFreeLesson: () => void }) {
  const [good, setGood] = useState(true);
  const parts: [string, string][] = [
    ["Rol", "Actúa como publicista."],
    ["Tarea", "Escribe un anuncio de WhatsApp"],
    ["Contexto", "para mi cafetería en Cancún, café de especialidad a $549 el kilo, envío a todo México."],
    ["Formato", "Máximo 5 líneas, con llamado a pedir por WhatsApp."],
  ];
  return (
    <div className="rounded-2xl bg-[var(--panel)] p-5 text-white sm:p-7">
      <div className="flex gap-1 rounded-lg bg-white/10 p-1" role="group" aria-label="Comparar peticiones">
        {([[false, "Como pide la mayoría"], [true, "Como aprenderás"]] as [boolean, string][]).map(([v, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={good === v}
            onClick={() => setGood(v)}
            className={`flex-1 rounded-md px-2 py-2 text-sm font-semibold transition-colors ${good === v ? "bg-white text-[#0b2340]" : "text-white/85"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-5 min-h-64" aria-live="polite">
        {good ? (
          <dl className="space-y-3">
            {parts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-3">
                <dt className="font-semibold text-[#e3bf6a]">{k}</dt>
                <dd className="text-lg">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <>
            <p className="font-display text-3xl font-bold">«Hazme un anuncio»</p>
            <p className="mt-4 text-white/85">
              La IA no sabe qué vendes, a quién ni dónde lo vas a publicar. Te entrega algo genérico.
            </p>
          </>
        )}
      </div>
      <button type="button" className="mt-2 font-semibold underline decoration-[#e3bf6a] decoration-2 underline-offset-4" onClick={onFreeLesson}>
        Leer esta lección gratis
      </button>
    </div>
  );
}

function Home({
  data,
  products,
  cheapest,
  onEnroll,
  onFreeLesson,
  onTemario,
  setNotice,
}: {
  data: PublicData;
  products: Product[];
  cheapest: number;
  onEnroll: (id: string) => void;
  onFreeLesson: (id: string) => void;
  onTemario: () => void;
  setNotice: (s: string) => void;
}) {
  const [freeName, setFreeName] = useState("");
  const [freeContact, setFreeContact] = useState("");
  const [freeError, setFreeError] = useState("");
  const freeClass = useMutation({
    mutationFn: () =>
      api.submitLead({ name: freeName.trim(), contact: freeContact.trim(), productId: "clase_gratis", kind: "clase_gratis", note: "" }),
    onSuccess: () => {
      setFreeName("");
      setFreeContact("");
      setNotice("Listo, quedaste registrado para la clase gratuita. Te contactamos por WhatsApp o correo con la fecha y el acceso.");
    },
    onError: () => setFreeError("No se pudo registrar. Revisa tus datos e inténtalo de nuevo."),
  });
  const submitFree = (e: FormEvent) => {
    e.preventDefault();
    if (freeName.trim().length < 2) return setFreeError("Escribe tu nombre.");
    if (freeContact.trim().length < 5) return setFreeError("Escribe tu WhatsApp o correo.");
    setFreeError("");
    freeClass.mutate();
  };

  return (
    <>
      <section className="grid items-center gap-8 py-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-16">
        <div>
          <h1 className="font-display text-4xl font-bold leading-[1.08] text-balance md:text-6xl">
            Aprende a usar la IA en tu trabajo y tu negocio
          </h1>
          <p className="mt-5 max-w-prose text-lg text-[var(--dim)]">
            Curso en línea, en español y desde cero. Aprendes Claude, ChatGPT, Grok y Gemini con lecciones paso a paso
            y prompts listos para copiar.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button type="button" className={btnGold} onClick={() => onEnroll("unico")}>
              Inscribirme desde {money(cheapest)}
            </button>
            <button type="button" className={btnGhost} onClick={() => onFreeLesson("m1l1")}>
              Probar lección gratis
            </button>
          </div>
          <p className="mt-4 text-[var(--dim)]">32 lecciones en 8 módulos, con proyectos prácticos y diploma. Las 3 primeras son gratis.</p>
        </div>
        <PromptDemo onFreeLesson={() => onFreeLesson("m1l2")} />
      </section>

      <section className="border-t border-[var(--border)] py-12 lg:grid lg:grid-cols-[1fr_2fr] lg:gap-14 lg:py-16">
        <div>
          <h2 className="font-display text-3xl font-bold text-balance">Lo que vas a aprender</h2>
          <p className="mt-3 max-w-prose text-[var(--dim)]">Empiezas por lo básico y terminas con un proyecto tuyo. Avanzas a tu ritmo.</p>
          <button type="button" className={`${btnGhost} mt-5`} onClick={onTemario}>
            Ver las {ALL_LESSONS.length} lecciones
          </button>
        </div>
        <ol className="mt-8 lg:mt-0">
          {MODULES.map((m, i) => (
            <li key={m.id} className="grid grid-cols-[2.5rem_1fr] gap-2 border-b border-[var(--border)] py-4 first:pt-0 last:border-0">
              <span aria-hidden className="font-display text-2xl font-bold leading-7 text-[var(--gold-text)]">{i + 1}</span>
              <div>
                <h3 className="text-lg font-semibold">{m.title}</h3>
                <p className="mt-0.5 text-[var(--dim)]">{m.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Herramientas que aprenderás" className="border-t border-[var(--border)] py-12 lg:py-16">
        <h2 className="font-display text-3xl font-bold text-balance">Qué herramienta usar para cada cosa</h2>
        <dl className="mt-6 grid gap-x-14 md:grid-cols-2">
          {COMPARATOR.map((c) => (
            <div key={c.tool} className="grid grid-cols-[6.5rem_1fr] gap-3 border-b border-[var(--border)] py-4">
              <dt className="text-lg font-semibold">{c.tool}</dt>
              <dd>
                {c.best}
                <span className="mt-0.5 block text-[var(--dim)]">{c.use}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Precios" className="border-t border-[var(--border)] py-12 lg:py-16">
        <h2 className="font-display text-3xl font-bold text-balance">Elige cómo quieres empezar</h2>
        <p className="mt-3 max-w-prose text-[var(--dim)]">Pagas con tarjeta o transferencia. Primero dejas tu nombre y correo para activar tu acceso.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {products.filter((p) => COURSE_IDS.includes(p.id)).map((p) => {
            const main = p.id === "unico";
            return (
              <article
                key={p.id}
                className={`flex flex-col rounded-2xl p-6 sm:p-8 ${main ? "bg-[var(--panel)] text-white" : "border border-[var(--border)] bg-[var(--surface)]"}`}
              >
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-4xl font-bold">{money(p.price)}</span>
                  <span className={main ? "text-white/85" : "text-[var(--dim)]"}>{p.period}</span>
                </p>
                {p.badge && <p className={`mt-1 font-semibold ${main ? "text-[#e3bf6a]" : "text-[var(--gold-text)]"}`}>{p.badge}</p>}
                <ul className="mt-5 flex-1 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <span aria-hidden className={`font-bold ${main ? "text-[#e3bf6a]" : "text-[var(--gold-text)]"}`}>✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className={`${main ? btnGold : btnPrimary} mt-6 w-full`} aria-label={`Comprar ${p.name} por ${money(p.price)}`} onClick={() => onEnroll(p.id)}>
                  Comprar
                </button>
              </article>
            );
          })}
        </div>
        <h3 className="mt-10 font-display text-2xl font-bold">También puedes comprar por separado</h3>
        <ul className="mt-3">
          {products.filter((p) => !COURSE_IDS.includes(p.id)).map((p) => (
            <li key={p.id} className="grid gap-3 border-b border-[var(--border)] py-5 last:border-0 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-6">
              <div>
                <h4 className="text-lg font-semibold">{p.name}</h4>
                <p className="mt-0.5 max-w-prose text-[var(--dim)]">{p.desc}</p>
              </div>
              <p className="sm:text-right">
                <span className="font-display text-2xl font-bold">{money(p.price)}</span>{" "}
                <span className="text-[var(--dim)] sm:block">{p.period}</span>
              </p>
              <button type="button" className={btnGhost} aria-label={`Comprar ${p.name} por ${money(p.price)}`} onClick={() => onEnroll(p.id)}>
                Comprar
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-prose">
          <strong>Garantía y trato directo:</strong> {data.guarantee}
        </p>
      </section>

      <section className="grid gap-6 rounded-2xl bg-[var(--panel)] p-6 text-white sm:p-10 md:grid-cols-2 md:gap-12">
        <div>
          <h2 className="font-display text-2xl font-bold">Clase gratuita de introducción</h2>
          <p className="mt-2 opacity-90">
            Deja tus datos y te avisamos la fecha de la próxima clase gratuita: qué IA te conviene, la fórmula del
            prompt perfecto y ejemplos en vivo para tu trabajo o negocio.
          </p>
          <p className="mt-2 opacity-90">Sin compromiso. Si te gusta, te inscribes; si no, te llevas lo aprendido.</p>
          <img
            src={heroImg}
            alt="Ilustración de un alumno trabajando con inteligencia artificial en su computadora"
            loading="lazy"
            className="mt-5 hidden w-full max-w-sm rounded-xl md:block"
          />
        </div>
        <form onSubmit={submitFree} className="h-fit space-y-4 rounded-xl bg-[var(--surface)] p-5 text-[var(--text)]">
          <div>
            <label htmlFor="free-name" className="mb-1 block text-sm font-medium">Tu nombre</label>
            <input id="free-name" className={inputCls} value={freeName} onChange={(e) => setFreeName(e.target.value)} placeholder="Nombre y apellido" />
          </div>
          <div>
            <label htmlFor="free-contact" className="mb-1 block text-sm font-medium">WhatsApp o correo</label>
            <input id="free-contact" className={inputCls} value={freeContact} onChange={(e) => setFreeContact(e.target.value)} placeholder="998 000 0000 o tu@correo.com" />
          </div>
          {freeError && <p role="alert" className="text-sm font-medium text-[var(--error)]">{freeError}</p>}
          <button type="submit" className={`${btnGold} w-full`} disabled={freeClass.isPending}>
            {freeClass.isPending ? "Registrando…" : "Quiero mi clase gratis"}
          </button>
        </form>
      </section>

      <section className="py-12 lg:py-16">
        <h2 className="font-display text-3xl font-bold">Preguntas frecuentes</h2>
        <div className="mt-4 max-w-3xl">
          {[
            ["¿Necesito saber de computación?", "No. El curso empieza desde cero y cada lección trae el prompt listo para copiar y pegar. Solo necesitas un teléfono o computadora con internet."],
            ["¿Tengo que pagar las suscripciones de Claude, ChatGPT o Grok?", "No es obligatorio. Aprendes con las versiones gratuitas y el curso te dice cuándo vale la pena pagar una. Los precios de cada herramienta los define su empresa y pueden cambiar."],
            ["¿Cómo recibo mi acceso?", "Te inscribes aquí, pagas con tarjeta o transferencia, y al confirmarse tu pago recibes tu código personal de acceso por WhatsApp o correo. Con ese código entras en «Mi curso»."],
            ["¿El diploma tiene validez oficial?", "Es un diploma de finalización de este curso, que acredita que completaste el temario y el proyecto final. No es un título oficial de la SEP ni de las empresas de IA."],
            ["¿Este curso es de Anthropic, OpenAI o xAI?", "No. Es un curso independiente que enseña a usar esas herramientas. Claude, ChatGPT, Grok, Gemini, Copilot y Perplexity pertenecen a sus respectivas empresas."],
          ].map(([q, a]) => (
            <details key={q} className="border-b border-[var(--border)] py-2">
              <summary className="cursor-pointer py-2.5 text-lg font-semibold">{q}</summary>
              <p className="max-w-prose pb-3 text-[var(--dim)]">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-[var(--dim)]">
          ¿Dudas antes de inscribirte?{" "}
          <a className="font-semibold text-[var(--blue)] underline" href={waLink(data.whatsapp, "Hola, tengo una duda del Curso de Inteligencia Artificial.")} target="_blank" rel="noreferrer">
            Escríbenos por WhatsApp
          </a>
        </p>
      </section>
    </>
  );
}

function Temario({
  hasAccess,
  doneLessons,
  onOpen,
  onEnroll,
}: {
  hasAccess: boolean;
  doneLessons: string[];
  onOpen: (id: string) => void;
  onEnroll: () => void;
}) {
  return (
    <section className="py-6">
      <h1 className="font-display text-3xl font-bold">Temario completo</h1>
      <p className="mt-2 text-[var(--dim)]">
        8 módulos · {ALL_LESSONS.length} lecciones · Cada lección trae explicación sencilla, prompt listo para copiar y
        práctica. Las marcadas «Gratis» están abiertas para todos.
      </p>
      <div className="mt-6 space-y-6">
        {MODULES.map((m, i) => (
          <div key={m.id}>
            <p className="text-sm font-semibold text-[var(--gold-text)]">
              Módulo {i + 1} · {m.tool}
            </p>
            <h2 className="font-display text-xl font-bold">{m.title}</h2>
            <p className="text-sm text-[var(--dim)]">{m.desc}</p>
            <ul className="mt-3 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              {m.lessons.map((l) => {
                const locked = !l.free && !hasAccess;
                const done = doneLessons.includes(l.id);
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(l.id)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left"
                      aria-label={`${l.title}${locked ? " (con inscripción)" : ""}`}
                    >
                      <span aria-hidden className="w-6 shrink-0 text-center">
                        {done ? "✓" : <Icon name={locked ? "lock" : "play"} />}
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium">{l.title}</span>
                        <span className="block text-xs text-[var(--dim)]">{l.mins} min · lectura y práctica</span>
                      </span>
                      {l.free && (
                        <span className="rounded-full bg-[var(--gold)] px-2 py-1 text-xs font-bold text-[#0b2340]">Gratis</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {!hasAccess && (
        <div className="mt-8 rounded-2xl bg-[var(--panel)] p-6 text-center text-white">
          <h2 className="font-display text-2xl font-bold">Desbloquea todo el curso</h2>
          <p className="mx-auto mt-2 max-w-xl opacity-90">
            Con tu inscripción se abren las {ALL_LESSONS.length} lecciones, la biblioteca completa de prompts y tu diploma.
          </p>
          <button type="button" className={`${btnGold} mt-4`} onClick={onEnroll}>
            Inscribirme ahora
          </button>
        </div>
      )}
    </section>
  );
}

function LessonReader({
  lesson,
  hasAccess,
  done,
  onBack,
  onEnroll,
  onToggleDone,
  setNotice,
}: {
  lesson: Lesson;
  hasAccess: boolean;
  done: boolean;
  onBack: () => void;
  onEnroll: () => void;
  onToggleDone: (done: boolean) => void;
  setNotice: (s: string) => void;
}) {
  const locked = !lesson.free && !hasAccess;
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const speak = () => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = `${lesson.title}. ${lesson.body.join(" ")} Práctica: ${lesson.practice}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "es-MX";
    utter.rate = 0.98;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };
  return (
    <article className="mx-auto max-w-3xl py-6">
      <button type="button" className={btnGhost} onClick={onBack}>
        ← Volver al temario
      </button>
      <h1 className="font-display mt-5 text-3xl font-bold">{lesson.title}</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {lesson.mins} min {lesson.free ? "· Lección gratuita" : ""}
      </p>
      {locked ? (
        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <p className="flex justify-center text-[var(--gold-text)]" aria-hidden><Icon name="lock" size={36} /></p>
          <h2 className="font-display mt-3 text-xl font-bold">Esta lección es para alumnos inscritos</h2>
          <p className="mx-auto mt-2 max-w-md text-[var(--dim)]">
            Inscríbete y desbloquea las {ALL_LESSONS.length} lecciones, la biblioteca de prompts y tu diploma. Si ya
            pagaste, entra con tu código en «Mi curso».
          </p>
          <button type="button" className={`${btnGold} mt-5`} onClick={onEnroll}>
            Inscribirme y desbloquear
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={btnGhost} onClick={speak} aria-label={speaking ? "Detener lectura en voz alta" : "Escuchar la lección en voz alta"}>
              {speaking ? "⏸ Detener voz" : "🔊 Escuchar lección"}
            </button>
            {hasAccess && (
              <button
                type="button"
                className={done ? btnGhost : btnPrimary}
                onClick={() => onToggleDone(!done)}
                aria-label={done ? "Marcar lección como pendiente" : "Marcar lección como terminada"}
              >
                {done ? "✓ Terminada (desmarcar)" : "Marcar como terminada"}
              </button>
            )}
          </div>
          <div className="mt-5 space-y-4 text-[17px] leading-relaxed">
            {lesson.body.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </div>
          <div className="mt-6 rounded-2xl border border-[var(--gold)] bg-[var(--surface)] p-5">
            <h2 className="font-semibold">Prompt listo para copiar</h2>
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--bg)] p-4 text-[15px]">{lesson.prompt}</p>
            <button
              type="button"
              className={`${btnPrimary} mt-3`}
              onClick={async () => setNotice((await copyText(lesson.prompt)) ? "Prompt copiado. Pégalo en tu IA favorita." : "No se pudo copiar; selecciónalo y cópialo manualmente.")}
            >
              Copiar prompt
            </button>
          </div>
          <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-semibold">Tu práctica</h2>
            <p className="mt-2">{lesson.practice}</p>
          </div>
          {!hasAccess && (
            <div className="mt-6 rounded-2xl bg-[var(--panel)] p-6 text-center text-white">
              <h2 className="font-display text-xl font-bold">¿Te gustó? Esto es solo el comienzo</h2>
              <p className="mt-2 opacity-90">El curso completo te lleva de cero a usar todas las IA en tu trabajo y tu negocio.</p>
              <button type="button" className={`${btnGold} mt-4`} onClick={onEnroll}>
                Inscribirme al curso completo
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
}

function Herramientas({
  hasAccess,
  onEnroll,
  setNotice,
}: {
  hasAccess: boolean;
  onEnroll: () => void;
  setNotice: (s: string) => void;
}) {
  const [goal, setGoal] = useState("escribir");
  const [context, setContext] = useState("");
  const [tone, setTone] = useState("profesional y cercano");
  const [format, setFormat] = useState("lista con pasos claros");
  const goals: Record<string, string> = {
    escribir: "Actúa como redactor profesional. Tu tarea es escribir el texto que te pido, claro y sin rodeos.",
    vender: "Actúa como vendedor experto y honesto. Tu tarea es ayudarme a vender sin presionar, destacando el valor real.",
    estudiar: "Actúa como tutor paciente. Tu tarea es enseñarme paso a paso, con ejemplos sencillos y preguntas para comprobar que entendí.",
    datos: "Actúa como analista de datos. Tu tarea es analizar la información, mostrar tus cálculos y darme conclusiones en lenguaje sencillo.",
    ideas: "Actúa como estratega creativo. Tu tarea es darme ideas concretas y realizables, ordenadas por impacto.",
  };
  const builtPrompt = `${goals[goal] ?? goals.escribir}\nContexto: ${context.trim() || "[describe tu situación, tu negocio o tu tarea]"}\nTono: ${tone}.\nFormato de respuesta: ${format}.\nSi te falta algún dato importante, pregúntame antes de responder.`;

  const [quiz, setQuiz] = useState<Record<string, string>>({});
  const quizResult = useMemo(() => {
    const { tarea, entorno, estilo } = quiz;
    if (!tarea || !entorno || !estilo) return "";
    if (tarea === "documentos") return "Tu IA principal: Claude. Brilla con documentos largos y escritura fina. Apóyate con ChatGPT para voz e imágenes.";
    if (tarea === "tendencias") return "Tu IA principal: Grok, para tendencias y reacción en tiempo real. Apóyate con Claude para redactar con calma.";
    if (tarea === "investigar") return "Tu IA principal: Perplexity, que cita fuentes. Apóyate con ChatGPT o Claude para convertir la investigación en textos.";
    if (entorno === "google") return "Tu IA principal: Gemini, porque vive en Gmail, Docs y Drive. Apóyate con Claude para documentos largos.";
    if (entorno === "office") return "Tu IA principal: Copilot, dentro de Word, Excel y PowerPoint. Apóyate con ChatGPT para todo lo demás.";
    return "Tu IA principal: ChatGPT, la más versátil para empezar (voz, imágenes, datos y estudio). Apóyate con Claude para escritura fina.";
  }, [quiz]);

  const cats = Array.from(new Set(PROMPT_LIBRARY.map((p) => p.cat)));
  const [cat, setCat] = useState("Todas");
  const visiblePrompts = PROMPT_LIBRARY.filter((p) => cat === "Todas" || p.cat === cat);

  return (
    <section className="py-6">
      <h1 className="font-display text-3xl font-bold">Herramientas gratuitas</h1>
      <p className="mt-2 text-[var(--dim)]">Pruébalas ahora mismo. En el curso aprendes a sacarles todo el jugo.</p>

      <h2 className="font-display mt-8 text-2xl font-bold">¿Qué IA te conviene?</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {(
          [
            ["tarea", "¿Para qué la quieres más?", [["documentos", "Documentos y escritura"], ["ventas", "Vender y contenido"], ["tendencias", "Tendencias y noticias"], ["investigar", "Investigar con fuentes"], ["datos", "Datos y Excel"]]],
            ["entorno", "¿Dónde trabajas?", [["google", "Google (Gmail, Docs)"], ["office", "Microsoft Office"], ["telefono", "Teléfono y WhatsApp"], ["mixto", "De todo un poco"]]],
            ["estilo", "¿Cómo aprendes mejor?", [["pasos", "Paso a paso"], ["ejemplos", "Con ejemplos"], ["voz", "Hablando"], ["practica", "Practicando"]]],
          ] as [string, string, [string, string][]][]
        ).map(([key, label, options]) => (
          <fieldset key={key} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <legend className="px-1 font-semibold">{label}</legend>
            <div className="mt-2 space-y-2">
              {options.map(([value, text]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2">
                  <input
                    type="radio"
                    aria-label={text}
                    name={`quiz-${key}`}
                    value={value}
                    checked={quiz[key] === value}
                    onChange={() => setQuiz({ ...quiz, [key]: value })}
                  />
                  <span>{text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      {quizResult && (
        <p role="status" className="mt-4 rounded-2xl border border-[var(--gold)] bg-[var(--surface)] p-4 font-medium">
          {quizResult} En el curso dominas esa y todas las demás.
        </p>
      )}

      <h2 className="font-display mt-10 text-2xl font-bold">Constructor de prompts</h2>
      <p className="mt-1 text-[var(--dim)]">La fórmula del curso: Rol + Tarea + Contexto + Formato.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div>
            <label htmlFor="pb-goal" className="mb-1 block text-sm font-medium">Objetivo</label>
            <select id="pb-goal" className={inputCls} value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="escribir">Escribir textos</option>
              <option value="vender">Vender</option>
              <option value="estudiar">Estudiar y aprender</option>
              <option value="datos">Analizar datos</option>
              <option value="ideas">Generar ideas</option>
            </select>
          </div>
          <div>
            <label htmlFor="pb-context" className="mb-1 block text-sm font-medium">Tu contexto</label>
            <textarea
              id="pb-context"
              className={inputCls}
              rows={3}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Ej. Tengo una cafetería en Cancún y quiero anunciar mi café de $549 el kilo"
            />
          </div>
          <div>
            <label htmlFor="pb-tone" className="mb-1 block text-sm font-medium">Tono</label>
            <select id="pb-tone" className={inputCls} value={tone} onChange={(e) => setTone(e.target.value)}>
              <option>profesional y cercano</option>
              <option>formal</option>
              <option>vendedor y directo</option>
              <option>sencillo, como para un niño de 12 años</option>
              <option>divertido</option>
            </select>
          </div>
          <div>
            <label htmlFor="pb-format" className="mb-1 block text-sm font-medium">Formato</label>
            <select id="pb-format" className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)}>
              <option>lista con pasos claros</option>
              <option>tabla comparativa</option>
              <option>correo listo para enviar</option>
              <option>mensaje corto de WhatsApp</option>
              <option>guion de video de 30 segundos</option>
            </select>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--gold)] bg-[var(--surface)] p-4">
          <h3 className="font-semibold">Tu prompt, listo para pegar</h3>
          <p className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--bg)] p-4 text-[15px]">{builtPrompt}</p>
          <button
            type="button"
            className={`${btnPrimary} mt-3`}
            onClick={async () => setNotice((await copyText(builtPrompt)) ? "Prompt copiado. Pégalo en Claude, ChatGPT o Grok." : "No se pudo copiar; selecciónalo manualmente.")}
          >
            Copiar mi prompt
          </button>
        </div>
      </div>

      <h2 className="font-display mt-10 text-2xl font-bold">Comparador de herramientas</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {COMPARATOR.map((c) => (
          <article key={c.tool} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="font-display text-lg font-bold">{c.tool}</h3>
            <p className="mt-1 text-sm"><strong>Lo mejor:</strong> {c.best}</p>
            <p className="mt-1 text-sm"><strong>Úsala para:</strong> {c.use}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">{c.note}</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">
        Cada herramienta tiene versión gratuita y planes de pago que cambian con el tiempo; verifica precios en su
        página oficial. En el curso aprendes a aprovechar primero lo gratuito.
      </p>

      <h2 className="font-display mt-10 text-2xl font-bold">Biblioteca de prompts</h2>
      <p className="mt-1 text-[var(--dim)]">
        {hasAccess ? "Tienes acceso completo a la biblioteca." : "Algunos prompts son gratis; la biblioteca completa se abre con tu inscripción o con el Pack de prompts."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar prompts por categoría">
        {["Todas", ...cats].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`rounded-full px-4 py-2 text-sm font-medium ${cat === c ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)]"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {visiblePrompts.map((p) => {
          const locked = !p.free && !hasAccess;
          return (
            <article key={p.title} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-sm font-semibold text-[var(--gold-text)]">
                {p.cat} {p.free ? "· Gratis" : locked ? "· Solo alumnos" : ""}
              </p>
              <h3 className="mt-1 font-semibold">{p.title}</h3>
              {locked ? (
                <>
                  <p className="mt-2 text-sm text-[var(--dim)]">Este prompt se desbloquea con el curso completo o el Pack de prompts profesionales.</p>
                  <button type="button" className={`${btnGhost} mt-3`} onClick={onEnroll}>
                    Desbloquear biblioteca
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--bg)] p-3 text-sm">{p.text}</p>
                  <button
                    type="button"
                    className={`${btnGhost} mt-3`}
                    aria-label={`Copiar prompt ${p.title}`}
                    onClick={async () => setNotice((await copyText(p.text)) ? `Prompt «${p.title}» copiado.` : "No se pudo copiar; selecciónalo manualmente.")}
                  >
                    Copiar prompt
                  </button>
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Precios({
  data,
  products,
  selected,
  onSelect,
  setNotice,
  onDone,
  onSession,
  onGoMiCurso,
}: {
  data: PublicData;
  products: Product[];
  selected: Product;
  onSelect: (id: string) => void;
  setNotice: (s: string) => void;
  onDone: () => void;
  onSession: (acc: Account, done: string[], token?: string) => void;
  onGoMiCurso: () => void;
}) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState(() => getSavedEmail());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [payMethod, setPayMethod] = useState<"tarjeta" | "transferencia">("tarjeta");
  const [order, setOrder] = useState<{ folio: string; stripeLink: string | null; method: string } | null>(null);
  const [accessCode, setAccessCode] = useState("");

  const enroll = useMutation({
    mutationFn: () =>
      api.checkout({
        name: name.trim(),
        email: contact.trim(),
        productId: selected.id,
        method: payMethod === "tarjeta" ? "stripe" : "spei",
        note: note.trim(),
      }),
    onSuccess: (res) => {
      saveEmail(contact.trim().toLowerCase());
      setOrder({ folio: res.folio, stripeLink: res.stripeLink, method: res.method });
      onDone();
      window.scrollTo({ top: 0 });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo registrar tu inscripción. Revisa tus datos e inténtalo de nuevo."),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Escribe tu nombre completo.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim())) return setError("Escribe tu correo: ahí va tu acceso.");
    setError("");
    enroll.mutate();
  };

  // Al detectarse el pago, el código de acceso aparece aquí mismo.
  useEffect(() => {
    if (!order || accessCode) return;
    let cancelled = false;
    const check = async () => {
      try {
        const res = await api.paymentStatus(order.folio, contact.trim());
        if (!cancelled && res.status === "confirmed" && res.accessCode) {
          setAccessCode(res.accessCode);
          localStorage.setItem("curso-ia-code", res.accessCode);
          setNotice("¡Pago confirmado! Tu acceso quedó activo.");
        }
      } catch {
        /* sigue esperando */
      }
    };
    check();
    const timer = setInterval(check, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, accessCode]);

  if (order) {
    return (
      <section className="mx-auto max-w-2xl py-8">
        <h1 className="font-display text-3xl font-bold">¡Ya casi eres alumno, {name.split(" ")[0]}!</h1>
        <p className="mt-2 text-[var(--dim)]">
          Registramos tu inscripción a <strong className="text-[var(--text)]">{selected.name}</strong> por{" "}
          <strong className="text-[var(--text)]">{money(selected.price)}</strong> {selected.period}. Completa tu pago
          y tu código de acceso aparece aquí mismo; también te llega por correo a{" "}
          <strong className="text-[var(--text)]">{contact}</strong>.
        </p>

        {accessCode ? (
          <div className="mt-6 rounded-3xl border border-[var(--gold)] bg-[var(--surface)] p-6 text-center">
            <p className="text-4xl" aria-hidden>🎉</p>
            <h2 className="font-display mt-2 text-2xl font-bold">¡Pago confirmado! Tu acceso está activo</h2>
            <p className="mt-3 text-sm text-[var(--dim)]">Tu código de acceso</p>
            <p className="font-mono text-3xl font-bold tracking-widest">{accessCode}</p>
            <button
              type="button"
              className={`${btnGold} mt-5 w-full`}
              onClick={async () => {
                try {
                  const res = await api.verifyAccessCode(accessCode);
                  if (res.valid && res.account) onSession(res.account, res.doneLessons, res.token);
                } catch {
                  /* entra igual con su código en Mi curso */
                }
                onGoMiCurso();
              }}
            >
              Entrar ahora a mi curso
            </button>
            <p className="mt-3 text-sm text-[var(--dim)]">Tu sesión queda guardada en este teléfono.</p>
          </div>
        ) : (
          <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
            {order.method === "stripe" && order.stripeLink ? (
              <div className="text-center">
                <p className="text-[var(--dim)]">
                  Paga de forma segura con tarjeta, con el mismo correo de tu inscripción. Al confirmarse, tu código
                  aparece aquí mismo.
                </p>
                <a href={order.stripeLink} target="_blank" rel="noreferrer" className={`${btnGold} mt-4 w-full`}>
                  Pagar {money(selected.price)} con tarjeta
                </a>
              </div>
            ) : (
              <TransferDetails data={data} product={selected} />
            )}
            <p role="status" className="mt-4 text-center text-sm text-[var(--dim)]">
              Esperando tu pago… esta pantalla se actualiza sola en cuanto se detecte.
            </p>
          </div>
        )}

        <a
          className={`${btnPrimary} mt-5 w-full`}
          href={waLink(data.whatsapp, `Hola, soy ${name}. Me inscribí al ${selected.name} (${money(selected.price)}). Aquí va mi comprobante para activar mi acceso al Curso de IA.`)}
          target="_blank"
          rel="noreferrer"
        >
          Enviar comprobante por WhatsApp
        </a>
        <p className="mt-4 text-center text-sm text-[var(--dim)]">
          Cuando recibas tu código, entra en la pestaña «Mi curso» y empieza la lección 1.
        </p>
      </section>
    );
  }

  return (
    <section className="py-6">
      <h1 className="font-display text-3xl font-bold">Precios e inscripción</h1>
      <p className="mt-2 text-[var(--dim)]">
        Elige un producto, deja tu nombre y correo, y paga con tarjeta o transferencia. Cuando se confirme tu pago, tu
        código de acceso aparece en pantalla.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {products.map((p) => (
            <article
              key={p.id}
              className={`rounded-2xl border bg-[var(--surface)] p-5 ${selected.id === p.id ? "border-[var(--gold)] ring-2 ring-[var(--gold)]/40" : "border-[var(--border)]"}`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  {p.badge && <p className="mb-1 w-fit rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold text-[#0b2340]">{p.badge}</p>}
                  <h2 className="font-semibold">{p.name}</h2>
                  <p className="mt-1 text-sm text-[var(--dim)]">{p.desc}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span aria-hidden className="font-bold text-[var(--gold-text)]">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="sm:text-right">
                  <p className="font-display text-2xl font-bold">{money(p.price)}</p>
                  <p className="text-sm text-[var(--dim)]">{p.period}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(p.id);
                      const input = document.getElementById("enroll-name");
                      input?.scrollIntoView({ block: "center" });
                      input?.focus({ preventScroll: true });
                    }}
                    aria-pressed={selected.id === p.id}
                    aria-label={`Elegir ${p.name}`}
                    className={`${selected.id === p.id ? btnGold : btnGhost} mt-3`}
                  >
                    {selected.id === p.id ? "Elegido ✓" : "Elegir"}
                  </button>
                </div>
              </div>
            </article>
          ))}
          <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
            <strong>Garantía y trato directo:</strong> {data.guarantee}
          </p>
        </div>

        <form onSubmit={submit} className="order-first h-fit rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 lg:sticky lg:top-24 lg:order-none">
          <h2 className="font-display text-xl font-bold">Inscribirme</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {selected.name} · <strong className="text-[var(--text)]">{money(selected.price)}</strong> {selected.period}
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="enroll-name" className="mb-1 block text-sm font-medium">Nombre completo</label>
              <input id="enroll-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoComplete="name" />
            </div>
            <div>
              <label htmlFor="enroll-contact" className="mb-1 block text-sm font-medium">Tu correo (ahí va tu acceso)</label>
              <input id="enroll-contact" type="email" className={inputCls} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="tu@correo.com" autoComplete="email" />
            </div>
            <div>
              <label htmlFor="enroll-note" className="mb-1 block text-sm font-medium">¿Para qué quieres usar la IA? (opcional)</label>
              <input id="enroll-note" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mi trabajo, mi negocio, estudiar…" />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">¿Cómo pagas?</p>
              <div className="flex gap-2" role="group" aria-label="Método de pago">
                <button type="button" aria-pressed={payMethod === "tarjeta"} onClick={() => setPayMethod("tarjeta")} className={`flex-1 rounded-xl px-4 py-3 font-semibold ${payMethod === "tarjeta" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  Tarjeta
                </button>
                <button type="button" aria-pressed={payMethod === "transferencia"} onClick={() => setPayMethod("transferencia")} className={`flex-1 rounded-xl px-4 py-3 font-semibold ${payMethod === "transferencia" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                  Transferencia
                </button>
              </div>
            </div>
            {payMethod === "transferencia" && (
              <p className="text-sm text-[var(--dim)]">Al continuar verás la CLABE, el monto exacto y el concepto.</p>
            )}
          </div>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-[var(--error)]">{error}</p>}
          <button type="submit" className={`${btnGold} mt-5 w-full`} disabled={enroll.isPending}>
            {enroll.isPending ? "Registrando…" : "Continuar al pago"}
          </button>
          <p className="mt-3 text-center text-xs text-[var(--dim)]">
            Pago con tarjeta o transferencia. Sin cargos escondidos.
          </p>
          <a
            className="mt-2 block text-center text-sm font-semibold text-[var(--blue)] underline"
            href={waLink(data.whatsapp, `Hola, quiero inscribirme al ${selected.name} del Curso de Inteligencia Artificial.`)}
            target="_blank"
            rel="noreferrer"
          >
            Prefiero inscribirme por WhatsApp
          </a>
        </form>
      </div>
    </section>
  );
}

function MiCurso({
  student,
  account,
  accessCode,
  verifying,
  onVerify,
  onSession,
  onLogout,
  onOpen,
  onEnroll,
  setNotice,
}: {
  student: { name: string; productName: string; doneLessons: string[] } | null;
  account: Account | null;
  accessCode: string;
  verifying: boolean;
  onVerify: (code: string) => void;
  onSession: (acc: Account, done: string[], token?: string) => void;
  onLogout: () => void;
  onOpen: (id: string) => void;
  onEnroll: () => void;
  setNotice: (s: string) => void;
}) {
  const [code, setCode] = useState(accessCode);
  const [email, setEmail] = useState(() => getSavedEmail());
  const [emailCode, setEmailCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [loginError, setLoginError] = useState("");
  const requestCode = useMutation({
    mutationFn: () => api.requestCode(email.trim()),
    onSuccess: (res) => {
      saveEmail(email.trim().toLowerCase());
      setCodeSent(true);
      setLoginError("");
      setNotice(res.message);
      if (res.devCode) setEmailCode(res.devCode);
    },
    onError: (e) => setLoginError(e instanceof Error ? e.message : "No se pudo enviar el código."),
  });
  const verifyEmail = useMutation({
    mutationFn: () => api.verifyEmailCode(email.trim(), emailCode.trim()),
    onSuccess: (res) => {
      onSession(res.account, res.doneLessons, res.token);
      setNotice(
        res.account.hasAccess
          ? "Bienvenido. Tu sesión quedó guardada en este teléfono."
          : "Entraste. Tu cuenta aún no tiene pago activo: inscríbete para desbloquear todo el curso.",
      );
    },
    onError: (e) => setLoginError(e instanceof Error ? e.message : "Código incorrecto."),
  });
  const total = ALL_LESSONS.length;
  const doneCount = student ? student.doneLessons.filter((id) => ALL_LESSONS.some((l) => l.id === id)).length : 0;
  const pct = Math.round((doneCount / total) * 100);
  const nextLesson = student ? ALL_LESSONS.find((l) => !student.doneLessons.includes(l.id)) : undefined;

  const downloadDiploma = () => {
    if (!student) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1131;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1600, 1131);
    ctx.strokeStyle = "#0b2340";
    ctx.lineWidth = 10;
    ctx.strokeRect(50, 50, 1500, 1031);
    ctx.strokeStyle = "#c19a3d";
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 80, 1440, 971);
    ctx.fillStyle = "#0b2340";
    ctx.textAlign = "center";
    ctx.font = "bold 64px Georgia, serif";
    ctx.fillText("Diploma de finalización", 800, 240);
    ctx.font = "36px Georgia, serif";
    ctx.fillStyle = "#5b6b7f";
    ctx.fillText("Curso de Inteligencia Artificial", 800, 320);
    ctx.fillText("Claude, ChatGPT, Grok y más", 800, 375);
    ctx.fillStyle = "#16283f";
    ctx.font = "32px Georgia, serif";
    ctx.fillText("Se otorga a", 800, 500);
    ctx.font = "bold 72px Georgia, serif";
    ctx.fillStyle = "#0b2340";
    ctx.fillText(student.name, 800, 600);
    ctx.font = "30px Georgia, serif";
    ctx.fillStyle = "#5b6b7f";
    ctx.fillText("por completar los 8 módulos, las 32 lecciones y el proyecto final del curso.", 800, 690);
    const fecha = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
    ctx.fillText(fecha, 800, 820);
    ctx.strokeStyle = "#c19a3d";
    ctx.beginPath();
    ctx.moveTo(550, 950);
    ctx.lineTo(1050, 950);
    ctx.stroke();
    ctx.font = "28px Georgia, serif";
    ctx.fillStyle = "#16283f";
    ctx.fillText("Instructor del curso", 800, 1000);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `diploma-curso-ia-${student.name.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
    setNotice("Diploma descargado. ¡Felicidades!");
  };

  if (!student) {
    return (
      <section className="mx-auto max-w-xl py-8">
        <h1 className="font-display text-3xl font-bold">Mi curso</h1>
        <p className="mt-2 text-[var(--dim)]">
          Entra con tu correo: te llega un código de 6 dígitos, sin contraseña, y tu sesión queda guardada en este
          teléfono para no pedirlo cada vez. También puedes entrar con tu código de acceso (ejemplo: IA-ABC123).
        </p>
        <form
          className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!codeSent) {
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setLoginError("Escribe un correo válido.");
              setLoginError("");
              requestCode.mutate();
            } else {
              if (emailCode.trim().length < 6) return setLoginError("Escribe el código de 6 dígitos que te llegó.");
              setLoginError("");
              verifyEmail.mutate();
            }
          }}
        >
          <label htmlFor="login-email" className="mb-1 block text-sm font-medium">Tu correo</label>
          <input
            id="login-email"
            type="email"
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            autoComplete="email"
          />
          {codeSent && (
            <>
              <label htmlFor="login-code" className="mb-1 mt-3 block text-sm font-medium">Código de 6 dígitos</label>
              <input
                id="login-code"
                inputMode="numeric"
                className={`${inputCls} text-center text-xl tracking-[0.4em]`}
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                autoComplete="one-time-code"
              />
            </>
          )}
          {loginError && <p role="alert" className="mt-3 text-sm font-medium text-[var(--error)]">{loginError}</p>}
          <button type="submit" className={`${btnGold} mt-4 w-full`} disabled={requestCode.isPending || verifyEmail.isPending}>
            {codeSent ? "Entrar a mi curso" : "Enviarme mi código"}
          </button>
          {codeSent && (
            <button
              type="button"
              className="mt-2 w-full py-1 text-sm font-semibold text-[var(--blue)] underline"
              onClick={() => requestCode.mutate()}
            >
              Reenviar código
            </button>
          )}
        </form>
        <form
          className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim().length < 4) return setNotice("Escribe tu código de acceso completo.");
            onVerify(code.trim());
          }}
        >
          <label htmlFor="access-code" className="mb-1 block text-sm font-medium">Código de acceso</label>
          <input
            id="access-code"
            className={`${inputCls} uppercase`}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="IA-XXXXXX"
            autoComplete="off"
          />
          <button type="submit" className={`${btnPrimary} mt-4 w-full`} disabled={verifying}>
            {verifying ? "Verificando…" : "Entrar a mi curso"}
          </button>
        </form>
        <div className="mt-6 rounded-2xl bg-[var(--panel)] p-6 text-center text-white">
          <h2 className="font-display text-xl font-bold">¿Todavía no te inscribes?</h2>
          <p className="mt-2 opacity-90">Empieza hoy y domina Claude, ChatGPT, Grok y todas las IA.</p>
          <button type="button" className={`${btnGold} mt-4`} onClick={onEnroll}>
            Ver precios e inscribirme
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Hola, {student.name.split(" ")[0]}</h1>
          <p className="mt-1 text-[var(--dim)]">
            {student.productName}
            {accessCode ? ` · Código ${accessCode}` : ""}
            {account ? ` · ${account.email}` : ""}
          </p>
        </div>
        <button
          type="button"
          className={btnGhost}
          onClick={async () => {
            try { await api.logout(); } catch { /* igual cerramos aquí */ }
            onLogout();
            setNotice("Sesión cerrada en este aparato.");
          }}
        >
          Cerrar sesión
        </button>
      </div>
      {account && !account.hasAccess && (
        <div className="mt-5 rounded-2xl bg-[var(--panel)] p-6 text-center text-white">
          <h2 className="font-display text-xl font-bold">Tu cuenta aún no tiene pago activo</h2>
          <p className="mt-2 opacity-90">
            Puedes ver las lecciones gratis. Inscríbete para desbloquear las {total} lecciones, la biblioteca
            completa y tu diploma.
          </p>
          <button type="button" className={`${btnGold} mt-4`} onClick={onEnroll}>
            Ver precios e inscribirme
          </button>
        </div>
      )}
      <div className="mt-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="font-semibold">
            Tu avance: {doneCount} de {total} lecciones
          </p>
          <p className="font-display text-3xl font-bold">{pct}%</p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--bg)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del curso">
          <div className="h-full rounded-full bg-[var(--gold)] transition-all" style={{ width: `${pct}%` }} />
        </div>
        {nextLesson ? (
          <button type="button" className={`${btnGold} mt-5`} onClick={() => onOpen(nextLesson.id)}>
            Continuar: {nextLesson.title}
          </button>
        ) : (
          <div className="mt-5">
            <p className="font-semibold">🎓 ¡Terminaste todo el curso!</p>
            <button type="button" className={`${btnGold} mt-3`} onClick={downloadDiploma}>
              Descargar mi diploma
            </button>
          </div>
        )}
      </div>
      <Temario hasAccess doneLessons={student.doneLessons} onOpen={onOpen} onEnroll={onEnroll} />
    </section>
  );
}

function Panel({ data, setNotice }: { data: PublicData; setNotice: (s: string) => void }) {
  const queryClient = useQueryClient();
  const [pin, setPin] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [unlockedPin, setUnlockedPin] = useState("");
  const [checkingSavedPin, setCheckingSavedPin] = useState(() => Boolean(localStorage.getItem(CREATOR_PIN_KEY)));
  const [error, setError] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [pendingPayments, setPendingPayments] = useState<PendingPayment[]>([]);
  const [founderEmail, setFounderEmail] = useState("");
  const [stats, setStats] = useState<{ totalLeads: number; totalPaid: number; revenueMxn: number } | null>(null);
  const [filter, setFilter] = useState("todos");

  const [saleActive, setSaleActive] = useState(data.saleActive);
  const [clabe, setClabe] = useState(data.clabe);
  const [concepto, setConcepto] = useState(data.concepto);
  const [whatsapp, setWhatsapp] = useState(data.whatsapp);
  const [guarantee, setGuarantee] = useState(data.guarantee);
  const [products, setProducts] = useState<Product[]>(data.products);

  const loadAdmin = useMutation({
    mutationFn: (p: string) => api.adminData(p),
    onSuccess: (res, p) => {
      // El fundador entra una vez con su PIN y queda guardado en este
      // aparato: en las siguientes visitas entra directo, sin pedirlo.
      localStorage.setItem(CREATOR_PIN_KEY, p);
      setUnlockedPin(p);
      setCheckingSavedPin(false);
      setLeads(res.leads);
      setPendingPayments(res.paymentsPending ?? []);
      setStats({ totalLeads: res.totalLeads, totalPaid: res.totalPaid, revenueMxn: res.revenueMxn });
      setError("");
    },
    onError: (e, p) => {
      const message = e instanceof Error ? e.message : "PIN incorrecto.";
      const wasSavedPin = localStorage.getItem(CREATOR_PIN_KEY) === p;
      setCheckingSavedPin(false);
      if (wasSavedPin && /PIN incorrecto|Primero crea tu PIN/.test(message)) {
        // El PIN guardado ya no sirve: se borra de este aparato y se
        // muestra el formulario para escribirlo de nuevo.
        localStorage.removeItem(CREATOR_PIN_KEY);
        setError("");
        return;
      }
      setError(message);
    },
  });

  // Al abrir el panel, si este aparato ya tiene el PIN del fundador
  // guardado, entra directo sin pedirlo otra vez.
  useEffect(() => {
    const savedPin = localStorage.getItem(CREATOR_PIN_KEY);
    if (savedPin) loadAdmin.mutate(savedPin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const createPin = useMutation({
    mutationFn: (p: string) => api.setPin(p, setupCode.trim()),
    onSuccess: (_res, p) => {
      setNotice("PIN creado y guardado en este aparato: aquí entras directo, sin que te lo pida otra vez.");
      queryClient.invalidateQueries({ queryKey: ["public"] });
      loadAdmin.mutate(p);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo crear el PIN."),
  });
  const saveSettings = useMutation({
    mutationFn: () =>
      api.adminSaveSettings({ pin: unlockedPin, saleActive, clabe, concepto, whatsapp, guarantee, products }),
    onSuccess: () => {
      setNotice("Configuración guardada. Los precios y datos de pago ya se ven en la página de venta.");
      queryClient.invalidateQueries({ queryKey: ["public"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo guardar."),
  });
  const updateLead = useMutation({
    mutationFn: (args: { id: number; status: "nuevo" | "contactado" | "pagado" | "cancelado" }) =>
      api.adminUpdateLead(unlockedPin, args.id, args.status),
    onSuccess: (res, args) => {
      if (args.status === "pagado" && res.accessCode) {
        setNotice(`Pago confirmado. Código de acceso del alumno: ${res.accessCode} — envíaselo por WhatsApp o correo.`);
      } else {
        setNotice("Registro actualizado.");
      }
      loadAdmin.mutate(unlockedPin);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo actualizar."),
  });
  const decidePayment = useMutation({
    mutationFn: (args: { paymentId: number; approve: boolean }) =>
      api.adminDecidePayment(unlockedPin, args.paymentId, args.approve),
    onSuccess: (_res, args) => {
      setNotice(args.approve ? "Pago confirmado y acceso activado." : "Pago rechazado.");
      loadAdmin.mutate(unlockedPin);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo decidir el pago."),
  });
  const grantFounder = useMutation({
    mutationFn: () => api.adminGrantFounder(unlockedPin, founderEmail.trim()),
    onSuccess: (res) => {
      setNotice(`${res.email} quedó como fundador: acceso total gratis de por vida.`);
      setFounderEmail("");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo marcar fundador."),
  });
  const deleteLead = useMutation({
    mutationFn: (id: number) => api.adminDeleteLead(unlockedPin, id),
    onSuccess: () => loadAdmin.mutate(unlockedPin),
    onError: (e) => setError(e instanceof Error ? e.message : "No se pudo eliminar."),
  });

  if (!unlockedPin) {
    if (checkingSavedPin) {
      return (
        <section className="mx-auto max-w-xl py-8">
          <h1 className="font-display text-3xl font-bold">Panel del creador</h1>
          <p role="status" className="mt-2 text-[var(--dim)]">
            Entrando directo en este aparato…
          </p>
        </section>
      );
    }
    return (
      <section className="mx-auto max-w-xl py-8">
        <h1 className="font-display text-3xl font-bold">Panel del creador</h1>
        <p className="mt-2 text-[var(--dim)]">
          {data.pinSet
            ? "Ingresa tu PIN una vez: queda guardado en este aparato y en tus siguientes visitas entras directo, sin pedirlo otra vez."
            : "Primera vez aquí: escribe tu código de fundador y crea tu PIN de creador. Queda guardado en este aparato y en tus siguientes visitas entras directo, sin pedirlo otra vez. Nadie más puede reclamar este panel."}
        </p>
        <form
          className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin.trim().length < 4) return setError("El PIN debe tener al menos 4 dígitos.");
            if (!data.pinSet && setupCode.trim().length < 4) return setError("Escribe tu código de fundador.");
            setError("");
            if (data.pinSet) loadAdmin.mutate(pin.trim());
            else createPin.mutate(pin.trim());
          }}
        >
          {!data.pinSet && (
            <div className="mb-3">
              <label htmlFor="founder-code" className="mb-1 block text-sm font-medium">Código de fundador</label>
              <input
                id="founder-code"
                className={`${inputCls} uppercase`}
                value={setupCode}
                onChange={(e) => setSetupCode(e.target.value.toUpperCase())}
                placeholder="FUNDADOR-XXXXXXXX"
                autoComplete="off"
              />
            </div>
          )}
          <label htmlFor="creator-pin" className="mb-1 block text-sm font-medium">
            {data.pinSet ? "Tu PIN" : "Crea tu PIN (mínimo 4 dígitos)"}
          </label>
          <input
            id="creator-pin"
            type="password"
            inputMode="numeric"
            className={inputCls}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            autoComplete="off"
          />
          {error && <p role="alert" className="mt-3 text-sm font-medium text-[var(--error)]">{error}</p>}
          <button type="submit" className={`${btnPrimary} mt-4 w-full`} disabled={loadAdmin.isPending || createPin.isPending}>
            {data.pinSet ? "Entrar al panel" : "Crear PIN y entrar"}
          </button>
        </form>
      </section>
    );
  }

  const visibleLeads = leads.filter((l) => filter === "todos" || l.status === filter || l.kind === filter);
  const statusLabel: Record<string, string> = {
    nuevo: "Nuevo",
    contactado: "Contactado",
    pagado: "Pagado ✓",
    cancelado: "Cancelado",
  };
  const kindLabel: Record<string, string> = {
    inscripcion: "Inscripción",
    interesado: "Interesado",
    clase_gratis: "Clase gratis",
  };

  return (
    <section className="py-6">
      <h1 className="font-display text-3xl font-bold">Panel del creador</h1>
      {stats && (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            [`${stats.totalLeads}`, "Registros"],
            [`${stats.totalPaid}`, "Pagados"],
            [money(stats.revenueMxn), "Ingresos confirmados"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
              <p className="font-display text-xl font-bold md:text-2xl">{value}</p>
              <p className="text-xs text-[var(--dim)]">{label}</p>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-sm font-medium text-[var(--error)]">{error}</p>}

      <h2 className="font-display mt-8 text-2xl font-bold">Inscritos e interesados</h2>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar registros">
        {(
          [
            ["todos", "Todos"],
            ["nuevo", "Nuevos"],
            ["pagado", "Pagados"],
            ["clase_gratis", "Clase gratis"],
          ] as [string, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-full px-4 py-2 text-sm font-medium ${filter === value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)]"}`}
          >
            {label}
          </button>
        ))}
        <button type="button" className={btnGhost} onClick={() => loadAdmin.mutate(unlockedPin)}>
          Actualizar lista
        </button>
      </div>

      {visibleLeads.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--dim)]">
          Todavía no hay registros aquí. Comparte la página del curso: cada inscripción y cada registro a la clase
          gratuita aparecerá en esta lista.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleLeads.map((l) => (
            <li key={l.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{l.name}</p>
                  <p className="text-sm text-[var(--dim)]">
                    {l.contact} · {new Date(l.createdAt).toLocaleString("es-MX")}
                  </p>
                  <p className="mt-1 text-sm">
                    {kindLabel[l.kind] ?? l.kind}: {l.productName}
                    {l.priceMxn > 0 ? ` · ${money(l.priceMxn)}` : ""}
                  </p>
                  {l.note && <p className="mt-1 text-sm text-[var(--dim)]">«{l.note}»</p>}
                  {l.accessCode && (
                    <p className="mt-1 text-sm">
                      Código de acceso: <strong className="font-mono">{l.accessCode}</strong>{" "}
                      <button
                        type="button"
                        className="font-semibold text-[var(--blue)] underline"
                        aria-label={`Copiar código de ${l.name}`}
                        onClick={async () => setNotice((await copyText(l.accessCode ?? "")) ? "Código copiado." : "No se pudo copiar.")}
                      >
                        Copiar
                      </button>
                    </p>
                  )}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${l.status === "pagado" ? "bg-green-100 text-green-900" : "bg-[var(--bg)] text-[var(--dim)]"}`}>
                  {statusLabel[l.status] ?? l.status}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {l.status !== "pagado" && (
                  <button
                    type="button"
                    className={btnGold}
                    aria-label={`Confirmar pago de ${l.name}`}
                    onClick={() => updateLead.mutate({ id: l.id, status: "pagado" })}
                  >
                    Confirmar pago y dar acceso
                  </button>
                )}
                {l.status === "nuevo" && (
                  <button type="button" className={btnGhost} aria-label={`Marcar contactado a ${l.name}`} onClick={() => updateLead.mutate({ id: l.id, status: "contactado" })}>
                    Marcar contactado
                  </button>
                )}
                {/^\d[\d\s-]{8,}$/.test(l.contact) && (
                  <a
                    className={btnGhost}
                    href={waLink(
                      l.contact,
                      l.accessCode
                        ? `Hola ${l.name}, tu acceso al Curso de Inteligencia Artificial está activo. Tu código es ${l.accessCode}. Entra en «Mi curso» y empieza la lección 1.`
                        : `Hola ${l.name}, gracias por tu interés en el Curso de Inteligencia Artificial. ¿Te ayudo a completar tu inscripción?`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
                {l.status !== "cancelado" && (
                  <button type="button" className={btnGhost} aria-label={`Cancelar registro de ${l.name}`} onClick={() => updateLead.mutate({ id: l.id, status: "cancelado" })}>
                    Cancelar
                  </button>
                )}
                <button type="button" className={btnGhost} aria-label={`Eliminar registro de ${l.name}`} onClick={() => deleteLead.mutate(l.id)}>
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="font-display mt-10 text-2xl font-bold">Pagos por confirmar</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Los pagos por transferencia con concepto «ia» y tarjeta se confirman solos al detectarse. Aquí confirmas a
        mano solo si alguno no se detectó.
      </p>
      {pendingPayments.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--dim)]">
          No hay pagos esperando confirmación.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {pendingPayments.map((pay) => (
            <li key={pay.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div>
                <p className="font-semibold">{pay.email}</p>
                <p className="text-sm text-[var(--dim)]">
                  {pay.productId} · {money(pay.amount)} · {pay.method === "spei" ? "Transferencia" : "Tarjeta"} · Folio {pay.folio}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={btnGold} aria-label={`Confirmar pago de ${pay.email}`} onClick={() => decidePayment.mutate({ paymentId: pay.id, approve: true })}>
                  Confirmar pago
                </button>
                <button type="button" className={btnGhost} aria-label={`Rechazar pago de ${pay.email}`} onClick={() => decidePayment.mutate({ paymentId: pay.id, approve: false })}>
                  Rechazar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="font-display mt-10 text-2xl font-bold">Fundador</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Marca tu correo como fundador: acceso total, permanente y gratis de por vida.
      </p>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(founderEmail.trim())) return setError("Escribe el correo del fundador.");
          setError("");
          grantFounder.mutate();
        }}
      >
        <input
          type="email"
          aria-label="Correo del fundador"
          className={`${inputCls} min-w-64 flex-1`}
          value={founderEmail}
          onChange={(e) => setFounderEmail(e.target.value)}
          placeholder="tu@correo.com"
        />
        <button type="submit" className={btnPrimary} disabled={grantFounder.isPending}>
          Marcar fundador gratis
        </button>
      </form>

      <h2 className="font-display mt-10 text-2xl font-bold">Configuración de venta</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Ajusta precios y enlaces de Stripe de este curso. La CLABE sale del servidor (PAYMENT_CLABE) si dejas este
        campo vacío. La venta viene encendida desde el primer día.
      </p>
      <div className="mt-4 space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" checked={saleActive} onChange={(e) => setSaleActive(e.target.checked)} className="h-5 w-5" />
          Activar modo venta (tarjeta y transferencia)
        </label>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="cfg-clabe" className="mb-1 block text-sm font-medium">CLABE para transferencias</label>
            <input id="cfg-clabe" className={inputCls} value={clabe} onChange={(e) => setClabe(e.target.value)} placeholder="18 dígitos" inputMode="numeric" />
          </div>
          <div>
            <label htmlFor="cfg-concepto" className="mb-1 block text-sm font-medium">Concepto de transferencia</label>
            <input id="cfg-concepto" className={inputCls} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="ia" />
          </div>
          <div>
            <label htmlFor="cfg-whatsapp" className="mb-1 block text-sm font-medium">WhatsApp de ventas</label>
            <input id="cfg-whatsapp" className={inputCls} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="9981838125" inputMode="tel" />
          </div>
        </div>
        <div>
          <label htmlFor="cfg-guarantee" className="mb-1 block text-sm font-medium">Texto de garantía (se ve en la página de venta)</label>
          <textarea id="cfg-guarantee" className={inputCls} rows={2} value={guarantee} onChange={(e) => setGuarantee(e.target.value)} />
        </div>

        <h3 className="font-display text-lg font-bold">Productos, precios y enlaces de Stripe</h3>
        <div className="space-y-4">
          {products.map((p, idx) => (
            <fieldset key={p.id} className="rounded-2xl border border-[var(--border)] p-4">
              <legend className="px-1 font-semibold">{p.name}</legend>
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <label htmlFor={`price-${p.id}`} className="mb-1 block text-sm font-medium">Precio MXN</label>
                  <input
                    id={`price-${p.id}`}
                    type="number"
                    min={0}
                    className={inputCls}
                    value={p.price}
                    onChange={(e) => {
                      const next = [...products];
                      next[idx] = { ...p, price: Math.max(0, Math.floor(Number(e.target.value) || 0)) };
                      setProducts(next);
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor={`stripe-${p.id}`} className="mb-1 block text-sm font-medium">Enlace de pago Stripe</label>
                  <input
                    id={`stripe-${p.id}`}
                    type="url"
                    className={inputCls}
                    value={p.stripe}
                    onChange={(e) => {
                      const next = [...products];
                      next[idx] = { ...p, stripe: e.target.value.trim() };
                      setProducts(next);
                    }}
                    placeholder="https://buy.stripe.com/…"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 self-end pb-2 font-medium">
                  <input
                    type="checkbox"
                    checked={p.active}
                    className="h-5 w-5"
                    onChange={(e) => {
                      const next = [...products];
                      next[idx] = { ...p, active: e.target.checked };
                      setProducts(next);
                    }}
                  />
                  Visible en la tienda
                </label>
              </div>
            </fieldset>
          ))}
        </div>
        <button type="button" className={`${btnGold} w-full`} onClick={() => saveSettings.mutate()} disabled={saveSettings.isPending}>
          {saveSettings.isPending ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>
    </section>
  );
}
