// OpenWalley pictograms share a 24-unit grid and rounded, 1.65-unit strokes.
const categoryPaths = {
  Groceries: 'M3 10h18l-2.4 10H5.4L3 10z M7 10l4-7 M17 10l-4-7 M9 13v4 M15 13v4',
  Restaurants: 'M4 3v5a3 3 0 0 0 6 0V3 M7 3v18 M19 21V3c-3 1-5 5-5 10h5',
  'Train fare': 'M8 3h8a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M5 11h14 M12 4v7 M8 15h1 M15 15h1 M9 18l-3 4 M15 18l3 4 M8 20h8',
  'Bus fare': 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 12h18 M12 5v7 M6 15h2 M16 15h2 M5 18v3h2v-3 M17 18v3h2v-3',
  Housing: 'M2.5 11.5L12 3l9.5 8.5 M5 10v11h14V10 M10 21v-7h4v7',
  Shopping: 'M5 8h14l1 13H4L5 8z M9 10V6a3 3 0 0 1 6 0v4',
  Other: 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z'
};
function categoryIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({
    viewBox:'0 0 24 24', width:'22', height:'22', fill:'none', stroke:'currentColor',
    'stroke-width':'1.65', 'stroke-linecap':'round', 'stroke-linejoin':'round', 'aria-hidden':'true'
  })) svg.setAttribute(key, value);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', categoryPaths[name] || categoryPaths.Other);
  svg.append(path);
  return svg;
}
function showCategory(element, name) {
  element.classList.add('category-label');
  element.replaceChildren(categoryIcon(name), document.createTextNode(name));
}
