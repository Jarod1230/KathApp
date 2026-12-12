import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Banner, PageHeader } from '../components';
import { LEGAL, placeholderFields, type PostalAddress } from '../legal/operator';
import { tileConfig } from '../lib/mapConfig';
import { CONTRIBUTIONS_ENABLED } from '../lib/features';

/*
 * Impressum und Datenschutzerklärung. Der Rechtstext ist deutsch, auch unter
 * /en — maßgeblich ist die deutsche Fassung; die englische Seite sagt das.
 *
 * Was hier über die Anwendung steht, beschreibt, was der Code tatsächlich tut
 * (keine Cookies, keine Fremdinhalte, Schriften und Bilder vom eigenen
 * Server). Wer daran etwas ändert — Analyse, eingebettete Karten von
 * Drittanbietern, Konten für Mitwirkende —, ändert diese Seite mit.
 */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold leading-tight">{title}</h2>
      <div className="flex flex-col gap-3 font-serif text-[1.0625rem] leading-relaxed text-text">
        {children}
      </div>
    </section>
  );
}

/** Shown while any value in LEGAL is still a [placeholder]. */
function Missing() {
  if (placeholderFields(LEGAL).length === 0) return null;
  return (
    <Banner tone="denied" title="Angaben fehlen noch">
      Die Angaben in eckigen Klammern sind Platzhalter und müssen vor der
      Veröffentlichung ersetzt werden.
    </Banner>
  );
}

function Address({ address }: { address: PostalAddress }) {
  return (
    <>
      {address.street}
      <br />
      {address.postalCodeCity}
      <br />
      {address.country}
    </>
  );
}

function GermanOnlyNote() {
  const { t, i18n } = useTranslation('common');
  if (i18n.language !== 'en') return null;
  return <p className="text-sm text-muted">{t('legal.germanOnly')}</p>;
}

export function ImprintPage() {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const { operator } = LEGAL;
  const responsible = operator.responsibleForContent ?? operator;
  return (
    <article className="flex max-w-3xl flex-col gap-10">
      <PageHeader title="Impressum" />
      <GermanOnlyNote />
      <Missing />

      <Section title="Angaben gemäß § 5 DDG">
                  <p>
            {operator.name}
            <br />
            <Address address={operator.address} />
          </p>
      </Section>

      <Section title="Kontakt">
                  <p>
            E-Mail: <a href={`mailto:${operator.email}`}>{operator.email}</a>
            {operator.phone ? (
              <>
                <br />
                Telefon: {operator.phone}
              </>
            ) : null}
          </p>
      </Section>

      <Section title="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV">
                  <p>
            {responsible.name}
            <br />
            <Address address={responsible.address} />
          </p>
      </Section>

      <Section title="Quellen und Bilder">
        <p>
          Jeder Eintrag nennt die Quellen, auf die er sich stützt. Urheber und
          Lizenzen der Bilder stehen auf der Seite{' '}
          <Link
            to="/$locale/credits"
            params={{ locale }}
            className="font-semibold text-accent-text underline-offset-2 hover:underline"
          >
            Bildnachweise
          </Link>
          .
        </p>
      </Section>
    </article>
  );
}

