// All marks use a 24-unit grid. The adjacent text supplies the accessible name.
const drawings = {
  home:'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  sample:'M3 5h18v14H3z M7 5v14M17 5v14M3 10h4m-4 4h4m10-4h4m-4 4h4M10.5 9l4 3-4 3z',
  reset:'M3 5v6h6M3.5 11a8.6 8.6 0 1 1 2.3 7',
  next:'M4 12h16m-6-6 6 6-6 6',
  back:'M20 12H4m6 6-6-6 6-6',
  check:'m5 12 4 4L19 6',
  plus:'M4 12h16M12 4v16',
  folder:'M3 7V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v2H3v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-9M3 7v3',
  file:'M14 3H5v18h14V8l-5-5v5h5M8 12h8m-8 4h6',
  write:'M20 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6M9 15l1-4L18 3l3 3-8 8zM16 5l3 3',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',
  down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  spark:'M10 3Q10 11 2 13Q10 14 10 22Q11 14 19 13Q11 11 10 3ZM19 2v6m-3-3h6',
  launch:'M9 9c3-5 7-6 12-6 0 5-1 9-6 12l-4 2-4-4zM9 9H5l-3 4h5M15 15v4l-4 3v-5m-5 1-3 3m11-13a1.6 1.6 0 1 0 2.3 2.3A1.6 1.6 0 0 0 14 8Z',
  tag:'M3 3h9l10 10-9 9L3 12zM8 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3',
  shop:'M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M9 10l1-6m5 6-1-6m-4 16v-4h4v4',
  box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10m-5-17 9 5v4',
  brand:'M3 10h5l12-6v16L8 14H3zM8 10v4m-3 0 2 7h4l-2-6',
  dots:'M3 5h18v14H3zM7 12h.1m4.9 0h.1m4.9 0h.1',
  video:'M3 5h13v14H3zm13 5 6-4v12l-6-4',
  edit:'m5 15 12-12 4 4L9 19l-5 1zM14 6l4 4'
};
export function icon(name) {
  const make=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const svg=make('svg'),path=make('path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','icon');
  path.setAttribute('d',drawings[name]);
  svg.append(path);
  return svg;
}
