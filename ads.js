import { ads } from "./settings";
export function configureAds() {
  if (!/^ca-pub-\d{16}$/.test(ads.publisher)) return;
  window.addEventListener("jarvis-ad-consent", (e) => {
    if (e.detail !== true || document.getElementById("adsense")) return;
    let wide = matchMedia("(min-width:1051px)").matches,
      slot = wide ? ads.rail : ads.inline;
    if (!/^\d+$/.test(slot)) return;
    let container = document.querySelector(wide ? "aside .ad" : "main > .ad");
    if (!container) return;
    container.hidden = false;
    let unit = document.createElement("ins");
    unit.className = "adsbygoogle";
    unit.style.display = "block";
    Object.assign(unit.dataset, {
      adClient: ads.publisher,
      adSlot: slot,
      adFormat: wide ? "rectangle" : "horizontal",
      fullWidthResponsive: "true",
    });
    container.textContent = "Advertisement";
    container.append(unit);
    let tag = document.createElement("script");
    tag.id = "adsense";
    tag.async = true;
    tag.crossOrigin = "anonymous";
    tag.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
      ads.publisher;
    document.head.append(tag);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
}
