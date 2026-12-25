/* Page-level lexical retrieval, shared by the offline exhibit and its Node checks. */
(function (root) {
  "use strict";

  const ignore = new Set(("a an actually many and are as at be by did do does for from had has have how i in is it me " +
    "of on or our please show shows that the their this to us was were what when where which who with").split(" "));

  // Only explicit operational equivalents expand a query. Quantities and identifiers stay literal.
  const groups = [
    ["signed","sign","signature","signatures","signing"], ["count","counts","counted"],
    ["short", "shortage", "shortages", "shortfall", "shortfalls", "missing", "underreceived"],
    ["shipment", "shipments", "shipped", "shipping", "delivery", "deliveries", "delivered"],
    ["arrive","arrived","arriving","receive", "received", "receiving", "receipt", "receipts"],
    ["replace", "replacement", "replacements", "replaced", "reship", "reshipped"],
    ["credit", "credited", "credits"],
    ["bottle", "bottles"], ["carton", "cartons"], ["case", "cases"], ["unit", "units"]
  ];
  const aliases = new Map();
  for (const group of groups) for (const word of group) aliases.set(word, group[0]);

  function normalized(value) {
    return String(value == null ? "" : value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[\u2010-\u2015]/g, "-");
  }

  // Keep codes intact, including PO-0427, PO 0427, and PO#0427. Preserve leading zeroes.
  function words(value) {
    const text = normalized(value).replace(/\bpo[\s#-]*(\d+[a-z]?)\b/g, "po-$1");
    return text.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
  }

  function key(word) { return aliases.get(word) || word; }
  function canon(value) { return new Set(words(value).map(key)); }
  function isCode(word) { return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(word) && /\d/.test(word); }
  function filterValue(value) {
    const str = normalized(value).trim();
    return str === "all" ? "" : str;
  }
  function orderKey(value) { return words(value).join(" "); }

  // Separate dates from quantities. An explicit "on" date constrains matching pages.
  function parseDate(query) {
    const dates=[];
    const text=String(query??'').replace(/\b(on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/gi,(_,on,m,d,y)=>{
      const month=1+'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m.slice(0,3).toLowerCase());
      dates.push((y||'2026')+'-'+String(month).padStart(2,'0')+'-'+d.padStart(2,'0'));
      return ' ';
    });
    return {text,date:dates[0]||'',multiple:new Set(dates).size>1};
  }
  function create(pages) {
    const counts = new Map();
    const indexed = pages.map(page => {
      const lines = page.lines.map((line, index) => {
        const tokens = words(line.text);
        return { index, tokens, terms: new Set(tokens.map(key)), content: tokens.filter(term => !ignore.has(term)) };
      });
      const title = canon(page.title);
      const kind = canon(page.kind);
      const metadata = canon([page.docId, page.date, page.order].join(" "));
      const terms = new Set([...title, ...kind, ...metadata]);
      for (const line of lines) for (const term of line.terms) terms.add(term);
      for (const term of terms) counts.set(term, (counts.get(term) || 0) + 1);
      return { page, lines, terms, title, kind, metadata, identity: canon(page.docId), order: orderKey(page.order) };
    });

    function search(query, filters = {}) {
      const parsed = parseDate(query);
      if(parsed.multiple)return [];
      const raw = words(parsed.text);
      const requested = new Map();
      for (const term of raw) if (!ignore.has(term)) requested.set(key(term), term);
      const terms = [...requested.keys()];
      const browse = !parsed.text.trim() || (parsed.date && !terms.length);
      if (!browse && !terms.length) return [];
      const codes = terms.filter(isCode);
      const orderCodes = codes.filter(term => /^po-\d/.test(term));
      const quantities = terms.filter(term => /^\d+$/.test(term));
      const descriptive = terms.filter(term => !isCode(term));
      const order = orderKey(filterValue(filters.order));
      const kind = filterValue(filters.kind);
      const asOf = filterValue(filters.asOf);
      const weights = new Map(terms.map(term =>
        [term, 1 + Math.log((indexed.length + 1) / ((counts.get(term) || 0) + 1))]));
      const phrase = terms.join(" ");
      const sequence = raw.filter(term => !ignore.has(term));
      const adjacent = sequence.slice(1).map((word, i) => sequence[i] + " " + word);
      const hits = [];
      for (const item of indexed) {
        const page = item.page;
        if (parsed.date && page.date!==parsed.date) continue;
        if (order && item.order !== order) continue;
        if (kind && normalized(page.kind).trim() !== kind) continue;
        if (asOf && (!page.date || page.date > asOf)) continue;
        // An explicitly named order is a constraint, even when another order mentions it in passing.
        if (orderCodes.some(code => code !== item.order)) continue;
        if (codes.some(code => !item.terms.has(code)) || quantities.some(n => !item.terms.has(n))) continue;
        const matched = terms.filter(term => item.terms.has(term));
        const matchedDescriptions = descriptive.filter(term => item.terms.has(term));
        if (!browse && (!matched.length || matchedDescriptions.length < Math.ceil(descriptive.length * 0.6))) continue;
        let score = 0;
        for (const term of matched) {
          const fieldBonus = (item.title.has(term) ? 1.4 : 0) + (item.kind.has(term) ? 0.35 : 0)
            + (isCode(term) && item.metadata.has(term) ? 1 : 0) + (isCode(term) && item.identity.has(term) ? 4 : 0);
          score += weights.get(term) * (1 + fieldBonus);
        }
        const lineHits = [];
        const pagePairs = new Set();
        let bestWindow = 0;
        for (const line of item.lines) {
          const here = matched.filter(term => line.terms.has(term));
          if (!here.length) continue;
          const exact = here.filter(term => line.tokens.includes(requested.get(term))).length;
          const lineWords = line.content.map(key);
          const literal = " " + line.content.join(" ") + " ";
          const pairs = adjacent.filter(pair => literal.includes(" " + pair + " "));
          for (const pair of pairs) pagePairs.add(pair);
          // A heading, an item label, and its values often occupy adjacent source lines.
          const next = item.lines[line.index + 1];
          const inWindow = next ? matched.filter(term => line.terms.has(term) || next.terms.has(term)).length : here.length;
          bestWindow = Math.max(bestWindow, inWindow);
          const containsPhrase = terms.length > 1 && (" " + lineWords.join(" ") + " ").includes(" " + phrase + " ");
          const strength = here.reduce((sum, term) => sum + weights.get(term), 0)
            + here.length * here.length * 0.45 + exact * 0.25 + pairs.length * 1.1 + (containsPhrase ? 1.5 : 0)
            + (descriptive.length && line.tokens.some(term => /^\d+$/.test(term)) ? 0.22 : 0);
          lineHits.push({ index: line.index, strength });
        }
        lineHits.sort((a, b) => b.strength - a.strength || a.index - b.index);
        score += (lineHits.length ? lineHits[0].strength : 0) + pagePairs.size * 2 + bestWindow * bestWindow * 0.35;
        const matchedTerms = [...new Set(matched.map(term => requested.get(term)))];
        const lineIndexes = lineHits.map(line => line.index);
        // Prefer a signed page for a receipt question only after PO, date and quantity checks.
        const receiptIntent = terms.includes("signed") || terms.includes("dock") ||
          (terms.includes("arrive") && (terms.includes("carton") || terms.includes("count")));
        if (receiptIntent && /signed dock count/i.test(page.pageTitle)) score += 60;
        hits.push({ id: page.id, score, matchedTerms, lineIndexes, snippetLine: lineIndexes[0] ?? (item.lines.length ? 0 : -1) });
      }
      return hits.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }
    return { search };
  }
  const api = { create, parseDate };
  root.SearchIndex = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
