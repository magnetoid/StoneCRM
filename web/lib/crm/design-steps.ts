// The owner's design process: every monument design moves through these six steps, in this order.
// The Designs page shows them, with the jobs at each step.

export type DesignStep = { title: string; detail: string };

export const DESIGN_STEPS: readonly DesignStep[] = [
  {
    title: "Customer consultation and initial concept",
    detail:
      "The customer may already know the design or stone. They can view stones, share reference photos or work it out with the office; where it helps, the team makes a concept with an AI image tool.",
  },
  {
    title: "Initial SketchUp design",
    detail: "The team draws the first design in SketchUp and sends it to the customer for review.",
  },
  {
    title: "Contract signed",
    detail: "The customer signs to lock in the price and the agreed design, before the site visit.",
  },
  {
    title: "On-site measurements and footing assessment",
    detail: "The team measures the site and decides whether footings are needed.",
  },
  {
    title: "Final detailed layout",
    detail:
      "The SketchUp design is updated with the site measurements: dimensions, scale and any footings.",
  },
  {
    title: "Final customer sign-off",
    detail: "The customer approves and signs off the final detailed design.",
  },
];
