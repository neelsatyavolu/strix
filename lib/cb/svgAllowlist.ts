// The SVG parts College Board graphs are drawn with, for the sanitizer in
// normalize.ts. Leaving one out changes the graph: without stroke-dasharray or
// marker-*, for example, every line in a line graph looks the same.

// CB sends some graphs with names in lowercase ("viewbox"). Browsers accept both.
const withLowercase = (names: string[]) => [...new Set([...names, ...names.map((n) => n.toLowerCase())])];

const TAGS = ["svg","g","path","rect","circle","ellipse","line","polygon","polyline","text","tspan","defs","use","symbol","marker","title","desc","clipPath","pattern","linearGradient","radialGradient","stop"];

const DRAWING = ["fill","fill-opacity","fill-rule","stroke","stroke-width","stroke-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","opacity","transform","clip-path","marker-start","marker-mid","marker-end","font-size","font-family","font-weight","font-style","text-anchor","dominant-baseline"];

const ATTRIBUTES: Record<string, string[]> = {
  ...Object.fromEntries(TAGS.map((tag) => [tag, DRAWING])),
  svg: withLowercase([...DRAWING, "xmlns","xmlns:xlink","version","viewBox","width","height","preserveAspectRatio","role","aria-label"]),
  path: [...DRAWING, "d"],
  rect: [...DRAWING, "x","y","width","height","rx","ry"],
  circle: [...DRAWING, "cx","cy","r"],
  ellipse: [...DRAWING, "cx","cy","rx","ry"],
  line: [...DRAWING, "x1","y1","x2","y2"],
  polygon: [...DRAWING, "points"],
  polyline: [...DRAWING, "points"],
  text: [...DRAWING, "x","y","dx","dy"],
  tspan: [...DRAWING, "x","y","dx","dy"],
  use: [...DRAWING, "href","xlink:href","x","y","width","height"],
  marker: withLowercase([...DRAWING, "id","viewBox","refX","refY","markerWidth","markerHeight","markerUnits","orient"]),
  pattern: withLowercase([...DRAWING, "id","x","y","width","height","patternUnits","patternContentUnits","patternTransform","viewBox"]),
  stop: ["offset","stop-color","stop-opacity"],
  linearGradient: withLowercase(["id","x1","y1","x2","y2","gradientUnits","gradientTransform"]),
  radialGradient: withLowercase(["id","cx","cy","r","fx","fy","gradientUnits"]),
  clipPath: withLowercase(["id","clipPathUnits","transform"]),
};

export const SVG_TAGS = withLowercase(TAGS);

export const SVG_ATTRIBUTES: Record<string, string[]> = Object.fromEntries(
  Object.entries(ATTRIBUTES).flatMap(([tag, names]) => [[tag, names], [tag.toLowerCase(), names]]),
);
