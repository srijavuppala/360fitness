import { bodyMapParts } from "../../../../mobile/src/domain/workout-body-map";
import {
  bodyAreas,
  focusLabel,
  routineFocus,
} from "../../../../mobile/src/domain/workout-focus";

export function ExerciseFocus({ name }: { name: string }) {
  return <p className="workout-focus-label">Targets: {focusLabel({ name })}</p>;
}
export function RoutineFocus({
  exercises,
  diagram = false,
}: {
  exercises: readonly { name: string }[];
  diagram?: boolean;
}) {
  const focus = routineFocus(exercises);
  if (!diagram)
    return (
      <p className="workout-focus-label">
        Focus: {focus.summary}
        {focus.unspecified && focus.areas.length
          ? " · Some targets unspecified"
          : ""}
      </p>
    );
  return (
    <section className="workout-focus-panel">
      <div>
        <h3>Where you’ll focus</h3>
        <p className="workout-focus-label">{focus.summary}</p>
      </div>
      {focus.areas.length ? (
        <>
          <div className="workout-focus-figures" aria-hidden="true">
            {(["front", "back"] as const).map((side) => (
              <div key={side}>
                <svg viewBox="0 0 120 240" width="100" height="200">
                  <circle cx="60" cy="21" r="15" fill="#DDE2D7" />
                  {bodyMapParts
                    .filter((part) => !part.side || part.side === side)
                    .map((part, i) => (
                      <path
                        key={i}
                        d={part.d}
                        fill={
                          part.area && focus.areas.includes(part.area)
                            ? "var(--green)"
                            : "#DDE2D7"
                        }
                        stroke="#F8FAF3"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    ))}
                </svg>
                <span>{side === "front" ? "Front" : "Back"}</span>
              </div>
            ))}
          </div>
          <ul className="workout-focus-chips" aria-label="Target areas">
            {focus.areas.map((area) => (
              <li key={area}>{bodyAreas[area]}</li>
            ))}
          </ul>
          <p className="muted small-copy">
            Green shows the focus areas. A simple guide, not an intensity
            rating.
          </p>
        </>
      ) : null}
      {focus.unspecified ? (
        <p className="muted small-copy">
          {focus.unspecified}{" "}
          {focus.unspecified === 1 ? "exercise has" : "exercises have"} no
          specific target listed. Use a recognized movement name to show its
          focus.
        </p>
      ) : null}
    </section>
  );
}
