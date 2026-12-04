export function authModeFromSearch(search) {
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  return params.has("login") ? "login" : "register";
}
