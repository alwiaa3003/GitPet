import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeXml, renderPetWidget, renderUnavailableWidget } from "../src/lib/widget/render.js";

const baseCard = {
  login: "octo-dev",
  petName: "Mochi",
  stageId: "teen",
  stageName: "Teen",
  expression: "happy",
  accessory: "scarf",
  level: 7,
  currentStreak: 12,
  totalContributions: 1234,
  message: "Coded today — Mochi is happy!",
};

function assertWellFormedSvg(svg) {
  assert.ok(svg.startsWith("<svg xmlns=\"http://www.w3.org/2000/svg\""), "starts with an SVG root");
  assert.ok(svg.endsWith("</svg>"));
  // Balanced, script-free markup.
  assert.ok(!/<script/i.test(svg), "no script tags");
  assert.ok(!/<foreignObject/i.test(svg), "no foreignObject");
  // Only inside tags: escaped text may legitimately contain the words "onload=".
  assert.ok(!/<[^>]*\son[a-z]+=/i.test(svg), "no event handler attributes");
  assert.ok(!/href=/i.test(svg), "no links or external references");
  const opens = (svg.match(/<(?!\/)[a-zA-Z][^>]*[^/]>/g) ?? []).filter((t) => !t.startsWith("<rect") && !t.startsWith("<circle")).length;
  const closes = (svg.match(/<\/[a-zA-Z]+>/g) ?? []).length;
  assert.equal(opens, closes, "every non-self-closing tag is closed");
}

describe("README widget SVG", () => {
  it("renders a valid, script-free SVG", () => {
    assertWellFormedSvg(renderPetWidget(baseCard));
  });

  it("shows the pet stage, level and streak", () => {
    const svg = renderPetWidget(baseCard);
    assert.match(svg, /Teen · Level 7/);
    assert.match(svg, /12-day streak/);
    assert.match(svg, /1,234 contributions/);
    assert.match(svg, />Mochi</);
  });

  it("hides the streak and total when the owner opts out", () => {
    const svg = renderPetWidget({ ...baseCard, currentStreak: null, totalContributions: null });
    assert.doesNotMatch(svg, /day streak/);
    assert.doesNotMatch(svg, /contributions</);
  });

  it("escapes user-controlled text", () => {
    const svg = renderPetWidget({
      ...baseCard,
      petName: `<script>alert(1)</script>`,
      login: `x" onload="alert(1)`,
      message: `</text><script>alert("hi")</script>`,
    });
    assertWellFormedSvg(svg);
    assert.match(svg, /&lt;script&gt;/);
    assert.doesNotMatch(svg, /onload="/);
  });

  it("escapes all XML special characters", () => {
    assert.equal(escapeXml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });

  it("ignores unknown themes and coerces numbers", () => {
    const svg = renderPetWidget({ ...baseCard, currentStreak: "12<b>", level: "x" }, { theme: "neon" });
    assert.match(svg, /0-day streak|12-day streak/);
    assert.match(svg, /Level 1/);
    assert.match(svg, /#fffaf1/, "falls back to the light theme");
  });

  it("supports a dark theme", () => {
    assert.match(renderPetWidget(baseCard, { theme: "dark" }), /#2a221d/);
  });

  it("renders every stage", () => {
    for (const stageId of ["egg", "baby", "teen", "adult", "legendary", "mythical"]) {
      assertWellFormedSvg(renderPetWidget({ ...baseCard, stageId }));
    }
  });

  it("renders a neutral card for private or unknown pets", () => {
    const svg = renderUnavailableWidget();
    assertWellFormedSvg(svg);
    assert.match(svg, /This GitPet is hiding/);
  });
});