export function PrivacyPage() {
  const { operator, hosting, privacyAsOf } = LEGAL;
  const tiles = tileConfig(import.meta.env);
  let tileHost: string | null = null;
  if (tiles) {
    try {
      tileHost = new URL(tiles.url.replace(/\{[^}]+\}/g, 'x')).host;
    } catch {
      tileHost = tiles.url;
    }
  }

  return (
    <article className="flex max-w-3xl flex-col gap-10">
      <PageHeader title="Datenschutzerklärung" />
      <GermanOnlyNote />
      <Missing />

      <Section title="Verantwortlicher">
                  <p>
            {operator.name}
            <br />
            <Address address={operator.address} />
            <br />
            E-Mail: <a href={`mailto:${operator.email}`}>{operator.email}</a>
          </p>
      </Section>

      <Section title="Das Wichtigste vorab">
        <p>
          Diese Website setzt keine Cookies, verwendet keine Analyse- oder
          Tracking-Werkzeuge und blendet keine Werbung ein. Alle Bestandteile der
          Seite — Programmcode (JavaScript), Gestaltung (CSS), Schriften, Bilder
          und die Kartengrundlage — werden vom eigenen Server ausgeliefert; beim
          Aufruf wird nichts von fremden Servern nachgeladen
          {tileHost ? ', mit Ausnahme der Kartenkacheln (siehe unten)' : ''}.
        </p>
      </Section>

      <Section title="Hosting und Zugriffsdaten">
        <p>
          Wenn Sie diese Website aufrufen, überträgt Ihr Browser technisch
          notwendige Daten an den Server: Ihre IP-Adresse, Datum und Uhrzeit, die
          aufgerufene Adresse und die Kennung Ihres Browsers. Ohne diese Daten
          kann die Seite nicht ausgeliefert werden.
        </p>
        <p>
          Die Anwendung selbst schreibt keine Zugriffsprotokolle. Um den Dienst
          vor Überlastung zu schützen, zählt sie Anfragen je IP-Adresse; diese
          Zählung liegt nur im Arbeitsspeicher und verfällt nach einer Minute.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse
          an einem sicheren und funktionsfähigen Angebot).
        </p>
                  <p>
            Die Website wird {hosting.serverLocation} betrieben, bei {hosting.name},{' '}
            {hosting.address}. Mit
            dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung nach Art. 28
            DSGVO. Näheres in dessen{' '}
            <a
              href={hosting.privacyUrl}
              rel="noreferrer"
              className="font-semibold text-accent-text underline-offset-2 hover:underline"
            >
              Datenschutzhinweisen
            </a>
            .
          </p>
      </Section>

      <Section title="Speicherung im Browser">
        <p>
          Wenn Sie zwischen hellem und dunklem Erscheinungsbild wählen, merkt sich
          Ihr Browser diese Wahl im lokalen Speicher (localStorage). Sie wird
          nicht an den Server übertragen. Das ist für die von Ihnen gewünschte
          Funktion erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Sie können den
          Eintrag jederzeit in den Einstellungen Ihres Browsers löschen.
        </p>
        {CONTRIBUTIONS_ENABLED ? (
          <p>
            Wer sich als Mitwirkender anmeldet, erhält einen Anmeldeschlüssel, der
            ebenfalls im lokalen Speicher liegt und bei jeder Anfrage an den
            Server mitgeschickt wird. Er wird beim Abmelden gelöscht. Eingereichte
            Vorschläge werden zusammen mit der E-Mail-Adresse gespeichert, um sie
            prüfen und zuordnen zu können (Art. 6 Abs. 1 lit. b DSGVO).
          </p>
        ) : null}
      </Section>

      {tileHost ? (
        <Section title="Kartenkacheln">
          <p>
            Für die Detailansicht der Karte lädt Ihr Browser Kartenkacheln von{' '}
            {tileHost}. Dabei erhält dieser Anbieter Ihre IP-Adresse.
          </p>
        </Section>
      ) : null}

      <Section title="Links zu anderen Websites">
        <p>
          Einträge verweisen auf ihre Quellen, etwa auf Seiten des Heiligen
          Stuhls oder auf Wikimedia Commons. Diese Seiten werden erst geladen,
          wenn Sie einen solchen Link anklicken; dann gilt die
          Datenschutzerklärung des jeweiligen Anbieters.
        </p>
      </Section>

      <Section title="Ihre Rechte">
        <p>
          Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung
          (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18),
          Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Wenden Sie
          sich dafür an die oben genannte Adresse. Außerdem können Sie sich bei
          einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO).
        </p>
      </Section>

      <p className="text-sm text-muted">
        Stand: {new Date(`${privacyAsOf}T12:00:00Z`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}
      </p>
    </article>
  );
}
