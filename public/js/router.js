export function getRoute() {
  const hash = window.location.hash || "#/";
  const path = hash.replace(/^#/, "");
  return path.startsWith("/") ? path : `/${path}`;
}

export function navigate(route) {
  window.location.hash = `#${route}`;
}
