import { forms } from "../forms";
import { tabs, box, field, show, n, v, fmt, line, run } from "../ui";
export default function ({ features, id }, i) {
  tabs(
    features,
    (m) => {
      let [labels, fn] = forms[id][4][m],
        grid = box("fields"),
        inputs = labels.split(",").map((l, j) => {
          let [s, x = 5] = l.split("=");
          return field("a" + j, s, x, "number", grid);
        });
      function calc() {
        if (inputs.some((a) => !a.value)) return show("Complete each field.");
        let vals = inputs.map((a) => +a.value);
        if (
          id === "geometry" &&
          m !== "Coordinates" &&
          vals.some((x) => x <= 0)
        )
          return show("Use positive dimensions.");
        show(
          Object.entries(fn(...vals))
            .map(([k, x]) => k + "   " + fmt(x))
            .join("\n"),
        );
      }
      inputs.forEach((a) => (a.oninput = calc));
      run("Calculate", calc);
      calc();
      if (
        [
          "fitness",
          "investment",
          "loan",
          "electronics",
          "pricing",
          "home",
          "physics",
        ].includes(id)
      )
        line(
          "Illustrative estimates only. Check assumptions and units before making decisions.",
        );
      window.handle = (s) => {
        let a = s.match(/-?\d+(?:\.\d+)?/g);
        if (!a || a.length !== inputs.length) return false;
        inputs.forEach((x, j) => (x.value = a[j]));
        calc();
        return true;
      };
    },
    i,
  );
}
