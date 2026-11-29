import { Link } from "react-router-dom";
import { MaterialIcon } from "../../components/MaterialIcon";
import {
  affectedGroups,
  facts,
  milestones,
  problems,
  results,
  resultsNote,
  steps,
  weakSignals,
} from "./data/home";
import { ANALYZER_PATH, ARTICLE_PATH } from "./data/site";

const PRIMARY_CTA =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded bg-primary-container px-7 font-label-lg text-label-lg text-on-primary shadow-md transition-colors hover:bg-brand-light";
const SECONDARY_CTA =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded border border-primary-fixed/40 px-7 font-label-lg text-label-lg text-on-primary transition-colors hover:bg-surface-container-lowest/10";

function SectionTitle({
  id,
  kicker,
  title,
  intro,
}: {
  id: string;
  kicker: string;
  title: string;
  intro?: string;
}) {
  return (
    <header className="mb-8 max-w-3xl">
      <p className="mb-2 font-label-md font-semibold uppercase tracking-wider text-brand-light">
        {kicker}
      </p>
      <h2
        id={id}
        className="font-display text-headline-lg-mobile font-bold tracking-tight text-on-surface lg:text-[36px] lg:leading-[44px]"
      >
        {title}
      </h2>
      {intro ? (
        <p className="mt-3 font-body-lg text-body-lg leading-relaxed text-on-surface-variant">
          {intro}
        </p>
      ) : null}
    </header>
  );
}

