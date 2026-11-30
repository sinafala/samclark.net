/* ============================================================================
   pdf-viewer.js  —  samclark.net
   ============================================================================
   Options for the PDF.js viewer embedded in a page. PDF.js (Mozilla's
   viewer, the one built into Firefox) is vendored unmodified under
   /site/vendor/pdfjs-VERSION/; its README.md there says where it came from
   and how to upgrade it.

   Page contract (see cv.shtml for a working example):

     <script src="/site/js/pdf-viewer.js?ver=N"></script>   before the iframe;
                                                          bump N when this file changes
     <iframe class="pdf-viewer" title="..."
       src="/site/vendor/pdfjs-VERSION/web/viewer.html?file=/site/PATH.pdf"></iframe>

   The PDF must be on samclark.net: the viewer refuses a file from another
   origin. The viewer's own toolbar supplies page, zoom, find, print and
   download (its "Save" button; the arrow icon).

   How the options get in: just before it starts, the viewer fires a
   "webviewerloaded" event on its parent page's document, carrying its
   window. This file answers that event, so the vendored files stay exactly
   as Mozilla ships them. If this file fails to load, the viewer still works
   with Mozilla's defaults. Several viewers per page are fine; each gets the
   same options.
   ============================================================================ */

(function () {
  "use strict";

  document.addEventListener("webviewerloaded", function (e) {
    var opts = e.detail && e.detail.source && e.detail.source.PDFViewerApplicationOptions;
    if (!opts) { return; }

    /* Ignore settings a visitor's browser saved on an earlier visit, so the
       options below always apply. */
    opts.set("disablePreferences", true);

    /* View-only: no highlight, draw, text, stamp or signature tools. */
    opts.set("annotationEditorMode", -1);

    /* Links out of the PDF (DOIs, URLs) open in a new tab instead of
       loading inside the frame. 2 = LinkTarget.BLANK. */
    opts.set("externalLinkTarget", 2);

    /* Keep page moves out of browser history, so Back leaves the page
       instead of stepping back through the PDF. */
    opts.set("disableHistory", true);

    /* Always open at page 1, fitted to the frame's width, rather than
       where this browser last left the document. 1 = ViewOnLoad.INITIAL. */
    opts.set("viewOnLoad", 1);
    opts.set("defaultZoomValue", "page-width");

    /* The thumbnails/outline sidebar starts closed: the frame is narrow.
       0 = SidebarView.NONE. */
    opts.set("sidebarViewOnLoad", 0);

    /* Our PDFs carry no PDF JavaScript; don't load the script sandbox. */
    opts.set("enableScripting", false);

    /* Keep Save (download) and Print on the toolbar. In a frame narrower
       than 750 px (every phone) PDF.js moves both into its ">>" menu; this
       puts them back and hides the menu's copies. The toolbar then needs
       about 306 px (measured in Chromium, Firefox and WebKit), so below
       310 px (a 320 px screen) they stay in the menu. PDF.js also gives its
       viewer a 350 px minimum width, wider than the frame on a small phone,
       which cut off the right edge of the toolbar and the page; that
       minimum is dropped. On desktop the frame is wide enough for PDF.js
       to show both buttons itself.
       The elements' own styles are set from script because the viewer's
       Content-Security-Policy blocks an added <style> block. The selectors
       follow the vendored viewer.html; if an upgrade renames them, the
       viewer simply falls back to its own layout. */
    var win = e.detail.source, doc = win.document;
    var room = win.matchMedia("(min-width: 310px)");

    function display(selector, value) {          /* value null: back to PDF.js */
      var els = doc.querySelectorAll(selector);
      for (var i = 0; i < els.length; i++) {
        if (value === null) { els[i].style.removeProperty("display"); }
        else { els[i].style.setProperty("display", value, "important"); }
      }
    }

    function layout() {
      var fits = room.matches;
      display("#toolbarViewerRight > .toolbarHorizontalGroup.hiddenMediumView",
              fits ? "inline flex" : null);
      display("#toolbarViewerRight > .verticalToolbarSeparator.hiddenMediumView",
              fits ? "block" : null);
      display("#secondaryToolbar .visibleMediumView", fits ? "none" : null);
    }

    var main = doc.getElementById("mainContainer");
    if (main) { main.style.setProperty("min-width", "0", "important"); }
    layout();
    room.addEventListener("change", layout);
  });
})();
