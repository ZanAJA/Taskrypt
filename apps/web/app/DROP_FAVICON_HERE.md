# Drop the favicon here

Save a copy of your icon image in **this folder** as exactly:

    icon.png

Next.js App Router auto-detects this filename and serves it as the
browser-tab favicon. Because `.png` takes precedence over `.svg` in Next.js's
icon resolution order, dropping `icon.png` here will automatically override
the placeholder `icon.svg` already in this folder.

(The header logo is set up in `apps/web/public/logo.png` — drop the same
image there too.)
