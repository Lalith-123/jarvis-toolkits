import * as m from "mathjs";
self.onmessage = ({ data: { s, mode, deg, ans } }) => {
  try {
    if (
      s.length > 500 ||
      /[:;="{}'\n]|\b(import|evaluate|parse|createUnit|simplify|derivative|resolve|zeros|ones|range|resize|identity|repeat|reviver|config)\b/i.test(
        s,
      )
    )
      throw Error("Use a shorter mathematical expression.");
    let scope = { ans, x: 0 };
    if (deg)
      for (let f of ["sin", "cos", "tan"])
        scope[f] = (x) => Math[f]((x * Math.PI) / 180);
    if (deg && mode === "Calculator")
      for (const f of ["asin", "acos", "atan"])
        scope[f] = (x) => (Math[f](x) * 180) / Math.PI;
    if (mode === "Plot") {
      let f = m.compile(s);
      postMessage(
        Array.from({ length: 601 }, (_, i) =>
          Number(f.evaluate({ ...scope, x: i / 30 - 10 })),
        ),
      );
      return;
    }
    if (mode === "Derivative") {
      postMessage(m.derivative(s, "x").toString());
      return;
    }
    if (mode === "Integral") {
      let f = m.compile(s),
        sum = 0;
      for (let i = 0; i < 1000; i++)
        sum += Number(f.evaluate({ x: (i + 0.5) / 1000 })) / 1000;
      postMessage(String(sum));
      return;
    }
    let r = m.evaluate(s, scope);
    postMessage({
      value: m.format(r, { precision: 13 }),
      fraction:
        typeof r === "number" && Number.isFinite(r)
          ? m.format(m.fraction(r), { fraction: "ratio" })
          : "",
      ans: typeof r === "number" ? r : 0,
    });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
