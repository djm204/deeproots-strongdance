# Deep Roots Strong Dance

A responsive redesign of the Winnipeg bellydance company’s website. The site uses server-rendered HTML, vanilla browser JavaScript and CSS, and Vercel Functions.

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm run check
npm run dev
```

Open http://127.0.0.1:3000. The public site starts with the versioned content in `content/default.json`. For local CMS testing, use a separate Blob store and a Google redirect URI of `http://127.0.0.1:3000/api/auth`.

## Deploy to Vercel

Import the GitHub repository into Vercel or run `vercel --prod` from the linked checkout. The repository includes the Vercel routing and build configuration.

1. Connect a **private** Vercel Blob store to the project’s Production environment. Vercel supplies `BLOB_READ_WRITE_TOKEN`.
2. In Google Auth Platform, configure a Web application client with the callback `https://YOUR-PRODUCTION-HOST/api/auth`. The site requests the basic OpenID and email scopes.
3. Set `SITE_ORIGIN` to the production origin without a trailing slash. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `CMS_ALLOWED_EMAILS` to the client credentials and the comma-separated editor addresses. Set `AUTH_SECRET` to a fresh random value of at least 32 characters, such as the output of `openssl rand -hex 32`.
4. Deploy after setting the variables. Visit `/admin` and sign in with an allowed Google account. Use **Live preview** to check edits in desktop or mobile view, then choose **Publish changes** to update the website. The preview renders in the editor’s browser.

The CMS verifies Google’s identity token and verified email on the server. It stores published content in the private Blob store and checks revisions to avoid overwriting another editor’s changes. New newsletter signups are stored separately in the same private store and can be exported as CSV from the CMS for use with a mailing service. Previously collected email addresses are managed by the original site.

## Source photos and video

The photography and video links come from the [original Deep Roots Strong Dance website](https://www.deeproots-strongdance.com/). The photo gallery retains photographer credits available in the original asset names. Photos are stored locally as optimized WebP files, with separate gallery thumbnails. The original homepage background returned HTTP 404, so the redesign uses the company’s *Shivers* performance photo as its lead image. Font license notices are included in `public/fonts`.
