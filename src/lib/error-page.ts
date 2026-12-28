export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#1c1226" />
    <style>
      * { box-sizing: border-box; }
      body { font: 1.0625rem/1.55 "Anek Latin Variable", system-ui, -apple-system, sans-serif; background: #1c1226; color: #fff; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; margin: 0; }
      .card { flex: 1; display: flex; flex-direction: column; justify-content: center; width: 100%; max-width: 48rem; margin: 0 auto; padding: 3rem 1.25rem; }
      h1 { font-size: clamp(2rem, 6vw, 3rem); font-weight: 750; line-height: 1.1; letter-spacing: -0.02em; text-wrap: balance; margin: 0 0 1rem; }
      p { font-size: 1.125rem; color: #ddd5e6; max-width: 44ch; margin: 0 0 2rem; }
      .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
      a, button { display: inline-flex; align-items: center; min-height: 3rem; padding: 0.65rem 1.5rem; border-radius: 0.75rem; font: inherit; font-weight: 700; line-height: 1.2; cursor: pointer; text-decoration: none; border: 0; color: #1c1226; }
      a:focus-visible, button:focus-visible { outline: 3px solid #f9ae1f; outline-offset: 3px; }
      .primary { background: #f9ae1f; }
      .secondary { background: #fffefb; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
