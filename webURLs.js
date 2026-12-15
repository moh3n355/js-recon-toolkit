javascript:(function () {
  if (window.__epHook) { window.__epShow && window.__epShow(); return; }
  window.__epHook = true;

  var regex = /(?<=(\"|\'|\`))\/[a-zA-Z0-9_?&=\/\-\#\.]*(?=(\"|\'|\`))/g;
  var staticRes = new Set();
  var dynRes = new Set();
  var scanned = new Set();
  var of = window.fetch;

  /* ---------- بخش استاتیک (مثل قبل) ---------- */
  function scanText(t) {
    for (let r of t.matchAll(regex)) staticRes.add(r[0]);
  }

  function scanScript(u) {
    try { u = new URL(u, location.href).href; } catch (e) { return; }
    if (scanned.has(u)) return;
    scanned.add(u);
    of.call(window, u)
      .then(function (r) { return r.text(); })
      .then(scanText)
      .catch(function (e) { console.log("An error occurred: ", e); });
  }

  var scripts = document.getElementsByTagName("script");
  for (var i = 0; i < scripts.length; i++) {
    if ("" != scripts[i].src) scanScript(scripts[i].src);
  }
  scanText(document.documentElement.outerHTML);

  /* ---------- بخش داینامیک ---------- */
  function addDyn(kind, u) {
    try {
      if (u === undefined || u === null) return;
      var s = String(u.url || u);
      if (s) dynRes.add("[" + kind + "] " + s);
    } catch (e) {}
  }

  /* fetch */
  window.fetch = function (a) {
    addDyn("fetch", a);
    return of.apply(this, arguments);
  };

  /* XMLHttpRequest */
  var oo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    addDyn("xhr " + m, u);
    return oo.apply(this, arguments);
  };

  /* sendBeacon */
  if (navigator.sendBeacon) {
    var ob = navigator.sendBeacon;
    navigator.sendBeacon = function (u) {
      addDyn("beacon", u);
      return ob.apply(navigator, arguments);
    };
  }

  /* WebSocket و EventSource */
  ["WebSocket", "EventSource"].forEach(function (name) {
    var Orig = window[name];
    if (!Orig) return;
    var W = function (u, p) {
      addDyn(name.toLowerCase(), u);
      return p === undefined ? new Orig(u) : new Orig(u, p);
    };
    W.prototype = Orig.prototype;
    ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (k) {
      if (k in Orig) W[k] = Orig[k];
    });
    window[name] = W;
  });

  /* window.open و history */
  var ow = window.open;
  window.open = function (u) {
    addDyn("window.open", u);
    return ow.apply(window, arguments);
  };
  ["pushState", "replaceState"].forEach(function (k) {
    var o = history[k];
    history[k] = function (s, t, u) {
      addDyn("history." + k, u);
      return o.apply(history, arguments);
    };
  });

  /* ستر src/href روی المنت‌ها */
  function hookProp(proto, prop, kind, cb) {
    if (!proto) return;
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set) return;
    Object.defineProperty(proto, prop, {
      get: d.get,
      set: function (v) {
        addDyn(kind, v);
        if (cb) cb(v);
        return d.set.call(this, v);
      },
      configurable: true,
      enumerable: d.enumerable
    });
  }
  hookProp(window.HTMLScriptElement && HTMLScriptElement.prototype, "src", "script.src", scanScript);
  hookProp(window.HTMLImageElement && HTMLImageElement.prototype, "src", "img.src");
  hookProp(window.HTMLIFrameElement && HTMLIFrameElement.prototype, "src", "iframe.src");
  hookProp(window.HTMLAnchorElement && HTMLAnchorElement.prototype, "href", "a.href");
  hookProp(window.HTMLLinkElement && HTMLLinkElement.prototype, "href", "link.href");
  hookProp(window.HTMLSourceElement && HTMLSourceElement.prototype, "src", "source.src");
  hookProp(window.HTMLFormElement && HTMLFormElement.prototype, "action", "form.action");

  /* setAttribute */
  var sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, v) {
    var ln = String(n).toLowerCase();
    if (ln === "src" || ln === "href" || ln === "action" || ln === "data") {
      addDyn("attr." + ln, v);
      if (ln === "src" && this.tagName === "SCRIPT") scanScript(v);
    }
    return sa.apply(this, arguments);
  };

  /* المنت‌هایی که با innerHTML و مشابه آن اضافه می‌شوند */
  try {
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          var list = [n].concat(Array.from(n.querySelectorAll("[src],[href],[action]")));
          list.forEach(function (el) {
            ["src", "href", "action"].forEach(function (a) {
              var v = el.getAttribute && el.getAttribute(a);
              if (v) {
                addDyn("dom." + a, v);
                if (a === "src" && el.tagName === "SCRIPT") scanScript(v);
              }
            });
          });
        });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  /* درخواست‌هایی که قبل از اجرای بوکمارکلت رفته‌اند و هر چیزی که هوک‌ها نگرفتند */
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        addDyn("perf:" + e.initiatorType, e.name);
        if (e.initiatorType === "script") scanScript(e.name);
      });
    }).observe({ type: "resource", buffered: true });
  } catch (e) {
    performance.getEntriesByType("resource").forEach(function (e) {
      addDyn("perf:" + e.initiatorType, e.name);
    });
  }

  /* ---------- نمایش نتیجه (به‌جای document.write) ---------- */
  var box, pre, timer;

  function render() {
    var out =
      "=== STATIC (" + staticRes.size + ") ===\n" + Array.from(staticRes).join("\n") +
      "\n\n=== DYNAMIC (" + dynRes.size + ") ===\n" + Array.from(dynRes).join("\n");
    if (pre) pre.textContent = out;
    return out;
  }

  function mkBtn(label, fn) {
    var b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "margin:0 4px 4px 0;padding:2px 8px;cursor:pointer;";
    b.onclick = fn;
    return b;
  }

  function show() {
    if (box) { box.style.display = "block"; render(); return; }
    box = document.createElement("div");
    box.style.cssText =
      "position:fixed;top:10px;right:10px;width:480px;max-width:90vw;height:70vh;z-index:2147483647;" +
      "background:#111;color:#0f0;font:12px monospace;padding:8px;border:1px solid #0f0;" +
      "display:flex;flex-direction:column;";
    var bar = document.createElement("div");
    bar.appendChild(mkBtn("Copy", function () {
      try { navigator.clipboard.writeText(render()); } catch (e) {}
    }));
    bar.appendChild(mkBtn("Download", function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([render()], { type: "text/plain" }));
      a.download = "endpoints.txt";
      a.click();
    }));
    bar.appendChild(mkBtn("Hide", function () { box.style.display = "none"; }));
    pre = document.createElement("pre");
    pre.style.cssText = "flex:1;overflow:auto;margin:0;white-space:pre-wrap;word-break:break-all;";
    box.appendChild(bar);
    box.appendChild(pre);
    document.body.appendChild(box);
    render();
    clearInterval(timer);
    timer = setInterval(function () {
      if (box.style.display !== "none") render();
    }, 2000);
  }

  window.__epShow = show;
  setTimeout(show, 3e3); /* همان تاخیر ۳ ثانیه‌ای قبلی */
})();
