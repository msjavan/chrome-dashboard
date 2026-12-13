import { marked } from "./vendor/marked.js";
import { parse } from "./vendor/borna-html.js";

const elements = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "em", "del", "s", "b", "i",
  "ul", "ol", "li", "blockquote", "pre", "code", "br", "hr", "a", "table", "thead",
  "tbody", "tr", "th", "td",
]);
const directional = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "th", "td"]);
const htmlNamespace = "http://www.w3.org/1999/xhtml";

function attribute(node, name) {
  return node.attrs.find(item => item.name === name)?.value;
}

function linkTarget(value) {
  try {
    const url = new URL(value);
    if (["https:", "http:", "mailto:"].includes(url.protocol)) return url.href;
  } catch {
    return "";
  }
  return "";
}

function appendContent(parent, nodes) {
  for (const node of nodes) {
    if (node.nodeName === "#text") {
      parent.append(document.createTextNode(node.value));
      continue;
    }
    if (node.namespaceURI !== htmlNamespace) continue;
    const {tagName} = node;
    if (tagName === "img") {
      parent.append(document.createTextNode(attribute(node, "alt") || ""));
      continue;
    }
    if (tagName === "input" && attribute(node, "type") === "checkbox") {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.disabled = true;
      checkbox.checked = attribute(node, "checked") !== undefined;
      parent.append(checkbox);
      continue;
    }
    if (!elements.has(tagName)) continue;
    const target = tagName === "a" ? linkTarget(attribute(node, "href")) : "";
    if (tagName === "a" && !target) {
      appendContent(parent, node.childNodes);
      continue;
    }
    const element = document.createElement(tagName);
    if (directional.has(tagName)) element.dir = "auto";
    if (target) {
      element.href = target;
      element.target = "_blank";
      element.rel = "noopener noreferrer";
    }
    if (tagName === "ol") {
      const start = attribute(node, "start");
      if (start && /^-?\d+$/.test(start)) element.start = Number(start);
    }
    if (tagName === "th" || tagName === "td") {
      const alignment = attribute(node, "align");
      if (["left", "right", "center"].includes(alignment)) element.style.textAlign = alignment;
    }
    appendContent(element, node.childNodes);
    parent.append(element);
  }
}

export function appendMarkdown(parent, text) {
  try {
    const html = marked.parse(text, {gfm: true, breaks: true, async: false});
    const doc = parse(html);
    const body = doc.childNodes.find(node => node.tagName === "html")
      ?.childNodes.find(node => node.tagName === "body");
    const fragment = document.createDocumentFragment();
    appendContent(fragment, body?.childNodes || []);
    parent.append(fragment);
  } catch {
    parent.textContent = text;
  }
}
