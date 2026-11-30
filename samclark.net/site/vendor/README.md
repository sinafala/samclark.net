# site/vendor/ — third-party code served as-is

Each library sits in a folder named for its version. A new version goes into a
new folder, so a browser never mixes cached files from two versions. Files here
are not edited; what the site needs from a library is set from outside it.
`robots.txt` keeps crawlers out of this folder.

## pdfjs-6.5.438 — Mozilla PDF.js viewer (the one built into Firefox)

- **Used by:** `site/pages/cv.shtml`, as
  `<iframe class="pdf-viewer" src="/site/vendor/pdfjs-6.5.438/web/viewer.html?file=/site/cv/Samuel-Clark_CV.pdf">`.
  The PDF must be on samclark.net; the viewer refuses a file from another site.
- **Settings:** `site/js/pdf-viewer.js` (loaded before the iframe): view-only,
  links open in a new tab, opens at page 1 fitted to width, Print and Save
  (download) kept on the toolbar, browser history left alone.
- **Size of the frame:** `iframe.pdf-viewer` in `sam-styles.css`, section 16.
- **Server:** the MIME TYPES section of the root `.htaccess` serves `.mjs` as
  JavaScript and `.wasm` as WebAssembly; without it the viewer stays blank.
- **Source:** the release file
  `https://github.com/mozilla/pdf.js/releases/download/v6.5.438/pdfjs-6.5.438-dist.zip`
  (SHA-256 `fcbe9ba21d9911843e3502adc178a7f549a524a4055f887bedc942e5490c6ba1`),
  downloaded 26 November 2026. Its `build/pdf.worker.mjs`, `build/pdf.sandbox.mjs`
  and the `cmaps/`, `standard_fonts/` and `wasm/` folders match the npm package
  `pdfjs-dist@6.5.438` byte for byte; `build/pdf.mjs` differs from it only in a
  random id generated at build time.
- **Left out of the release:** the source maps (`*.map`, 9.5 MB),
  `web/debugger.mjs`, `web/debugger.css` and the sample
  `web/compressed.tracemonkey-pldi-09.pdf`. Nothing else is changed.
- **Licence:** Apache 2.0, in `LICENSE`; the WebAssembly parts carry their own
  licence files in `web/wasm/`.

### Upgrading

1. Unpack the new `pdfjs-X.Y.Z-dist.zip` into `site/vendor/pdfjs-X.Y.Z/` and
   remove the same files as above.
2. Change the version in the iframe `src` in `cv.shtml`, in this file and in
   the check command in `.htaccess`.
3. Preview the CV page: the PDF shows, Print and Save sit on the toolbar
   (their selectors are in `pdf-viewer.js`), the edit tools are gone, and a
   DOI link opens in a new tab.
4. Retire the old folder in the update zip's `RETIRE` list.
