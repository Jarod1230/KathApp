import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { RecognitionView } from "@kathapp/shared";
import { RecognitionHistory } from "../../src/components/RecognitionHistory";
import { StandingBadge } from "../../src/components/StandingBadge";
import "../../src/i18n";

/** Synthetic values only; nothing here is a real decision or source. */
function recognition(over: Partial<RecognitionView>): RecognitionView {
  return {
    id: "r1",
    track: "other",
    standing: "approved",
    determination: null,
    decidedOn: null,
    authority: null,
    explanation: null,
    determinationTranslation: null,
    authorityLevel: null,
    citation: {
      id: "c1",
      sourceId: "s1",
      locus: "p. 1 (stub)",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      sourceTitle: "Stub source",
    },
    ...over,
  };
}

describe("StandingBadge", () => {
  afterEach(cleanup);

  it("shows unknown for a missing standing", () => {
    render(<StandingBadge standing={null} />);
    expect(screen.getByTestId("standing").getAttribute("data-standing")).toBe(
      "unknown",
    );
  });

  it("shows the verbatim determination beside the simplified label", () => {
    render(<StandingBadge standing="cautioned" determination="stub formula" />);
    const badge = screen.getByTestId("standing");
    expect(badge.textContent).toContain("Mit Vorbehalt");
    expect(badge.textContent).toContain("stub formula");
  });
});

describe("StandingBadge approval level (ADR 0011)", () => {
  afterEach(cleanup);

  it("names who approved it", () => {
    render(<StandingBadge standing="approved" level="diocesan" />);
    const badge = screen.getByTestId("standing");
    expect(badge.textContent).toContain("Anerkannt");
    expect(badge.textContent).toContain("Nur Bischof");
    expect(badge.querySelector(".approval-icon--diocesan")).not.toBeNull();
    expect(badge.getAttribute("data-level")).toBe("diocesan");
  });

  it("never shows a level on anything but an approval", () => {
    render(<StandingBadge standing="cautioned" level="holy_see" />);
    const badge = screen.getByTestId("standing");
    expect(badge.textContent).not.toContain("Vatikan");
    expect(badge.getAttribute("data-level")).toBeNull();
  });
});

describe("RecognitionHistory", () => {
  afterEach(cleanup);

  it("says there is no sourced decision when the list is empty", () => {
    render(
      <RecognitionHistory
        recognitions={[]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.getByTestId("standing").getAttribute("data-standing")).toBe(
      "unknown",
    );
    expect(
      screen.getByText("Keine belegte kirchliche Entscheidung erfasst."),
    ).toBeTruthy();
  });

  it("takes the first entry as the current standing and keeps the rest as history", () => {
    render(
      <RecognitionHistory
        recognitions={[
          recognition({ id: "new", standing: "not_approved" }),
          recognition({ id: "old", standing: "under_examination" }),
        ]}
        sourceLink={(r) => <a href={`#${r.id}`}>{r.citation.sourceTitle}</a>}
      />,
    );

    const badges = screen.getAllByTestId("standing");
    expect(badges[0].getAttribute("data-standing")).toBe("not_approved");
    expect(badges.map((b) => b.getAttribute("data-standing"))).toContain(
      "under_examination",
    );
    // ADR 0012: the steps read in the order they happened, the current last.
    const items = screen.getAllByRole("listitem");
    expect(items[0].getAttribute("data-current")).toBe("false");
    expect(items[1].getAttribute("data-current")).toBe("true");
  });

  it("always shows the source of every entry", () => {
    render(
      <RecognitionHistory
        recognitions={[recognition({ id: "a" }), recognition({ id: "b" })]}
        sourceLink={(r) => <a href={`#${r.id}`}>source-{r.id}</a>}
      />,
    );
    expect(screen.getByText("source-a")).toBeTruthy();
    expect(screen.getByText("source-b")).toBeTruthy();
  });

  it("derives the level of the current approval from its track and authority", () => {
    render(
      <RecognitionHistory
        recognitions={[
          recognition({
            id: "new",
            track: "cause_of_saints",
            authorityLevel: null,
          }),
          recognition({ id: "old", authorityLevel: "diocesan" }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(
      screen.getAllByTestId("standing")[0].getAttribute("data-level"),
    ).toBe("cause_of_saints");
    expect(screen.getByText("Ortsbischof")).toBeTruthy();
  });

  it("always carries the simplification note", () => {
    render(
      <RecognitionHistory
        recognitions={[recognition({})]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.getByText(/Vereinfachte Einordnung/)).toBeTruthy();
  });

  it("explains the current standing and every step in plain words (ADR 0012)", () => {
    render(
      <RecognitionHistory
        recognitions={[
          recognition({
            id: "new",
            explanation: "Stub-Erklärung neu",
            authorityLevel: "diocesan",
          }),
          recognition({ id: "old", explanation: "Stub-Erklärung alt" }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    // The summary says who approved it in general words; the step says what happened.
    expect(screen.getByTestId("standing-summary").textContent).toContain(
      "Vom Ortsbischof anerkannt",
    );
    expect(screen.getAllByText("Stub-Erklärung neu")).toHaveLength(1);
    const items = screen.getAllByRole("listitem");
    expect(items[0].textContent).toContain("Stub-Erklärung alt");
    expect(items[1].textContent).toContain("Stub-Erklärung neu");
  });

  it("writes dates out and names the language of the quote", () => {
    render(
      <RecognitionHistory
        recognitions={[
          recognition({
            decidedOn: "1999-03-07",
            citation: {
              ...recognition({}).citation,
              excerpt: "stub excerpt",
              source: {
                id: "s1",
                language: "fr",
                author: null,
                year: null,
                shelfmark: null,
                url: null,
                status: "published",
              },
            },
          }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.getByText("7. März 1999")).toBeTruthy();
    expect(
      screen.getByText(/Zitat aus der Quelle \(Französisch\)/),
    ).toBeTruthy();
    expect(screen.getByText("stub excerpt").getAttribute("lang")).toBe("fr");
  });

  it("prints a decision formula only when the quote does not already contain it", () => {
    const base = recognition({}).citation;
    const { unmount } = render(
      <RecognitionHistory
        recognitions={[
          recognition({
            determination: "Stub formula",
            citation: { ...base, excerpt: "the stub   formula was granted" },
          }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.queryByText("Formel der Entscheidung:")).toBeNull();
    unmount();

    render(
      <RecognitionHistory
        recognitions={[
          recognition({
            determination: "Stub formula",
            citation: { ...base, excerpt: "other words" },
          }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.getByText("Formel der Entscheidung:")).toBeTruthy();
    expect(screen.getByText("„Stub formula“")).toBeTruthy();
  });

  it("shows a quote translation, marked as such, under the original", () => {
    const base = recognition({}).citation;
    render(
      <RecognitionHistory
        recognitions={[
          recognition({
            determination: "stub formula",
            determinationTranslation: "Stub-Formel übersetzt",
            citation: {
              ...base,
              excerpt: "other stub words",
              excerptTranslation: "Stub-Zitat übersetzt",
            },
          }),
        ]}
        sourceLink={() => <a href="#x">x</a>}
      />,
    );
    expect(screen.getByTestId("excerpt-translation").textContent).toBe(
      "Übersetzung (sinngemäß): Stub-Zitat übersetzt",
    );
    expect(
      screen.getByText("Übersetzung (sinngemäß): Stub-Formel übersetzt"),
    ).toBeTruthy();
  });
});