/** Portada: quién es la cooperativa, qué le pasa y qué hace el analizador. */
function Hero() {
  return (
    <section className="w-full bg-gradient-to-b from-brand-dark to-[#082518] text-on-primary">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-16 lg:px-12 lg:py-24">
        <p className="font-label-md font-medium text-primary-fixed-dim">
          Cooperativa de ahorro y crédito · San Juan de la Vega, Valles Templados
        </p>
        <h1 className="max-w-4xl font-display text-display-mobile font-bold tracking-tight lg:text-[52px] lg:leading-[60px]">
          Más de 35 años prestando al campo, sin confundir la ruralidad con fraude
        </h1>
        <p className="max-w-3xl font-body-lg text-body-lg leading-relaxed text-primary-fixed-dim">
          CrediConfianza nació para financiar a pequeños caficultores. Hoy revisa a mano cada
          solicitud, y los productores del campo esperan más y son marcados como sospechosos más
          veces. El analizador de fraude ayuda a sus analistas a separar el fraude real de la
          economía campesina.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link to={ANALYZER_PATH} className={PRIMARY_CTA}>
            <MaterialIcon name="analytics" className="text-[20px]!" />
            Abrir el analizador de fraude
          </Link>
          <Link to={ARTICLE_PATH} className={SECONDARY_CTA}>
            <MaterialIcon name="article" className="text-[20px]!" />
            Leer el artículo
          </Link>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-6 border-t border-primary-fixed/20 pt-8 md:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="sr-only">{fact.label}</dt>
              <dd>
                <span className="block font-display text-[28px] font-bold leading-tight">
                  {fact.value}
                </span>
                <span className="font-label-md text-primary-fixed-dim">{fact.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function History() {
  return (
    <section aria-labelledby="historia" className="mx-auto max-w-7xl px-6 py-16 lg:px-12">
      <SectionTitle
        id="historia"
        kicker="Nuestra historia"
        title="De un fondo parroquial a 14 oficinas"
        intro="El municipio está a 90 minutos de la capital departamental y a 35 del corredor agroindustrial. La cooperativa creció acompañando a sus asociados del campo y de la ciudad."
      />
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {milestones.map((m) => (
          <li
            key={m.year}
            className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-5"
          >
            <span className="font-display text-[22px] font-bold text-primary">{m.year}</span>
            <h3 className="mt-1 font-label-lg text-[16px] font-semibold text-on-surface">
              {m.title}
            </h3>
            <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">{m.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ProblemSection() {
  return (
    <section aria-labelledby="problema" className="w-full bg-earth-soft">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-12">
        <SectionTitle
          id="problema"
          kicker="El problema"
          title="Lo normal en el campo se lee como sospecha"
          intro="La decisión depende del criterio de cada analista y de listas de chequeo. Aplicadas sin contexto, castigan a quien vive y trabaja en la ruralidad."
        />
        <div className="grid gap-4 md:grid-cols-3">
          {problems.map((p) => (
            <article
              key={p.title}
              className="rounded-xl bg-surface-container-lowest p-6 shadow-elevation-sm"
            >
              <MaterialIcon name={p.icon} className="text-[28px]! text-secondary" />
              <h3 className="mt-2 font-label-lg text-[18px] font-semibold text-on-surface">
                {p.title}
              </h3>
              <p className="font-display text-[20px] font-bold text-earth-dark">{p.value}</p>
              <p className="mt-2 font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
                {p.body}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <h3 className="mb-3 font-label-lg text-[18px] font-semibold text-on-surface">
              Lo que marca la lista de chequeo, y lo que suele pasar en realidad
            </h3>
            <ul className="divide-y divide-outline-variant/40 rounded-xl bg-surface-container-lowest">
              {weakSignals.map((w) => (
                <li key={w.signal} className="grid gap-1 px-5 py-3 sm:grid-cols-2 sm:gap-4">
                  <span className="font-body-sm font-semibold text-on-surface">«{w.signal}»</span>
                  <span className="font-body-sm text-on-surface-variant">{w.reality}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-2">
            <h3 className="mb-3 font-label-lg text-[18px] font-semibold text-on-surface">
              A quién afecta más
            </h3>
            <ul className="flex flex-col gap-2">
              {affectedGroups.map((g) => (
                <li
                  key={g}
                  className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant"
                >
                  <MaterialIcon name="person" className="text-[18px]! text-secondary" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Approach() {
  return (
    <section aria-labelledby="propuesta" className="mx-auto max-w-7xl px-6 py-16 lg:px-12">
      <SectionTitle
        id="propuesta"
        kicker="La propuesta"
        title="El analizador de fraude"
        intro="Combina el conocimiento de los analistas con probabilidad y aprendizaje automático, mide la equidad entre grupos y deja la última palabra a una persona."
      />
      <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className="flex flex-col gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6"
          >
            <span className="flex items-center gap-2 font-label-md font-semibold text-brand-light">
              <MaterialIcon name={s.icon} className="text-[22px]! text-primary" />
              Paso {i + 1}
            </span>
            <h3 className="font-label-lg text-[17px] font-semibold text-on-surface">{s.title}</h3>
            <p className="font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
              {s.body}
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-10 rounded-2xl bg-brand-soft p-6 lg:p-8">
        <h3 className="mb-5 font-label-lg text-[18px] font-semibold text-primary">
          Resultados con datos sintéticos
        </h3>
        <dl className="grid gap-6 md:grid-cols-3">
          {results.map((r) => (
            <div key={r.label}>
              <dt className="sr-only">{r.label}</dt>
              <dd>
                <span className="block font-display text-[26px] font-bold text-primary">
                  {r.value}
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">{r.label}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 font-label-md text-on-surface-variant">{resultsNote}</p>
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link to={ANALYZER_PATH} className={PRIMARY_CTA}>
          <MaterialIcon name="analytics" className="text-[20px]!" />
          Analizar una solicitud
        </Link>
        <Link
          to="/valoraciones"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded border border-outline-variant px-7 font-label-lg text-label-lg text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <MaterialIcon name="folder_shared" className="text-[20px]!" />
          Ver valoraciones
        </Link>
      </div>
    </section>
  );
}

/**
 * Portada (ruta `/`): la historia de CrediConfianza, el problema que motiva
 * el proyecto y cómo lo aborda el analizador de fraude. El informe completo
 * está en `/articulo`.
 */
export function LandingPage(): JSX.Element {
  return (
    <>
      <Hero />
      <History />
      <ProblemSection />
      <Approach />
    </>
  );
}
