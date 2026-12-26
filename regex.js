onmessage = ({ data: [s, p] }) => {
  try {
    postMessage(
      Array.from(s.matchAll(new RegExp(p, "g")), (m) => m[0]).join("\n"),
    );
  } catch (e) {
    postMessage(e.message);
  }
};
