const DesktopMenu = (() => {
  const icons = {
    folder: "M3 7h7l2 2h9v10H3z M3 7V5h7l2 2",
    filter: "M3 5h18l-7 8v5l-4 2v-7z",
    files: "M7 3h7l4 4v14H7z M14 3v5h4 M10 12h5m-5 4h5",
    open: "M4 5h16v14H4z M4 9h16 M10 14h6m-2-2 2 2-2 2",
    report: "M5 3h14v18H5z M8 8h8m-8 4h8m-8 4h5",
    edit: "m5 16 11-11 3 3L8 19H5z M14 7l3 3",
    refresh: "M20 6v5h-5 M4 18v-5h5 M6 8a7 7 0 0 1 11-2l3 3 M4 15l3 3a7 7 0 0 0 11-2",
    pause: "M9 5v14 M15 5v14",
    play: "m8 5 12 7-12 7z",
    stop: "M6 6h12v12H6z",
    remove: "M4 7h16 M6 7l1 14h10l1-14 M9 7V4h6v3m-5 4v6m4-6v6",
    help: "M4 5h16v12h-9l-5 4v-4H4z M10 9a2 2 0 0 1 4 0c0 1-2 1-2 3m0 2h.01",
    plus: "M12 5v14M5 12h14",
    chart: "M4 4v16h16 M7 15l4-5 4 2 5-7",
    warning: "M12 3 2 20h20z M12 9v5m0 3h.01",
    flag: "M5 21V4h14l-3 4 3 4H5",
  };
  const menu = document.getElementById("desktop-context-menu");
  let anchor;

  function close(restoreFocus = false) {
    menu.hidden = true;
    if (restoreFocus) anchor?.focus();
    anchor = null;
  }

  function show(button, commands, pointer) {
    anchor = button;
    menu.replaceChildren(...commands.map(([icon, label, action, id]) => {
      const item = document.createElement("button");
      item.type = "button";
      if (id) item.id = id;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "desk-nav-icon");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", icons[icon]);
      svg.append(path);
      item.append(svg, document.createTextNode(label));
      item.addEventListener("click", () => {
        close(true);
        action();
      });
      return item;
    }));
    menu.hidden = false;
    const rect = button.getBoundingClientRect();
    menu.style.left = Math.max(0, Math.min(pointer?.clientX ?? rect.left, innerWidth - menu.offsetWidth)) + "px";
    menu.style.top = Math.max(0, Math.min(pointer?.clientY ?? rect.bottom, innerHeight - menu.offsetHeight)) + "px";
    menu.firstElementChild.focus();
  }

  function bind(root, selector, getCommands) {
    function open(event, fromKeyboard = false) {
      const button = event.target.closest(selector);
      if (!button || button.disabled) return;
      const commands = getCommands(button);
      if (!commands?.length) return;
      event.preventDefault();
      show(button, commands, fromKeyboard || !event.clientX && !event.clientY ? undefined : event);
    }
    root.addEventListener("contextmenu", open);
    root.addEventListener("keydown", event => {
      if (event.key === "ContextMenu" || event.shiftKey && event.key === "F10") open(event, true);
    });
  }

  document.addEventListener("pointerdown", event => {
    if (!menu.hidden && !menu.contains(event.target)) close();
  });
  menu.addEventListener("focusout", event => {
    if (!menu.hidden && !menu.contains(event.relatedTarget)) close();
  });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = [...menu.children];
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(items.indexOf(document.activeElement) + step + items.length) % items.length]?.focus();
    }
  });

  return {bind, close};
})();
