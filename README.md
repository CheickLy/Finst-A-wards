# Finst(A)wards

Since trending on TikTok. Here it is. Share your Finsta moment with your closest mutuals

Host a six-award show for your mutuals or choose **View Sample Show** to watch a fictional ceremony. Nominate up to four people per award. An optional ceremony portrait replaces the thumbnail on stage while the original photo stays in the nominee chair.

## Production files

- `public/index.html` loads the interface, ceremony renderer and local assets. The browser runs the JavaScript directly.
- `public/assets/` and `public/fonts/` contain the artwork, animation sheets and fonts. Keep filenames and case intact. The renderer builds some filenames at runtime.
- `public/ocr/` contains the worker, recognition engine, English data and third-party notices. Screenshots and recordings are processed in the browser. Review recognized names before using them.
- `api/instagram.js` handles same-origin host lookup. Manual setup works without credentials. Optional professional account lookup uses `META_ACCESS_TOKEN`, `META_GRAPH_VERSION` and `META_IG_USER_ID` from the server environment. Only this optional lookup sends a handle to Meta.

## Deployment

Use the repository root as the Vercel project root with the **Other** preset. Leave the build command empty. `vercel.json` selects `public` for static files and the Node function lives under `api` at the repository root. All browser dependencies are bundled.

For a release check, open the sample show, then try a private ceremony with a test profile. Verify the nominee grid, winner reveal, replay and results download. Keep personal media, credentials and local test captures out of Git.
