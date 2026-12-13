import { parse } from "./vendor/borna-html.js";

export const portalOrigin = "http://borna.wan.local";

function isPortalEndpoint(value, path) {
  try { return new URL(value, portalOrigin).href === portalOrigin + path; }
  catch { return false; }
}

function* elementsOf(root) {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (node.tagName) yield node;
    for (let index = (node.childNodes?.length ?? 0) - 1; index >= 0; index--) {
      pending.push(node.childNodes[index]);
    }
  }
}

const attribute = (element, name) => element.attrs.find(item => item.name === name)?.value;
const isHtml = (element) => element.namespaceURI === "http://www.w3.org/1999/xhtml";

function hasPortalMarker(body) {
  const text = [];
  const pending = [body];
  while (pending.length) {
    const node = pending.pop();
    if (node.nodeName === "#text") text.push(node.value);
    if (node.tagName === "script" || node.tagName === "style") continue;
    for (let index = (node.childNodes?.length ?? 0) - 1; index >= 0; index--) {
      pending.push(node.childNodes[index]);
    }
  }
  return text.join("").includes("MikroTik RouterOS");
}

export function classifyPortal(html) {
  const doc = parse(html);
  let body;
  let loginForm;
  for (const element of elementsOf(doc)) {
    if (!isHtml(element)) continue;
    if (element.tagName === "body") body = element;
    if (element.tagName === "a" && isPortalEndpoint(attribute(element, "href"), "/logout")) return "online";
    if (element.tagName !== "form") continue;
    if (isPortalEndpoint(attribute(element, "action"), "/logout")) return "online";
    if (!loginForm && attribute(element, "name") === "login") loginForm = element;
  }
  if (!body || !loginForm || attribute(loginForm, "method")?.toLowerCase() !== "post" ||
      !isPortalEndpoint(attribute(loginForm, "action"), "/login") ||
      attribute(loginForm, "onsubmit") !== undefined || !hasPortalMarker(body)) return "unknown";

  let hasUser = false;
  let hasPassword = false;
  for (const input of elementsOf(loginForm)) {
    if (input.tagName !== "input" || !isHtml(input)) continue;
    if (attribute(input, "name") === "username") hasUser = true;
    if (attribute(input, "name") === "password" && attribute(input, "type")?.toLowerCase() === "password") {
      hasPassword = true;
    }
  }
  return hasUser && hasPassword ? "login" : "unknown";
}
