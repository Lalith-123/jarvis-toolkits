onmessage=({data:[s,a]})=>{try{postMessage(Array.from(s.matchAll(new RegExp(a,"g")),e=>e[0]).join(`
`))}catch(e){postMessage(e.message)}};
